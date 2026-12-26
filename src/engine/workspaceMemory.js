/**
 * Deterministic Live Memory Engine & Command Script Parser for Free Workspace.
 * Tracks contiguous RAM buffers (with 2x dynamic growth, fixed-cap overflow,
 * circular queue wrap-around, lazy-deletion ghost cells, GC clearing),
 * scattered Heap linked-list nodes, and exact read/write/copy diffs.
 */

import { formatHexAddress } from '../utils/formatters.js';

const MAX_DYNAMIC_CAPACITY = 32;

function nextHeapAddress(id) {
  return formatHexAddress((0x4a00 + id * 0x1731) & 0xffff);
}

function fitCapacity(len, minCap = 4) {
  let cap = minCap;
  while (cap < len && cap < MAX_DYNAMIC_CAPACITY) {
    cap *= 2;
  }
  return Math.max(cap, len);
}

function parseTokenValue(raw) {
  const s = String(raw ?? '').trim();
  if (/^-?\d+$/.test(s)) return Number(s);
  return s;
}

/* ============================================================================
   STACK MEMORY MODEL (dynamic | fixed | linked)
   ============================================================================ */

export function createStackMemory(initialValues = [10, 20], opts = {}) {
  const backing = ['dynamic', 'fixed', 'linked'].includes(opts.backing) ? opts.backing : 'dynamic';
  const baseAddr = typeof opts.baseAddr === 'number' ? opts.baseAddr : 0x1000;
  const elemBytes = opts.elemBytes === 8 ? 8 : 4;
  const fixedCapacity = Math.max(3, Math.min(12, Number(opts.fixedCapacity) || 6));
  const vals = Array.isArray(initialValues) ? initialValues : [];

  const capacity =
    backing === 'fixed'
      ? Math.max(fixedCapacity, vals.length)
      : fitCapacity(vals.length, 4);

  const slots = Array.from({ length: capacity }, (_, i) => (i < vals.length ? vals[i] : null));

  let nextHeapId = 1;
  // head is TOP (last element of vals)
  const heapNodes = [];
  for (let i = vals.length - 1; i >= 0; i -= 1) {
    heapNodes.push({
      id: nextHeapId,
      val: vals[i],
      addr: nextHeapAddress(nextHeapId),
    });
    nextHeapId += 1;
  }

  return {
    backing,
    baseAddr,
    elemBytes,
    capacity,
    fixedCapacity,
    slots,
    heapNodes,
    nextHeapId,
    reads: 0,
    writes: 0,
    copies: 0,
    lastPulse: { idx: -1, type: '' },
    lastDiffAr: `تهيئة الذاكرة عند Base = ${formatHexAddress(baseAddr)} (${vals.length} عناصر).`,
    lastDiffEn: `Initialized RAM at Base = ${formatHexAddress(baseAddr)} (${vals.length} items).`,
  };
}

