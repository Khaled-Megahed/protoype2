import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeCriteriaHash } from './criteriaCatalog.js';
import { generateCertificateId, signCertificate } from './signingService.js';

const DEFAULT_CERT_STATE_PATH =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), 'simular-cert-state.json')
    : path.resolve(process.cwd(), '.simular-dev-data/certificates/state.json');

function emptyState() {
  return {
    version: 1,
    certificates: [],
    auditLog: [], // append-only immutable audit history
  };
}

function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Evaluates authoritative eligibility strictly from server-side evidence.
 * NEVER reads localStorage, IndexedDB, or client-submitted scores/lesson flags.
 */
export function evaluateProgramEligibility({
  ownerId,
  program,
  rankingStore,
  assessmentStore,
  isProd = false,
  catalog = [],
}) {
  if (!program || !program.criteriaComplete) {
    return {
      criteriaComplete: false,
      officialEligible: false,
      devPreviewEligible: false,
      capstonePassed: false,
      capstoneResult: null,
      problemStatus: [],
      missingReasonAr: program?.missingReasonAr || 'المتطلبات غير مكتملة حالياً.',
      missingReasonEn: program?.missingReasonEn || 'Requirements are currently incomplete.',
    };
  }

  if (program.category === 'achievement' && program.requiredTier) {
    const proj = rankingStore.getUserRankingProjection(ownerId, { isProd, catalog });
    const officialMet = proj.official.tier.tier === program.requiredTier ||
      (program.requiredTier === 'silver' && ['silver', 'gold', 'platinum'].includes(proj.official.tier.tier));
    const devMet = !isProd && proj.developmentPreview &&
      ['silver', 'gold', 'platinum'].includes(proj.developmentPreview.tier.tier);
    return {
      criteriaComplete: true,
      officialEligible: officialMet,
      devPreviewEligible: Boolean(devMet),
      capstonePassed: false,
      capstoneResult: null,
      problemStatus: [],
      evidenceRefs: officialMet
        ? proj.official.deduplicatedEvents.map((e) => `score_event:${e.id}`)
        : devMet
        ? proj.developmentPreview.deduplicatedEvents.map((e) => `dev_event:${e.id}`)
        : [],
    };
  }

  // Course Completion Certificate (Test Out supported: lesson clicks NOT required!)
  const capstoneResult = program.capstoneId
    ? assessmentStore.getBestPassedResult(ownerId, program.capstoneId)
    : null;
  const capstonePassed = Boolean(capstoneResult);

  const officialEvents = rankingStore.getEventsForOwner(ownerId, { evidenceTier: 'tier3_verified' });
  const devEvents = isProd ? [] : rankingStore.getEventsForOwner(ownerId, { evidenceTier: 'development_unverified' });

  const problemStatus = (program.requiredProblems || []).map((slug) => {
    const tier3 = officialEvents.find((e) => e.problemSlug === slug) || null;
    const dev = devEvents.find((e) => e.problemSlug === slug) || null;
    return {
      slug,
      officialSolved: Boolean(tier3),
      devPreviewSolved: Boolean(dev),
      evidenceTier: tier3 ? 'tier3_verified' : dev ? 'development_unverified' : null,
      eventId: tier3?.id || dev?.id || null,
    };
  });

  const allOfficialSolved = problemStatus.every((p) => p.officialSolved);
  const allDevOrOfficialSolved = problemStatus.every((p) => p.officialSolved || p.devPreviewSolved);

  const officialEligible = Boolean(capstonePassed && allOfficialSolved);
  const devPreviewEligible = Boolean(!isProd && capstonePassed && allDevOrOfficialSolved);

  const evidenceRefs = [];
  if (capstoneResult) evidenceRefs.push(`capstone:${capstoneResult.assessmentId}`);
  for (const ps of problemStatus) {
    if (ps.eventId) evidenceRefs.push(`${ps.evidenceTier}:${ps.eventId}`);
  }

  return {
    criteriaComplete: true,
    officialEligible,
    devPreviewEligible,
    capstonePassed,
    capstoneResult: capstoneResult
      ? {
          assessmentId: capstoneResult.assessmentId,
          scorePct: capstoneResult.scorePct,
          gradedAt: capstoneResult.gradedAt,
        }
      : null,
    problemStatus,
    evidenceRefs,
  };
}

