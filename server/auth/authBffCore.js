import {
  buildClearSessionCookie,
  buildSessionCookie,
  DEFAULT_SESSION_TTL_SEC,
  isRequestSecure,
  readSessionIdFromHeaders,
  validateCsrfOrigin,
} from './cookieUtils.js';
import { generateOpaqueSessionId } from './cryptoVault.js';
import { DEVELOPMENT_USER } from './authModeConfig.js';
import {
  buildClearDemoSessionCookie,
  isDemoAccountAllowed,
  readDemoSessionIdFromHeaders,
  resolveActiveDemoSession,
  revokeActiveDemoSession,
} from './demoSession.js';

function resolveDemoFlag(deps) {
  if (deps?.isProd) return false;
  return typeof deps?.demoEnabled === 'boolean'
    ? deps.demoEnabled
    : isDemoAccountAllowed(deps?.env || process.env);
}

function devAuthDisabledReply(deps) {
  if (deps?.isProd) {
    return jsonReply(503, {
      error: {
        code: 'DEV_AUTH_FORBIDDEN_IN_PRODUCTION',
        message: 'Development authentication is strictly forbidden in production.',
      },
    });
  }
  return jsonReply(403, {
    error: {
      code: 'AUTH_DISABLED_IN_DEV_MODE',
      message: 'Real account authentication actions are disabled while AUTH_ENABLED=false.',
    },
  });
}

function buildPrincipalQuotaSnapshot(principalId, deps) {
  const cfg = deps?.quotaConfig;
  const limiter = deps?.rateLimiter;
  if (!limiter || !cfg) return null;
  return {
    simo: limiter.getStatus(`simo:principal:${principalId}`, {
      limit: cfg.simo.sessionDailyLimit,
      windowMs: 24 * 60 * 60 * 1000,
    }),
    ide: limiter.getStatus(`ide:principal:${principalId}`, {
      limit: cfg.ide.sessionPerMin,
      windowMs: 60 * 1000,
    }),
    arena: limiter.getStatus(`arena:principal:${principalId}`, {
      limit: cfg.arena.sessionPerHour,
      windowMs: 60 * 60 * 1000,
    }),
  };
}

const REFRESH_LEEWAY_MS = 120 * 1000; // Refresh token if expiring within 2 min
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUserShape(rawUser) {
  if (!rawUser || typeof rawUser !== 'object') return null;
  const displayName =
    rawUser.user_metadata?.display_name ||
    rawUser.displayName ||
    String(rawUser.email || '').split('@')[0] ||
    'Student';
  return {
    id: rawUser.id,
    email: rawUser.email || '',
    displayName: String(displayName).slice(0, 80),
    createdAt: rawUser.created_at || null,
  };
}

function parseJsonBody(rawBody) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  const str = typeof rawBody === 'string' ? rawBody : Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : '';
  if (Buffer.byteLength(str, 'utf8') > 32 * 1024) {
    return { ok: false, status: 413, message: 'Request body too large.' };
  }
  try {
    return { ok: true, data: JSON.parse(str || '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON request body.' };
  }
}

function extractTokenExpiryMs(authData, nowMs) {
  if (Number.isFinite(authData?.expires_at)) {
    return authData.expires_at * 1000;
  }
  const expiresIn = Number.isFinite(authData?.expires_in) ? authData.expires_in : 3600;
  return nowMs + expiresIn * 1000;
}

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
    body,
  };
}

function unconfiguredReply() {
  return jsonReply(503, {
    error: {
      code: 'AUTH_NOT_CONFIGURED',
      message: 'Authentication backend is not configured in this environment.',
    },
  });
}

async function createAndStoreSession({ authData, sessionStore, nowFn, isProd }) {
  const nowMs = nowFn();
  const user = publicUserShape(authData.user);
  const accessToken = authData.access_token;
  const refreshToken = authData.refresh_token;
  const sid = generateOpaqueSessionId();
  const expiresAtMs = nowMs + DEFAULT_SESSION_TTL_SEC * 1000;
  const payload = {
    user,
    accessToken,
    refreshToken,
    accessExpiresAtMs: extractTokenExpiryMs(authData, nowMs),
  };
  await sessionStore.upsertSession({
    sid,
    userId: user.id,
    payload,
    expiresAtMs,
  });
  const cookie = buildSessionCookie(sid, { isProd, maxAgeSec: DEFAULT_SESSION_TTL_SEC });
  return { sid, user, cookie, accessToken, expiresAtMs };
}