export function memPushStack(mem, activeValues, newValues) {
  const incoming = Array.isArray(newValues) ? newValues : [newValues];
  let curLen = activeValues.length;
  let { capacity, baseAddr, slots, heapNodes, nextHeapId, reads, writes, copies } = mem;
  slots = [...slots];
  heapNodes = [...heapNodes];

  const pushed = [];
  let lastIdx = curLen - 1;
  let resizedFrom = null;
  let resizedBase = null;

  for (const val of incoming) {
    if (mem.backing === 'fixed' && curLen >= mem.fixedCapacity) {
      return {
        ok: false,
        error: `Stack Overflow: fixed RAM capacity (${mem.fixedCapacity}) reached.`,
        pushed,
        mem: {
          ...mem,
          slots,
          heapNodes,
          nextHeapId,
          reads,
          writes,
          copies,
          lastPulse: { idx: curLen - 1, type: 'write' },
          lastDiffAr: `Overflow! السعة الثابتة (${mem.fixedCapacity}) ممتلئة عند ${formatHexAddress(baseAddr + mem.fixedCapacity * mem.elemBytes)}.`,
          lastDiffEn: `Overflow! Fixed RAM buffer (${mem.fixedCapacity}) is full — cannot write past ${formatHexAddress(baseAddr + (mem.fixedCapacity - 1) * mem.elemBytes)}.`,
        },
      };
    }

    // Dynamic contiguous RAM growth (2x doubling + relocate + copy)
    if (mem.backing !== 'fixed' && curLen >= capacity && mem.backing === 'dynamic') {
      const oldCap = capacity;
      const oldBase = baseAddr;
      capacity = Math.min(Math.max(oldCap * 2, curLen + 1), MAX_DYNAMIC_CAPACITY);
      if (capacity === oldCap) capacity = curLen + 1;
      baseAddr = (baseAddr + 0x1000) & 0xffff;
      if (baseAddr === 0) baseAddr = 0x1000;
      const grown = Array.from({ length: capacity }, (_, i) => (i < curLen ? activeValues[i] ?? slots[i] : null));
      slots = grown;
      copies += curLen;
      writes += curLen;
      if (resizedFrom === null) {
        resizedFrom = oldCap;
        resizedBase = oldBase;
      }
    } else if (curLen >= slots.length) {
      slots.push(null);
      capacity = slots.length;
    }

    const writeIdx = curLen;
    slots[writeIdx] = val;
    curLen += 1;
    lastIdx = writeIdx;
    writes += 1;

    const addr = nextHeapAddress(nextHeapId);
    heapNodes = [{ id: nextHeapId, val, addr }, ...heapNodes];
    nextHeapId += 1;
    pushed.push(val);
  }

  const writeAddr = formatHexAddress(baseAddr + lastIdx * mem.elemBytes);
  const diffAr =
    mem.backing === 'linked'
      ? `حجز عقدة Heap عند ${heapNodes[0]?.addr} للقيمة ${pushed[pushed.length - 1]} (0 نسخ • head مُحدَّث).`
      : resizedFrom !== null
      ? `توسيع 2×! انتقلت المصفوفة من ${formatHexAddress(resizedBase)} (cap=${resizedFrom}) إلى ${formatHexAddress(baseAddr)} (cap=${capacity}) وكُتبت ${pushed[pushed.length - 1]} عند ${writeAddr}.`
      : `top → ${lastIdx} | كتابة ${pushed[pushed.length - 1]} في RAM[${writeAddr}] (${formatHexAddress(baseAddr)} + ${lastIdx}×${mem.elemBytes}).`;

  const diffEn =
    mem.backing === 'linked'
      ? `Allocated Heap node at ${heapNodes[0]?.addr} for ${pushed[pushed.length - 1]} (0 copies • updated head).`
      : resizedFrom !== null
      ? `2× Resize! Relocated from ${formatHexAddress(resizedBase)} (cap=${resizedFrom}) to ${formatHexAddress(baseAddr)} (cap=${capacity}), wrote ${pushed[pushed.length - 1]} at ${writeAddr}.`
      : `top → ${lastIdx} | Wrote ${pushed[pushed.length - 1]} at RAM[${writeAddr}] (${formatHexAddress(baseAddr)} + ${lastIdx}×${mem.elemBytes}).`;

  return {
    ok: true,
    error: null,
    pushed,
    mem: {
      ...mem,
      baseAddr,
      capacity,
      slots,
      heapNodes,
      nextHeapId,
      reads,
      writes,
      copies,
      lastPulse: { idx: lastIdx, type: 'write' },
      lastDiffAr: diffAr,
      lastDiffEn: diffEn,
    },
  };
}

