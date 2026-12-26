import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildProgressSummary } from '../src/engine/aiGuideEngine.js';

describe('buildProgressSummary (cross-track Simo intelligence)', () => {
  it('reports progress across all 6 tracks, practice stats, and recurring mistakes in Arabic', () => {
    const text = buildProgressSummary(
      {
        tracksSummary: {
          totalCompleted: 18,
          totalLessons: 62,
          dsIntro: { completed: 6, total: 6 },
          stack: { completed: 8, total: 15 },
          queue: { completed: 4, total: 15 },
          algoIntro: { completed: 0, total: 6 },
          linearSearch: { completed: 0, total: 8 },
          binarySearch: { completed: 0, total: 12 },
          cpuVisited: true,
        },
        predictionsCorrect: 3,
        predictionsTotal: 4,
        hintCount: 2,
        practiceSummary: {
          sessionsCount: 2,
          totalAnswered: 10,
          totalCorrect: 8,
          accuracyPct: 80,
        },
        mistakeSummary: {
          activeCount: 1,
          improvingCount: 0,
          unresolvedCount: 1,
          resolvedCount: 2,
          topActive: [{ code: 'EMPTY_STACK_OP', title: 'Stack Underflow', count: 3, status: 'active' }],
        },
      },
      'ar'
    );

    assert.ok(text.includes('18 / 62'));
    assert.ok(text.includes('مقدمة هياكل البيانات (6/6)'));
    assert.ok(text.includes('المكدس (Stack) (8/15)'));
    assert.ok(text.includes('الطابور (Queue) (4/15)'));
    assert.ok(text.includes('CPU Scheduling'));
    assert.ok(text.includes('75%'));
    assert.ok(text.includes('80%'));
    assert.ok(text.includes('Stack Underflow'));
    assert.ok(text.includes('3×'));
  });

  it('reports honestly in English when no attempts or mistakes exist yet', () => {
    const text = buildProgressSummary(
      {
        tracksSummary: {
          totalCompleted: 0,
          totalLessons: 62,
          dsIntro: { completed: 0, total: 6 },
          stack: { completed: 0, total: 15 },
          queue: { completed: 0, total: 15 },
          algoIntro: { completed: 0, total: 6 },
          linearSearch: { completed: 0, total: 8 },
          binarySearch: { completed: 0, total: 12 },
          cpuVisited: false,
        },
        predictionsCorrect: 0,
        predictionsTotal: 0,
        hintCount: 0,
        mistakeSummary: {
          activeCount: 0,
          improvingCount: 0,
          unresolvedCount: 0,
          resolvedCount: 0,
          topActive: [],
        },
      },
      'en'
    );

    assert.ok(text.includes('0 / 62'));
    assert.ok(text.includes('No checkpoint questions answered yet'));
    assert.ok(text.includes('No diagnosed mistakes recorded yet'));
  });
});
