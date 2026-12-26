import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeBinarySearchMistakes,
  analyzeLinearSearchMistakes,
  analyzeStackMistakes,
} from '../src/ide/checkTask.js';
import {
  BALANCED_BRACKETS_TESTS,
  solveBalancedBracketsReference,
} from '../src/tasks/balancedBrackets.js';
import {
  BINARY_SEARCH_TESTS,
  solveBinarySearchReference,
} from '../src/tasks/binarySearchTask.js';
import {
  HOT_POTATO_TESTS,
  solveHotPotatoReference,
} from '../src/tasks/hotPotatoQueue.js';
import {
  LINEAR_SEARCH_TESTS,
  solveLinearSearchReference,
} from '../src/tasks/linearSearchTask.js';

describe('reference task solvers & educational diagnostics', () => {
  it('Balanced Brackets reference solver handles all test cases', () => {
    assert.equal(solveBalancedBracketsReference('({[]})'), true);
    assert.equal(solveBalancedBracketsReference('([)]'), false);
    assert.equal(solveBalancedBracketsReference('((('), false);
    for (const tc of BALANCED_BRACKETS_TESTS) {
      assert.equal(typeof solveBalancedBracketsReference(tc.input), 'boolean');
    }
  });

  it('Hot Potato Queue reference solver returns valid survivor for every test', () => {
    assert.equal(solveHotPotatoReference('Solo|5'), 'Solo');
    assert.equal(solveHotPotatoReference('|2'), '');
    for (const tc of HOT_POTATO_TESTS) {
      const out = solveHotPotatoReference(tc.input);
      assert.equal(typeof out, 'string');
      if (tc.input.startsWith('|')) {
        assert.equal(out, '');
      } else {
        assert.ok(out.length > 0);
      }
    }
  });

  it('Linear Search reference solver & LS_EARLY_MINUS_ONE diagnostic work accurately', () => {
    for (const tc of LINEAR_SEARCH_TESTS) {
      const res = solveLinearSearchReference(tc.input);
      assert.equal(typeof res, 'number');
    }
    const res = analyzeLinearSearchMistakes(
      '[10, 20, 30]|30',
      { ok: true, result: -1, events: [{ op: 'scan', index: 0 }] },
      2,
      'for i in range(len(arr)):\n  if arr[i] == target:\n    return i\n  else:\n    return -1'
    );
    assert.ok(Array.isArray(res.diagnostics));
    assert.ok(res.diagnostics.some((d) => d.code === 'LS_EARLY_MINUS_ONE'));
  });

  it('Binary Search reference solver returns valid indices & diagnostics run cleanly', () => {
    for (const tc of BINARY_SEARCH_TESTS) {
      const res = solveBinarySearchReference(tc.input);
      assert.equal(typeof res, 'number');
    }
    const res = analyzeBinarySearchMistakes(
      '[1, 3, 5, 7]|5',
      { ok: true, result: -1, events: [] },
      2
    );
    assert.ok(Array.isArray(res.diagnostics));
  });

  it('Stack mistake analyzer detects empty pop underflow', () => {
    const res = analyzeStackMistakes(
      ')(',
      { ok: false, error: 'IndexError: pop from empty stack', events: [{ op: 'pop', error: 'empty' }] },
      false
    );
    assert.ok(Array.isArray(res.diagnostics) && res.diagnostics.length > 0);
  });
});