export async function handleAuthRegister(req, rawBody, deps) {
  if (deps?.authEnabled === false) return devAuthDisabledReply(deps);
  if (!deps?.configured) return unconfiguredReply();
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const email = String(parsed.data?.email || '').trim().toLowerCase();
  const password = String(parsed.data?.password || '');
  const displayName = String(parsed.data?.displayName || email.split('@')[0] || '').trim();

  if (!EMAIL_RE.test(email)) {
    return jsonReply(400, { error: { code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' } });
  }
  if (password.length < 8 || password.length > 128) {
    return jsonReply(400, { error: { code: 'INVALID_PASSWORD', message: 'Password must be between 8 and 128 characters.' } });
  }
  if (!displayName || displayName.length > 80) {
    return jsonReply(400, { error: { code: 'INVALID_DISPLAY_NAME', message: 'Display name must be 1-80 characters.' } });
  }

  const nowFn = deps.nowFn || Date.now;
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const res = await deps.supabaseClient.signUp({ email, password, displayName });

  if (!res.ok) {
    const msg = res.data?.error_description || res.data?.msg || res.data?.message || 'Registration failed.';
    return jsonReply(res.status >= 400 && res.status < 500 ? res.status : 400, {
      error: { code: 'REGISTER_FAILED', message: msg },
    });
  }

  // Some Supabase projects require email confirmation before issuing tokens
  if (!res.data?.access_token || !res.data?.refresh_token) {
    return jsonReply(202, {
      authenticated: false,
      emailConfirmationRequired: true,
      user: publicUserShape(res.data?.user),
      authMode: deps.authMode,
    });
  }

  const created = await createAndStoreSession({
    authData: res.data,
    sessionStore: deps.sessionStore,
    nowFn,
    isProd,
  });
  const hadDemoCookie = Boolean(readDemoSessionIdFromHeaders(req.headers));
  const clearDemoCookie = hadDemoCookie ? revokeActiveDemoSession(req, deps) : buildClearDemoSessionCookie();
  const demoEnabled = resolveDemoFlag(deps);

  // Best-effort profile bootstrap under the user's own JWT (RLS)
  await deps.supabaseClient.upsertTable(
    'user_profiles',
    {
      id: created.user.id,
      display_name: displayName,
      preferred_lang: parsed.data?.lang === 'en' ? 'en' : 'ar',
      preferred_theme: parsed.data?.theme === 'dark' ? 'dark' : 'light',
      updated_at: new Date(nowFn()).toISOString(),
    },
    { accessToken: created.accessToken, onConflict: 'id' }
  ).catch(() => {});

  const quota = deps.quotaStore ? await deps.quotaStore.getStatus(created.user.id, created.accessToken).catch(() => null) : null;

  return jsonReply(
    201,
    {
      authenticated: true,
      isAuthenticated: true,
      sessionType: 'authenticated',
      isDemoSession: false,
      authEnabled: true,
      demoEnabled,
      user: created.user,
      session: {
        mode: 'supabase',
        provider: 'supabase',
        sessionType: 'authenticated',
        isDemoSession: false,
        isDevelopmentSession: false,
        userId: created.user.id,
        expiresAt: new Date(created.expiresAtMs).toISOString(),
      },
      authMode: deps.authMode,
      quota,
    },
    { 'Set-Cookie': !isProd && hadDemoCookie ? [created.cookie, clearDemoCookie] : created.cookie }
  );
}

export async function handleAuthLogin(req, rawBody, deps) {
  if (deps?.authEnabled === false) return devAuthDisabledReply(deps);
  if (!deps?.configured) return unconfiguredReply();
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const email = String(parsed.data?.email || '').trim().toLowerCase();
  const password = String(parsed.data?.password || '');
  if (!EMAIL_RE.test(email) || !password) {
    return jsonReply(400, { error: { code: 'INVALID_CREDENTIALS', message: 'Email and password are required.' } });
  }

  const nowFn = deps.nowFn || Date.now;
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const res = await deps.supabaseClient.signInWithPassword({ email, password });

  if (!res.ok || !res.data?.access_token || !res.data?.refresh_token) {
    return jsonReply(401, {
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
    });
  }

  // Revoke any previous real or demo session cookies to prevent fixation/overlap
  const priorSid = readSessionIdFromHeaders(req.headers, { isProd });
  if (priorSid) {
    await deps.sessionStore.revokeSession(priorSid).catch(() => {});
  }
  const hadDemoCookie = Boolean(readDemoSessionIdFromHeaders(req.headers));
  const clearDemoCookie = hadDemoCookie ? revokeActiveDemoSession(req, deps) : buildClearDemoSessionCookie();
  const demoEnabled = resolveDemoFlag(deps);

  const created = await createAndStoreSession({
    authData: res.data,
    sessionStore: deps.sessionStore,
    nowFn,
    isProd,
  });

  const quota = deps.quotaStore ? await deps.quotaStore.getStatus(created.user.id, created.accessToken).catch(() => null) : null;

  return jsonReply(
    200,
    {
      authenticated: true,
      isAuthenticated: true,
      sessionType: 'authenticated',
      isDemoSession: false,
      authEnabled: true,
      demoEnabled,
      user: created.user,
      session: {
        mode: 'supabase',
        provider: 'supabase',
        sessionType: 'authenticated',
        isDemoSession: false,
        isDevelopmentSession: false,
        userId: created.user.id,
        expiresAt: new Date(created.expiresAtMs).toISOString(),
      },
      authMode: deps.authMode,
      quota,
    },
    { 'Set-Cookie': !isProd && hadDemoCookie ? [created.cookie, clearDemoCookie] : created.cookie }
  );
}

/**
 * Reusable server-side guard for protected BFF endpoints.
 * Automatically refreshes the Supabase access token server-side when near expiry.
 */
export async function requireAuthenticatedSession(req, deps) {
  if (!deps?.configured) {
    return {
      ok: false,
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { code: 'AUTH_NOT_CONFIGURED', message: 'Authentication backend is not configured.' } },
    };
  }

  const nowFn = deps.nowFn || Date.now;
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const sid = readSessionIdFromHeaders(req.headers, { isProd });
  if (!sid) {
    return {
      ok: false,
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' } },
    };
  }

  const session = await deps.sessionStore.getSession(sid);
  if (!session || !session.payload?.user?.id || !session.payload?.accessToken) {
    return {
      ok: false,
      status: 401,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Set-Cookie': buildClearSessionCookie({ isProd }),
      },
      body: { error: { code: 'SESSION_INVALID', message: 'Session expired or revoked.' } },
    };
  }

  let { user, accessToken, refreshToken, accessExpiresAtMs } = session.payload;
  const nowMs = nowFn();

  if (!Number.isFinite(accessExpiresAtMs) || accessExpiresAtMs - nowMs <= REFRESH_LEEWAY_MS) {
    if (!refreshToken) {
      await deps.sessionStore.revokeSession(sid).catch(() => {});
      return {
        ok: false,
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': buildClearSessionCookie({ isProd }),
        },
        body: { error: { code: 'SESSION_EXPIRED', message: 'Session expired.' } },
      };
    }

    const refreshed = await deps.supabaseClient.refreshToken({ refreshToken });
    if (!refreshed.ok || !refreshed.data?.access_token || !refreshed.data?.refresh_token) {
      await deps.sessionStore.revokeSession(sid).catch(() => {});
      return {
        ok: false,
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Set-Cookie': buildClearSessionCookie({ isProd }),
        },
        body: { error: { code: 'SESSION_REFRESH_FAILED', message: 'Session could not be refreshed.' } },
      };
    }

    accessToken = refreshed.data.access_token;
    refreshToken = refreshed.data.refresh_token;
    accessExpiresAtMs = extractTokenExpiryMs(refreshed.data, nowMs);
    if (refreshed.data.user) user = publicUserShape(refreshed.data.user);

    await deps.sessionStore.upsertSession({
      sid,
      userId: user.id,
      payload: { user, accessToken, refreshToken, accessExpiresAtMs },
      expiresAtMs: nowMs + DEFAULT_SESSION_TTL_SEC * 1000,
    });
  }

  return {
    ok: true,
    sid,
    user,
    accessToken,
    refreshToken,
    isProd,
    session,
  };
}

