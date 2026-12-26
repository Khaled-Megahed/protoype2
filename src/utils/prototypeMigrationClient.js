const TRACK_KEYS = {
  'ds-intro': 'simular:ds-intro-progress:v1',
  stack: 'simular:stack-progress:v1',
  queue: 'simular:queue-progress:v1',
  'algo-intro': 'simular:algo-intro-progress:v1',
  'linear-search': 'simular:linear-search-progress:v1',
  'binary-search': 'simular:binary-search-progress:v1',
};

const STATS_KEY = 'simular:stats:v1';
const PRACTICE_KEY = 'simular:practice:v1';
const SAVED_LABS_KEY = 'simular_saved_experiments_v2';

function safeParse(raw) {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Collects audited localStorage prototype records (NEVER touches sessionStorage
 * and NEVER includes API keys).
 */
export function collectPrototypeSnapshot() {
  if (typeof window === 'undefined') return null;
  const tracks = {};
  const sourceKeys = [];

  for (const [trackId, key] of Object.entries(TRACK_KEYS)) {
    const val = safeParse(window.localStorage.getItem(key));
    if (val && typeof val === 'object') {
      tracks[trackId] = val;
      sourceKeys.push(key);
    }
  }

  const stats = safeParse(window.localStorage.getItem(STATS_KEY));
  if (stats && typeof stats === 'object') sourceKeys.push(STATS_KEY);

  const practice = safeParse(window.localStorage.getItem(PRACTICE_KEY));
  if (practice && typeof practice === 'object') sourceKeys.push(PRACTICE_KEY);

  const savedLabs = safeParse(window.localStorage.getItem(SAVED_LABS_KEY));
  if (Array.isArray(savedLabs) && savedLabs.length > 0) sourceKeys.push(SAVED_LABS_KEY);

  if (sourceKeys.length === 0) return null;

  return {
    sourceKeys,
    tracks,
    stats,
    practice,
    savedLabs: Array.isArray(savedLabs) ? savedLabs : [],
  };
}

export async function importPrototypeDataToAccount() {
  const snapshot = collectPrototypeSnapshot();
  if (!snapshot) return { ok: true, skipped: true };

  const res = await fetch('/api/learning/import-prototype', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}
