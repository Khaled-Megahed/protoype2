/**
 * Single authoritative SIMULAR achievement catalog and pure evaluators.
 * Shared across server ranking engine and client profile aggregator so
 * Arena Milestones (6 items) and Platform Achievements (13 items) never diverge.
 *
 * Preserves canonical IDs and criteria; zero React/DOM/Node-only imports.
 */

const TIER_ORDER = ['unranked', 'bronze', 'silver', 'gold', 'platinum', 'diamond'];

export const ARENA_ACHIEVEMENT_COUNT = 6;
export const TOTAL_ACHIEVEMENT_COUNT = 13;

export const ACHIEVEMENT_CATALOG = Object.freeze([
  // --- Arena category (6 canonical server milestones) ---
  {
    id: 'first-ac',
    legacyAlias: 'arena-first-ac',
    category: 'arena',
    titleAr: 'أول قبول رسمي',
    titleEn: 'First Accepted',
    descAr: 'حل أول تحدٍ في ساحة التحديات.',
    descEn: 'Solve your first Arena challenge.',
    target: 1,
  },
  {
    id: 'clean-thinker',
    legacyAlias: 'arena-clean-three',
    category: 'arena',
    titleAr: 'حل مستقل',
    titleEn: 'Independent Solver',
    descAr: 'إكمال 3 تحديات نظيفة دون تلميحات أو شرح.',
    descEn: 'Complete 3 clean solves without hints or editorials.',
    target: 3,
  },
  {
    id: 'medium-solver',
    legacyAlias: 'arena-medium-pair',
    category: 'arena',
    titleAr: 'اجتياز المتوسط',
    titleEn: 'Medium Challenger',
    descAr: 'حل تحديَين بمستوى Medium.',
    descEn: 'Solve 2 Medium-difficulty challenges.',
    target: 2,
  },
  {
    id: 'topic-explorer',
    category: 'arena',
    titleAr: 'مستكشف المواضيع',
    titleEn: 'Topic Explorer',
    descAr: 'تغطية 3 مواضيع مختلفة على الأقل.',
    descEn: 'Solve problems across at least 3 distinct topics.',
    target: 3,
  },
  {
    id: 'bronze-tier',
    category: 'arena',
    titleAr: 'شارة البرونز',
    titleEn: 'Bronze Milestone',
    descAr: 'بلوغ مستوى Bronze في ساحة التحديات.',
    descEn: 'Reach Bronze tier in SIMULAR Arena.',
    target: 1,
  },
  {
    id: 'silver-tier',
    category: 'arena',
    titleAr: 'شارة الفضة',
    titleEn: 'Silver Milestone',
    descAr: 'بلوغ مستوى Silver في ساحة التحديات.',
    descEn: 'Reach Silver tier in SIMULAR Arena.',
    target: 1,
  },

  // --- Learning category (3 milestones) ---
  {
    id: 'first-lesson',
    category: 'learning',
    titleAr: 'الخطوة الأولى',
    titleEn: 'First Lesson Complete',
    descAr: 'إكمال أول درس تفاعلي في أحد مسارات SIMULAR.',
    descEn: 'Complete your first interactive lesson in any track.',
    target: 1,
  },
  {
    id: 'track-explorer',
    category: 'learning',
    titleAr: 'استكشاف المسارات',
    titleEn: 'Track Explorer',
    descAr: 'بدء التعلّم في 3 مسارات مختلفة على الأقل.',
    descEn: 'Start learning across at least 3 distinct curriculum tracks.',
    target: 3,
  },
  {
    id: 'track-finisher',
    category: 'learning',
    titleAr: 'إتمام مسار كامل',
    titleEn: 'Track Finisher',
    descAr: 'إنهاء 100% من دروس أحد المسارات الستة.',
    descEn: 'Finish 100% of lessons in any of the 6 core tracks.',
    target: 1,
  },

  // --- Practice category (1 milestone) ---
  {
    id: 'practice-starter',
    category: 'practice',
    titleAr: 'بداية التدريب',
    titleEn: 'Practice Starter',
    descAr: 'الإجابة عن 10 أسئلة تدريب أو اختبار.',
    descEn: 'Attempt at least 10 practice or exam questions.',
    target: 10,
  },

  // --- Mastery category (1 milestone) ---
  {
    id: 'concept-master',
    category: 'mastery',
    titleAr: 'إتقان مفهوم',
    titleEn: 'Concept Master',
    descAr: 'تحقيق معيار الإتقان المستقل في مفهوم واحد على الأقل.',
    descEn: 'Earn independent mastery in at least 1 core CS concept.',
    target: 1,
  },

  // --- Consistency category (1 milestone) ---
  {
    id: 'consistent-learner',
    category: 'consistency',
    titleAr: 'انتظام أسبوعي',
    titleEn: 'Weekly Consistency',
    descAr: 'تسجيل نشاط تعليمي فعلي في 3 أيام مختلفة خلال آخر 7 أيام.',
    descEn: 'Record real learning activity on 3 distinct days in the past 7 days.',
    target: 3,
  },

  // --- Credentials category (1 milestone) ---
  {
    id: 'verified-credential',
    category: 'credentials',
    titleAr: 'شهادة رسمية موثّقة',
    titleEn: 'Official Verified Credential',
    descAr: 'إصدار شهادة رسمية معتمدة بعد اجتياز تقييم المسار والتحديات المطلوبة.',
    descEn: 'Earn an official verified certificate by passing a track capstone and required challenges.',
    target: 1,
  },
]);

