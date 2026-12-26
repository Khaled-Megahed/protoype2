import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_PRACTICE_SESSIONS,
  PRACTICE_STORAGE_KEY,
  clearPracticeHistory,
  getPracticeSummary,
  loadPracticeHistory,
  recordPracticeSession,
} from '../src/utils/practiceHistory.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('practiceHistory persistence & safety', () => {
  it('recovers cleanly from malformed or corrupt JSON', () => {
    const storage = createMemoryStorage();
    storage.setItem(PRACTICE_STORAGE_KEY, '{broken-json');
    const history = loadPracticeHistory(storage);
    assert.deepEqual(history, { version: 2, sessions: [], familyStats: {}, conceptEvidence: {} });
  });

  it('deduplicates repeated sessionId saves and aggregates familyStats accurately', () => {
    const storage = createMemoryStorage();
    const session = {
      sessionId: 'SIM-1-guided-exam-5-all',
      seed: 'SIM-1',
      mode: 'guided',
      difficulty: 'exam',
      correct: 4,
      total: 5,
      elapsedSec: 95,
      completedAt: '2026-12-24T05:00:00.000Z',
      familyBreakdown: {
        'stack-trace': { correct: 2, total: 2 },
        'queue-trace': { correct: 2, total: 3 },
      },
    };
    recordPracticeSession(session, storage);
    recordPracticeSession(session, storage); // duplicate save must be ignored!

    const summary = getPracticeSummary(storage);
    assert.equal(summary.sessionsCount, 1);
    assert.equal(summary.totalAnswered, 5);
    assert.equal(summary.totalCorrect, 4);
    assert.equal(summary.accuracyPct, 80);
    assert.deepEqual(summary.familyStats['stack-trace'], {
      correct: 2,
      total: 2,
      lastAt: '2026-12-24T05:00:00.000Z',
    });
  });

  it('caps stored sessions to MAX_PRACTICE_SESSIONS and supports clear', () => {
    const storage = createMemoryStorage();
    for (let i = 0; i < MAX_PRACTICE_SESSIONS + 10; i += 1) {
      recordPracticeSession(
        {
          sessionId: `sess-${i}`,
          seed: `S-${i}`,
          mode: 'exam',
          difficulty: 'exam',
          correct: 1,
          total: 1,
          familyBreakdown: { complexity: { correct: 1, total: 1 } },
        },
        storage
      );
    }
    assert.equal(loadPracticeHistory(storage).sessions.length, MAX_PRACTICE_SESSIONS);
    clearPracticeHistory(storage);
    assert.equal(loadPracticeHistory(storage).sessions.length, 0);
  });
});
