/**
 * Deterministic Seeded Practice & Exam Question Generator.
 *
 * Architectural guarantee:
 * - Every correct answer is computed strictly by SIMULAR's deterministic
 *   simulation engines (`simulations.js`, `workspaceMemory.js`) or exact
 *   verified mathematical formulas — never by AI/LLM output.
 * - Zero `Math.random()` inside generator logic: identical `(family, difficulty, seed, index, focus)`
 *   always produces the exact same question, options, answer, and visual proof.
 * - Binary Search standard questions always use strictly increasing duplicate-free arrays;
 *   the `duplicates` variant explicitly states "first occurrence (Lower Bound)".
 */

import { resolveMisconception } from '../data/misconceptionRegistry.js';
import { formatHexAddress } from '../utils/formatters.js';
import { createSeededRng } from './seededRandom.js';
import {
  generateBinarySearchSteps,
  generateLinearSearchSteps,
  generateQueueSteps,
} from './simulations.js';
import {
  createQueueMemory,
  createStackMemory,
  memDequeueQueue,
  memEnqueueQueue,
  memPushStack,
} from './workspaceMemory.js';

export const PRACTICE_FAMILIES = Object.freeze([
  {
    id: 'stack-trace',
    trackId: 'stack',
    labelAr: 'المكدس (Stack)',
    labelEn: 'Stack Traces',
    shortAr: 'Stack',
    shortEn: 'Stack',
  },
  {
    id: 'queue-trace',
    trackId: 'queue',
    labelAr: 'الطابور (Queue)',
    labelEn: 'Queue Traces',
    shortAr: 'Queue',
    shortEn: 'Queue',
  },
  {
    id: 'linear-search-trace',
    trackId: 'linear-search',
    labelAr: 'البحث الخطي',
    labelEn: 'Linear Search',
    shortAr: 'Linear',
    shortEn: 'Linear',
  },
  {
    id: 'binary-search-trace',
    trackId: 'binary-search',
    labelAr: 'البحث الثنائي',
    labelEn: 'Binary Search',
    shortAr: 'Binary',
    shortEn: 'Binary',
  },
  {
    id: 'memory-address',
    trackId: 'stack',
    labelAr: 'الذاكرة والالتفاف الدائري',
    labelEn: 'RAM & Circular Buffer',
    shortAr: 'Memory',
    shortEn: 'Memory',
  },
  {
    id: 'complexity',
    trackId: 'algo-intro',
    labelAr: 'التعقيد الزمني Big-O',
    labelEn: 'Big-O & Cases',
    shortAr: 'Big-O',
    shortEn: 'Big-O',
  },
]);

export const PRACTICE_DIFFICULTIES = Object.freeze(['foundations', 'exam', 'edge']);

const FAMILY_ID_SET = new Set(PRACTICE_FAMILIES.map((f) => f.id));

/**
 * Deduplicates MCQ options deterministically and guarantees exactly 4 distinct
 * labels in both Arabic and English (never colliding with the correct answer).
 */
function buildUniqueOptions(rng, correctOpt, candidateDistractors, fallbackFactory) {
  const seenAr = new Set([String(correctOpt.labelAr).trim()]);
  const seenEn = new Set([String(correctOpt.labelEn).trim()]);
  const finalDistractors = [];

  for (const cand of candidateDistractors) {
    if (finalDistractors.length >= 3) break;
    if (!cand || cand.labelAr === undefined || cand.labelEn === undefined) continue;
    const ar = String(cand.labelAr).trim();
    const en = String(cand.labelEn).trim();
    if (!ar || !en || /NaN|undefined/.test(ar) || /NaN|undefined/.test(en)) continue;
    if (seenAr.has(ar) || seenEn.has(en)) continue;
    seenAr.add(ar);
    seenEn.add(en);
    finalDistractors.push({ labelAr: ar, labelEn: en });
  }

  let guard = 0;
  while (finalDistractors.length < 3 && guard < 40) {
    guard += 1;
    const fb = fallbackFactory(guard);
    const ar = String(fb.labelAr).trim();
    const en = String(fb.labelEn).trim();
    if (!ar || !en || /NaN|undefined/.test(ar) || /NaN|undefined/.test(en)) continue;
    if (seenAr.has(ar) || seenEn.has(en)) continue;
    seenAr.add(ar);
    seenEn.add(en);
    finalDistractors.push({ labelAr: ar, labelEn: en });
  }

  const tagged = [
    { ...correctOpt, isCorrect: true },
    ...finalDistractors.slice(0, 3).map((d) => ({ ...d, isCorrect: false })),
  ];
  const shuffled = rng.shuffle(tagged);
  const ids = ['a', 'b', 'c', 'd'];
  let correctOptionId = 'a';
  const options = shuffled.map((item, idx) => {
    const id = ids[idx];
    if (item.isCorrect) correctOptionId = id;
    return {
      id,
      labelAr: String(item.labelAr),
      labelEn: String(item.labelEn),
    };
  });

  return { options, correctOptionId };
}

function runStackSequence(initial, ops) {
  let stack = [...initial];
  const steps = [];
  let pushes = 0;
  let pops = 0;
  let reads = 0;

  ops.forEach((item, idx) => {
    let result = null;
    let error = null;
    if (item.op === 'push') {
      stack = [...stack, item.value];
      pushes += 1;
    } else if (item.op === 'pop') {
      if (stack.length === 0) {
        error = 'Stack Underflow: cannot pop() from an empty stack.';
      } else {
        result = stack[stack.length - 1];
        stack = stack.slice(0, -1);
        pops += 1;
      }
    } else if (item.op === 'peek') {
      if (stack.length === 0) {
        error = 'Stack Underflow: cannot peek() an empty stack.';
      } else {
        result = stack[stack.length - 1];
        reads += 1;
      }
    } else if (item.op === 'is_empty') {
      result = stack.length === 0;
      reads += 1;
    }
    steps.push({
      step: idx + 1,
      kind: 'stack',
      op: item.op,
      value: item.value ?? null,
      result,
      error,
      stack: [...stack],
      metrics: { steps: idx + 1, pushes, pops, reads },
    });
  });

  return { steps, finalStack: stack };
}

function formatOpLabel(op) {
  if (op.op === 'push') return `push(${op.value})`;
  if (op.op === 'enqueue') return `enqueue(${op.value})`;
  return `${op.op}()`;
}

