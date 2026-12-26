import { isProductionEnv } from './cryptoVault.js';

/**
 * Single stable development identity used ONLY when AUTH_ENABLED=false in a
 * non-production environment. Never creates a Supabase Auth user or fake JWT.
 */
export const DEVELOPMENT_USER = Object.freeze({
  id: 'simular-development-user',
  displayName: 'Development User',
  email: 'dev@simular.local',
  isAuthenticated: true,
  isDevelopmentIdentity: true,
  authProvider: 'development',
});

export function parseAuthEnabledFlag(env = process.env) {
  const raw = env.AUTH_ENABLED;
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  if (env.SIMULAR_ACCOUNT_FIRST === '1') return true;
  return true;
}

/**
 * Authoritative server-side authentication mode resolver.
 * Security invariants:
 * - AUTH_ENABLED=false is strictly forbidden when NODE_ENV=production or VERCEL_ENV=production.
 * - AUTH_ENABLED=true in production fails closed if Supabase or SESSION_ENCRYPTION_KEY is missing.
 */
export function resolveServerAuthConfig(env = process.env) {
  const isProd = isProductionEnv(env);
  const authEnabled = parseAuthEnabledFlag(env);

  if (isProd && !authEnabled) {
    return {
      ok: false,
      errorCode: 'DEV_AUTH_FORBIDDEN_IN_PRODUCTION',
      authEnabled: false,
      mode: 'blocked-production',
      isProd: true,
      reason: 'AUTH_ENABLED=false (development identity) is strictly forbidden in production.',
    };
  }

  if (!authEnabled) {
    return {
      ok: true,
      authEnabled: false,
      mode: 'development',
      isProd: false,
      reason: null,
    };
  }

  const hasSupabase = Boolean(String(env.SUPABASE_URL || '').trim() && String(env.SUPABASE_ANON_KEY || '').trim());
  const hasSessionKey = Boolean(String(env.SESSION_ENCRYPTION_KEY || '').trim());

  if (isProd && (!hasSupabase || !hasSessionKey)) {
    return {
      ok: false,
      errorCode: 'AUTH_NOT_CONFIGURED',
      authEnabled: true,
      mode: 'unconfigured-production',
      isProd: true,
      reason: 'Production requires SUPABASE_URL, SUPABASE_ANON_KEY, and SESSION_ENCRYPTION_KEY when AUTH_ENABLED=true.',
    };
  }

  return {
    ok: true,
    authEnabled: true,
    mode: hasSupabase ? 'supabase' : 'local-dev-mock',
    isProd,
    reason: null,
  };
}

export function assertSafeProductionAuthConfig(env = process.env) {
  const cfg = resolveServerAuthConfig(env);
  if (!cfg.ok && cfg.isProd) {
    const err = new Error(`[SIMULAR AUTH FAIL-CLOSED] ${cfg.errorCode}: ${cfg.reason}`);
    err.code = cfg.errorCode;
    throw err;
  }
  return cfg;
}
