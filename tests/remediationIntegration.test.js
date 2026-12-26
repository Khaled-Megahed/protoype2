import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MISCONCEPTION_REGISTRY, resolveMisconception } from '../src/data/misconceptionRegistry.js';
import { buildProgressSummary } from '../src/engine/aiGuideEngine.js';
import { generatePracticeSession } from '../src/engine/practiceGenerator.js';
import {
  recordMistake,
  recordRemediationSuccess,
  summarizeMistakes,
} from '../src/utils/mistakeTracker.js';
import {
  getPracticeSummary,
  recordPracticeSession,
} from '../src/utils/practiceHistory.js';
import { buildAppSearch, parseAppLocation } from '../src/utils/urlRouter.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('Wave 3A remediation loop integration', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: createMemoryStorage() };
  });

  it('completes Diagnose -> Review URL -> Targeted Practice -> Improving -> Resolved -> Simo summary', () => {
    // 1. Diagnose an initial mistake
    let mistakes = [];
    const targetCode = 'PRAC_STACK_PEEK_POP';
    const meta = resolveMisconception(targetCode);
    mistakes = recordMistake(
      mistakes,
      { code: targetCode, title: meta.titleAr, detail: meta.detailAr },
      { now: '2026-12-24T01:00:00.000Z', eventKey: 'diag-1' }
    );
    assert.equal(mistakes.length, 1);
    assert.equal(mistakes[0].status, 'active');
    assert.equal(mistakes[0].count, 1);

    // 2. Verify Review Lesson deep link round-trips cleanly
    assert.ok(meta.trackId);
    const reviewSearch = buildAppSearch({
      view: 'explore',
      lesson: meta.trackId,
      sub: meta.subLessonId || null,
      lang: 'ar',
    });
    const parsedReview = parseAppLocation(reviewSearch);
    assert.equal(parsedReview.lesson, meta.trackId);
    assert.equal(parsedReview.sub, meta.subLessonId || null);

    // 3. Launch targeted practice session for this exact misconception
    const session = generatePracticeSession({
      mistakeCode: targetCode,
      count: 3,
      seed: 'REMEDIATE-42',
      difficulty: 'exam',
      mode: 'guided',
    });
    assert.equal(session.questions.length, 3);
    assert.ok(session.questions.every((q) => q.mistakeCode === targetCode));

    // Verify deterministic replay with identical seed
    const replay = generatePracticeSession({
      mistakeCode: targetCode,
      count: 3,
      seed: 'REMEDIATE-42',
      difficulty: 'exam',
      mode: 'guided',
    });
    assert.deepEqual(
      replay.questions.map((q) => q.correctOptionId),
      session.questions.map((q) => q.correctOptionId)
    );

    // 4. First targeted correct answer -> improving (1/2)
    const q1 = session.questions[0];
    mistakes = recordRemediationSuccess(mistakes, {
      code: q1.mistakeCode,
      conceptKey: q1.conceptKey,
      points: 1,
      now: '2026-12-24T01:05:00.000Z',
      eventKey: `prac-${session.sessionId}-${q1.id}`,
    });
    assert.equal(mistakes[0].status, 'improving');
    assert.equal(mistakes[0].consecutiveCorrect, 1);

    // Duplicate eventKey must not advance status twice
    mistakes = recordRemediationSuccess(mistakes, {
      code: q1.mistakeCode,
      conceptKey: q1.conceptKey,
      points: 1,
      now: '2026-12-24T01:05:01.000Z',
      eventKey: `prac-${session.sessionId}-${q1.id}`,
    });
    assert.equal(mistakes[0].status, 'improving');
    assert.equal(mistakes[0].consecutiveCorrect, 1);

    // 5. Second targeted correct answer -> resolved (2/2)
    const q2 = session.questions[1];
    mistakes = recordRemediationSuccess(mistakes, {
      code: q2.mistakeCode,
      conceptKey: q2.conceptKey,
      points: 1,
      now: '2026-12-24T01:06:00.000Z',
      eventKey: `prac-${session.sessionId}-${q2.id}`,
    });
    assert.equal(mistakes[0].status, 'resolved');
    assert.equal(mistakes[0].consecutiveCorrect, 2);

    // 6. Persist practice session (with idempotency check)
    const summaryPayload = {
      sessionId: session.sessionId,
      seed: session.seed,
      mode: 'guided',
      difficulty: 'exam',
      mistakeCode: targetCode,
      correct: 3,
      total: 3,
      elapsedSec: 42,
      completedAt: '2026-12-24T01:07:00.000Z',
      familyBreakdown: { 'stack-trace': { correct: 3, total: 3 } },
    };
    recordPracticeSession(summaryPayload);
    recordPracticeSession(summaryPayload); // duplicate ignored
    const practiceSummary = getPracticeSummary();
    assert.equal(practiceSummary.sessionsCount, 1);
    assert.equal(practiceSummary.totalAnswered, 3);
    assert.equal(practiceSummary.accuracyPct, 100);

    // 7. Simo cross-track progress summary reflects practice + resolved mistake
    const mistakeSummary = summarizeMistakes(mistakes);
    const simoTextAr = buildProgressSummary(
      {
        tracksSummary: {
          totalCompleted: 10,
          totalLessons: 62,
          dsIntro: { completed: 2, total: 6, pct: 33 },
          stack: { completed: 5, total: 15, pct: 33 },
          queue: { completed: 3, total: 15, pct: 20 },
          algoIntro: { completed: 0, total: 6, pct: 0 },
          linearSearch: { completed: 0, total: 8, pct: 0 },
          binarySearch: { completed: 0, total: 12, pct: 0 },
          cpuVisited: true,
        },
        mistakeSummary,
        practiceSummary,
        predictionsCorrect: 3,
        predictionsTotal: 4,
      },
      'ar'
    );
    assert.match(simoTextAr, /10 \/ 62/);
    assert.match(simoTextAr, /100%/);
    assert.match(simoTextAr, /CPU Scheduling/);
  });

  it('reactivates a mistake if a student misses it again after improving', () => {
    let mistakes = recordMistake([], { code: 'PRAC_QUEUE_FIFO_ORDER' }, { eventKey: 'e1' });
    mistakes = recordRemediationSuccess(mistakes, { code: 'PRAC_QUEUE_FIFO_ORDER', eventKey: 'r1' });
    assert.equal(mistakes[0].status, 'improving');

    mistakes = recordMistake(mistakes, { code: 'PRAC_QUEUE_FIFO_ORDER' }, { eventKey: 'e2' });
    assert.equal(mistakes[0].status, 'active');
    assert.equal(mistakes[0].count, 2);
    assert.equal(mistakes[0].consecutiveCorrect, 0);
  });

  it('resolves 100% of drillable MISCONCEPTION_REGISTRY entries in 2 targeted correct answers', () => {
    const drillable = Object.values(MISCONCEPTION_REGISTRY).filter((entry) => Boolean(entry.practiceFamily));
    assert.ok(drillable.length > 0);

    for (const entry of drillable) {
      let mistakes = recordMistake(
        [],
        { code: entry.code, title: entry.titleAr, detail: entry.detailAr },
        { now: '2026-12-24T02:00:00.000Z', eventKey: `seed-${entry.code}` }
      );
      assert.equal(mistakes[0].status, 'active', `Expected active for ${entry.code}`);

      const session = generatePracticeSession({
        mistakeCode: entry.code,
        count: 2,
        seed: `DRILL-${entry.code}`,
        difficulty: 'exam',
        mode: 'guided',
      });
      assert.equal(session.questions.length, 2, `Expected 2 questions for ${entry.code}`);

      const q1 = session.questions[0];
      mistakes = recordRemediationSuccess(mistakes, {
        codes: [q1.mistakeCode, session.mistakeCode].filter(Boolean),
        conceptKey: q1.conceptKey || null,
        points: 1,
        now: '2026-12-24T02:01:00.000Z',
        eventKey: `prac-${session.sessionId}-${q1.id}`,
      });
      assert.equal(mistakes[0].status, 'improving', `Expected improving after 1st correct for ${entry.code}`);
      assert.equal(mistakes[0].consecutiveCorrect, 1);

      const q2 = session.questions[1];
      mistakes = recordRemediationSuccess(mistakes, {
        codes: [q2.mistakeCode, session.mistakeCode].filter(Boolean),
        conceptKey: q2.conceptKey || null,
        points: 1,
        now: '2026-12-24T02:02:00.000Z',
        eventKey: `prac-${session.sessionId}-${q2.id}`,
      });
      assert.equal(mistakes[0].status, 'resolved', `Expected resolved after 2nd correct for ${entry.code}`);
      assert.equal(mistakes[0].consecutiveCorrect, 2);
    }
  });
});