export function findLowerBound(sortedArr, target) {
  let lo = 0;
  let hi = sortedArr.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (sortedArr[mid] === target) {
      ans = mid;
      hi = mid - 1;
    } else if (sortedArr[mid] < target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

/* =========================================================================
   1. Stack Operation Trace Generator
   ========================================================================= */
function buildStackQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'underflow'
      ? 'underflow'
      : focus === 'peek-pop'
      ? 'peek-pop'
      : focus === 'lifo'
      ? 'lifo'
      : difficulty === 'edge'
      ? rng.pick(['underflow', 'peek-pop', 'lifo'])
      : rng.pick(['lifo', 'peek-pop']);

  if (mode === 'underflow') {
    const initial = rng.bool(0.55) ? [] : [rng.int(5, 40)];
    const ops =
      initial.length === 0
        ? [{ op: rng.bool(0.7) ? 'pop' : 'peek' }]
        : [{ op: 'pop' }, { op: 'pop' }];
    const { steps } = runStackSequence(initial, ops);
    const last = steps[steps.length - 1];
    const opLabel = formatOpLabel(ops[ops.length - 1]);
    const mistakeCode = 'PRAC_STACK_UNDERFLOW';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      {
        labelAr: 'يحدث خطأ Stack Underflow (IndexError)',
        labelEn: 'Raises Stack Underflow (IndexError)',
      },
      [
        {
          labelAr: 'يحدث خطأ Stack Overflow لامتلاء المكدس',
          labelEn: 'Raises Stack Overflow (stack full)',
        },
        {
          labelAr: 'تُرجع القيمة 0 بهدوء دون خطأ',
          labelEn: 'Silently returns 0 with no error',
        },
        {
          labelAr: 'تحذف العنصر الوهمي وتُرجع حجم -1',
          labelEn: 'Returns size -1 without raising an error',
        },
      ],
      (g) => ({
        labelAr: `تُرجع القيمة ${g * 10} تلقائياً`,
        labelEn: `Automatically returns ${g * 10}`,
      })
    );

    return {
      id,
      seed,
      family: 'stack-trace',
      topicId: 'stack',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `يبدأ المكدس بالقيمة [${initial.join(', ')}] (اليمين هو Top). ماذا يحدث عند تنفيذ العمليات: ${ops.map(formatOpLabel).join(' ثم ')}؟`,
      promptEn: `Stack starts as [${initial.join(', ')}] (rightmost is Top). What happens after executing: ${ops.map(formatOpLabel).join(' → ')}?`,
      dataPreview: { kind: 'ops', structure: 'Stack', initial, ops: ops.map(formatOpLabel) },
      options,
      correctOptionId,
      correctAnswerDisplay: 'Stack Underflow (IndexError)',
      hintsAr: [
        'احسب عدد العناصر المتبقية في المكدس قبل تنفيذ العملية الأخيرة.',
        `استدعاء ${opLabel} عندما يكون المكدس فارغاً يطلق خطأ الفراغ (Underflow) وليس الامتلاء (Overflow).`,
      ],
      hintsEn: [
        'Count how many elements remain on the stack before the final operation.',
        `Calling ${opLabel} on an empty stack triggers Underflow, not Overflow.`,
      ],
      explanationAr: `عند تنفيذ ${opLabel} كان المكدس فارغاً []؛ لا يوجد عنصر Top، لذا يطلق المحرك: ${last.error}`,
      explanationEn: `When ${opLabel} executed, the stack was empty []; no Top element exists, raising: ${last.error}`,
      visualProof: { type: 'stack', initial, steps },
    };
  }

  if (mode === 'peek-pop') {
    const vals = rng.uniqueUnsortedInts(rng.int(3, 4), 10, 9);
    const usePeek = rng.bool(0.5);
    const op = usePeek ? { op: 'peek' } : { op: 'pop' };
    const { steps, finalStack } = runStackSequence(vals, [op]);
    const retVal = steps[0].result;
    const sizeAfter = finalStack.length;
    const mistakeCode = 'PRAC_STACK_PEEK_POP';

    const correctOpt = {
      labelAr: `ترجع ${retVal}، والحجم بعدها = ${sizeAfter}`,
      labelEn: `Returns ${retVal}, size becomes ${sizeAfter}`,
    };
    const otherSize = usePeek ? sizeAfter - 1 : sizeAfter + 1;
    const distractors = [
      {
        labelAr: `ترجع ${retVal}، والحجم بعدها = ${otherSize}`,
        labelEn: `Returns ${retVal}, size becomes ${otherSize}`,
      },
      {
        labelAr: `ترجع ${vals[0]}، والحجم بعدها = ${sizeAfter}`,
        labelEn: `Returns ${vals[0]}, size becomes ${sizeAfter}`,
      },
      {
        labelAr: `ترجع ${vals[0]}، والحجم بعدها = ${otherSize}`,
        labelEn: `Returns ${vals[0]}, size becomes ${otherSize}`,
      },
    ];

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      correctOpt,
      distractors,
      (g) => ({
        labelAr: `ترجع ${retVal + g}، والحجم بعدها = ${sizeAfter}`,
        labelEn: `Returns ${retVal + g}, size becomes ${sizeAfter}`,
      })
    );

    return {
      id,
      seed,
      family: 'stack-trace',
      topicId: 'stack',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `المكدس هو [${vals.join(', ')}] (Top = ${vals[vals.length - 1]}). ما ناتج استدعاء ${op.op}() وما حجم المكدس بعدها؟`,
      promptEn: `Stack is [${vals.join(', ')}] (Top = ${vals[vals.length - 1]}). What does ${op.op}() return and what is the stack size afterward?`,
      dataPreview: { kind: 'ops', structure: 'Stack', initial: vals, ops: [`${op.op}()`] },
      options,
      correctOptionId,
      correctAnswerDisplay: `${retVal} (size=${sizeAfter})`,
      hintsAr: [
        'الفرق الأساسي: هل هذه العملية للقراءة فقط أم تحذف العنصر من القمة؟',
        usePeek
          ? 'دالة peek() تقرأ Top دون إنقاص حجم المكدس.'
          : 'دالة pop() تقرأ Top وتحذفه فينقص حجم المكدس بمقدار 1.',
      ],
      hintsEn: [
        'Key distinction: is this operation read-only or does it remove Top?',
        usePeek
          ? 'peek() reads Top without reducing stack length.'
          : 'pop() returns AND removes Top, reducing length by 1.',
      ],
      explanationAr: usePeek
        ? `دالة peek() للقراءة فقط: أرجعت ${retVal} وبقي المكدس [${finalStack.join(', ')}] بحجم ${sizeAfter}.`
        : `دالة pop() أرجعت ${retVal} وحذفته من القمة، فأصبح المكدس [${finalStack.join(', ')}] بحجم ${sizeAfter}.`,
      explanationEn: usePeek
        ? `peek() is read-only: it returned ${retVal} and left [${finalStack.join(', ')}] with size ${sizeAfter}.`
        : `pop() returned and removed ${retVal}, leaving [${finalStack.join(', ')}] with size ${sizeAfter}.`,
      visualProof: { type: 'stack', initial: vals, steps },
    };
  }

  // Standard LIFO multi-op trace
  const initial = rng.uniqueUnsortedInts(2, 5, 10);
  const p1 = rng.int(40, 65);
  const p2 = rng.int(66, 95);
  const ops =
    difficulty === 'foundations'
      ? [{ op: 'push', value: p1 }, { op: 'pop' }]
      : [{ op: 'push', value: p1 }, { op: 'push', value: p2 }, { op: 'pop' }, { op: 'peek' }];
  const { steps, finalStack } = runStackSequence(initial, ops);
  const finalTop = finalStack[finalStack.length - 1];
  const mistakeCode = 'PRAC_STACK_LIFO_ORDER';

  const candidates = [
    { labelAr: `${initial[0]}`, labelEn: `${initial[0]}` },
    { labelAr: `${p2}`, labelEn: `${p2}` },
    { labelAr: `${p1}`, labelEn: `${p1}` },
    { labelAr: `${initial[1]}`, labelEn: `${initial[1]}` },
  ];

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: `${finalTop}`, labelEn: `${finalTop}` },
    candidates,
    (g) => ({ labelAr: `${finalTop + g * 7}`, labelEn: `${finalTop + g * 7}` })
  );

  return {
    id,
    seed,
    family: 'stack-trace',
    topicId: 'stack',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `يبدأ المكدس بـ [${initial.join(', ')}] (اليمين = Top). بعد تنفيذ: ${ops.map(formatOpLabel).join(' ← ')}، ما هي قيمة Top النهائية؟`,
    promptEn: `Stack starts as [${initial.join(', ')}] (rightmost = Top). After running: ${ops.map(formatOpLabel).join(' → ')}, what is the final Top value?`,
    dataPreview: { kind: 'ops', structure: 'Stack', initial, ops: ops.map(formatOpLabel) },
    options,
    correctOptionId,
    correctAnswerDisplay: String(finalTop),
    hintsAr: [
      'طبّق قاعدة LIFO: كل push تضع العنصر في أقصى اليمين، وكل pop تحذف من أقصى اليمين.',
      ops.length === 2
        ? `بعد push(${p1}) ثم pop() يُحذف العنصر المضاف حديثاً.`
        : `تذكّر أن peek() لا تحذف العنصر العلوي.`,
    ],
    hintsEn: [
      'Apply LIFO: push appends to the right (Top), pop removes from the right.',
      ops.length === 2
        ? `pop() removes ${p1}, which was just pushed.`
        : 'Remember peek() reads Top without removing it.',
    ],
    explanationAr: `باتباع قاعدة LIFO خطوة بخطوة يصبح المكدس النهائي [${finalStack.join(', ')}]` + `\u200F، لذا Top = ${finalTop}.`,
    explanationEn: `Following LIFO step by step leaves [${finalStack.join(', ')}], so Top = ${finalTop}.`,
    visualProof: { type: 'stack', initial, steps },
  };
}

/* =========================================================================
   2. Queue Operation Trace Generator (reuses generateQueueSteps)
   ========================================================================= */
function buildQueueQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'underflow'
      ? 'underflow'
      : focus === 'front-dequeue'
      ? 'front-dequeue'
      : focus === 'fifo'
      ? 'fifo'
      : difficulty === 'edge'
      ? rng.pick(['underflow', 'front-dequeue', 'fifo'])
      : rng.pick(['fifo', 'front-dequeue']);

  if (mode === 'underflow') {
    const initial = rng.bool(0.55) ? [] : [rng.int(10, 30)];
    const ops =
      initial.length === 0
        ? [{ op: rng.bool(0.7) ? 'dequeue' : 'front' }]
        : [{ op: 'dequeue' }, { op: 'dequeue' }];
    const steps = generateQueueSteps(initial, ops);
    const last = steps[steps.length - 1];
    const opLabel = formatOpLabel(ops[ops.length - 1]);
    const mistakeCode = 'PRAC_QUEUE_UNDERFLOW';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      {
        labelAr: 'يحدث خطأ Queue Underflow (طابور فارغ)',
        labelEn: 'Raises Queue Underflow (empty queue)',
      },
      [
        {
          labelAr: 'يحدث خطأ Queue Overflow لامتلاء الطابور',
          labelEn: 'Raises Queue Overflow (queue full)',
        },
        {
          labelAr: 'يعود العنصر الأخير تلقائياً من Rear',
          labelEn: 'Automatically wraps and returns Rear',
        },
        {
          labelAr: 'تُرجع 0 دون أي خطأ',
          labelEn: 'Silently returns 0 with no error',
        },
      ],
      (g) => ({
        labelAr: `تُرجع القيمة ${g * 5} دون خطأ`,
        labelEn: `Returns ${g * 5} with no error`,
      })
    );

    return {
      id,
      seed,
      family: 'queue-trace',
      topicId: 'queue',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `يبدأ الطابور بـ [${initial.join(', ')}] (اليسار = Front). ماذا يحدث عند تنفيذ: ${ops.map(formatOpLabel).join(' ثم ')}؟`,
      promptEn: `Queue starts as [${initial.join(', ')}] (leftmost = Front). What happens after executing: ${ops.map(formatOpLabel).join(' → ')}?`,
      dataPreview: { kind: 'ops', structure: 'Queue', initial, ops: ops.map(formatOpLabel) },
      options,
      correctOptionId,
      correctAnswerDisplay: 'Queue Underflow',
      hintsAr: [
        'تحقق من عدد العناصر قبل تنفيذ العملية الأخيرة.',
        `استدعاء ${opLabel} على طابور فارغ يرفع خطأ Underflow.`,
      ],
      hintsEn: [
        'Check how many items remain in the queue before the last operation.',
        `Calling ${opLabel} on an empty queue raises Queue Underflow.`,
      ],
      explanationAr: `عند تنفيذ ${opLabel} كان الطابور فارغاً []، فأطلق المحرك: ${last.error}`,
      explanationEn: `When ${opLabel} ran, the queue was empty [], raising: ${last.error}`,
      visualProof: { type: 'queue', initial, steps },
    };
  }

  if (mode === 'front-dequeue') {
    const vals = rng.uniqueUnsortedInts(rng.int(3, 4), 10, 9);
    const useFront = rng.bool(0.5);
    const op = useFront ? { op: 'front' } : { op: 'dequeue' };
    const steps = generateQueueSteps(vals, [op]);
    const finalQueue = steps[0].queue;
    const retVal = steps[0].result;
    const sizeAfter = finalQueue.length;
    const otherSize = useFront ? sizeAfter - 1 : sizeAfter + 1;
    const mistakeCode = 'PRAC_QUEUE_FRONT_DEQUEUE';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      {
        labelAr: `ترجع ${retVal}، والحجم بعدها = ${sizeAfter}`,
        labelEn: `Returns ${retVal}, size becomes ${sizeAfter}`,
      },
      [
        {
          labelAr: `ترجع ${retVal}، والحجم بعدها = ${otherSize}`,
          labelEn: `Returns ${retVal}, size becomes ${otherSize}`,
        },
        {
          labelAr: `ترجع ${vals[vals.length - 1]}، والحجم بعدها = ${sizeAfter}`,
          labelEn: `Returns ${vals[vals.length - 1]}, size becomes ${sizeAfter}`,
        },
        {
          labelAr: `ترجع ${vals[vals.length - 1]}، والحجم بعدها = ${otherSize}`,
          labelEn: `Returns ${vals[vals.length - 1]}, size becomes ${otherSize}`,
        },
      ],
      (g) => ({
        labelAr: `ترجع ${retVal + g}، والحجم بعدها = ${sizeAfter}`,
        labelEn: `Returns ${retVal + g}, size becomes ${sizeAfter}`,
      })
    );

    return {
      id,
      seed,
      family: 'queue-trace',
      topicId: 'queue',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `الطابور هو [${vals.join(', ')}] (Front = ${vals[0]}، Rear = ${vals[vals.length - 1]}). ما ناتج ${op.op}() وما حجم الطابور بعدها؟`,
      promptEn: `Queue is [${vals.join(', ')}] (Front = ${vals[0]}, Rear = ${vals[vals.length - 1]}). What does ${op.op}() return and what is the queue size afterward?`,
      dataPreview: { kind: 'ops', structure: 'Queue', initial: vals, ops: [`${op.op}()`] },
      options,
      correctOptionId,
      correctAnswerDisplay: `${retVal} (size=${sizeAfter})`,
      hintsAr: [
        'في الطابور (FIFO)، عمليات front() و dequeue() تعمل دائماً على الطرف Front (الأول دخولاً).',
        useFront ? 'دالة front() تقرأ فقط ولا تحذف العنصر.' : 'دالة dequeue() تحذف Front فينقص الحجم بمقدار 1.',
      ],
      hintsEn: [
        'In FIFO queues, both front() and dequeue() target Front (oldest item).',
        useFront ? 'front() is read-only and keeps size unchanged.' : 'dequeue() removes Front, reducing size by 1.',
      ],
      explanationAr: useFront
        ? `دالة front() قرأت ${retVal} دون حذفها، فبقي الطابور [${finalQueue.join(', ')}] بحجم ${sizeAfter}.`
        : `دالة dequeue() أخرجت ${retVal} من المقدمة، فأصبح الطابور [${finalQueue.join(', ')}] بحجم ${sizeAfter}.`,
      explanationEn: useFront
        ? `front() read ${retVal} without removing it, leaving [${finalQueue.join(', ')}] (size ${sizeAfter}).`
        : `dequeue() removed ${retVal} from Front, leaving [${finalQueue.join(', ')}] (size ${sizeAfter}).`,
      visualProof: { type: 'queue', initial: vals, steps },
    };
  }

  // Standard FIFO sequence
  const initial = rng.uniqueUnsortedInts(2, 5, 9);
  const e1 = rng.int(40, 65);
  const e2 = rng.int(66, 95);
  const ops =
    difficulty === 'foundations'
      ? [{ op: 'enqueue', value: e1 }, { op: 'dequeue' }]
      : [{ op: 'enqueue', value: e1 }, { op: 'dequeue' }, { op: 'enqueue', value: e2 }, { op: 'dequeue' }];
  const steps = generateQueueSteps(initial, ops);
  const finalQueue = steps[steps.length - 1].queue;
  const finalFront = finalQueue[0];
  const mistakeCode = 'PRAC_QUEUE_FIFO_ORDER';

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: `${finalFront}`, labelEn: `${finalFront}` },
    [
      { labelAr: `${e2}`, labelEn: `${e2}` },
      { labelAr: `${e1}`, labelEn: `${e1}` },
      { labelAr: `${initial[0]}`, labelEn: `${initial[0]}` },
      { labelAr: `${initial[1]}`, labelEn: `${initial[1]}` },
    ],
    (g) => ({ labelAr: `${finalFront + g * 6}`, labelEn: `${finalFront + g * 6}` })
  );

  return {
    id,
    seed,
    family: 'queue-trace',
    topicId: 'queue',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `يبدأ الطابور بـ [${initial.join(', ')}] (اليسار = Front). بعد تنفيذ: ${ops.map(formatOpLabel).join(' ← ')}، ما هي قيمة Front الجديدة؟`,
    promptEn: `Queue starts as [${initial.join(', ')}] (leftmost = Front). After running: ${ops.map(formatOpLabel).join(' → ')}, what is the new Front value?`,
    dataPreview: { kind: 'ops', structure: 'Queue', initial, ops: ops.map(formatOpLabel) },
    options,
    correctOptionId,
    correctAnswerDisplay: String(finalFront),
    hintsAr: [
      'طبّق قاعدة FIFO: enqueue تضيف في اليمين (Rear)، و dequeue تحذف من اليسار (Front).',
      'العنصر الذي يخرج أولاً هو أقدم عنصر موجود حالياً.',
    ],
    hintsEn: [
      'Apply FIFO: enqueue appends at Rear (right), dequeue removes from Front (left).',
      'The oldest remaining item is always at Front.',
    ],
    explanationAr: `بعد تطبيق جميع العمليات يصبح الطابور [${finalQueue.join(', ')}]` + `\u200F، لذا Front = ${finalFront}.`,
    explanationEn: `After executing all operations the queue is [${finalQueue.join(', ')}], so Front = ${finalFront}.`,
    visualProof: { type: 'queue', initial, steps },
  };
}

/* =========================================================================
   3. Linear Search Trace Generator (reuses generateLinearSearchSteps)
   ========================================================================= */
function buildLinearSearchQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'not-found'
      ? 'not-found'
      : focus === 'early-exit'
      ? 'early-exit'
      : focus === 'scan'
      ? 'scan'
      : difficulty === 'edge'
      ? rng.pick(['not-found', 'early-exit'])
      : rng.pick(['early-exit', 'scan', 'not-found']);

  const len =
    difficulty === 'edge' && rng.bool(0.35)
      ? 1
      : difficulty === 'foundations'
      ? rng.int(4, 5)
      : rng.int(5, 7);
  const array = rng.uniqueUnsortedInts(len, 4, 8);
  const isNotFound = mode === 'not-found';
  const target = isNotFound
    ? Math.max(...array) + rng.int(3, 12)
    : array[rng.int(0, array.length - 1)];

  const sim = generateLinearSearchSteps(array, target);
  const isAskComparisons = mode === 'early-exit' || (isNotFound && rng.bool(0.45));
  const mistakeCode = isNotFound ? 'PRAC_LS_NOT_FOUND' : 'PRAC_LS_COMPARISON_COUNT';

  if (isAskComparisons) {
    const ans = sim.totalComparisons;
    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `${ans} مقارنة`, labelEn: `${ans} comparison(s)` },
      [
        { labelAr: `${Math.max(1, ans - 1)} مقارنة`, labelEn: `${Math.max(1, ans - 1)} comparison(s)` },
        { labelAr: `${ans + 1} مقارنة`, labelEn: `${ans + 1} comparison(s)` },
        { labelAr: `${array.length} مقارنة`, labelEn: `${array.length} comparison(s)` },
        { labelAr: `${Math.max(1, Math.ceil(Math.log2(array.length + 1)))} مقارنة`, labelEn: `${Math.max(1, Math.ceil(Math.log2(array.length + 1)))} comparison(s)` },
      ],
      (g) => ({ labelAr: `${ans + g + 1} مقارنة`, labelEn: `${ans + g + 1} comparison(s)` })
    );

    return {
      id,
      seed,
      family: 'linear-search-trace',
      topicId: 'linear-search',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `في البحث الخطي على المصفوفة [${array.join(', ')}] عن الهدف ${target} (مع التوقف المبكر)، كم عدد المقارنات المُنفَّذة؟`,
      promptEn: `In Linear Search on [${array.join(', ')}] for target ${target} (with early exit), how many comparisons are performed?`,
      dataPreview: { kind: 'array', array, target, algo: 'Linear Search' },
      options,
      correctOptionId,
      correctAnswerDisplay: String(ans),
      hintsAr: [
        'يبدأ الفحص من الفهرس 0 ويزيد العداد بمقدار 1 مع كل مقارنة.',
        isNotFound
          ? 'الهدف غير موجود، لذا يجب فحص جميع العناصر n.'
          : `يتوقف البحث فوراً عند الفهرس [${sim.foundIndex}] بعد (${sim.foundIndex} + 1) مقارنة.`,
      ],
      hintsEn: [
        'Scanning begins at index 0 and adds 1 comparison per checked slot.',
        isNotFound
          ? 'Target is absent, so all n elements must be scanned.'
          : `Stops immediately at index [${sim.foundIndex}] after (${sim.foundIndex} + 1) comparisons.`,
      ],
      explanationAr: isNotFound
        ? `الهدف ${target} غير موجود؛ فحص البحث الخطي جميع العناصر (${ans}) ثم أرجع -1.`
        : `عُثر على الهدف ${target} عند الفهرس [${sim.foundIndex}] وتوقّف فوراً بعد ${ans} مقارنة.`,
      explanationEn: isNotFound
        ? `Target ${target} is absent; Linear Search checked all ${ans} elements and returned -1.`
        : `Found ${target} at index [${sim.foundIndex}] and exited early after ${ans} comparison(s).`,
      visualProof: { type: 'linear-search', array, target },
    };
  }

  // Ask returned index
  const ans = sim.foundIndex;
  const distractors = isNotFound
    ? [
        { labelAr: '0', labelEn: '0' },
        { labelAr: `${array.length}`, labelEn: `${array.length}` },
        { labelAr: `${array.length - 1}`, labelEn: `${array.length - 1}` },
      ]
    : [
        { labelAr: `${ans + 1}`, labelEn: `${ans + 1}` },
        { labelAr: `${Math.max(0, ans - 1)}`, labelEn: `${Math.max(0, ans - 1)}` },
        { labelAr: `${target}`, labelEn: `${target}` },
        { labelAr: '-1', labelEn: '-1' },
      ];

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: `${ans}`, labelEn: `${ans}` },
    distractors,
    (g) => ({ labelAr: `${ans + g + 2}`, labelEn: `${ans + g + 2}` })
  );

  return {
    id,
    seed,
    family: 'linear-search-trace',
    topicId: 'linear-search',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `ماذا تُرجع دالة linear_search([${array.join(', ')}], ${target})؟ (الفهرسة تبدأ من 0)`,
    promptEn: `What does linear_search([${array.join(', ')}], ${target}) return? (0-based indexing)`,
    dataPreview: { kind: 'array', array, target, algo: 'Linear Search' },
    options,
    correctOptionId,
    correctAnswerDisplay: String(ans),
    hintsAr: [
      'الدالة تُرجع فهرس العنصر (index) وليس قيمته، وتبدأ الفهارس من 0.',
      isNotFound ? 'عند عدم وجود الهدف في المصفوفة نُرجع -1 بعد نهاية الحلقة.' : 'عدّ بدءاً من 0 حتى تصل للهدف.',
    ],
    hintsEn: [
      'The function returns the 0-based index, not the element value.',
      isNotFound ? 'If absent, return -1 after the loop ends.' : 'Count positions starting at 0.',
    ],
    explanationAr: isNotFound
      ? `الهدف ${target} غير موجود في المصفوفة، لذا بعد فحص ${sim.totalComparisons} عنصر تُرجع الدالة -1.`
      : `تقع القيمة ${target} في الفهرس [${ans}] (0-based)، لذا تُرجع الدالة ${ans}.`,
    explanationEn: isNotFound
      ? `Target ${target} is not in the array, so after checking ${sim.totalComparisons} elements it returns -1.`
      : `Value ${target} sits at 0-based index [${ans}], so the function returns ${ans}.`,
    visualProof: { type: 'linear-search', array, target },
  };
}

