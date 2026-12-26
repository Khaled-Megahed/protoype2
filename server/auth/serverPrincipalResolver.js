import { extractClientIp, hashClientIp } from '../guest/guestSessionStore.js';
import { requireAuthenticatedSession } from './authBffCore.js';
import { DEVELOPMENT_USER, resolveServerAuthConfig } from './authModeConfig.js';
import { isDemoAccountAllowed, resolveActiveDemoSession } from './demoSession.js';

function getHeader(headers = {}, name = '') {
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers || {})) {
    if (k.toLowerCase() === target) return Array.isArray(v) ? v[0] : v;
  }
  return '';
}

function errorReply(status, code, message) {
  return {
    ok: false,
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: { error: { code, message } },
  };
}

/**
 * Blocks clients from impersonating another user or injecting development bypass
 * headers/body fields.
 */
export function detectClientImpersonation(req = {}, parsedBody = null, resolvedPrincipalId = null, { isProd = false } = {}) {
  const headers = req.headers || {};

  // Reject any explicit dev-auth bypass header unconditionally in production
  const bypassHeader = String(getHeader(headers, 'x-simular-dev-auth') || '').trim();
  if (bypassHeader && (isProd || bypassHeader !== '')) {
    return {
      spoofed: true,
      message: 'Client-supplied development authentication override headers are forbidden.',
    };
  }

  const headerUserIds = [
    getHeader(headers, 'x-simular-user-id'),
    getHeader(headers, 'x-dev-user-id'),
    getHeader(headers, 'x-user-id'),
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  for (const candidate of headerUserIds) {
    if (isProd && candidate === DEVELOPMENT_USER.id) {
      return {
        spoofed: true,
        message: 'Development principal is strictly forbidden in production.',
      };
    }
    if (resolvedPrincipalId && candidate !== resolvedPrincipalId) {
      return {
        spoofed: true,
        message: 'Client-supplied user identity header does not match authenticated principal.',
      };
    }
  }

  if (parsedBody && typeof parsedBody === 'object') {
    for (const field of ['userId', 'ownerId', 'user_id', 'owner_id']) {
      const val = parsedBody[field];
      if (typeof val === 'string' && val.trim()) {
        if (resolvedPrincipalId && val.trim() !== resolvedPrincipalId) {
          return {
            spoofed: true,
            message: `Client-supplied ${field} does not match authenticated principal.`,
          };
        }
        if (isProd && val.trim() === DEVELOPMENT_USER.id) {
          return {
            spoofed: true,
            message: 'Development principal is strictly forbidden in production.',
          };
        }
      }
    }
  }

  return { spoofed: false };
}

/**
 * Authoritative server-side principal resolver for all SIMULAR APIs.
 * - Mode A (AUTH_ENABLED=false, non-production only): returns DEVELOPMENT_USER.
 * - Mode B (AUTH_ENABLED=true): validates real Supabase BFF HttpOnly session;
 *   NEVER falls back to DEVELOPMENT_USER on missing/invalid/expired auth.
 * - Production fail-closed: refuses AUTH_ENABLED=false and any dev bypass attempt.
 */
export async function resolveServerPrincipal(req, bff, { parsedBody = null } = {}) {
  const baseCfg = resolveServerAuthConfig(bff?.env || process.env);
  const isProd = Boolean(bff?.isProd ?? baseCfg.isProd);
  const authEnabled = typeof bff?.authEnabled === 'boolean' ? bff.authEnabled : baseCfg.authEnabled;
  const ipHash = hashClientIp(extractClientIp(req));

  // Hard fail-closed in production whenever auth is disabled or bypass headers appear
  if (isProd && !authEnabled) {
    return errorReply(
      503,
      'DEV_AUTH_FORBIDDEN_IN_PRODUCTION',
      'Development authentication is strictly forbidden in production.'
    );
  }

  if (isProd) {
    const preCheck = detectClientImpersonation(req, parsedBody, null, { isProd: true });
    if (preCheck.spoofed) {
      return errorReply(403, 'CLIENT_USER_ID_FORBIDDEN', preCheck.message);
    }
  }

  // Mode A — Development Authentication (non-production only)
  if (!authEnabled) {
    const check = detectClientImpersonation(req, parsedBody, DEVELOPMENT_USER.id, { isProd: false });
    if (check.spoofed) {
      return errorReply(403, 'CLIENT_USER_ID_FORBIDDEN', check.message);
    }
    return {
      ok: true,
      mode: 'development',
      principalType: 'development',
      principalId: DEVELOPMENT_USER.id,
      user: DEVELOPMENT_USER,
      isAuthenticated: true,
      isDevelopmentIdentity: true,
      authProvider: 'development',
      accessToken: null,
      ipHash,
      isProd: false,
      setCookie: null,
    };
  }

  // Mode B — Real Authentication (Supabase BFF HttpOnly Cookie Session)
  const auth = await requireAuthenticatedSession(req, bff);
  if (!auth.ok) {
    // Allow explicit, server-tracked temporary demo session ONLY in non-production when enabled
    const demoEnabled =
      !isProd &&
      (typeof bff?.demoEnabled === 'boolean'
        ? bff.demoEnabled
        : isDemoAccountAllowed(bff?.env || process.env));
    if (demoEnabled) {
      const demo = resolveActiveDemoSession(req, bff);
      if (demo) {
        const check = detectClientImpersonation(req, parsedBody, demo.user.id, { isProd: false });
        if (check.spoofed) {
          return errorReply(403, 'CLIENT_USER_ID_FORBIDDEN', check.message);
        }
        return {
          ok: true,
          mode: 'demo',
          sessionType: 'demo',
          principalType: 'development',
          principalId: demo.user.id,
          user: demo.user,
          isAuthenticated: false,
          isDemoSession: true,
          isDevelopmentIdentity: true,
          authProvider: 'demo',
          accessToken: null,
          ipHash,
          isProd: false,
          setCookie: null,
        };
      }
    }
    return auth;
  }

  if (!auth.user?.id || auth.user.id === DEVELOPMENT_USER.id) {
    return errorReply(403, 'DEV_PRINCIPAL_REJECTED', 'Development principal is not valid in real authentication mode.');
  }

  const check = detectClientImpersonation(req, parsedBody, auth.user.id, { isProd });
  if (check.spoofed) {
    return errorReply(403, 'CLIENT_USER_ID_FORBIDDEN', check.message);
  }

  return {
    ok: true,
    mode: bff?.authMode || 'supabase',
    sessionType: 'authenticated',
    principalType: 'account',
    principalId: auth.user.id,
    user: {
      ...auth.user,
      isAuthenticated: true,
      isDemoSession: false,
      isDevelopmentIdentity: false,
      authProvider: 'supabase',
    },
    isAuthenticated: true,
    isDemoSession: false,
    isDevelopmentIdentity: false,
    authProvider: 'supabase',
    accessToken: auth.accessToken,
    ipHash,
    isProd: auth.isProd,
    setCookie: null,
  };
}
