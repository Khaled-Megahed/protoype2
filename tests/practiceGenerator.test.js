import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getMisconception } from '../src/data/misconceptionRegistry.js';
import {
  PRACTICE_DIFFICULTIES,
  PRACTICE_FAMILIES,
  findLowerBound,
  generatePracticeSession,
  generateQuestion,
} from '../src/engine/practiceGenerator.js';
import { generateBinarySearchSteps, generateLinearSearchSteps } from '../src/engine/simulations.js';

function assertValidQuestion(q) {
  assert.ok(q.id && typeof q.id === 'string');
  assert.ok(q.seed && typeof q.seed === 'string');
  assert.ok(q.family && typeof q.family === 'string');
  assert.ok(q.conceptKey && typeof q.conceptKey === 'string');
  assert.ok(getMisconception(q.mistakeCode), `Unregistered mistakeCode: ${q.mistakeCode}`);

  // Bilingual non-empty text with zero NaN / undefined leaks
  for (const field of ['promptAr', 'promptEn', 'explanationAr', 'explanationEn']) {
    const text = q[field];
    assert.ok(typeof text === 'string' && text.trim().length > 8, `Bad ${field} on ${q.id}`);
    assert.ok(!/\bNaN\b|\bundefined\b/.test(text), `Leak in ${field} on ${q.id}: ${text}`);
  }
  assert.ok(Array.isArray(q.hintsAr) && q.hintsAr.length >= 2);
  assert.ok(Array.isArray(q.hintsEn) && q.hintsEn.length >= 2);

  // Strictly 4 unique options in both ID and localized label
  assert.equal(q.options.length, 4, `Expected 4 options on ${q.id}`);
  assert.equal(new Set(q.options.map((o) => o.id)).size, 4, `Duplicate option id on ${q.id}`);
  assert.equal(
    new Set(q.options.map((o) => o.labelAr.trim())).size,
    4,
    `Duplicate labelAr on ${q.id}: ${JSON.stringify(q.options)}`
  );
  assert.equal(
    new Set(q.options.map((o) => o.labelEn.trim())).size,
    4,
    `Duplicate labelEn on ${q.id}: ${JSON.stringify(q.options)}`
  );
  assert.ok(
    q.options.some((o) => o.id === q.correctOptionId),
    `correctOptionId missing from options on ${q.id}`
  );
  assert.ok(q.visualProof && q.visualProof.type, `Missing visualProof on ${q.id}`);
}

describe('practiceGenerator deterministic verification', () => {
  it('reproduces identical sessions for the same seed and configuration', () => {
    const s1 = generatePracticeSession({
      difficulty: 'exam',
      count: 10,
      seed: 'REPLAY-42',
      mode: 'exam',
    });
    const s2 = generatePracticeSession({
      difficulty: 'exam',
      count: 10,
      seed: 'REPLAY-42',
      mode: 'exam',
    });
    assert.deepEqual(s1, s2);
  });

  it('passes 500+ seeded fuzz generations per family (3,000+ total questions)', () => {
    const SEEDS_PER_FAMILY = 520;
    for (const fam of PRACTICE_FAMILIES) {
      for (let i = 0; i < SEEDS_PER_FAMILY; i += 1) {
        const diff = PRACTICE_DIFFICULTIES[i % PRACTICE_DIFFICULTIES.length];
        const q = generateQuestion({
          family: fam.id,
          difficulty: diff,
          seed: `FUZZ-${fam.id}-${i}`,
          index: i % 15,
        });
        assertValidQuestion(q);

        // Independent mathematical cross-check on visual proof / engine answers
        if (q.family === 'linear-search-trace') {
          const sim = generateLinearSearchSteps(q.visualProof.array, q.visualProof.target);
          assert.ok(
            q.correctAnswerDisplay === String(sim.foundIndex) ||
              q.correctAnswerDisplay === String(sim.totalComparisons),
            `LS mismatch: got ${q.correctAnswerDisplay}`
          );
        }
        if (q.family === 'binary-search-trace' && q.visualProof.array.length > 0) {
          const arr = q.visualProof.array;
          if (q.mistakeCode === 'CHECKPOINT_BSMC-3') {
            assert.equal(q.correctAnswerDisplay, String(findLowerBound(arr, q.visualProof.target)));
          } else {
            // Standard variants must NEVER have duplicates
            assert.equal(new Set(arr).size, arr.length, 'Standard BS question contained duplicates');
            const sim = generateBinarySearchSteps(arr, q.visualProof.target);
            assert.ok(sim.wasAlreadySorted, 'BS array must be sorted');
          }
        }
        if (q.family === 'memory-address' && q.visualProof.subtype === 'ram-offset') {
          const expectedHex = `0x${(
            q.visualProof.baseAddr +
            q.visualProof.highlightIdx * q.visualProof.elemBytes
          )
            .toString(16)
            .toUpperCase()}`;
          assert.equal(q.correctAnswerDisplay, expectedHex);
        }
        if (q.family === 'memory-address' && q.visualProof.subtype === 'circular-queue') {
          const expectedSlot =
            (q.visualProof.frontIdx + q.visualProof.count) % q.visualProof.capacity;
          assert.equal(q.correctAnswerDisplay, String(expectedSlot));
        }
      }
    }
  });

  it('targets exact family and focus for misconception remediation sessions', () => {
    const s = generatePracticeSession({
      mistakeCode: 'CHECKPOINT_QMC-3',
      count: 3,
      seed: 'TARGET-Q',
    });
    assert.equal(s.questions.length, 3);
    assert.ok(s.questions.every((q) => q.family === 'memory-address'));
    assert.ok(s.questions.every((q) => q.visualProof.subtype === 'circular-queue'));

    const bsDup = generateQuestion({
      family: 'binary-search-trace',
      focus: 'duplicates',
      seed: 'DUP-1',
    });
    assert.equal(bsDup.mistakeCode, 'CHECKPOINT_BSMC-3');
    assert.ok(bsDup.promptEn.toLowerCase().includes('first occurrence'));
  });
});
