import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthRecover,
  handleAuthRefresh,
  handleAuthRegister,
  handleAuthSession,
} from '../server/auth/authBffCore.js';
import {
  handleGetLearningState,
  handlePrototypeImport,
  handleSyncLearningState,
} from '../server/auth/learningSyncCore.js';
import { createMockSupabaseServer, isLocalDevMockAllowed } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { MemorySimoQuotaStore } from '../server/auth/simoQuota.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';
import { handleGeminiGenerate } from '../server/geminiProxyCore.js';

function createTestDeps({ quotaLimit = 2 } = {}) {
  const mock = createMockSupabaseServer();
  const supabaseClient = new SupabaseAuthClient({
    supabaseUrl: mock.supabaseUrl,
    supabaseAnonKey: mock.supabaseAnonKey,
    fetchImpl: mock.fetchImpl,
  });
  const sessionStore = new MemorySessionStore();
  const quotaStore = new MemorySimoQuotaStore({ limit: quotaLimit });
  return {
    configured: true,
    authMode: 'local-dev-mock',
    isProd: false,
    supabaseClient,
    sessionStore,
    quotaStore,
    mock,
    nowFn: Date.now,
  };
}

function makeReq(method, { cookie = '', origin = 'http://localhost:5173', host = 'localhost:5173', contentType = 'application/json' } = {}) {
  const headers = { host };
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  if (contentType) headers['content-type'] = contentType;
  return { method, headers };
}

function extractCookiePair(setCookie) {
  return String(setCookie || '').split(';')[0];
}

