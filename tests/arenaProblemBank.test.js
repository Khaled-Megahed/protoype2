import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { beforeEach, describe, it } from 'node:test';
import {
  handleCreateSubmission,
  handleGetEditorial,
  handleGetProblem,
  handleListProblems,
  handleListSubmissions,
  resetArenaSubmissionsForTests,
} from '../server/arena/arenaBffCore.js';
import { DEVELOPMENT_USER } from '../server/auth/authModeConfig.js';
import { ARENA_PRIVATE_BANK } from '../server/arena/private/hiddenBank.js';
import { validateProblemLicense, validatePublicProblem } from '../server/arena/problemSchema.js';
import { ARENA_PUBLIC_CATALOG, ROADMAP_GATED_PROBLEMS } from '../server/arena/problems/publicCatalog.js';
import { handleAuthRegister } from '../server/auth/authBffCore.js';
import { buildSessionCookie } from '../server/auth/cookieUtils.js';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';

const EXPECTED_MVP_SLUGS = [
  'balanced-brackets',
  'stack-undo-text-editor',
  'hot-potato-survivor',
  'circular-buffer-sim',
  'linear-search-first',
  'linear-search-find-all-max',
  'binary-search-exact',
  'binary-search-first-occurrence',
  'ram-address-layout',
  'binary-search-insert-position',
  'first-last-position',
  'recent-calls-window',
];

function setupBff() {
  const mock = createMockSupabaseServer();
  return {
    configured: true,
    authEnabled: true,
    accountFirst: true,
    authMode: 'local-dev-mock',
    isProd: false,
    supabaseClient: new SupabaseAuthClient({
      supabaseUrl: mock.supabaseUrl,
      supabaseAnonKey: mock.supabaseAnonKey,
      fetchImpl: mock.fetchImpl,
    }),
    sessionStore: new MemorySessionStore(),
    nowFn: Date.now,
  };
}

function reqWith(method, cookie = '') {
  return {
    method,
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', cookie, 'content-type': 'application/json' },
  };
}

