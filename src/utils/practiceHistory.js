/**
 * Isolated localStorage persistence for Practice & Exam Mode sessions
 * plus distinct-question Concept Mastery evidence.
 *
 * Uses dedicated key `simular:practice:v1`, validates all stored fields,
 * deduplicates sessions by `sessionId`, deduplicates mastery evidence strictly
 * by `questionId`, and never touches `sessionStorage`.
 */

export const PRACTICE_STORAGE_KEY = 'simular:practice:v1';

let activePracticeScope = '';

export function setPracticeStorageScope(scope = '') {
  activePracticeScope = typeof scope === 'string' ? scope.trim() : '';
}

function getScopedPracticeKey() {
  return activePracticeScope ? `${PRACTICE_STORAGE_KEY}:${activePracticeScope}` : PRACTICE_STORAGE_KEY;
}
export const MAX_PRACTICE_SESSIONS = 30;

export const MASTERY_MIN_DISTINCT_CORRECT = 4;
export const MASTERY_MIN_DIFFICULTIES = 2;
export const MASTERY_MIN_ACCURACY_PCT = 80;

export const PRACTICE_FAMILY_IDS = Object.freeze([
  'stack-trace',
  'queue-trace',
  'linear-search-trace',
  'binary-search-trace',
  'memory-address',
  'complexity',
]);

const VALID_DIFFICULTIES = new Set(['foundations', 'exam', 'edge']);
const MAX_DISTINCT_CORRECT_KEYS = 40;
const MAX_DISTINCT_ATTEMPTED_KEYS = 50;
const MAX_DISTINCT_SEEDS = 30;

function emptyHistory() {
  return {
    version: 2,
    sessions: [],
    familyStats: {},
    conceptEvidence: {},
  };
}

function emptyEvidenceEntry() {
  return {
    distinctCorrectKeys: [],
    distinctAttemptedKeys: [],
    difficultiesCorrect: [],
    distinctSeedsCorrect: [],
    lastAt: null,
  };
}

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeUniqueStrings(raw, maxLen) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const clean = v.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.length > maxLen ? out.slice(out.length - maxLen) : out;
}

function sanitizeConceptEvidence(rawMap) {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const out = {};
  for (const [family, val] of Object.entries(rawMap)) {
    if (!val || typeof val !== 'object') continue;
    const distinctCorrectKeys = sanitizeUniqueStrings(
      val.distinctCorrectKeys,
      MAX_DISTINCT_CORRECT_KEYS
    );
    const distinctAttemptedKeys = sanitizeUniqueStrings(
      [...(Array.isArray(val.distinctAttemptedKeys) ? val.distinctAttemptedKeys : []), ...distinctCorrectKeys],
      MAX_DISTINCT_ATTEMPTED_KEYS
    );
    const difficultiesCorrect = sanitizeUniqueStrings(val.difficultiesCorrect, 3).filter((d) =>
      VALID_DIFFICULTIES.has(d)
    );
    const distinctSeedsCorrect = sanitizeUniqueStrings(
      val.distinctSeedsCorrect,
      MAX_DISTINCT_SEEDS
    );
    if (distinctAttemptedKeys.length > 0 || distinctCorrectKeys.length > 0) {
      out[family] = {
        distinctCorrectKeys,
        distinctAttemptedKeys,
        difficultiesCorrect,
        distinctSeedsCorrect,
        lastAt: typeof val.lastAt === 'string' && val.lastAt ? val.lastAt : null,
      };
    }
  }
  return out;
}

