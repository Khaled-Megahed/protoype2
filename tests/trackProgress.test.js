import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MAX_MISTAKE_RECORDS } from '../src/utils/mistakeTracker.js';
import {
  getAllTracksSummary,
  getTrackStats,
  loadPersistedPrefs,
  loadPersistedStats,
  savePersistedPrefs,
  savePersistedStats,
  TRACK_META,
} from '../src/utils/trackProgress.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('trackProgress localStorage helpers', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    globalThis.window = { localStorage: storage };
  });

  it('handles corrupted JSON and clamps track stats safely', () => {
    window.localStorage.setItem(TRACK_META.stack.key, '{not-json');
    assert.deepEqual(getTrackStats('stack'), { completed: 0, total: 15, pct: 0 });

    window.localStorage.setItem(
      TRACK_META.stack.key,
      JSON.stringify({ completed: Array.from({ length: 99 }, (_, i) => `s${i}`) })
    );
    assert.deepEqual(getTrackStats('stack'), { completed: 15, total: 15, pct: 100 });
  });

  it('computes accurate aggregate summary across all 6 curriculum tracks (62 lessons)', () => {
    window.localStorage.setItem(TRACK_META['ds-intro'].key, JSON.stringify({ completed: ['1', '2', '3'] }));
    window.localStorage.setItem(TRACK_META.stack.key, JSON.stringify({ completed: ['1', '2'] }));
    const summary = getAllTracksSummary();
    assert.equal(summary.totalLessons, 62);
    assert.equal(summary.totalCompleted, 5);
  });

  it('persists prefs, aggregates duplicate mistakes, and caps at MAX_MISTAKE_RECORDS', () => {
    savePersistedPrefs({ theme: 'dark', lang: 'en' });
    assert.deepEqual(loadPersistedPrefs(), { theme: 'dark', lang: 'en' });

    const manyMistakes = Array.from({ length: MAX_MISTAKE_RECORDS + 15 }, (_, i) => ({
      code: i < 2 ? 'DUP_CODE' : `ERR_${i}`,
    }));
    savePersistedStats({
      activeLessonId: 'queue',
      predictionsCorrect: 4,
      predictionsTotal: 5,
      hintCount: 2,
      diagnosedMistakes: manyMistakes,
      visitedStandalone: ['cpu-scheduling'],
    });
    const loaded = loadPersistedStats();
    assert.equal(loaded.activeLessonId, 'queue');
    assert.equal(loaded.diagnosedMistakes.length, MAX_MISTAKE_RECORDS);
    const dup = loaded.diagnosedMistakes.find((m) => m.code === 'DUP_CODE');
    assert.ok(dup);
    assert.equal(dup.count, 2);
    assert.deepEqual(loaded.visitedStandalone, ['cpu-scheduling']);
  });
});