describe('Phase 3: Arena Problem Bank, Licensing & Private Isolation', () => {
  beforeEach(() => {
    resetArenaSubmissionsForTests();
  });

  it('contains exactly the 12 approved v3.1 MVP problems and gates the 4+3 deferred slugs', () => {
    assert.equal(ARENA_PUBLIC_CATALOG.length, 12);
    const slugs = ARENA_PUBLIC_CATALOG.map((p) => p.slug);
    assert.deepEqual(slugs, EXPECTED_MVP_SLUGS);

    for (const slug of [...ROADMAP_GATED_PROBLEMS.gated, ...ROADMAP_GATED_PROBLEMS.deferred]) {
      assert.equal(slugs.includes(slug), false, `Gated/deferred problem ${slug} must not be published`);
    }
    assert.deepEqual(ROADMAP_GATED_PROBLEMS.gated, [
      'fast-duplicate-check',
      'reverse-polish-eval',
      'min-stack-queries',
      'queue-via-two-stacks',
    ]);
    assert.deepEqual(ROADMAP_GATED_PROBLEMS.deferred, [
      'next-greater-element',
      'rotated-sorted-search',
      'allocate-min-pages',
    ]);
  });

  it('validates schema, license policy, and blocks unverified external imports', () => {
    for (const p of ARENA_PUBLIC_CATALOG) {
      const check = validatePublicProblem(p);
      assert.equal(check.ok, true, `${p.slug}: ${check.error}`);
    }

    assert.equal(
      validateProblemLicense({
        slug: 'bad-ext',
        license: { sourceType: 'licensed_external', licenseId: 'MIT', licenseVerified: false, redistributionAllowed: true },
      }).ok,
      false
    );
    assert.equal(
      validateProblemLicense({
        slug: 'no-redist',
        license: {
          sourceType: 'licensed_external',
          licenseId: 'CUSTOM',
          licenseVerified: true,
          redistributionAllowed: false,
          sourceUrl: 'https://example.com',
          sourceAuthor: 'Someone',
        },
      }).ok,
      false
    );
  });

  it('never leaks hidden tests, reference solutions, or editorials in public API responses', () => {
    const listRes = handleListProblems();
    assert.equal(listRes.status, 200);
    const serializedList = JSON.stringify(listRes.body);
    assert.equal(serializedList.includes('hiddenTests'), false);
    assert.equal(serializedList.includes('referenceSolution'), false);
    assert.equal(serializedList.includes('editorialAr'), false);

    const detail = handleGetProblem('balanced-brackets');
    assert.equal(detail.status, 200);
    const serializedDetail = JSON.stringify(detail.body);
    assert.equal(serializedDetail.includes('hiddenTests'), false);
    assert.equal(serializedDetail.includes('referenceSolution'), false);
  });

  it('verifies all 12 Python reference solutions against public AND hidden tests via Python 3', () => {
    const pyCheck = spawnSync('python', ['--version'], { encoding: 'utf8' });
    if (pyCheck.error || pyCheck.status !== 0) {
      // Skip only if Python is absent on host
      return;
    }

    const harness = `
import json, sys
payload = json.load(sys.stdin)
failures = []
for slug, entry in payload.items():
    ns = {}
    exec(compile(entry["code"], slug + ".py", "exec"), ns)
    fn = ns["solve"]
    for idx, tc in enumerate(entry["tests"]):
        got = fn(tc["input"])
        if got != tc["expected"]:
            failures.append(f"{slug}[{idx}]: expected={tc['expected']!r} got={got!r} input={tc['input']!r}")
if failures:
    print("\\n".join(failures))
    sys.exit(1)
print(f"VERIFIED_{len(payload)}_PROBLEMS")
`;

    const bundle = {};
    for (const p of ARENA_PUBLIC_CATALOG) {
      const priv = ARENA_PRIVATE_BANK[p.slug];
      assert.ok(priv, `Missing private bank entry for ${p.slug}`);
      bundle[p.slug] = {
        code: priv.referenceSolution,
        tests: [...p.publicSampleTests, ...priv.hiddenTests],
      };
    }

    const res = spawnSync('python', ['-c', harness], {
      input: JSON.stringify(bundle),
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.equal(res.status, 0, `Python reference verification failed:\n${res.stdout}\n${res.stderr}`);
    assert.match(res.stdout, /VERIFIED_12_PROBLEMS/);
  });

  it('ignores forged client verdicts and isolates submissions per authenticated user', async () => {
    const bff = setupBff();
    const regA = await handleAuthRegister(reqWith('POST'), JSON.stringify({ email: 'sa@sim.edu', password: 'Password123!', displayName: 'SA' }), bff);
    const regB = await handleAuthRegister(reqWith('POST'), JSON.stringify({ email: 'sb@sim.edu', password: 'Password123!', displayName: 'SB' }), bff);
    const cA = String(regA.headers['Set-Cookie']).split(';')[0];
    const cB = String(regB.headers['Set-Cookie']).split(';')[0];

    const anon = await handleCreateSubmission(reqWith('POST'), JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }), { bff, allowGuest: false, skipJudge: true });
    assert.equal(anon.status, 401);

    const forged = await handleCreateSubmission(
      reqWith('POST', cA),
      JSON.stringify({
        slug: 'balanced-brackets',
        sourceCode: 'def solve(x): return True',
        verdict: 'AC',
        passedCount: 99,
        arenaScore: 5000,
        xp: 1000,
      }),
      { bff, allowGuest: false, skipJudge: true }
    );
    assert.equal(forged.status, 202);
    assert.equal(forged.body.submission.verdict, 'QUEUED_PENDING_JUDGE');
    assert.equal(forged.body.submission.passedCount, null);

    const listA = await handleListSubmissions(reqWith('GET', cA), {}, { bff });
    const listB = await handleListSubmissions(reqWith('GET', cB), {}, { bff });
    assert.equal(listA.body.submissions.length, 1);
    assert.equal(listB.body.submissions.length, 0, 'Cross-user submission history must be isolated');
  });

  it('returns 0 problems for Hard filter while preserving totalPublished === 12', () => {
    const hardRes = handleListProblems({ difficulty: 'Hard' });
    assert.equal(hardRes.status, 200);
    assert.equal(hardRes.body.problems.length, 0);
    assert.equal(hardRes.body.totalPublished, 12);
  });

  it('validates language, deduplicates idempotencyKey, and enforces per-principal concurrency', async () => {
    const devBff = {
      authEnabled: false,
      isProd: false,
      authMode: 'development',
      nowFn: Date.now,
    };

    const badLang = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'function solve() {}', language: 'javascript' }),
      { bff: devBff, skipJudge: true }
    );
    assert.equal(badLang.status, 400);
    assert.equal(badLang.body.error.code, 'UNSUPPORTED_LANGUAGE');

    const first = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({
        slug: 'balanced-brackets',
        sourceCode: 'def solve(x): return True',
        language: 'python',
        idempotencyKey: 'idem-key-0001',
      }),
      { bff: devBff, skipJudge: true }
    );
    assert.equal(first.status, 202);
    assert.equal(first.body.submission.ownerId, DEVELOPMENT_USER.id);

    const dup = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({
        slug: 'balanced-brackets',
        sourceCode: 'def solve(x): return True',
        language: 'python',
        idempotencyKey: 'idem-key-0001',
      }),
      { bff: devBff, skipJudge: true }
    );
    assert.equal(dup.status, 202);
    assert.equal(dup.body.deduplicated, true);
    assert.equal(dup.body.submission.id, first.body.submission.id);

    const devList = await handleListSubmissions(reqWith('GET'), {}, { bff: devBff });
    assert.equal(devList.body.submissions.length, 1);

    // Concurrency test using deferred judge queue
    let releaseFirst;
    const blockingQueue = {
      enqueue() {
        return new Promise((resolve) => {
          releaseFirst = () =>
            resolve({
              ok: true,
              result: { verdict: 'AC', passedCount: 1, totalCount: 1, runtimeMs: 5, executionIsolation: 'mock', productionIsolated: false },
            });
        });
      },
    };
    const p1 = handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }),
      { bff: devBff, judgeQueue: blockingQueue, maxConcurrentPerOwner: 1 }
    );
    await new Promise((r) => setTimeout(r, 10));
    const p2 = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }),
      { bff: devBff, judgeQueue: blockingQueue, maxConcurrentPerOwner: 1 }
    );
    assert.equal(p2.status, 429);
    assert.equal(p2.body.error.code, 'CONCURRENT_SUBMISSION_LIMIT');

    releaseFirst();
    const r1 = await p1;
    assert.equal(r1.status, 200);
    assert.equal(r1.body.submission.verdict, 'AC');

    // Slot is released after completion
    const p3 = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }),
      { bff: devBff, skipJudge: true, maxConcurrentPerOwner: 1 }
    );
    assert.equal(p3.status, 202);
  });

  it('enforces server-authorized editorial unlock and rejects spoofed foreign userId under dev auth', async () => {
    const devBff = {
      authEnabled: false,
      isProd: false,
      authMode: 'development',
      nowFn: Date.now,
    };

    const spoofed = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True', userId: 'other-user' }),
      { bff: devBff, skipJudge: true }
    );
    assert.equal(spoofed.status, 403);
    assert.equal(spoofed.body.error.code, 'CLIENT_USER_ID_FORBIDDEN');

    const locked = await handleGetEditorial(reqWith('GET'), { slug: 'balanced-brackets' }, { bff: devBff });
    assert.equal(locked.status, 403);
    assert.equal(locked.body.error.code, 'EDITORIAL_LOCKED');

    const manualUnlock = await handleGetEditorial(reqWith('GET'), { slug: 'balanced-brackets', unlock: '1' }, { bff: devBff });
    assert.equal(manualUnlock.status, 200);
    assert.equal(manualUnlock.body.unlockedBySubmission, false);
    assert.ok(manualUnlock.body.editorialEn.length > 0);

    await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }),
      { bff: devBff, skipJudge: true }
    );
    const unlocked = await handleGetEditorial(reqWith('GET'), { slug: 'balanced-brackets' }, { bff: devBff });
    assert.equal(unlocked.status, 200);
    assert.equal(unlocked.body.unlockedBySubmission, true);
  });

  it('fails closed with non-penalizing IE in production when JUDGE_SERVICE_URL is absent', async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevJudgeUrl = process.env.JUDGE_SERVICE_URL;
    const prevEncKey = process.env.SESSION_ENCRYPTION_KEY;
    const testKey = 'a'.repeat(64);
    process.env.NODE_ENV = 'production';
    process.env.SESSION_ENCRYPTION_KEY = testKey;
    delete process.env.JUDGE_SERVICE_URL;
    try {
      const store = new MemorySessionStore({ encryptionKey: testKey });
      const sid = 'prod-test-sid-0123456789';
      await store.upsertSession({
        sid,
        userId: 'prod-user-uuid-1',
        payload: {
          user: { id: 'prod-user-uuid-1', email: 'prod@sim.edu', displayName: 'Prod User' },
          accessToken: 'real-looking-access-token',
          refreshToken: 'real-looking-refresh-token',
          accessExpiresAtMs: Date.now() + 60 * 60 * 1000,
        },
        expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      });
      const cookie = buildSessionCookie(sid, { isProd: true }).split(';')[0];
      assert.match(cookie, /^__Host-simular_sid=/);

      const prodBff = {
        configured: true,
        authEnabled: true,
        accountFirst: true,
        authMode: 'supabase',
        isProd: true,
        sessionStore: store,
        nowFn: Date.now,
      };
      const res = await handleCreateSubmission(
        reqWith('POST', cookie),
        JSON.stringify({ slug: 'balanced-brackets', sourceCode: 'def solve(x): return True' }),
        { bff: prodBff }
      );
      assert.equal(res.status, 200);
      assert.equal(res.body.submission.verdict, 'IE');
      assert.equal(res.body.submission.productionIsolated, false);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevJudgeUrl === undefined) delete process.env.JUDGE_SERVICE_URL;
      else process.env.JUDGE_SERVICE_URL = prevJudgeUrl;
      if (prevEncKey === undefined) delete process.env.SESSION_ENCRYPTION_KEY;
      else process.env.SESSION_ENCRYPTION_KEY = prevEncKey;
    }
  });
});
