import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CODE_TO_CONCEPT_KEY,
  CODE_TO_PRACTICE_FAMILY,
  TRACK_CHALLENGE_CODES,
} from '../src/data/misconceptionIndex.js';
import {
  MISCONCEPTION_REGISTRY,
  getCodesForTrackChallenge,
  getMisconception,
  resolveMisconception,
} from '../src/data/misconceptionRegistry.js';
import { loadTrackConfig } from '../src/data/trackConfigLoader.js';
import { STACK_PREDICT_CHECKPOINTS } from '../src/engine/simulations.js';

const CHECK_TASK_CODES = [
  'EMPTY_STACK_OP',
  'CLOSING_BRACKET_PUSHED',
  'UNCLOSED_OPENING_BRACKETS',
  'BRACKET_MISMATCH',
  'INVALID_RETURN_TYPE',
  'EMPTY_QUEUE_OP',
  'INVALID_QUEUE_RETURN_TYPE',
  'WRONG_ROTATION_ORDER',
  'BS_INFINITE_LOOP',
  'BS_INVALID_RETURN_TYPE',
  'BS_OFF_BY_ONE_SINGLE',
  'LS_BUILTIN_INDEX',
  'LS_INVALID_RETURN_TYPE',
  'LS_EARLY_MINUS_ONE',
];

const TRACK_IDS = ['ds-intro', 'algo-intro', 'stack', 'queue', 'linear-search', 'binary-search'];

describe('misconceptionRegistry completeness & integrity', () => {
  it('maps all 14 checkTask.js diagnostic codes', () => {
    for (const code of CHECK_TASK_CODES) {
      const entry = getMisconception(code);
      assert.ok(entry, `Missing registry entry for ${code}`);
      assert.equal(entry.mappingScope, 'exact');
      assert.ok(entry.practiceFamily, `Missing practiceFamily for ${code}`);
    }
  });

  it('maps all STACK_PREDICT_CHECKPOINTS mistake tags', () => {
    for (const cp of STACK_PREDICT_CHECKPOINTS) {
      const entry = getMisconception(cp.mistakeTag);
      assert.ok(entry, `Missing registry entry for ${cp.mistakeTag}`);
      assert.equal(entry.trackId, 'stack');
      assert.equal(entry.mappingScope, 'exact');
    }
  });

  it('maps every emitted curriculum CHECKPOINT_* tag to an exact existing sub-lesson ID', async () => {
    const trackLessons = new Map();
    for (const id of TRACK_IDS) {
      const cfg = await loadTrackConfig(id);
      trackLessons.set(id, new Set(cfg.lessons.map((l) => l.id)));
      for (const lesson of cfg.lessons) {
        if (!lesson.checkpointId) continue;
        const cp = cfg.checkpoints[lesson.checkpointId];
        const tag = `CHECKPOINT_${cp?.id || lesson.id}`.toUpperCase();
        const entry = getMisconception(tag);
        assert.ok(entry, `Missing checkpoint tag ${tag} in registry`);
        assert.equal(entry.trackId, id, `Wrong trackId for ${tag}`);
        assert.ok(
          trackLessons.get(id).has(entry.subLessonId),
          `Invalid subLessonId "${entry.subLessonId}" for ${tag}`
        );
      }
    }

    // Verify ALL exact entries in registry point to real existing lessons
    for (const [code, entry] of Object.entries(MISCONCEPTION_REGISTRY)) {
      assert.ok(entry.titleAr && entry.titleEn, `Missing bilingual title for ${code}`);
      assert.ok(entry.detailAr && entry.detailEn, `Missing bilingual detail for ${code}`);
      assert.ok(entry.remediationAr && entry.remediationEn, `Missing bilingual remediation for ${code}`);
      assert.ok(entry.conceptKey, `Missing conceptKey for ${code}`);
      if (entry.mappingScope === 'exact') {
        assert.ok(
          trackLessons.get(entry.trackId)?.has(entry.subLessonId),
          `Registry entry ${code} points to nonexistent lesson (${entry.trackId}, ${entry.subLessonId})`
        );
      }
    }
  });

  it('returns unresolved metadata without fabricating destinations for unknown codes', () => {
    const unknown = resolveMisconception('SOME_CUSTOM_UNKNOWN_CODE', {
      title: 'Custom error',
      detail: 'Raw detail',
    });
    assert.equal(unknown.mappingScope, 'unresolved');
    assert.equal(unknown.trackId, null);
    assert.equal(unknown.subLessonId, null);
    assert.equal(unknown.practiceFamily, null);
    assert.equal(unknown.titleAr, 'Custom error');
  });

  it('returns challenge diagnostic codes per track', () => {
    assert.ok(getCodesForTrackChallenge('stack').includes('EMPTY_STACK_OP'));
    assert.ok(getCodesForTrackChallenge('binary-search').includes('BS_INFINITE_LOOP'));
    assert.deepEqual(getCodesForTrackChallenge('ds-intro'), []);
  });

  it('maintains 100% parity between MISCONCEPTION_REGISTRY and lightweight misconceptionIndex.js', () => {
    const regCodes = Object.keys(MISCONCEPTION_REGISTRY).sort();
    assert.deepEqual(Object.keys(CODE_TO_CONCEPT_KEY).sort(), regCodes);
    assert.deepEqual(Object.keys(CODE_TO_PRACTICE_FAMILY).sort(), regCodes);

    for (const [code, entry] of Object.entries(MISCONCEPTION_REGISTRY)) {
      assert.equal(CODE_TO_CONCEPT_KEY[code], entry.conceptKey, `conceptKey drift for ${code}`);
      assert.equal(CODE_TO_PRACTICE_FAMILY[code], entry.practiceFamily, `practiceFamily drift for ${code}`);
    }

    for (const [trackId, codes] of Object.entries(TRACK_CHALLENGE_CODES)) {
      assert.deepEqual(getCodesForTrackChallenge(trackId), [...codes]);
      for (const c of codes) {
        assert.ok(MISCONCEPTION_REGISTRY[c], `Challenge code ${c} missing from registry`);
      }
    }
  });
});
