/**
 * Pure, backward-compatible misconception aggregation & remediation state machine.
 *
 * Distinction:
 *   - Misconception Resolution (`status = 'resolved'`): overcoming one specific
 *     diagnosed mistake across 2 distinct verified successful demonstrations
 *     (`evidenceKey` / `eventKey` deduplicated — replaying the exact same question
 *     cannot count twice).
 *   - Concept Mastery lives in `practiceHistory.js` and requires multiple distinct
 *     questions across multiple difficulty levels at >= 80% accuracy.
 *   - Simply completing a lesson NEVER calls `recordRemediationSuccess`.
 */

import { getConceptKeyForCode } from '../data/misconceptionIndex.js';

export const MAX_MISTAKE_RECORDS = 40;
export const CONSECUTIVE_REQUIRED_TO_RESOLVE = 2;
const MAX_EVIDENCE_ITEMS = 24;

const VALID_STATUSES = new Set(['active', 'improving', 'resolved']);

function toIsoTimestamp(now) {
  if (typeof now === 'string' && now.trim()) return now;
  if (now instanceof Date && !Number.isNaN(now.getTime())) return now.toISOString();
  return new Date().toISOString();
}

function normalizeStringArray(raw, maxLen = MAX_EVIDENCE_ITEMS) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const val of raw) {
    if (typeof val !== 'string') continue;
    const clean = val.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.length > maxLen ? out.slice(out.length - maxLen) : out;
}

function mergeUniqueStrings(a, b, maxLen = MAX_EVIDENCE_ITEMS) {
  return normalizeStringArray([...(a || []), ...(b || [])], maxLen);
}

function normalizeRecord(raw, fallbackIso) {
  if (!raw || typeof raw !== 'object') return null;
  const code = String(raw.code || '').trim().toUpperCase();
  if (!code) return null;

  const count = Number.isFinite(raw.count) && raw.count >= 1 ? Math.round(raw.count) : 1;
  const consecutiveCorrect =
    Number.isFinite(raw.consecutiveCorrect) && raw.consecutiveCorrect >= 0
      ? Math.round(raw.consecutiveCorrect)
      : 0;
  const rawStatus = VALID_STATUSES.has(raw.status) ? raw.status : 'active';
  const status =
    consecutiveCorrect >= CONSECUTIVE_REQUIRED_TO_RESOLVE
      ? 'resolved'
      : rawStatus === 'resolved'
      ? 'resolved'
      : consecutiveCorrect >= 1
      ? 'improving'
      : 'active';

  const firstSeenAt =
    typeof raw.firstSeenAt === 'string' && raw.firstSeenAt ? raw.firstSeenAt : fallbackIso;
  const lastSeenAt =
    typeof raw.lastSeenAt === 'string' && raw.lastSeenAt ? raw.lastSeenAt : firstSeenAt;

  return {
    code,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : code,
    detail: typeof raw.detail === 'string' && raw.detail.trim() ? raw.detail : '',
    count,
    firstSeenAt,
    lastSeenAt,
    status,
    consecutiveCorrect,
    resolvedAt: status === 'resolved' ? raw.resolvedAt || lastSeenAt : null,
    lastEventKey: typeof raw.lastEventKey === 'string' ? raw.lastEventKey : null,
    lastRemediationKey:
      typeof raw.lastRemediationKey === 'string' ? raw.lastRemediationKey : null,
    evidenceKeys: normalizeStringArray(raw.evidenceKeys),
    evidenceSeeds: normalizeStringArray(raw.evidenceSeeds),
  };
}

function sortRecords(list) {
  const rank = { active: 0, improving: 1, resolved: 2 };
  return [...list].sort((a, b) => {
    const ra = rank[a.status] ?? 0;
    const rb = rank[b.status] ?? 0;
    if (ra !== rb) return ra - rb;
    return String(b.lastSeenAt || '').localeCompare(String(a.lastSeenAt || ''));
  });
}

/**
 * Normalizes legacy flat `{ code, title, detail }` arrays and v2/v3 records safely,
 * deduplicating identical codes by summing their occurrences without losing data.
 */
