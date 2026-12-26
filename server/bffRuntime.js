import { resolveServerAuthConfig } from './auth/authModeConfig.js';
import { defaultDemoSessionStore, isDemoAccountAllowed } from './auth/demoSession.js';
import { defaultRankingStore } from './ranking/rankingStore.js';
import { createMockSupabaseServer, isLocalDevMockAllowed } from './auth/mockSupabaseServer.js';
import { MemorySessionStore, SupabaseRpcSessionStore } from './auth/sessionStore.js';
import { MemorySimoQuotaStore, resolveDailyQuotaLimit, SupabaseSimoQuotaStore } from './auth/simoQuota.js';
import { SupabaseAuthClient } from './auth/supabaseAuthClient.js';
import { getGuestQuotaConfig } from './guest/quotaConfig.js';
import { SlidingWindowRateLimiter } from './guest/rateLimiter.js';

let cachedRuntime = null;

/**
 * Shared server-side BFF runtime factory for Vercel serverless handlers and Vite dev middleware.
 *
 * Authentication modes (centralized via AUTH_ENABLED):
 * - Mode A (`AUTH_ENABLED=false`, non-production default): Uses one stable Development User
 *   (`simular-development-user`). No Supabase Auth users or fake JWTs are created.
 * - Mode B (`AUTH_ENABLED=true`): Uses real Supabase Auth with HttpOnly opaque cookie sessions.
 * - Production fail-closed: `AUTH_ENABLED=false` or missing Supabase/session keys in production
 *   produces a non-configured runtime that rejects requests safely.
 */
export function getBffRuntime(env = process.env) {
  if (cachedRuntime) return cachedRuntime;

  const authConfig = resolveServerAuthConfig(env);
  const quotaConfig = getGuestQuotaConfig(env);
  const rateLimiter = new SlidingWindowRateLimiter();
  const quotaLimit = resolveDailyQuotaLimit(env);

  const supabaseUrl = String(env.SUPABASE_URL || '').trim();
  const supabaseAnonKey = String(env.SUPABASE_ANON_KEY || '').trim();

  const demoEnabled = isDemoAccountAllowed(env);

  // Production fail-closed guard for real Supabase Auth (demo access remains governed by demoEnabled)
  if (!authConfig.ok && authConfig.isProd) {
    cachedRuntime = {
      configured: false,
      authEnabled: authConfig.authEnabled,
      authConfig,
      authMode: authConfig.mode,
      demoEnabled,
      demoSessionStore: defaultDemoSessionStore,
      isProd: true,
      env,
      rateLimiter,
      quotaConfig,
      supabaseClient: null,
      sessionStore: null,
      quotaStore: null,
      rankingStore: defaultRankingStore,
      nowFn: Date.now,
    };
    return cachedRuntime;
  }

  // Real Supabase configured when AUTH_ENABLED=true
  if (authConfig.authEnabled && supabaseUrl && supabaseAnonKey) {
    const supabaseClient = new SupabaseAuthClient({ supabaseUrl, supabaseAnonKey });
    const sessionStore = new SupabaseRpcSessionStore({ supabaseUrl, supabaseAnonKey });
    const quotaStore = new SupabaseSimoQuotaStore({ supabaseClient, limit: quotaLimit });
    cachedRuntime = {
      configured: true,
      authEnabled: true,
      authConfig,
      authMode: 'supabase',
      demoEnabled,
      demoSessionStore: defaultDemoSessionStore,
      isProd: authConfig.isProd,
      env,
      rateLimiter,
      quotaConfig,
      supabaseClient,
      sessionStore,
      quotaStore,
      rankingStore: defaultRankingStore,
      nowFn: Date.now,
    };
    return cachedRuntime;
  }

  // Local non-production mock Supabase (only when AUTH_ENABLED=true without cloud creds)
  if (authConfig.authEnabled && isLocalDevMockAllowed(env) && env.SIMULAR_DISABLE_LOCAL_MOCK !== '1') {
    const mock = createMockSupabaseServer();
    const supabaseClient = new SupabaseAuthClient({
      supabaseUrl: mock.supabaseUrl,
      supabaseAnonKey: mock.supabaseAnonKey,
      fetchImpl: mock.fetchImpl,
    });
    const sessionStore = new MemorySessionStore();
    const quotaStore = new MemorySimoQuotaStore({ limit: quotaLimit });
    cachedRuntime = {
      configured: true,
      authEnabled: true,
      authConfig,
      authMode: 'local-dev-mock',
      demoEnabled,
      demoSessionStore: defaultDemoSessionStore,
      isProd: false,
      env,
      rateLimiter,
      quotaConfig,
      supabaseClient,
      sessionStore,
      quotaStore,
      rankingStore: defaultRankingStore,
      mockServer: mock,
      nowFn: Date.now,
    };
    return cachedRuntime;
  }

  // Mode A: Development Authentication (AUTH_ENABLED=false, non-production only)
  cachedRuntime = {
    configured: false,
    authEnabled: false,
    authConfig,
    authMode: 'development',
    demoEnabled,
    demoSessionStore: defaultDemoSessionStore,
    isProd: false,
    env,
    rateLimiter,
    quotaConfig,
    supabaseClient: null,
    sessionStore: null,
    quotaStore: new MemorySimoQuotaStore({ limit: quotaLimit }),
    rankingStore: defaultRankingStore,
    nowFn: Date.now,
  };
  return cachedRuntime;
}

export function resetBffRuntimeForTests() {
  cachedRuntime = null;
}

export function sendBffReply(res, reply) {
  res.statusCode = reply.status || 200;
  const headers = reply.headers || { 'Content-Type': 'application/json' };
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) res.setHeader(key, value);
  }
  if (Buffer.isBuffer(reply.body)) {
    res.end(reply.body);
    return;
  }
  res.end(JSON.stringify(reply.body ?? {}));
}

export function readRequestBody(req, maxBytes = 256 * 1024) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(JSON.stringify(req.body));
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > maxBytes) {
        const err = new Error('PAYLOAD_TOO_LARGE');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}
