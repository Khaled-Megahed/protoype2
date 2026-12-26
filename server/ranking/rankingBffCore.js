import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { isProductionEnv } from '../auth/cryptoVault.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { ARENA_PUBLIC_CATALOG } from '../arena/problems/publicCatalog.js';
import {
  ARENA_ACHIEVEMENT_COUNT,
  TOTAL_ACHIEVEMENT_COUNT,
} from '../../src/profile/achievementCatalog.js';
import { defaultRankingStore } from './rankingStore.js';
import { computeCatalogCeiling, DIFFICULTY_PARAMS, VERIFIED_XP_CONFIG } from './scoringEngine.js';

const FORBIDDEN_CLIENT_FIELDS = [
  'arenaScore',
  'arena_score',
  'verifiedXp',
  'verified_xp',
  'tier',
  'rank',
  'cleanAcCount',
  'solvedCount',
  'sEasy',
  'sMedium',
  'sHard',
  'alpha',
  'evidenceTier',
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

export async function handleGetRankingSummary(req, query = {}, deps = {}) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.rankingStore || defaultRankingStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;
  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const projection = store.getUserRankingProjection(principal.principalId, {
    isProd,
    catalog,
    passedSkillExam: Boolean(deps.passedSkillExam),
  });
  const preferences = store.getPreferences(principal.principalId);
  const effective = store.resolveEffectiveProfile(
    principal.principalId,
    principal.user?.displayName || 'Development User'
  );
  const arenaStats = store.getArenaProgressSummary(principal.principalId, { isProd, catalog });

  return jsonReply(200, {
    principal: {
      id: principal.principalId,
      displayName: effective.displayName,
      avatarId: effective.avatarId,
      principalType: principal.principalType,
      isDevelopmentIdentity: Boolean(principal.isDevelopmentIdentity),
    },
    scoreLabel: {
      ar: 'نقاط التحدي (Arena Score)',
      en: 'Arena Score',
    },
    formula: DIFFICULTY_PARAMS,
    xpConfig: VERIFIED_XP_CONFIG,
    catalogCeiling: computeCatalogCeiling(catalog),
    arenaStats,
    achievementCatalogMeta: {
      totalPlatform: TOTAL_ACHIEVEMENT_COUNT,
      arenaTotal: ARENA_ACHIEVEMENT_COUNT,
    },
    official: projection.official,
    developmentPreview: projection.developmentPreview,
    preferences,
    ratingNotice: {
      competitiveRatingImplemented: false,
      messageAr: 'نقاط التحدي (Arena Score) تقيس إنجازك في حل التحديات، وتُحتسب مرة واحدة لكل تحدٍ مقبول دون عقوبة على المحاولات الفاشلة.',
      messageEn: 'Arena Score measures your problem-solving achievement, awarded once per accepted challenge with zero penalty for failed attempts.',
    },
  });
}

export async function handleGetLeaderboard(req, query = {}, deps = {}) {
  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const includeDemo = query.previewDemo === '1' || query.demo === '1';

  if (includeDemo && isProd) {
    return jsonReply(403, {
      error: {
        code: 'DEMO_FORBIDDEN_IN_PRODUCTION',
        message: 'Demo leaderboard preview profiles are strictly forbidden in production.',
      },
    });
  }

  // Require authenticated principal when real auth is enabled
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.rankingStore || defaultRankingStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;
  const scope = typeof query.scope === 'string' ? query.scope.trim().toLowerCase() : 'global';
  const topic = typeof query.topic === 'string' ? query.topic.trim().toLowerCase() : null;

  const board = store.queryLeaderboard({
    scope,
    topic,
    nowMs: (deps.nowFn || Date.now)(),
    isProd,
    includeDemo,
    catalog,
  });

  return jsonReply(200, {
    ...board,
    isDevelopmentMode: !isProd && principal.principalType === 'development',
    disclaimer: {
      ar: 'تظهر في لوحة المتصدرين الرسمية الحسابات الدائمة الموثّقة فقط (Tier 3) التي وافقت صراحةً على الظهور العام. لا تظهر بيانات التطوير أو الحسابات غير المفعلة.',
      en: 'Official leaderboards list only permanent, opted-in accounts with Tier 3 server-verified solutions. Development identities and unverified verdicts are excluded.',
    },
  });
}

export async function handleGetRankingProfile(req, query = {}, deps = {}) {
  const principal = await resolveServerPrincipal(req, deps.bff);
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.rankingStore || defaultRankingStore;
  const catalog = deps.catalog || ARENA_PUBLIC_CATALOG;
  const isProd = Boolean(deps.bff?.isProd ?? isProductionEnv(process.env));
  const projection = store.getUserRankingProjection(principal.principalId, {
    isProd,
    catalog,
    passedSkillExam: Boolean(deps.passedSkillExam),
  });
  const preferences = store.getPreferences(principal.principalId);
  const effective = store.resolveEffectiveProfile(
    principal.principalId,
    principal.user?.displayName || 'Development User'
  );
  const arenaStats = store.getArenaProgressSummary(principal.principalId, { isProd, catalog });

  // Never expose email address in ranking profile responses.
  return jsonReply(200, {
    profile: {
      displayName: effective.displayName,
      avatarId: effective.avatarId,
      bio: effective.bio,
      principalType: principal.principalType,
      isDevelopmentIdentity: Boolean(principal.isDevelopmentIdentity),
      certificateDisplayName: effective.certificateDisplayName,
      hasCustomCertificateName: effective.hasCustomCertificateName,
      publicRankingOptIn: preferences.publicRankingOptIn,
      profileVisible: preferences.profileVisible,
      createdAt: preferences.createdAt || null,
    },
    arenaStats,
    achievementCatalogMeta: {
      totalPlatform: TOTAL_ACHIEVEMENT_COUNT,
      arenaTotal: ARENA_ACHIEVEMENT_COUNT,
    },
    official: projection.official,
    developmentPreview: projection.developmentPreview,
    recentEvents: projection.recentEvents,
  });
}

export async function handleUpdateRankingPreferences(req, rawBody, deps = {}) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  if ((principal.isDemoSession || principal.authProvider === 'demo') && parsed.data?.publicRankingOptIn === true) {
    return jsonReply(403, {
      error: {
        code: 'DEMO_LEADERBOARD_FORBIDDEN',
        message: 'Temporary demo accounts cannot opt into official public rankings.',
      },
    });
  }

  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (field in (parsed.data || {})) {
      return jsonReply(400, {
        error: {
          code: 'CLIENT_SCORE_FORBIDDEN',
          message: `Clients cannot directly write scoring or ranking field "${field}".`,
        },
      });
    }
  }

  const patch = {};
  if (typeof parsed.data.publicRankingOptIn === 'boolean') {
    patch.publicRankingOptIn = parsed.data.publicRankingOptIn;
  }
  if (typeof parsed.data.profileVisible === 'boolean') {
    patch.profileVisible = parsed.data.profileVisible;
  }
  if (typeof parsed.data.certificateDisplayName === 'string') {
    const clean = parsed.data.certificateDisplayName.trim();
    if (clean.length > 0 && (clean.length < 2 || clean.length > 80)) {
      return jsonReply(400, {
        error: {
          code: 'INVALID_DISPLAY_NAME',
          message: 'Certificate display name must be between 2 and 80 characters.',
        },
      });
    }
    patch.certificateDisplayName = clean;
  }

  const store = deps.rankingStore || defaultRankingStore;
  const preferences = store.updatePreferences(principal.principalId, patch);
  return jsonReply(200, { preferences });
}
