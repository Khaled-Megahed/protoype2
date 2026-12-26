import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import arenaHandler from '../api/arena/[action].js';
import assessmentsHandler from '../api/assessments/[action].js';
import authHandler from '../api/auth/[action].js';
import certificatesHandler from '../api/certificates/[action].js';
import ideHandler from '../api/ide/[action].js';
import learningHandler from '../api/learning/[action].js';
import profileHandler from '../api/profile/[action].js';
import rankingHandler from '../api/ranking/[action].js';
import simoGeminiHandler from '../api/simo-gemini.js';
import workspacesHandler from '../api/workspaces.js';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { MemorySimoQuotaStore } from '../server/auth/simoQuota.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';
import { getBffRuntime, resetBffRuntimeForTests } from '../server/bffRuntime.js';
import { SlidingWindowRateLimiter } from '../server/guest/rateLimiter.js';
import { handleSimoGeminiHttp } from '../server/http/simoGeminiHandler.js';
import { handleWorkspacesHttp } from '../server/http/workspacesHandler.js';
import { resetIdeStateForTests } from '../server/ide/ideBffCore.js';
import { DiskWorkspaceStore } from '../server/ide/workspaceStore.js';

const ROOT = process.cwd();

function listFilesRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function makeMockReq(method, url, { body = undefined, query = {}, cookie = '', origin = 'http://localhost:5173', host = 'localhost:5173', contentType = 'application/json' } = {}) {
  const headers = { host };
  if (cookie) headers.cookie = cookie;
  if (origin !== null) headers.origin = origin;
  if (contentType && body !== undefined) headers['content-type'] = contentType;
  return {
    method,
    url,
    query,
    headers,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    on() {},
  };
}

function makeMockRes() {
  const headers = {};
  let raw = Buffer.alloc(0);
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[String(k).toLowerCase()];
    },
    end(chunk) {
      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
        raw = Buffer.concat([raw, buf]);
      }
    },
    getHeaders() {
      return headers;
    },
    getBuffer() {
      return raw;
    },
    getText() {
      return raw.toString('utf8');
    },
    getJson() {
      return JSON.parse(raw.toString('utf8') || '{}');
    },
  };
  return res;
}

function extractCookiePair(res) {
  const sc = res.getHeader('set-cookie');
  const first = Array.isArray(sc) ? sc[0] : sc;
  return String(first || '').split(';')[0];
}

async function invokeHandler(handler, req) {
  const res = makeMockRes();
  await handler(req, res);
  return res;
}

