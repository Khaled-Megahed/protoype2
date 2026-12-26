import crypto from 'node:crypto';
import { validateCsrfOrigin } from './cookieUtils.js';
import { requireAuthenticatedSession } from './authBffCore.js';

const VALID_TRACKS = new Set([
  'ds-intro',
  'stack',
  'queue',
  'algo-intro',
  'linear-search',
  'binary-search',
  'cpu-scheduling',
]);

const FORBIDDEN_KEY_PATTERN = /AIzaSy[0-9A-Za-z_-]{16,}|simular_gemini_api_key/i;

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
    body,
  };
}

function parseJsonBody(rawBody) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  const str = typeof rawBody === 'string' ? rawBody : '';
  if (Buffer.byteLength(str, 'utf8') > 256 * 1024) {
    return { ok: false, status: 413, message: 'Learning sync payload too large.' };
  }
  try {
    return { ok: true, data: JSON.parse(str || '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON body.' };
  }
}

function stripSecrets(value) {
  if (typeof value === 'string') {
    return FORBIDDEN_KEY_PATTERN.test(value) ? '[REDACTED_SECRET]' : value;
  }
  if (Array.isArray(value)) {
    return value.map(stripSecrets);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (/simular_gemini_api_key|apiKey|overrideKey|geminiKey/i.test(k)) continue;
      out[k] = stripSecrets(v);
    }
    return out;
  }
  return value;
}

function sanitizeTrustTier(raw, fallback = 'tier2_interactive') {
  if (raw === 'tier3_verified') return null; // Never allow user-supplied Tier 3 escalation
  if (raw === 'unverified_historical' || raw === 'tier1_practice' || raw === 'tier2_interactive') {
    return raw;
  }
  return fallback;
}

export async function handleGetLearningState(req, deps) {
  const auth = await requireAuthenticatedSession(req, deps);
  if (!auth.ok) return jsonReply(auth.status, auth.body, auth.headers);

  const client = deps.supabaseClient;
  const uid = encodeURIComponent(auth.user.id);
  const accessToken = auth.accessToken;

  const [profiles, progress, stats, mistakes, practice, savedLabs, imports] = await Promise.all([
    client.selectTable('user_profiles', { accessToken, query: `id=eq.${uid}` }),
    client.selectTable('user_lesson_progress', { accessToken, query: `user_id=eq.${uid}` }),
    client.selectTable('user_learning_stats', { accessToken, query: `user_id=eq.${uid}` }),
    client.selectTable('user_mistakes', { accessToken, query: `user_id=eq.${uid}` }),
    client.selectTable('user_practice_history', { accessToken, query: `user_id=eq.${uid}` }),
    client.selectTable('user_saved_labs', { accessToken, query: `user_id=eq.${uid}` }),
    client.selectTable('prototype_imports', { accessToken, query: `user_id=eq.${uid}` }),
  ]);

  return jsonReply(200, {
    userId: auth.user.id,
    profile: profiles.data?.[0] || null,
    lessonProgress: progress.data || [],
    stats: stats.data?.[0] || null,
    mistakes: mistakes.data || [],
    practiceHistory: practice.data?.[0] || null,
    savedLabs: savedLabs.data || [],
    prototypeImported: Array.isArray(imports.data) && imports.data.length > 0,
    prototypeImports: imports.data || [],
  });
}

