import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ARENA_ACHIEVEMENT_COUNT,
  TOTAL_ACHIEVEMENT_COUNT,
} from '../../src/profile/achievementCatalog.js';
import {
  computeAchievements,
  computeCatalogCeiling,
  computeWeightedArenaScore,
  DIFFICULTY_PARAMS,
  evaluateRankTier,
  resolveAlphaMultiplier,
  VERIFIED_XP_CONFIG,
} from './scoringEngine.js';

const DEFAULT_STATE_PATH =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), 'simular-ranking-state.json')
    : path.resolve(process.cwd(), '.simular-dev-data/ranking/state.json');

/**
 * Deterministic fictional demo profiles shown ONLY when explicitly requested
 * in non-production development preview mode. NEVER stored on disk and NEVER
 * mixed into official leaderboard entries or real user scores.
 */
const DEMO_LEADERBOARD_PROFILES = Object.freeze([
  {
    rank: 1,
    displayName: 'Demo — Nora Al-Mansouri',
    tier: 'silver',
    arenaScore: 152,
    solvedCount: 9,
    cleanAcCount: 8,
    topicsCovered: ['arrays', 'binary-search', 'queue', 'stack'],
    weeklyScore: 68,
    monthlyScore: 152,
    isDemoData: true,
  },
  {
    rank: 2,
    displayName: 'Demo — Omar Khalid',
    tier: 'silver',
    arenaScore: 118,
    solvedCount: 7,
    cleanAcCount: 6,
    topicsCovered: ['arrays', 'binary-search', 'linear-search', 'stack'],
    weeklyScore: 44,
    monthlyScore: 95,
    isDemoData: true,
  },
  {
    rank: 3,
    displayName: 'Demo — Salma Hassan',
    tier: 'bronze',
    arenaScore: 64,
    solvedCount: 4,
    cleanAcCount: 4,
    topicsCovered: ['memory', 'queue', 'stack'],
    weeklyScore: 30,
    monthlyScore: 64,
    isDemoData: true,
  },
]);