export function memPopStack(mem, activeLen) {
  if (activeLen <= 0) {
    return {
      ...mem,
      reads: mem.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: 'Underflow! المؤشر top = -1 (لا يوجد عنصر للقراءة أو الحذف).',
      lastDiffEn: 'Underflow! top = -1 (no element to pop from RAM).',
    };
  }

  const popIdx = activeLen - 1;
  const popVal = mem.slots[popIdx];
  const popAddr = formatHexAddress(mem.baseAddr + popIdx * mem.elemBytes);
  const removedNode = mem.heapNodes[0] || null;
  const nextHeapNodes = mem.heapNodes.slice(1);

  const isLinked = mem.backing === 'linked';
  return {
    ...mem,
    // In contiguous arrays we keep slots[popIdx] untouched -> visible LAZY ghost!
    slots: isLinked ? mem.slots.map((v, i) => (i === popIdx ? null : v)) : [...mem.slots],
    heapNodes: nextHeapNodes,
    reads: mem.reads + 1,
    writes: mem.writes + 1,
    lastPulse: { idx: popIdx, type: 'write' },
    lastDiffAr: isLinked
      ? `تحرير العقدة ${removedNode?.addr || ''} (${popVal}) وتحريك head إلى ${nextHeapNodes[0]?.addr || 'None'}.`
      : `حذف كسول: top: ${popIdx} → ${popIdx - 1}. القيمة ${popVal} ما زالت كـ LAZY عند ${popAddr} حتى تُستبدل أو تُمسح!`,
    lastDiffEn: isLinked
      ? `Freed Heap node ${removedNode?.addr || ''} (${popVal}); head → ${nextHeapNodes[0]?.addr || 'None'}.`
      : `Lazy pop: top: ${popIdx} → ${popIdx - 1}. ${popVal} lingers as LAZY at ${popAddr} until overwritten or cleared!`,
  };
}

export function memPeekStack(mem, activeLen) {
  if (activeLen <= 0) {
    return {
      ...mem,
      reads: mem.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: 'Underflow عند peek(): top = -1 (0 كتابات).',
      lastDiffEn: 'Underflow on peek(): top = -1 (0 writes).',
    };
  }

  const topIdx = activeLen - 1;
  const addr = formatHexAddress(mem.baseAddr + topIdx * mem.elemBytes);
  const val = mem.slots[topIdx];
  return {
    ...mem,
    reads: mem.reads + 1,
    lastPulse: { idx: topIdx, type: 'read' },
    lastDiffAr: `قراءة فقط: peek() قرأت ${val} من ${mem.backing === 'linked' ? mem.heapNodes[0]?.addr || addr : addr} (Writes لم تتغيّر!).`,
    lastDiffEn: `Read-only: peek() read ${val} from ${mem.backing === 'linked' ? mem.heapNodes[0]?.addr || addr : addr} (0 writes!).`,
  };
}

export function memClearStackLoitering(mem, activeLen) {
  let cleared = 0;
  const nextSlots = mem.slots.map((val, idx) => {
    if (idx >= activeLen && val !== null) {
      cleared += 1;
      return null;
    }
    return val;
  });
  return {
    ...mem,
    slots: nextSlots,
    writes: mem.writes + cleared,
    lastPulse: { idx: -1, type: '' },
    lastDiffAr:
      cleared > 0
        ? `تم تنظيف ${cleared} خانة Loitering إلى None وتحرير مراجعها لجامع القمامة (GC).`
        : 'الذاكرة نظيفة بالفعل — لا توجد خانات LAZY فوق top.',
    lastDiffEn:
      cleared > 0
        ? `Cleared ${cleared} loitering slot(s) to None for garbage collection (GC).`
        : 'RAM is already clean — no LAZY slots above top.',
  };
}

export function memSyncStackValues(mem, nextValues, reasonAr, reasonEn, opts = {}) {
  const vals = Array.isArray(nextValues) ? nextValues : [];
  let capacity =
    mem.backing === 'fixed'
      ? Math.max(mem.fixedCapacity, vals.length)
      : opts.shrink
      ? fitCapacity(vals.length, 4)
      : Math.max(mem.capacity, fitCapacity(vals.length, 4));

  const slots = Array.from({ length: capacity }, (_, i) => (i < vals.length ? vals[i] : null));
  let nextHeapId = mem.nextHeapId;
  const heapNodes = [];
  for (let i = vals.length - 1; i >= 0; i -= 1) {
    heapNodes.push({
      id: nextHeapId,
      val: vals[i],
      addr: nextHeapAddress(nextHeapId),
    });
    nextHeapId += 1;
  }

  return {
    ...mem,
    capacity,
    slots,
    heapNodes,
    nextHeapId,
    writes: mem.writes + (opts.deltaWrites ?? 1),
    lastPulse: { idx: opts.pulseIdx ?? (vals.length > 0 ? vals.length - 1 : -1), type: 'write' },
    lastDiffAr: reasonAr,
    lastDiffEn: reasonEn,
  };
}