const CATALOG_BY_ID = new Map(ACHIEVEMENT_CATALOG.map((item) => [item.id, item]));

function formatAchievement(def, current, unlocked) {
  return {
    id: def.id,
    category: def.category,
    titleAr: def.titleAr,
    titleEn: def.titleEn,
    descAr: def.descAr,
    descEn: def.descEn,
    descriptionAr: def.descAr,
    descriptionEn: def.descEn,
    current: Math.min(def.target, Math.max(0, Number(current) || 0)),
    target: def.target,
    unlocked: Boolean(unlocked),
  };
}

/**
 * Evaluates the 6 canonical Arena achievements.
 * Used identically by server ranking projection and client profile aggregation.
 */
export function evaluateArenaAchievements({ scoreSummary, tierResult } = {}) {
  const solved = scoreSummary?.solvedCount || 0;
  const clean = scoreSummary?.cleanAcCount || 0;
  const medium = scoreSummary?.difficultyCounts?.Medium || 0;
  const topics = Array.isArray(scoreSummary?.topicsCovered) ? scoreSummary.topicsCovered.length : 0;
  const tier = tierResult?.tier || 'unranked';
  const tierIdx = TIER_ORDER.indexOf(tier);
  const bronzeReached = tierIdx >= TIER_ORDER.indexOf('bronze');
  const silverReached = tierIdx >= TIER_ORDER.indexOf('silver');

  return [
    formatAchievement(CATALOG_BY_ID.get('first-ac'), solved, solved >= 1),
    formatAchievement(CATALOG_BY_ID.get('clean-thinker'), clean, clean >= 3),
    formatAchievement(CATALOG_BY_ID.get('medium-solver'), medium, medium >= 2),
    formatAchievement(CATALOG_BY_ID.get('topic-explorer'), topics, topics >= 3),
    formatAchievement(CATALOG_BY_ID.get('bronze-tier'), bronzeReached ? 1 : 0, bronzeReached),
    formatAchievement(CATALOG_BY_ID.get('silver-tier'), silverReached ? 1 : 0, silverReached),
  ];
}

/**
 * Evaluates all 13 canonical platform achievements, reusing evaluateArenaAchievements
 * for the 6 Arena milestones so counts and earned states strictly agree everywhere.
 */
export function evaluatePlatformAchievements({
  learning,
  practice,
  arena,
  certificates,
  weeklyActiveDays = 0,
} = {}) {
  const completedLessons = learning?.completedLessons || 0;
  const tracksExplored = learning?.tracksExplored || 0;
  const completedTracks = (learning?.tracks || []).filter((t) => t.state === 'completed').length;
  const practiceAttempts = practice?.attempts || 0;
  const masteredConcepts = practice?.masteredConceptsCount || 0;
  const officialCerts = certificates?.officialCount || 0;

  const arenaItems = evaluateArenaAchievements({
    scoreSummary: {
      solvedCount: arena?.acceptedChallenges ?? arena?.solvedCount ?? 0,
      cleanAcCount: arena?.cleanAcCount ?? 0,
      difficultyCounts: arena?.difficultyBreakdown ?? arena?.difficultyCounts ?? { Easy: 0, Medium: 0, Hard: 0 },
      topicsCovered: arena?.topicCoverage ?? arena?.topicsCovered ?? [],
    },
    tierResult: arena?.rankTier || arena?.tier || { tier: 'unranked' },
  });

  return [
    formatAchievement(CATALOG_BY_ID.get('first-lesson'), completedLessons, completedLessons >= 1),
    formatAchievement(CATALOG_BY_ID.get('track-explorer'), tracksExplored, tracksExplored >= 3),
    formatAchievement(CATALOG_BY_ID.get('track-finisher'), completedTracks, completedTracks >= 1),
    formatAchievement(CATALOG_BY_ID.get('practice-starter'), practiceAttempts, practiceAttempts >= 10),
    formatAchievement(CATALOG_BY_ID.get('concept-master'), masteredConcepts, masteredConcepts >= 1),
    ...arenaItems,
    formatAchievement(CATALOG_BY_ID.get('consistent-learner'), weeklyActiveDays, weeklyActiveDays >= 3),
    formatAchievement(CATALOG_BY_ID.get('verified-credential'), officialCerts, officialCerts >= 1),
  ];
}

export function summarizeAchievements(items = []) {
  const list = Array.isArray(items) ? items : [];
  const earned = list.filter((a) => a.unlocked).length;
  const arenaItems = list.filter((a) => a.category === 'arena');
  const arenaEarned = arenaItems.filter((a) => a.unlocked).length;
  const byCategory = {};
  for (const item of list) {
    const cat = item.category || 'other';
    if (!byCategory[cat]) byCategory[cat] = { total: 0, earned: 0 };
    byCategory[cat].total += 1;
    if (item.unlocked) byCategory[cat].earned += 1;
  }
  return {
    total: list.length,
    earned,
    locked: list.length - earned,
    arenaTotal: arenaItems.length,
    arenaEarned,
    byCategory,
  };
}
