import { normalizeMistakeList } from './mistakeTracker.js';

/**
 * Safe, centralized localStorage helpers for structured track progress,
 * learning stats, saved lab count, and user UI preferences (theme & lang).
 */

export const TRACK_META = {
  'ds-intro': { key: 'simular:ds-intro-progress:v1', total: 6 },
  stack: { key: 'simular:stack-progress:v1', total: 15 },
  queue: { key: 'simular:queue-progress:v1', total: 15 },
  'algo-intro': { key: 'simular:algo-intro-progress:v1', total: 6 },
  'linear-search': { key: 'simular:linear-search-progress:v1', total: 8 },
  'binary-search': { key: 'simular:binary-search-progress:v1', total: 12 },
};

const STATS_KEY = 'simular:stats:v1';
const PREFS_KEY = 'simular:prefs:v1';
const SAVED_LABS_KEY = 'simular_saved_experiments_v2';

let activeStorageScope = '';

export function setProgressStorageScope(scope = '') {
  activeStorageScope = typeof scope === 'string' ? scope.trim() : '';
}

export function getProgressStorageScope() {
  return activeStorageScope;
}

function scopedKey(baseKey) {
  return activeStorageScope ? `${baseKey}:${activeStorageScope}` : baseKey;
}

function safeGetJson(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeSetJson(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

export function getTrackStats(trackId) {
  const meta = TRACK_META[trackId];
  if (!meta) return { completed: 0, total: 0, pct: 0 };
  const parsed = safeGetJson(scopedKey(meta.key), null);
  const completed = Array.isArray(parsed?.completed)
    ? Math.min(meta.total, parsed.completed.length)
    : 0;
  const pct = meta.total > 0 ? Math.min(100, Math.round((completed / meta.total) * 100)) : 0;
  return { completed, total: meta.total, pct };
}

export function getAllTracksSummary() {
  const dsIntro = getTrackStats('ds-intro');
  const stack = getTrackStats('stack');
  const queue = getTrackStats('queue');
  const algoIntro = getTrackStats('algo-intro');
  const linearSearch = getTrackStats('linear-search');
  const binarySearch = getTrackStats('binary-search');
  return {
    dsIntro,
    stack,
    queue,
    algoIntro,
    linearSearch,
    binarySearch,
    totalCompleted:
      dsIntro.completed +
      stack.completed +
      queue.completed +
      algoIntro.completed +
      linearSearch.completed +
      binarySearch.completed,
    totalLessons:
      dsIntro.total +
      stack.total +
      queue.total +
      algoIntro.total +
      linearSearch.total +
      binarySearch.total,
  };
}

export function loadSavedLabsCount() {
  const list = safeGetJson(scopedKey(SAVED_LABS_KEY), []);
  return Array.isArray(list) ? list.length : 0;
}

export function loadPersistedStats() {
  const parsed = safeGetJson(scopedKey(STATS_KEY), {});
  return {
    activeLessonId: typeof parsed?.activeLessonId === 'string' ? parsed.activeLessonId : 'stack',
    predictionsCorrect: Number.isFinite(parsed?.predictionsCorrect) ? parsed.predictionsCorrect : 0,
    predictionsTotal: Number.isFinite(parsed?.predictionsTotal) ? parsed.predictionsTotal : 0,
    hintCount: Number.isFinite(parsed?.hintCount) ? parsed.hintCount : 0,
    diagnosedMistakes: normalizeMistakeList(parsed?.diagnosedMistakes),
    visitedStandalone: Array.isArray(parsed?.visitedStandalone) ? parsed.visitedStandalone : [],
  };
}

export function savePersistedStats(stats) {
  safeSetJson(scopedKey(STATS_KEY), {
    activeLessonId: stats.activeLessonId || 'stack',
    predictionsCorrect: Number(stats.predictionsCorrect) || 0,
    predictionsTotal: Number(stats.predictionsTotal) || 0,
    hintCount: Number(stats.hintCount) || 0,
    diagnosedMistakes: normalizeMistakeList(stats.diagnosedMistakes),
    visitedStandalone: Array.isArray(stats.visitedStandalone) ? stats.visitedStandalone : [],
  });
}

export function loadPersistedPrefs() {
  const parsed = safeGetJson(PREFS_KEY, {});
  return {
    theme: parsed?.theme === 'dark' ? 'dark' : 'light',
    lang: parsed?.lang === 'en' ? 'en' : 'ar',
  };
}

export function savePersistedPrefs({ theme, lang }) {
  safeSetJson(PREFS_KEY, {
    theme: theme === 'dark' ? 'dark' : 'light',
    lang: lang === 'en' ? 'en' : 'ar',
  });
}