function applyEvidenceOutcome(conceptEvidenceMap, outcome, fallbackAt = null) {
  if (!outcome || typeof outcome !== 'object') return conceptEvidenceMap;
  if (outcome.answered === false) return conceptEvidenceMap;

  const family = typeof outcome.family === 'string' ? outcome.family.trim() : '';
  const questionId = typeof outcome.questionId === 'string' ? outcome.questionId.trim() : '';
  if (!family || !questionId) return conceptEvidenceMap;

  const prev = conceptEvidenceMap[family] || emptyEvidenceEntry();
  const attempted = prev.distinctAttemptedKeys.includes(questionId)
    ? prev.distinctAttemptedKeys
    : sanitizeUniqueStrings([...prev.distinctAttemptedKeys, questionId], MAX_DISTINCT_ATTEMPTED_KEYS);

  let correct = prev.distinctCorrectKeys;
  let diffs = prev.difficultiesCorrect;
  let seeds = prev.distinctSeedsCorrect;

  if (outcome.isCorrect) {
    if (!correct.includes(questionId)) {
      correct = sanitizeUniqueStrings([...correct, questionId], MAX_DISTINCT_CORRECT_KEYS);
    }
    const diff = typeof outcome.difficulty === 'string' ? outcome.difficulty.trim() : '';
    if (VALID_DIFFICULTIES.has(diff) && !diffs.includes(diff)) {
      diffs = [...diffs, diff];
    }
    const seed = typeof outcome.seed === 'string' ? outcome.seed.trim() : '';
    if (seed && !seeds.includes(seed)) {
      seeds = sanitizeUniqueStrings([...seeds, seed], MAX_DISTINCT_SEEDS);
    }
  }

  return {
    ...conceptEvidenceMap,
    [family]: {
      distinctCorrectKeys: correct,
      distinctAttemptedKeys: attempted,
      difficultiesCorrect: diffs,
      distinctSeedsCorrect: seeds,
      lastAt:
        typeof outcome.at === 'string' && outcome.at
          ? outcome.at
          : fallbackAt || prev.lastAt || new Date().toISOString(),
    },
  };
}

function sanitizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const sessionId =
    typeof raw.sessionId === 'string' && raw.sessionId.trim() ? raw.sessionId.trim() : null;
  if (!sessionId) return null;

  const total = Number.isFinite(raw.total) && raw.total >= 0 ? Math.round(raw.total) : 0;
  const correct =
    Number.isFinite(raw.correct) && raw.correct >= 0
      ? Math.min(total, Math.round(raw.correct))
      : 0;
  const unansweredCount =
    Number.isFinite(raw.unansweredCount) && raw.unansweredCount >= 0
      ? Math.min(total, Math.round(raw.unansweredCount))
      : 0;
  const answeredCount =
    Number.isFinite(raw.answeredCount) && raw.answeredCount >= 0
      ? Math.min(total, Math.round(raw.answeredCount))
      : Math.max(0, total - unansweredCount);

  const familyBreakdown = {};
  if (raw.familyBreakdown && typeof raw.familyBreakdown === 'object') {
    for (const [k, v] of Object.entries(raw.familyBreakdown)) {
      if (!v || typeof v !== 'object') continue;
      const ft = Number.isFinite(v.total) && v.total >= 0 ? Math.round(v.total) : 0;
      const fc =
        Number.isFinite(v.correct) && v.correct >= 0 ? Math.min(ft, Math.round(v.correct)) : 0;
      if (ft > 0) {
        familyBreakdown[k] = { correct: fc, total: ft };
      }
    }
  }

  return {
    sessionId,
    seed: typeof raw.seed === 'string' ? raw.seed : '',
    mode: raw.mode === 'exam' ? 'exam' : 'guided',
    difficulty: VALID_DIFFICULTIES.has(raw.difficulty) ? raw.difficulty : 'exam',
    mistakeCode: typeof raw.mistakeCode === 'string' ? raw.mistakeCode : null,
    correct,
    total,
    answeredCount,
    unansweredCount,
    timedOut: Boolean(raw.timedOut),
    accuracyPct: total > 0 ? Math.round((correct / total) * 100) : 0,
    elapsedSec:
      Number.isFinite(raw.elapsedSec) && raw.elapsedSec >= 0 ? Math.round(raw.elapsedSec) : 0,
    completedAt:
      typeof raw.completedAt === 'string' && raw.completedAt
        ? raw.completedAt
        : new Date().toISOString(),
    familyBreakdown,
  };
}

