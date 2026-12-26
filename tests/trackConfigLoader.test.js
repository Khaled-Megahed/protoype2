import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { getCachedTrackConfig, loadTrackConfig, resolveTrackId } from '../src/data/trackConfigLoader.js';

const TRACKS_WITH_TASKS = ['stack', 'queue', 'linear-search', 'binary-search'];
const INTRO_TRACKS = ['ds-intro', 'algo-intro'];

describe('trackConfigLoader', () => {
  it('resolves known IDs and falls back to stack for unknown IDs', () => {
    assert.equal(resolveTrackId('queue'), 'queue');
    assert.equal(resolveTrackId('linear-search'), 'linear-search');
    assert.equal(resolveTrackId('unknown-track'), 'stack');
  });

  for (const id of [...INTRO_TRACKS, ...TRACKS_WITH_TASKS]) {
    it(`loads track config for "${id}" with required shape and caches it`, async () => {
      const cfg = await loadTrackConfig(id);
      assert.equal(cfg.id, id);
      assert.ok(cfg.storageKey.startsWith('simular:'));
      assert.ok(Array.isArray(cfg.lessons) && cfg.lessons.length > 0);
      assert.ok(Array.isArray(cfg.roadmapTutorialSteps));
      assert.equal(getCachedTrackConfig(id), cfg);

      if (TRACKS_WITH_TASKS.includes(id)) {
        assert.ok(cfg.challengeTask && typeof cfg.challengeTask === 'object');
        assert.ok(cfg.challengeMode);
      } else {
        assert.equal(cfg.challengeTask, null);
        assert.equal(cfg.challengeMode, null);
      }
    });
  }

  it('does not reference outer-scope resolvedTrackId inside LessonStudyViewInner', () => {
    const src = fs.readFileSync('src/views/LessonStudyView.jsx', 'utf8');
    const marker = 'function LessonStudyViewInner(';
    const idx = src.indexOf(marker);
    assert.ok(idx > -1, 'LessonStudyViewInner definition not found');
    const innerSrc = src.slice(idx);
    assert.equal(
      innerSrc.includes('resolvedTrackId'),
      false,
      'LessonStudyViewInner must use curriculum.id instead of outer-scope resolvedTrackId'
    );
  });
});
