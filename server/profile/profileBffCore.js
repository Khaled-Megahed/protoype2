import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { isProductionEnv } from '../auth/cryptoVault.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { getSubmissionsForOwner } from '../arena/arenaBffCore.js';
import { ARENA_PUBLIC_CATALOG } from '../arena/problems/publicCatalog.js';
import { defaultAssessmentStore } from '../assessments/assessmentBffCore.js';
import { defaultCertificateStore } from '../certificates/certificateStore.js';
import { CERTIFICATE_PROGRAMS } from '../certificates/criteriaCatalog.js';
import { defaultRankingStore } from '../ranking/rankingStore.js';
import { computeCatalogCeiling } from '../ranking/scoringEngine.js';

export const VALID_AVATAR_IDS = new Set([
  'simo-owl',
  'nile-compass',
  'brass-node',
  'stack-tower',
  'binary-tree',
  'circuit-crest',
]);

const FORBIDDEN_PROFILE_FIELDS = [
  'principalId',
  'principal_id',
  'id',
  'arenaScore',
  'arena_score',
  'verifiedXp',
  'verified_xp',
  'tier',
  'rank',
  'certificates',
  'evidenceTier',
  'cleanAcCount',
  'solvedCount',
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

function stripControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += str[i];
    } else if (code === 10 || code === 13) {
      out += ' ';
    }
  }
  return out.trim();
}

export async function handleGetProfileSummary(req, deps = {}) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const rankingStore = deps.rankingStore || defaultRankingStore;
  const certStore = deps.certificateStore || defaultCertificateStore;
  const assessmentStore = deps.assessmentStore || defaultAssessmentStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;
  const getSubs = deps.getSubmissionsForOwner || getSubmissionsForOwner;

  const preferences = rankingStore.getPreferences(principal.principalId);
  const effective = rankingStore.resolveEffectiveProfile(
    principal.principalId,
    principal.user?.displayName || 'Development User'
  );
  const rankingProj = rankingStore.getUserRankingProjection(principal.principalId, {
    isProd,
    catalog,
    passedSkillExam: false,
  });
  const arenaStats = rankingStore.getArenaProgressSummary(principal.principalId, {
    isProd,
    catalog,
  });

  const earnedRaw = certStore.listForOwner(principal.principalId);
  const earned = earnedRaw.map((c) => {
    const { ownerId: _omitOwner, ...rest } = c;
    return rest;
  });

  const recentSubmissions = getSubs(principal.principalId, 20).map((s) => ({
    id: s.id,
    problemSlug: s.problemSlug,
    verdict: s.verdict,
    passedCount: s.passedCount,
    totalCount: s.totalCount,
    runtimeMs: s.runtimeMs,
    evidenceTier: s.evidenceTier || null,
    productionIsolated: Boolean(s.productionIsolated),
    createdAt: s.createdAt,
  }));

  return jsonReply(200, {
    principal: {
      id: principal.principalId,
      displayName: effective.displayName,
      principalType: principal.principalType,
      isDevelopmentIdentity: Boolean(principal.isDevelopmentIdentity),
      authProvider: principal.authProvider,
      authEnabled: Boolean(deps.bff?.authEnabled),
    },
    profile: {
      displayName: effective.displayName,
      avatarId: VALID_AVATAR_IDS.has(effective.avatarId) ? effective.avatarId : 'simo-owl',
      bio: effective.bio,
      certificateDisplayName: preferences.certificateDisplayName || '',
      publicRankingOptIn: Boolean(preferences.publicRankingOptIn),
      profileVisible: Boolean(preferences.profileVisible),
      createdAt: preferences.createdAt || null,
      updatedAt: preferences.updatedAt || null,
    },
    arena: {
      official: rankingProj.official,
      developmentPreview: rankingProj.developmentPreview,
      stats: arenaStats,
      recentEvents: rankingProj.recentEvents,
      recentSubmissions,
      catalogCeiling: computeCatalogCeiling(catalog),
    },
    certificates: {
      earned,
      officialCount: earned.filter((c) => !c.isDevelopmentPreview && c.status === 'valid').length,
      previewCount: earned.filter((c) => c.isDevelopmentPreview && c.status === 'valid').length,
      availableCompleteCount: CERTIFICATE_PROGRAMS.filter((p) => p.criteriaComplete).length,
      assessmentHistory: assessmentStore.getResultsForOwner(principal.principalId),
    },
  });
}