/* =========================================================================
   4. Binary Search Trace Generator (reuses generateBinarySearchSteps)
      Policy: standard variants use strictly increasing unique sorted arrays.
      The `duplicates` variant explicitly asks for first occurrence (Lower Bound).
   ========================================================================= */
function buildBinarySearchQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'duplicates'
      ? 'duplicates'
      : focus === 'mid'
      ? 'mid'
      : focus === 'halving'
      ? 'halving'
      : focus === 'boundary'
      ? 'boundary'
      : focus === 'not-found'
      ? 'not-found'
      : difficulty === 'edge'
      ? rng.pick(['boundary', 'not-found', 'duplicates'])
      : rng.pick(['mid', 'halving', 'not-found']);

  if (mode === 'duplicates') {
    const base = rng.uniqueSortedInts(4, 4, 6);
    const dupVal = base[rng.int(0, base.length - 1)];
    const array = [...base, dupVal, dupVal].sort((a, b) => a - b);
    const firstIdx = findLowerBound(array, dupVal);
    const lastIdx = array.lastIndexOf(dupVal);
    const mistakeCode = 'CHECKPOINT_BSMC-3';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `الفهرس ${firstIdx}`, labelEn: `Index ${firstIdx}` },
      [
        { labelAr: `الفهرس ${lastIdx}`, labelEn: `Index ${lastIdx}` },
        { labelAr: `الفهرس ${firstIdx + 1}`, labelEn: `Index ${firstIdx + 1}` },
        { labelAr: `الفهرس ${Math.max(0, firstIdx - 1)}`, labelEn: `Index ${Math.max(0, firstIdx - 1)}` },
        { labelAr: '-1', labelEn: '-1' },
      ],
      (g) => ({ labelAr: `الفهرس ${array.length + g}`, labelEn: `Index ${array.length + g}` })
    );

    return {
      id,
      seed,
      family: 'binary-search-trace',
      topicId: 'binary-search',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `المصفوفة المرتبة التالية تحتوي على تكرارات: [${array.join(', ')}]. باستخدام البحث الثنائي لإيجاد أول ظهور (Lower Bound) للهدف ${dupVal}، ما هو الفهرس الصحيح؟`,
      promptEn: `This sorted array contains duplicates: [${array.join(', ')}]. Using Binary Search for the first occurrence (Lower Bound) of ${dupVal}, which index is returned?`,
      dataPreview: { kind: 'array', array, target: dupVal, algo: 'Binary Search (Lower Bound)' },
      options,
      correctOptionId,
      correctAnswerDisplay: String(firstIdx),
      hintsAr: [
        'عند العثور على الهدف لا نتوقف فوراً — بل نحفظ mid ونبحث يساراً (high = mid - 1).',
        'الفهرسة تبدأ من 0 من أقصى اليسار.',
      ],
      hintsEn: [
        'On match, record mid and keep searching left (high = mid - 1).',
        'Indices are 0-based from the left.',
      ],
      explanationAr: `أول ظهور للقيمة ${dupVal} في [${array.join(', ')}] هو الفهرس [${firstIdx}] (Lower Bound).`,
      explanationEn: `The first occurrence (Lower Bound) of ${dupVal} in [${array.join(', ')}] is index [${firstIdx}].`,
      visualProof: { type: 'binary-search', array, target: dupVal },
    };
  }

  if (mode === 'boundary') {
    const useSingle = rng.bool(0.5);
    const array = useSingle ? [rng.int(10, 50)] : rng.uniqueSortedInts(7, 3, 6);
    const target = useSingle
      ? rng.bool(0.6)
        ? array[0]
        : array[0] + 5
      : rng.bool(0.5)
      ? array[0]
      : array[array.length - 1];
    const sim = generateBinarySearchSteps(array, target);
    const ans = sim.totalComparisons;
    const mistakeCode = 'BS_OFF_BY_ONE_SINGLE';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `${ans} مقارنة (النتيجة: ${sim.foundIndex})`, labelEn: `${ans} comparison(s) (result: ${sim.foundIndex})` },
      [
        { labelAr: `0 مقارنة (النتيجة: -1)`, labelEn: `0 comparisons (result: -1)` },
        { labelAr: `${ans + 1} مقارنة (النتيجة: ${sim.foundIndex})`, labelEn: `${ans + 1} comparison(s) (result: ${sim.foundIndex})` },
        { labelAr: `${ans} مقارنة (النتيجة: ${sim.foundIndex === -1 ? 0 : -1})`, labelEn: `${ans} comparison(s) (result: ${sim.foundIndex === -1 ? 0 : -1})` },
        { labelAr: `${Math.max(1, ans - 1)} مقارنة (النتيجة: -1)`, labelEn: `${Math.max(1, ans - 1)} comparison(s) (result: -1)` },
      ],
      (g) => ({
        labelAr: `${ans + g + 2} مقارنة (النتيجة: -1)`,
        labelEn: `${ans + g + 2} comparison(s) (result: -1)`,
      })
    );

    return {
      id,
      seed,
      family: 'binary-search-trace',
      topicId: 'binary-search',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `مع شرط الحلقة الصحيح while low <= high على المصفوفة المرتّبة الفريدة [${array.join(', ')}] والهدف ${target}، كم مقارنة ينفذ البحث الثنائي وما النتيجة؟`,
      promptEn: `Using while low <= high on unique sorted array [${array.join(', ')}] for target ${target}, how many comparisons run and what is returned?`,
      dataPreview: { kind: 'array', array, target, algo: 'Binary Search' },
      options,
      correctOptionId,
      correctAnswerDisplay: `${ans} cmp, result=${sim.foundIndex}`,
      hintsAr: [
        'الشرط low <= high يضمن فحص آخر خانة عندما يتساوى low و high.',
        'ابدأ بـ mid = floor((low + high) / 2) وتتبع تحديث الحدود حتى التطابق أو الانهيار.',
      ],
      hintsEn: [
        'The <= condition ensures the final slot is checked when low == high.',
        'Start at mid = floor((low + high) / 2) and trace until match or collapse.',
      ],
      explanationAr: `ينفّذ البحث الثنائي ${ans} مقارنة على [${array.join(', ')}] وتكون النتيجة النهائية ${sim.foundIndex}.`,
      explanationEn: `Binary Search runs ${ans} comparison(s) on [${array.join(', ')}] and returns ${sim.foundIndex}.`,
      visualProof: { type: 'binary-search', array, target },
    };
  }

  // Strictly increasing duplicate-free sorted arrays for standard mid / halving / not-found
  const len = difficulty === 'foundations' ? rng.int(5, 7) : rng.int(7, 9);
  const array = rng.uniqueSortedInts(len, 2, 7);

  if (mode === 'mid') {
    const low = 0;
    const high = array.length - 1;
    const mid = Math.floor((low + high) / 2);
    const target = array[rng.int(0, array.length - 1)];
    const mistakeCode = 'PRAC_BS_MID_CALC';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `mid = ${mid} (القيمة ${array[mid]})`, labelEn: `mid = ${mid} (value ${array[mid]})` },
      [
        {
          labelAr: `mid = ${Math.min(high, mid + 1)} (القيمة ${array[Math.min(high, mid + 1)]})`,
          labelEn: `mid = ${Math.min(high, mid + 1)} (value ${array[Math.min(high, mid + 1)]})`,
        },
        {
          labelAr: `mid = ${Math.max(0, mid - 1)} (القيمة ${array[Math.max(0, mid - 1)]})`,
          labelEn: `mid = ${Math.max(0, mid - 1)} (value ${array[Math.max(0, mid - 1)]})`,
        },
        {
          labelAr: `mid = 0 (القيمة ${array[0]})`,
          labelEn: `mid = 0 (value ${array[0]})`,
        },
      ],
      (g) => ({
        labelAr: `mid = ${mid + g + 1}`,
        labelEn: `mid = ${mid + g + 1}`,
      })
    );

    return {
      id,
      seed,
      family: 'binary-search-trace',
      topicId: 'binary-search',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `المصفوفة المرتّبة (دون تكرار): [${array.join(', ')}] (low = ${low}, high = ${high}). ما هو أول مؤشر منتصف mid = ⌊(low + high) / 2⌋ وقيمته؟`,
      promptEn: `Unique sorted array: [${array.join(', ')}] (low = ${low}, high = ${high}). What is the first midpoint mid = floor((low + high) / 2) and its value?`,
      dataPreview: { kind: 'array', array, target, algo: 'Binary Search' },
      options,
      correctOptionId,
      correctAnswerDisplay: `mid=${mid} (${array[mid]})`,
      hintsAr: [
        `اجمع low (${low}) و high (${high}) ثم اقسم على 2 للأسفل.`,
        'اقرأ العنصر array[mid] باستخدام الفهرسة بدءاً من 0.',
      ],
      hintsEn: [
        `Add low (${low}) + high (${high}) and floor-divide by 2.`,
        'Read array[mid] using 0-based indexing.',
      ],
      explanationAr: `mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}، وقيمته array[${mid}] = ${array[mid]}.`,
      explanationEn: `mid = floor((${low} + ${high}) / 2) = ${mid}, and array[${mid}] = ${array[mid]}.`,
      visualProof: { type: 'binary-search', array, target },
    };
  }

  if (mode === 'not-found') {
    // Pick an absent value strictly inside the range (between two neighbors) or outside
    const gapIdx = rng.int(0, array.length - 2);
    const target =
      array[gapIdx + 1] - array[gapIdx] >= 2
        ? array[gapIdx] + 1
        : array[array.length - 1] + 5;
    const sim = generateBinarySearchSteps(array, target);
    const ans = sim.totalComparisons;
    const mistakeCode = 'PRAC_BS_NOT_FOUND_COLLAPSE';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `-1 بعد ${ans} مقارنة`, labelEn: `-1 after ${ans} comparison(s)` },
      [
        { labelAr: `-1 بعد ${array.length} مقارنة`, labelEn: `-1 after ${array.length} comparison(s)` },
        { labelAr: `-1 بعد ${Math.max(1, ans - 1)} مقارنة`, labelEn: `-1 after ${Math.max(1, ans - 1)} comparison(s)` },
        { labelAr: `0 بعد ${ans} مقارنة`, labelEn: `0 after ${ans} comparison(s)` },
        { labelAr: `-1 بعد ${ans + 1} مقارنة`, labelEn: `-1 after ${ans + 1} comparison(s)` },
      ],
      (g) => ({
        labelAr: `-1 بعد ${ans + g + 2} مقارنة`,
        labelEn: `-1 after ${ans + g + 2} comparison(s)`,
      })
    );

    return {
      id,
      seed,
      family: 'binary-search-trace',
      topicId: 'binary-search',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `المصفوفة المرتّبة الفريدة [${array.join(', ')}] (الطول ${array.length}). ماذا يُرجع البحث الثنائي عند البحث عن الهدف ${target} وكم مقارنة يستغرق؟`,
      promptEn: `Unique sorted array [${array.join(', ')}] (length ${array.length}). What does Binary Search return for target ${target} and how many comparisons does it take?`,
      dataPreview: { kind: 'array', array, target, algo: 'Binary Search' },
      options,
      correctOptionId,
      correctAnswerDisplay: `-1 (${ans} cmp)`,
      hintsAr: [
        'الهدف غير موجود — استبعد نصف المصفوفة عند كل خطوة حتى تصبح low > high.',
        'احسب عدد خطوات المقارنة قبل انهيار النافذة فقط.',
      ],
      hintsEn: [
        'Target is absent — halve the active window until low > high.',
        'Count only the element comparisons before the window collapses.',
      ],
      explanationAr: `لا يوجد ${target}؛ انهار النطاق (low > high) بعد ${ans} مقارنة فقط (مقابل ${array.length} للخطي) وأرجع -1.`,
      explanationEn: `${target} is absent; low > high collapsed after only ${ans} comparison(s) (vs ${array.length} for Linear) and returned -1.`,
      visualProof: { type: 'binary-search', array, target },
    };
  }

  // Halving step 1 bound update
  const mid = Math.floor((array.length - 1) / 2);
  const goRight = rng.bool(0.5);
  const target = goRight
    ? array[rng.int(mid + 1, array.length - 1)]
    : array[rng.int(0, mid - 1)];
  const nextLow = goRight ? mid + 1 : 0;
  const nextHigh = goRight ? array.length - 1 : mid - 1;
  const mistakeCode = 'PRAC_BS_HALVING_BOUND';

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: `low = ${nextLow}, high = ${nextHigh}`, labelEn: `low = ${nextLow}, high = ${nextHigh}` },
    [
      {
        labelAr: `low = ${goRight ? mid : 0}, high = ${goRight ? array.length - 1 : mid}`,
        labelEn: `low = ${goRight ? mid : 0}, high = ${goRight ? array.length - 1 : mid}`,
      },
      {
        labelAr: `low = ${goRight ? 0 : mid + 1}, high = ${goRight ? mid - 1 : array.length - 1}`,
        labelEn: `low = ${goRight ? 0 : mid + 1}, high = ${goRight ? mid - 1 : array.length - 1}`,
      },
      {
        labelAr: `low = ${goRight ? mid + 1 : 0}, high = ${goRight ? mid + 1 : mid - 1}`,
        labelEn: `low = ${goRight ? mid + 1 : 0}, high = ${goRight ? mid + 1 : mid - 1}`,
      },
    ],
    (g) => ({
      labelAr: `low = ${g}, high = ${array.length - 1 + g}`,
      labelEn: `low = ${g}, high = ${array.length - 1 + g}`,
    })
  );

  return {
    id,
    seed,
    family: 'binary-search-trace',
    topicId: 'binary-search',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `المصفوفة المرتّبة الفريدة [${array.join(', ')}] والهدف ${target}. بعد مقارنة أول منتصف mid = ${mid} (القيمة ${array[mid]})، ما هما الحدان الجديدان (low, high)؟`,
    promptEn: `Unique sorted array [${array.join(', ')}] for target ${target}. After checking first midpoint mid = ${mid} (value ${array[mid]}), what are the new (low, high) bounds?`,
    dataPreview: { kind: 'array', array, target, algo: 'Binary Search' },
    options,
    correctOptionId,
    correctAnswerDisplay: `low=${nextLow}, high=${nextHigh}`,
    hintsAr: [
      `قارن array[${mid}] (${array[mid]}) بالهدف (${target}).`,
      goRight
        ? 'الهدف أكبر من المنتصف، لذا استبعد النصف الأيسر مع mid نفسه (low = mid + 1).'
        : 'الهدف أصغر من المنتصف، لذا استبعد النصف الأيمن مع mid نفسه (high = mid - 1).',
    ],
    hintsEn: [
      `Compare array[${mid}] (${array[mid]}) against target (${target}).`,
      goRight
        ? 'Target is larger — discard the left half including mid (low = mid + 1).'
        : 'Target is smaller — discard the right half including mid (high = mid - 1).',
    ],
    explanationAr: goRight
      ? `لأن ${array[mid]} < ${target}، نستبعد [0..${mid}] وتصبح النافذة الجديدة [${nextLow}..${nextHigh}].`
      : `لأن ${array[mid]} > ${target}، نستبعد [${mid}..${array.length - 1}] وتصبح النافذة الجديدة [${nextLow}..${nextHigh}].`,
    explanationEn: goRight
      ? `Since ${array[mid]} < ${target}, discard [0..${mid}], yielding [${nextLow}..${nextHigh}].`
      : `Since ${array[mid]} > ${target}, discard [${mid}..${array.length - 1}], yielding [${nextLow}..${nextHigh}].`,
    visualProof: { type: 'binary-search', array, target },
  };
}

