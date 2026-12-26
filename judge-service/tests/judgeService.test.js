import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateArenaSubmission, selectJudgeRuntime } from '../src/judgeEngine.js';
import { JudgeQueue } from '../src/judgeQueue.js';

describe('Separate Hidden-Test Judge Service', () => {
  it('fails closed in production when gVisor (runsc) is unavailable', () => {
    const choice = selectJudgeRuntime({
      probeResult: { dockerAvailable: true, osType: 'linux', hasGvisor: false, runtimes: ['runc'] },
      nodeEnv: 'production',
    });
    assert.equal(choice.ok, false);
    assert.equal(choice.errorCode, 'JUDGE_GVISOR_UNAVAILABLE');
    assert.equal(choice.productionIsolated, false);

    const gvisorChoice = selectJudgeRuntime({
      probeResult: { dockerAvailable: true, osType: 'linux', hasGvisor: true, runtimes: ['runc', 'runsc'] },
      nodeEnv: 'production',
    });
    assert.equal(gvisorChoice.ok, true);
    assert.equal(gvisorChoice.executionIsolation, 'container-gvisor');
    assert.equal(gvisorChoice.productionIsolated, true);
  });

  it('produces real AC, WA (without leaking hidden tests), RE, and TLE verdicts via Python 3', async () => {
    const probeNoDocker = () => ({ dockerAvailable: false, osType: null, hasGvisor: false, runtimes: [] });

    // AC
    const ac = await evaluateArenaSubmission({
      slug: 'balanced-brackets',
      sourceCode: `def solve(raw_input):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in raw_input:
        if ch in '([{':
            stack.append(ch)
        elif ch in ')]}':
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0
`,
      nodeEnv: 'test',
      requireContainer: false,
      probeFn: probeNoDocker,
    });
    assert.equal(ac.verdict, 'AC');
    assert.equal(ac.passedCount, ac.totalCount);
    assert.equal(ac.executionIsolation, 'local-dev-subprocess-unisolated');
    assert.equal(ac.productionIsolated, false);

    // WA — must NEVER leak hidden test inputs or expected outputs!
    const wa = await evaluateArenaSubmission({
      slug: 'balanced-brackets',
      sourceCode: `def solve(raw_input):\n    return True\n`,
      nodeEnv: 'test',
      requireContainer: false,
      probeFn: probeNoDocker,
    });
    assert.equal(wa.verdict, 'WA');
    assert.equal(wa.passedCount < wa.totalCount, true);
    assert.equal('expected' in wa, false);
    assert.equal('input' in wa, false);
    assert.equal(JSON.stringify(wa).includes('([)]'), false);

    // RE
    const re = await evaluateArenaSubmission({
      slug: 'balanced-brackets',
      sourceCode: `def solve(raw_input):\n    return 1 / 0\n`,
      nodeEnv: 'test',
      requireContainer: false,
      probeFn: probeNoDocker,
    });
    assert.equal(re.verdict, 'RE');

    // TLE
    const tle = await evaluateArenaSubmission({
      slug: 'balanced-brackets',
      sourceCode: `def solve(raw_input):\n    while True:\n        pass\n`,
      timeLimitMs: 500,
      nodeEnv: 'test',
      requireContainer: false,
      probeFn: probeNoDocker,
    });
    assert.equal(tle.verdict, 'TLE');
  });

  it('scrubs host environment secrets from untrusted student child process', async () => {
    process.env.SUPER_SECRET_TEST_GEMINI_KEY = 'DO_NOT_LEAK_ME_12345';
    try {
      const res = await evaluateArenaSubmission({
        slug: 'ram-address-layout',
        sourceCode: `import os
def solve(raw_input):
    if os.environ.get("SUPER_SECRET_TEST_GEMINI_KEY"):
        return "LEAKED"
    base_hex, size_s, idx_s = [p.strip() for p in raw_input.split(",")]
    return f"0x{int(base_hex, 16) + int(size_s) * int(idx_s):04X}"
`,
        nodeEnv: 'test',
        requireContainer: false,
        probeFn: () => ({ dockerAvailable: false, osType: null, hasGvisor: false, runtimes: [] }),
      });
      assert.equal(res.verdict, 'AC');
    } finally {
      delete process.env.SUPER_SECRET_TEST_GEMINI_KEY;
    }
  });

  it('rejects submissions when bounded judge queue is full', async () => {
    let release;
    const gate = new Promise((r) => { release = r; });
    const queue = new JudgeQueue({
      maxQueueDepth: 1,
      evaluator: async () => {
        await gate;
        return { verdict: 'AC', passedCount: 1, totalCount: 1 };
      },
    });
    const p1 = queue.enqueue({ slug: 'balanced-brackets', sourceCode: 'pass' }); // running
    const p2 = queue.enqueue({ slug: 'balanced-brackets', sourceCode: 'pass' }); // queued (fills maxQueueDepth=1)
    const p3 = await queue.enqueue({ slug: 'balanced-brackets', sourceCode: 'pass' }); // rejected
    assert.equal(p3.ok, false);
    assert.equal(p3.errorCode, 'JUDGE_QUEUE_FULL');
    release();
    await Promise.all([p1, p2]);
  });
});