export async function handleUpdateProfile(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  for (const field of FORBIDDEN_PROFILE_FIELDS) {
    if (field in (parsed.data || {})) {
      return jsonReply(400, {
        error: {
          code: 'PROFILE_FIELD_FORBIDDEN',
          message: `Field "${field}" cannot be modified via profile settings.`,
        },
      });
    }
  }

  const patch = {};

  if ('displayName' in (parsed.data || {})) {
    if (typeof parsed.data.displayName !== 'string') {
      return jsonReply(400, { error: { code: 'INVALID_DISPLAY_NAME', message: 'Display name must be a string.' } });
    }
    const clean = stripControlChars(parsed.data.displayName);
    if (clean.length < 2 || clean.length > 60) {
      return jsonReply(400, {
        error: { code: 'INVALID_DISPLAY_NAME', message: 'Display name must be between 2 and 60 characters.' },
      });
    }
    patch.displayName = clean;
  }

  if ('avatarId' in (parsed.data || {})) {
    const av = String(parsed.data.avatarId || '').trim();
    if (!VALID_AVATAR_IDS.has(av)) {
      return jsonReply(400, { error: { code: 'INVALID_AVATAR', message: 'Unknown built-in avatar preset.' } });
    }
    patch.avatarId = av;
  }

  if ('bio' in (parsed.data || {})) {
    if (typeof parsed.data.bio !== 'string') {
      return jsonReply(400, { error: { code: 'INVALID_BIO', message: 'Biography must be a string.' } });
    }
    const cleanBio = stripControlChars(parsed.data.bio);
    if (cleanBio.length > 220) {
      return jsonReply(400, {
        error: { code: 'INVALID_BIO', message: 'Biography must be 220 characters or fewer.' },
      });
    }
    patch.bio = cleanBio;
  }

  if ('certificateDisplayName' in (parsed.data || {})) {
    const cleanCert = stripControlChars(String(parsed.data.certificateDisplayName || ''));
    if (cleanCert.length > 0 && (cleanCert.length < 2 || cleanCert.length > 80)) {
      return jsonReply(400, {
        error: { code: 'INVALID_DISPLAY_NAME', message: 'Certificate display name must be 2–80 characters.' },
      });
    }
    patch.certificateDisplayName = cleanCert;
  }

  if (typeof parsed.data?.publicRankingOptIn === 'boolean') {
    patch.publicRankingOptIn = parsed.data.publicRankingOptIn;
  }
  if (typeof parsed.data?.profileVisible === 'boolean') {
    patch.profileVisible = parsed.data.profileVisible;
  }

  const rankingStore = deps.rankingStore || defaultRankingStore;
  const saved = rankingStore.updatePreferences(principal.principalId, patch);

  return jsonReply(200, {
    profile: {
      principalId: principal.principalId,
      displayName: saved.displayName || principal.user?.displayName || 'Development User',
      avatarId: VALID_AVATAR_IDS.has(saved.avatarId) ? saved.avatarId : 'simo-owl',
      bio: saved.bio || '',
      certificateDisplayName: saved.certificateDisplayName || '',
      publicRankingOptIn: Boolean(saved.publicRankingOptIn),
      profileVisible: Boolean(saved.profileVisible),
      createdAt: saved.createdAt || null,
      updatedAt: saved.updatedAt || null,
    },
  });
}