/* =========================================================================
   5. RAM & Circular Buffer Address Generator (reuses workspaceMemory.js)
   ========================================================================= */
function buildMemoryQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'circular-wrap'
      ? 'circular-wrap'
      : focus === 'resize'
      ? 'resize'
      : focus === 'ram-offset'
      ? 'ram-offset'
      : difficulty === 'foundations'
      ? rng.pick(['ram-offset', 'circular-wrap'])
      : rng.pick(['ram-offset', 'circular-wrap', 'resize']);

  if (mode === 'circular-wrap') {
    const init = rng.uniqueUnsortedInts(4, 10, 8);
    let mem = createQueueMemory(init, { backing: 'circular', baseAddr: 0x2000, elemBytes: 4 });
    const dequeues = rng.int(2, 3);
    for (let i = 0; i < dequeues; i += 1) {
      mem = memDequeueQueue(mem);
    }
    const enqueues = rng.int(2, 3);
    const added = [];
    for (let i = 0; i < enqueues; i += 1) {
      const v = rng.int(50, 99);
      added.push(v);
      mem = memEnqueueQueue(mem, [v]);
    }
    const nextRear = (mem.frontIdx + mem.count) % mem.capacity;
    const mistakeCode = 'PRAC_CIRCULAR_MODULO_WRAP';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `الفهرس [${nextRear}]`, labelEn: `Slot [${nextRear}]` },
      [
        { labelAr: `الفهرس [${mem.frontIdx + mem.count}]`, labelEn: `Slot [${mem.frontIdx + mem.count}]` },
        { labelAr: `الفهرس [${(mem.frontIdx + mem.count - 1 + mem.capacity) % mem.capacity}]`, labelEn: `Slot [${(mem.frontIdx + mem.count - 1 + mem.capacity) % mem.capacity}]` },
        { labelAr: `الفهرس [${mem.count % mem.capacity}]`, labelEn: `Slot [${mem.count % mem.capacity}]` },
        { labelAr: `الفهرس [${mem.frontIdx}]`, labelEn: `Slot [${mem.frontIdx}]` },
      ],
      (g) => ({
        labelAr: `الفهرس [${(nextRear + g) % (mem.capacity + 2)}]`,
        labelEn: `Slot [${(nextRear + g) % (mem.capacity + 2)}]`,
      })
    );

    return {
      id,
      seed,
      family: 'memory-address',
      topicId: 'queue',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `طابور دائري بسعة capacity = ${mem.capacity}. حالياً front = ${mem.frontIdx} و count = ${mem.count}. في أي خانة ستُكتب القيمة القادمة عند enqueue()؟`,
      promptEn: `Circular Queue has capacity = ${mem.capacity}. Currently front = ${mem.frontIdx} and count = ${mem.count}. Which slot index will the next enqueue() write to?`,
      dataPreview: { kind: 'memory', capacity: mem.capacity, frontIdx: mem.frontIdx, count: mem.count },
      options,
      correctOptionId,
      correctAnswerDisplay: String(nextRear),
      hintsAr: [
        'لا تنس عملية باقي القسمة الدائرية (% capacity).',
        `الصيغة: (front + count) % capacity = (${mem.frontIdx} + ${mem.count}) % ${mem.capacity}.`,
      ],
      hintsEn: [
        'Don’t forget modulo wrap-around (% capacity).',
        `Formula: (front + count) % capacity = (${mem.frontIdx} + ${mem.count}) % ${mem.capacity}.`,
      ],
      explanationAr: `(${mem.frontIdx} + ${mem.count}) % ${mem.capacity} = ${nextRear}` + `\u200F، لذا تلتف الكتابة إلى الخانة [${nextRear}].`,
      explanationEn: `(${mem.frontIdx} + ${mem.count}) % ${mem.capacity} = ${nextRear}, so enqueue() writes to slot [${nextRear}].`,
      visualProof: {
        type: 'memory',
        subtype: 'circular-queue',
        capacity: mem.capacity,
        baseAddr: mem.baseAddr,
        elemBytes: mem.elemBytes,
        frontIdx: mem.frontIdx,
        count: mem.count,
        slots: [...mem.slots],
        highlightIdx: nextRear,
      },
    };
  }

  if (mode === 'resize') {
    const initialVals = rng.uniqueUnsortedInts(4, 10, 8);
    const startMem = createStackMemory(initialVals, {
      backing: 'dynamic',
      baseAddr: 0x1000,
      elemBytes: 4,
    });
    const extraVal = rng.int(60, 99);
    const res = memPushStack(startMem, initialVals, [extraVal]);
    const newCap = res.mem.capacity;
    const copies = res.mem.copies;
    const mistakeCode = 'PRAC_DYNAMIC_RESIZE_COPIES';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `cap = ${newCap} وعدد النسخ = ${copies}`, labelEn: `cap = ${newCap}, copies = ${copies}` },
      [
        { labelAr: `cap = ${startMem.capacity + 1} وعدد النسخ = 1`, labelEn: `cap = ${startMem.capacity + 1}, copies = 1` },
        { labelAr: `cap = ${newCap} وعدد النسخ = 0`, labelEn: `cap = ${newCap}, copies = 0` },
        { labelAr: `cap = ${newCap} وعدد النسخ = ${newCap}`, labelEn: `cap = ${newCap}, copies = ${newCap}` },
      ],
      (g) => ({
        labelAr: `cap = ${newCap + g * 2} وعدد النسخ = ${copies + g}`,
        labelEn: `cap = ${newCap + g * 2}, copies = ${copies + g}`,
      })
    );

    return {
      id,
      seed,
      family: 'memory-address',
      topicId: 'stack',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `مكدس ديناميكي (2× Growth) ممتلئ بسعة cap = ${startMem.capacity} ويحتوي على ${initialVals.length} عناصر. عند تنفيذ push(${extraVal})، ما السعة الجديدة وكم عنصراً يُنسخ؟`,
      promptEn: `A dynamic array Stack (2× Growth) is full at capacity cap = ${startMem.capacity} with ${initialVals.length} items. On push(${extraVal}), what are the new capacity and copy count?`,
      dataPreview: { kind: 'resize', capacity: startMem.capacity, values: initialVals, extraVal },
      options,
      correctOptionId,
      correctAnswerDisplay: `cap=${newCap}, copies=${copies}`,
      hintsAr: [
        'التوسيع الديناميكي يضاعف السعة (2 × cap) لتقليل تكرار النقل.',
        `تُنسخ جميع العناصر الموجودة قبل الكتابة الجديدة (${initialVals.length} عنصر).`,
      ],
      hintsEn: [
        'Dynamic array resizing doubles capacity (2 × cap).',
        `All ${initialVals.length} existing elements must be copied to the new block.`,
      ],
      explanationAr: `عند امتلاء cap = ${startMem.capacity}، يحجز المحرك مصفوفة جديدة بسعة ${newCap} وينسخ ${copies} عناصر قديمة ثم يكتب ${extraVal}.`,
      explanationEn: `At full cap = ${startMem.capacity}, the engine allocates cap = ${newCap}, copies ${copies} existing items, then writes ${extraVal}.`,
      visualProof: {
        type: 'memory',
        subtype: 'stack-resize',
        oldCap: startMem.capacity,
        newCap,
        copies,
        baseAddr: res.mem.baseAddr,
        elemBytes: res.mem.elemBytes,
        slots: [...res.mem.slots],
        highlightIdx: initialVals.length,
      },
    };
  }

  // RAM offset calculation
  const baseChoices = [0x1000, 0x2000, 0x3000, 0x4000];
  const baseAddr = rng.pick(baseChoices);
  const elemBytes = rng.bool(0.5) ? 4 : 8;
  const idx = rng.int(1, difficulty === 'foundations' ? 4 : 7);
  const correctAddrNum = baseAddr + idx * elemBytes;
  const correctHex = formatHexAddress(correctAddrNum);
  const mistakeCode = 'PRAC_RAM_OFFSET_STRIDE';

  const vals = rng.uniqueUnsortedInts(Math.min(8, idx + 1), 10, 6);
  const mem = createStackMemory(vals, { backing: 'dynamic', baseAddr, elemBytes });

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: correctHex, labelEn: correctHex },
    [
      { labelAr: formatHexAddress(baseAddr + idx), labelEn: formatHexAddress(baseAddr + idx) },
      { labelAr: formatHexAddress(baseAddr + idx * (elemBytes === 4 ? 8 : 4)), labelEn: formatHexAddress(baseAddr + idx * (elemBytes === 4 ? 8 : 4)) },
      { labelAr: formatHexAddress(baseAddr + (idx + 1) * elemBytes), labelEn: formatHexAddress(baseAddr + (idx + 1) * elemBytes) },
      { labelAr: formatHexAddress(baseAddr + Math.max(0, idx - 1) * elemBytes), labelEn: formatHexAddress(baseAddr + Math.max(0, idx - 1) * elemBytes) },
    ],
    (g) => ({
      labelAr: formatHexAddress(correctAddrNum + g * 16),
      labelEn: formatHexAddress(correctAddrNum + g * 16),
    })
  );

  return {
    id,
    seed,
    family: 'memory-address',
    topicId: 'stack',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `مصفوفة متجاورة تبدأ عند العنوان Base = ${formatHexAddress(baseAddr)} وحجم كل عنصر ${elemBytes} بايت. ما عنوان العنصر عند الفهرس [${idx}] بنظام Hex؟`,
    promptEn: `A contiguous array starts at Base = ${formatHexAddress(baseAddr)} with ${elemBytes}-byte elements. What is the hex address of index [${idx}]?`,
    dataPreview: { kind: 'ram', baseAddr: formatHexAddress(baseAddr), elemBytes, index: idx },
    options,
    correctOptionId,
    correctAnswerDisplay: correctHex,
    hintsAr: [
      'العنوان = Base + (index × elemBytes).',
      `احسب ${idx} × ${elemBytes} = ${idx * elemBytes} ثم حوّله إلى Hex وأضفه إلى ${formatHexAddress(baseAddr)}.`,
    ],
    hintsEn: [
      'Address = Base + (index × elemBytes).',
      `Compute ${idx} × ${elemBytes} = ${idx * elemBytes} in hex and add to ${formatHexAddress(baseAddr)}.`,
    ],
    explanationAr: `${formatHexAddress(baseAddr)} + (${idx} × ${elemBytes}) = ${formatHexAddress(baseAddr)} + 0x${(idx * elemBytes).toString(16).toUpperCase()} = ${correctHex}.`,
    explanationEn: `${formatHexAddress(baseAddr)} + (${idx} × ${elemBytes}) = ${formatHexAddress(baseAddr)} + 0x${(idx * elemBytes).toString(16).toUpperCase()} = ${correctHex}.`,
    visualProof: {
      type: 'memory',
      subtype: 'ram-offset',
      baseAddr,
      elemBytes,
      slots: [...mem.slots],
      highlightIdx: idx,
    },
  };
}

