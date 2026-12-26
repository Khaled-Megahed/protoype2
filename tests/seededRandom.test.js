import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSeededRng, hashSeed } from '../src/engine/seededRandom.js';

describe('seededRandom', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = createSeededRng('SIM-ALPHA1');
    const b = createSeededRng('SIM-ALPHA1');
    for (let i = 0; i < 20; i += 1) {
      assert.equal(a.int(0, 1000), b.int(0, 1000));
    }
    assert.deepEqual(a.uniqueSortedInts(8, 2, 7), b.uniqueSortedInts(8, 2, 7));
  });

  it('produces different sequences for different seeds', () => {
    assert.notEqual(hashSeed('SIM-ONE'), hashSeed('SIM-TWO'));
    const a = createSeededRng('SIM-ONE');
    const b = createSeededRng('SIM-TWO');
    const seqA = Array.from({ length: 10 }, () => a.int(0, 100));
    const seqB = Array.from({ length: 10 }, () => b.int(0, 100));
    assert.notDeepEqual(seqA, seqB);
  });

  it('returns strictly unique sorted and unsorted arrays within bounds', () => {
    const rng = createSeededRng('UNIQUE-TEST');
    const sorted = rng.uniqueSortedInts(12, 5, 6);
    assert.equal(sorted.length, 12);
    assert.equal(new Set(sorted).size, 12);
    for (let i = 1; i < sorted.length; i += 1) {
      assert.ok(sorted[i] > sorted[i - 1]);
    }

    const unsorted = rng.uniqueUnsortedInts(10, 3, 5);
    assert.equal(unsorted.length, 10);
    assert.equal(new Set(unsorted).size, 10);
  });
});