export function countStackLazySlots(mem, activeLen) {
  if (!mem || mem.backing === 'linked') return 0;
  let count = 0;
  for (let i = activeLen; i < mem.slots.length; i += 1) {
    if (mem.slots[i] !== null) count += 1;
  }
  return count;
}

/* ============================================================================
   QUEUE MEMORY MODEL (circular | linked)
   ============================================================================ */

export function createQueueMemory(initialValues = [12, 24], opts = {}) {
  const backing = opts.backing === 'linked' ? 'linked' : 'circular';
  const baseAddr = typeof opts.baseAddr === 'number' ? opts.baseAddr : 0x2000;
  const elemBytes = opts.elemBytes === 8 ? 8 : 4;
  const vals = Array.isArray(initialValues) ? initialValues : [];
  const capacity = fitCapacity(vals.length, 6);
  const slots = Array.from({ length: capacity }, (_, i) => (i < vals.length ? vals[i] : null));

  let nextHeapId = 1;
  const heapNodes = vals.map((val) => {
    const node = { id: nextHeapId, val, addr: nextHeapAddress(nextHeapId) };
    nextHeapId += 1;
    return node;
  });

  return {
    backing,
    baseAddr,
    elemBytes,
    capacity,
    slots,
    frontIdx: 0,
    count: vals.length,
    heapNodes,
    nextHeapId,
    reads: 0,
    writes: 0,
    copies: 0,
    lastPulse: { idx: -1, type: '' },
    lastDiffAr: `تهيئة Circular Buffer عند Base = ${formatHexAddress(baseAddr)} (cap=${capacity}).`,
    lastDiffEn: `Initialized Circular Buffer at Base = ${formatHexAddress(baseAddr)} (cap=${capacity}).`,
  };
}

export function memEnqueueQueue(mem, newValues) {
  const incoming = Array.isArray(newValues) ? newValues : [newValues];
  let { capacity, baseAddr, slots, frontIdx, count, heapNodes, nextHeapId, writes, copies } = mem;
  slots = [...slots];
  heapNodes = [...heapNodes];
  let lastWriteIdx = -1;
  let wrapped = false;
  let resizedFrom = null;

  for (const val of incoming) {
    if (count >= capacity) {
      const oldCap = capacity;
      const ordered = [];
      for (let i = 0; i < count; i += 1) {
        ordered.push(slots[(frontIdx + i) % oldCap]);
      }
      capacity = Math.min(Math.max(oldCap * 2, count + 1), MAX_DYNAMIC_CAPACITY);
      if (capacity === oldCap) capacity = count + 1;
      baseAddr = (baseAddr + 0x1000) & 0xffff;
      if (baseAddr === 0) baseAddr = 0x2000;
      slots = Array.from({ length: capacity }, (_, i) => (i < ordered.length ? ordered[i] : null));
      frontIdx = 0;
      copies += count;
      writes += count;
      if (resizedFrom === null) resizedFrom = oldCap;
    }

    const rearIdx = (frontIdx + count) % capacity;
    if (rearIdx < frontIdx) wrapped = true;
    slots[rearIdx] = val;
    count += 1;
    writes += 1;
    lastWriteIdx = rearIdx;

    heapNodes.push({ id: nextHeapId, val, addr: nextHeapAddress(nextHeapId) });
    nextHeapId += 1;
  }

  const writeAddr = formatHexAddress(baseAddr + Math.max(0, lastWriteIdx) * mem.elemBytes);
  const lastVal = incoming[incoming.length - 1];

  return {
    ...mem,
    baseAddr,
    capacity,
    slots,
    frontIdx,
    count,
    heapNodes,
    nextHeapId,
    writes,
    copies,
    lastPulse: { idx: lastWriteIdx, type: 'write' },
    lastDiffAr:
      mem.backing === 'linked'
        ? `إضافة عقدة tail في Heap عند ${heapNodes[heapNodes.length - 1]?.addr} للقيمة ${lastVal}.`
        : resizedFrom !== null
        ? `توسيع Circular Buffer (${resizedFrom} → ${capacity}) عند ${formatHexAddress(baseAddr)} وكتابة ${lastVal} في [${lastWriteIdx}].`
        : wrapped
        ? `التفاف دائري (wrap-around)! كُتبت ${lastVal} عند [${lastWriteIdx}] (${writeAddr}).`
        : `كتابة ${lastVal} في Rear [${lastWriteIdx}] (${writeAddr}).`,
    lastDiffEn:
      mem.backing === 'linked'
        ? `Appended tail Heap node at ${heapNodes[heapNodes.length - 1]?.addr} for ${lastVal}.`
        : resizedFrom !== null
        ? `Resized Circular Buffer (${resizedFrom} → ${capacity}) at ${formatHexAddress(baseAddr)}, wrote ${lastVal} at [${lastWriteIdx}].`
        : wrapped
        ? `Wrap-around! Wrote ${lastVal} at slot [${lastWriteIdx}] (${writeAddr}).`
        : `Wrote ${lastVal} at Rear [${lastWriteIdx}] (${writeAddr}).`,
  };
}