function emptyState() {
  return {
    version: 1,
    challengeStatus: {}, // key: `${ownerId}:${slug}`
    scoreEvents: [], // append-only ledger
    preferences: {}, // key: ownerId
    profiles: {}, // key: ownerId -> { displayName, principalType }
  };
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Atomic disk-backed Ranking & Scoring store (injectable memory-only mode for tests).
 * Keeps official (`tier3_verified`) and local-dev (`development_unverified`) events
 * strictly separated. Development events can NEVER enter official scores or leaderboards.
 */
export class RankingStore {
  constructor({ filePath = DEFAULT_STATE_PATH, persist = true, nowFn = Date.now } = {}) {
    this.filePath = filePath;
    this.persist = persist;
    this.nowFn = nowFn;
    this.state = emptyState();
    this.inFlightAwardKeys = new Set();
    if (this.persist) {
      this._load();
    }
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        this.state = {
          version: 1,
          challengeStatus: parsed.challengeStatus && typeof parsed.challengeStatus === 'object' ? parsed.challengeStatus : {},
          scoreEvents: Array.isArray(parsed.scoreEvents) ? parsed.scoreEvents : [],
          preferences: parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {},
          profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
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
    this.inFlightAwardKeys.clear();
  }

  _statusKey(ownerId, slug) {
    return `${String(ownerId)}:${String(slug)}`;
  }

  _getOrCreateStatus(ownerId, slug) {
    const key = this._statusKey(ownerId, slug);
    if (!this.state.challengeStatus[key]) {
      this.state.challengeStatus[key] = {
        ownerId: String(ownerId),
        problemSlug: String(slug),
        hintUsedBeforeAc: false,
        editorialUnlockedBeforeAc: false,
        firstAcSubmissionId: null,
        firstAcVersion: null,
        firstAcAt: null,
        alpha: null,
        evidenceTier: null,
        bestVerdict: null,
        attemptsCount: 0,
        updatedAt: new Date(this.nowFn()).toISOString(),
      };
    }
    return this.state.challengeStatus[key];
  }

  markHintUsedBeforeAc(ownerId, slug) {
    const status = this._getOrCreateStatus(ownerId, slug);
    if (!status.firstAcAt) {
      status.hintUsedBeforeAc = true;
      status.updatedAt = new Date(this.nowFn()).toISOString();
      this._save();
    }
    return status;
  }

  markEditorialUnlockedBeforeAc(ownerId, slug) {
    const status = this._getOrCreateStatus(ownerId, slug);
    if (!status.firstAcAt) {
      status.editorialUnlockedBeforeAc = true;
      status.updatedAt = new Date(this.nowFn()).toISOString();
      this._save();
    }
    return status;
  }

  getChallengeStatus(ownerId, slug) {
    return this.state.challengeStatus[this._statusKey(ownerId, slug)] || null;
  }

  recordSubmissionOutcome({
    ownerId,
    principalType = 'development',
    displayName = 'Learner',
    submission,
    problem,
  }) {
    const cleanOwner = String(ownerId || '');
    if (!cleanOwner || !problem?.slug || !submission) {
      return { awarded: false, event: null, evidenceTier: null };
    }

    this.state.profiles[cleanOwner] = {
      displayName: String(displayName || 'Learner').slice(0, 80),
      principalType: principalType === 'account' ? 'account' : 'development',
    };

    const status = this._getOrCreateStatus(cleanOwner, problem.slug);
    status.attemptsCount = (status.attemptsCount || 0) + 1;
    status.updatedAt = new Date(this.nowFn()).toISOString();

    const verdict = submission.verdict;
    if (verdict === 'AC') {
      status.bestVerdict = 'AC';
    } else if (status.bestVerdict !== 'AC') {
      status.bestVerdict = verdict || status.bestVerdict;
    }

    // Ordinary failed debugging attempts never affect Arena Score.
    if (verdict !== 'AC') {
      this._save();
      return { awarded: false, event: null, evidenceTier: null };
    }

    // Only genuinely isolated production Judge runs for permanent accounts create Tier 3 evidence.
    const evidenceTier =
      principalType === 'account' &&
      submission.productionIsolated === true &&
      submission.evidenceTier === 'tier3_verified'
        ? 'tier3_verified'
        : 'development_unverified';

    const problemId = problem.id || problem.slug;
    const idempotencyKey = `arena-ac:${cleanOwner}:${problemId}:${evidenceTier}`;

    if (this.inFlightAwardKeys.has(idempotencyKey)) {
      return { awarded: false, event: null, evidenceTier, duplicate: true };
    }

    this.inFlightAwardKeys.add(idempotencyKey);
    try {
      const existing = this.state.scoreEvents.find(
        (e) =>
          e.idempotencyKey === idempotencyKey ||
          (e.ownerId === cleanOwner &&
            e.problemId === problemId &&
            e.evidenceTier === evidenceTier)
      );
      if (existing) {
        this._save();
        return { awarded: false, event: existing, evidenceTier, duplicate: true };
      }

      const alpha = resolveAlphaMultiplier({
        hintUsedBeforeAc: status.hintUsedBeforeAc,
        editorialUnlockedBeforeAc: status.editorialUnlockedBeforeAc,
      });
      const params = DIFFICULTY_PARAMS[problem.difficulty] || DIFFICULTY_PARAMS.Easy;
      const effectiveCredit = Math.round(params.base * alpha * 100) / 100;
      const xpAwarded =
        evidenceTier === 'tier3_verified' && alpha > 0
          ? Math.round((VERIFIED_XP_CONFIG[problem.difficulty] || 0) * alpha)
          : 0;

      const createdAt = submission.judgedAt || submission.createdAt || new Date(this.nowFn()).toISOString();
      const event = {
        id: crypto.randomUUID(),
        idempotencyKey,
        ownerId: cleanOwner,
        principalType: principalType === 'account' ? 'account' : 'development',
        problemId,
        problemSlug: problem.slug,
        problemVersion: problem.version || 1,
        submissionId: submission.id || null,
        difficulty: problem.difficulty,
        topics: Array.isArray(problem.topics) ? [...problem.topics] : [],
        baseCredit: params.base,
        alpha,
        effectiveCredit,
        xpAwarded,
        evidenceTier,
        createdAt,
      };

      this.state.scoreEvents.push(event);

      if (!status.firstAcAt || evidenceTier === 'tier3_verified') {
        status.firstAcSubmissionId = submission.id || null;
        status.firstAcVersion = problem.version || 1;
        status.firstAcAt = createdAt;
        status.alpha = alpha;
        status.evidenceTier = evidenceTier;
      }

      this._save();
      return { awarded: true, event, evidenceTier, duplicate: false };
    } finally {
      this.inFlightAwardKeys.delete(idempotencyKey);
    }
  }

  /**
   * Idempotent outbox/event replay entry point. Replaying an existing event
   * NEVER awards points twice.
   */
  replayScoreEvent(event) {
    if (!event?.ownerId || !event?.problemId || !event?.evidenceTier) {
      return { inserted: false, duplicate: false };
    }
    const idempotencyKey =
      event.idempotencyKey ||
      `arena-ac:${event.ownerId}:${event.problemId}:${event.evidenceTier}`;
    const exists = this.state.scoreEvents.some(
      (e) =>
        e.idempotencyKey === idempotencyKey ||
        (e.ownerId === event.ownerId &&
          e.problemId === event.problemId &&
          e.evidenceTier === event.evidenceTier)
    );
    if (exists) {
      return { inserted: false, duplicate: true };
    }
    this.state.scoreEvents.push({
      ...event,
      id: event.id || crypto.randomUUID(),
      idempotencyKey,
    });
    this._save();
    return { inserted: true, duplicate: false };
  }

  getEventsForOwner(ownerId, { evidenceTier = null } = {}) {
    return this.state.scoreEvents.filter(
      (e) =>
        e.ownerId === String(ownerId) &&
        (!evidenceTier || e.evidenceTier === evidenceTier)
    );
  }

  getPreferences(ownerId) {
    const existing = this.state.preferences[String(ownerId)] || {};
    return {
      displayName: typeof existing.displayName === 'string' ? existing.displayName : '',
      avatarId: typeof existing.avatarId === 'string' && existing.avatarId ? existing.avatarId : 'simo-owl',
      bio: typeof existing.bio === 'string' ? existing.bio : '',
      publicRankingOptIn: Boolean(existing.publicRankingOptIn),
      profileVisible: Boolean(existing.profileVisible),
      certificateDisplayName: existing.certificateDisplayName || '',
      createdAt: existing.createdAt || null,
      updatedAt: existing.updatedAt || null,
    };
  }

  updatePreferences(ownerId, patch = {}) {
    const current = this.getPreferences(ownerId);
    const nowIso = new Date(this.nowFn()).toISOString();
    const next = {
      displayName:
        typeof patch.displayName === 'string'
          ? patch.displayName.trim().slice(0, 60)
          : current.displayName,
      avatarId:
        typeof patch.avatarId === 'string' && patch.avatarId.trim()
          ? patch.avatarId.trim().slice(0, 40)
          : current.avatarId,
      bio:
        typeof patch.bio === 'string'
          ? patch.bio.trim().slice(0, 220)
          : current.bio,
      publicRankingOptIn:
        typeof patch.publicRankingOptIn === 'boolean'
          ? patch.publicRankingOptIn
          : current.publicRankingOptIn,
      profileVisible:
        typeof patch.profileVisible === 'boolean'
          ? patch.profileVisible
          : current.profileVisible,
      certificateDisplayName:
        typeof patch.certificateDisplayName === 'string'
          ? patch.certificateDisplayName.trim().slice(0, 80)
          : current.certificateDisplayName,
      createdAt: current.createdAt || nowIso,
      updatedAt: nowIso,
    };
    this.state.preferences[String(ownerId)] = next;
    if (patch.displayName !== undefined && this.state.profiles[String(ownerId)]) {
      this.state.profiles[String(ownerId)] = {
        ...this.state.profiles[String(ownerId)],
        displayName: next.displayName || this.state.profiles[String(ownerId)].displayName,
      };
    }
    this._save();
    return next;
  }

  /**
   * Resolves the canonical display identity for an owner using persisted profile preferences
   * with a safe fallback (never overwriting an existing custom display name).
   */
  resolveEffectiveProfile(ownerId, fallbackDisplayName = 'Development User') {
    const prefs = this.getPreferences(ownerId);
    const displayName = prefs.displayName || fallbackDisplayName || 'Development User';
    const avatarId = prefs.avatarId || 'simo-owl';
    const bio = prefs.bio || '';
    const certificateDisplayName = prefs.certificateDisplayName || displayName;
    return {
      displayName,
      avatarId,
      bio,
      certificateDisplayName,
      hasCustomCertificateName: Boolean(prefs.certificateDisplayName),
      publicRankingOptIn: Boolean(prefs.publicRankingOptIn),
      profileVisible: Boolean(prefs.profileVisible),
      createdAt: prefs.createdAt || null,
      updatedAt: prefs.updatedAt || null,
    };
  }

  /**
   * Single authoritative Arena completion summary derived strictly from the published
   * problem catalog + persisted RankingStore scoreEvents/challengeStatus.
   * Ensures Arena Catalog, Arena Ranking, and Main Profile always agree on counts.
   */
  getArenaProgressSummary(ownerId, { isProd = false, catalog = [] } = {}) {
    const publishedProblems = (Array.isArray(catalog) ? catalog : []).filter(
      (p) => p && p.publishedStatus === 'published' && p.slug
    );
    const publishedSlugs = new Set(publishedProblems.map((p) => p.slug));
    const totalEligible = publishedSlugs.size;

    const projection = this.getUserRankingProjection(ownerId, { isProd, catalog });
    const useOfficial = projection.official.solvedCount > 0;
    const activeTier = useOfficial || isProd ? 'tier3_verified' : 'development_unverified';
    const activeProj = useOfficial
      ? projection.official
      : !isProd && projection.developmentPreview
      ? projection.developmentPreview
      : projection.official;
    const evidenceMode = useOfficial
      ? 'official_tier3'
      : !isProd && projection.developmentPreview && projection.developmentPreview.solvedCount > 0
      ? 'development_unverified'
      : 'none';

    const solvedSet = new Set();
    for (const ev of this.getEventsForOwner(ownerId, { evidenceTier: activeTier })) {
      if (ev.problemSlug && publishedSlugs.has(ev.problemSlug)) {
        solvedSet.add(ev.problemSlug);
      }
    }

    const attemptedSet = new Set();
    const prefix = `${String(ownerId)}:`;
    for (const [key, st] of Object.entries(this.state.challengeStatus)) {
      if (!key.startsWith(prefix) || !st?.problemSlug) continue;
      if (!publishedSlugs.has(st.problemSlug)) continue;
      if (Number(st.attemptsCount) > 0 && !solvedSet.has(st.problemSlug)) {
        attemptedSet.add(st.problemSlug);
      }
    }

    const solvedSlugs = [...solvedSet];
    const attemptedSlugs = [...attemptedSet];
    const statusBySlug = {};
    for (const slug of attemptedSlugs) statusBySlug[slug] = 'attempted';
    for (const slug of solvedSlugs) statusBySlug[slug] = 'solved';

    return {
      totalEligible,
      solvedCount: solvedSlugs.length,
      attemptedCount: attemptedSlugs.length,
      officialSolvedCount: projection.official.solvedCount,
      arenaScore: activeProj?.arenaScore || 0,
      evidenceMode,
      solvedSlugs,
      attemptedSlugs,
      statusBySlug,
      totalAchievementsCatalog: TOTAL_ACHIEVEMENT_COUNT,
      arenaAchievementsTotal: ARENA_ACHIEVEMENT_COUNT,
    };
  }

  _buildProjection(events, { catalog = [], passedSkillExam = false }) {
    const ceiling = computeCatalogCeiling(catalog);
    const scoreSummary = computeWeightedArenaScore(events);
    const tierResult = evaluateRankTier({
      cleanAcCount: scoreSummary.cleanAcCount,
      mediumCleanAcCount: scoreSummary.cleanDifficultyCounts.Medium,
      hardCleanAcCount: scoreSummary.cleanDifficultyCounts.Hard,
      distinctTopicsCount: scoreSummary.topicsCovered.length,
      publishedCatalogSize: ceiling.publishedCount,
      catalogHardCount: ceiling.hardCount,
      passedSkillExam,
    });
    const achievements = computeAchievements({ scoreSummary, tierResult });
    return {
      ...scoreSummary,
      tier: tierResult,
      achievements,
      catalogCeiling: ceiling,
    };
  }

  getUserRankingProjection(ownerId, { isProd = false, catalog = [], passedSkillExam = false } = {}) {
    const officialEvents = this.getEventsForOwner(ownerId, { evidenceTier: 'tier3_verified' });
    const official = this._buildProjection(officialEvents, { catalog, passedSkillExam });

    const developmentPreview = isProd
      ? null
      : {
          isDevelopmentPreview: true,
          warning: 'Computed from development_unverified local Judge verdicts. Not valid for official rankings or certificates.',
          ...this._buildProjection(
            this.getEventsForOwner(ownerId, { evidenceTier: 'development_unverified' }),
            { catalog, passedSkillExam: false }
          ),
        };

    return {
      official,
      developmentPreview,
      recentEvents: this.getEventsForOwner(ownerId)
        .filter((e) => !isProd || e.evidenceTier === 'tier3_verified')
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, 30),
    };
  }

  /**
   * Queries official leaderboard entries.
   * STRICT EXCLUSIONS:
   * - Never includes `development` principalType.
   * - Never includes `development_unverified` events.
   * - Never includes accounts without `publicRankingOptIn === true`.
   * - Never includes email addresses or private fields.
   */
  queryLeaderboard({
    scope = 'global',
    topic = null,
    nowMs = this.nowFn(),
    isProd = false,
    includeDemo = false,
    catalog = [],
  } = {}) {
    const cleanScope = ['global', 'weekly', 'monthly', 'topic'].includes(scope) ? scope : 'global';
    const cleanTopic = topic ? String(topic).trim().toLowerCase() : null;
    const windowMs =
      cleanScope === 'weekly'
        ? 7 * 24 * 60 * 60 * 1000
        : cleanScope === 'monthly'
        ? 30 * 24 * 60 * 60 * 1000
        : null;

    const owners = new Set(
      this.state.scoreEvents
        .filter((e) => e.evidenceTier === 'tier3_verified' && e.principalType === 'account')
        .map((e) => e.ownerId)
    );

    const entries = [];
    for (const ownerId of owners) {
      const prefs = this.getPreferences(ownerId);
      const profile = this.state.profiles[ownerId];
      if (!prefs.publicRankingOptIn || !profile || profile.principalType !== 'account') {
        continue;
      }

      const eligibleEvents = this.state.scoreEvents.filter((e) => {
        if (e.ownerId !== ownerId) return false;
        if (e.evidenceTier !== 'tier3_verified') return false;
        if (e.principalType !== 'account') return false;
        if (windowMs !== null) {
          const ts = Date.parse(e.createdAt || 0);
          if (!Number.isFinite(ts) || nowMs - ts > windowMs) return false;
        }
        if (cleanScope === 'topic' && cleanTopic && cleanTopic !== 'all') {
          if (!Array.isArray(e.topics) || !e.topics.includes(cleanTopic)) return false;
        }
        return true;
      });

      if (eligibleEvents.length === 0) continue;
      const proj = this._buildProjection(eligibleEvents, { catalog });
      entries.push({
        displayName: profile.displayName,
        tier: proj.tier.tier,
        arenaScore: proj.arenaScore,
        solvedCount: proj.solvedCount,
        cleanAcCount: proj.cleanAcCount,
        topicsCovered: proj.topicsCovered,
        isDemoData: false,
      });
    }

    entries.sort((a, b) => {
      if (b.arenaScore !== a.arenaScore) return b.arenaScore - a.arenaScore;
      if (b.cleanAcCount !== a.cleanAcCount) return b.cleanAcCount - a.cleanAcCount;
      return a.displayName.localeCompare(b.displayName);
    });

    const ranked = entries.map((e, i) => ({ rank: i + 1, ...e }));

    let demoEntries = [];
    if (includeDemo && !isProd) {
      demoEntries = DEMO_LEADERBOARD_PROFILES
        .filter((d) => {
          if (cleanScope === 'topic' && cleanTopic && cleanTopic !== 'all') {
            return d.topicsCovered.includes(cleanTopic);
          }
          return true;
        })
        .map((d) => ({
          rank: d.rank,
          displayName: d.displayName,
          tier: d.tier,
          arenaScore:
            cleanScope === 'weekly'
              ? d.weeklyScore
              : cleanScope === 'monthly'
              ? d.monthlyScore
              : d.arenaScore,
          solvedCount: d.solvedCount,
          cleanAcCount: d.cleanAcCount,
          topicsCovered: d.topicsCovered,
          isDemoData: true,
        }))
        .sort((a, b) => b.arenaScore - a.arenaScore)
        .map((d, idx) => ({ ...d, rank: idx + 1 }));
    }

    return {
      scope: cleanScope,
      topic: cleanTopic,
      entries: ranked,
      totalOfficialEntries: ranked.length,
      demoEntries,
    };
  }
}

export const defaultRankingStore = new RankingStore({ persist: true });
