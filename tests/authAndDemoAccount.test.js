import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  handleCreateSubmission,
  handleListSubmissions,
  resetArenaSubmissionsForTests,
} from '../server/arena/arenaBffCore.js';
import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthRegister,
  handleAuthSession,
} from '../server/auth/authBffCore.js';
import { parseAuthEnabledFlag } from '../server/auth/authModeConfig.js';
import {
  DEMO_SESSION_COOKIE_NAME,
  DEMO_USER,
  DemoSessionStore,
  createSignedDemoToken,
  handleAuthEnterDemo,
  isDemoAccountAllowed,
  resolveActiveDemoSession,
  verifySignedDemoToken,
} from '../server/auth/demoSession.js';
import { handleIssueCertificate } from '../server/certificates/certificateBffCore.js';
import { handleUpdateRankingPreferences } from '../server/ranking/rankingBffCore.js';
import { handleGetLearningState } from '../server/auth/learningSyncCore.js';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { resolveServerPrincipal } from '../server/auth/serverPrincipalResolver.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';
import { getGuestQuotaConfig } from '../server/guest/quotaConfig.js';
import { SlidingWindowRateLimiter } from '../server/guest/rateLimiter.js';
import {
  handleWorkspacesCollection,
  resetIdeStateForTests,
} from '../server/ide/ideBffCore.js';
import { DiskWorkspaceStore } from '../server/ide/workspaceStore.js';
import { RankingStore } from '../server/ranking/rankingStore.js';
import { resolveBrandLogoDestination, resolveNavbarState } from '../src/auth/brandDestination.js';
import { isDemoAccountClientAllowed } from '../src/auth/demoSessionConfig.js';
import {
  getTrackStats,
  setProgressStorageScope,
  TRACK_META,
} from '../src/utils/trackProgress.js';

function makeReq(method, { cookie = '', headers = {}, ip = '203.0.113.5' } = {}) {
  return {
    method,
    headers: {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      'content-type': 'application/json',
      'x-forwarded-for': ip,
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    socket: { remoteAddress: ip },
  };
}

function extractCookieValue(setCookieHeader, name) {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    if (item.startsWith(`${name}=`)) {
      return item.split(';')[0];
    }
  }
  return '';
}

function createMemoryLocalStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Restored Real Auth + Isolated Temporary Demo Account', () => {
  const tempDirs = [];

  afterEach(() => {
    resetIdeStateForTests();
    resetArenaSubmissionsForTests();
    setProgressStorageScope('');
    while (tempDirs.length) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  });

  function setupRuntime({
    isProd = false,
    demoEnabled = true,
    configured = true,
    demoSecret = 'prod-demo-hmac-secret-at-least-32-chars',
    enableDemoEnv = undefined,
    host = 'localhost:5173',
  } = {}) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-auth-demo-'));
    tempDirs.push(tmp);
    const mock = createMockSupabaseServer();
    const rankingStore = new RankingStore({ persist: false });
    const demoSessionStore = new DemoSessionStore({ persist: false });
    const resolvedDemoFlag = enableDemoEnv !== undefined ? enableDemoEnv : demoEnabled ? 'true' : 'false';
    const bff = {
      configured,
      authEnabled: true,
      authMode: configured ? 'local-dev-mock' : 'unconfigured-production',
      demoEnabled,
      demoSessionStore,
      isProd,
      host,
      env: {
        AUTH_ENABLED: 'true',
        NODE_ENV: isProd ? 'production' : 'development',
        ENABLE_DEMO_ACCOUNT: resolvedDemoFlag,
        ...(demoSecret ? { DEMO_SESSION_SECRET: demoSecret } : {}),
      },
      supabaseClient: configured
        ? new SupabaseAuthClient({
            supabaseUrl: mock.supabaseUrl,
            supabaseAnonKey: mock.supabaseAnonKey,
            fetchImpl: mock.fetchImpl,
          })
        : null,
      sessionStore: configured ? new MemorySessionStore() : null,
      rankingStore,
      rateLimiter: new SlidingWindowRateLimiter(),
      quotaConfig: getGuestQuotaConfig({}),
      nowFn: Date.now,
    };
    const workspaceStore = new DiskWorkspaceStore({ rootDir: tmp });
    return { bff, workspaceStore, rankingStore, demoSessionStore };
  }

  it('enables real authentication by default while preserving explicit AUTH_ENABLED=false dev override', () => {
    assert.equal(parseAuthEnabledFlag({}), true);
    assert.equal(parseAuthEnabledFlag({ AUTH_ENABLED: 'true' }), true);
    assert.equal(parseAuthEnabledFlag({ AUTH_ENABLED: '1' }), true);
    assert.equal(parseAuthEnabledFlag({ AUTH_ENABLED: 'false' }), false);
    assert.equal(parseAuthEnabledFlag({ AUTH_ENABLED: '0' }), false);
  });

  it('enforces explicit opt-in and signing secret for production demo access', () => {
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'development' }), true);
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'development', ENABLE_DEMO_ACCOUNT: 'false' }), false);
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'development', ENABLE_DEMO_ACCOUNT: '0' }), false);

    // Production defaults OFF
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'production' }), false);
    assert.equal(isDemoAccountAllowed({ VERCEL_ENV: 'production' }), false);
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'production', ENABLE_DEMO_ACCOUNT: 'false', DEMO_SESSION_SECRET: 'strong-secret-key-123456' }), false);
    // Production fails closed when signing secret is missing
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'production', ENABLE_DEMO_ACCOUNT: 'true' }), false);
    assert.equal(isDemoAccountAllowed({ VERCEL_ENV: 'production', ENABLE_DEMO_ACCOUNT: 'true' }), false);
    // Production allows demo ONLY when explicitly enabled AND backed by a >= 16 char secret
    assert.equal(isDemoAccountAllowed({ NODE_ENV: 'production', ENABLE_DEMO_ACCOUNT: 'true', DEMO_SESSION_SECRET: 'strong-secret-key-123456' }), true);
    assert.equal(isDemoAccountAllowed({ VERCEL_ENV: 'production', ENABLE_DEMO_ACCOUNT: 'true', SESSION_ENCRYPTION_KEY: 'session-secret-key-123456' }), true);

    // Client visibility honors explicit false and defers to server flag when present
    assert.equal(isDemoAccountClientAllowed({ flagEnabled: true, flagExplicitlyDisabled: false, demoEnabledFromServer: true }), true);
    assert.equal(isDemoAccountClientAllowed({ flagEnabled: false, flagExplicitlyDisabled: false, demoEnabledFromServer: true }), true);
    assert.equal(isDemoAccountClientAllowed({ flagEnabled: true, flagExplicitlyDisabled: true, demoEnabledFromServer: true }), false);
    assert.equal(isDemoAccountClientAllowed({ flagEnabled: true, flagExplicitlyDisabled: false, demoEnabledFromServer: false }), false);
    assert.equal(isDemoAccountClientAllowed({ flagEnabled: false, flagExplicitlyDisabled: false, demoEnabledFromServer: null }), false);
  });

  it('supports real Register -> HttpOnly session -> invalid login 401 -> valid login -> Logout clearing demo cookie', async () => {
    const { bff } = setupRuntime();

    // Start demo first, then confirm real register clears demo cookie
    const demoRes = await handleAuthEnterDemo(makeReq('POST'), bff);
    assert.equal(demoRes.status, 200);
    const demoCookie = extractCookieValue(demoRes.headers['Set-Cookie'], DEMO_SESSION_COOKIE_NAME);
    assert.ok(demoCookie.startsWith('simular_demo_sid='));

    const reg = await handleAuthRegister(
      makeReq('POST', { cookie: demoCookie }),
      JSON.stringify({ email: 'sara@simular.edu', password: 'Password123!', displayName: 'Sara' }),
      bff
    );
    assert.equal(reg.status, 201);
    assert.equal(reg.body.sessionType, 'authenticated');
    assert.equal(reg.body.isDemoSession, false);
    const realCookie = extractCookieValue(reg.headers['Set-Cookie'], 'simular_sid');
    assert.ok(realCookie.startsWith('simular_sid='));
    const clearedDemo = extractCookieValue(reg.headers['Set-Cookie'], DEMO_SESSION_COOKIE_NAME);
    assert.equal(clearedDemo, `${DEMO_SESSION_COOKIE_NAME}=`);

    // Invalid login fails cleanly with 401
    const badLogin = await handleAuthLogin(
      makeReq('POST'),
      JSON.stringify({ email: 'sara@simular.edu', password: 'WrongPassword!' }),
      bff
    );
    assert.equal(badLogin.status, 401);

    // Valid login succeeds and issues real session
    const goodLogin = await handleAuthLogin(
      makeReq('POST'),
      JSON.stringify({ email: 'sara@simular.edu', password: 'Password123!' }),
      bff
    );
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.body.authenticated, true);
    assert.equal(goodLogin.body.sessionType, 'authenticated');
    const loginCookie = extractCookieValue(goodLogin.headers['Set-Cookie'], 'simular_sid');

    const sess = await handleAuthSession(makeReq('GET', { cookie: loginCookie }), bff);
    assert.equal(sess.body.authenticated, true);
    assert.equal(sess.body.sessionType, 'authenticated');
    assert.equal(sess.body.user.email, 'sara@simular.edu');

    // Logout revokes real session
    const logout = await handleAuthLogout(makeReq('POST', { cookie: loginCookie }), bff);
    assert.equal(logout.status, 200);
    assert.equal(logout.body.sessionType, 'unauthenticated');

    const afterLogout = await handleAuthSession(makeReq('GET', { cookie: loginCookie }), bff);
    assert.equal(afterLogout.body.authenticated, false);
    assert.equal(afterLogout.body.sessionType, 'unauthenticated');
  });

  it('isolates temporary Demo Account from real accounts, JWTs, account-only sync, and official rankings', async () => {
    const { bff, workspaceStore, rankingStore } = setupRuntime();

    // Enter Demo Account
    const enter = await handleAuthEnterDemo(makeReq('POST'), bff);
    assert.equal(enter.status, 200);
    assert.equal(enter.body.authenticated, false);
    assert.equal(enter.body.sessionType, 'demo');
    assert.equal(enter.body.isDemoSession, true);
    assert.equal(enter.body.user.id, DEMO_USER.id);
    assert.equal('access_token' in enter.body, false);
    assert.equal('accessToken' in enter.body.session, false);

    const demoCookie = extractCookieValue(enter.headers['Set-Cookie'], DEMO_SESSION_COOKIE_NAME);

    // /api/auth/session preserves demo state across refreshes
    const sess = await handleAuthSession(makeReq('GET', { cookie: demoCookie }), bff);
    assert.equal(sess.body.authenticated, false);
    assert.equal(sess.body.sessionType, 'demo');
    assert.equal(sess.body.isDemoSession, true);

    // Account-only /api/learning/state MUST reject demo cookie with 401
    const syncBlocked = await handleGetLearningState(makeReq('GET', { cookie: demoCookie }), bff);
    assert.equal(syncBlocked.status, 401);

    // Principal resolver allows supported dev tools under demo principal (NOT authenticated)
    const demoPrincipal = await resolveServerPrincipal(makeReq('GET', { cookie: demoCookie }), bff);
    assert.equal(demoPrincipal.ok, true);
    assert.equal(demoPrincipal.sessionType, 'demo');
    assert.equal(demoPrincipal.isAuthenticated, false);
    assert.equal(demoPrincipal.isDemoSession, true);
    assert.equal(demoPrincipal.principalId, DEMO_USER.id);

    // Register a real user and verify strict isolation of workspaces & Arena submissions
    const reg = await handleAuthRegister(
      makeReq('POST'),
      JSON.stringify({ email: 'real@simular.edu', password: 'Password123!', displayName: 'Real User' }),
      bff
    );
    const realCookie = extractCookieValue(reg.headers['Set-Cookie'], 'simular_sid');

    const demoWs = await handleWorkspacesCollection(
      makeReq('POST', { cookie: demoCookie }),
      JSON.stringify({ name: 'Demo WS', files: [{ path: 'main.py', content: 'print(1)' }] }),
      { bff, workspaceStore }
    );
    assert.equal(demoWs.status, 201);
    assert.equal(demoWs.body.workspace.userId, DEMO_USER.id);

    const realWsList = await handleWorkspacesCollection(
      makeReq('GET', { cookie: realCookie }),
      '',
      { bff, workspaceStore }
    );
    assert.equal(realWsList.body.workspaces.length, 0);

    const demoSub = await handleCreateSubmission(
      makeReq('POST', { cookie: demoCookie }),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(s): return True' }),
      { bff, rankingStore, skipJudge: true }
    );
    assert.equal(demoSub.status, 202);
    assert.equal(demoSub.body.submission.ownerId, DEMO_USER.id);

    const realSubs = await handleListSubmissions(makeReq('GET', { cookie: realCookie }), {}, { bff, rankingStore });
    assert.equal(realSubs.body.submissions.length, 0);

    // Demo submissions never enter official Tier 3 scores
    const proj = rankingStore.getUserRankingProjection(DEMO_USER.id, { isProd: false });
    assert.equal(proj.official.arenaScore, 0);

    // Client-side progress storage scopes stay isolated
    const origWindow = globalThis.window;
    const fakeStorage = createMemoryLocalStorage();
    globalThis.window = { localStorage: fakeStorage };
    try {
      setProgressStorageScope('demo');
      fakeStorage.setItem(`${TRACK_META.stack.key}:demo`, JSON.stringify({ completed: ['1', '2', '3'] }));
      assert.equal(getTrackStats('stack').completed, 3);

      setProgressStorageScope('acct:real-user-1');
      assert.equal(getTrackStats('stack').completed, 0);
    } finally {
      setProgressStorageScope('');
      globalThis.window = origWindow;
    }

    // Exit Demo clears & revokes session
    const exit = await handleAuthLogout(makeReq('POST', { cookie: demoCookie }), bff);
    assert.equal(exit.status, 200);
    const afterExit = await handleAuthSession(makeReq('GET', { cookie: demoCookie }), bff);
    assert.equal(afterExit.body.sessionType, 'unauthenticated');
    assert.equal(afterExit.body.isDemoSession, false);
  });

  it('supports stateless signed Demo Account in production when explicitly enabled, independent of Supabase', async () => {
    // 1. Disabled in production fails closed
    const prodOff = setupRuntime({ isProd: true, demoEnabled: false, configured: false, demoSecret: '' });
    const blockedOff = await handleAuthEnterDemo(
      makeReq('POST', { headers: { host: 'simular.vercel.app', origin: 'https://simular.vercel.app' } }),
      prodOff.bff
    );
    assert.equal(blockedOff.status, 403);
    assert.equal(blockedOff.body.error.code, 'DEMO_ACCOUNT_DISABLED');

    // Unsigned local-store cookie rejected in production even when demo is enabled
    const prodOn = setupRuntime({ isProd: true, demoEnabled: true, configured: false });
    const prodHeaders = { host: 'simular.vercel.app', origin: 'https://simular.vercel.app', 'x-forwarded-proto': 'https' };
    const { sid: legacySid } = prodOn.demoSessionStore.createSession();
    assert.equal(
      resolveActiveDemoSession(makeReq('GET', { cookie: `${DEMO_SESSION_COOKIE_NAME}=${legacySid}`, headers: prodHeaders }), prodOn.bff),
      null
    );

    // 2. Missing secret fails closed even if demoEnabled=true accidentally
    const prodNoSecret = setupRuntime({ isProd: true, demoEnabled: true, configured: false, demoSecret: '' });
    const noSecretRes = await handleAuthEnterDemo(makeReq('POST', { headers: prodHeaders }), prodNoSecret.bff);
    assert.equal(noSecretRes.status, 403);
    assert.equal(noSecretRes.body.error.code, 'DEMO_ACCOUNT_DISABLED');

    // 3. Enabled + signed works with Supabase completely unconfigured
    const enter = await handleAuthEnterDemo(makeReq('POST', { headers: prodHeaders }), prodOn.bff);
    assert.equal(enter.status, 200);
    assert.equal(enter.body.authenticated, false);
    assert.equal(enter.body.isDemoSession, true);
    assert.equal(enter.body.sessionType, 'demo');
    assert.equal(enter.body.authConfigured, false);
    assert.equal(enter.body.demoEnabled, true);

    const demoCookieHeader = enter.headers['Set-Cookie'].find((c) => c.startsWith(`${DEMO_SESSION_COOKIE_NAME}=`));
    assert.match(demoCookieHeader, /HttpOnly/i);
    assert.match(demoCookieHeader, /SameSite=Lax/i);
    assert.match(demoCookieHeader, /Secure/i);
    const demoCookie = extractCookieValue(enter.headers['Set-Cookie'], DEMO_SESSION_COOKIE_NAME);
    const rawToken = decodeURIComponent(demoCookie.split('=')[1]);
    assert.ok(rawToken.startsWith('d1.'), 'Signed stateless token must use d1.* prefix');

    // 4. Verify statelessness across a brand-new empty DemoSessionStore (Vercel cross-function cold start)
    const freshStore = new DemoSessionStore({ persist: false });
    const crossInstanceBff = { ...prodOn.bff, demoSessionStore: freshStore };
    const sess = await handleAuthSession(makeReq('GET', { cookie: demoCookie, headers: prodHeaders }), crossInstanceBff);
    assert.equal(sess.status, 200);
    assert.equal(sess.body.authenticated, false);
    assert.equal(sess.body.sessionType, 'demo');
    assert.equal(sess.body.isDemoSession, true);
    assert.equal(sess.body.authConfigured, false);
    assert.equal(sess.body.demoEnabled, true);

    // 5. Reject tampered signatures and expired tokens
    const tampered = `${demoCookie}x`;
    assert.equal(resolveActiveDemoSession(makeReq('GET', { cookie: tampered, headers: prodHeaders }), crossInstanceBff), null);
    const expiredToken = createSignedDemoToken({ env: prodOn.bff.env, nowFn: () => Date.now() - 10_000, ttlSec: 1 });
    assert.equal(verifySignedDemoToken(expiredToken.token, { env: prodOn.bff.env, nowFn: Date.now }), null);

    // 6. Demo session strictly blocked from real learning sync, certificate issuance, and public ranking opt-in
    const learnRes = await handleGetLearningState(makeReq('GET', { cookie: demoCookie, headers: prodHeaders }), crossInstanceBff);
    assert.ok(learnRes.status === 401 || learnRes.status === 503);

    const certRes = await handleIssueCertificate(
      makeReq('POST', { cookie: demoCookie, headers: prodHeaders }),
      JSON.stringify({ criteriaId: 'stack-mastery', recipientDisplayName: 'Demo User' }),
      { bff: crossInstanceBff, rankingStore: prodOn.rankingStore }
    );
    assert.equal(certRes.status, 403);
    assert.equal(certRes.body.error.code, 'DEMO_CERTIFICATE_FORBIDDEN');

    const rankRes = await handleUpdateRankingPreferences(
      makeReq('POST', { cookie: demoCookie, headers: prodHeaders }),
      JSON.stringify({ publicRankingOptIn: true }),
      { bff: crossInstanceBff, rankingStore: prodOn.rankingStore }
    );
    assert.equal(rankRes.status, 403);
    assert.equal(rankRes.body.error.code, 'DEMO_LEADERBOARD_FORBIDDEN');

    // Demo submission never gets tier3_verified even in production
    const demoSub = await handleCreateSubmission(
      makeReq('POST', { cookie: demoCookie, headers: prodHeaders }),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(s): return True' }),
      { bff: crossInstanceBff, rankingStore: prodOn.rankingStore, skipJudge: true }
    );
    assert.equal(demoSub.status, 202);
    assert.notEqual(demoSub.body.submission.evidenceTier, 'tier3_verified');

    // 7. Logout clears Secure demo cookie
    const logout = await handleAuthLogout(makeReq('POST', { cookie: demoCookie, headers: prodHeaders }), crossInstanceBff);
    assert.equal(logout.status, 200);
    const clearedDemo = logout.headers['Set-Cookie'].find((c) => c.startsWith(`${DEMO_SESSION_COOKIE_NAME}=`));
    assert.match(clearedDemo, /Max-Age=0/i);
    assert.match(clearedDemo, /Secure/i);

    // 8. Rate limiting blocks excessive demo minting per IP
    const rlRuntime = setupRuntime({ isProd: true, demoEnabled: true, configured: false });
    let lastStatus = 200;
    let lastCode = '';
    for (let i = 0; i < 22; i += 1) {
      const r = await handleAuthEnterDemo(makeReq('POST', { headers: prodHeaders, ip: '198.51.100.7' }), rlRuntime.bff);
      lastStatus = r.status;
      lastCode = r.body?.error?.code || '';
    }
    assert.equal(lastStatus, 429);
    assert.equal(lastCode, 'DEMO_RATE_LIMIT');
  });

  it('resolves brand logo destinations cleanly across unauthenticated, authenticated, and demo states', () => {
    assert.equal(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        sessionType: 'unauthenticated',
        isAuthenticated: false,
        isDemoSession: false,
        session: null,
      }).view,
      'landing'
    );
    assert.equal(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        sessionType: 'authenticated',
        isAuthenticated: true,
        isDemoSession: false,
        isDevelopmentIdentity: false,
        session: { provider: 'supabase', isDevelopmentSession: false, isDemoSession: false },
      }).view,
      'home'
    );
    assert.equal(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        sessionType: 'demo',
        isAuthenticated: false,
        isDemoSession: true,
        demoEnabled: true,
        isDevelopmentIdentity: true,
        session: { provider: 'demo', isDevelopmentSession: true, isDemoSession: true },
      }).view,
      'home'
    );
    // Disabled demo cannot route to home via stale demo flag
    assert.equal(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        sessionType: 'demo',
        isAuthenticated: false,
        isDemoSession: true,
        demoEnabled: false,
        isDevelopmentIdentity: true,
        session: { provider: 'demo', isDevelopmentSession: true, isDemoSession: true },
      }).view,
      'landing'
    );
  });

  it('renders required AuthView and AppHeader UX elements cleanly without duplicating auth logic', () => {
    const authSrc = fs.readFileSync('src/views/AuthView.jsx', 'utf8');
    const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');

    assert.equal(authSrc.includes('confirmPassword'), true);
    assert.equal(authSrc.includes('showPassword'), true);
    assert.equal(authSrc.includes('showConfirmPassword'), true);
    assert.equal(authSrc.includes('handleEnterDemo'), true);
    assert.equal(authSrc.includes('DEMO_UI_COPY'), true);
    assert.equal(authSrc.includes('in-memory RLS-enforced Supabase simulator'), false);

    const profileSrc = fs.readFileSync('src/views/ProfileView.jsx', 'utf8');
    assert.equal(headerSrc.includes('nav-demo-pill'), true);
    assert.equal(headerSrc.includes('nav-signout-btn'), false);
    assert.equal(headerSrc.includes('nav-demo-exit-btn'), false);
    assert.equal(headerSrc.includes('LogOut'), false);
    assert.equal(headerSrc.includes('nav-signup-btn'), true);
    assert.equal(headerSrc.includes('useAuth'), false);
    assert.equal(headerSrc.includes('authEnabled'), false);

    assert.equal(profileSrc.includes('profile-signout-btn'), true);
    assert.equal(profileSrc.includes('profile-demo-exit-btn'), true);
    assert.equal(profileSrc.includes('onLogout'), true);
    assert.equal(profileSrc.includes('isRealSession'), true);
    assert.equal(profileSrc.includes('isDemoSession'), true);
  });

  it('adapts AuthView split and track-ready layouts with SIMULAR identity and zero fake OAuth', () => {
    const authSrc = fs.readFileSync('src/views/AuthView.jsx', 'utf8');
    const cssSrc = fs.readFileSync('src/styles/landing-navbar.css', 'utf8');

    for (const marker of [
      'auth-shell--split',
      'auth-shell--ready',
      'auth-underline-tabs',
      'auth-value-list',
      'auth-ready-progress-track',
      'auth-outline-action-btn',
    ]) {
      assert.equal(authSrc.includes(marker), true, `AuthView missing ${marker}`);
      assert.equal(cssSrc.includes(marker), true, `landing-navbar.css missing ${marker}`);
    }

    assert.equal(/\b(Google|Facebook|Apple)\b/.test(authSrc), false, 'AuthView must not render fake OAuth buttons');
    assert.equal(/coddy/i.test(authSrc), false, 'AuthView must not reference third-party branding');
    assert.equal(authSrc.includes('#0077ff'), false, 'AuthView must not hardcode reference blue');
    assert.equal(cssSrc.includes('#0077ff'), false, 'landing-navbar.css must not hardcode reference blue');
  });

  it('resolves authentication-aware Navbar visibility cleanly across all session states', () => {
    // Hydrating: hide internal nav AND auth buttons to prevent flashes
    assert.deepEqual(
      resolveNavbarState({ authEnabled: true, ready: false, sessionType: 'unauthenticated' }),
      {
        sessionType: 'unauthenticated',
        isAuthHydrating: true,
        showInternalNav: false,
        showUserControls: false,
        showAccountControls: true,
        showAuthActions: false,
        showDemoIndicator: false,
      }
    );

    // Unauthenticated (even with stray user object & no session)
    assert.deepEqual(
      resolveNavbarState({
        authEnabled: true,
        ready: true,
        sessionType: 'unauthenticated',
        isAuthenticated: false,
        user: { id: 'stray-user', displayName: 'Fake' },
        session: null,
      }),
      {
        sessionType: 'unauthenticated',
        isAuthHydrating: false,
        showInternalNav: false,
        showUserControls: false,
        showAccountControls: true,
        showAuthActions: true,
        showDemoIndicator: false,
      }
    );

    // Real authenticated session
    assert.deepEqual(
      resolveNavbarState({
        authEnabled: true,
        ready: true,
        sessionType: 'authenticated',
        isAuthenticated: true,
        isDemoSession: false,
        isDevelopmentIdentity: false,
        session: { provider: 'supabase', isDemoSession: false, isDevelopmentSession: false },
      }),
      {
        sessionType: 'authenticated',
        isAuthHydrating: false,
        showInternalNav: true,
        showUserControls: true,
        showAccountControls: true,
        showAuthActions: false,
        showDemoIndicator: false,
      }
    );

    // Explicit Demo session
    assert.deepEqual(
      resolveNavbarState({
        authEnabled: true,
        ready: true,
        sessionType: 'demo',
        isAuthenticated: false,
        isDemoSession: true,
        demoEnabled: true,
        isDevelopmentIdentity: true,
        session: { provider: 'demo', isDemoSession: true, isDevelopmentSession: true },
      }),
      {
        sessionType: 'demo',
        isAuthHydrating: false,
        showInternalNav: true,
        showUserControls: true,
        showAccountControls: true,
        showAuthActions: false,
        showDemoIndicator: true,
      }
    );

    // Disabled demo cannot expose internal nav
    assert.equal(
      resolveNavbarState({
        authEnabled: true,
        ready: true,
        sessionType: 'demo',
        isAuthenticated: false,
        isDemoSession: true,
        demoEnabled: false,
        session: { provider: 'demo', isDemoSession: true },
      }).showInternalNav,
      false
    );

    // Explicit AUTH_ENABLED=false dev override
    assert.deepEqual(
      resolveNavbarState({
        authEnabled: false,
        ready: true,
        isAuthenticated: true,
        session: { provider: 'development' },
      }),
      {
        sessionType: 'authenticated',
        isAuthHydrating: false,
        showInternalNav: true,
        showUserControls: true,
        showAccountControls: false,
        showAuthActions: false,
        showDemoIndicator: false,
      }
    );

    const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
    assert.equal(headerSrc.includes('{canShowInternalNav && ('), true);
    assert.equal(headerSrc.includes('top-nav--public'), true);
    assert.equal(headerSrc.includes('canShowAuthActions && ('), true);
  });
});