export function memDequeueQueue(mem) {
  if (mem.count <= 0) {
    return {
      ...mem,
      reads: mem.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: 'Queue Underflow: لا يوجد عنصر عند Front للحذف.',
      lastDiffEn: 'Queue Underflow: empty queue at Front.',
    };
  }

  const oldFront = mem.frontIdx;
  const val = mem.slots[oldFront];
  const oldAddr = formatHexAddress(mem.baseAddr + oldFront * mem.elemBytes);
  const nextFront = (mem.frontIdx + 1) % mem.capacity;
  const freedNode = mem.heapNodes[0] || null;
  const nextHeapNodes = mem.heapNodes.slice(1);
  const isLinked = mem.backing === 'linked';

  return {
    ...mem,
    frontIdx: nextFront,
    count: mem.count - 1,
    slots: isLinked ? mem.slots.map((v, i) => (i === oldFront ? null : v)) : [...mem.slots],
    heapNodes: nextHeapNodes,
    reads: mem.reads + 1,
    writes: mem.writes + 1,
    lastPulse: { idx: oldFront, type: 'write' },
    lastDiffAr: isLinked
      ? `تحرير عقدة Head ${freedNode?.addr || ''} (${val}) وتحريك front.`
      : `حذف كسول: front: [${oldFront}] → [${nextFront}]. بقيت ${val} كـ LAZY عند ${oldAddr}!`,
    lastDiffEn: isLinked
      ? `Freed Head node ${freedNode?.addr || ''} (${val}); advanced front.`
      : `Lazy dequeue: front: [${oldFront}] → [${nextFront}]. ${val} lingers as LAZY at ${oldAddr}!`,
  };
}

export function memInspectQueueSlot(mem, which = 'front') {
  if (mem.count <= 0) {
    return {
      ...mem,
      reads: mem.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: `Underflow عند ${which}(): الطابور فارغ.`,
      lastDiffEn: `Underflow on ${which}(): queue is empty.`,
    };
  }
  const idx = which === 'rear' ? (mem.frontIdx + mem.count - 1) % mem.capacity : mem.frontIdx;
  const val = mem.slots[idx];
  const addr = formatHexAddress(mem.baseAddr + idx * mem.elemBytes);
  return {
    ...mem,
    reads: mem.reads + 1,
    lastPulse: { idx, type: 'read' },
    lastDiffAr: `قراءة فقط: ${which}() قرأت ${val} من [${idx}] (${addr}) دون أي كتابة.`,
    lastDiffEn: `Read-only: ${which}() read ${val} from [${idx}] (${addr}) with 0 writes.`,
  };
}

