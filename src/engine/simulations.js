/**
 * SIMULAR Deterministic Client-Side Simulation Engine
 * Implements a unified simulation contract across Stack, Queue, Array (Binary Search & Bubble Sort),
 * and CPU Scheduling (FCFS & Round Robin), producing immutable StepFrames, metrics, and rule-checked diagnostics.
 */

export const STACK_PREDICT_CHECKPOINTS = [
  {
    id: 'stack-cp-1',
    stepIndex: 1,
    questionAr: 'المكدس يحتوي حالياً على [10, 20] و 20 هو Top. ماذا يحدث عند تنفيذ push(35)؟',
    questionEn: 'The stack holds [10, 20] with 20 as Top. What happens when we run push(35)?',
    codeSnippet: 'push(35)',
    options: [
      { id: 'bottom', labelAr: 'يُضاف في الأسفل ليصبح [35, 10, 20]', labelEn: 'Inserted at bottom → [35, 10, 20]' },
      { id: 'top', labelAr: 'يُضاف في الأعلى ويصبح 35 هو Top الجديد', labelEn: 'Inserted at top → 35 becomes new Top' },
      { id: 'replace', labelAr: 'يستبدل العنصر 20 دون زيادة الحجم', labelEn: 'Replaces 20 without changing size' },
    ],
    correctId: 'top',
    mistakeTag: 'LIFO_INSERT_AT_BOTTOM',
    hintsAr: [
      'تذكّر قاعدة LIFO: الدخول والخروج في المكدس يحدثان من طرف واحد فقط.',
      'العناصر القديمة [10, 20] تبقى في مكانها أسفل المكدس دون إزاحة.',
      'دالة push(35) تضع 35 فوق 20 مباشرةً، فيرتفع مؤشر Top إلى الفهرس [2].',
    ],
    hintsEn: [
      'Remember LIFO: insertions and removals occur only at one end.',
      'Existing items [10, 20] remain untouched beneath the new item.',
      'push(35) places 35 directly above 20, moving Top to index [2].',
    ],
    explainAr: 'عملية push(35) تضع العنصر الجديد فوق القمة الحالية (20) ليصبح المكدس [10, 20, 35] ومؤشر Top = 35.',
    explainEn: 'push(35) places the new item above 20, producing [10, 20, 35] with Top = 35.',
  },
  {
    id: 'stack-cp-2',
    stepIndex: 2,
    questionAr: 'المكدس الآن [10, 20, 35]. إذا نفّذنا peek() فما القيمة المُرجعة وما حالة المكدس بعدها؟',
    questionEn: 'The stack is [10, 20, 35]. What does peek() return and what happens to the stack?',
    codeSnippet: 'peek()',
    options: [
      { id: 'returns-35-removes', labelAr: 'تُرجع 35 وتحذفها ليصبح Top هو 20', labelEn: 'Returns 35 and deletes it (Top → 20)' },
      { id: 'returns-35-keeps', labelAr: 'تُرجع 35 دون حذف، ويبقى المكدس [10, 20, 35]', labelEn: 'Returns 35 without removing; stack stays [10, 20, 35]' },
      { id: 'returns-10', labelAr: 'تُرجع 10 لأنها أول عنصر دخل المكدس', labelEn: 'Returns 10 because it entered first' },
    ],
    correctId: 'returns-35-keeps',
    mistakeTag: 'CONFUSE_PEEK_WITH_POP',
    hintsAr: [
      'هل كلمة peek تعني الحذف أم مجرد إلقاء نظرة؟',
      'فحص القمة يقرأ العنصر العلوي فقط ولا يغيّر طول المكدس.',
      'تُرجع peek() القيمة 35 ويبقى طول المكدس 3 عناصر.',
    ],
    hintsEn: [
      'Does peek remove an item or only inspect it?',
      'Peeking reads the top element without mutating stack length.',
      'peek() returns 35 while the stack length remains 3.',
    ],
    explainAr: 'دالة peek() عملية قراءة فقط (Read-only): تُرجع 35 ولا تحذفها، على عكس pop().',
    explainEn: 'peek() is read-only: it returns 35 without mutating the stack, unlike pop().',
  },
  {
    id: 'stack-cp-3',
    stepIndex: 3,
    questionAr: 'ما الذي سيحدث إذا استدعينا pop() على مكدس فارغ [] دون التحقق بـ is_empty()؟',
    questionEn: 'What happens if we call pop() on an empty stack [] without checking is_empty()?',
    codeSnippet: 'pop()  # stack = []',
    options: [
      { id: 'none', labelAr: 'يُرجع القيمة 0 بهدوء دون خطأ', labelEn: 'Silently returns 0 with no error' },
      { id: 'underflow', labelAr: 'يحدث خطأ Stack Underflow (IndexError)', labelEn: 'Raises Stack Underflow (IndexError)' },
      { id: 'overflow', labelAr: 'يحدث خطأ Stack Overflow لامتلاء الذاكرة', labelEn: 'Raises Stack Overflow' },
    ],
    correctId: 'underflow',
    mistakeTag: 'EMPTY_STACK_UNDERFLOW_MISS',
    hintsAr: [
      'هل يوجد أي عنصر في Top يمكن إرجاعه عندما يكون الطول 0؟',
      'Overflow يحدث عند الامتلاء الزائد، أما العكس عند الفراغ فيُسمى Underflow.',
      'محاولة pop() على مكدس فارغ ترفع IndexError (Stack Underflow).',
    ],
    hintsEn: [
      'Is there any Top element to return when length is 0?',
      'Overflow happens when full; attempting removal when empty is Underflow.',
      'Calling pop() on an empty stack triggers IndexError (Stack Underflow).',
    ],
    explainAr: 'عند فراغ المكدس لا يوجد عنصر Top، لذا يطلق المحرك خطأ Stack Underflow — ولهذا نستخدم is_empty() قبل pop().',
    explainEn: 'With no Top element present, pop() raises Stack Underflow — always guard with is_empty() first.',
  },
];