export async function handleAuthSession(req, deps) {
  const enrichUserProfile = (baseUser) => {
    if (!baseUser || !deps?.rankingStore || typeof deps.rankingStore.resolveEffectiveProfile !== 'function') {
      return baseUser;
    }
    const effective = deps.rankingStore.resolveEffectiveProfile(baseUser.id, baseUser.displayName);
    return {
      ...baseUser,
      displayName: effective.displayName,
      avatarId: effective.avatarId,
    };
  };

  if (deps?.authEnabled === false) {
    if (deps?.isProd) return devAuthDisabledReply(deps);
    const user = enrichUserProfile({ ...DEVELOPMENT_USER });
    return jsonReply(200, {
      authenticated: true,
      isAuthenticated: true,
      authEnabled: false,
      authConfigured: true,
      authMode: 'development',
      isDevelopmentIdentity: true,
      user,
      session: {
        mode: 'development',
        provider: 'development',
        isDevelopmentSession: true,
        userId: DEVELOPMENT_USER.id,
        expiresAt: null,
      },
      quotas: buildPrincipalQuotaSnapshot(DEVELOPMENT_USER.id, deps),
    });
  }

  const demoEnabled = resolveDemoFlag(deps);

  if (!deps?.configured) {
    if (!deps?.isProd && demoEnabled) {
      const demo = resolveActiveDemoSession(req, deps);
      if (demo) {
        return jsonReply(200, {
          authenticated: false,
          isAuthenticated: false,
          sessionType: 'demo',
          isDemoSession: true,
          isDevelopmentIdentity: true,
          authEnabled: true,
          authConfigured: false,
          demoEnabled: true,
          authMode: 'unconfigured',
          user: enrichUserProfile(demo.user),
          session: demo.session,
          quotas: buildPrincipalQuotaSnapshot(demo.user.id, deps),
        });
      }
    }
    return jsonReply(200, {
      authenticated: false,
      isAuthenticated: false,
      sessionType: 'unauthenticated',
      isDemoSession: false,
      user: null,
      session: null,
      authEnabled: true,
      authConfigured: false,
      demoEnabled,
      authMode: 'unconfigured',
      quota: null,
    });
  }

  const check = await requireAuthenticatedSession(req, deps);
  if (!check.ok) {
    if (!deps?.isProd && demoEnabled) {
      const demo = resolveActiveDemoSession(req, deps);
      if (demo) {
        return jsonReply(
          200,
          {
            authenticated: false,
            isAuthenticated: false,
            sessionType: 'demo',
            isDemoSession: true,
            isDevelopmentIdentity: true,
            authEnabled: true,
            authConfigured: true,
            demoEnabled: true,
            authMode: deps.authMode,
            user: enrichUserProfile(demo.user),
            session: demo.session,
            quotas: buildPrincipalQuotaSnapshot(demo.user.id, deps),
          },
          check.headers?.['Set-Cookie'] ? { 'Set-Cookie': check.headers['Set-Cookie'] } : {}
        );
      }
    }
    return jsonReply(
      200,
      {
        authenticated: false,
        isAuthenticated: false,
        sessionType: 'unauthenticated',
        isDemoSession: false,
        user: null,
        session: null,
        authEnabled: true,
        authConfigured: true,
        demoEnabled,
        authMode: deps.authMode,
        quota: null,
      },
      check.headers?.['Set-Cookie'] ? { 'Set-Cookie': check.headers['Set-Cookie'] } : {}
    );
  }

  const quota = deps.quotaStore
    ? await deps.quotaStore.getStatus(check.user.id, check.accessToken).catch(() => null)
    : null;

  return jsonReply(200, {
    authenticated: true,
    isAuthenticated: true,
    sessionType: 'authenticated',
    isDemoSession: false,
    authEnabled: true,
    demoEnabled,
    user: enrichUserProfile(check.user),
    session: {
      mode: 'supabase',
      provider: 'supabase',
      sessionType: 'authenticated',
      isDemoSession: false,
      isDevelopmentSession: false,
      userId: check.user.id,
      expiresAt: check.session?.expiresAtMs ? new Date(check.session.expiresAtMs).toISOString() : null,
    },
    authConfigured: true,
    authMode: deps.authMode,
    quota,
  });
}