function sanitizeFamilyStats(rawStats) {
  if (!rawStats || typeof rawStats !== 'object') return {};
  const out = {};
  for (const [family, val] of Object.entries(rawStats)) {
    if (!val || typeof val !== 'object') continue;
    const total = Number.isFinite(val.total) && val.total >= 0 ? Math.round(val.total) : 0;
    const correct =
      Number.isFinite(val.correct) && val.correct >= 0 ? Math.min(total, Math.round(val.correct)) : 0;
    if (total > 0) {
      out[family] = {
        correct,
        total,
        lastAt: typeof val.lastAt === 'string' ? val.lastAt : null,
      };
    }
  }
  return out;
}

function persistHistory(history, customStorage) {
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.setItem(getScopedPracticeKey(), JSON.stringify(history));
    } catch {
      // Ignore quota/privacy errors safely
    }
  }
}

export function loadPracticeHistory(customStorage = null) {
  const storage = getStorage(customStorage);
  if (!storage) return emptyHistory();
  try {
    const raw = storage.getItem(getScopedPracticeKey());
    if (!raw) return emptyHistory();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyHistory();

    const seen = new Set();
    const sessions = [];
    if (Array.isArray(parsed.sessions)) {
      for (const item of parsed.sessions) {
        const clean = sanitizeSession(item);
        if (!clean || seen.has(clean.sessionId)) continue;
        seen.add(clean.sessionId);
        sessions.push(clean);
      }
    }

    return {
      version: 2,
      sessions: sessions.slice(0, MAX_PRACTICE_SESSIONS),
      familyStats: sanitizeFamilyStats(parsed.familyStats),
      conceptEvidence: sanitizeConceptEvidence(parsed.conceptEvidence),
    };
  } catch {
    return emptyHistory();
  }
}

/**
 * Records a single verified question attempt into Concept Mastery evidence.
 * Strictly deduplicates by `questionId`: answering the exact same question again
 * never inflates `distinctAttempted` or `distinctCorrect`.
 */
export function recordQuestionEvidence(outcome, customStorage = null) {
  const current = loadPracticeHistory(customStorage);
  const nextEvidence = applyEvidenceOutcome(current.conceptEvidence, outcome);
  if (nextEvidence === current.conceptEvidence) return current;

  const nextHistory = {
    ...current,
    version: 2,
    conceptEvidence: nextEvidence,
  };
  persistHistory(nextHistory, customStorage);
  return nextHistory;
}

export function recordPracticeSession(sessionSummary, customStorage = null) {
  const clean = sanitizeSession(sessionSummary);
  const current = loadPracticeHistory(customStorage);
  if (!clean) return current;

  // Idempotent deduplication by sessionId so re-renders / reloads cannot double-count
  if (current.sessions.some((s) => s.sessionId === clean.sessionId)) {
    return current;
  }

  const nextFamilyStats = { ...current.familyStats };
  for (const [family, counts] of Object.entries(clean.familyBreakdown)) {
    const prev = nextFamilyStats[family] || { correct: 0, total: 0, lastAt: null };
    nextFamilyStats[family] = {
      correct: prev.correct + counts.correct,
      total: prev.total + counts.total,
      lastAt: clean.completedAt,
    };
  }

  let nextConceptEvidence = { ...current.conceptEvidence };
  if (Array.isArray(sessionSummary?.questionOutcomes)) {
    for (const outcome of sessionSummary.questionOutcomes) {
      nextConceptEvidence = applyEvidenceOutcome(
        nextConceptEvidence,
        outcome,
        clean.completedAt
      );
    }
  }

  const nextHistory = {
    version: 2,
    sessions: [clean, ...current.sessions].slice(0, MAX_PRACTICE_SESSIONS),
    familyStats: nextFamilyStats,
    conceptEvidence: nextConceptEvidence,
  };

  persistHistory(nextHistory, customStorage);
  return nextHistory;
}