export const BINARY_SEARCH_DEFAULT = {
  array: [3, 7, 11, 15, 19, 22, 30, 38],
  target: 19,
};

export const BUBBLE_SORT_DEFAULT = {
  array: [24, 9, 17, 5, 13],
};

export const CPU_DEFAULT_PROCESSES = [
  { id: 'P1', burst: 5 },
  { id: 'P2', burst: 3 },
  { id: 'P3', burst: 2 },
];

export const MAX_WORKSTATION_ARRAY_LEN = 100000;

export function parseNumberList(raw) {
  if (typeof raw !== 'string') return { ok: false, values: [], errorAr: 'أدخل أرقاماً مفصولة بفاصلة.', errorEn: 'Enter comma-separated numbers.' };
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (parts.length === 0) {
    return {
      ok: false,
      values: [],
      errorAr: 'المصفوفة فارغة؛ أدخل رقماً واحداً على الأقل.',
      errorEn: 'Input list cannot be empty; provide at least one number.',
    };
  }
  if (parts.length > MAX_WORKSTATION_ARRAY_LEN) {
    return {
      ok: false,
      values: [],
      errorAr: `الحد الأقصى للمحاكاة هو ${MAX_WORKSTATION_ARRAY_LEN.toLocaleString()} عنصر.`,
      errorEn: `Maximum ${MAX_WORKSTATION_ARRAY_LEN.toLocaleString()} elements supported.`,
    };
  }
  const nums = [];
  for (const p of parts) {
    if (!/^-?\d+$/.test(p)) {
      return {
        ok: false,
        values: [],
        errorAr: `القيمة "${p}" ليست عدداً صحيحاً.`,
        errorEn: `Value "${p}" is not a valid integer.`,
      };
    }
    nums.push(Number(p));
  }
  return { ok: true, values: nums, errorAr: null, errorEn: null };
}