describe('Vercel Hobby API Consolidation (13 -> 10 Functions)', () => {
  const tempDirs = [];

  afterEach(() => {
    resetBffRuntimeForTests();
    resetIdeStateForTests();
    while (tempDirs.length) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('keeps exactly 10 api/ function entrypoints (<= 12 Hobby cap) and preserves Docker services outside api/', () => {
    const apiFiles = listFilesRecursive(path.join(ROOT, 'api'))
      .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
      .sort();

    assert.deepEqual(apiFiles, [
      'api/arena/[action].js',
      'api/assessments/[action].js',
      'api/auth/[action].js',
      'api/certificates/[action].js',
      'api/ide/[action].js',
      'api/learning/[action].js',
      'api/profile/[action].js',
      'api/ranking/[action].js',
      'api/simo-gemini.js',
      'api/workspaces.js',
    ]);
    assert.ok(apiFiles.length <= 12, `Expected <= 12 Vercel functions, got ${apiFiles.length}`);

    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    assert.ok(Array.isArray(vercelConfig.rewrites));
    const idxSimo = vercelConfig.rewrites.findIndex(
      (r) => r.source === '/api/simo-gemini/status' && r.destination === '/api/simo-gemini?__simoAction=status'
    );
    const idxWs = vercelConfig.rewrites.findIndex(
      (r) => r.source === '/api/workspaces/:workspaceId' && r.destination === '/api/workspaces?__workspaceId=:workspaceId'
    );
    const idxGuest = vercelConfig.rewrites.findIndex(
      (r) => r.source === '/api/guest/:path*' && r.destination === '/api/auth/guest-retired?__retired=guest'
    );
    const idxSpa = vercelConfig.rewrites.findIndex((r) => r.destination === '/index.html');
    assert.ok(idxSimo >= 0 && idxWs >= 0 && idxGuest >= 0 && idxSpa >= 0);
    assert.ok(idxSimo < idxSpa && idxWs < idxSpa && idxGuest < idxSpa, 'API rewrites must precede SPA fallback');
    assert.match(vercelConfig.rewrites[idxSpa].source, /api\(\?:\/\|\$\)/, 'SPA fallback must exclude /api and /api/*');

    assert.equal(fs.existsSync(path.join(ROOT, 'execution-service/docker/python-sandbox.Dockerfile')), true);
    assert.equal(fs.existsSync(path.join(ROOT, 'judge-service/docker/python-judge.Dockerfile')), true);
    assert.equal(typeof simoGeminiHandler, 'function');
    assert.equal(typeof workspacesHandler, 'function');
  });

  it('routes Auth lifecycle + retired /api/guest/* tombstone through api/auth/[action].js', async () => {
    resetBffRuntimeForTests();
    // Pre-seed runtime with local-dev-mock (AUTH_ENABLED=true)
    const savedAuth = process.env.AUTH_ENABLED;
    const savedDemo = process.env.ENABLE_DEMO_ACCOUNT;
    process.env.AUTH_ENABLED = 'true';
    process.env.ENABLE_DEMO_ACCOUNT = 'true';

    try {
      // Retired guest via Vercel rewrite
      const guestGet = await invokeHandler(
        authHandler,
        makeMockReq('GET', '/api/auth/guest-retired?__retired=guest', {
          query: { action: 'guest-retired', __retired: 'guest' },
        })
      );
      assert.equal(guestGet.statusCode, 410);
      assert.equal(guestGet.getJson().error.code, 'GUEST_MODE_RETIRED');
      assert.match(String(guestGet.getHeader('cache-control') || ''), /no-store/);

      const guestDirectPost = await invokeHandler(authHandler, makeMockReq('POST', '/api/guest/session'));
      assert.equal(guestDirectPost.statusCode, 410);
      assert.equal(guestDirectPost.getJson().error.code, 'GUEST_MODE_RETIRED');

      // Direct /api/auth/guest-retired without rewrite marker stays 404
      const guestNoFlag = await invokeHandler(
        authHandler,
        makeMockReq('GET', '/api/auth/guest-retired', { query: { action: 'guest-retired' } })
      );
      assert.equal(guestNoFlag.statusCode, 404);

      const unknownAuth = await invokeHandler(
        authHandler,
        makeMockReq('GET', '/api/auth/does-not-exist', { query: { action: 'does-not-exist' } })
      );
      assert.equal(unknownAuth.statusCode, 404);

      // Register -> Login -> Session -> Refresh -> Protected Learning -> Logout -> Revoked
      const reg = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/register', {
          query: { action: 'register' },
          body: { email: 'vercel-test@simular.edu', password: 'Password123!', displayName: 'Vercel Tester' },
        })
      );
      assert.equal(reg.statusCode, 201);
      assert.equal(reg.getJson().authenticated, true);

      const login = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/login', {
          query: { action: 'login' },
          body: { email: 'vercel-test@simular.edu', password: 'Password123!' },
        })
      );
      assert.equal(login.statusCode, 200);
      const cookie = extractCookiePair(login);
      assert.ok(cookie.startsWith('simular_sid='));

      const sess = await invokeHandler(
        authHandler,
        makeMockReq('GET', '/api/auth/session', { query: { action: 'session' }, cookie })
      );
      assert.equal(sess.statusCode, 200);
      assert.equal(sess.getJson().authenticated, true);

      const refresh = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/refresh', { query: { action: 'refresh' }, cookie })
      );
      assert.equal(refresh.statusCode, 200);
      const refreshedCookie = extractCookiePair(refresh);
      assert.notEqual(refreshedCookie, cookie);

      // Protected Learning sync & read
      const unauthLearning = await invokeHandler(
        learningHandler,
        makeMockReq('GET', '/api/learning/state', { query: { action: 'state' } })
      );
      assert.equal(unauthLearning.statusCode, 401);

      const sync = await invokeHandler(
        learningHandler,
        makeMockReq('POST', '/api/learning/sync', {
          query: { action: 'sync' },
          cookie: refreshedCookie,
          body: { stats: { activeLessonId: 'stack', predictionsCorrect: 3, predictionsTotal: 4 } },
        })
      );
      assert.equal(sync.statusCode, 200);

      const learningState = await invokeHandler(
        learningHandler,
        makeMockReq('GET', '/api/learning/state', { query: { action: 'state' }, cookie: refreshedCookie })
      );
      assert.equal(learningState.statusCode, 200);
      assert.equal(learningState.getJson().stats.predictions_correct, 3);

      const imp = await invokeHandler(
        learningHandler,
        makeMockReq('POST', '/api/learning/import-prototype', {
          query: { action: 'import-prototype' },
          cookie: refreshedCookie,
          body: { sourceKeys: ['simular:stack-progress:v1'], tracks: { stack: { completed: ['stack-01'] } } },
        })
      );
      assert.equal(imp.statusCode, 201);
      assert.equal(imp.getJson().trustTier, 'unverified_historical');

      const learning404 = await invokeHandler(
        learningHandler,
        makeMockReq('GET', '/api/learning/unknown', { query: { action: 'unknown' } })
      );
      assert.equal(learning404.statusCode, 404);

      // Recover & Demo endpoints
      const recover = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/recover', {
          query: { action: 'recover' },
          body: { email: 'vercel-test@simular.edu' },
        })
      );
      assert.equal(recover.statusCode, 200);

      const logout = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/logout', { query: { action: 'logout' }, cookie: refreshedCookie })
      );
      assert.equal(logout.statusCode, 200);

      const afterLogout = await invokeHandler(
        learningHandler,
        makeMockReq('GET', '/api/learning/state', { query: { action: 'state' }, cookie: refreshedCookie })
      );
      assert.equal(afterLogout.statusCode, 401);

      const demo = await invokeHandler(
        authHandler,
        makeMockReq('POST', '/api/auth/demo', { query: { action: 'demo' } })
      );
      assert.equal(demo.statusCode, 200);
      assert.equal(demo.getJson().isDemoSession, true);
    } finally {
      if (savedAuth === undefined) delete process.env.AUTH_ENABLED;
      else process.env.AUTH_ENABLED = savedAuth;
      if (savedDemo === undefined) delete process.env.ENABLE_DEMO_ACCOUNT;
      else process.env.ENABLE_DEMO_ACCOUNT = savedDemo;
    }
  });

  it('consolidates Simo Gemini status + generate with CSRF, auth, method guards, and quota enforcement', async () => {
    const mock = createMockSupabaseServer();
    const runtime = {
      configured: true,
      authEnabled: true,
      authMode: 'local-dev-mock',
      isProd: false,
      supabaseClient: new SupabaseAuthClient({
        supabaseUrl: mock.supabaseUrl,
        supabaseAnonKey: mock.supabaseAnonKey,
        fetchImpl: mock.fetchImpl,
      }),
      sessionStore: new MemorySessionStore(),
      quotaStore: new MemorySimoQuotaStore({ limit: 1 }),
      rateLimiter: new SlidingWindowRateLimiter(),
      quotaConfig: { simo: { sessionDailyLimit: 1, ipHourlyLimit: 10, maxOutputTokens: 256, maxInputChars: 4000 } },
      nowFn: Date.now,
    };

    // Rewritten GET /api/simo-gemini/status
    const statusRewrite = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('GET', '/api/simo-gemini?__simoAction=status', { query: { __simoAction: 'status' } }),
      statusRewrite,
      { runtime, keyResolver: () => '' }
    );
    assert.equal(statusRewrite.statusCode, 200);
    assert.equal(typeof statusRewrite.getJson().configured, 'boolean');

    // Direct GET /api/simo-gemini/status
    const statusDirect = makeMockRes();
    await handleSimoGeminiHttp(makeMockReq('GET', '/api/simo-gemini/status'), statusDirect, {
      runtime,
      keyResolver: () => 'fake-server-key',
    });
    assert.equal(statusDirect.statusCode, 200);
    assert.equal(statusDirect.getJson().configured, true);

    // Wrong methods -> 405
    const statusPost = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('POST', '/api/simo-gemini?__simoAction=status', { query: { __simoAction: 'status' }, body: {} }),
      statusPost,
      { runtime, keyResolver: () => '' }
    );
    assert.equal(statusPost.statusCode, 405);

    const genGet = makeMockRes();
    await handleSimoGeminiHttp(makeMockReq('GET', '/api/simo-gemini'), genGet, { runtime, keyResolver: () => '' });
    assert.equal(genGet.statusCode, 405);

    // Cross-origin CSRF rejected -> 403
    const csrfRes = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('POST', '/api/simo-gemini', {
        origin: 'https://evil.example.com',
        host: 'simular.edu',
        body: { models: ['gemini-3.5-flash-lite'], payload: { contents: [] } },
      }),
      csrfRes,
      { runtime, keyResolver: () => 'server-key' }
    );
    assert.equal(csrfRes.statusCode, 403);

    // Unauthenticated rejected -> 401
    const unauthRes = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('POST', '/api/simo-gemini', {
        body: { models: ['gemini-3.5-flash-lite'], payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] } },
      }),
      unauthRes,
      { runtime, keyResolver: () => 'server-key' }
    );
    assert.equal(unauthRes.statusCode, 401);

    // Register & verify quota enforcement (1st = 200, 2nd = 429)
    const reg = await invokeHandler(authHandler, makeMockReq('POST', '/api/auth/register', { query: { action: 'register' }, body: { email: 'simo-q@simular.edu', password: 'Password123!', displayName: 'SimoQ' } }));
    const savedRuntime = getBffRuntime();
    const cookie = extractCookiePair(reg);
    assert.ok(cookie);
    savedRuntime.rateLimiter = new SlidingWindowRateLimiter();
    savedRuntime.quotaConfig.simo.sessionDailyLimit = 1;

    const fakeFetch = async () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hello' }] } }] }), { status: 200 });

    const r1 = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('POST', '/api/simo-gemini', {
        cookie,
        body: { models: ['gemini-3.5-flash-lite'], payload: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] } },
      }),
      r1,
      { runtime: savedRuntime, keyResolver: () => 'server-key', fetchImpl: fakeFetch }
    );
    assert.equal(r1.statusCode, 200);

    const r2 = makeMockRes();
    await handleSimoGeminiHttp(
      makeMockReq('POST', '/api/simo-gemini', {
        cookie,
        body: { models: ['gemini-3.5-flash-lite'], payload: { contents: [{ role: 'user', parts: [{ text: 'hi again' }] }] } },
      }),
      r2,
      { runtime: savedRuntime, keyResolver: () => 'server-key', fetchImpl: fakeFetch }
    );
    assert.equal(r2.statusCode, 429);
    assert.equal(r2.getJson().error.code, 'SESSION_RATE_LIMIT');
  });

  it('consolidates Workspaces collection + item routes with rewrite param, ownership checks, and malformed path guards', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-ws-consolidate-'));
    tempDirs.push(tmp);
    const workspaceStore = new DiskWorkspaceStore({ rootDir: tmp });
    const savedAuth = process.env.AUTH_ENABLED;
    process.env.AUTH_ENABLED = 'true';
    resetBffRuntimeForTests();

    try {
      const bff = getBffRuntime();
      // Unauthenticated -> 401
      const unauth = makeMockRes();
      await handleWorkspacesHttp(makeMockReq('GET', '/api/workspaces'), unauth, { bff, workspaceStore });
      assert.equal(unauth.statusCode, 401);

      // Malformed nested path -> 404
      const nested = makeMockRes();
      await handleWorkspacesHttp(makeMockReq('GET', '/api/workspaces/a/b'), nested, { bff, workspaceStore });
      assert.equal(nested.statusCode, 404);

      // Invalid encoding -> 400
      const badEnc = makeMockRes();
      await handleWorkspacesHttp(makeMockReq('GET', '/api/workspaces/%E0%A4%A'), badEnc, { bff, workspaceStore });
      assert.equal(badEnc.statusCode, 400);

      // Register Alice & Bob
      const regA = await invokeHandler(authHandler, makeMockReq('POST', '/api/auth/register', { query: { action: 'register' }, body: { email: 'ws-a@simular.edu', password: 'Password123!', displayName: 'Alice' } }));
      const regB = await invokeHandler(authHandler, makeMockReq('POST', '/api/auth/register', { query: { action: 'register' }, body: { email: 'ws-b@simular.edu', password: 'Password123!', displayName: 'Bob' } }));
      const cookieA = extractCookiePair(regA);
      const cookieB = extractCookiePair(regB);

      // Create workspace via collection route
      const createRes = makeMockRes();
      await handleWorkspacesHttp(
        makeMockReq('POST', '/api/workspaces', {
          cookie: cookieA,
          body: { name: 'Lab One', entrypoint: 'main.py', files: [{ path: 'main.py', content: 'print(42)' }] },
        }),
        createRes,
        { bff, workspaceStore }
      );
      assert.equal(createRes.statusCode, 201);
      const wsId = createRes.getJson().workspace.id;
      assert.ok(wsId);

      // List workspaces
      const listRes = makeMockRes();
      await handleWorkspacesHttp(makeMockReq('GET', '/api/workspaces', { cookie: cookieA }), listRes, { bff, workspaceStore });
      assert.equal(listRes.statusCode, 200);
      assert.equal(listRes.getJson().workspaces.some((w) => w.id === wsId), true);

      // GET item via Vercel rewrite
      const getRewrite = makeMockRes();
      await handleWorkspacesHttp(
        makeMockReq('GET', `/api/workspaces?__workspaceId=${encodeURIComponent(wsId)}`, {
          query: { __workspaceId: wsId },
          cookie: cookieA,
        }),
        getRewrite,
        { bff, workspaceStore }
      );
      assert.equal(getRewrite.statusCode, 200);
      assert.equal(getRewrite.getJson().workspace.id, wsId);

      // PUT item via direct path
      const putDirect = makeMockRes();
      await handleWorkspacesHttp(
        makeMockReq('PUT', `/api/workspaces/${encodeURIComponent(wsId)}`, {
          cookie: cookieA,
          body: { expectedVersion: 1, name: 'Lab One Updated', files: [{ path: 'main.py', content: 'print(99)' }] },
        }),
        putDirect,
        { bff, workspaceStore }
      );
      assert.equal(putDirect.statusCode, 200);
      assert.equal(putDirect.getJson().workspace.name, 'Lab One Updated');

      // Cross-user Bob denied on GET, PUT, DELETE via rewrite
      for (const m of ['GET', 'PUT', 'DELETE']) {
        const deny = makeMockRes();
        await handleWorkspacesHttp(
          makeMockReq(m, `/api/workspaces?__workspaceId=${encodeURIComponent(wsId)}`, {
            query: { __workspaceId: wsId },
            cookie: cookieB,
            body: m === 'PUT' ? { expectedVersion: 2, name: 'Hijack' } : undefined,
          }),
          deny,
          { bff, workspaceStore }
        );
        assert.ok(deny.statusCode === 403 || deny.statusCode === 404, `Expected 403/404 for cross-user ${m}, got ${deny.statusCode}`);
      }

      // Alice deletes via rewrite
      const delRewrite = makeMockRes();
      await handleWorkspacesHttp(
        makeMockReq('DELETE', `/api/workspaces?__workspaceId=${encodeURIComponent(wsId)}`, {
          query: { __workspaceId: wsId },
          cookie: cookieA,
        }),
        delRewrite,
        { bff, workspaceStore }
      );
      assert.equal(delRewrite.statusCode, 200);
    } finally {
      if (savedAuth === undefined) delete process.env.AUTH_ENABLED;
      else process.env.AUTH_ENABLED = savedAuth;
    }
  });

  it('preserves Arena, IDE, Assessments, Certificates, Profile, and Ranking API contracts + 404 handling', async () => {
    const savedAuth = process.env.AUTH_ENABLED;
    process.env.AUTH_ENABLED = 'true';
    resetBffRuntimeForTests();

    try {
      const regA = await invokeHandler(authHandler, makeMockReq('POST', '/api/auth/register', { query: { action: 'register' }, body: { email: 'all-a@simular.edu', password: 'Password123!', displayName: 'Learner A' } }));
      const cookieA = extractCookiePair(regA);

      // IDE
      const ideStatus = await invokeHandler(ideHandler, makeMockReq('GET', '/api/ide/status', { query: { action: 'status' } }));
      assert.equal(ideStatus.statusCode, 200);
      const ideJobUnauth = await invokeHandler(ideHandler, makeMockReq('POST', '/api/ide/jobs', { query: { action: 'jobs' }, body: { workspaceId: 'x' } }));
      assert.equal(ideJobUnauth.statusCode, 401);
      const ideStop = await invokeHandler(ideHandler, makeMockReq('POST', '/api/ide/stop', { query: { action: 'stop' }, cookie: cookieA, body: { jobId: 'missing' } }));
      assert.equal(ideStop.statusCode, 403);
      assert.equal(ideStop.getJson().error.code, 'FORBIDDEN_JOB');
      assert.equal((await invokeHandler(ideHandler, makeMockReq('GET', '/api/ide/unknown', { query: { action: 'unknown' } }))).statusCode, 404);

      // Arena
      const listAll = await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/problems', { query: { action: 'problems' } }));
      assert.equal(listAll.statusCode, 200);
      assert.equal(listAll.getJson().problems.length, 12);
      const listEasy = await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/problems?difficulty=Easy', { query: { action: 'problems', difficulty: 'Easy' } }));
      assert.equal(listEasy.statusCode, 200);
      assert.ok(listEasy.getJson().problems.every((p) => p.difficulty === 'Easy'));
      const prob = await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/problem?slug=balanced-brackets', { query: { action: 'problem', slug: 'balanced-brackets' } }));
      assert.equal(prob.statusCode, 200);
      assert.equal('hiddenTests' in prob.getJson().problem, false);
      const subs = await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/submissions', { query: { action: 'submissions' }, cookie: cookieA }));
      assert.equal(subs.statusCode, 200);
      const hint = await invokeHandler(arenaHandler, makeMockReq('POST', '/api/arena/hint-used', { query: { action: 'hint-used' }, cookie: cookieA, body: { slug: 'balanced-brackets' } }));
      assert.equal(hint.statusCode, 200);
      assert.equal(hint.getJson().hintUsedBeforeAc, true);
      assert.equal((await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/editorial?slug=balanced-brackets', { query: { action: 'editorial', slug: 'balanced-brackets' }, cookie: cookieA }))).statusCode, 403);
      assert.equal((await invokeHandler(arenaHandler, makeMockReq('GET', '/api/arena/unknown', { query: { action: 'unknown' } }))).statusCode, 404);

      // Assessments
      const bps = await invokeHandler(assessmentsHandler, makeMockReq('GET', '/api/assessments/blueprints', { query: { action: 'blueprints' } }));
      assert.equal(bps.statusCode, 200);
      const hist = await invokeHandler(assessmentsHandler, makeMockReq('GET', '/api/assessments/history', { query: { action: 'history' }, cookie: cookieA }));
      assert.equal(hist.statusCode, 200);
      const startUnauth = await invokeHandler(assessmentsHandler, makeMockReq('POST', '/api/assessments/start', { query: { action: 'start' }, body: { blueprintId: 'x' } }));
      assert.equal(startUnauth.statusCode, 401);
      assert.equal((await invokeHandler(assessmentsHandler, makeMockReq('GET', '/api/assessments/unknown', { query: { action: 'unknown' } }))).statusCode, 404);

      // Certificates
      const certOverview = await invokeHandler(certificatesHandler, makeMockReq('GET', '/api/certificates/overview', { query: { action: 'overview' }, cookie: cookieA }));
      assert.equal(certOverview.statusCode, 200);
      const forgedIssue = await invokeHandler(certificatesHandler, makeMockReq('POST', '/api/certificates/issue', { query: { action: 'issue' }, cookie: cookieA, body: { criteriaId: 'x', status: 'valid' } }));
      assert.equal(forgedIssue.statusCode, 400);
      const verifyCert = await invokeHandler(certificatesHandler, makeMockReq('GET', '/api/certificates/verify?id=SIM-CERT-NONEXISTENT', { query: { action: 'verify', id: 'SIM-CERT-NONEXISTENT' } }));
      assert.equal(verifyCert.statusCode, 404);
      const pdfCert = await invokeHandler(certificatesHandler, makeMockReq('GET', '/api/certificates/pdf?id=SIM-CERT-NONEXISTENT', { query: { action: 'pdf', id: 'SIM-CERT-NONEXISTENT' }, cookie: cookieA }));
      assert.equal(pdfCert.statusCode, 404);
      assert.equal((await invokeHandler(certificatesHandler, makeMockReq('GET', '/api/certificates/unknown', { query: { action: 'unknown' } }))).statusCode, 404);

      // Profile
      const profUnauth = await invokeHandler(profileHandler, makeMockReq('GET', '/api/profile/summary', { query: { action: 'summary' } }));
      assert.equal(profUnauth.statusCode, 401);
      const profSummary = await invokeHandler(profileHandler, makeMockReq('GET', '/api/profile/summary', { query: { action: 'summary' }, cookie: cookieA }));
      assert.equal(profSummary.statusCode, 200);
      const profUpd = await invokeHandler(profileHandler, makeMockReq('POST', '/api/profile/update', { query: { action: 'update' }, cookie: cookieA, body: { displayName: 'Learner A Updated' } }));
      assert.equal(profUpd.statusCode, 200);
      assert.equal(profUpd.getJson().profile.displayName, 'Learner A Updated');
      const profBad = await invokeHandler(profileHandler, makeMockReq('POST', '/api/profile/update', { query: { action: 'update' }, cookie: cookieA, body: { arenaScore: 9999 } }));
      assert.equal(profBad.statusCode, 400);
      assert.equal((await invokeHandler(profileHandler, makeMockReq('GET', '/api/profile/unknown', { query: { action: 'unknown' } }))).statusCode, 404);

      // Ranking
      const rankSum = await invokeHandler(rankingHandler, makeMockReq('GET', '/api/ranking/summary', { query: { action: 'summary' }, cookie: cookieA }));
      assert.equal(rankSum.statusCode, 200);
      const rankLb = await invokeHandler(rankingHandler, makeMockReq('GET', '/api/ranking/leaderboard', { query: { action: 'leaderboard' }, cookie: cookieA }));
      assert.equal(rankLb.statusCode, 200);
      const rankPref = await invokeHandler(rankingHandler, makeMockReq('POST', '/api/ranking/preferences', { query: { action: 'preferences' }, cookie: cookieA, body: { publicRankingOptIn: false } }));
      assert.equal(rankPref.statusCode, 200);
      assert.equal((await invokeHandler(rankingHandler, makeMockReq('GET', '/api/ranking/unknown', { query: { action: 'unknown' } }))).statusCode, 404);
    } finally {
      if (savedAuth === undefined) delete process.env.AUTH_ENABLED;
      else process.env.AUTH_ENABLED = savedAuth;
    }
  });
});