export async function handleSyncLearningState(req, rawBody, deps) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const auth = await requireAuthenticatedSession(req, deps);
  if (!auth.ok) return jsonReply(auth.status, auth.body, auth.headers);

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const raw = parsed.data || {};
  // Hard reject explicit Tier 3 spoofing attempts from client payloads
  if (
    raw.trustTier === 'tier3_verified' ||
    raw.trust_tier === 'tier3_verified' ||
    raw.stats?.trustTier === 'tier3_verified' ||
    raw.stats?.trust_tier === 'tier3_verified' ||
    (Array.isArray(raw.lessonProgress) && raw.lessonProgress.some((p) => p?.trust_tier === 'tier3_verified' || p?.trustTier === 'tier3_verified'))
  ) {
    return jsonReply(403, {
      error: {
        code: 'TIER3_FORBIDDEN',
        message: 'Clients cannot self-assert tier3_verified evidence.',
      },
    });
  }

  const data = stripSecrets(raw);
  const nowIso = new Date((deps.nowFn || Date.now)()).toISOString();
  const uid = auth.user.id;
  const accessToken = auth.accessToken;
  const client = deps.supabaseClient;
  const updated = {};

  if (data.prefs && typeof data.prefs === 'object') {
    await client.upsertTable(
      'user_profiles',
      {
        id: uid,
        display_name: auth.user.displayName || 'Student',
        preferred_lang: data.prefs.lang === 'en' ? 'en' : 'ar',
        preferred_theme: data.prefs.theme === 'dark' ? 'dark' : 'light',
        updated_at: nowIso,
      },
      { accessToken, onConflict: 'id' }
    );
    updated.prefs = true;
  }

  if (data.stats && typeof data.stats === 'object') {
    const tier = sanitizeTrustTier(data.stats.trustTier || data.stats.trust_tier, 'tier2_interactive');
    await client.upsertTable(
      'user_learning_stats',
      {
        user_id: uid,
        active_lesson_id: typeof data.stats.activeLessonId === 'string' ? data.stats.activeLessonId.slice(0, 64) : 'stack',
        predictions_correct: Math.max(0, Number.parseInt(data.stats.predictionsCorrect, 10) || 0),
        predictions_total: Math.max(0, Number.parseInt(data.stats.predictionsTotal, 10) || 0),
        hint_count: Math.max(0, Number.parseInt(data.stats.hintCount, 10) || 0),
        visited_standalone: Array.isArray(data.stats.visitedStandalone)
          ? data.stats.visitedStandalone.filter((x) => typeof x === 'string').slice(0, 20)
          : [],
        trust_tier: tier,
        updated_at: nowIso,
      },
      { accessToken, onConflict: 'user_id' }
    );
    updated.stats = true;
  }

  if (Array.isArray(data.lessonProgress) && data.lessonProgress.length > 0) {
    const rows = data.lessonProgress
      .filter((p) => p && VALID_TRACKS.has(p.trackId) && typeof p.lessonId === 'string' && p.lessonId.trim())
      .slice(0, 200)
      .map((p) => ({
        user_id: uid,
        track_id: p.trackId,
        lesson_id: p.lessonId.trim().slice(0, 80),
        completed: Boolean(p.completed),
        tried: Boolean(p.tried),
        explanation_finished: Boolean(p.explanationFinished),
        checkpoint_passed: Boolean(p.checkpointPassed),
        trust_tier: sanitizeTrustTier(p.trustTier || p.trust_tier, 'tier2_interactive'),
        updated_at: nowIso,
      }));
    if (rows.length > 0) {
      await client.upsertTable('user_lesson_progress', rows, {
        accessToken,
        onConflict: 'user_id,track_id,lesson_id',
      });
      updated.lessonProgress = rows.length;
    }
  }

  if (Array.isArray(data.savedLabs) && data.savedLabs.length > 0) {
    const rows = data.savedLabs
      .filter((l) => l && typeof l.id === 'string' && l.id.trim())
      .slice(0, 50)
      .map((l) => ({
        id: l.id.trim().slice(0, 120),
        user_id: uid,
        title: String(l.title || 'Saved Lab').slice(0, 140),
        topic_id: String(l.topicId || 'stack').slice(0, 60),
        payload: l.payload && typeof l.payload === 'object' ? l.payload : {},
        trust_tier: 'tier2_interactive',
        updated_at: nowIso,
      }));
    if (rows.length > 0) {
      await client.upsertTable('user_saved_labs', rows, { accessToken, onConflict: 'user_id,id' });
      updated.savedLabs = rows.length;
    }
  }

  return jsonReply(200, { ok: true, updated });
}

/**
 * One-time idempotent prototype localStorage import.
 * Security & Integrity invariants:
 * - Forces trust_tier = 'unverified_historical' on every imported record.
 * - Rejects any attempt to import Tier 3 claims.
 * - Strips any API keys or sessionStorage references.
 */
