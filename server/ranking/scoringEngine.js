import { evaluateArenaAchievements } from '../../src/profile/achievementCatalog.js';

/**
 * SIMULAR v3.1 Weighted Arena Score (WAS) & Rank Tier Engine.
 *
 * Pure, zero-I/O calculation service.
 * IMPORTANT: Arena Score is an achievement score, NOT Elo, Glicko, or Skill Rating.
 * Glicko-2 is reserved for a future real-time contest system.
 */

export const DIFFICULTY_PARAMS = Object.freeze({
  Easy: Object.freeze({ base: 10, decay: 0.88 }),
  Medium: Object.freeze({ base: 30, decay: 0.94 }),
  Hard: Object.freeze({ base: 75, decay: 0.97 }),
});

export const VERIFIED_XP_CONFIG = Object.freeze({
  Easy: 25,
  Medium: 60,
  Hard: 140,
  CapstonePass: 100,
});

export const TIER_ORDER = Object.freeze([
  'unranked',
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
]);

export const TIER_LABELS = Object.freeze({
  unranked: { ar: 'غير مصنّف', en: 'Unranked' },
  bronze: { ar: 'برونزي (Bronze)', en: 'Bronze' },
  silver: { ar: 'فضي (Silver)', en: 'Silver' },
  gold: { ar: 'ذهبي (Gold)', en: 'Gold' },
  platinum: { ar: 'بلاتيني (Platinum)', en: 'Platinum' },
  diamond: { ar: 'ماسي (Diamond)', en: 'Diamond' },
});

/**
 * Resolves the first-AC alpha multiplier based on prior assistance before the first AC.
 * - Editorial unlocked before first AC: 0.00
 * - Eligible hint used before first AC: 0.85
 * - Clean solve without hints/editorial: 1.00
 */
