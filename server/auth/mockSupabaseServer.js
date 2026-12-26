import crypto from 'node:crypto';
import { isProductionEnv } from './cryptoVault.js';

export function isLocalDevMockAllowed(env = process.env) {
  if (isProductionEnv(env)) return false;
  return true;
}

function jsonResponse(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function scryptHash(password, saltHex) {
  return crypto.scryptSync(password, saltHex, 32).toString('hex');
}

function sanitizeUser(u) {
  return {
    id: u.id,
    email: u.email,
    user_metadata: {
      display_name: u.displayName,
    },
    created_at: u.createdAt,
  };
}

const USER_OWNED_TABLES = new Set([
  'user_profiles',
  'user_lesson_progress',
  'user_learning_stats',
  'user_mistakes',
  'user_practice_history',
  'user_saved_labs',
  'prototype_imports',
  'simo_daily_quotas',
  'user_workspaces',
  'workspace_files',
  'ide_execution_jobs',
  'arena_submissions',
]);

const TABLE_PK_FIELDS = {
  user_profiles: ['id'],
  user_lesson_progress: ['user_id', 'track_id', 'lesson_id'],
  user_learning_stats: ['user_id'],
  user_mistakes: ['user_id', 'code'],
  user_practice_history: ['user_id'],
  user_saved_labs: ['user_id', 'id'],
  prototype_imports: ['user_id', 'import_fingerprint'],
  simo_daily_quotas: ['user_id', 'quota_date'],
  user_workspaces: ['id'],
  workspace_files: ['workspace_id', 'path'],
  ide_execution_jobs: ['id'],
  arena_submissions: ['id'],
};

const TIER3_PROTECTED_TABLES = new Set([
  'user_lesson_progress',
  'user_learning_stats',
  'user_mistakes',
  'user_practice_history',
  'user_saved_labs',
]);

function ownerColumn(table) {
  return table === 'user_profiles' ? 'id' : 'user_id';
}

function matchesQuery(row, searchParams) {
  for (const [k, v] of searchParams.entries()) {
    if (k === 'select' || k === 'order' || k === 'limit' || k === 'on_conflict') continue;
    if (v.startsWith('eq.')) {
      const expected = v.slice(3);
      if (String(row[k] ?? '') !== expected) return false;
    } else if (v.startsWith('neq.')) {
      const expected = v.slice(4);
      if (String(row[k] ?? '') === expected) return false;
    }
  }
  return true;
}

/**
 * In-memory GoTrue + RLS-enforcing PostgREST simulator.
 * STRICTLY for automated tests and explicit non-production local development.
 * Never permitted when NODE_ENV === 'production' or VERCEL_ENV === 'production'.
 */
export function createMockSupabaseServer({ nowFn = Date.now, accessTokenTtlSec = 3600 } = {}) {
  if (!isLocalDevMockAllowed()) {
    throw new Error('Mock Supabase server is strictly forbidden in production.');
  }

  const usersByEmail = new Map();
  const usersById = new Map();
  const accessTokens = new Map(); // token -> { userId, expiresAtMs }
  const refreshTokens = new Map(); // token -> { userId }
  const tables = new Map();

  for (const t of USER_OWNED_TABLES) {
    tables.set(t, []);
  }

  function issueTokens(userId) {
    const accessToken = `mock_at_${crypto.randomBytes(18).toString('base64url')}`;
    const refreshToken = `mock_rt_${crypto.randomBytes(18).toString('base64url')}`;
    const expiresAtMs = nowFn() + accessTokenTtlSec * 1000;
    accessTokens.set(accessToken, { userId, expiresAtMs });
    refreshTokens.set(refreshToken, { userId });
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: 'bearer',
      expires_in: accessTokenTtlSec,
      expires_at: Math.floor(expiresAtMs / 1000),
    };
  }

  function resolveUserFromAuthHeader(headers) {
    const raw = headers?.Authorization || headers?.authorization || '';
    const m = String(raw).match(/^Bearer\s+(.+)$/i);
    if (!m) return null;
    const tok = m[1].trim();
    const record = accessTokens.get(tok);
    if (!record) return null;
    if (record.expiresAtMs <= nowFn()) {
      accessTokens.delete(tok);
      return null;
    }
    return usersById.get(record.userId) || null;
  }

  function ownsWorkspace(workspaceId, userId) {
    if (!workspaceId) return false;
    return tables.get('user_workspaces').some((w) => w.id === workspaceId && w.user_id === userId);
  }

  function rowKey(table, row) {
    const fields = TABLE_PK_FIELDS[table] || ['id'];
    return fields.map((f) => String(row[f] ?? '')).join('::');
  }

  async function fetchImpl(urlString, init = {}) {
    if (!isLocalDevMockAllowed()) {
      return jsonResponse(500, { error: 'Mock server disabled in production.' });
    }

    const url = new URL(urlString);
    const method = String(init.method || 'GET').toUpperCase();
    const headers = init.headers || {};
    const bodyText = typeof init.body === 'string' ? init.body : '';
    let body = null;
    if (bodyText) {
      try {
        body = JSON.parse(bodyText);
      } catch {
        return jsonResponse(400, { message: 'Invalid JSON body.' });
      }
    }

    // --- GoTrue Endpoints ---
    if (url.pathname === '/auth/v1/signup' && method === 'POST') {
      const email = String(body?.email || '').trim().toLowerCase();
      const password = String(body?.password || '');
      const displayName = String(body?.data?.display_name || email.split('@')[0] || 'Student').trim();
      if (!email || !email.includes('@')) {
        return jsonResponse(400, { error_description: 'Valid email is required.' });
      }
      if (password.length < 8) {
        return jsonResponse(400, { error_description: 'Password must be at least 8 characters.' });
      }
      if (usersByEmail.has(email)) {
        return jsonResponse(422, { error_description: 'User already registered.' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const user = {
        id: crypto.randomUUID(),
        email,
        displayName,
        salt,
        passwordHash: scryptHash(password, salt),
        createdAt: new Date(nowFn()).toISOString(),
      };
      usersByEmail.set(email, user);
      usersById.set(user.id, user);
      const tokens = issueTokens(user.id);
      return jsonResponse(200, { ...tokens, user: sanitizeUser(user) });
    }

    if (url.pathname === '/auth/v1/token' && method === 'POST') {
      const grantType = url.searchParams.get('grant_type');
      if (grantType === 'password') {
        const email = String(body?.email || '').trim().toLowerCase();
        const password = String(body?.password || '');
        const user = usersByEmail.get(email);
        if (!user || scryptHash(password, user.salt) !== user.passwordHash) {
          return jsonResponse(400, { error_description: 'Invalid login credentials.' });
        }
        const tokens = issueTokens(user.id);
        return jsonResponse(200, { ...tokens, user: sanitizeUser(user) });
      }
      if (grantType === 'refresh_token') {
        const rt = String(body?.refresh_token || '');
        const rec = refreshTokens.get(rt);
        if (!rec) {
          return jsonResponse(400, { error_description: 'Invalid or revoked refresh token.' });
        }
        // Rotate refresh token on every refresh
        refreshTokens.delete(rt);
        const user = usersById.get(rec.userId);
        if (!user) return jsonResponse(400, { error_description: 'User not found.' });
        const tokens = issueTokens(user.id);
        return jsonResponse(200, { ...tokens, user: sanitizeUser(user) });
      }
      return jsonResponse(400, { error_description: 'Unsupported grant_type.' });
    }

    if (url.pathname === '/auth/v1/user' && method === 'GET') {
      const user = resolveUserFromAuthHeader(headers);
      if (!user) return jsonResponse(401, { message: 'Invalid or expired JWT.' });
      return jsonResponse(200, sanitizeUser(user));
    }

    if (url.pathname === '/auth/v1/logout' && method === 'POST') {
      const raw = headers?.Authorization || headers?.authorization || '';
      const m = String(raw).match(/^Bearer\s+(.+)$/i);
      if (m) {
        const tok = m[1].trim();
        const rec = accessTokens.get(tok);
        if (rec) {
          accessTokens.delete(tok);
          for (const [rt, rtRec] of refreshTokens.entries()) {
            if (rtRec.userId === rec.userId) refreshTokens.delete(rt);
          }
        }
      }
      return new Response('', { status: 204 });
    }

    if (url.pathname === '/auth/v1/recover' && method === 'POST') {
      // Non-enumerating response whether email exists or not.
      return jsonResponse(200, {});
    }

    // --- PostgREST RPC Endpoints ---
    if (url.pathname === '/rest/v1/rpc/consume_simo_daily_quota' && method === 'POST') {
      const user = resolveUserFromAuthHeader(headers);
      if (!user) {
        return jsonResponse(401, { message: 'Authentication required (RLS).' });
      }
      const rawAmount = body?.p_amount === undefined ? 1 : body.p_amount;
      if (!Number.isInteger(rawAmount) || rawAmount < 1 || rawAmount > 5) {
        return jsonResponse(400, { message: 'invalid quota increment' });
      }
      const parsedLimit = Number.isInteger(body?.p_limit) ? body.p_limit : 40;
      const vLimit = Math.max(1, Math.min(parsedLimit, 1000));
      const todayUtc = new Date(nowFn()).toISOString().slice(0, 10);
      const quotaStore = tables.get('simo_daily_quotas');
      const existingIdx = quotaStore.findIndex((r) => r.user_id === user.id && r.quota_date === todayUtc);
      const currentUsed = existingIdx >= 0 ? Number(quotaStore[existingIdx].used_count || 0) : 0;

      if (currentUsed + rawAmount > vLimit) {
        return jsonResponse(200, [{ allowed: false, used_count: currentUsed, quota_date: todayUtc }]);
      }

      const nextUsed = currentUsed + rawAmount;
      const updatedAt = new Date(nowFn()).toISOString();
      if (existingIdx >= 0) {
        quotaStore[existingIdx] = { ...quotaStore[existingIdx], used_count: nextUsed, updated_at: updatedAt };
      } else {
        quotaStore.push({ user_id: user.id, quota_date: todayUtc, used_count: nextUsed, updated_at: updatedAt });
      }
      return jsonResponse(200, [{ allowed: true, used_count: nextUsed, quota_date: todayUtc }]);
    }

    // --- PostgREST Endpoints (RLS-Enforced) ---
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = decodeURIComponent(url.pathname.slice('/rest/v1/'.length));
      if (!USER_OWNED_TABLES.has(table)) {
        return jsonResponse(404, { message: `Table ${table} not found or denied by RLS.` });
      }
      const user = resolveUserFromAuthHeader(headers);
      if (!user) {
        return jsonResponse(401, { message: 'Authentication required (RLS).' });
      }

      const store = tables.get(table);
      const ownerCol = ownerColumn(table);
      const isWorkspaceChild = table === 'workspace_files' || table === 'ide_execution_jobs';

      if (method === 'GET') {
        const rows = store
          .filter((r) => r[ownerCol] === user.id)
          .filter((r) => !isWorkspaceChild || ownsWorkspace(r.workspace_id, user.id))
          .filter((r) => matchesQuery(r, url.searchParams));
        return jsonResponse(200, structuredClone(rows));
      }

      if (table === 'simo_daily_quotas') {
        return jsonResponse(403, {
          message: 'simo_daily_quotas is read-only for clients; use consume_simo_daily_quota RPC',
        });
      }

      if (method === 'POST') {
        const incoming = Array.isArray(body) ? body : [body];
        const written = [];
        for (const item of incoming) {
          if (!item || typeof item !== 'object') {
            return jsonResponse(400, { message: 'Invalid row object.' });
          }
          // RLS owner check
          if (item[ownerCol] && item[ownerCol] !== user.id) {
            return jsonResponse(403, { message: 'new row violates row-level security policy' });
          }
          if (isWorkspaceChild && !ownsWorkspace(item.workspace_id, user.id)) {
            return jsonResponse(403, { message: 'new row violates parent workspace ownership RLS policy' });
          }
          // Block client self-assertion of tier3_verified
          if (item.trust_tier === 'tier3_verified') {
            return jsonResponse(403, { message: 'new row violates trust_tier RLS policy' });
          }
          if (table === 'prototype_imports' && item.trust_tier && item.trust_tier !== 'unverified_historical') {
            return jsonResponse(403, { message: 'prototype_imports must be unverified_historical' });
          }
          if (table === 'arena_submissions') {
            if (item.verdict && item.verdict !== 'QUEUED_PENDING_JUDGE') {
              return jsonResponse(403, { message: 'clients cannot assign official judge verdicts' });
            }
            if (
              item.passed_count !== undefined && item.passed_count !== null ||
              item.total_count !== undefined && item.total_count !== null ||
              item.runtime_ms !== undefined && item.runtime_ms !== null ||
              item.judge_worker_id !== undefined && item.judge_worker_id !== null ||
              item.judged_at !== undefined && item.judged_at !== null
            ) {
              return jsonResponse(403, { message: 'clients cannot populate judge telemetry fields' });
            }
          }
          const normalized = { ...item, [ownerCol]: user.id };
          const key = rowKey(table, normalized);
          const existingIdx = store.findIndex((r) => rowKey(table, r) === key);
          if (existingIdx >= 0) {
            if (store[existingIdx][ownerCol] !== user.id) {
              return jsonResponse(403, { message: 'row violates row-level security policy' });
            }
            if (TIER3_PROTECTED_TABLES.has(table) && store[existingIdx].trust_tier === 'tier3_verified') {
              return jsonResponse(403, { message: 'tier3_verified rows cannot be overwritten by clients' });
            }
            store[existingIdx] = { ...store[existingIdx], ...normalized };
            written.push(structuredClone(store[existingIdx]));
          } else {
            store.push(normalized);
            written.push(structuredClone(normalized));
          }
        }
        return jsonResponse(201, written);
      }

      if (method === 'PATCH') {
        if (table === 'ide_execution_jobs' || table === 'arena_submissions') {
          return jsonResponse(403, { message: `${table} rows cannot be modified by clients` });
        }
        if (body?.trust_tier === 'tier3_verified') {
          return jsonResponse(403, { message: 'row violates trust_tier RLS policy' });
        }
        if (table === 'workspace_files' && body?.workspace_id !== undefined && !ownsWorkspace(body.workspace_id, user.id)) {
          return jsonResponse(403, { message: 'updated row violates parent workspace ownership RLS policy' });
        }
        const updated = [];
        for (let i = 0; i < store.length; i += 1) {
          const row = store[i];
          if (row[ownerCol] !== user.id) continue;
          if (TIER3_PROTECTED_TABLES.has(table) && row.trust_tier === 'tier3_verified') continue;
          if (isWorkspaceChild && !ownsWorkspace(row.workspace_id, user.id)) continue;
          if (!matchesQuery(row, url.searchParams)) continue;
          store[i] = { ...row, ...body, [ownerCol]: user.id };
          updated.push(structuredClone(store[i]));
        }
        return jsonResponse(200, updated);
      }

      if (method === 'DELETE') {
        if (table === 'ide_execution_jobs' || table === 'arena_submissions') {
          return jsonResponse(403, { message: `${table} rows cannot be deleted by clients` });
        }
        const removed = [];
        for (let i = store.length - 1; i >= 0; i -= 1) {
          const row = store[i];
          if (row[ownerCol] !== user.id) continue;
          if (TIER3_PROTECTED_TABLES.has(table) && row.trust_tier === 'tier3_verified') continue;
          if (isWorkspaceChild && !ownsWorkspace(row.workspace_id, user.id)) continue;
          if (!matchesQuery(row, url.searchParams)) continue;
          removed.push(structuredClone(row));
          store.splice(i, 1);
        }
        return jsonResponse(200, removed);
      }

      return jsonResponse(405, { message: 'Method not allowed.' });
    }

    return jsonResponse(404, { message: 'Unknown mock endpoint.' });
  }

  return {
    supabaseUrl: 'http://mock-supabase.local',
    supabaseAnonKey: 'mock-anon-key-dev-only',
    fetchImpl,
    expireAccessToken(token) {
      const rec = accessTokens.get(token);
      if (rec) rec.expiresAtMs = nowFn() - 1000;
    },
    getTableSnapshot(table) {
      return structuredClone(tables.get(table) || []);
    },
  };
}
