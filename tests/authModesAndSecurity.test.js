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
import { handleAuthLogin, handleAuthSession } from '../server/auth/authBffCore.js';
import {
  assertSafeProductionAuthConfig,
  DEVELOPMENT_USER,
  resolveServerAuthConfig,
} from '../server/auth/authModeConfig.js';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { resolveServerPrincipal } from '../server/auth/serverPrincipalResolver.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';
import { getGuestQuotaConfig } from '../server/guest/quotaConfig.js';
import { SlidingWindowRateLimiter } from '../server/guest/rateLimiter.js';
import {
  handleCreateIdeJob,
  handleWorkspacesCollection,
  resetIdeStateForTests,
} from '../server/ide/ideBffCore.js';
import { DiskWorkspaceStore } from '../server/ide/workspaceStore.js';
import { createDevelopmentAuthProvider } from '../src/auth/developmentAuthProvider.js';
import { createSupabaseAuthProvider } from '../src/auth/supabaseAuthProvider.js';

function makeReq(method, { cookie = '', headers = {}, ip = '198.51.100.10' } = {}) {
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

describe('Auth Modes: Development Default (AUTH_ENABLED=false) vs Real Auth (AUTH_ENABLED=true)', () => {
  const tempDirs = [];

  afterEach(() => {
    resetIdeStateForTests();
    resetArenaSubmissionsForTests();
    while (tempDirs.length) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  });

  function setupDevBff() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-dev-auth-'));
    tempDirs.push(tmp);
    const quotaConfig = getGuestQuotaConfig({});
    const bff = {
      configured: false,
      authEnabled: false,
      authMode: 'development',
      isProd: false,
      env: { AUTH_ENABLED: 'false', NODE_ENV: 'development' },
      rateLimiter: new SlidingWindowRateLimiter(),
      quotaConfig,
      nowFn: Date.now,
    };
    const workspaceStore = new DiskWorkspaceStore({ rootDir: tmp });
    return { bff, workspaceStore, gatewaySecret: 'dev-auth-test-gateway-secret-1234' };
  }

  function setupRealAuthBff() {
    const mock = createMockSupabaseServer();
    const quotaConfig = getGuestQuotaConfig({});
    return {
      configured: true,
      authEnabled: true,
      authMode: 'local-dev-mock',
      isProd: false,
      env: { AUTH_ENABLED: 'true', NODE_ENV: 'development' },
      supabaseClient: new SupabaseAuthClient({
        supabaseUrl: mock.supabaseUrl,
        supabaseAnonKey: mock.supabaseAnonKey,
        fetchImpl: mock.fetchImpl,
      }),
      sessionStore: new MemorySessionStore(),
      rateLimiter: new SlidingWindowRateLimiter(),
      quotaConfig,
      nowFn: Date.now,
    };
  }

  it('Mode A: DevelopmentAuthProvider initializes stable Development User with NO fake JWT and disables real account actions', async () => {
    const provider = createDevelopmentAuthProvider({
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            authenticated: true,
            authEnabled: false,
            authMode: 'development',
            user: DEVELOPMENT_USER,
            quotas: { simo: { limit: 15, remaining: 14, used: 1 } },
          }),
          { status: 200 }
        ),
    });

    const state1 = await provider.initialize();
    const state2 = await provider.initialize();
    assert.equal(state1.isAuthenticated, true);
    assert.equal(state1.isDevelopmentIdentity, true);
    assert.equal(state1.user.id, 'simular-development-user');
    assert.equal(state1.user.id, state2.user.id, 'Development identity must stay stable across calls');
    assert.equal(state1.session.isDevelopmentSession, true);
    assert.equal('accessToken' in state1.session, false, 'Must NEVER fabricate a Supabase JWT');
    assert.equal(state1.quotas.simo.remaining, 14);

    assert.equal((await provider.signIn({ email: 'a@b.com', password: 'x' })).ok, false);
    assert.equal((await provider.signUp({ email: 'a@b.com', password: 'x', displayName: 'A' })).ok, false);
    assert.equal((await provider.signOut()).ok, false);
    assert.equal((await provider.resetPassword({ email: 'a@b.com' })).ok, false);
  });

  it('Mode A: Backend resolves workspaces, IDE jobs, and Arena submissions to simular-development-user and rejects impersonation', async () => {
    const deps = setupDevBff();

    // /api/auth/session returns dev identity without creating Supabase users or JWTs
    const sess = await handleAuthSession(makeReq('GET'), deps.bff);
    assert.equal(sess.status, 200);
    assert.equal(sess.body.user.id, 'simular-development-user');
    assert.equal(sess.body.authEnabled, false);
    assert.equal(sess.body.session.isDevelopmentSession, true);
    assert.equal('access_token' in sess.body, false);

    // Real auth endpoints explicitly disabled in dev mode
    const loginAttempt = await handleAuthLogin(
      makeReq('POST'),
      JSON.stringify({ email: 'dev@simular.local', password: 'Password123!' }),
      deps.bff
    );
    assert.equal(loginAttempt.status, 403);
    assert.equal(loginAttempt.body.error.code, 'AUTH_DISABLED_IN_DEV_MODE');

    // Workspace owned by Development User
    const wsRes = await handleWorkspacesCollection(
      makeReq('POST'),
      JSON.stringify({ name: 'Dev Lab', files: [{ path: 'main.py', content: 'print(1)' }] }),
      deps
    );
    assert.equal(wsRes.status, 201);
    assert.equal(wsRes.body.workspace.userId, 'simular-development-user');

    // Client-supplied foreign userId in body MUST be rejected
    const spoofBody = await handleWorkspacesCollection(
      makeReq('POST'),
      JSON.stringify({ name: 'Spoofed', userId: 'victim-user-999' }),
      deps
    );
    assert.equal(spoofBody.status, 403);
    assert.equal(spoofBody.body.error.code, 'CLIENT_USER_ID_FORBIDDEN');

    // Client-supplied foreign user header MUST be rejected
    const spoofHeader = await handleWorkspacesCollection(
      makeReq('GET', { headers: { 'x-simular-user-id': 'victim-user-999' } }),
      '',
      deps
    );
    assert.equal(spoofHeader.status, 403);

    // IDE job bound to simular-development-user
    let seenJobUserId = null;
    const fakeFetch = async (_url, init) => {
      seenJobUserId = JSON.parse(init.body).userId;
      return new Response(JSON.stringify({ runtimeMode: 'runc-dev-non-production', gvisorVerified: false }), { status: 201 });
    };
    const jobRes = await handleCreateIdeJob(
      makeReq('POST'),
      JSON.stringify({ workspaceId: wsRes.body.workspace.id }),
      { ...deps, executionServiceUrl: 'http://exec.local:4100', fetchImpl: fakeFetch }
    );
    assert.equal(jobRes.status, 201);
    assert.equal(seenJobUserId, 'simular-development-user');

    // Arena submission bound to simular-development-user
    const subRes = await handleCreateSubmission(
      makeReq('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return False' }),
      { bff: deps.bff, skipJudge: true }
    );
    assert.equal(subRes.status, 202);
    assert.equal(subRes.body.submission.ownerId, 'simular-development-user');

    const histRes = await handleListSubmissions(makeReq('GET'), {}, { bff: deps.bff });
    assert.equal(histRes.body.submissions.length, 1);
    assert.equal(histRes.body.submissions[0].ownerId, 'simular-development-user');
  });

  it('Mode B: Real Auth (AUTH_ENABLED=true) rejects unauthenticated requests and never falls back to Development User', async () => {
    const bff = setupRealAuthBff();
    const principal = await resolveServerPrincipal(makeReq('GET'), bff);
    assert.equal(principal.ok, false);
    assert.equal(principal.status, 401);

    const provider = createSupabaseAuthProvider({
      fetchImpl: async () =>
        new Response(JSON.stringify({ authenticated: false, authConfigured: true, user: null }), { status: 200 }),
    });
    const state = await provider.initialize();
    assert.equal(state.isAuthenticated, false);
    assert.equal(state.user, null);
  });

  it('Production Safety: fails closed when AUTH_ENABLED=false, rejects missing creds, and blocks bypass headers', async () => {
    // 1. Config fails closed in production with AUTH_ENABLED=false
    const blockedNode = resolveServerAuthConfig({ NODE_ENV: 'production', AUTH_ENABLED: 'false' });
    assert.equal(blockedNode.ok, false);
    assert.equal(blockedNode.errorCode, 'DEV_AUTH_FORBIDDEN_IN_PRODUCTION');
    assert.throws(() => assertSafeProductionAuthConfig({ VERCEL_ENV: 'production', AUTH_ENABLED: 'false' }));

    // 2. Production with AUTH_ENABLED=true but missing Supabase/encryption keys fails closed
    const missingCreds = resolveServerAuthConfig({ NODE_ENV: 'production', AUTH_ENABLED: 'true' });
    assert.equal(missingCreds.ok, false);
    assert.equal(missingCreds.errorCode, 'AUTH_NOT_CONFIGURED');

    // 3. Production API refuses development mode & bypass headers
    const prodDevBff = { authEnabled: false, isProd: true, env: { NODE_ENV: 'production', AUTH_ENABLED: 'false' } };
    const prodBlocked = await resolveServerPrincipal(makeReq('GET'), prodDevBff);
    assert.equal(prodBlocked.ok, false);
    assert.equal(prodBlocked.status, 503);

    const prodAuthBff = { configured: true, authEnabled: true, isProd: true, env: { NODE_ENV: 'production', AUTH_ENABLED: 'true' } };
    const bypassAttempt = await resolveServerPrincipal(
      makeReq('GET', { headers: { 'x-simular-dev-auth': '1', 'x-simular-user-id': 'simular-development-user' } }),
      prodAuthBff
    );
    assert.equal(bypassAttempt.ok, false);
    assert.equal(bypassAttempt.status, 403);
  });
});
