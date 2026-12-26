import {
  STANDALONE_LABS,
  getOfficialTracksWithProgress,
  getStandaloneLabStatus,
} from '../data/officialTracks.js';
import { evaluatePlatformAchievements } from './achievementCatalog.js';

/**
 * Pure Learner Profile domain aggregator.
 * Derives one normalized profile view model strictly from existing real sources
 * (auth provider, trackProgress, practiceHistory, mistakeTracker, ranking/arena BFF,
 * certificates BFF) — zero duplicated curriculum datasets and zero fabricated events.
 */

export function computeProfileAchievements(args) {
  return evaluatePlatformAchievements(args);
}

function buildWeeklyActivity(events, nowMs) {
  const days = [];
  const countsByDate = new Map();
  for (const ev of events) {
    const ms = Date.parse(ev.timestamp || '');
    if (!Number.isFinite(ms)) continue;
    const key = new Date(ms).toISOString().slice(0, 10);
    countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
  }
  const activeDates = new Set();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(nowMs - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const count = countsByDate.get(d) || 0;
    if (count > 0) activeDates.add(d);
    days.push({ date: d, label: d.slice(5), count });
  }
  return { days, activeDaysCount: activeDates.size };
}

function buildRealActivityTimeline({ practiceHistory, serverSummary }) {
  const seen = new Set();
  const events = [];

  const pushUnique = (ev) => {
    if (!ev?.id || !ev?.timestamp) return;
    const ms = Date.parse(ev.timestamp);
    if (!Number.isFinite(ms)) return;
    const key = `${ev.type}:${ev.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    events.push({ ...ev, timestampMs: ms });
  };

  for (const s of practiceHistory?.sessions || []) {
    pushUnique({
      id: s.sessionId || s.id,
      type: 'practice',
      titleAr: `جلسة تدريب (${s.correct ?? 0}/${s.total ?? 0})`,
      titleEn: `Practice session (${s.correct ?? 0}/${s.total ?? 0})`,
      meta: s.topic || 'all',
      timestamp: s.completedAt || s.at || s.createdAt,
      evidenceTier: 'local',
    });
  }

  const seenSubIds = new Set();
  for (const sub of serverSummary?.arena?.recentSubmissions || []) {
    if (sub?.id) seenSubIds.add(sub.id);
    pushUnique({
      id: sub.id,
      type: sub.verdict === 'AC' ? 'arena_ac' : 'arena_sub',
      titleAr: sub.verdict === 'AC' ? `حل مقبول: ${sub.problemSlug}` : `محاولة Arena (${sub.verdict}): ${sub.problemSlug}`,
      titleEn: sub.verdict === 'AC' ? `Accepted: ${sub.problemSlug}` : `Arena Attempt (${sub.verdict}): ${sub.problemSlug}`,
      meta: sub.verdict,
      timestamp: sub.createdAt,
      evidenceTier: sub.evidenceTier || 'development_unverified',
    });
  }

  for (const ev of serverSummary?.arena?.recentEvents || []) {
    if (ev?.submissionId && seenSubIds.has(ev.submissionId)) continue;
    pushUnique({
      id: ev.submissionId || ev.id,
      type: 'arena_ac',
      titleAr: `حل مقبول: ${ev.problemSlug}`,
      titleEn: `Accepted: ${ev.problemSlug}`,
      meta: 'AC',
      timestamp: ev.createdAt,
      evidenceTier: ev.evidenceTier || 'development_unverified',
    });
  }

  for (const a of serverSummary?.certificates?.assessmentHistory || []) {
    pushUnique({
      id: a.id || a.assessmentId,
      type: 'assessment',
      titleAr: `تقييم خادمي: ${a.titleAr || a.blueprintId} (${a.scorePct}%)`,
      titleEn: `Server assessment: ${a.titleEn || a.blueprintId} (${a.scorePct}%)`,
      meta: a.passed ? 'PASS' : 'FAIL',
      timestamp: a.gradedAt,
      evidenceTier: a.evidenceTier || 'tier3_verified',
    });
  }

  for (const c of serverSummary?.certificates?.earned || []) {
    pushUnique({
      id: c.certificateId,
      type: 'certificate',
      titleAr: c.isDevelopmentPreview ? `معاينة شهادة: ${c.titleAr}` : `شهادة صادرة: ${c.titleAr}`,
      titleEn: c.isDevelopmentPreview ? `Preview certificate: ${c.titleEn}` : `Certificate issued: ${c.titleEn}`,
      meta: c.isDevelopmentPreview ? 'PREVIEW' : c.status,
      timestamp: c.issuedAt,
      evidenceTier: c.isDevelopmentPreview ? 'development_unverified' : 'tier3_verified',
    });
  }

  return events.sort((a, b) => b.timestampMs - a.timestampMs);
}

function chooseNextRecommendation({ learning, practice, arena }) {
  if (practice.unresolvedMistakesCount > 0) {
    return {
      actionType: 'practice',
      target: { topic: 'weak', mode: 'guided' },
      titleAr: `راجع أخطاءك النشطة (${practice.unresolvedMistakesCount})`,
      titleEn: `Drill active mistakes (${practice.unresolvedMistakesCount})`,
      descAr: 'تدريب مركّز يعالج المفاهيم التي تحتاج تقوية قبل الانتقال.',
      descEn: 'Targeted drills reinforce concepts that need attention.',
    };
  }
  const inProgress = learning.tracks.find((t) => t.state === 'in-progress');
  if (inProgress) {
    return {
      actionType: 'lesson',
      target: inProgress.id,
      titleAr: `أكمل مسار ${inProgress.shortAr}`,
      titleEn: `Continue ${inProgress.shortEn}`,
      descAr: `أنجزت ${inProgress.completed} من ${inProgress.total} درساً (${inProgress.pct}%).`,
      descEn: `Completed ${inProgress.completed} of ${inProgress.total} lessons (${inProgress.pct}%).`,
    };
  }
  if (arena.acceptedChallenges < (arena.catalogCeiling?.publishedCount || 12)) {
    return {
      actionType: 'arena',
      target: null,
      titleAr: 'جرّب تحدياً جديداً في ساحة التحديات',
      titleEn: 'Solve a new Arena challenge',
      descAr: `تبقّى ${(arena.catalogCeiling?.publishedCount || 12) - arena.acceptedChallenges} تحدياً متاحاً في الكتالوج الأولي.`,
      descEn: `${(arena.catalogCeiling?.publishedCount || 12) - arena.acceptedChallenges} published challenges remaining.`,
    };
  }
  return {
    actionType: 'lesson',
    target: 'ds-intro',
    titleAr: 'ابدأ مسار هياكل البيانات',
    titleEn: 'Start Data Structures Intro',
    descAr: 'أساس تفاعلي واضح يمهد للمكدس والطابور وخوارزميات البحث.',
    descEn: 'Interactive foundations leading into Stack, Queue, and Search.',
  };
}

export function buildCanonicalProfile({
  auth = null,
  localProfile = null,
  tracksSummary = null,
  visitedStandalone = [],
  mistakeSummary = null,
  practiceSummary = null,
  practiceHistory = null,
  serverSummary = null,
  locale = 'ar',
  theme = 'light',
  nowMs = Date.now(),
} = {}) {
  const principalId = auth?.user?.id || localProfile?.principalId || 'simular-development-user';
  const displayName =
    localProfile?.displayName ||
    serverSummary?.profile?.displayName ||
    auth?.user?.displayName ||
    'Development User';
  const avatarId = localProfile?.avatarId || serverSummary?.profile?.avatarId || 'simo-owl';
  const bio = localProfile?.bio ?? serverSummary?.profile?.bio ?? '';
  const createdAt = serverSummary?.profile?.createdAt || localProfile?.createdAt || null;

  const tracks = getOfficialTracksWithProgress(tracksSummary).map((tr) => ({
    ...tr,
    ar: tr.shortAr,
    en: tr.shortEn,
  }));
  const standaloneLabs = STANDALONE_LABS.map((lab) =>
    getStandaloneLabStatus(lab.id, visitedStandalone)
  );

  const learning = {
    completedLessons: tracksSummary?.totalCompleted || 0,
    totalLessons: tracksSummary?.totalLessons || 62,
    tracksExplored: tracks.filter((t) => t.completed > 0).length,
    tracks,
    standaloneLabs,
  };

  const attempts = practiceSummary?.totalAnswered || 0;
  const correctAttempts = practiceSummary?.totalCorrect || 0;
  const practice = {
    attempts,
    correctAttempts,
    accuracy: attempts > 0 ? Math.round((correctAttempts / attempts) * 100) : null,
    sessionsCount: practiceSummary?.sessionsCount || 0,
    masteredConceptsCount: practiceSummary?.masteredConceptsCount || 0,
    totalConceptsCount: practiceSummary?.totalConceptsCount || 6,
    unresolvedMistakesCount: mistakeSummary?.unresolvedCount || 0,
    resolvedMistakesCount: mistakeSummary?.resolvedCount || 0,
  };

  const officialArena = serverSummary?.arena?.official || null;
  const devPreviewArena = serverSummary?.arena?.developmentPreview || null;
  const statsArena = serverSummary?.arena?.stats || null;
  const useOfficial = Boolean(officialArena && officialArena.solvedCount > 0);
  const arenaSource = useOfficial ? officialArena : devPreviewArena || officialArena;
  const catalogCeiling = serverSummary?.arena?.catalogCeiling || {
    publishedCount: 12,
    easyCount: 7,
    mediumCount: 5,
    hardCount: 0,
    totalCeiling: 182,
  };
  const arena = {
    evidenceMode:
      statsArena?.evidenceMode ||
      (useOfficial ? 'official_tier3' : devPreviewArena ? 'development_unverified' : 'none'),
    acceptedChallenges: statsArena ? statsArena.solvedCount : arenaSource?.solvedCount || 0,
    attemptedChallenges: statsArena ? statsArena.attemptedCount : 0,
    totalEligible: statsArena ? statsArena.totalEligible : catalogCeiling.publishedCount,
    cleanAcCount: arenaSource?.cleanAcCount || 0,
    arenaScore: statsArena ? statsArena.arenaScore : arenaSource?.arenaScore || 0,
    verifiedXp: officialArena?.verifiedXp || 0,
    rankTier: arenaSource?.tier || null,
    difficultyBreakdown: arenaSource?.difficultyCounts || { Easy: 0, Medium: 0, Hard: 0 },
    topicCoverage: arenaSource?.topicsCovered || [],
    topicCounts: arenaSource?.topicCounts || {},
    catalogCeiling,
    recentEvents: serverSummary?.arena?.recentEvents || [],
    recentSubmissions: serverSummary?.arena?.recentSubmissions || [],
  };

  const certificates = {
    earned: serverSummary?.certificates?.earned || [],
    officialCount: serverSummary?.certificates?.officialCount || 0,
    previewCount: serverSummary?.certificates?.previewCount || 0,
    availableCompleteCount: serverSummary?.certificates?.availableCompleteCount || 2,
    assessmentHistory: serverSummary?.certificates?.assessmentHistory || [],
  };

  const recentActivity = buildRealActivityTimeline({ practiceHistory, serverSummary });
  const weekly = buildWeeklyActivity(recentActivity, nowMs);
  const achievements = computeProfileAchievements({
    learning,
    practice,
    arena,
    certificates,
    weeklyActiveDays: weekly.activeDaysCount,
  });

  return {
    principalId,
    displayName,
    avatarId,
    bio,
    locale: locale === 'en' ? 'en' : 'ar',
    theme: theme === 'dark' ? 'dark' : 'light',
    createdAt,
    isDevelopmentIdentity: Boolean(auth?.isDevelopmentIdentity),
    authEnabled: Boolean(auth?.authEnabled),
    authProvider: auth?.user?.authProvider || 'development',
    preferences: {
      certificateDisplayName: serverSummary?.profile?.certificateDisplayName || '',
      publicRankingOptIn: Boolean(serverSummary?.profile?.publicRankingOptIn),
      profileVisible: Boolean(serverSummary?.profile?.profileVisible),
    },
    learning,
    practice,
    arena,
    achievements,
    certificates,
    recentActivity,
    weeklyActivity: weekly.days,
    nextRecommendation: chooseNextRecommendation({ learning, practice, arena }),
  };
}