export function memClearQueueLoitering(mem) {
  let cleared = 0;
  const activeSet = new Set();
  for (let i = 0; i < mem.count; i += 1) {
    activeSet.add((mem.frontIdx + i) % mem.capacity);
  }
  const nextSlots = mem.slots.map((val, idx) => {
    if (!activeSet.has(idx) && val !== null) {
      cleared += 1;
      return null;
    }
    return val;
  });
  return {
    ...mem,
    slots: nextSlots,
    writes: mem.writes + cleared,
    lastPulse: { idx: -1, type: '' },
    lastDiffAr:
      cleared > 0
        ? `تم تنظيف ${cleared} خانة Loitering في الطابور الدائري إلى None.`
        : 'الذاكرة الدائرية نظيفة بالفعل.',
    lastDiffEn:
      cleared > 0
        ? `Cleared ${cleared} loitering circular slot(s) to None.`
        : 'Circular RAM buffer is already clean.',
  };
}

export function memSyncQueueValues(mem, nextValues, reasonAr, reasonEn) {
  const vals = Array.isArray(nextValues) ? nextValues : [];
  const capacity = fitCapacity(vals.length, 6);
  const slots = Array.from({ length: capacity }, (_, i) => (i < vals.length ? vals[i] : null));
  let nextHeapId = mem.nextHeapId;
  const heapNodes = vals.map((val) => {
    const node = { id: nextHeapId, val, addr: nextHeapAddress(nextHeapId) };
    nextHeapId += 1;
    return node;
  });
  return {
    ...mem,
    capacity,
    slots,
    frontIdx: 0,
    count: vals.length,
    heapNodes,
    nextHeapId,
    writes: mem.writes + 1,
    lastPulse: { idx: vals.length > 0 ? 0 : -1, type: 'write' },
    lastDiffAr: reasonAr,
    lastDiffEn: reasonEn,
  };
}

export function getQueueActiveIndexSet(mem) {
  const active = new Set();
  if (!mem) return active;
  for (let i = 0; i < mem.count; i += 1) {
    active.add((mem.frontIdx + i) % mem.capacity);
  }
  return active;
}

export function countQueueLazySlots(mem) {
  if (!mem || mem.backing === 'linked') return 0;
  const active = getQueueActiveIndexSet(mem);
  let count = 0;
  for (let i = 0; i < mem.slots.length; i += 1) {
    if (!active.has(i) && mem.slots[i] !== null) count += 1;
  }
  return count;
}

/* ============================================================================
   FLEXIBLE COMMAND SCRIPT PARSER (Stack / Queue / Array)
   ============================================================================ */