export function normalizeMistakeList(rawList, { fallbackNow = null } = {}) {
  if (!Array.isArray(rawList)) return [];
  const fallbackIso = toIsoTimestamp(fallbackNow);
  const byCode = new Map();

  for (const item of rawList) {
    const rec = normalizeRecord(item, fallbackIso);
    if (!rec) continue;
    const prev = byCode.get(rec.code);
    if (!prev) {
      byCode.set(rec.code, rec);
      continue;
    }

    const earlierFirst =
      String(rec.firstSeenAt).localeCompare(String(prev.firstSeenAt)) < 0
        ? rec.firstSeenAt
        : prev.firstSeenAt;
    const laterLast =
      String(rec.lastSeenAt).localeCompare(String(prev.lastSeenAt)) > 0
        ? rec.lastSeenAt
        : prev.lastSeenAt;
    const nextConsecutive = Math.max(prev.consecutiveCorrect, rec.consecutiveCorrect);
    const nextStatus =
      prev.status === 'active' || rec.status === 'active'
        ? 'active'
        : prev.status === 'improving' || rec.status === 'improving'
        ? 'improving'
        : 'resolved';

    byCode.set(rec.code, {
      ...prev,
      title: rec.title || prev.title,
      detail: rec.detail || prev.detail,
      count: prev.count + rec.count,
      firstSeenAt: earlierFirst,
      lastSeenAt: laterLast,
      status: nextStatus,
      consecutiveCorrect:
        nextStatus === 'active'
          ? Math.min(prev.consecutiveCorrect, rec.consecutiveCorrect)
          : nextConsecutive,
      resolvedAt: nextStatus === 'resolved' ? rec.resolvedAt || prev.resolvedAt : null,
      lastEventKey: rec.lastEventKey || prev.lastEventKey,
      lastRemediationKey: rec.lastRemediationKey || prev.lastRemediationKey,
      evidenceKeys: mergeUniqueStrings(prev.evidenceKeys, rec.evidenceKeys),
      evidenceSeeds: mergeUniqueStrings(prev.evidenceSeeds, rec.evidenceSeeds),
    });
  }

  return sortRecords([...byCode.values()]).slice(0, MAX_MISTAKE_RECORDS);
}

/**
 * Records a single misconception occurrence with idempotent `eventKey` protection.
 */
export function recordMistake(list, item, { now = null, eventKey = null } = {}) {
  const safeList = normalizeMistakeList(list, { fallbackNow: now });
  const code = String(item?.code || '').trim().toUpperCase();
  if (!code) return safeList;

  const iso = toIsoTimestamp(now);
  const existingIdx = safeList.findIndex((r) => r.code === code);

  if (existingIdx >= 0) {
    const existing = safeList[existingIdx];
    if (eventKey && existing.lastEventKey === eventKey) {
      return safeList;
    }
    const updated = {
      ...existing,
      title: item?.title || item?.titleAr || existing.title || code,
      detail: item?.detail || item?.detailAr || existing.detail || '',
      count: existing.count + 1,
      lastSeenAt: iso,
      status: 'active',
      consecutiveCorrect: 0,
      resolvedAt: null,
      lastEventKey: eventKey || existing.lastEventKey,
    };
    const next = safeList.slice();
    next[existingIdx] = updated;
    return sortRecords(next).slice(0, MAX_MISTAKE_RECORDS);
  }

  const created = {
    code,
    title: item?.title || item?.titleAr || code,
    detail: item?.detail || item?.detailAr || '',
    count: 1,
    firstSeenAt: iso,
    lastSeenAt: iso,
    status: 'active',
    consecutiveCorrect: 0,
    resolvedAt: null,
    lastEventKey: eventKey || null,
    lastRemediationKey: null,
    evidenceKeys: [],
    evidenceSeeds: [],
  };

  return sortRecords([created, ...safeList]).slice(0, MAX_MISTAKE_RECORDS);
}

/**
 * Records multiple diagnostic items in one pass with per-code idempotency.
 */
export function recordMistakeBatch(list, items, { now = null, eventKey = null } = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    return normalizeMistakeList(list, { fallbackNow: now });
  }
  let next = normalizeMistakeList(list, { fallbackNow: now });
  const seenInBatch = new Set();

  for (const item of items) {
    const code = String(item?.code || '').trim().toUpperCase();
    if (!code || seenInBatch.has(code)) continue;
    seenInBatch.add(code);
    next = recordMistake(next, item, {
      now,
      eventKey: eventKey ? `${eventKey}:${code}` : null,
    });
  }
  return next;
}

