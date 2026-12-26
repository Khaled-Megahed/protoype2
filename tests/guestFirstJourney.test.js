import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  handleCreateSubmission,
  handleGetEditorial,
  handleListSubmissions,
  resetArenaSubmissionsForTests,
} from '../server/arena/arenaBffCore.js';
import { handleGeminiGenerate } from '../server/geminiProxyCore.js';
import { getGuestQuotaConfig } from '../server/guest/quotaConfig.js';
import { enforceGuestAndIpLimit, SlidingWindowRateLimiter } from '../server/guest/rateLimiter.js';
import {
  handleWorkspacesCollection,
  resetIdeStateForTests,
} from '../server/ide/ideBffCore.js';
import { DiskWorkspaceStore } from '../server/ide/workspaceStore.js';
import { buildLocalLearningExport } from '../src/utils/localDb.js';

function makeReq(method, { ip = '203.0.113.10', host = 'localhost:5173', origin = 'http://localhost:5173' } = {}) {
  return {
    method,
    headers: { host, origin, 'content-type': 'application/json', 'x-forwarded-for': ip },
    socket: { remoteAddress: ip },
  };
}

describe('Development Mode End-to-End Flow: Judge, Rate Limits, Quotas & Export', () => {
  const tempDirs = [];

  afterEach(() => {
    resetIdeStateForTests();
    resetArenaSubmissionsForTests();
    while (tempDirs.length) fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
  });

  function setupDeps() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-dev-flow-'));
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
    return { bff, workspaceStore };
  }

  it('persists workspace under simular-development-user and evaluates Arena submissions via separate Judge', async () => {
    const deps = setupDeps();

    const ws = await handleWorkspacesCollection(
      makeReq('POST'),
      JSON.stringify({ name: 'Lab', files: [{ path: 'main.py', content: 'print("ok")' }] }),
      deps
    );
    assert.equal(ws.status, 201);
    assert.equal(ws.body.workspace.userId, 'simular-development-user');

    // Editorial locked before submission unless unlock=1
    const locked = await handleGetEditorial(makeReq('GET'), { slug: 'balanced-brackets' }, { bff: deps.bff });
    assert.equal(locked.status, 403);

    // Forged AC claim overridden by Judge with WA
    const waRes = await handleCreateSubmission(
      makeReq('POST'),
      JSON.stringify({
        slug: 'balanced-brackets',
        sourceCode: 'def solve(x): return True',
        verdict: 'AC',
        passedCount: 99,
      }),
      { bff: deps.bff }
    );
    assert.equal(waRes.status, 200);
    assert.equal(waRes.body.submission.verdict, 'WA');

    // Correct solution -> real server-generated AC
    const acRes = await handleCreateSubmission(
      makeReq('POST'),
      JSON.stringify({
        slug: 'balanced-brackets',
        sourceCode: `def solve(s):
    p = {')':'(',']':'[','}':'{'}
    st = []
    for c in s:
        if c in '([{': st.append(c)
        elif c in ')]}':
            if not st or st.pop() != p[c]: return False
    return not st`,
      }),
      { bff: deps.bff }
    );
    assert.equal(acRes.status, 200);
    assert.equal(acRes.body.submission.verdict, 'AC');
    assert.equal(acRes.body.submission.passedCount, acRes.body.submission.totalCount);

    // Editorial now unlocked for Development User
    assert.equal((await handleGetEditorial(makeReq('GET'), { slug: 'balanced-brackets' }, { bff: deps.bff })).status, 200);
    assert.equal((await handleListSubmissions(makeReq('GET'), {}, { bff: deps.bff })).body.submissions.length, 2);
  });

  it('enforces per-principal AND per-IP rate limits and clamps Simo maxOutputTokens without BYOK', async () => {
    const limiter = new SlidingWindowRateLimiter();
    const r1 = enforceGuestAndIpLimit({ limiter, scope: 'simo', principalId: 'p1', ipHash: 'ip1', sessionLimit: 5, sessionWindowMs: 60000, ipLimit: 2, ipWindowMs: 60000 });
    const r2 = enforceGuestAndIpLimit({ limiter, scope: 'simo', principalId: 'p2', ipHash: 'ip1', sessionLimit: 5, sessionWindowMs: 60000, ipLimit: 2, ipWindowMs: 60000 });
    const r3 = enforceGuestAndIpLimit({ limiter, scope: 'simo', principalId: 'p3', ipHash: 'ip1', sessionLimit: 5, sessionWindowMs: 60000, ipLimit: 2, ipWindowMs: 60000 });
    assert.equal(r1.allowed, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.equal(r3.reason, 'IP_RATE_LIMIT');

    let seenMaxTokens = null;
    const fakeFetch = async (_url, init) => {
      seenMaxTokens = JSON.parse(init.body).generationConfig.maxOutputTokens;
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hi' }] } }] }), { status: 200 });
    };
    const clamped = await handleGeminiGenerate({
      rawBody: JSON.stringify({
        models: ['gemini-3.5-flash-lite'],
        overrideKey: 'byok-ignored',
        payload: {
          contents: [{ role: 'user', parts: [{ text: 'explain stack' }] }],
          generationConfig: { maxOutputTokens: 99999 },
        },
      }),
      fetchImpl: fakeFetch,
      keyResolver: () => 'server-key',
      allowByokOverride: false,
      maxOutputTokens: 512,
    });
    assert.equal(clamped.status, 200);
    assert.equal(seenMaxTokens, 512);
  });

  it('exports local progress tied to simular-development-user as unverified_historical without secrets', () => {
    const map = new Map([
      ['simular:stack-progress:v1', JSON.stringify({ completed: ['stack-01'] })],
    ]);
    const mockStorage = { getItem: (k) => map.get(k) || null };
    const exported = buildLocalLearningExport(mockStorage);
    assert.equal(exported.ownerId, 'simular-development-user');
    assert.equal(exported.authProvider, 'development');
    assert.equal(exported.trustTier, 'unverified_historical');
    assert.equal(exported.tier3Eligible, false);
  });
});