export function resolveAlphaMultiplier({
  hintUsedBeforeAc = false,
  editorialUnlockedBeforeAc = false,
} = {}) {
  if (editorialUnlockedBeforeAc) return 0.0;
  if (hintUsedBeforeAc) return 0.85;
  return 1.0;
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/**
 * Computes Weighted Arena Score (WAS) from append-only AC score events.
 * Formula per difficulty d:
 *   S_d = sum(c_k * gamma_d^(k - 1))   with c_k sorted descending within difficulty d
 * Total:
 *   WAS = round(S_easy + S_medium + S_hard)
 */
export function computeWeightedArenaScore(
  events = [],
  { xpConfig = VERIFIED_XP_CONFIG } = {}
) {
  // Deduplicate strictly by problemId (earliest createdAt wins — idempotent across replays).
  const byProblem = new Map();
  const sorted = [...(Array.isArray(events) ? events : [])].sort((a, b) => {
    const tA = Date.parse(a?.createdAt || 0) || 0;
    const tB = Date.parse(b?.createdAt || 0) || 0;
    if (tA !== tB) return tA - tB;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });

  for (const ev of sorted) {
    const pid = ev?.problemId || ev?.problemSlug;
    if (!pid || byProblem.has(pid)) continue;
    const params = DIFFICULTY_PARAMS[ev.difficulty];
    if (!params) continue;
    const alpha =
      typeof ev.alpha === 'number' && [0, 0.85, 1].includes(ev.alpha)
        ? ev.alpha
        : resolveAlphaMultiplier(ev);
    byProblem.set(pid, {
      ...ev,
      problemId: pid,
      difficulty: ev.difficulty,
      baseCredit: params.base,
      alpha,
      effectiveCredit: round2(params.base * alpha),
      topics: Array.isArray(ev.topics) ? ev.topics : [],
    });
  }

  const creditsByDifficulty = { Easy: [], Medium: [], Hard: [] };
  const difficultyCounts = { Easy: 0, Medium: 0, Hard: 0 };
  const cleanDifficultyCounts = { Easy: 0, Medium: 0, Hard: 0 };
  const topicsSet = new Set();
  const topicCounts = {};

  let cleanAcCount = 0;
  let verifiedXp = 0;

  for (const ev of byProblem.values()) {
    creditsByDifficulty[ev.difficulty].push(ev.effectiveCredit);
    difficultyCounts[ev.difficulty] += 1;

    if (ev.alpha === 1) {
      cleanAcCount += 1;
      cleanDifficultyCounts[ev.difficulty] += 1;
    }

    const baseXp = Number(xpConfig?.[ev.difficulty] || 0);
    if (ev.evidenceTier === 'tier3_verified' && ev.alpha > 0) {
      verifiedXp += Math.round(baseXp * ev.alpha);
    }

    for (const t of ev.topics) {
      const clean = String(t || '').trim();
      if (!clean) continue;
      topicsSet.add(clean);
      topicCounts[clean] = (topicCounts[clean] || 0) + 1;
    }
  }

  const subscores = { Easy: 0, Medium: 0, Hard: 0 };
  for (const diff of ['Easy', 'Medium', 'Hard']) {
    const { decay } = DIFFICULTY_PARAMS[diff];
    const sortedCredits = creditsByDifficulty[diff].sort((a, b) => b - a);
    let total = 0;
    for (let i = 0; i < sortedCredits.length; i += 1) {
      total += sortedCredits[i] * Math.pow(decay, i);
    }
    subscores[diff] = round2(total);
  }

  const rawTotal = subscores.Easy + subscores.Medium + subscores.Hard;
  const arenaScore = Math.round(rawTotal);

  return {
    arenaScore,
    rawTotal: round2(rawTotal),
    subscores: {
      Easy: subscores.Easy,
      Medium: subscores.Medium,
      Hard: subscores.Hard,
    },
    verifiedXp,
    solvedCount: byProblem.size,
    cleanAcCount,
    difficultyCounts,
    cleanDifficultyCounts,
    topicsCovered: [...topicsSet].sort(),
    topicCounts,
    deduplicatedEvents: [...byProblem.values()],
  };
}

/**
 * Computes the exact theoretical ceiling of the currently published Arena catalog.
 * Current 12-problem catalog: 7 Easy (49.28) + 5 Medium (133.05) + 0 Hard (0) = 182.33 -> 182.
 */
export function computeCatalogCeiling(catalog = []) {
  const published = (Array.isArray(catalog) ? catalog : []).filter(
    (p) => !p.publishedStatus || p.publishedStatus === 'published'
  );
  const events = published.map((p, i) => ({
    id: `ceil-${i}`,
    problemId: p.id || p.slug,
    problemSlug: p.slug,
    difficulty: p.difficulty,
    alpha: 1.0,
    topics: p.topics || [],
    createdAt: new Date(i + 1).toISOString(),
  }));
  const res = computeWeightedArenaScore(events);
  return {
    publishedCount: published.length,
    easyCount: res.difficultyCounts.Easy,
    mediumCount: res.difficultyCounts.Medium,
    hardCount: res.difficultyCounts.Hard,
    sEasy: res.subscores.Easy,
    sMedium: res.subscores.Medium,
    sHard: res.subscores.Hard,
    rawTotal: res.rawTotal,
    totalCeiling: res.arenaScore,
  };
}

/**
 * Evaluates transparent milestone Rank Tier gates.
 * NEVER awards a higher tier based solely on numerical Arena Score.
 * Gold requires >= 1 Hard AC (locked while catalog has 0 Hard challenges).
 * Platinum requires >= 30 published challenges.
 * Diamond is reserved for the future Glicko-2 contest system.
 */
export function evaluateRankTier({
  cleanAcCount = 0,
  mediumCleanAcCount = 0,
  hardCleanAcCount = 0,
  distinctTopicsCount = 0,
  publishedCatalogSize = 12,
  catalogHardCount = 0,
  passedSkillExam = false,
} = {}) {
  const bronzeEligible = cleanAcCount >= 1;
  const silverEligible =
    cleanAcCount >= 5 && mediumCleanAcCount >= 2 && distinctTopicsCount >= 2;
  const goldCatalogReady = catalogHardCount > 0;
  const goldEligible =
    goldCatalogReady &&
    cleanAcCount >= 10 &&
    mediumCleanAcCount >= 5 &&
    hardCleanAcCount >= 1 &&
    distinctTopicsCount >= 3;
  const platinumCatalogReady = publishedCatalogSize >= 30;
  const platinumEligible =
    platinumCatalogReady &&
    cleanAcCount >= 18 &&
    hardCleanAcCount >= 4 &&
    Boolean(passedSkillExam);

  let tier = 'unranked';
  if (bronzeEligible) tier = 'bronze';
  if (silverEligible) tier = 'silver';
  if (goldEligible) tier = 'gold';
  if (platinumEligible) tier = 'platinum';

  const tiers = [
    {
      id: 'bronze',
      labelAr: TIER_LABELS.bronze.ar,
      labelEn: TIER_LABELS.bronze.en,
      unlocked: bronzeEligible,
      locked: false,
      reserved: false,
      requirements: [
        { key: 'cleanAc', current: cleanAcCount, target: 1, met: cleanAcCount >= 1, ar: 'حل مقبول واحد بدون تلميح أو شرح', en: '1 clean accepted solution (no hints/editorial)' },
      ],
    },
    {
      id: 'silver',
      labelAr: TIER_LABELS.silver.ar,
      labelEn: TIER_LABELS.silver.en,
      unlocked: silverEligible,
      locked: false,
      reserved: false,
      requirements: [
        { key: 'cleanAc', current: cleanAcCount, target: 5, met: cleanAcCount >= 5, ar: '5 حلول نظيفة مقبولة', en: '5 clean accepted solutions' },
        { key: 'mediumCleanAc', current: mediumCleanAcCount, target: 2, met: mediumCleanAcCount >= 2, ar: 'حلّان نظيفان بمستوى Medium', en: '2 clean Medium accepted solutions' },
        { key: 'topics', current: distinctTopicsCount, target: 2, met: distinctTopicsCount >= 2, ar: 'موضوعان مختلفان على الأقل', en: 'At least 2 distinct topics' },
      ],
    },
    {
      id: 'gold',
      labelAr: TIER_LABELS.gold.ar,
      labelEn: TIER_LABELS.gold.en,
      unlocked: goldEligible,
      locked: !goldCatalogReady,
      reserved: false,
      lockReasonAr: !goldCatalogReady
        ? 'مقفل حالياً: الكتالوج المنشور لا يحتوي تحديات Hard بعد (0 تحدٍ).'
        : null,
      lockReasonEn: !goldCatalogReady
        ? 'Locked: current published catalog contains 0 Hard challenges.'
        : null,
      requirements: [
        { key: 'cleanAc', current: cleanAcCount, target: 10, met: cleanAcCount >= 10, ar: '10 حلول نظيفة مقبولة', en: '10 clean accepted solutions' },
        { key: 'mediumCleanAc', current: mediumCleanAcCount, target: 5, met: mediumCleanAcCount >= 5, ar: '5 حلول نظيفة Medium', en: '5 clean Medium accepted solutions' },
        { key: 'hardCleanAc', current: hardCleanAcCount, target: 1, met: hardCleanAcCount >= 1, ar: 'حل نظيف واحد بمستوى Hard', en: '1 clean Hard accepted solution' },
        { key: 'topics', current: distinctTopicsCount, target: 3, met: distinctTopicsCount >= 3, ar: '3 مواضيع مختلفة على الأقل', en: 'At least 3 distinct topics' },
      ],
    },
    {
      id: 'platinum',
      labelAr: TIER_LABELS.platinum.ar,
      labelEn: TIER_LABELS.platinum.en,
      unlocked: platinumEligible,
      locked: !platinumCatalogReady,
      reserved: false,
      lockReasonAr: !platinumCatalogReady
        ? `مقفل حتى يصل الكتالوج إلى 30 تحدياً منشوراً (الحالي: ${publishedCatalogSize}).`
        : null,
      lockReasonEn: !platinumCatalogReady
        ? `Locked until catalog reaches 30 published problems (current: ${publishedCatalogSize}).`
        : null,
      requirements: [
        { key: 'catalog', current: publishedCatalogSize, target: 30, met: platinumCatalogReady, ar: '30 تحدياً منشوراً في الكتالوج', en: '30 published catalog problems' },
        { key: 'cleanAc', current: cleanAcCount, target: 18, met: cleanAcCount >= 18, ar: '18 حلاً نظيفاً مقبولاً', en: '18 clean accepted solutions' },
        { key: 'hardCleanAc', current: hardCleanAcCount, target: 4, met: hardCleanAcCount >= 4, ar: '4 حلول نظيفة Hard', en: '4 clean Hard accepted solutions' },
        { key: 'skillExam', current: passedSkillExam ? 1 : 0, target: 1, met: Boolean(passedSkillExam), ar: 'اجتياز اختبار مهارة موثق من الخادم', en: '1 server-verified Skill Exam' },
      ],
    },
    {
      id: 'diamond',
      labelAr: TIER_LABELS.diamond.ar,
      labelEn: TIER_LABELS.diamond.en,
      unlocked: false,
      locked: true,
      reserved: true,
      lockReasonAr: 'محجوز لنظام المسابقات الحية المستقبلي.',
      lockReasonEn: 'Reserved for the upcoming live contest system.',
      requirements: [],
    },
  ];

  const currentIdx = TIER_ORDER.indexOf(tier);
  const nextTier = tiers.find((t) => TIER_ORDER.indexOf(t.id) > currentIdx && !t.reserved) || null;

  return {
    tier,
    labelAr: TIER_LABELS[tier].ar,
    labelEn: TIER_LABELS[tier].en,
    tiers,
    nextTier,
  };
}

/**
 * Derives non-certificate UI achievement milestones from eligible score summary + tier.
 * Certificates remain strictly separate independently verifiable credentials.
 */
export function computeAchievements({ scoreSummary, tierResult }) {
  return evaluateArenaAchievements({ scoreSummary, tierResult });
}