describe('Phase 1: Account-First BFF Session & RLS POC', () => {
  it('completes Register -> HttpOnly opaque cookie -> Refresh -> Auth Read -> Cross-User Deny -> Logout -> Revoked', async () => {
    const deps = createTestDeps();

    // 1. Register User A
    const regA = await handleAuthRegister(
      makeReq('POST'),
      JSON.stringify({ email: 'alice@simular.edu', password: 'Password123!', displayName: 'Alice' }),
      deps
    );
    assert.equal(regA.status, 201);
    assert.equal(regA.body.authenticated, true);
    assert.equal('access_token' in regA.body, false, 'Tokens must NEVER be returned to browser');
    assert.equal('refresh_token' in regA.body, false, 'Tokens must NEVER be returned to browser');

    const setCookieA = regA.headers['Set-Cookie'];
    assert.match(setCookieA, /HttpOnly/i);
    assert.match(setCookieA, /SameSite=Lax/i);
    const cookieA = extractCookiePair(setCookieA);
    assert.equal(cookieA.includes('mock_at_'), false, 'Cookie must be opaque, not a JWT');

    // 2. Login User A (rotates cookie)
    const loginA = await handleAuthLogin(
      makeReq('POST', { cookie: cookieA }),
      JSON.stringify({ email: 'alice@simular.edu', password: 'Password123!' }),
      deps
    );
    assert.equal(loginA.status, 200);
    const activeCookieA = extractCookiePair(loginA.headers['Set-Cookie']);
    assert.notEqual(activeCookieA, cookieA, 'Login must rotate session ID');

    // Old pre-login cookie is revoked
    const oldSessionCheck = await handleAuthSession(makeReq('GET', { cookie: cookieA }), deps);
    assert.equal(oldSessionCheck.body.authenticated, false);

    // 3. Explicit Session Refresh rotates cookie and preserves auth
    const refreshed = await handleAuthRefresh(makeReq('POST', { cookie: activeCookieA }), deps);
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.body.authenticated, true);
    const refreshedCookieA = extractCookiePair(refreshed.headers['Set-Cookie']);
    assert.notEqual(refreshedCookieA, activeCookieA);

    // 4. Write & Read Alice's learning state
    const syncA = await handleSyncLearningState(
      makeReq('POST', { cookie: refreshedCookieA }),
      JSON.stringify({
        prefs: { lang: 'ar', theme: 'dark' },
        stats: { activeLessonId: 'stack', predictionsCorrect: 5, predictionsTotal: 6, hintCount: 1 },
        lessonProgress: [{ trackId: 'stack', lessonId: 'stack-01', completed: true, tried: true }],
      }),
      deps
    );
    assert.equal(syncA.status, 200);

    const stateA = await handleGetLearningState(makeReq('GET', { cookie: refreshedCookieA }), deps);
    assert.equal(stateA.status, 200);
    assert.equal(stateA.body.stats.predictions_correct, 5);
    assert.equal(stateA.body.lessonProgress.length, 1);

    // 5. Register User B and prove RLS isolates Alice's data from Bob
    const regB = await handleAuthRegister(
      makeReq('POST'),
      JSON.stringify({ email: 'bob@simular.edu', password: 'Password123!', displayName: 'Bob' }),
      deps
    );
    assert.equal(regB.status, 201);
    const cookieB = extractCookiePair(regB.headers['Set-Cookie']);

    const stateB = await handleGetLearningState(makeReq('GET', { cookie: cookieB }), deps);
    assert.equal(stateB.status, 200);
    assert.equal(stateB.body.lessonProgress.length, 0, 'Bob must NEVER see Alice lessons');
    assert.equal(stateB.body.stats, null, 'Bob must NEVER see Alice stats');

    // Direct RLS attack simulation against mock PostgREST using Bob's token targeting Alice's user_id
    const bobSession = await deps.sessionStore.getSession(decodeURIComponent(cookieB.split('=')[1]));
    const forgedInsert = await deps.supabaseClient.upsertTable(
      'user_learning_stats',
      { user_id: regA.body.user.id, predictions_correct: 999 },
      { accessToken: bobSession.payload.accessToken, onConflict: 'user_id' }
    );
    assert.equal(forgedInsert.status, 403, 'RLS must block cross-user write');

    // 6. Logout revokes session
    const logoutA = await handleAuthLogout(makeReq('POST', { cookie: refreshedCookieA }), deps);
    assert.equal(logoutA.status, 200);
    assert.match(logoutA.headers['Set-Cookie'], /Max-Age=0/);

    // Replaying revoked cookie must be denied
    const replayAfterLogout = await handleGetLearningState(makeReq('GET', { cookie: refreshedCookieA }), deps);
    assert.equal(replayAfterLogout.status, 401);
  });

  it('rejects cross-origin CSRF mutations and non-JSON POST payloads', async () => {
    const deps = createTestDeps();
    const csrfRes = await handleAuthLogin(
      makeReq('POST', { origin: 'https://evil.example.com', host: 'simular.edu' }),
      JSON.stringify({ email: 'a@b.com', password: 'Password123!' }),
      deps
    );
    assert.equal(csrfRes.status, 403);

    const badCt = await handleAuthLogin(
      makeReq('POST', { contentType: 'text/plain' }),
      '{}',
      deps
    );
    assert.equal(badCt.status, 415);
  });

  it('returns non-enumerating password recovery response', async () => {
    const deps = createTestDeps();
    const res = await handleAuthRecover(
      makeReq('POST'),
      JSON.stringify({ email: 'nobody@simular.edu' }),
      deps
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });

  it('blocks local mock auth unconditionally in production environments', () => {
    assert.equal(isLocalDevMockAllowed({ NODE_ENV: 'production' }), false);
    assert.equal(isLocalDevMockAllowed({ VERCEL_ENV: 'production' }), false);
  });

  it('forces prototype imports to unverified_historical, strips secrets, blocks Tier 3 escalation, and is idempotent', async () => {
    const deps = createTestDeps();
    const reg = await handleAuthRegister(
      makeReq('POST'),
      JSON.stringify({ email: 'imp@simular.edu', password: 'Password123!', displayName: 'Importer' }),
      deps
    );
    const cookie = extractCookiePair(reg.headers['Set-Cookie']);

    // Direct Tier 3 escalation attempt on sync MUST fail with 403
    const spoof = await handleSyncLearningState(
      makeReq('POST', { cookie }),
      JSON.stringify({
        lessonProgress: [{ trackId: 'stack', lessonId: 'stack-01', completed: true, trustTier: 'tier3_verified' }],
      }),
      deps
    );
    assert.equal(spoof.status, 403);

    // Prototype import with attempted tier3 & leaked API key
    const importPayload = JSON.stringify({
      sourceKeys: ['simular:stack-progress:v1', 'simular_gemini_api_key'],
      tracks: { stack: { completed: ['stack-01'], tried: ['stack-01'] } },
      stats: { activeLessonId: 'stack', predictionsCorrect: 10, predictionsTotal: 10, trustTier: 'tier3_verified' },
      simular_gemini_api_key: 'AIzaSyTestSecretKey12345678901234',
    });

    const first = await handlePrototypeImport(makeReq('POST', { cookie }), importPayload, deps);
    assert.equal(first.status, 201);
    assert.equal(first.body.trustTier, 'unverified_historical');
    assert.equal(first.body.tier3Eligible, false);

    // Verify stored row is strictly unverified_historical and contains zero API keys
    const state = await handleGetLearningState(makeReq('GET', { cookie }), deps);
    assert.equal(state.body.lessonProgress[0].trust_tier, 'unverified_historical');
    assert.equal(state.body.stats.trust_tier, 'unverified_historical');
    assert.equal(JSON.stringify(state.body).includes('AIzaSyTestSecretKey'), false);

    // Second import with identical snapshot is idempotent
    const second = await handlePrototypeImport(makeReq('POST', { cookie }), importPayload, deps);
    assert.equal(second.status, 200);
    assert.equal(second.body.alreadyImported, true);
  });

  it('enforces Simo per-user daily quota and ignores BYOK overrideKey when disabled', async () => {
    const deps = createTestDeps({ quotaLimit: 2 });
    const reg = await handleAuthRegister(
      makeReq('POST'),
      JSON.stringify({ email: 'quota@simular.edu', password: 'Password123!', displayName: 'QuotaUser' }),
      deps
    );
    const uid = reg.body.user.id;
    const reqBody = JSON.stringify({
      models: ['gemini-3.5-flash-lite'],
      overrideKey: 'client-supplied-byok-should-be-ignored',
      payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
    });

    // Without server key, overrideKey must NOT work when allowByokOverride is false
    const byokAttempt = await handleGeminiGenerate({
      rawBody: reqBody,
      keyResolver: () => '',
      allowByokOverride: false,
    });
    assert.equal(byokAttempt.status, 401);

    const fakeFetch = async () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), { status: 200 });

    const r1 = await handleGeminiGenerate({
      rawBody: reqBody,
      fetchImpl: fakeFetch,
      keyResolver: () => 'server-key',
      allowByokOverride: false,
      quotaCheck: () => deps.quotaStore.consume(uid),
    });
    const r2 = await handleGeminiGenerate({
      rawBody: reqBody,
      fetchImpl: fakeFetch,
      keyResolver: () => 'server-key',
      allowByokOverride: false,
      quotaCheck: () => deps.quotaStore.consume(uid),
    });
    const r3 = await handleGeminiGenerate({
      rawBody: reqBody,
      fetchImpl: fakeFetch,
      keyResolver: () => 'server-key',
      allowByokOverride: false,
      quotaCheck: () => deps.quotaStore.consume(uid),
    });
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);
    assert.equal(r3.body.error.code, 'SIMO_QUOTA_EXCEEDED');
  });
});