/**
 * Evaluates honest Concept Mastery from distinct-question evidence.
 * Mastery requires >= 4 distinct correct questions across >= 2 difficulty levels
 * with >= 80% accuracy across distinct attempted questions.
 */
export function evaluateConceptMastery(evidence = null) {
  const safe = evidence && typeof evidence === 'object' ? evidence : emptyEvidenceEntry();
  const distinctCorrectKeys = sanitizeUniqueStrings(
    safe.distinctCorrectKeys,
    MAX_DISTINCT_CORRECT_KEYS
  );
  const distinctAttemptedKeys = sanitizeUniqueStrings(
    [...(Array.isArray(safe.distinctAttemptedKeys) ? safe.distinctAttemptedKeys : []), ...distinctCorrectKeys],
    MAX_DISTINCT_ATTEMPTED_KEYS
  );
  const difficultiesCorrect = sanitizeUniqueStrings(safe.difficultiesCorrect, 3).filter((d) =>
    VALID_DIFFICULTIES.has(d)
  );
  const distinctSeedsCorrect = sanitizeUniqueStrings(
    safe.distinctSeedsCorrect,
    MAX_DISTINCT_SEEDS
  );

  const distinctCorrect = distinctCorrectKeys.length;
  const distinctAttempted = distinctAttemptedKeys.length;
  const accuracyPct =
    distinctAttempted > 0 ? Math.round((distinctCorrect / distinctAttempted) * 100) : 0;

  const isMastered =
    distinctCorrect >= MASTERY_MIN_DISTINCT_CORRECT &&
    difficultiesCorrect.length >= MASTERY_MIN_DIFFICULTIES &&
    accuracyPct >= MASTERY_MIN_ACCURACY_PCT;

  const status =
    distinctAttempted === 0
      ? 'not-started'
      : isMastered
      ? 'mastered'
      : distinctCorrect >= 2 && accuracyPct >= 75
      ? 'developing'
      : 'practicing';

  return {
    status,
    isMastered,
    distinctCorrect,
    distinctAttempted,
    accuracyPct,
    difficultiesCorrect,
    distinctSeedsCount: distinctSeedsCorrect.length,
    remainingQuestions: Math.max(0, MASTERY_MIN_DISTINCT_CORRECT - distinctCorrect),
    remainingDifficulties: Math.max(0, MASTERY_MIN_DIFFICULTIES - difficultiesCorrect.length),
    lastAt: typeof safe.lastAt === 'string' ? safe.lastAt : null,
  };
}

export function summarizePracticeHistory(history) {
  const safe = history && typeof history === 'object' ? history : emptyHistory();
  const sessions = Array.isArray(safe.sessions) ? safe.sessions : [];
  const familyStats = sanitizeFamilyStats(safe.familyStats);
  const conceptEvidence = sanitizeConceptEvidence(safe.conceptEvidence);

  let totalAnswered = 0;
  let totalCorrect = 0;
  for (const val of Object.values(familyStats)) {
    totalAnswered += val.total;
    totalCorrect += val.correct;
  }

  const conceptMastery = {};
  let masteredConceptsCount = 0;
  for (const familyId of PRACTICE_FAMILY_IDS) {
    const evalResult = evaluateConceptMastery(conceptEvidence[familyId]);
    conceptMastery[familyId] = evalResult;
    if (evalResult.isMastered) masteredConceptsCount += 1;
  }

  return {
    sessionsCount: sessions.length,
    totalAnswered,
    totalCorrect,
    accuracyPct: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
    familyStats,
    conceptMastery,
    masteredConceptsCount,
    totalConceptsCount: PRACTICE_FAMILY_IDS.length,
    recentSessions: sessions.slice(0, 8),
  };
}

export function getPracticeSummary(customStorage = null) {
  return summarizePracticeHistory(loadPracticeHistory(customStorage));
}

export function clearPracticeHistory(customStorage = null) {
  const storage = getStorage(customStorage);
  if (storage) {
    try {
      storage.removeItem(PRACTICE_STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }
  return emptyHistory();
}
