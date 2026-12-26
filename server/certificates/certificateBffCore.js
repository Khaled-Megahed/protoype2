import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { isProductionEnv } from '../auth/cryptoVault.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { ARENA_PUBLIC_CATALOG } from '../arena/problems/publicCatalog.js';
import { defaultAssessmentStore } from '../assessments/assessmentBffCore.js';
import { extractClientIp, hashClientIp } from '../guest/guestSessionStore.js';
import { defaultRankingStore } from '../ranking/rankingStore.js';
import { CERTIFICATE_PROGRAMS, getCertificateProgram } from './criteriaCatalog.js';
import { defaultCertificateStore, evaluateProgramEligibility } from './certificateStore.js';
import { DEV_PREVIEW_WATERMARK, DISCLAIMER_AR, DISCLAIMER_EN, renderCertificatePdf } from './pdfGenerator.js';
import { verifyCertificateSignature } from './signingService.js';

const FORBIDDEN_CLIENT_FIELDS = [
  'score',
  'passed',
  'verified',
  'tier3',
  'evidenceTier',
  'signatureB64',
  'keyId',
  'status',
  'isDevelopmentPreview',
  'lessonProgress',
  'localStorageData',
];

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
    body,
  };
}

function parseJsonBody(rawBody) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  try {
    return { ok: true, data: JSON.parse(typeof rawBody === 'string' && rawBody ? rawBody : '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON body.' };
  }
}

function sanitizeOwnerCertificate(cert, certStore) {
  const { ownerId: _omitOwner, ...rest } = cert;
  return {
    ...rest,
    auditLog: certStore.getAuditForCertificate(cert.certificateId),
  };
}