/* =========================================================================
   6. Time & Space Complexity Reasoning Generator
   ========================================================================= */
function buildComplexityQuestion(rng, difficulty, focus, id, seed) {
  const mode =
    focus === 'ds-choice'
      ? 'ds-choice'
      : focus === 'cases'
      ? 'cases'
      : focus === 'growth'
      ? 'growth'
      : rng.pick(['growth', 'cases', 'ds-choice']);

  if (mode === 'ds-choice') {
    const scenarios = [
      {
        promptAr: 'تحتاج تنفيذ ميزة التراجع (Undo) في محرر نصوص بحيث يُلغى آخر تعديل أولاً. ما هي البنية الأنسب؟',
        promptEn: 'You need an Undo feature where the most recent edit is reverted first. Which structure fits best?',
        ansAr: 'المكدس (Stack — LIFO)',
        ansEn: 'Stack (LIFO)',
        d: [
          { labelAr: 'الطابور (Queue — FIFO)', labelEn: 'Queue (FIFO)' },
          { labelAr: 'البحث الثنائي (Binary Search)', labelEn: 'Binary Search' },
          { labelAr: 'مصفوفة غير مرتّبة ببحث خطي', labelEn: 'Unsorted array with Linear Search' },
        ],
        explainAr: 'ميزة Undo تعتمد على إخراج آخر إجراء تم تنفيذه أولاً، وهي قاعدة LIFO للمكدس بوقت O(1).',
        explainEn: 'Undo always reverts the latest action first — exact Stack (LIFO) semantics in O(1).',
        mistakeCode: 'CHECKPOINT_DSMC-2',
      },
      {
        promptAr: 'تصل طلبات طباعة بالترتيب ويجب طباعة أقدم طلب أولاً بعدالة تامة. ما هي البنية الأنسب؟',
        promptEn: 'Print jobs arrive sequentially and the oldest job must print first fairly. Which structure fits best?',
        ansAr: 'الطابور (Queue — FIFO)',
        ansEn: 'Queue (FIFO)',
        d: [
          { labelAr: 'المكدس (Stack — LIFO)', labelEn: 'Stack (LIFO)' },
          { labelAr: 'البحث الثنائي (Binary Search)', labelEn: 'Binary Search' },
          { labelAr: 'تغيير سعة مصفوفة ثابتة', labelEn: 'Fixed array resize' },
        ],
        explainAr: 'ترتيب الخدمة العادل من الأقدم للأحدث يطابق قاعدة FIFO للطابور (enqueue/dequeue) في O(1).',
        explainEn: 'Fair first-come-first-served ordering matches Queue (FIFO) in O(1).',
        mistakeCode: 'CHECKPOINT_DSMC-2',
      },
      {
        promptAr: 'لديك قائمة أرقام غير مرتّبة وتريد البحث فيها مرة واحدة فقط عن هدف. ما الخوارزمية الأنسب بدون تكلفة فرز؟',
        promptEn: 'You have an unsorted list and need a single lookup without paying sorting cost. Which algorithm fits best?',
        ansAr: 'البحث الخطي (Linear Search — O(n))',
        ansEn: 'Linear Search — O(n)',
        d: [
          { labelAr: 'البحث الثنائي مباشرةً دون ترتيب', labelEn: 'Binary Search directly (unsorted)' },
          { labelAr: 'المكدس (Stack — push/pop)', labelEn: 'Stack (push/pop)' },
          { labelAr: 'الطابور الدائري (Circular Queue)', labelEn: 'Circular Queue' },
        ],
        explainAr: 'البحث الثنائي يفشل على البيانات غير المرتّبة، لذا البحث الخطي O(n) هو الصحيح والأسرع لبحث واحد دون فرز.',
        explainEn: 'Binary Search fails on unsorted data; Linear Search O(n) is correct and avoids sorting cost for one lookup.',
        mistakeCode: 'CHECKPOINT_DSMC-2',
      },
    ];
    const sc = rng.pick(scenarios);
    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: sc.ansAr, labelEn: sc.ansEn },
      sc.d,
      (g) => ({ labelAr: `خيار إضافي ${g}`, labelEn: `Other option ${g}` })
    );

    return {
      id,
      seed,
      family: 'complexity',
      topicId: 'algo-intro',
      conceptKey: resolveMisconception(sc.mistakeCode).conceptKey,
      difficulty,
      mistakeCode: sc.mistakeCode,
      promptAr: sc.promptAr,
      promptEn: sc.promptEn,
      dataPreview: { kind: 'constraint', textAr: 'اختر البنية/الخوارزمية المطابقة للشرط', textEn: 'Match the constraint to the optimal approach' },
      options,
      correctOptionId,
      correctAnswerDisplay: sc.ansEn,
      hintsAr: [
        'حدّد أولاً: هل الترتيب LIFO أم FIFO أم بحث على بيانات غير مرتبة؟',
        'تحقّق من الشروط المسبقة لكل خوارزمية قبل الاختيار.',
      ],
      hintsEn: [
        'Identify whether the constraint is LIFO, FIFO, or unsorted single-pass lookup.',
        'Always check algorithm preconditions before picking.',
      ],
      explanationAr: sc.explainAr,
      explanationEn: sc.explainEn,
      visualProof: { type: 'complexity', n: 1024, linearWorst: 1024, binaryWorst: 11, linearBest: 1, binaryBest: 1 },
    };
  }

  const powers = difficulty === 'foundations' ? [16, 32, 64] : [128, 256, 1024, 4096];
  const n = rng.pick(powers);
  const binaryWorst = Math.floor(Math.log2(n)) + 1;
  const linearWorst = n;

  if (mode === 'cases') {
    const askBinary = rng.bool(0.5);
    const askBest = rng.bool(0.5);
    const ans = askBest ? 1 : askBinary ? binaryWorst : linearWorst;
    const mistakeCode = 'PRAC_COMPLEXITY_CASES';

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `${ans} مقارنة`, labelEn: `${ans} comparison(s)` },
      [
        { labelAr: `${askBest ? binaryWorst : 1} مقارنة`, labelEn: `${askBest ? binaryWorst : 1} comparison(s)` },
        { labelAr: `${askBinary ? linearWorst : binaryWorst} مقارنة`, labelEn: `${askBinary ? linearWorst : binaryWorst} comparison(s)` },
        { labelAr: `${Math.max(2, Math.round(n / 2))} مقارنة`, labelEn: `${Math.max(2, Math.round(n / 2))} comparison(s)` },
        { labelAr: `${ans + 2} مقارنة`, labelEn: `${ans + 2} comparison(s)` },
      ],
      (g) => ({ labelAr: `${ans + g + 3} مقارنة`, labelEn: `${ans + g + 3} comparison(s)` })
    );

    const algoLabel = askBinary ? 'Binary Search' : 'Linear Search';
    const caseAr = askBest ? 'أفضل حالة (Best Case)' : 'أسوأ حالة (Worst Case)';
    const caseEn = askBest ? 'Best Case' : 'Worst Case';

    return {
      id,
      seed,
      family: 'complexity',
      topicId: 'algo-intro',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `في مصفوفة مرتّبة بحجم n = ${n.toLocaleString()}، ما عدد المقارنات في ${caseAr} لخوارزمية ${algoLabel}؟`,
      promptEn: `In a sorted array of n = ${n.toLocaleString()}, how many comparisons occur in the ${caseEn} of ${algoLabel}?`,
      dataPreview: { kind: 'complexity', n, algo: algoLabel, caseLabel: caseEn },
      options,
      correctOptionId,
      correctAnswerDisplay: String(ans),
      hintsAr: [
        askBest ? 'في أفضل حالة يُعثر على الهدف من أول مقارنة.' : 'في أسوأ حالة يكون الهدف مفقوداً أو في أبعد خانة ممكنة.',
        askBinary ? 'للبحث الثنائي: أسوأ حالة = ⌊log₂(n)⌋ + 1.' : 'للبحث الخطي: أسوأ حالة = n مقارنة.',
      ],
      hintsEn: [
        askBest ? 'In Best Case, the very first checked slot matches.' : 'In Worst Case, the target is absent or checked last.',
        askBinary ? 'Binary Search worst case = floor(log₂(n)) + 1.' : 'Linear Search worst case = n comparisons.',
      ],
      explanationAr: askBest
        ? `في أفضل حالة لـ ${algoLabel} يتطابق الهدف مع أول عنصر مفحوص، فتنفّذ مقارنة واحدة (O(1)).`
        : askBinary
        ? `في أسوأ حالة للبحث الثنائي عند n = ${n.toLocaleString()}، عدد المقارنات = ⌊log₂(${n})⌋ + 1 = ${binaryWorst}.`
        : `في أسوأ حالة للبحث الخطي عند n = ${n.toLocaleString()}، تُفحص جميع العناصر (${linearWorst} مقارنة).`,
      explanationEn: askBest
        ? `In ${algoLabel} Best Case, the first inspected element matches (1 comparison, O(1)).`
        : askBinary
        ? `Binary Search worst case for n = ${n.toLocaleString()} is floor(log₂(${n})) + 1 = ${binaryWorst}.`
        : `Linear Search worst case for n = ${n.toLocaleString()} scans all ${linearWorst} elements.`,
      visualProof: { type: 'complexity', n, linearWorst, binaryWorst, linearBest: 1, binaryBest: 1 },
    };
  }

  // Growth scaling question
  const askDoubleDelta = rng.bool(0.5);
  const mistakeCode = 'PRAC_COMPLEXITY_GROWTH';
  if (askDoubleDelta) {
    const doubled = n * 2;
    const bsDoubled = Math.floor(Math.log2(doubled)) + 1;
    const delta = bsDoubled - binaryWorst;

    const { options, correctOptionId } = buildUniqueOptions(
      rng,
      { labelAr: `+${delta} مقارنة فقط (تصبح ${bsDoubled})`, labelEn: `+${delta} comparison only (becomes ${bsDoubled})` },
      [
        { labelAr: `تتضاعف إلى ${binaryWorst * 2} مقارنة`, labelEn: `Doubles to ${binaryWorst * 2} comparisons` },
        { labelAr: `تزيد بمقدار +${n} مقارنة`, labelEn: `Increases by +${n} comparisons` },
        { labelAr: `تبقى ثابتة تماماً (${binaryWorst})`, labelEn: `Stays identical (${binaryWorst})` },
      ],
      (g) => ({
        labelAr: `تصبح ${binaryWorst + g + 2} مقارنة`,
        labelEn: `Becomes ${binaryWorst + g + 2} comparisons`,
      })
    );

    return {
      id,
      seed,
      family: 'complexity',
      topicId: 'algo-intro',
      conceptKey: resolveMisconception(mistakeCode).conceptKey,
      difficulty,
      mistakeCode,
      promptAr: `إذا ضاعفنا حجم مصفوفة مرتّبة من n = ${n.toLocaleString()} إلى ${doubled.toLocaleString()}، كيف تتغيّر أسوأ حالة في البحث الثنائي O(log n)؟`,
      promptEn: `If a sorted array doubles from n = ${n.toLocaleString()} to ${doubled.toLocaleString()}, how does Binary Search worst-case O(log n) change?`,
      dataPreview: { kind: 'complexity', n: doubled, prevN: n, algo: 'Binary Search' },
      options,
      correctOptionId,
      correctAnswerDisplay: `+${delta} (${bsDoubled})`,
      hintsAr: [
        'الخطوة الأولى في البحث الثنائي تقسم المصفوفة الضخمة إلى نصفين فوراً.',
        `log₂(2n) = log₂(n) + 1.`,
      ],
      hintsEn: [
        'The very first Binary Search step cuts 2n right back down to n.',
        'log₂(2n) = log₂(n) + 1.',
      ],
      explanationAr: `عند مضاعفة n من ${n} إلى ${doubled} يزداد أسوأ عدد مقارنات بمقدار +${delta} فقط (من ${binaryWorst} إلى ${bsDoubled}).`,
      explanationEn: `Doubling n from ${n} to ${doubled} adds only +${delta} worst-case comparison (${binaryWorst} → ${bsDoubled}).`,
      visualProof: { type: 'complexity', n: doubled, linearWorst: doubled, binaryWorst: bsDoubled, linearBest: 1, binaryBest: 1 },
    };
  }

  const { options, correctOptionId } = buildUniqueOptions(
    rng,
    { labelAr: `${binaryWorst} مقارنة`, labelEn: `${binaryWorst} comparisons` },
    [
      { labelAr: `${linearWorst} مقارنة`, labelEn: `${linearWorst} comparisons` },
      { labelAr: `${Math.round(n / 2)} مقارنة`, labelEn: `${Math.round(n / 2)} comparisons` },
      { labelAr: `${binaryWorst * 2} مقارنة`, labelEn: `${binaryWorst * 2} comparisons` },
      { labelAr: '1 مقارنة', labelEn: '1 comparison' },
    ],
    (g) => ({ labelAr: `${binaryWorst + g + 3} مقارنة`, labelEn: `${binaryWorst + g + 3} comparisons` })
  );

  return {
    id,
    seed,
    family: 'complexity',
    topicId: 'algo-intro',
    conceptKey: resolveMisconception(mistakeCode).conceptKey,
    difficulty,
    mistakeCode,
    promptAr: `ما أقصى عدد مقارنات (أسوأ حالة) قد يحتاجه البحث الثنائي على مصفوفة مرتّبة حجمها n = ${n.toLocaleString()}؟`,
    promptEn: `What is the maximum number of comparisons Binary Search needs on a sorted array of size n = ${n.toLocaleString()}?`,
    dataPreview: { kind: 'complexity', n, algo: 'Binary Search' },
    options,
    correctOptionId,
    correctAnswerDisplay: String(binaryWorst),
    hintsAr: [
      'احسب عدد مرات تنصيف n حتى لا يتبقّى أي عنصر.',
      `⌊log₂(${n})⌋ + 1.`,
    ],
    hintsEn: [
      'Count how many times n can be halved before the range collapses.',
      `floor(log₂(${n})) + 1.`,
    ],
    explanationAr: `لأن ${n} = 2^${Math.round(Math.log2(n))}، يحتاج البحث الثنائي في أسوأ حالة إلى ${binaryWorst} مقارنة فقط مقابل ${linearWorst.toLocaleString()} في البحث الخطي.`,
    explanationEn: `Since ${n} = 2^${Math.round(Math.log2(n))}, Binary Search takes at most ${binaryWorst} comparisons vs ${linearWorst.toLocaleString()} for Linear Search.`,
    visualProof: { type: 'complexity', n, linearWorst, binaryWorst, linearBest: 1, binaryBest: 1 },
  };
}