export function generateStackDemoSteps(initial = [10, 20]) {
  const ops = [
    { op: 'push', value: 35, line: 2 },
    { op: 'peek', line: 3 },
    { op: 'pop', line: 4 },
    { op: 'push', value: 50, line: 5 },
    { op: 'is_empty', line: 6 },
  ];
  let stack = [...initial];
  const steps = [];
  let pushes = 0;
  let pops = 0;
  let reads = 0;

  ops.forEach((item, idx) => {
    let result = null;
    if (item.op === 'push') {
      stack = [...stack, item.value];
      pushes += 1;
    } else if (item.op === 'pop') {
      result = stack.length ? stack[stack.length - 1] : null;
      stack = stack.slice(0, -1);
      pops += 1;
    } else if (item.op === 'peek') {
      result = stack.length ? stack[stack.length - 1] : null;
      reads += 1;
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
      stack: [...stack],
      sourceLine: item.line,
      metrics: { steps: idx + 1, pushes, pops, reads },
    });
  });

  return steps;
}

export function generateQueueSteps(initial = [12, 25], ops = null) {
  const sequence = ops || [
    { op: 'enqueue', value: 40 },
    { op: 'front' },
    { op: 'dequeue' },
    { op: 'enqueue', value: 55 },
    { op: 'is_empty' },
  ];

  let queue = [...initial];
  const steps = [];
  let enqueues = 0;
  let dequeues = 0;
  let reads = 0;

  sequence.forEach((item, idx) => {
    let error = null;
    let result = null;
    if (item.op === 'enqueue') {
      queue = [...queue, item.value];
      enqueues += 1;
    } else if (item.op === 'dequeue') {
      if (queue.length === 0) {
        error = 'Queue Underflow: cannot dequeue() from an empty queue.';
      } else {
        result = queue[0];
        queue = queue.slice(1);
        dequeues += 1;
      }
    } else if (item.op === 'front') {
      if (queue.length === 0) {
        error = 'Queue Underflow: cannot inspect front() of an empty queue.';
      } else {
        result = queue[0];
        reads += 1;
      }
    } else if (item.op === 'is_empty') {
      result = queue.length === 0;
      reads += 1;
    }

    steps.push({
      step: idx + 1,
      kind: 'queue',
      op: item.op,
      value: item.value ?? null,
      result,
      error,
      queue: [...queue],
      metrics: { steps: idx + 1, enqueues, dequeues, reads },
    });
  });

  return steps;
}

export function isArraySortedAsc(arr) {
  if (!Array.isArray(arr) || arr.length <= 1) return true;
  for (let i = 0; i < arr.length - 1; i += 1) {
    if (arr[i] > arr[i + 1]) return false;
  }
  return true;
}

export function generateRandomIntArray(length = 10, { sorted = false } = {}) {
  const n = Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(length) || 10)));
  const result = new Array(n);
  let cur = Math.floor(Math.random() * 4) + 1;
  for (let i = 0; i < n; i += 1) {
    result[i] = cur;
    cur += Math.floor(Math.random() * 5) + 1;
  }
  if (!sorted) {
    for (let i = n - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = result[i];
      result[i] = result[j];
      result[j] = tmp;
    }
  }
  return result;
}

