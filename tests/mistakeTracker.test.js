import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CONSECUTIVE_REQUIRED_TO_RESOLVE,
  MAX_MISTAKE_RECORDS,
  normalizeMistakeList,
  recordMistake,
  recordMistakeBatch,
  recordRemediationSuccess,
  summarizeMistakes,
} from '../src/utils/mistakeTracker.js';

describe('mistakeTracker aggregation & remediation state machine', () => {
  it('migrates and deduplicates legacy flat records without losing counts', () => {
    const legacy = [
      { code: 'EMPTY_STACK_OP', title: 'Old 1', detail: 'Detail 1' },
      { code: 'empty_stack_op', title: 'Old 2', detail: 'Detail 2' },
      { code: 'LS_EARLY_MINUS_ONE', title: 'Early -1', detail: 'Move outside loop' },
      null,
      { code: '' },
    ];
    const normalized = normalizeMistakeList(legacy, { fallbackNow: '2026-12-01T10:00:00.000Z' });
    assert.equal(normalized.length, 2);

    const stackItem = normalized.find((r) => r.code === 'EMPTY_STACK_OP');
    assert.equal(stackItem.count, 2);
    assert.equal(stackItem.status, 'active');
    assert.equal(stackItem.consecutiveCorrect, 0);
    assert.equal(stackItem.firstSeenAt, '2026-12-01T10:00:00.000Z');
  });

  it('aggregates repeated occurrences and enforces eventKey idempotency', () => {
    let list = recordMistake([], { code: 'BS_INFINITE_LOOP' }, {
      now: '2026-12-01T10:00:00.000Z',
      eventKey: 'evt-1',
    });
    assert.equal(list.length, 1);
    assert.equal(list[0].count, 1);

    // Repeating same eventKey MUST NOT increment count
    list = recordMistake(list, { code: 'BS_INFINITE_LOOP' }, {
      now: '2026-12-01T10:00:01.000Z',
      eventKey: 'evt-1',
    });
    assert.equal(list[0].count, 1);

    // New eventKey increments count and updates lastSeenAt
    list = recordMistake(list, { code: 'BS_INFINITE_LOOP' }, {
      now: '2026-12-01T11:00:00.000Z',
      eventKey: 'evt-2',
    });
    assert.equal(list[0].count, 2);
    assert.equal(list[0].firstSeenAt, '2026-12-01T10:00:00.000Z');
    assert.equal(list[0].lastSeenAt, '2026-12-01T11:00:00.000Z');
  });

  it('transitions active -> improving -> resolved -> active on repeat error', () => {
    assert.equal(CONSECUTIVE_REQUIRED_TO_RESOLVE, 2);
    let list = recordMistake([], { code: 'EMPTY_STACK_OP' }, {
      now: '2026-12-01T10:00:00.000Z',
      eventKey: 'fail-1',
    });
    assert.equal(list[0].status, 'active');

    // First targeted correct answer -> improving
    list = recordRemediationSuccess(list, {
      code: 'EMPTY_STACK_OP',
      points: 1,
      now: '2026-12-01T10:05:00.000Z',
      eventKey: 'pass-1',
    });
    assert.equal(list[0].status, 'improving');
    assert.equal(list[0].consecutiveCorrect, 1);

    // Replaying same remediation eventKey does not resolve prematurely
    list = recordRemediationSuccess(list, {
      code: 'EMPTY_STACK_OP',
      points: 1,
      now: '2026-12-01T10:05:01.000Z',
      eventKey: 'pass-1',
    });
    assert.equal(list[0].status, 'improving');

    // Second consecutive correct answer (matched by conceptKey!) -> resolved
    list = recordRemediationSuccess(list, {
      conceptKey: 'stack-underflow',
      points: 1,
      now: '2026-12-01T10:06:00.000Z',
      eventKey: 'pass-2',
    });
    assert.equal(list[0].status, 'resolved');
    assert.equal(list[0].resolvedAt, '2026-12-01T10:06:00.000Z');

    // New failure reactivates and resets consecutiveCorrect
    list = recordMistake(list, { code: 'EMPTY_STACK_OP' }, {
      now: '2026-12-01T10:10:00.000Z',
      eventKey: 'fail-2',
    });
    assert.equal(list[0].status, 'active');
    assert.equal(list[0].count, 2);
    assert.equal(list[0].consecutiveCorrect, 0);
    assert.equal(list[0].resolvedAt, null);
  });

  it('caps stored records and deduplicates batch emissions', () => {
    const batch = Array.from({ length: 50 }, (_, i) => ({
      code: `CUSTOM_ERR_${i}`,
      title: `Err ${i}`,
    }));
    const list = recordMistakeBatch([], [...batch, batch[0]], {
      now: '2026-12-01T10:00:00.000Z',
      eventKey: 'run-1',
    });
    assert.equal(list.length, MAX_MISTAKE_RECORDS);
    const summary = summarizeMistakes(list);
    assert.equal(summary.activeCount, MAX_MISTAKE_RECORDS);
    assert.equal(summary.resolvedCount, 0);
  });
});