export class CertificateStore {
  constructor({ filePath = DEFAULT_CERT_STATE_PATH, persist = true, nowFn = Date.now } = {}) {
    this.filePath = filePath;
    this.persist = persist;
    this.nowFn = nowFn;
    this.state = emptyState();
    if (this.persist) this._load();
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        this.state = {
          version: 1,
          certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
          auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
        };
      }
    } catch {
      this.state = emptyState();
    }
  }

  _save() {
    if (!this.persist) return;
    try {
      atomicWriteJson(this.filePath, this.state);
    } catch {
      // Ignore read-only filesystem errors in ephemeral serverless environments
    }
  }

  resetForTests() {
    this.state = emptyState();
  }

  _appendAudit({ certificateId, action, actor, reason = null, metadata = {} }) {
    const entry = {
      id: crypto.randomUUID(),
      certificateId,
      action,
      actor: String(actor || 'system'),
      reason,
      metadata,
      createdAt: new Date(this.nowFn()).toISOString(),
    };
    this.state.auditLog.push(entry);
    return entry;
  }

  listForOwner(ownerId) {
    return this.state.certificates
      .filter((c) => c.ownerId === String(ownerId))
      .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
  }

  getById(certificateId) {
    return this.state.certificates.find((c) => c.certificateId === String(certificateId || '').trim()) || null;
  }

  getAuditForCertificate(certificateId) {
    return this.state.auditLog
      .filter((e) => e.certificateId === String(certificateId))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }

  findActiveForCriteria(ownerId, criteriaId, criteriaVersion) {
    return (
      this.state.certificates.find(
        (c) =>
          c.ownerId === String(ownerId) &&
          c.criteriaId === criteriaId &&
          c.criteriaVersion === criteriaVersion &&
          c.status === 'valid'
      ) || null
    );
  }

  issue({
    ownerId,
    recipientDisplayName,
    program,
    evidenceRefs = [],
    isDevelopmentPreview = false,
    reissuedFromId = null,
    keyProvider = null,
    isProd = false,
    env = process.env,
  }) {
    const existing = this.findActiveForCriteria(ownerId, program.criteriaId, program.criteriaVersion);
    if (existing) {
      return {
        ok: false,
        status: 409,
        code: 'CERTIFICATE_ALREADY_ISSUED',
        message: 'A valid certificate for this criteria version has already been issued. Use reissue to replace it.',
      };
    }

    const unsigned = {
      certificateId: generateCertificateId(),
      ownerId: String(ownerId),
      recipientDisplayName: String(recipientDisplayName).trim(),
      titleAr: program.titleAr,
      titleEn: program.titleEn,
      category: program.category,
      criteriaId: program.criteriaId,
      criteriaVersion: program.criteriaVersion,
      criteriaHash: computeCriteriaHash(program),
      criteriaSummaryAr: program.summaryAr,
      criteriaSummaryEn: program.summaryEn,
      evidenceRefs: [...evidenceRefs],
      isDevelopmentPreview: Boolean(isDevelopmentPreview),
      reissuedFromId,
      status: 'valid',
      revocationReason: null,
      revokedAt: null,
      issuedAt: new Date(this.nowFn()).toISOString(),
    };

    const signed = signCertificate(unsigned, { keyProvider, isProd, env });
    this.state.certificates.unshift(signed);
    this._appendAudit({
      certificateId: signed.certificateId,
      action: reissuedFromId ? 'reissued' : 'issued',
      actor: ownerId,
      reason: reissuedFromId ? `Reissued from ${reissuedFromId}` : null,
      metadata: {
        criteriaId: signed.criteriaId,
        criteriaVersion: signed.criteriaVersion,
        isDevelopmentPreview: signed.isDevelopmentPreview,
        keyId: signed.keyId,
      },
    });
    this._save();
    return { ok: true, certificate: signed };
  }

  revoke({ certificateId, actor, reason = 'revoked_by_owner_or_admin' }) {
    const cert = this.getById(certificateId);
    if (!cert) return { ok: false, status: 404, code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' };
    if (cert.status === 'revoked') {
      return { ok: true, certificate: cert, alreadyRevoked: true };
    }
    cert.status = 'revoked';
    cert.revocationReason = String(reason || 'revoked').slice(0, 200);
    cert.revokedAt = new Date(this.nowFn()).toISOString();
    this._appendAudit({
      certificateId: cert.certificateId,
      action: 'revoked',
      actor,
      reason: cert.revocationReason,
    });
    this._save();
    return { ok: true, certificate: cert };
  }

  setWithdrawn({ certificateId, actor, withdrawn = true, reason = null }) {
    const cert = this.getById(certificateId);
    if (!cert) return { ok: false, status: 404, code: 'CERTIFICATE_NOT_FOUND', message: 'Certificate not found.' };
    if (cert.status === 'revoked') {
      return { ok: false, status: 400, code: 'CANNOT_RESTORE_REVOKED', message: 'Revoked certificates cannot be altered.' };
    }
    cert.status = withdrawn ? 'withdrawn' : 'valid';
    this._appendAudit({
      certificateId: cert.certificateId,
      action: withdrawn ? 'withdrawn' : 'restored',
      actor,
      reason: reason || (withdrawn ? 'holder_withdrew_public_visibility' : 'holder_restored_public_visibility'),
    });
    this._save();
    return { ok: true, certificate: cert };
  }

  /**
   * Test-only helper to verify tamper detection without exposing mutation APIs.
   */
  tamperFieldForTests(certificateId, field, value) {
    const cert = this.getById(certificateId);
    if (cert) {
      cert[field] = value;
    }
  }
}

export const defaultCertificateStore = new CertificateStore({ persist: true });