export function generateLinearSearchSteps(rawArray, target) {
  const arr = Array.isArray(rawArray) ? rawArray : [];
  if (arr.length === 0) {
    return {
      array: arr,
      foundIndex: -1,
      totalSteps: 0,
      totalComparisons: 0,
      getStep: () => null,
      steps: [],
    };
  }

  let foundIndex = -1;
  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i] === target) {
      foundIndex = i;
      break;
    }
  }

  const totalSteps = foundIndex >= 0 ? foundIndex + 1 : arr.length + 1;
  const totalComparisons = foundIndex >= 0 ? foundIndex + 1 : arr.length;

  const getStep = (stepNum) => {
    if (stepNum < 1 || stepNum > totalSteps) return null;
    const idx = stepNum - 1;
    if (foundIndex >= 0 && idx === foundIndex) {
      const val = arr[idx];
      return {
        step: stepNum,
        kind: 'linear-search',
        op: 'found',
        array: arr,
        target,
        index: idx,
        foundIndex: idx,
        explanationAr: `arr[${idx}] = ${val} يطابق الهدف ${target}! توقّف مبكر بعد ${stepNum.toLocaleString()} مقارنة.`,
        explanationEn: `arr[${idx}] = ${val} matches target ${target}! Early exit after ${stepNum.toLocaleString()} comparisons.`,
        metrics: { steps: stepNum, comparisons: stepNum },
      };
    }
    if (idx >= arr.length) {
      return {
        step: stepNum,
        kind: 'linear-search',
        op: 'not-found',
        array: arr,
        target,
        index: arr.length,
        foundIndex: -1,
        explanationAr: `انتهى الفحص التسلسلي لكل العناصر (${totalComparisons.toLocaleString()} مقارنة) ولم يُعثر على ${target} (النتيجة -1).`,
        explanationEn: `Scanned all ${totalComparisons.toLocaleString()} elements without finding ${target} (returned -1).`,
        metrics: { steps: stepNum, comparisons: totalComparisons },
      };
    }
    const val = arr[idx];
    return {
      step: stepNum,
      kind: 'linear-search',
      op: 'check',
      array: arr,
      target,
      index: idx,
      foundIndex: null,
      explanationAr: `arr[${idx}] = ${val} لا يساوي الهدف ${target} — ننتقل للفهرس [${idx + 1}].`,
      explanationEn: `arr[${idx}] = ${val} != ${target} — advance to index [${idx + 1}].`,
      metrics: { steps: stepNum, comparisons: stepNum },
    };
  };

  // Materialize .steps only for small arrays so legacy callers stay safe without blowing RAM
  const steps =
    totalSteps <= 200
      ? Array.from({ length: totalSteps }, (_, i) => getStep(i + 1))
      : [];

  return {
    array: arr,
    foundIndex,
    totalSteps,
    totalComparisons,
    getStep,
    steps,
  };
}

export function generateBinarySearchSteps(rawArray, target) {
  const wasAlreadySorted = isArraySortedAsc(rawArray);
  const arr = wasAlreadySorted ? rawArray : [...rawArray].sort((a, b) => a - b);
  let low = 0;
  let high = arr.length - 1;
  let comparisons = 0;
  const steps = [];

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const val = arr[mid];
    comparisons += 1;

    if (val === target) {
      steps.push({
        step: steps.length + 1,
        kind: 'binary-search',
        op: 'found',
        array: arr,
        target,
        low,
        mid,
        high,
        foundIndex: mid,
        explanationAr: `القيمة في المنتصف arr[${mid}] = ${val} تطابق الهدف ${target}. انتهى البحث بنجاح بعد ${comparisons} مقارنة.`,
        explanationEn: `Middle element arr[${mid}] = ${val} matches target ${target}. Found in ${comparisons} comparisons.`,
        metrics: { steps: steps.length + 1, comparisons, activeRange: high - low + 1 },
      });
      return {
        sortedArray: arr,
        steps,
        foundIndex: mid,
        wasAlreadySorted,
        totalSteps: steps.length,
        totalComparisons: comparisons,
        getStep: (s) => (s > 0 && s <= steps.length ? steps[s - 1] : null),
      };
    }

    if (val < target) {
      steps.push({
        step: steps.length + 1,
        kind: 'binary-search',
        op: 'go-right',
        array: arr,
        target,
        low,
        mid,
        high,
        foundIndex: null,
        explanationAr: `arr[${mid}] = ${val} أصغر من الهدف ${target}، لذا نستبعد النصف الأيسر وننقل low إلى ${mid + 1}.`,
        explanationEn: `arr[${mid}] = ${val} < ${target}, so discard the left half and set low = ${mid + 1}.`,
        metrics: { steps: steps.length + 1, comparisons, activeRange: high - low + 1 },
      });
      low = mid + 1;
    } else {
      steps.push({
        step: steps.length + 1,
        kind: 'binary-search',
        op: 'go-left',
        array: arr,
        target,
        low,
        mid,
        high,
        foundIndex: null,
        explanationAr: `arr[${mid}] = ${val} أكبر من الهدف ${target}، لذا نستبعد النصف الأيمن وننقل high إلى ${mid - 1}.`,
        explanationEn: `arr[${mid}] = ${val} > ${target}, so discard the right half and set high = ${mid - 1}.`,
        metrics: { steps: steps.length + 1, comparisons, activeRange: high - low + 1 },
      });
      high = mid - 1;
    }
  }

  steps.push({
    step: steps.length + 1,
    kind: 'binary-search',
    op: 'not-found',
    array: arr,
    target,
    low,
    mid: -1,
    high,
    foundIndex: -1,
    explanationAr: `أصبح low (${low}) > high (${high})، مما يؤكد عدم وجود القيمة ${target} في المصفوفة.`,
    explanationEn: `low (${low}) > high (${high}) — target ${target} does not exist in the array.`,
    metrics: { steps: steps.length + 1, comparisons, activeRange: 0 },
  });

  return {
    sortedArray: arr,
    steps,
    foundIndex: -1,
    wasAlreadySorted,
    totalSteps: steps.length,
    totalComparisons: comparisons,
    getStep: (s) => (s > 0 && s <= steps.length ? steps[s - 1] : null),
  };
}