export async function handleAuthRefresh(req, deps) {
  if (deps?.authEnabled === false) return devAuthDisabledReply(deps);
  if (!deps?.configured) return unconfiguredReply();
  const csrf = validateCsrfOrigin(req, { requireJsonContentType: false });
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const check = await requireAuthenticatedSession(req, deps);
  if (!check.ok) return jsonReply(check.status, check.body, check.headers);

  const nowFn = deps.nowFn || Date.now;
  const refreshed = await deps.supabaseClient.refreshToken({ refreshToken: check.refreshToken });
  if (!refreshed.ok || !refreshed.data?.access_token || !refreshed.data?.refresh_token) {
    await deps.sessionStore.revokeSession(check.sid).catch(() => {});
    return jsonReply(
      401,
      { error: { code: 'SESSION_REFRESH_FAILED', message: 'Could not refresh session.' } },
      { 'Set-Cookie': buildClearSessionCookie({ isProd: check.isProd }) }
    );
  }

  // Rotate opaque session cookie ID on explicit refresh
  await deps.sessionStore.revokeSession(check.sid).catch(() => {});
  const created = await createAndStoreSession({
    authData: {
      ...refreshed.data,
      user: refreshed.data.user || { id: check.user.id, email: check.user.email, user_metadata: { display_name: check.user.displayName } },
    },
    sessionStore: deps.sessionStore,
    nowFn,
    isProd: check.isProd,
  });

  const quota = deps.quotaStore
    ? await deps.quotaStore.getStatus(created.user.id, created.accessToken).catch(() => null)
    : null;

  return jsonReply(
    200,
    {
      authenticated: true,
      user: created.user,
      authMode: deps.authMode,
      quota,
    },
    { 'Set-Cookie': created.cookie }
  );
}