export async function handlePrototypeImport(req, rawBody, deps) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const auth = await requireAuthenticatedSession(req, deps);
  if (!auth.ok) return jsonReply(auth.status, auth.body, auth.headers);

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const rawPayload = parsed.data || {};
  const scrubbed = stripSecrets(rawPayload);
  const rawTrackMap = scrubbed.tracks && typeof scrubbed.tracks === 'object' ? scrubbed.tracks : {};
  const sourceKeys = Array.isArray(scrubbed.sourceKeys)
    ? scrubbed.sourceKeys.filter((k) => typeof k === 'string' && !/gemini|session/i.test(k)).slice(0, 30)
    : [];

  const fingerprint = crypto
    .createHash('sha256')
    .update(JSON.stringify({ tracks: rawTrackMap, stats: scrubbed.stats || null, sourceKeys }))
    .digest('hex');

  const client = deps.supabaseClient;
  const uid = auth.user.id;
  const accessToken = auth.accessToken;
  const nowIso = new Date((deps.nowFn || Date.now)()).toISOString();

  // Check idempotency
  const existing = await client.selectTable('prototype_imports', {
    accessToken,
    query: `user_id=eq.${encodeURIComponent(uid)}&import_fingerprint=eq.${encodeURIComponent(fingerprint)}`,
  });
  if (existing.ok && Array.isArray(existing.data) && existing.data.length > 0) {
    return jsonReply(200, {
      imported: false,
      alreadyImported: true,
      trustTier: 'unverified_historical',
      tier3Eligible: false,
      fingerprint,
    });
  }

  let lessonCount = 0;
  const progressRows = [];
  for (const [trackId, entry] of Object.entries(rawTrackMap)) {
    if (!VALID_TRACKS.has(trackId) || !entry || typeof entry !== 'object') continue;
    const completed = new Set(Array.isArray(entry.completed) ? entry.completed : []);
    const tried = new Set(Array.isArray(entry.tried) ? entry.tried : []);
    const finished = new Set(Array.isArray(entry.finished) ? entry.finished : []);
    const checkpoints = new Set(Array.isArray(entry.checkpoints) ? entry.checkpoints : []);
    const allIds = new Set([...completed, ...tried, ...finished, ...checkpoints]);
    for (const lessonId of allIds) {
      if (typeof lessonId !== 'string' || !lessonId.trim()) continue;
      progressRows.push({
        user_id: uid,
        track_id: trackId,
        lesson_id: lessonId.trim().slice(0, 80),
        completed: completed.has(lessonId),
        tried: tried.has(lessonId),
        explanation_finished: finished.has(lessonId),
        checkpoint_passed: checkpoints.has(lessonId),
        trust_tier: 'unverified_historical',
        updated_at: nowIso,
      });
    }
  }

  if (progressRows.length > 0) {
    lessonCount = progressRows.length;
    await client.upsertTable('user_lesson_progress', progressRows.slice(0, 200), {
      accessToken,
      onConflict: 'user_id,track_id,lesson_id',
    });
  }

  if (scrubbed.stats && typeof scrubbed.stats === 'object') {
    await client.upsertTable(
      'user_learning_stats',
      {
        user_id: uid,
        active_lesson_id: typeof scrubbed.stats.activeLessonId === 'string' ? scrubbed.stats.activeLessonId.slice(0, 64) : 'stack',
        predictions_correct: Math.max(0, Number.parseInt(scrubbed.stats.predictionsCorrect, 10) || 0),
        predictions_total: Math.max(0, Number.parseInt(scrubbed.stats.predictionsTotal, 10) || 0),
        hint_count: Math.max(0, Number.parseInt(scrubbed.stats.hintCount, 10) || 0),
        visited_standalone: Array.isArray(scrubbed.stats.visitedStandalone)
          ? scrubbed.stats.visitedStandalone.filter((x) => typeof x === 'string').slice(0, 20)
          : [],
        trust_tier: 'unverified_historical',
        updated_at: nowIso,
      },
      { accessToken, onConflict: 'user_id' }
    );
  }

  if (scrubbed.practice && typeof scrubbed.practice === 'object') {
    await client.upsertTable(
      'user_practice_history',
      {
        user_id: uid,
        sessions: Array.isArray(scrubbed.practice.sessions) ? scrubbed.practice.sessions.slice(0, 30) : [],
        family_stats: scrubbed.practice.familyStats && typeof scrubbed.practice.familyStats === 'object' ? scrubbed.practice.familyStats : {},
        concept_evidence: scrubbed.practice.conceptEvidence && typeof scrubbed.practice.conceptEvidence === 'object' ? scrubbed.practice.conceptEvidence : {},
        trust_tier: 'unverified_historical',
        updated_at: nowIso,
      },
      { accessToken, onConflict: 'user_id' }
    );
  }

  let labsCount = 0;
  if (Array.isArray(scrubbed.savedLabs) && scrubbed.savedLabs.length > 0) {
    const labRows = scrubbed.savedLabs
      .filter((l) => l && (typeof l.id === 'string' || typeof l.id === 'number'))
      .slice(0, 50)
      .map((l) => ({
        id: String(l.id).slice(0, 120),
        user_id: uid,
        title: String(l.title || l.name || 'Imported Lab').slice(0, 140),
        topic_id: String(l.topicId || l.componentType || 'stack').slice(0, 60),
        payload: l,
        trust_tier: 'unverified_historical',
        updated_at: nowIso,
      }));
    if (labRows.length > 0) {
      labsCount = labRows.length;
      await client.upsertTable('user_saved_labs', labRows, { accessToken, onConflict: 'user_id,id' });
    }
  }

  const summary = { lessonCount, labsCount, strippedSecrets: JSON.stringify(rawPayload) !== JSON.stringify(scrubbed) };

  await client.upsertTable(
    'prototype_imports',
    {
      user_id: uid,
      import_fingerprint: fingerprint,
      source_keys: sourceKeys,
      summary,
      trust_tier: 'unverified_historical',
      imported_at: nowIso,
    },
    { accessToken, onConflict: 'user_id,import_fingerprint' }
  );

  return jsonReply(201, {
    imported: true,
    alreadyImported: false,
    trustTier: 'unverified_historical',
    tier3Eligible: false,
    fingerprint,
    summary,
  });
}
