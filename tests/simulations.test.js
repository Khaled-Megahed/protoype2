import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateBinarySearchSteps,
  generateCpuSchedulingSteps,
  generateLinearSearchSteps,
  generateRandomIntArray,
  isArraySortedAsc,
  MAX_WORKSTATION_ARRAY_LEN,
  parseNumberList,
} from '../src/engine/simulations.js';

describe('simulations engine', () => {
  it('parses valid number lists and enforces ceiling', () => {
    const parsed = parseNumberList('10, 20, 30, -5');
    assert.equal(parsed.ok, true);
    assert.deepEqual(parsed.values, [10, 20, 30, -5]);

    const invalid = parseNumberList('10, abc');
    assert.equal(invalid.ok, false);

    const empty = parseNumberList('');
    assert.equal(empty.ok, false);
    assert.deepEqual(empty.values, []);
    assert.equal(MAX_WORKSTATION_ARRAY_LEN, 100000);
  });

  it('generates unique sorted/unsorted random arrays accurately', () => {
    const sorted = generateRandomIntArray(200, { sorted: true });
    assert.equal(sorted.length, 200);
    assert.equal(isArraySortedAsc(sorted), true);
    assert.equal(new Set(sorted).size, 200);

    const unsorted = generateRandomIntArray(100, { sorted: false });
    assert.equal(unsorted.length, 100);
    assert.equal(new Set(unsorted).size, 100);
  });

  it('handles Linear Search for small, empty, and lazy large arrays', () => {
    const empty = generateLinearSearchSteps([], 5);
    assert.equal(empty.foundIndex, -1);

    const small = generateLinearSearchSteps([4, 9, 2, 7], 2);
    assert.equal(small.foundIndex, 2);
    assert.equal(small.totalComparisons, 3);
    assert.equal(small.steps.length, 3);

    const arr = Array.from({ length: 5000 }, (_, i) => i * 2);
    const large = generateLinearSearchSteps(arr, 4000);
    assert.equal(large.foundIndex, 2000);
    assert.equal(large.steps.length, 0); // lazy zero-copy mode above 200
    const finalEvt = large.getStep(large.totalSteps);
    assert.equal(finalEvt.op, 'found');
    assert.equal(finalEvt.foundIndex, 2000);
    assert.equal(finalEvt.metrics.comparisons, 2001);
  });

  it('handles Binary Search sorted/unsorted auto-sort and O(log n) lazy scaling', () => {
    const unsorted = generateBinarySearchSteps([30, 10, 20], 20);
    assert.equal(unsorted.wasAlreadySorted, false);
    assert.deepEqual(unsorted.sortedArray, [10, 20, 30]);
    assert.equal(unsorted.foundIndex, 1);

    const arr = Array.from({ length: 10000 }, (_, i) => i * 3);
    const large = generateBinarySearchSteps(arr, arr[7200]);
    assert.equal(large.wasAlreadySorted, true);
    assert.equal(large.foundIndex, 7200);
    assert.ok(large.totalComparisons <= 14, `expected <= 14 comparisons, got ${large.totalComparisons}`);
    const last = large.getStep(large.totalSteps);
    assert.equal(last.op, 'found');
    assert.equal(last.foundIndex, 7200);
  });

  it('computes FCFS and Round Robin CPU scheduling metrics consistently', () => {
    const processes = [
      { id: 'P1', burst: 5 },
      { id: 'P2', burst: 3 },
      { id: 'P3', burst: 2 },
    ];
    const fcfs = generateCpuSchedulingSteps({ algorithm: 'fcfs', processes });
    assert.equal(fcfs.totalBurst, 10);
    const fcfsLast = fcfs.steps[fcfs.steps.length - 1];
    assert.equal(fcfsLast.currentTime, 10);
    assert.equal(fcfsLast.metrics.contextSwitches, 2);

    const rr = generateCpuSchedulingSteps({ algorithm: 'rr', processes, quantum: 2 });
    assert.equal(rr.totalBurst, 10);
    const rrLast = rr.steps[rr.steps.length - 1];
    assert.equal(rrLast.currentTime, 10);
    assert.ok(rrLast.metrics.contextSwitches >= fcfsLast.metrics.contextSwitches);
  });
});