/**
 * Generates one pure, deterministic practice question.
 */
export function generateQuestion({
  family = 'stack-trace',
  difficulty = 'exam',
  seed = 'SIM-DEFAULT',
  index = 0,
  focus = null,
} = {}) {
  const safeFamily = FAMILY_ID_SET.has(family) ? family : 'stack-trace';
  const safeDiff = PRACTICE_DIFFICULTIES.includes(difficulty) ? difficulty : 'exam';
  const safeSeed = String(seed || 'SIM-DEFAULT');
  const rng = createSeededRng(`${safeSeed}:${safeFamily}:${safeDiff}:${index}:${focus || ''}`);
  const id = `${safeSeed}:${safeFamily}:${safeDiff}:${index}${focus ? `:${focus}` : ''}`;

  switch (safeFamily) {
    case 'queue-trace':
      return buildQueueQuestion(rng, safeDiff, focus, id, safeSeed);
    case 'linear-search-trace':
      return buildLinearSearchQuestion(rng, safeDiff, focus, id, safeSeed);
    case 'binary-search-trace':
      return buildBinarySearchQuestion(rng, safeDiff, focus, id, safeSeed);
    case 'memory-address':
      return buildMemoryQuestion(rng, safeDiff, focus, id, safeSeed);
    case 'complexity':
      return buildComplexityQuestion(rng, safeDiff, focus, id, safeSeed);
    case 'stack-trace':
    default:
      return buildStackQuestion(rng, safeDiff, focus, id, safeSeed);
  }
}

