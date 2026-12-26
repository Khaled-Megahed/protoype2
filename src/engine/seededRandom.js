/**
 * Pure deterministic PRNG (FNV-1a seed hash + Mulberry32).
 * Zero DOM dependencies and zero `Math.random()` inside generator calls so
 * identical seeds always reproduce identical practice sessions.
 */

export function hashSeed(input) {
  const str = String(input ?? 'simular-default');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createSeededRng(seed) {
  let state = (typeof seed === 'number' && Number.isFinite(seed) ? seed : hashSeed(seed)) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min, max) => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const bool = (probability = 0.5) => next() < probability;

  const pick = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    return arr[int(0, arr.length - 1)];
  };

  const shuffle = (arr) => {
    const copy = Array.isArray(arr) ? [...arr] : [];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  const uniqueSortedInts = (length, min = 2, maxGap = 6) => {
    const n = Math.max(1, Math.round(length));
    const out = [];
    let cur = min + int(0, 5);
    for (let i = 0; i < n; i += 1) {
      out.push(cur);
      cur += int(1, Math.max(1, maxGap));
    }
    return out;
  };

  const uniqueUnsortedInts = (length, min = 2, maxGap = 6) =>
    shuffle(uniqueSortedInts(length, min, maxGap));

  return {
    next,
    int,
    bool,
    pick,
    shuffle,
    uniqueSortedInts,
    uniqueUnsortedInts,
  };
}

/**
 * Only called on explicit user action ("New Seed" button), never inside pure generators.
 */
export function generateRandomSeed() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SIM-';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
