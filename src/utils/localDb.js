/**
 * SIMULAR Local-First IndexedDB Store (`simular_guest_db`, v1).
 * Stores larger guest data (workspaces, saved experiments, practice history,
 * learning records) safely on the device with graceful quota fallback.
 *
 * Security & Integrity Notes:
 * - NEVER reads or stores `sessionStorage` or API keys.
 * - Exported guest learning snapshots are explicitly tagged
 *   `trustTier: 'unverified_historical'` and `tier3Eligible: false` for future
 *   account migration.
 */

const DB_NAME = 'simular_guest_db';
const DB_VERSION = 1;
const STORES = ['workspaces', 'experiments', 'practice_history', 'learning_records'];

const LEGACY_TRACK_KEYS = {
  'ds-intro': 'simular:ds-intro-progress:v1',
  stack: 'simular:stack-progress:v1',
  queue: 'simular:queue-progress:v1',
  'algo-intro': 'simular:algo-intro-progress:v1',
  'linear-search': 'simular:linear-search-progress:v1',
  'binary-search': 'simular:binary-search-progress:v1',
};
const LEGACY_STATS_KEY = 'simular:stats:v1';
const LEGACY_PRACTICE_KEY = 'simular:practice:v1';
const LEGACY_EXPERIMENTS_KEY = 'simular_saved_experiments_v2';
const LEGACY_PREFS_KEY = 'simular:prefs:v1';

let dbPromise = null;

function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: 'id' });
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function idbPut(storeName, record) {
  if (!record || !record.id || !STORES.includes(storeName)) return false;
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put({ ...record, updatedAt: record.updatedAt || new Date().toISOString() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbGet(storeName, id) {
  if (!id || !STORES.includes(storeName)) return null;
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetAll(storeName) {
  if (!STORES.includes(storeName)) return [];
  const db = await openDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function idbDelete(storeName, id) {
  if (!id || !STORES.includes(storeName)) return false;
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function safeReadLocalJson(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Non-destructive migration copying existing localStorage prototype records
 * into IndexedDB without deleting any existing working keys.
 */
export async function migrateLegacyLocalStorageToIdb() {
  if (typeof window === 'undefined') return { migrated: false };
  const storage = window.localStorage;
  let count = 0;

  const experiments = safeReadLocalJson(storage, LEGACY_EXPERIMENTS_KEY);
  if (Array.isArray(experiments)) {
    for (const exp of experiments) {
      if (exp && (typeof exp.id === 'string' || typeof exp.id === 'number')) {
        const ok = await idbPut('experiments', { ...exp, id: String(exp.id) });
        if (ok) count += 1;
      }
    }
  }

  const practice = safeReadLocalJson(storage, LEGACY_PRACTICE_KEY);
  if (practice && typeof practice === 'object') {
    const ok = await idbPut('practice_history', { id: 'default', data: practice });
    if (ok) count += 1;
  }

  for (const [trackId, key] of Object.entries(LEGACY_TRACK_KEYS)) {
    const val = safeReadLocalJson(storage, key);
    if (val && typeof val === 'object') {
      const ok = await idbPut('learning_records', {
        id: `track:${trackId}`,
        trackId,
        data: val,
        trustTier: 'unverified_historical',
      });
      if (ok) count += 1;
    }
  }

  return { migrated: true, recordsCopied: count };
}

/**
 * Builds a portable, secret-free JSON snapshot of local learning data owned by
 * the current identity. Explicitly classified as unverified_historical (never Tier 3 evidence).
 */
export function buildLocalLearningExport(customStorage = null, { ownerId = 'simular-development-user', authProvider = 'development' } = {}) {
  const storage = customStorage || (typeof window !== 'undefined' ? window.localStorage : null);
  const tracks = {};
  const sourceKeys = [];

  for (const [trackId, key] of Object.entries(LEGACY_TRACK_KEYS)) {
    const val = safeReadLocalJson(storage, key);
    if (val && typeof val === 'object') {
      tracks[trackId] = val;
      sourceKeys.push(key);
    }
  }

  const stats = safeReadLocalJson(storage, LEGACY_STATS_KEY);
  if (stats && typeof stats === 'object') sourceKeys.push(LEGACY_STATS_KEY);

  const practice = safeReadLocalJson(storage, LEGACY_PRACTICE_KEY);
  if (practice && typeof practice === 'object') sourceKeys.push(LEGACY_PRACTICE_KEY);

  const savedExperiments = safeReadLocalJson(storage, LEGACY_EXPERIMENTS_KEY);
  if (Array.isArray(savedExperiments)) sourceKeys.push(LEGACY_EXPERIMENTS_KEY);

  const prefs = safeReadLocalJson(storage, LEGACY_PREFS_KEY);

  return {
    schema: 'simular-local-export-v1',
    exportedAt: new Date().toISOString(),
    ownerId,
    authProvider,
    trustTier: 'unverified_historical',
    tier3Eligible: false,
    note: 'Local learning progress export. Cannot be used as verified Tier 3 assessment evidence or official certificates.',
    sourceKeys,
    prefs: prefs || null,
    tracks,
    stats: stats || null,
    practice: practice || null,
    savedExperiments: Array.isArray(savedExperiments) ? savedExperiments : [],
  };
}

export async function downloadLocalLearningExport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  const payload = buildLocalLearningExport();
  const idbWorkspaces = await idbGetAll('workspaces');
  if (idbWorkspaces.length > 0) {
    payload.workspaces = idbWorkspaces;
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `simular-progress-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return payload;
}

// Compatibility aliases
export const buildGuestLearningExport = buildLocalLearningExport;
export const downloadGuestLearningExport = downloadLocalLearningExport;