export function parseWorkspaceCommands(rawText, placedType = 'stack') {
  const pieces = String(rawText || '')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (pieces.length === 0) {
    return {
      ok: false,
      commands: [],
      errorAr: 'اكتب أمراً واحداً على الأقل (مثال: push 30; pop).',
      errorEn: 'Enter at least one command (e.g., push 30; pop).',
    };
  }

  const commands = [];

  for (const piece of pieces) {
    const clean = piece.replace(/\(([^)]*)\)/g, ' $1').trim();
    const parts = clean.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const rest = parts.slice(1).join(' ');

    if (placedType === 'stack') {
      if (cmd === 'push') {
        const vals = rest.split(/[,،]+/).map((s) => s.trim()).filter(Boolean).map(parseTokenValue);
        if (!vals.length) {
          return {
            ok: false,
            commands: [],
            errorAr: `الأمر "${piece}" يحتاج قيمة بعد push.`,
            errorEn: `Command "${piece}" requires a value after push.`,
          };
        }
        commands.push({ type: 'push', value: vals });
      } else if (['pop', 'peek', 'is_empty', 'swap', 'swap_top', 'reverse', 'clear', 'reset'].includes(cmd)) {
        commands.push({ type: cmd === 'swap_top' ? 'swap' : cmd === 'reset' ? 'clear' : cmd });
      } else if (cmd === 'clear_loitering' || cmd === 'gc') {
        commands.push({ type: 'clear_loitering' });
      } else {
        return {
          ok: false,
          commands: [],
          errorAr: `أمر غير معروف في Stack: "${cmd}". جرّب: push, pop, peek, swap, reverse, gc, clear.`,
          errorEn: `Unknown Stack command: "${cmd}". Try: push, pop, peek, swap, reverse, gc, clear.`,
        };
      }
    } else if (placedType === 'queue') {
      if (cmd === 'enqueue' || cmd === 'enq') {
        const vals = rest.split(/[,،]+/).map((s) => s.trim()).filter(Boolean).map(parseTokenValue);
        if (!vals.length) {
          return {
            ok: false,
            commands: [],
            errorAr: `الأمر "${piece}" يحتاج قيمة بعد enqueue.`,
            errorEn: `Command "${piece}" requires a value after enqueue.`,
          };
        }
        commands.push({ type: 'enqueue', value: vals });
      } else if (['dequeue', 'deq', 'front', 'rear', 'is_empty', 'reverse', 'clear', 'reset'].includes(cmd)) {
        const normalized =
          cmd === 'deq' ? 'dequeue' : cmd === 'reset' ? 'clear' : cmd;
        commands.push({ type: normalized });
      } else if (cmd === 'clear_loitering' || cmd === 'gc') {
        commands.push({ type: 'clear_loitering' });
      } else {
        return {
          ok: false,
          commands: [],
          errorAr: `أمر غير معروف في Queue: "${cmd}". جرّب: enqueue, dequeue, front, rear, reverse, gc, clear.`,
          errorEn: `Unknown Queue command: "${cmd}". Try: enqueue, dequeue, front, rear, reverse, gc, clear.`,
        };
      }
    } else if (placedType === 'array') {
      if (cmd === 'set' || cmd === 'insert') {
        if (parts.length < 3 || !/^-?\d+$/.test(parts[1]) || !/^-?\d+$/.test(parts[2])) {
          return {
            ok: false,
            commands: [],
            errorAr: `صيغة غير صحيحة لـ "${piece}". الصيغة: ${cmd} <index> <value>.`,
            errorEn: `Invalid syntax for "${piece}". Use: ${cmd} <index> <value>.`,
          };
        }
        commands.push({ type: cmd, index: Number(parts[1]), value: Number(parts[2]) });
      } else if (cmd === 'delete' || cmd === 'remove') {
        if (parts.length < 2 || !/^-?\d+$/.test(parts[1])) {
          return {
            ok: false,
            commands: [],
            errorAr: `صيغة غير صحيحة لـ "${piece}". الصيغة: delete <index>.`,
            errorEn: `Invalid syntax for "${piece}". Use: delete <index>.`,
          };
        }
        commands.push({ type: 'delete', index: Number(parts[1]) });
      } else if (cmd === 'swap') {
        if (parts.length < 3 || !/^-?\d+$/.test(parts[1]) || !/^-?\d+$/.test(parts[2])) {
          return {
            ok: false,
            commands: [],
            errorAr: `صيغة غير صحيحة لـ "${piece}". الصيغة: swap <i> <j>.`,
            errorEn: `Invalid syntax for "${piece}". Use: swap <i> <j>.`,
          };
        }
        commands.push({ type: 'swap', i: Number(parts[1]), j: Number(parts[2]) });
      } else if (['reverse', 'sort', 'shuffle'].includes(cmd)) {
        commands.push({ type: cmd });
      } else {
        return {
          ok: false,
          commands: [],
          errorAr: `أمر غير معروف في Array: "${cmd}". جرّب: set, insert, delete, swap, reverse, sort, shuffle.`,
          errorEn: `Unknown Array command: "${cmd}". Try: set, insert, delete, swap, reverse, sort, shuffle.`,
        };
      }
    }
  }

  return { ok: true, commands, errorAr: null, errorEn: null };
}