export function generateBubbleSortSteps(rawArray) {
  const arr = [...rawArray];
  const n = arr.length;
  const steps = [];
  let comparisons = 0;
  let swaps = 0;

  for (let i = 0; i < n - 1; i += 1) {
    let swappedInPass = false;
    for (let j = 0; j < n - 1 - i; j += 1) {
      comparisons += 1;
      const shouldSwap = arr[j] > arr[j + 1];
      steps.push({
        step: steps.length + 1,
        kind: 'bubble-sort',
        op: 'compare',
        array: [...arr],
        compareIndices: [j, j + 1],
        sortedFrom: n - i,
        explanationAr: `مقارنة arr[${j}] (${arr[j]}) مع arr[${j + 1}] (${arr[j + 1]}): ${
          shouldSwap ? 'الأول أكبر، يلزم التبديل.' : 'الترتيب صحيح، لا تبديل.'
        }`,
        explanationEn: `Compare arr[${j}] (${arr[j]}) and arr[${j + 1}] (${arr[j + 1]}): ${
          shouldSwap ? 'swap needed.' : 'already ordered.'
        }`,
        metrics: { steps: steps.length + 1, comparisons, swaps },
      });

      if (shouldSwap) {
        const tmp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = tmp;
        swaps += 1;
        swappedInPass = true;
        steps.push({
          step: steps.length + 1,
          kind: 'bubble-sort',
          op: 'swap',
          array: [...arr],
          swapIndices: [j, j + 1],
          sortedFrom: n - i,
          explanationAr: `تم تبديل ${arr[j + 1]} و ${arr[j]} في الموضعين [${j}] و [${j + 1}].`,
          explanationEn: `Swapped values at indices [${j}] and [${j + 1}].`,
          metrics: { steps: steps.length + 1, comparisons, swaps },
        });
      }
    }
    if (!swappedInPass) {
      break;
    }
  }

  steps.push({
    step: steps.length + 1,
    kind: 'bubble-sort',
    op: 'sorted',
    array: [...arr],
    sortedFrom: 0,
    explanationAr: `اكتمل الفرز! المصفوفة النهائية [${arr.join(', ')}] بعد ${comparisons} مقارنة و ${swaps} تبديل.`,
    explanationEn: `Sorting complete! Final array [${arr.join(', ')}] after ${comparisons} comparisons and ${swaps} swaps.`,
    metrics: { steps: steps.length + 1, comparisons, swaps },
  });

  return { steps, finalArray: arr };
}

