import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { resolveMisconception } from '../src/data/misconceptionRegistry.js';
import {
  PRACTICE_FAMILIES,
  generatePracticeSession,
} from '../src/engine/practiceGenerator.js';
import {
  clampQuestionIndex,
  gradePracticeSession,
  stepQuestionIndex,
  tickCountdown,
} from '../src/engine/practiceSessionUtils.js';
import {
  recordMistake,
  recordRemediationSuccess,
} from '../src/utils/mistakeTracker.js';
import {
  MASTERY_MIN_ACCURACY_PCT,
  MASTERY_MIN_DIFFICULTIES,
  MASTERY_MIN_DISTINCT_CORRECT,
  evaluateConceptMastery,
  getPracticeSummary,
  recordPracticeSession,
  recordQuestionEvidence,
} from '../src/utils/practiceHistory.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('Wave 3A.1 practice edge cases & honest mastery rules', () => {
  beforeEach(() => {
    globalThis.window = { localStorage: createMemoryStorage() };
  });

  it('handles exam timer expiration and automatic timeout grading', () => {
    assert.deepEqual(tickCountdown(5), { nextSeconds: 4, expired: false });
    assert.deepEqual(tickCountdown(1), { nextSeconds: 0, expired: true });
    assert.deepEqual(tickCountdown(0), { nextSeconds: 0, expired: true });

    const session = generatePracticeSession({
      count: 5,
      seed: 'TIMEOUT-TEST',
      mode: 'exam',
      difficulty: 'exam',
    });
    const partial = {
      [session.questions[0].id]: session.questions[0].correctOptionId,
    };
    const graded = gradePracticeSession(session, partial, {
      elapsedSec: 300,
      timedOut: true,
    });
    assert.equal(graded.timedOut, true);
    assert.equal(graded.correct, 1);
    assert.equal(graded.answeredCount, 1);
    assert.equal(graded.unansweredCount, 4);
    assert.equal(graded.total, 5);
    assert.equal(graded.accuracyPct, 20);
  });

  it('grades unanswered questions accurately without inventing selections', () => {
    const session = generatePracticeSession({
      count: 5,
      seed: 'SKIP-TEST',
      mode: 'exam',
      difficulty: 'foundations',
    });
    const graded = gradePracticeSession(session, {}, { elapsedSec: 12 });
    assert.equal(graded.correct, 0);
    assert.equal(graded.answeredCount, 0);
    assert.equal(graded.unansweredCount, 5);
    assert.equal(graded.accuracyPct, 0);
    assert.ok(graded.questionOutcomes.every((o) => o.answered === false && o.chosenOptionId === null));
  });

  it('clamps non-linear navigation between exam questions safely', () => {
    assert.equal(clampQuestionIndex(-3, 5), 0);
    assert.equal(clampQuestionIndex(2, 5), 2);
    assert.equal(clampQuestionIndex(99, 5), 4);
    assert.equal(stepQuestionIndex(0, -1, 5), 0);
    assert.equal(stepQuestionIndex(0, 3, 5), 3);
    assert.equal(stepQuestionIndex(3, -1, 5), 2);
    assert.equal(stepQuestionIndex(4, 1, 5), 4);
  });

  it('prevents repeated submission of the same question from inflating mastery or resolving a mistake', () => {
    const qSession = generatePracticeSession({
      mistakeCode: 'PRAC_STACK_LIFO_ORDER',
      count: 2,
      seed: 'REPEAT-SEED',
      difficulty: 'exam',
      mode: 'guided',
    });
    const q0 = qSession.questions[0];

    // Mistake resolution must ignore duplicate evidenceKey (same question ID)
    let mistakes = recordMistake([], { code: 'PRAC_STACK_LIFO_ORDER' }, { eventKey: 'm1' });
    mistakes = recordRemediationSuccess(mistakes, {
      code: q0.mistakeCode,
      conceptKey: q0.conceptKey,
      eventKey: 'evt-a',
      evidenceKey: q0.id,
      seed: q0.seed,
    });
    assert.equal(mistakes[0].status, 'improving');
    assert.equal(mistakes[0].consecutiveCorrect, 1);

    mistakes = recordRemediationSuccess(mistakes, {
      code: q0.mistakeCode,
      conceptKey: q0.conceptKey,
      eventKey: 'evt-b', // different eventKey, SAME question ID!
      evidenceKey: q0.id,
      seed: q0.seed,
    });
    assert.equal(mistakes[0].status, 'improving');
    assert.equal(mistakes[0].consecutiveCorrect, 1);
    assert.equal(mistakes[0].evidenceKeys.length, 1);

    // Concept Mastery must ignore repeated questionId
    recordQuestionEvidence({
      questionId: q0.id,
      family: q0.family,
      difficulty: q0.difficulty,
      seed: q0.seed,
      answered: true,
      isCorrect: true,
    });
    recordQuestionEvidence({
      questionId: q0.id,
      family: q0.family,
      difficulty: q0.difficulty,
      seed: q0.seed,
      answered: true,
      isCorrect: true,
    });
    const summary = getPracticeSummary();
    assert.equal(summary.conceptMastery['stack-trace'].distinctCorrect, 1);
    assert.equal(summary.conceptMastery['stack-trace'].distinctAttempted, 1);

    // Duplicate sessionId ignored in recordPracticeSession
    const graded = gradePracticeSession(qSession, { [q0.id]: q0.correctOptionId }, { elapsedSec: 15 });
    recordPracticeSession(graded);
    recordPracticeSession(graded);
    assert.equal(getPracticeSummary().sessionsCount, 1);
  });

  it('produces identical sessions for same seed and different questions for different seeds', () => {
    for (const fam of PRACTICE_FAMILIES) {
      const a1 = generatePracticeSession({ topics: [fam.id], count: 4, seed: 'SAME-SEED-99', difficulty: 'exam' });
      const a2 = generatePracticeSession({ topics: [fam.id], count: 4, seed: 'SAME-SEED-99', difficulty: 'exam' });
      assert.deepEqual(a1, a2);

      const b = generatePracticeSession({ topics: [fam.id], count: 4, seed: 'DIFF-SEED-77', difficulty: 'exam' });
      assert.notDeepEqual(
        a1.questions.map((q) => q.promptEn),
        b.questions.map((q) => q.promptEn),
        `Expected different prompts across seeds for ${fam.id}`
      );
    }
  });

  it('targets exact misconception family and conceptKey cleanly', () => {
    const code = 'CHECKPOINT_QMC-3';
    const meta = resolveMisconception(code);
    const session = generatePracticeSession({
      mistakeCode: code,
      count: 3,
      seed: 'TARGET-QMC3',
      difficulty: 'exam',
    });
    assert.equal(session.mistakeCode, code);
    assert.ok(session.questions.every((q) => q.family === meta.practiceFamily));
    assert.ok(session.questions.every((q) => q.conceptKey === meta.conceptKey));
  });

  it('never claims Concept Mastery after only 2 correct answers, 1 difficulty, or < 80% accuracy', () => {
    assert.equal(MASTERY_MIN_DISTINCT_CORRECT, 4);
    assert.equal(MASTERY_MIN_DIFFICULTIES, 2);
    assert.equal(MASTERY_MIN_ACCURACY_PCT, 80);

    // 2 distinct correct across 2 difficulties -> developing, NOT mastered
    const twoCorrect = evaluateConceptMastery({
      distinctCorrectKeys: ['q1', 'q2'],
      distinctAttemptedKeys: ['q1', 'q2'],
      difficultiesCorrect: ['foundations', 'exam'],
      distinctSeedsCorrect: ['s1', 's2'],
    });
    assert.equal(twoCorrect.isMastered, false);
    assert.equal(twoCorrect.status, 'developing');

    // 4 distinct correct but only 1 difficulty -> NOT mastered
    const oneDiff = evaluateConceptMastery({
      distinctCorrectKeys: ['q1', 'q2', 'q3', 'q4'],
      distinctAttemptedKeys: ['q1', 'q2', 'q3', 'q4'],
      difficultiesCorrect: ['exam'],
      distinctSeedsCorrect: ['s1', 's2', 's3', 's4'],
    });
    assert.equal(oneDiff.isMastered, false);
    assert.equal(oneDiff.remainingDifficulties, 1);

    // 4 distinct correct across 2 difficulties, 6 total attempts (67% accuracy) -> NOT mastered
    const lowAcc = evaluateConceptMastery({
      distinctCorrectKeys: ['q1', 'q2', 'q3', 'q4'],
      distinctAttemptedKeys: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'],
      difficultiesCorrect: ['foundations', 'exam'],
      distinctSeedsCorrect: ['s1', 's2', 's3', 's4'],
    });
    assert.equal(lowAcc.isMastered, false);
    assert.equal(lowAcc.accuracyPct, 67);

    // 4 distinct correct across 2 difficulties, 5 attempts (80% accuracy) -> MASTERED
    const mastered = evaluateConceptMastery({
      distinctCorrectKeys: ['q1', 'q2', 'q3', 'q4'],
      distinctAttemptedKeys: ['q1', 'q2', 'q3', 'q4', 'q5'],
      difficultiesCorrect: ['foundations', 'exam'],
      distinctSeedsCorrect: ['s1', 's2', 's3', 's4'],
    });
    assert.equal(mastered.isMastered, true);
    assert.equal(mastered.status, 'mastered');
    assert.equal(mastered.accuracyPct, 80);
  });
});