/**
 * Generates a full deterministic practice or exam session.
 */
export function generatePracticeSession({
  topics = null,
  difficulty = 'exam',
  count = 5,
  seed = 'SIM-DEFAULT',
  mode = 'guided',
  mistakeCode = null,
  focusCodes = [],
} = {}) {
  const safeDiff = PRACTICE_DIFFICULTIES.includes(difficulty) ? difficulty : 'exam';
  const safeCount = Math.max(1, Math.min(20, Math.round(Number(count) || 5)));
  const safeSeed = String(seed || 'SIM-DEFAULT');
  const safeMode = mode === 'exam' ? 'exam' : 'guided';

  let plan = [];
  if (mistakeCode) {
    const meta = resolveMisconception(mistakeCode);
    const fam = meta.practiceFamily && FAMILY_ID_SET.has(meta.practiceFamily)
      ? meta.practiceFamily
      : 'stack-trace';
    plan = Array.from({ length: safeCount }, () => ({
      family: fam,
      focus: meta.practiceFocus || null,
    }));
  } else if (Array.isArray(focusCodes) && focusCodes.length > 0) {
    const targets = focusCodes
      .map((c) => resolveMisconception(c))
      .filter((m) => m.practiceFamily && FAMILY_ID_SET.has(m.practiceFamily));
    if (targets.length > 0) {
      plan = Array.from({ length: safeCount }, (_, i) => {
        const t = targets[i % targets.length];
        return { family: t.practiceFamily, focus: t.practiceFocus || null };
      });
    }
  }

  if (plan.length === 0) {
    const validTopics = Array.isArray(topics)
      ? topics.filter((t) => FAMILY_ID_SET.has(t))
      : [];
    const pool = validTopics.length > 0 ? validTopics : PRACTICE_FAMILIES.map((f) => f.id);
    const orderRng = createSeededRng(`${safeSeed}:order:${safeDiff}`);
    const rotated = pool.length > 1 ? orderRng.shuffle(pool) : pool;
    plan = Array.from({ length: safeCount }, (_, i) => ({
      family: rotated[i % rotated.length],
      focus: null,
    }));
  }

  const questions = plan.map((slot, index) =>
    generateQuestion({
      family: slot.family,
      difficulty: safeDiff,
      seed: safeSeed,
      index,
      focus: slot.focus,
    })
  );

  const sessionId = `${safeSeed}-${safeMode}-${safeDiff}-${safeCount}-${mistakeCode || (topics?.join(',') || 'all')}`;

  return {
    sessionId,
    seed: safeSeed,
    mode: safeMode,
    topics: [...new Set(plan.map((p) => p.family))],
    difficulty: safeDiff,
    count: safeCount,
    mistakeCode: mistakeCode ? String(mistakeCode).toUpperCase() : null,
    questions,
  };
}