export function generateCpuSchedulingSteps({
  algorithm = 'fcfs',
  processes = CPU_DEFAULT_PROCESSES,
  quantum = 2,
}) {
  const safeQuantum = Math.max(1, Math.min(8, Number(quantum) || 2));
  const queue = processes.map((p) => ({
    id: p.id,
    burst: Math.max(1, Number(p.burst) || 1),
    remaining: Math.max(1, Number(p.burst) || 1),
    waiting: 0,
    turnaround: 0,
  }));

  const totalBurst = queue.reduce((acc, p) => acc + p.burst, 0);
  const steps = [];
  const gantt = [];
  let time = 0;
  let contextSwitches = 0;

  if (algorithm === 'fcfs') {
    const ready = [...queue];
    while (ready.length > 0) {
      const current = ready.shift();
      const start = time;
      const end = time + current.burst;
      current.waiting = start;
      current.turnaround = end;
      gantt.push({ id: current.id, start, end });
      time = end;
      if (ready.length > 0) contextSwitches += 1;

      steps.push({
        step: steps.length + 1,
        kind: 'cpu',
        algorithm: 'FCFS',
        op: 'dispatch',
        activeProcess: { ...current },
        readyQueue: ready.map((p) => ({ ...p })),
        gantt: [...gantt],
        currentTime: time,
        totalBurst,
        waitingMap: Object.fromEntries(
          queue.map((p) => [p.id, p.id === current.id ? current.waiting : p.waiting || null])
        ),
        explanationAr: `في FCFS غير القابلة للمقاطعة، دخلت ${current.id} من t = ${start} حتى t = ${end} (زمن انتظارها = ${current.waiting}).`,
        explanationEn: `In non-preemptive FCFS, ${current.id} runs from t = ${start} to t = ${end} (waiting time = ${current.waiting}).`,
        metrics: {
          steps: steps.length + 1,
          currentTime: time,
          contextSwitches,
          avgWaiting: Number(
            (
              gantt.reduce((acc, seg) => acc + seg.start, 0) /
              Math.max(1, gantt.length)
            ).toFixed(1)
          ),
        },
      });
    }
  } else {
    const ready = queue.map((p) => ({ ...p }));
    const completion = {};
    while (ready.length > 0) {
      const current = ready.shift();
      const slice = Math.min(safeQuantum, current.remaining);
      const start = time;
      const end = time + slice;
      current.remaining -= slice;
      gantt.push({ id: current.id, start, end });
      time = end;

      if (current.remaining > 0) {
        ready.push(current);
      } else {
        completion[current.id] = time;
      }

      if (ready.length > 0) contextSwitches += 1;

      const completedWaitings = queue
        .filter((p) => completion[p.id] !== undefined)
        .map((p) => completion[p.id] - p.burst);
      const avgW =
        completedWaitings.length > 0
          ? Number(
              (
                completedWaitings.reduce((a, b) => a + b, 0) /
                completedWaitings.length
              ).toFixed(1)
            )
          : 0;

      steps.push({
        step: steps.length + 1,
        kind: 'cpu',
        algorithm: `Round Robin (q=${safeQuantum})`,
        op: current.remaining > 0 ? 'preempt' : 'complete',
        activeProcess: { ...current },
        readyQueue: ready.map((p) => ({ ...p })),
        gantt: [...gantt],
        currentTime: time,
        totalBurst,
        waitingMap: Object.fromEntries(
          queue.map((p) => [
            p.id,
            completion[p.id] !== undefined ? completion[p.id] - p.burst : null,
          ])
        ),
        explanationAr:
          current.remaining > 0
            ? `نفّذ المعالج ${current.id} مدة Quantum (${slice}) من ${start} إلى ${end} ثم أعادها إلى نهاية Ready Queue (متبقي ${current.remaining}).`
            : `أنهت ${current.id} تنفيذها بالكامل عند t = ${end} (زمن الانتظار الكلي = ${
                end - current.burst
              }).`,
        explanationEn:
          current.remaining > 0
            ? `CPU executed ${current.id} for quantum slice ${slice} (${start}→${end}) and rotated it to Ready Queue tail (${current.remaining} left).`
            : `${current.id} finished completely at t = ${end} (total waiting = ${
                end - current.burst
              }).`,
        metrics: {
          steps: steps.length + 1,
          currentTime: time,
          contextSwitches,
          avgWaiting: avgW,
        },
      });
    }
  }

  return { steps, totalBurst };
}
