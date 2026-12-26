import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  countQueueLazySlots,
  countStackLazySlots,
  createQueueMemory,
  createStackMemory,
  memClearQueueLoitering,
  memClearStackLoitering,
  memDequeueQueue,
  memEnqueueQueue,
  memPopStack,
  memPushStack,
  parseWorkspaceCommands,
} from '../src/engine/workspaceMemory.js';

describe('workspaceMemory', () => {
  it('supports dynamic stack growth, lazy pop, and loitering cleanup', () => {
    let mem = createStackMemory([10, 20], { backing: 'dynamic', capacity: 4, elemBytes: 4 });
    const push1 = memPushStack(mem, [10, 20], [30, 40]);
    assert.equal(push1.ok, true);
    mem = push1.mem;
    assert.equal(mem.capacity, 4);

    // Trigger resize beyond capacity 4
    const push2 = memPushStack(mem, [10, 20, 30, 40], [50]);
    assert.equal(push2.ok, true);
    mem = push2.mem;
    assert.ok(mem.capacity > 4);
    assert.ok(mem.copies >= 4);

    // Pop leaves stale/loitering value until cleared
    mem = memPopStack(mem, 5);
    assert.equal(countStackLazySlots(mem, 4), 1);

    mem = memClearStackLoitering(mem, 4);
    assert.equal(countStackLazySlots(mem, 4), 0);
  });

  it('prevents fixed-capacity stack overflow (clamped min 3)', () => {
    const mem = createStackMemory([1, 2, 3], { backing: 'fixed', fixedCapacity: 3 });
    assert.equal(mem.fixedCapacity, 3);
    const after = memPushStack(mem, [1, 2, 3], [4]);
    assert.equal(after.ok, false);
    assert.match(after.error, /Overflow/i);
  });

  it('supports circular queue wraparound, dequeue, and loitering cleanup', () => {
    let mem = createQueueMemory([10, 20, 30, 40, 50], { backing: 'circular' });
    assert.equal(mem.capacity, 6);
    mem = memDequeueQueue(mem); // removes 10 -> frontIdx=1, count=4, 1 lazy slot
    assert.equal(mem.count, 4);
    assert.equal(mem.frontIdx, 1);
    assert.equal(countQueueLazySlots(mem), 1);

    mem = memEnqueueQueue(mem, [60, 70]); // fills slot 5 then wraps to slot 0!
    assert.equal(mem.count, 6);
    assert.equal(mem.slots[0], 70);

    mem = memDequeueQueue(mem);
    assert.equal(countQueueLazySlots(mem), 1);
    mem = memClearQueueLoitering(mem);
    assert.equal(countQueueLazySlots(mem), 0);
  });

  it('parses workspace command bar scripts cleanly', () => {
    const res = parseWorkspaceCommands('push 10\npop\npeek\nis_empty', 'stack');
    assert.equal(res.ok, true);
    assert.equal(res.commands.length, 4);
    assert.equal(res.commands[0].type, 'push');
    assert.deepEqual(res.commands[0].value, [10]);
    assert.equal(res.commands[1].type, 'pop');

    const bad = parseWorkspaceCommands('invalid_op 123', 'stack');
    assert.equal(bad.ok, false);
    assert.ok(Boolean(bad.errorEn));
  });
});