/**
 * Advances active/improving misconceptions after verified DISTINCT assessment success.
 * Re-submitting the same `evidenceKey` (e.g. replayed question ID) or `eventKey`
 * never advances the streak twice.
 */
export function recordRemediationSuccess(
  list,
  {
    code = null,
    codes = null,
    conceptKey = null,
    points = 1,
    now = null,
    eventKey = null,
    evidenceKey = null,
    seed = null,
  } = {}
) {
  const safeList = normalizeMistakeList(list, { fallbackNow: now });
  if (safeList.length === 0) return safeList;

  const targetCodes = new Set();
  if (code) targetCodes.add(String(code).trim().toUpperCase());
  if (Array.isArray(codes)) {
    for (const c of codes) {
      const norm = String(c || '').trim().toUpperCase();
      if (norm) targetCodes.add(norm);
    }
  }
  const targetConcept = conceptKey ? String(conceptKey).trim().toLowerCase() : null;
  if (targetCodes.size === 0 && !targetConcept) return safeList;

  const iso = toIsoTimestamp(now);
  const delta = Math.max(1, Math.round(Number(points) || 1));
  const cleanEvidenceKey =
    typeof evidenceKey === 'string' && evidenceKey.trim() ? evidenceKey.trim() : null;
  const cleanEventKey =
    typeof eventKey === 'string' && eventKey.trim() ? eventKey.trim() : null;
  const cleanSeed = typeof seed === 'string' && seed.trim() ? seed.trim() : null;
  const dedupeKey = cleanEvidenceKey || cleanEventKey;
  let changed = false;

  const next = safeList.map((rec) => {
    if (rec.status === 'resolved') return rec;
    const recConcept = getConceptKeyForCode(rec.code);
    const matchesCode = targetCodes.has(rec.code);
    const matchesConcept = targetConcept && recConcept === targetConcept;
    if (!matchesCode && !matchesConcept) return rec;
    if (cleanEventKey && rec.lastRemediationKey === cleanEventKey) return rec;
    if (dedupeKey && rec.evidenceKeys.includes(dedupeKey)) return rec;

    changed = true;
    const nextEvidenceKeys = dedupeKey
      ? mergeUniqueStrings(rec.evidenceKeys, [dedupeKey])
      : rec.evidenceKeys;
    const nextEvidenceSeeds = cleanSeed
      ? mergeUniqueStrings(rec.evidenceSeeds, [cleanSeed])
      : rec.evidenceSeeds;
    const nextConsecutive = rec.consecutiveCorrect + delta;
    const nextStatus =
      nextConsecutive >= CONSECUTIVE_REQUIRED_TO_RESOLVE ? 'resolved' : 'improving';

    return {
      ...rec,
      consecutiveCorrect: nextConsecutive,
      status: nextStatus,
      resolvedAt: nextStatus === 'resolved' ? iso : null,
      lastRemediationKey: cleanEventKey || rec.lastRemediationKey,
      evidenceKeys: nextEvidenceKeys,
      evidenceSeeds: nextEvidenceSeeds,
    };
  });

  return changed ? sortRecords(next) : safeList;
}

/**
 * Aggregates status counts and surfaces active / recurring items for UI and Simo.
 */
export function summarizeMistakes(list) {
  const safe = normalizeMistakeList(list);
  const activeItems = safe.filter((r) => r.status === 'active' || r.status === 'improving');
  const resolvedItems = safe.filter((r) => r.status === 'resolved');
  const improvingCount = safe.filter((r) => r.status === 'improving').length;
  const activeCount = safe.filter((r) => r.status === 'active').length;

  const topRecurring = [...activeItems].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return String(b.lastSeenAt || '').localeCompare(String(a.lastSeenAt || ''));
  });

  const topSlice = topRecurring.slice(0, 5);

  return {
    total: safe.length,
    activeCount,
    improvingCount,
    unresolvedCount: activeItems.length,
    resolvedCount: resolvedItems.length,
    activeItems,
    resolvedItems,
    topRecurring: topSlice,
    topActive: topSlice,
  };
}