export async function handleAuthLogout(req, deps) {
  if (deps?.authEnabled === false) return devAuthDisabledReply(deps);
  const csrf = validateCsrfOrigin(req, { requireJsonContentType: false });
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const isProd = Boolean(deps?.isProd ?? isRequestSecure(req));
  const sid = readSessionIdFromHeaders(req.headers, { isProd });

  if (sid && deps?.configured) {
    const existing = await deps.sessionStore.getSession(sid).catch(() => null);
    await deps.sessionStore.revokeSession(sid).catch(() => {});
    if (existing?.payload?.accessToken) {
      await deps.supabaseClient.signOut({ accessToken: existing.payload.accessToken }).catch(() => {});
    }
  }
  const hadDemoCookie = Boolean(readDemoSessionIdFromHeaders(req.headers));
  const clearDemoCookie = hadDemoCookie ? revokeActiveDemoSession(req, deps) : buildClearDemoSessionCookie();

  return jsonReply(
    200,
    {
      authenticated: false,
      isAuthenticated: false,
      sessionType: 'unauthenticated',
      isDemoSession: false,
      loggedOut: true,
    },
    { 'Set-Cookie': !isProd && hadDemoCookie ? [buildClearSessionCookie({ isProd }), clearDemoCookie] : buildClearSessionCookie({ isProd }) }
  );
}

export async function handleAuthRecover(req, rawBody, deps) {
  if (deps?.authEnabled === false) return devAuthDisabledReply(deps);
  if (!deps?.configured) return unconfiguredReply();
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const email = String(parsed.data?.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return jsonReply(400, { error: { code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' } });
  }

  await deps.supabaseClient.recoverPassword({ email }).catch(() => {});
  // Non-enumerating response: always 200 regardless of account existence.
  return jsonReply(200, {
    ok: true,
    message: 'If an account matches this email, a password recovery link has been sent.',
  });
}