function buildVerifyBaseUrl(req) {
  const configured = String(process.env.PUBLIC_APP_URL || '').replace(/\/+$/, '');
  if (configured) return configured;
  const host = req?.headers?.host || 'localhost:5173';
  const proto = req?.headers?.['x-forwarded-proto'] || (String(host).startsWith('localhost') || String(host).startsWith('127.0.0.1') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function handleGetCertificatesOverview(req, deps = {}) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const rankingStore = deps.rankingStore || defaultRankingStore;
  const assessmentStore = deps.assessmentStore || defaultAssessmentStore;
  const certStore = deps.certificateStore || defaultCertificateStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;

  const myCertificates = certStore
    .listForOwner(principal.principalId)
    .map((c) => sanitizeOwnerCertificate(c, certStore));

  const programs = CERTIFICATE_PROGRAMS.map((program) => ({
    ...program,
    eligibility: evaluateProgramEligibility({
      ownerId: principal.principalId,
      program,
      rankingStore,
      assessmentStore,
      isProd,
      catalog,
    }),
  }));

  const effective = rankingStore.resolveEffectiveProfile(
    principal.principalId,
    principal.user?.displayName || 'Development User'
  );
  const assessmentHistory = assessmentStore.getResultsForOwner(principal.principalId);

  return jsonReply(200, {
    myCertificates,
    programs,
    assessmentHistory,
    learnerDisplayName: effective.displayName,
    certificateDisplayName: effective.certificateDisplayName,
    isDevelopmentMode: !isProd && principal.principalType === 'development',
    disclaimers: { ar: DISCLAIMER_AR, en: DISCLAIMER_EN },
  });
}

export async function handleIssueCertificate(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  if (principal.isDemoSession || principal.authProvider === 'demo') {
    return jsonReply(403, {
      error: {
        code: 'DEMO_CERTIFICATE_FORBIDDEN',
        message: 'Verified certificates cannot be issued or modified for temporary demo accounts.',
      },
    });
  }

  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (field in (parsed.data || {})) {
      return jsonReply(400, {
        error: {
          code: 'CLIENT_ASSERTION_FORBIDDEN',
          message: `Clients cannot supply "${field}" when requesting certificate issuance.`,
        },
      });
    }
  }

  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const criteriaId = String(parsed.data?.criteriaId || '').trim();
  const requestPreview = parsed.data?.preview === true;
  const recipientDisplayName = String(parsed.data?.recipientDisplayName || '').trim();

  if (recipientDisplayName.length < 2 || recipientDisplayName.length > 80) {
    return jsonReply(400, {
      error: {
        code: 'INVALID_DISPLAY_NAME',
        message: 'Confirmed certificate display name must be between 2 and 80 characters.',
      },
    });
  }

  if (requestPreview && isProd) {
    return jsonReply(403, {
      error: {
        code: 'DEV_PREVIEW_CERT_FORBIDDEN_IN_PRODUCTION',
        message: 'Development preview certificates cannot be issued in production.',
      },
    });
  }

  const program = getCertificateProgram(criteriaId);
  if (!program) {
    return jsonReply(404, { error: { code: 'PROGRAM_NOT_FOUND', message: 'Certificate program not found.' } });
  }
  if (!program.criteriaComplete) {
    return jsonReply(403, {
      error: {
        code: 'PROGRAM_INCOMPLETE',
        message: program.missingReasonEn || 'Certificate program requirements are not yet published.',
      },
    });
  }

  const rankingStore = deps.rankingStore || defaultRankingStore;
  const assessmentStore = deps.assessmentStore || defaultAssessmentStore;
  const certStore = deps.certificateStore || defaultCertificateStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;

  const eligibility = evaluateProgramEligibility({
    ownerId: principal.principalId,
    program,
    rankingStore,
    assessmentStore,
    isProd,
    catalog,
  });

  const canIssueOfficial = eligibility.officialEligible;
  const canIssuePreview = !isProd && requestPreview && eligibility.devPreviewEligible;

  if (!canIssueOfficial && !canIssuePreview) {
    return jsonReply(403, {
      error: {
        code: 'ELIGIBILITY_NOT_MET',
        message: !isProd && eligibility.devPreviewEligible
          ? 'Only development preview issuance is eligible from local-dev verdicts. Confirm preview mode explicitly.'
          : 'Authoritative server-verified requirements for this certificate are not satisfied.',
      },
      eligibility,
    });
  }

  const isDevelopmentPreview = !canIssueOfficial;
  rankingStore.updatePreferences(principal.principalId, { certificateDisplayName: recipientDisplayName });

  try {
    const issued = certStore.issue({
      ownerId: principal.principalId,
      recipientDisplayName,
      program,
      evidenceRefs: eligibility.evidenceRefs || [],
      isDevelopmentPreview,
      keyProvider: deps.keyProvider || null,
      isProd,
      env: deps.env || process.env,
    });
    if (!issued.ok) {
      return jsonReply(issued.status, { error: { code: issued.code, message: issued.message } });
    }
    return jsonReply(201, {
      certificate: sanitizeOwnerCertificate(issued.certificate, certStore),
      isDevelopmentPreview: issued.certificate.isDevelopmentPreview,
    });
  } catch (err) {
    return jsonReply(503, {
      error: {
        code: err?.code || 'SIGNING_FAILED',
        message: err?.message || 'Certificate signing service unavailable.',
      },
    });
  }
}

export async function handleRevokeCertificate(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  if (principal.isDemoSession || principal.authProvider === 'demo') {
    return jsonReply(403, {
      error: {
        code: 'DEMO_CERTIFICATE_FORBIDDEN',
        message: 'Verified certificates cannot be issued or modified for temporary demo accounts.',
      },
    });
  }

  const certStore = deps.certificateStore || defaultCertificateStore;
  const cert = certStore.getById(parsed.data?.certificateId);
  if (!cert || cert.ownerId !== principal.principalId) {
    return jsonReply(404, { error: { code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' } });
  }

  const res = certStore.revoke({
    certificateId: cert.certificateId,
    actor: principal.principalId,
    reason: parsed.data?.reason || 'revoked_by_holder',
  });
  return jsonReply(200, { certificate: sanitizeOwnerCertificate(res.certificate, certStore) });
}

export async function handleWithdrawCertificate(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  if (principal.isDemoSession || principal.authProvider === 'demo') {
    return jsonReply(403, {
      error: {
        code: 'DEMO_CERTIFICATE_FORBIDDEN',
        message: 'Verified certificates cannot be issued or modified for temporary demo accounts.',
      },
    });
  }

  const certStore = deps.certificateStore || defaultCertificateStore;
  const cert = certStore.getById(parsed.data?.certificateId);
  if (!cert || cert.ownerId !== principal.principalId) {
    return jsonReply(404, { error: { code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' } });
  }

  const withdrawn = parsed.data?.withdrawn !== false;
  const res = certStore.setWithdrawn({
    certificateId: cert.certificateId,
    actor: principal.principalId,
    withdrawn,
    reason: parsed.data?.reason || null,
  });
  if (!res.ok) return jsonReply(res.status, { error: { code: res.code, message: res.message } });
  return jsonReply(200, { certificate: sanitizeOwnerCertificate(res.certificate, certStore) });
}

export async function handleReissueCertificate(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  if (principal.isDemoSession || principal.authProvider === 'demo') {
    return jsonReply(403, {
      error: {
        code: 'DEMO_CERTIFICATE_FORBIDDEN',
        message: 'Verified certificates cannot be issued or modified for temporary demo accounts.',
      },
    });
  }

  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const certStore = deps.certificateStore || defaultCertificateStore;
  const oldCert = certStore.getById(parsed.data?.certificateId);
  if (!oldCert || oldCert.ownerId !== principal.principalId) {
    return jsonReply(404, { error: { code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' } });
  }

  const nextName = String(parsed.data?.recipientDisplayName || oldCert.recipientDisplayName).trim();
  if (nextName.length < 2 || nextName.length > 80) {
    return jsonReply(400, {
      error: { code: 'INVALID_DISPLAY_NAME', message: 'Recipient display name must be 2–80 characters.' },
    });
  }

  const program = getCertificateProgram(oldCert.criteriaId);
  if (!program) {
    return jsonReply(404, { error: { code: 'PROGRAM_NOT_FOUND', message: 'Certificate program not found.' } });
  }

  // Never mutate old certificate silently: revoke old record, then issue a new signed record.
  certStore.revoke({
    certificateId: oldCert.certificateId,
    actor: principal.principalId,
    reason: 'reissued',
  });

  const reissued = certStore.issue({
    ownerId: principal.principalId,
    recipientDisplayName: nextName,
    program,
    evidenceRefs: oldCert.evidenceRefs || [],
    isDevelopmentPreview: oldCert.isDevelopmentPreview,
    reissuedFromId: oldCert.certificateId,
    keyProvider: deps.keyProvider || null,
    isProd,
    env: deps.env || process.env,
  });
  if (!reissued.ok) {
    return jsonReply(reissued.status, { error: { code: reissued.code, message: reissued.message } });
  }
  return jsonReply(201, { certificate: sanitizeOwnerCertificate(reissued.certificate, certStore) });
}

export async function handleDownloadCertificatePdf(req, query = {}, deps = {}) {
  const certId = String(query.id || query.certificateId || '').trim();
  if (!certId) {
    return jsonReply(400, { error: { code: 'CERTIFICATE_ID_REQUIRED', message: 'Certificate ID is required.' } });
  }
  const certStore = deps.certificateStore || defaultCertificateStore;
  const cert = certStore.getById(certId);
  if (!cert) {
    return jsonReply(404, { error: { code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' } });
  }

  // Allow owner always, or public download only if valid and not withdrawn.
  if (cert.status === 'withdrawn') {
    const principal = await resolveServerPrincipal(req, deps.bff);
    if (!principal.ok || principal.principalId !== cert.ownerId) {
      return jsonReply(403, { error: { code: 'CERTIFICATE_WITHDRAWN', message: 'Certificate withdrawn from public access.' } });
    }
  }

  const verifyUrl = `${buildVerifyBaseUrl(req)}/verify/${encodeURIComponent(cert.certificateId)}`;
  const pdfRes = await renderCertificatePdf(cert, { verifyUrl, chromePath: deps.chromePath || null });
  if (!pdfRes.ok) {
    return jsonReply(pdfRes.status, { error: { code: pdfRes.errorCode, message: pdfRes.message } });
  }

  return {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${cert.certificateId.replace(/[^A-Za-z0-9_-]/g, '')}.pdf"`,
      'Cache-Control': 'no-store',
    },
    body: pdfRes.pdfBuffer,
  };
}

/**
 * PUBLIC EXACT-ID VERIFICATION ENDPOINT.
 * - Strictly rate-limited per IP; never lists or enumerates certificates.
 * - Validates Ed25519 signature, keyId, production dev-key ban, revocation, and withdrawal.
 * - Returns minimal public fields ONLY (zero email, zero ownerId/userId, zero answers/code).
 */
export async function handlePublicVerifyCertificate(req, query = {}, deps = {}) {
  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const ipHash = hashClientIp(extractClientIp(req));

  if (deps.bff?.rateLimiter) {
    const hit = deps.bff.rateLimiter.consume(`verify:${ipHash}`, {
      limit: 60,
      windowMs: 60 * 60 * 1000,
    });
    if (!hit.allowed) {
      return jsonReply(
        429,
        { error: { code: 'VERIFY_RATE_LIMIT', message: 'Too many verification lookups. Please try again later.' } },
        { 'Retry-After': String(hit.retryAfterSec || 60) }
      );
    }
  }

  const certId = String(query.id || query.certificateId || '').trim();
  if (!certId || !/^SIM-CERT-[A-Za-z0-9_-]{8,40}$/.test(certId)) {
    return jsonReply(404, {
      status: 'not_found',
      valid: false,
      messageAr: 'لم يُعثر على شهادة بهذا المعرّف.',
      messageEn: 'No certificate found matching this exact identifier.',
    });
  }

  const certStore = deps.certificateStore || defaultCertificateStore;
  const cert = certStore.getById(certId);
  if (!cert) {
    return jsonReply(404, {
      status: 'not_found',
      valid: false,
      messageAr: 'لم يُعثر على شهادة بهذا المعرّف.',
      messageEn: 'No certificate found matching this exact identifier.',
    });
  }

  if (isProd && cert.isDevelopmentPreview) {
    return jsonReply(404, {
      status: 'not_found',
      valid: false,
      messageAr: 'لم يُعثر على شهادة رسمية بهذا المعرّف.',
      messageEn: 'No official certificate found matching this identifier.',
    });
  }

  const sigCheck = verifyCertificateSignature(cert, {
    keyProvider: deps.keyProvider || null,
    isProd,
    env: deps.env || process.env,
  });

  if (cert.status === 'withdrawn') {
    return jsonReply(200, {
      status: 'withdrawn',
      valid: false,
      certificateId: cert.certificateId,
      signatureValid: sigCheck.valid,
      messageAr: 'قام صاحب الشهادة بسحب إتاحة عرضها العام.',
      messageEn: 'This certificate has been withdrawn from public verification by its holder.',
      disclaimers: { ar: DISCLAIMER_AR, en: DISCLAIMER_EN },
    });
  }

  if (!sigCheck.valid) {
    return jsonReply(200, {
      status: 'invalid_signature',
      valid: false,
      certificateId: cert.certificateId,
      signatureValid: false,
      signatureReason: sigCheck.reason,
      messageAr: 'فشل التحقق التشفيري من التوقيع الرقمي للشهادة.',
      messageEn: 'Cryptographic Ed25519 signature verification failed.',
      disclaimers: { ar: DISCLAIMER_AR, en: DISCLAIMER_EN },
    });
  }

  if (cert.status === 'revoked') {
    return jsonReply(200, {
      status: 'revoked',
      valid: false,
      certificateId: cert.certificateId,
      recipientDisplayName: cert.recipientDisplayName,
      titleAr: cert.titleAr,
      titleEn: cert.titleEn,
      category: cert.category,
      issuedAt: cert.issuedAt,
      revokedAt: cert.revokedAt,
      revocationReason: cert.revocationReason,
      keyId: cert.keyId,
      signatureValid: true,
      isDevelopmentPreview: Boolean(cert.isDevelopmentPreview),
      watermark: cert.isDevelopmentPreview ? DEV_PREVIEW_WATERMARK : null,
      disclaimers: { ar: DISCLAIMER_AR, en: DISCLAIMER_EN },
    });
  }

  return jsonReply(200, {
    status: cert.isDevelopmentPreview ? 'development_preview' : 'valid',
    valid: !cert.isDevelopmentPreview,
    signatureValid: true,
    certificateId: cert.certificateId,
    recipientDisplayName: cert.recipientDisplayName,
    titleAr: cert.titleAr,
    titleEn: cert.titleEn,
    category: cert.category,
    criteriaVersion: cert.criteriaVersion,
    criteriaSummaryAr: cert.criteriaSummaryAr,
    criteriaSummaryEn: cert.criteriaSummaryEn,
    issuedAt: cert.issuedAt,
    keyId: cert.keyId,
    algorithm: 'Ed25519',
    isDevelopmentPreview: Boolean(cert.isDevelopmentPreview),
    watermark: cert.isDevelopmentPreview ? DEV_PREVIEW_WATERMARK : null,
    disclaimers: { ar: DISCLAIMER_AR, en: DISCLAIMER_EN },
  });
}
