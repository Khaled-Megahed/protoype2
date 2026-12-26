/**
 * Plans and parses live multi-step Flying Simo visualization + explanation sequences
 * triggered from Simo chat messages (both Gemini-authored and data-driven local plans).
 */

import { normalizeText } from './simoKnowledgeRetriever.js';
import {
  BINARY_SEARCH_DEFAULT,
  BUBBLE_SORT_DEFAULT,
  CPU_DEFAULT_PROCESSES,
  generateBinarySearchSteps,
  generateBubbleSortSteps,
  generateCpuSchedulingSteps,
  parseNumberList,
} from './simulations.js';

const EXPLICIT_DEMO_RE =
  /وريني|ورّيني|ارني|أرني|جرب|جرّب|بالمحاكي|علي المحاكي|على المحاكي|طبق|طبّق|نفذ|نفّذ|اعرضلي|شغل|شغّل|show me|demonstrate|demo it|animate|manipulate|try it|run it|on the stack|on the visualizer|live demo|in front of me/;

const TEACH_INTENT_RE =
  /اشرح|اشرحلي|اشرح لي|فهمني|فهّمني|وضح|وضّح|خطوه بخطوه|خطوة بخطوة|مثال تاني|مثال اخر|مثال آخر|مثال عملي|مثال حي|شرح اكتر|شرح اكثر|شرح أكثر|مش فاهم|لم افهم|لم أفهم|ازاي بيشتغل|ازاي بتشتغل|كيف يعمل|كيف تشتغل|ببساطه|ببساطة|explain|walk me through|step by step|teach me|more explanation|another example|didn't understand|dont understand|confused|how does|how do/;

export function shouldAutoLaunchDemo(question = '', stepsCount = 1) {
  const norm = normalizeText(question);
  if (EXPLICIT_DEMO_RE.test(norm)) return true;
  if (stepsCount > 1 && TEACH_INTENT_RE.test(norm)) return true;
  return false;
}

function wantsTeachingSequence(question = '') {
  return TEACH_INTENT_RE.test(normalizeText(question));
}

function extractDemoValue(question = '') {
  const numMatch = String(question).match(/\b(-?\d+)\b/);
  if (numMatch) return Number(numMatch[1]);
  const quoted = String(question).match(/["']([^"']{1,12})["']/);
  if (quoted) return quoted[1];
  return undefined;
}

function extractCustomNumbers(question = '') {
  const raw = String(question || '');
  let target;
  let quantum;

  const quantumMatch = raw.match(/(?:quantum|كوانتم|شريحة(?:\s+وقت)?)\s*[:=]?\s*(\d+)/i);
  if (quantumMatch) {
    quantum = Math.max(1, Math.min(6, Number(quantumMatch[1])));
  }

  const targetMatch = raw.match(
    /(?:target|ابحث عن|الهدف|الرقم|عن القيمة|عن الرقم|find|search(?:\s+for)?|for)\s*[:=]?\s*(-?\d+)/i
  );
  if (targetMatch) {
    target = Number(targetMatch[1]);
  }

  // Prefer explicit bracketed list [4, 10, 18, 25]
  let array;
  const bracketMatch = raw.match(/\[([\d\s,،-]+)\]/);
  if (bracketMatch) {
    const nums = bracketMatch[1].match(/-?\d+/g)?.map(Number).filter((n) => Number.isFinite(n));
    if (nums && nums.length >= 2) array = nums.slice(0, 14);
  } else {
    // Otherwise look for a run of 2+ comma-separated integers (supports Arabic comma ،)
    const listMatch = raw.match(/-?\d+(?:\s*[,،]\s*-?\d+)+/);
    if (listMatch) {
      const nums = listMatch[0].match(/-?\d+/g)?.map(Number).filter((n) => Number.isFinite(n));
      if (nums && nums.length >= 2) array = nums.slice(0, 14);
    }
  }

  return { array, target, quantum };
}

function filterAction(act, allowedSet) {
  if (!act || typeof act !== 'object' || !act.type) return null;
  if (!allowedSet.has(act.type)) return null;
  const out = { type: act.type };
  if (act.value !== undefined) out.value = act.value;
  if (typeof act.delayMs === 'number' && Number.isFinite(act.delayMs)) {
    out.delayMs = Math.max(0, Math.min(2000, act.delayMs));
  }
  if (act.array !== undefined) out.array = act.array;
  if (act.target !== undefined) out.target = act.target;
  if (typeof act.quantum === 'number' && Number.isFinite(act.quantum)) out.quantum = act.quantum;
  if (typeof act.algo === 'string') out.algo = act.algo;
  if (typeof act.step === 'number' && Number.isFinite(act.step)) out.step = act.step;
  return out;
}

export function parseSimoDemoBlock(rawText, capabilities) {
  const text = String(rawText || '');
  const match = text.match(/```simo-demo\s*([\s\S]*?)```/i);
  if (!match) return { cleanText: text, steps: [], titleAr: null, titleEn: null };

  const cleanText = text.replace(match[0], '').trim();
  if (!capabilities || !Array.isArray(capabilities.actions) || capabilities.actions.length === 0) {
    return { cleanText, steps: [], titleAr: null, titleEn: null };
  }

  const allowed = new Set(capabilities.actions);
  try {
    const parsed = JSON.parse(match[1].trim());
    const rawSteps = Array.isArray(parsed?.steps) ? parsed.steps : [];
    const steps = rawSteps
      .slice(0, 8)
      .map((st) => {
        if (!st || typeof st !== 'object') return null;
        const textAr = String(st.textAr || st.textEn || '').trim();
        const textEn = String(st.textEn || st.textAr || '').trim();
        if (!textAr && !textEn) return null;

        let simoAction = null;
        if (Array.isArray(st.simoAction)) {
          const filtered = st.simoAction.map((a) => filterAction(a, allowed)).filter(Boolean);
          simoAction = filtered.length > 0 ? filtered : null;
        } else if (st.simoAction) {
          simoAction = filterAction(st.simoAction, allowed);
        }

        return {
          target: typeof st.target === 'string' && st.target ? st.target : 'viz-stage',
          mood: typeof st.mood === 'string' && st.mood ? st.mood : 'predict',
          titleAr: String(st.titleAr || st.titleEn || 'شرح تفاعلي من سيمو'),
          titleEn: String(st.titleEn || st.titleAr || 'Simo Guided Step'),
          textAr,
          textEn,
          ...(simoAction ? { simoAction } : {}),
        };
      })
      .filter(Boolean);

    return {
      cleanText,
      steps,
      titleAr: typeof parsed?.titleAr === 'string' ? parsed.titleAr : null,
      titleEn: typeof parsed?.titleEn === 'string' ? parsed.titleEn : null,
    };
  } catch {
    return { cleanText, steps: [], titleAr: null, titleEn: null };
  }
}

function pickRepresentativeSteps(allSteps, maxCount = 4) {
  if (!Array.isArray(allSteps) || allSteps.length === 0) return [];
  if (allSteps.length <= maxCount) return allSteps;
  const result = [allSteps[0]];
  const lastIdx = allSteps.length - 1;
  const middleSlots = maxCount - 2;
  for (let i = 1; i <= middleSlots; i += 1) {
    const idx = Math.round((i * lastIdx) / (maxCount - 1));
    if (idx > 0 && idx < lastIdx && !result.includes(allSteps[idx])) {
      result.push(allSteps[idx]);
    }
  }
  result.push(allSteps[lastIdx]);
  return result;
}

function resolveArrayInput(parsedCustom, context) {
  if (Array.isArray(parsedCustom.array) && parsedCustom.array.length >= 2) {
    return parsedCustom.array;
  }
  const fromLesson = context?.pageState?.binarySearch?.array;
  if (typeof fromLesson === 'string') {
    const p = parseNumberList(fromLesson);
    if (p.ok && p.values.length >= 2) return p.values;
  }
  const fromWs = context?.pageState?.array?.input;
  if (typeof fromWs === 'string') {
    const p = parseNumberList(fromWs);
    if (p.ok && p.values.length >= 2) return p.values;
  }
  return null;
}

function buildBinarySearchSequence(question, actions, isWorkspace, context) {
  const custom = extractCustomNumbers(question);
  const arr = resolveArrayInput(custom, context) || [...BINARY_SEARCH_DEFAULT.array];
  const sortedPreview = [...arr].sort((a, b) => a - b);

  let target = custom.target;
  if (target === undefined) {
    const rawTarget =
      context?.pageState?.binarySearch?.target ?? context?.pageState?.array?.target;
    if (rawTarget !== undefined && /^-?\d+$/.test(String(rawTarget).trim())) {
      target = Number(String(rawTarget).trim());
    } else {
      target = sortedPreview[Math.min(sortedPreview.length - 1, Math.floor((sortedPreview.length * 2) / 3))];
    }
  }

  const sim = generateBinarySearchSteps(arr, target);
  const picked = pickRepresentativeSteps(sim.steps, 4);

  const setupActions = [];
  if (isWorkspace && actions.has('switch_component')) {
    setupActions.push({ type: 'switch_component', value: 'array', delayMs: 0 });
  }
  if (actions.has('set_array_algo')) {
    setupActions.push({ type: 'set_array_algo', value: 'binary-search', delayMs: 30 });
  }
  if (actions.has('set_array_input')) {
    setupActions.push({
      type: 'set_array_input',
      array: sim.sortedArray.join(', '),
      target,
      delayMs: 60,
    });
  }
  if (actions.has('timeline_step')) {
    setupActions.push({ type: 'timeline_step', step: 0, delayMs: 220 });
  }

  const steps = [
    {
      target: 'viz-stage',
      mood: 'idle',
      titleAr: '1. تجهيز المصفوفة المرتبة',
      titleEn: '1. Setup Sorted Array',
      textAr: `رتّبنا المصفوفة [${sim.sortedArray.join(', ')}] وسنبحث عن الهدف ${target} باستخدام المؤشرات L و MID و H في O(log n).`,
      textEn: `Sorted array [${sim.sortedArray.join(', ')}] is ready. We’ll search for target ${target} using L, MID, and H in O(log n).`,
      simoAction: setupActions.length > 0 ? setupActions : undefined,
    },
  ];

  picked.forEach((frame, idx) => {
    const isFinal = frame.op === 'found' || frame.op === 'not-found';
    steps.push({
      target: 'viz-stage',
      mood: frame.op === 'found' ? 'verified' : frame.op === 'not-found' ? 'diagnose' : 'predict',
      titleAr: isFinal
        ? frame.op === 'found'
          ? `${idx + 2}. تم العثور على ${target}!`
          : `${idx + 2}. الهدف غير موجود`
        : `${idx + 2}. فحص MID = ${frame.mid}`,
      titleEn: isFinal
        ? frame.op === 'found'
          ? `${idx + 2}. Found ${target}!`
          : `${idx + 2}. Not Found`
        : `${idx + 2}. Check MID = ${frame.mid}`,
      textAr: frame.explanationAr,
      textEn: frame.explanationEn,
      simoAction: { type: 'timeline_step', step: frame.step, delayMs: 240 },
    });
  });

  return {
    titleAr: `شرح Binary Search على [${sim.sortedArray.join(', ')}]`,
    titleEn: `Binary Search Walkthrough on [${sim.sortedArray.join(', ')}]`,
    steps,
  };
}

function buildBubbleSortSequence(question, actions, isWorkspace, context) {
  const custom = extractCustomNumbers(question);
  const arr = resolveArrayInput(custom, context) || [...BUBBLE_SORT_DEFAULT.array];
  const sim = generateBubbleSortSteps(arr);

  const firstCompare = sim.steps.find((s) => s.op === 'compare');
  const firstSwap = sim.steps.find((s) => s.op === 'swap');
  const lastStep = sim.steps[sim.steps.length - 1];
  const midSwap = sim.steps.filter((s) => s.op === 'swap')[1] || sim.steps[Math.floor(sim.steps.length / 2)];
  const picked = [...new Set([firstCompare, firstSwap, midSwap, lastStep].filter(Boolean))];

  const setupActions = [];
  if (isWorkspace && actions.has('switch_component')) {
    setupActions.push({ type: 'switch_component', value: 'array', delayMs: 0 });
  }
  if (actions.has('set_array_algo')) {
    setupActions.push({ type: 'set_array_algo', value: 'bubble-sort', delayMs: 30 });
  }
  if (actions.has('set_array_input')) {
    setupActions.push({ type: 'set_array_input', array: arr.join(', '), delayMs: 60 });
  }
  if (actions.has('timeline_step')) {
    setupActions.push({ type: 'timeline_step', step: 0, delayMs: 220 });
  }

  const steps = [
    {
      target: 'viz-stage',
      mood: 'idle',
      titleAr: '1. فكرة Bubble Sort',
      titleEn: '1. Bubble Sort Idea',
      textAr: `نبدأ بالمصفوفة [${arr.join(', ')}]. في كل جولة نقارن كل عنصرين متجاورين ونبدّلهما إذا كان الأول أكبر — فتطفو أكبر قيمة لليمين!`,
      textEn: `Starting with [${arr.join(', ')}]. Each pass compares adjacent pairs and swaps if out of order so the largest value bubbles right!`,
      simoAction: setupActions.length > 0 ? setupActions : undefined,
    },
  ];

  picked.forEach((frame, idx) => {
    steps.push({
      target: 'viz-stage',
      mood: frame.op === 'sorted' ? 'verified' : frame.op === 'swap' ? 'thinking' : 'predict',
      titleAr:
        frame.op === 'sorted'
          ? `${idx + 2}. اكتمل الفرز!`
          : frame.op === 'swap'
          ? `${idx + 2}. تبديل العنصرين`
          : `${idx + 2}. مقارنة زوج متجاور`,
      titleEn:
        frame.op === 'sorted'
          ? `${idx + 2}. Sorted!`
          : frame.op === 'swap'
          ? `${idx + 2}. Swap Pair`
          : `${idx + 2}. Compare Pair`,
      textAr: frame.explanationAr,
      textEn: frame.explanationEn,
      simoAction: { type: 'timeline_step', step: frame.step, delayMs: 240 },
    });
  });

  return {
    titleAr: `شرح Bubble Sort على [${arr.join(', ')}]`,
    titleEn: `Bubble Sort Walkthrough on [${arr.join(', ')}]`,
    steps,
  };
}

function buildCpuSequence(question, actions, isWorkspace, context) {
  const norm = normalizeText(question);
  const custom = extractCustomNumbers(question);
  const algo = /fcfs|اول من ياتي|أول من يأتي|الأول فالأول/.test(norm) && !/round robin|rr|دائري/.test(norm)
    ? 'fcfs'
    : 'rr';
  const quantum =
    custom.quantum ||
    Number(context?.pageState?.cpu?.quantum) ||
    2;
  const processes = context?.pageState?.cpu?.processes || CPU_DEFAULT_PROCESSES;

  const sim = generateCpuSchedulingSteps({ algorithm: algo, processes, quantum });
  const picked = pickRepresentativeSteps(sim.steps, 4);

  const setupActions = [];
  if (isWorkspace && actions.has('switch_component')) {
    setupActions.push({ type: 'switch_component', value: 'cpu', delayMs: 0 });
  }
  if (actions.has('set_cpu_algo')) {
    setupActions.push({ type: 'set_cpu_algo', algo, quantum, delayMs: 40 });
  }
  if (actions.has('timeline_step')) {
    setupActions.push({ type: 'timeline_step', step: 0, delayMs: 220 });
  }

  const label = algo === 'fcfs' ? 'FCFS' : `Round Robin (q=${quantum})`;
  const steps = [
    {
      target: 'viz-stage',
      mood: 'idle',
      titleAr: `1. تشغيل ${label}`,
      titleEn: `1. Running ${label}`,
      textAr:
        algo === 'fcfs'
          ? 'في FCFS ينفّذ المعالج كل عملية بالترتيب حتى تنهي وقتها كاملاً دون مقاطعة.'
          : `في Round Robin يحصل كل برنامج على شريحة وقت quantum = ${quantum} ثم يعود لآخر طابور الانتظار (Ready Queue).`,
      textEn:
        algo === 'fcfs'
          ? 'FCFS runs each process to completion in arrival order with no preemption.'
          : `Round Robin gives each process a time slice of quantum = ${quantum}, rotating unfinished tasks back to the Ready Queue.`,
      simoAction: setupActions.length > 0 ? setupActions : undefined,
    },
  ];

  picked.forEach((frame, idx) => {
    steps.push({
      target: 'viz-stage',
      mood: idx === picked.length - 1 ? 'verified' : 'thinking',
      titleAr: `${idx + 2}. شريحة ${frame.activeProcess?.id || 'CPU'} (t=${frame.currentTime})`,
      titleEn: `${idx + 2}. Slice ${frame.activeProcess?.id || 'CPU'} (t=${frame.currentTime})`,
      textAr: frame.explanationAr,
      textEn: frame.explanationEn,
      simoAction: { type: 'timeline_step', step: frame.step, delayMs: 240 },
    });
  });

  return {
    titleAr: `شرح جدولة المعالج (${label})`,
    titleEn: `CPU Scheduling Walkthrough (${label})`,
    steps,
  };
}

function buildQueueSequence(actions, isWorkspace) {
  const switchAct = (extra) => {
    const list = [];
    if (isWorkspace && actions.has('switch_component')) {
      list.push({ type: 'switch_component', value: 'queue', delayMs: 0 });
    }
    list.push({ ...extra, delayMs: isWorkspace ? 140 : 120 });
    return list;
  };

  return {
    titleAr: 'شرح الطابور (Queue — FIFO)',
    titleEn: 'Queue (FIFO) Walkthrough',
    steps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: '1. الدخول من الخلف enqueue(10)',
        titleEn: '1. enqueue(10) at Rear',
        textAr: 'أضفتُ 10 إلى مؤخرة الطابور (Rear). الطابور يعمل بقاعدة FIFO: الأول دخولاً هو الأول خروجاً!',
        textEn: 'Enqueued 10 at the Rear. Queues follow FIFO: First-In, First-Out!',
        simoAction: switchAct({ type: 'enqueue', value: 10 }),
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        titleAr: '2. إضافة عنصر ثانٍ enqueue(20)',
        titleEn: '2. enqueue(20) at Rear',
        textAr: 'الآن أضفتُ 20 خلف 10 — لاحظ أن المقدمة (Front) لم تتغيّر.',
        textEn: 'Enqueued 20 behind 10 — notice the Front element stayed untouched.',
        simoAction: { type: 'enqueue', value: 20, delayMs: 180 },
      },
      {
        target: 'viz-stage',
        mood: 'thinking',
        titleAr: '3. قراءة المقدمة front()',
        titleEn: '3. Inspect front()',
        textAr: 'دالة front() تقرأ أقدم عنصر في الطابور دون حذفه.',
        textEn: 'front() inspects the oldest item at the head without removing it.',
        simoAction: { type: 'front', delayMs: 180 },
      },
      {
        target: 'viz-stage',
        mood: 'verified',
        titleAr: '4. الإخراج من المقدمة dequeue()',
        titleEn: '4. dequeue() from Front',
        textAr: 'أخرجتُ أقدم عنصر من المقدمة (Front) وفق قاعدة FIFO — هذا هو الفرق الجوهري عن الـ Stack!',
        textEn: 'Removed the oldest item from the Front following FIFO — the core difference from a Stack!',
        simoAction: { type: 'dequeue', delayMs: 180 },
      },
    ],
  };
}

function buildWorkspaceStackSequence(question, actions) {
  const custom = extractCustomNumbers(question);
  const v1 = custom.array?.[0] ?? 15;
  const v2 = custom.array?.[1] ?? 42;
  const switchAct = (extra) => [
    { type: 'switch_component', value: 'stack', delayMs: 0 },
    { ...extra, delayMs: 160 },
  ];

  const steps = [
    {
      target: 'stack-chamber',
      mood: 'idle',
      titleAr: `1. إضافة push(${v1})`,
      titleEn: `1. push(${v1})`,
      textAr: `أضفنا ${v1} إلى القمة (Top) مباشرة في زمن O(1) دون تحريك أي عنصر سابق.`,
      textEn: `Pushed ${v1} directly onto Top in O(1) with zero shifting.`,
      simoAction: switchAct({ type: 'push', value: v1 }),
    },
    {
      target: 'stack-chamber',
      mood: 'predict',
      titleAr: `2. إضافة push(${v2})`,
      titleEn: `2. push(${v2})`,
      textAr: `والآن أضفنا ${v2} فوق ${v1} — لاحظ أن ${v2} أصبح هو Top الجديد (الأحدث دخولاً).`,
      textEn: `Now pushed ${v2} above ${v1} — ${v2} becomes the new Top (Last-In).`,
      simoAction: { type: 'push', value: v2, delayMs: 180 },
    },
  ];

  if (actions.has('peek')) {
    steps.push({
      target: 'stack-chamber',
      mood: 'thinking',
      titleAr: '3. قراءة فقط peek()',
      titleEn: '3. Read-Only peek()',
      textAr: `دالة peek() تقرأ القمة (${v2}) فقط دون حذفها أو تغيير حجم المكدس.`,
      textEn: `peek() reads Top (${v2}) without removing it or changing Stack size.`,
      simoAction: { type: 'peek', delayMs: 180 },
    });
  }

  steps.push({
    target: 'stack-chamber',
    mood: 'verified',
    titleAr: `${steps.length + 1}. حذف pop() (قاعدة LIFO)`,
    titleEn: `${steps.length + 1}. pop() (LIFO Rule)`,
    textAr: `خرج ${v2} أولاً لأنه آخر من دخل (Last-In, First-Out)، وعاد ${v1} ليكون على القمة!`,
    textEn: `${v2} popped first because it entered last (Last-In, First-Out), revealing ${v1}!`,
    simoAction: { type: 'pop', delayMs: 180 },
  });

  return {
    titleAr: 'شرح المكدس (Stack — LIFO) خطوة بخطوة',
    titleEn: 'Stack (LIFO) Step-by-Step Walkthrough',
    steps,
  };
}

function buildLessonMoreExplanationSequence(kind, actions) {
  switch (kind) {
    case 'concept-intro':
      return {
        titleAr: 'شرح إضافي: الوصول من القمة فقط',
        titleEn: 'Extra Walkthrough: Top-Only Access',
        steps: [
          {
            target: 'stack-chamber',
            mood: 'predict',
            titleAr: '1. الإضافة من الأعلى',
            titleEn: '1. Push at Top',
            textAr: 'أضفتُ "D" عند القمة فقط — هذه هي البوابة الوحيدة المفتوحة في الـ Stack.',
            textEn: 'Pushed "D" at the Top — the only open gate in a Stack.',
            simoAction: { type: 'push', value: 'D' },
          },
          {
            target: 'stack-chamber',
            mood: 'diagnose',
            titleAr: '2. محاولة لمس القاع',
            titleEn: '2. Try Touching the Bottom',
            textAr: 'جرّبتُ لمس عنصر مدفون أسفل القمة — انظر كيف تم منعه فوراً لأن المكدس يمنع الوصول العشوائي!',
            textEn: 'Tried touching an item buried beneath Top — blocked because Stacks forbid random access!',
            simoAction: { type: 'click_locked' },
          },
          {
            target: 'stack-chamber',
            mood: 'verified',
            titleAr: '3. الخروج من نفس البوابة',
            titleEn: '3. Pop from the Same Gate',
            textAr: 'والآن أزلتُ "D" من القمة نفسه. الخلاصة: الدخول والخروج من الأعلى فقط!',
            textEn: 'Popped "D" right back from Top. Takeaway: enter and exit strictly from Top!',
            simoAction: { type: 'pop' },
          },
        ],
      };

    case 'concept-lifo':
      return {
        titleAr: 'مثال عملي آخر على عكس LIFO',
        titleEn: 'Another LIFO Reversal Example',
        steps: [
          {
            target: 'viz-stage',
            mood: 'idle',
            titleAr: '1. نبدأ بمكدس نظيف',
            titleEn: '1. Clean Start',
            textAr: 'أعدتُ ضبط المكدس لنرى ترتيب الدخول والخروج بوضوح.',
            textEn: 'Reset the stack so we can track insertion vs removal order cleanly.',
            simoAction: { type: 'reset' },
          },
          {
            target: 'stack-chamber',
            mood: 'predict',
            titleAr: '2. دفع 11 ثم 22',
            titleEn: '2. Push 11 then 22',
            textAr: 'أدخلتُ 11 أولاً ثم 22 فوقه — لاحظ أيهما جلس على القمة (Top).',
            textEn: 'Pushed 11 first then 22 on top — watch which one sits at Top.',
            simoAction: [
              { type: 'push', value: 11, delayMs: 120 },
              { type: 'push', value: 22, delayMs: 650 },
            ],
          },
          {
            target: 'stack-chamber',
            mood: 'verified',
            titleAr: '3. الإخراج بترتيب معكوس',
            titleEn: '3. Pop in Reverse Order',
            textAr: 'أخرجتُ عنصرين: خرج 22 أولاً ثم 11! كل Stack يعكس ترتيب ما يدخل إليه.',
            textEn: 'Popped both: 22 left first, then 11! A Stack always reverses insertion order.',
            simoAction: [
              { type: 'pop', delayMs: 120 },
              { type: 'pop', delayMs: 650 },
            ],
          },
        ],
      };

    case 'concept-push':
      return {
        titleAr: 'مثال إضافي على push()',
        titleEn: 'Extra push() Walkthrough',
        steps: [
          {
            target: 'stack-chamber',
            mood: 'predict',
            titleAr: '1. دفع push(42)',
            titleEn: '1. push(42)',
            textAr: 'أُضيف 42 مباشرةً فوق القمة دون تحريك العناصر التي تحته.',
            textEn: 'Placed 42 right on top with zero shifting underneath.',
            simoAction: { type: 'push', value: 42 },
          },
          {
            target: 'stack-chamber',
            mood: 'verified',
            titleAr: '2. دفع push(88)',
            titleEn: '2. push(88)',
            textAr: 'وأُضيف 88 فوقه بنفس السرعة الثابتة O(1) — مهما كبر المكدس!',
            textEn: 'Placed 88 on top in the exact same O(1) step regardless of stack size!',
            simoAction: { type: 'push', value: 88 },
          },
        ],
      };

    case 'concept-pop':
      return {
        titleAr: 'مثال إضافي على pop()',
        titleEn: 'Extra pop() Walkthrough',
        steps: [
          {
            target: 'returned-tray',
            mood: 'thinking',
            titleAr: '1. أول pop()',
            titleEn: '1. First pop()',
            textAr: 'أخرجنا القمة الحالية ووضعناها في سلة الإرجاع (Returned Tray) في خطوة واحدة O(1).',
            textEn: 'Removed the current Top and placed it in the returned tray in O(1).',
            simoAction: { type: 'pop' },
          },
          {
            target: 'returned-tray',
            mood: 'verified',
            titleAr: '2. ثاني pop()',
            titleEn: '2. Second pop()',
            textAr: 'أخرجنا العنصر التالي مباشرةً. لا يتم لمس بقية العناصر أبداً!',
            textEn: 'Removed the next item underneath. Deeper elements are never touched!',
            simoAction: { type: 'pop' },
          },
        ],
      };

    case 'concept-peek':
      return {
        titleAr: 'مقارنة عملية: is_empty vs peek vs pop',
        titleEn: 'Hands-On: is_empty vs peek vs pop',
        steps: [
          {
            target: 'viz-stage',
            mood: 'idle',
            titleAr: '1. فحص الأمان is_empty()',
            titleEn: '1. Safety Check is_empty()',
            textAr: 'نتأكد أولاً أن المكدس غير فارغ قبل القراءة أو الحذف.',
            textEn: 'First verify the Stack is not empty before reading or removing.',
            simoAction: { type: 'is_empty' },
          },
          {
            target: 'stack-chamber',
            mood: 'predict',
            titleAr: '2. معاينة peek()',
            titleEn: '2. Read-Only peek()',
            textAr: 'لاحظ أن peek() أظهرت القمة وبقي الحجم كما هو تماماً!',
            textEn: 'peek() showed Top while size remained completely unchanged!',
            simoAction: { type: 'peek' },
          },
          {
            target: 'stack-chamber',
            mood: 'verified',
            titleAr: '3. حذف فعلي pop()',
            titleEn: '3. Mutating pop()',
            textAr: 'أما pop() فأزالت القمة وأنقصت الحجم بمقدار 1. هذا هو الفرق الوحيد!',
            textEn: 'pop() removed Top and shrunk size by 1. That is the whole difference!',
            simoAction: { type: 'pop' },
          },
        ],
      };

    case 'memory-layout':
      return {
        titleAr: 'شرح معادلة العنوان Base + i × 4',
        titleEn: 'Address Formula: Base + i × 4',
        steps: [
          {
            target: 'ram-strip',
            mood: 'idle',
            titleAr: '1. نغيّر Base إلى 0x2000',
            titleEn: '1. Change Base to 0x2000',
            textAr: 'الخانة [0] تبدأ الآن عند العنوان 0x2000 + (0 × 4) = 0x2000.',
            textEn: 'Slot [0] now starts at 0x2000 + (0 × 4) = 0x2000.',
            simoAction: [
              ...(actions.has('set_base') ? [{ type: 'set_base', value: 0x2000, delayMs: 0 }] : []),
              { type: 'select_index', value: 0, delayMs: 120 },
            ],
          },
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '2. القفز إلى الخانة [1]',
            titleEn: '2. Jump to Slot [1]',
            textAr: 'أضفنا 4 بايت بالضبط: 0x2000 + (1 × 4) = 0x2004.',
            textEn: 'Added exactly 4 bytes: 0x2000 + (1 × 4) = 0x2004.',
            simoAction: { type: 'select_index', value: 1 },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '3. القفز إلى الخانة [2]',
            titleEn: '3. Jump to Slot [2]',
            textAr: 'أضفنا 8 بايت: 0x2000 + (2 × 4) = 0x2008 — وصول فوري O(1) بلا أي بحث!',
            textEn: 'Added 8 bytes: 0x2000 + (2 × 4) = 0x2008 — instant O(1) arithmetic with no scanning!',
            simoAction: { type: 'select_index', value: 2 },
          },
        ],
      };

    case 'memory-push':
      return {
        titleAr: 'خطوتَا push داخل الرام',
        titleEn: 'Two-Phase push() in RAM',
        steps: [
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '1. رفع top ثم كتابة 44',
            titleEn: '1. Increment top, Write 44',
            textAr: 'المعالج ينفّذ خطوتين: أولاً يزيد top بواحد، ثم يكتب 44 في العنوان Base + top × 4.',
            textEn: 'Two atomic steps: increment top by 1, then write 44 into Base + top × 4.',
            simoAction: { type: 'push', value: 44 },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '2. نفس القاعدة مع 66',
            titleEn: '2. Same Formula for 66',
            textAr: 'كل push جديدة تقفز 4 بايت إضافية فقط وتكتب مباشرةً في الخانة التالية!',
            textEn: 'Every push jumps just 4 bytes higher and writes directly into the next slot!',
            simoAction: { type: 'push', value: 66 },
          },
        ],
      };

    case 'memory-pop':
      return {
        titleAr: 'فهم الحذف الكسول و Loitering خطوة بخطوة',
        titleEn: 'Lazy Deletion & Loitering Step-by-Step',
        steps: [
          {
            target: 'ram-strip',
            mood: 'diagnose',
            titleAr: '1. pop() تحرّك المؤشر فقط',
            titleEn: '1. pop() Moves Only top',
            textAr: 'لاحظ أننا أنزلنا top خطوة واحدة فقط، لكن القيمة القديمة ما زالت في الخلية كشبح LAZY! هذا هو الحذف الكسول.',
            textEn: 'We decremented top by 1, yet the old value still sits in RAM as a LAZY ghost! That is Lazy Deletion.',
            simoAction: { type: 'pop' },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '2. تنظيف المرجع لمنع Loitering',
            titleEn: '2. Clear Slot to Prevent Loitering',
            textAr: 'الآن مسحنا الخانة فوق top إلى None حتى يتمكن جامع القمامة (GC) من تحرير الذاكرة بأمان.',
            textEn: 'Now we cleared the vacated slot to None so the Garbage Collector can safely reclaim that object.',
            simoAction: { type: 'clear_loitering' },
          },
        ],
      };

    case 'memory-peek':
      return {
        titleAr: 'قراءة مقابل كتابة في الرام',
        titleEn: 'RAM Reads vs Writes',
        steps: [
          {
            target: 'ram-counters',
            mood: 'predict',
            titleAr: '1. peek() = قراءة فقط',
            titleEn: '1. peek() = Read Only',
            textAr: 'راقب العدّادين فوق: ارتفع Reads بمقدار 1 وبقي Writes دون تغيير لأننا لم نعدّل الرام!',
            textEn: 'Watch the counters above: Reads incremented by 1 while Writes stayed unchanged!',
            simoAction: { type: 'peek' },
          },
          {
            target: 'ram-counters',
            mood: 'verified',
            titleAr: '2. pop() = تحديث في الذاكرة',
            titleEn: '2. pop() = Mutates State',
            textAr: 'الآن تغيّر Writes وتحرّك top للأسفل. لهذا peek() أخف وأكثر أماناً للفحص!',
            textEn: 'Now Writes incremented and top moved down — that is why peek() is safe for inspection!',
            simoAction: { type: 'pop' },
          },
        ],
      };

    case 'memory-growth':
      return {
        titleAr: 'مقارنة Array و Linked List حياً',
        titleEn: 'Live Array vs Linked List Comparison',
        steps: [
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '1. توسيع Dynamic Array',
            titleEn: '1. Dynamic Array Expansion',
            textAr: 'عندما تمتلئ المصفوفة المتصلة نحتاج لحجز مساحة أكبر ونسخ العناصر القديمة (تكلفة O(n) نادرة).',
            textEn: 'When a contiguous array fills up, we allocate a larger block and copy existing items (rare O(n) cost).',
            simoAction: { type: 'push', value: 77 },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '2. التحوّل إلى Linked List',
            titleEn: '2. Switch to Linked List',
            textAr: 'أما في Linked List فكل عقدة تُحجز منفصلة في الـ Heap بلا أي نسخ إطلاقاً — O(1) في أسوأ حالة!',
            textEn: 'In a Linked List, each node allocates separately on the Heap with zero copies — worst-case O(1)!',
            simoAction: { type: 'switch_impl', value: 'linked' },
          },
        ],
      };

    case 'code-ide':
      return {
        titleAr: 'شرح عملي لكودك الحالي',
        titleEn: 'Guided Run of Your Code',
        steps: [
          {
            target: 'code-editor',
            mood: 'idle',
            titleAr: '1. اقرأ بنية الكلاس',
            titleEn: '1. Inspect the Class Structure',
            textAr: 'كل دالة في المكدس (`push`, `pop`, `peek`, `is_empty`) تتعامل مع آخر عنصر في القائمة فقط.',
            textEn: 'Every Stack method (`push`, `pop`, `peek`, `is_empty`) works strictly with the end of the list.',
          },
          {
            target: 'run-btn',
            mood: 'thinking',
            titleAr: '2. شغّل الكود مباشرةً',
            titleEn: '2. Run the Code Live',
            textAr: 'سأشغّل كودك الآن لترى كل عملية تُسجَّل على المحاكي!',
            textEn: 'Running your code now so every operation is traced live!',
            simoAction: { type: 'run_code' },
          },
          {
            target: 'live-stack',
            mood: 'verified',
            titleAr: '3. تابع حركة العناصر هنا',
            titleEn: '3. Watch Elements Here',
            textAr: 'يمكنك استخدام أزرار الخطوات تحت المحاكي للتنقل بين كل سطر نُفِّذ.',
            textEn: 'Use the timeline controls below to step through every executed line.',
          },
        ],
      };

    case 'queue-intro':
    case 'queue-fifo':
      return {
        titleAr: 'شرح إضافي: قاعدة FIFO من الطرفين',
        titleEn: 'Extra Walkthrough: Two-Ended FIFO',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. الدخول من الخلف Rear',
            titleEn: '1. Enter at Rear',
            textAr: 'أضفتُ عنصراً جديداً عند Rear — المقدمة Front لم تتغيّر إطلاقاً!',
            textEn: 'Enqueued a new item at Rear — Front stayed untouched!',
            simoAction: { type: 'enqueue', value: 'Z' },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. الخروج من المقدمة Front',
            titleEn: '2. Exit from Front',
            textAr: 'أخرجتُ أقدم عنصر من Front وفق قاعدة FIFO: الأول دخولاً هو الأول خروجاً!',
            textEn: 'Dequeued the oldest item from Front: pure FIFO!',
            simoAction: { type: 'dequeue' },
          },
        ],
      };

    case 'queue-enqueue':
      return {
        titleAr: 'مثال إضافي على enqueue()',
        titleEn: 'Extra enqueue() Walkthrough',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. إضافة enqueue(42)',
            titleEn: '1. enqueue(42)',
            textAr: 'أضفتُ 42 في نهاية الطابور مباشرة في O(1) بدون تحريك العناصر الأمامية.',
            textEn: 'Added 42 directly at Rear in O(1) with zero shifting.',
            simoAction: { type: 'enqueue', value: 42 },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. إضافة enqueue(88)',
            titleEn: '2. enqueue(88)',
            textAr: 'وتقدّم Rear خطوة واحدة فقط مع إضافة 88 في نفس الزمن الثابت O(1)!',
            textEn: 'Rear stepped forward once to place 88 in strict O(1)!',
            simoAction: { type: 'enqueue', value: 88 },
          },
        ],
      };

    case 'queue-dequeue':
      return {
        titleAr: 'مثال إضافي على dequeue()',
        titleEn: 'Extra dequeue() Walkthrough',
        steps: [
          {
            target: 'returned-tray',
            mood: 'thinking',
            titleAr: '1. أول dequeue()',
            titleEn: '1. First dequeue()',
            textAr: 'خدمنا أقدم عنصر في Front وأخرجناه إلى سلة المُخرجات في O(1).',
            textEn: 'Served the oldest item from Front into the tray in O(1).',
            simoAction: { type: 'dequeue' },
          },
          {
            target: 'returned-tray',
            mood: 'verified',
            titleAr: '2. ثاني dequeue()',
            titleEn: '2. Second dequeue()',
            textAr: 'الآن خرج العنصر الذي يليه مباشرة بالترتيب العادل FIFO!',
            textEn: 'Now the next oldest item exited in fair FIFO order!',
            simoAction: { type: 'dequeue' },
          },
        ],
      };

    case 'queue-front':
      return {
        titleAr: 'مقارنة is_empty vs front vs dequeue',
        titleEn: 'Compare is_empty vs front vs dequeue',
        steps: [
          {
            target: 'viz-stage',
            mood: 'idle',
            titleAr: '1. فحص الأمان is_empty()',
            titleEn: '1. Safety Check is_empty()',
            textAr: 'نفحص أولاً هل الطابور فارغ قبل القراءة أو الحذف.',
            textEn: 'Check whether the Queue is empty before reading or removing.',
            simoAction: { type: 'is_empty' },
          },
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '2. قراءة فقط front()',
            titleEn: '2. Read-Only front()',
            textAr: 'قرأنا Front وبقي حجم الطابور ثابتاً تماماً!',
            textEn: 'Read Front while Queue size stayed unchanged!',
            simoAction: { type: 'front' },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '3. حذف فعلي dequeue()',
            titleEn: '3. Mutating dequeue()',
            textAr: 'أما dequeue() فأزالت المقدمة وأنقصت الحجم بمقدار 1!',
            textEn: 'dequeue() removed Front and shrunk size by 1!',
            simoAction: { type: 'dequeue' },
          },
        ],
      };

    case 'queue-edge':
      return {
        titleAr: 'اختبار حراس Overflow و Underflow',
        titleEn: 'Testing Overflow & Underflow Guards',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: '1. Queue Overflow',
            titleEn: '1. Queue Overflow',
            textAr: 'عند امتلاء الطابور الثابت يرفض الحارس أي enqueue جديدة!',
            textEn: 'At full capacity, the guard rejects further enqueues!',
            simoAction: { type: 'trigger_overflow' },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. Queue Underflow',
            titleEn: '2. Queue Underflow',
            textAr: 'وعند الفراغ يرفض الحارس dequeue ويحميك من الانهيار!',
            textEn: 'When empty, the guard blocks dequeue and prevents crashes!',
            simoAction: { type: 'trigger_underflow' },
          },
        ],
      };

    case 'queue-memory-linear':
      return {
        titleAr: 'رؤية False Overflow عملياً',
        titleEn: 'Witnessing False Overflow',
        steps: [
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '1. تفريغ المقدمة',
            titleEn: '1. Dequeue Front',
            textAr: 'تحرّك front لليمين فظهرت خانة فارغة مهجورة خلفه!',
            textEn: 'front drifted right leaving an empty slot stranded behind it!',
            simoAction: { type: 'dequeue' },
          },
          {
            target: 'ram-strip',
            mood: 'diagnose',
            titleAr: '2. محاولة الإضافة في النهاية',
            titleEn: '2. Try Enqueue at Rear',
            textAr: 'بسبب عدم وجود التفاف دائري، تضيع الخانات الأمامية ما لم نُزح الكل في O(n)!',
            textEn: 'Without circular wrap-around, front slots are wasted unless we shift in O(n)!',
            simoAction: { type: 'enqueue', value: 99 },
          },
        ],
      };

    case 'queue-memory-circular':
      return {
        titleAr: 'كيف يلتف المؤشر بـ Modulo (%)؟',
        titleEn: 'Modulo Wrap-Around Walkthrough',
        steps: [
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '1. تحرير الخانة الأمامية',
            titleEn: '1. Free Front Slot',
            textAr: 'أخرجنا عنصراً لتحرير خانة في بداية الحلقة.',
            textEn: 'Dequeued an item to free a slot at the start of the ring.',
            simoAction: { type: 'dequeue' },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '2. الالتفاف بالباقي %',
            titleEn: '2. Wrap via Modulo %',
            textAr: 'أضفنا 77 فالتف المؤشر rear مباشرة إلى الفهرس 0 في O(1)!',
            textEn: 'Enqueued 77 and rear wrapped straight back to index 0 in O(1)!',
            simoAction: { type: 'enqueue', value: 77 },
          },
        ],
      };

    case 'queue-memory-lazy':
      return {
        titleAr: 'الحذف الكسول وتنظيف None',
        titleEn: 'Lazy Deletion & None Cleanup',
        steps: [
          {
            target: 'ram-strip',
            mood: 'diagnose',
            titleAr: '1. dequeue() تترك شبح LAZY',
            titleEn: '1. dequeue() Leaves LAZY Ghost',
            textAr: 'تحرّك front فقط وظلت القيمة السابقة عالقة في الخلية.',
            textEn: 'Only front moved; the old value still lingers in RAM.',
            simoAction: { type: 'dequeue' },
          },
          {
            target: 'ram-strip',
            mood: 'verified',
            titleAr: '2. مسح المرجع إلى None',
            titleEn: '2. Clear Slot to None',
            textAr: 'مسحنا الخانة إلى None لتحرير الكائن لجامع القمامة!',
            textEn: 'Cleared the vacated slot to None so GC can reclaim it!',
            simoAction: { type: 'clear_loitering' },
          },
        ],
      };

    case 'queue-memory-front':
      return {
        titleAr: 'قراءة vs كتابة في عدادات الرام',
        titleEn: 'RAM Reads vs Writes',
        steps: [
          {
            target: 'ram-counters',
            mood: 'predict',
            titleAr: '1. front() = قراءة فقط',
            titleEn: '1. front() = Read Only',
            textAr: 'ارتفع Reads بمقدار +1 وبقي Writes كما هو تماماً!',
            textEn: 'Reads jumped +1 while Writes stayed unchanged!',
            simoAction: { type: 'front' },
          },
          {
            target: 'ram-counters',
            mood: 'verified',
            titleAr: '2. dequeue() = تعديل في الذاكرة',
            titleEn: '2. dequeue() = Mutates RAM',
            textAr: 'الآن ارتفع Writes أيضاً لأننا مسحنا الخانة وحرّكنا front!',
            textEn: 'Now Writes incremented too after clearing the slot and moving front!',
            simoAction: { type: 'dequeue' },
          },
        ],
      };

    case 'queue-memory-growth':
      return {
        titleAr: 'مقارنة Circular Array و Linked Queue',
        titleEn: 'Circular Array vs Linked Queue',
        steps: [
          {
            target: 'ram-strip',
            mood: 'predict',
            titleAr: '1. إضافة عنصر لتوسيع الحلقة',
            titleEn: '1. Grow Circular Buffer',
            textAr: 'عند الامتلاء تُفكّ الحلقة إلى كتلة 2× جديدة بدءاً من Front.',
            textEn: 'When full, the ring unrolls into a 2x block starting at Front.',
            simoAction: { type: 'enqueue', value: 77 },
          },
          {
            target: 'impl-switch',
            mood: 'verified',
            titleAr: '2. التحوّل إلى Linked Queue',
            titleEn: '2. Switch to Linked Queue',
            textAr: 'عُقد متفرقة في Heap بمؤشري head و tail — O(1) مضمون بلا نسخ!',
            textEn: 'Heap nodes with head/tail pointers — strict O(1) with zero copies!',
            simoAction: { type: 'switch_impl', value: 'linked' },
          },
        ],
      };

    case 'ds-organize':
      return {
        titleAr: 'الفرق بين البيانات المبعثرة والمنظّمة',
        titleEn: 'Unorganized vs Organized Data',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'تنظيم البيانات في مصفوفة',
            titleEn: 'Switch to Indexed Array',
            textAr: 'عند تنظيم العناصر في مصفوفة مرقّمة يصبح الوصول لأي عنصر فورياً ومباشراً!',
            textEn: 'Placing items in an indexed array enables instant direct access!',
            simoAction: { type: 'select_view', value: 'array' },
          },
        ],
      };

    case 'ds-ram-grid':
      return {
        titleAr: 'حساب عنوان الخلية في RAM',
        titleEn: 'RAM Address Calculation',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'قفزة مباشرة إلى [3]',
            titleEn: 'Direct Jump to [3]',
            textAr: 'معادلة Base + i × size توصلنا للخانة [3] في عملية حسابية واحدة!',
            textEn: 'Base + i × size jumps straight to [3] in one arithmetic step!',
            simoAction: { type: 'select_slot', value: 3 },
          },
        ],
      };

    case 'ds-storage-compare':
      return {
        titleAr: 'المصفوفة المتصلة مقابل العُقد المترابطة',
        titleEn: 'Array vs Linked Storage',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'اختبر القراءة [3]',
            titleEn: 'Test Reading [3]',
            textAr: 'لاحظ كيف تقفز المصفوفة بخطوة واحدة مقابل تتبّع المؤشرات في العُقد!',
            textEn: 'Watch Array jump in 1 step while Linked Nodes follow pointers!',
            simoAction: { type: 'run_op', value: 'read' },
          },
        ],
      };

    case 'ds-adt-machine':
      return {
        titleAr: 'تبديل المحرك الداخلي خلف نفس ADT',
        titleEn: 'Swapping Engines Behind an ADT',
        steps: [
          {
            target: 'viz-stage',
            mood: 'thinking',
            titleAr: 'تبديل المحرك إلى Linked Nodes',
            titleEn: 'Swap Engine to Linked Nodes',
            textAr: 'نفس أزرار الواجهة بالضبط — تغيّر المحرك الداخلي فقط!',
            textEn: 'Exact same interface buttons — only the backing engine swapped!',
            simoAction: { type: 'switch_engine', value: 'linked' },
          },
        ],
      };

    case 'ds-ops-bench':
      return {
        titleAr: 'مقارنة كلفة الإدراج في المنتصف',
        titleEn: 'Middle Insert Cost',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'إدراج في المنتصف',
            titleEn: 'Insert Middle',
            textAr: 'في المصفوفة نزحزح العناصر؛ في القائمة المترابطة نغيّر مؤشرين فقط!',
            textEn: 'Arrays shift items; Linked Lists rewire two pointers!',
            simoAction: { type: 'run_op', value: 'insert-mid' },
          },
        ],
      };

    case 'ds-chooser':
      return {
        titleAr: 'توجيه لاختيار البنية الأنسب',
        titleEn: 'Choosing Tip',
        steps: [
          {
            target: 'viz-stage',
            mood: 'thinking',
            titleAr: 'اسأل عن القاعدة الأهم',
            titleEn: 'Check the Core Rule',
            textAr: 'هل تحتاج LIFO؟ أم FIFO؟ أم قفزاً فورياً بالفهرس؟ القاعدة تكشف الهيكل فوراً!',
            textEn: 'Need LIFO, FIFO, or instant index lookup? The rule reveals the structure!',
          },
        ],
      };

    case 'algo-pipeline':
      return {
        titleAr: 'تتبّع خطوات الخوارزمية',
        titleEn: 'Step Through Algorithm Pipeline',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'الخطوة التالية',
            titleEn: 'Next Step',
            textAr: 'تابع انتقال المدخل عبر خطوة مقارنة واضحة ومنتهية نحو المخرج!',
            textEn: 'Follow one clear deterministic comparison toward the output!',
            simoAction: { type: 'step_next' },
          },
        ],
      };

    case 'algo-step-counter':
      return {
        titleAr: 'الفرق بين الهاردوير وعدد الخطوات',
        titleEn: 'Hardware vs Step Count',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'التبديل إلى حاسوب بطيء',
            titleEn: 'Switch to Slow PC',
            textAr: 'تغيّر الوقت بالمللي ثانية، لكن عدد الخطوات لم يتغيّر أبداً!',
            textEn: 'Milliseconds changed, yet the exact step count stayed invariant!',
            simoAction: { type: 'switch_cpu', value: 'slow' },
          },
        ],
      };

    case 'algo-big-o':
      return {
        titleAr: 'مقارنة معدلات النمو عند n = 1,024',
        titleEn: 'Big-O at n = 1,024',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: 'شاهد فجوة O(log n) و O(n²)',
            titleEn: 'Watch O(log n) vs O(n²)',
            textAr: '10 خطوات فقط مقابل أكثر من مليون عملية عند نفس الحجم!',
            textEn: 'Just 10 steps versus over 1,000,000 operations on the exact same n!',
            simoAction: { type: 'set_n', value: 1024 },
          },
        ],
      };

    case 'algo-cases':
      return {
        titleAr: 'أسوأ حالة مقابل أفضل حالة',
        titleEn: 'Best vs Worst Case',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: 'اختبر أسوأ حالة (مفقود)',
            titleEn: 'Test Worst Case (Missing)',
            textAr: 'تُجبرنا القيمة المفقودة على فحص كل العناصر لتعطي حداً أعلى مضموناً!',
            textEn: 'A missing target forces scanning every slot to reveal the worst-case bound!',
            simoAction: [
              { type: 'select_case', value: 'worst', delayMs: 0 },
              { type: 'run_scan', delayMs: 180 },
            ],
          },
        ],
      };

    case 'algo-time-space':
      return {
        titleAr: 'تسريع الحل باستخدام ذاكرة مساعدة',
        titleEn: 'Speeding Up with Extra RAM',
        steps: [
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: 'تشغيل استراتيجية Seen Set',
            titleEn: 'Run Seen Set Strategy',
            textAr: 'باستخدام مساحة O(n) مساعدة نكتشف التكرار بمرور واحد فقط!',
            textEn: 'Modest O(n) extra RAM finds duplicates in a single pass!',
            simoAction: [
              { type: 'switch_strategy', value: 'set', delayMs: 0 },
              { type: 'run_check', delayMs: 180 },
            ],
          },
        ],
      };

    case 'algo-edge-tester':
      return {
        titleAr: 'اختبار حالة المصفوفة الفارغة []',
        titleEn: 'Testing Empty Array []',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: 'حالة [] تكشف الانهيار!',
            titleEn: 'Empty [] Exposes Crashes!',
            textAr: 'الخوارزمية غير المحمية تنهار عند قراءة arr[0] — الحماية أولاً!',
            textEn: 'Naive code crashes reading arr[0] — guard edge cases first!',
            simoAction: { type: 'test_case', value: 'empty' },
          },
        ],
      };

    case 'ls-intro':
      return {
        titleAr: 'فحص خطوة بخطوة في البحث الخطي',
        titleEn: 'Linear Search Step-by-Step',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'تقدّم بالمؤشر i',
            titleEn: 'Advance Pointer i',
            textAr: 'نفحص العناصر بالترتيب من اليسار لليمين حتى يطابق العنصر الهدف!',
            textEn: 'Scan sequentially left to right until a slot matches target!',
            simoAction: { type: 'step_next' },
          },
        ],
      };

    case 'ls-unsorted':
      return {
        titleAr: 'نجاح البحث الخطي بدون ترتيب',
        titleEn: 'Linear Search on Unsorted Data',
        steps: [
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: 'تشغيل المسح الكامل',
            titleEn: 'Run Sequential Scan',
            textAr: 'حتى بعد خلط المصفوفة، يفحص البحث الخطي كل خانة بدقة ويعثر على الهدف!',
            textEn: 'Even after shuffling, Linear Search checks every item and finds target!',
            simoAction: { type: 'run_scan' },
          },
        ],
      };

    case 'ls-early-exit':
      return {
        titleAr: 'تأثير التوقف المبكر',
        titleEn: 'Early Exit Comparison',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. أفضل حالة O(1)',
            titleEn: '1. Best Case O(1)',
            textAr: 'عند وجود الهدف في أول خانة [0] نتوقف بعد مقارنة واحدة فقط!',
            textEn: 'Target at [0] stops after just 1 comparison!',
            simoAction: [
              { type: 'select_case', value: 'first', delayMs: 0 },
              { type: 'run_scan', delayMs: 180 },
            ],
          },
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: '2. أسوأ حالة O(n)',
            titleEn: '2. Worst Case O(n)',
            textAr: 'عند غياب الهدف نضطر لفحص جميع العناصر حتى النهاية.',
            textEn: 'When missing, we must check every single item.',
            simoAction: [
              { type: 'select_case', value: 'missing', delayMs: 0 },
              { type: 'run_scan', delayMs: 180 },
            ],
          },
        ],
      };

    case 'ls-complexity':
      return {
        titleAr: 'النمو الخطي O(n)',
        titleEn: 'Linear Scaling O(n)',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: 'مليون عنصر = مليون مقارنة!',
            titleEn: '1,000,000 Items = 1,000,000 Checks!',
            textAr: 'لذلك نحتاج خوارزمية تنصّف المساحة مثل البحث الثنائي مع البيانات الكبيرة المرتّبة.',
            textEn: 'That is why halving algorithms like Binary Search shine on large sorted data.',
            simoAction: { type: 'set_n', value: 1000000 },
          },
        ],
      };

    case 'ls-variants':
      return {
        titleAr: 'تنويعات البحث الخطي',
        titleEn: 'Linear Search Variants',
        steps: [
          {
            target: 'viz-stage',
            mood: 'thinking',
            titleAr: 'فحص كل العناصر دون توقف',
            titleEn: 'Full Scan Without Early Exit',
            textAr: 'في إيجاد الكل أو أكبر قيمة نكمل الحلقة حتى آخر خانة في المصفوفة.',
            textEn: 'For Find All or Find Max, we inspect every element to the end.',
            simoAction: { type: 'run_scan' },
          },
        ],
      };

    case 'bs-intro':
      return {
        titleAr: 'فكرة فتح المنتصف في البحث الثنائي',
        titleEn: 'The Midpoint Halving Idea',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'افتح المنتصف أولاً!',
            titleEn: 'Open the Middle First!',
            textAr: 'بدلاً من البدء من [0]، نفتح المنتصف مباشرةً ونرمي نصف المصفوفة دفعة واحدة!',
            textEn: 'Instead of starting at [0], open the middle and discard half instantly!',
            simoAction: { type: 'check_mid' },
          },
        ],
      };

    case 'bs-race':
      return {
        titleAr: 'مقارنة حيّة: الخطي vs الثنائي',
        titleEn: 'Live Linear vs Binary Race',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. انطلاق السباق',
            titleEn: '1. Start Race',
            textAr: 'شاهد الخطي يفحص خانة بخانة بينما الثنائي يقفز للمنتصف مباشرةً!',
            textEn: 'Watch Linear scan one by one while Binary jumps straight to mid!',
            simoAction: { type: 'run_race' },
          },
        ],
      };

    case 'bs-sorted':
      return {
        titleAr: 'إثبات ضرورة الترتيب',
        titleEn: 'Why Sorted Matters',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: '1. فشل على غير المرتبة',
            titleEn: '1. Fails When Unsorted',
            textAr: 'بدون ترتيب يُحذف النصف الخطأ ويضيع الهدف!',
            textEn: 'Without sorting, Binary Search discards the wrong half!',
            simoAction: { type: 'run_search' },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. إصلاح الترتيب وإعادة البحث',
            titleEn: '2. Sort & Re-Run',
            textAr: 'بعد الترتيب يعمل قرار التنصيف بدقة 100%!',
            textEn: 'Once sorted, halving finds the target reliably!',
            simoAction: [
              { type: 'toggle_sort', delayMs: 0 },
              { type: 'run_search', delayMs: 260 },
            ],
          },
        ],
      };

    case 'bs-window':
      return {
        titleAr: 'تقليص نافذة البحث',
        titleEn: 'Shrinking the Search Window',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. نافذة يمنى [4..9]',
            titleEn: '1. Right Window [4..9]',
            textAr: 'تم استبعاد [0..3] وحُسب المنتصف مباشرةً عند 6!',
            textEn: 'Eliminated [0..3] and computed mid = 6!',
            simoAction: { type: 'set_window', value: { low: 4, high: 9 } },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. نافذة ضيقة [7..9]',
            titleEn: '2. Narrow Window [7..9]',
            textAr: 'تقلّصت المساحة إلى 3 عناصر فقط في خطوتين!',
            textEn: 'Narrowed down to just 3 items in two steps!',
            simoAction: { type: 'set_window', value: { low: 7, high: 9 } },
          },
        ],
      };

    case 'bs-decision':
      return {
        titleAr: 'اتخاذ قرار التنصيف خطوة بخطوة',
        titleEn: 'Step-by-Step Halving Decision',
        steps: [
          {
            target: 'viz-stage',
            mood: 'thinking',
            titleAr: 'توجيه: قارن MID مع الهدف',
            titleEn: 'Tip: Compare MID to Target',
            textAr: 'إذا كان MID أصغر من الهدف فاذهب يميناً، وإذا كان أكبر فاذهب يساراً!',
            textEn: 'If MID < target go right; if MID > target go left!',
          },
        ],
      };

    case 'bs-not-found':
      return {
        titleAr: 'تتبّع تقاطع low > high',
        titleEn: 'Tracing low > high Crossover',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'تضييق النافذة نحو -1',
            titleEn: 'Narrow Toward -1',
            textAr: 'نتابع الخطوات حتى يعبر low فوق high وتصبح النافذة فارغة.',
            textEn: 'Step forward until low crosses high and returns -1.',
            simoAction: { type: 'step_next' },
          },
        ],
      };

    case 'bs-bugs':
      return {
        titleAr: 'مقارنة الخطأ بالكود الصحيح',
        titleEn: 'Compare Bug vs Fixed',
        steps: [
          {
            target: 'viz-stage',
            mood: 'diagnose',
            titleAr: '1. حلقة لا نهائية',
            titleEn: '1. Infinite Loop Bug',
            textAr: 'لاحظ تجمّد low = 0 عند استخدام low = mid!',
            textEn: 'Watch low stay frozen at 0 when using low = mid!',
            simoAction: [
              { type: 'select_bug', value: 'low-eq-mid', delayMs: 0 },
              { type: 'run_trace', delayMs: 220 },
            ],
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. الكود الصحيح (Fixed)',
            titleEn: '2. Fixed Code',
            textAr: 'باستخدام low = mid + 1 و low <= high يعمل البحث بنجاح!',
            textEn: 'With low = mid + 1 and low <= high it terminates cleanly!',
            simoAction: [
              { type: 'select_bug', value: 'fixed', delayMs: 0 },
              { type: 'run_trace', delayMs: 220 },
            ],
          },
        ],
      };

    case 'bs-complexity':
      return {
        titleAr: 'مضاعفة البيانات مقابل +1 مقارنة',
        titleEn: 'Scaling Up to 1,000,000',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: '1. ألف عنصر (1,024)',
            titleEn: '1. n = 1,024',
            textAr: '10 مقارنات فقط لـ 1,024 عنصر!',
            textEn: 'Just 10 comparisons for 1,024 items!',
            simoAction: { type: 'set_n', value: 1024 },
          },
          {
            target: 'viz-stage',
            mood: 'verified',
            titleAr: '2. مليون عنصر (1,000,000)',
            titleEn: '2. n = 1,000,000',
            textAr: 'زاد الحجم 1,000× ولم تزد الخطوات سوى 10 خطوات فقط (20 خطوة إجمالاً)!',
            textEn: '1,000x bigger data yet only 20 worst-case comparisons!',
            simoAction: { type: 'set_n', value: 1000000 },
          },
        ],
      };

    case 'bs-lower-bound':
      return {
        titleAr: 'تتبّع أول ظهور (Lower Bound)',
        titleEn: 'First Occurrence Trace',
        steps: [
          {
            target: 'viz-stage',
            mood: 'predict',
            titleAr: 'نحفظ المرشح ونكمّل يساراً',
            titleEn: 'Save Match & Go Left',
            textAr: 'لا نتوقف عند أول 4 — نحفظ ans = mid ونفحص اليسار (high = mid - 1)!',
            textEn: 'Do not stop at the first 4 — record ans = mid and check left!',
            simoAction: { type: 'step_next' },
          },
        ],
      };

    default:
      if (actions.has('demo')) {
        return {
          titleAr: 'شرح إضافي بالعرض الحي',
          titleEn: 'Extra Live Demo Walkthrough',
          steps: [
            {
              target: 'demo-btn',
              mood: 'thinking',
              titleAr: 'عرض حي على المحاكي',
              titleEn: 'Live Visualizer Demo',
              textAr: 'شغّلتُ لك العرض التفاعلي خطوة بخطوة لتشاهد الفكرة تتحرك أمامك بوضوح!',
              textEn: 'Started the step-by-step live demo so you can watch the concept unfold clearly!',
              simoAction: { type: 'demo' },
            },
          ],
        };
      }
      return null;
  }
}

export function buildChatVisualPlan(question, capabilities, lang = 'ar', context = {}) {
  if (!capabilities || !Array.isArray(capabilities.actions) || capabilities.actions.length === 0) {
    return null;
  }

  const norm = normalizeText(question);
  const actions = new Set(capabilities.actions);
  const val = extractDemoValue(question);
  const isAr = lang === 'ar';
  const isWorkspace = capabilities.kind === 'free-workspace';
  const teaching = wantsTeachingSequence(question);

  // 1. Multi-step Algorithm Sequences (Free Workspace & Algorithm Lessons)
  const asksBinarySearch =
    /binary\s*search|البحث الثنائي|بحث ثنائي/.test(norm) ||
    (capabilities.kind === 'binary-search-lesson' && teaching);
  if (asksBinarySearch && actions.has('timeline_step')) {
    const plan = buildBinarySearchSequence(question, actions, isWorkspace, context);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }

  const asksBubbleSort = /bubble\s*sort|الفقاعي|فرز|ترتيب|\bsort\b/.test(norm);
  if (asksBubbleSort && actions.has('set_array_algo') && actions.has('timeline_step')) {
    const plan = buildBubbleSortSequence(question, actions, isWorkspace, context);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }

  const asksCpu =
    /\bcpu\b|جدول[هة]|المعالج|round\s*robin|\bfcfs\b|quantum|شريح[هة]|\brr\b/.test(norm) ||
    (capabilities.kind === 'cpu-scheduling-lesson' && teaching);
  if (asksCpu && actions.has('set_cpu_algo') && actions.has('timeline_step')) {
    const plan = buildCpuSequence(question, actions, isWorkspace, context);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }

  // Queue multi-step lesson when asked to explain/teach Queue/FIFO in workspace or non-queue lesson
  if (
    isWorkspace &&
    /queue|طابور|\bfifo\b/.test(norm) &&
    teaching &&
    actions.has('enqueue') &&
    actions.has('dequeue')
  ) {
    const plan = buildQueueSequence(actions, isWorkspace);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }

  // Workspace Stack/LIFO multi-step lesson when asked to explain Stack or given multiple numbers
  const customNums = extractCustomNumbers(question);
  if (
    isWorkspace &&
    (/stack|مكدس|\blifo\b/.test(norm) && teaching) &&
    actions.has('push') &&
    actions.has('pop')
  ) {
    const plan = buildWorkspaceStackSequence(question, actions);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }
  if (
    isWorkspace &&
    Array.isArray(customNums.array) &&
    customNums.array.length >= 2 &&
    /\bpush\b|ادفع|اضف|أضف/.test(norm) &&
    actions.has('push') &&
    actions.has('pop')
  ) {
    const plan = buildWorkspaceStackSequence(question, actions);
    return { ...plan, autoLaunch: shouldAutoLaunchDemo(question, plan.steps.length) };
  }

  // 2. Inside-Lesson "More Explanation / Another Example / Step-by-Step" Sequences
  if (!isWorkspace && teaching && !/\bpush\b|\bpop\b|\bpeek\b/.test(norm)) {
    const lessonPlan = buildLessonMoreExplanationSequence(capabilities.kind, actions);
    if (lessonPlan && lessonPlan.steps.length > 0) {
      return {
        ...lessonPlan,
        autoLaunch: shouldAutoLaunchDemo(question, lessonPlan.steps.length),
      };
    }
  }

  // 3. Direct Single/Pair Interactive Commands (preserved cleanly)
  const steps = [];
  const targetForStack =
    capabilities.kind === 'memory-push' || capabilities.kind === 'memory-pop'
      ? 'ram-strip'
      : 'stack-chamber';

  if (/run code|run python|شغل الكود|شغّل الكود|جرب الكود|نفذ الكود/.test(norm) && actions.has('run_code')) {
    steps.push({
      target: 'run-btn',
      mood: 'verified',
      titleAr: 'تشغيل الكود مباشرة',
      titleEn: 'Running Code Live',
      textAr: 'سأشغّل الكود الآن وأتابع معك كل سطر يُنفَّذ على المحاكي!',
      textEn: 'Running your Python code live so we can trace every line together!',
      simoAction: { type: 'run_code' },
    });
  } else if (/loitering|lazy|شبح|حذف كسول|تنظيف|مسح/.test(norm) && actions.has('pop') && actions.has('clear_loitering')) {
    steps.push({
      target: 'ram-strip',
      mood: 'diagnose',
      titleAr: '1. حذف كسول (pop)',
      titleEn: '1. Lazy Deletion (pop)',
      textAr: 'أنزلتُ المؤشر top الآن — لاحظ بقاء القيمة كشبح LAZY في الذاكرة!',
      textEn: 'Decremented top — notice the stale value lingering as LAZY in RAM!',
      simoAction: { type: 'pop' },
    });
    steps.push({
      target: 'ram-strip',
      mood: 'verified',
      titleAr: '2. منع Loitering',
      titleEn: '2. Clear Loitering',
      textAr: 'والآن فرّغتُ الخانة فوق top إلى None لتحرير المرجع لجامع القمامة.',
      textEn: 'Now cleared the vacated slot above top to None so GC can reclaim it.',
      simoAction: { type: 'clear_loitering' },
    });
  } else if (/linked|مترابط|heap|عقد/.test(norm) && actions.has('switch_impl')) {
    steps.push({
      target: 'impl-switch',
      mood: 'thinking',
      titleAr: 'التبديل إلى Linked List',
      titleEn: 'Switching to Linked List',
      textAr: 'بدّلتُ إلى Linked List لتشاهد عقداً متفرقة في Heap بلا أي نسخ!',
      textEn: 'Switched to Linked List so you can inspect scattered Heap nodes with zero copies!',
      simoAction: { type: 'switch_impl', value: 'linked' },
    });
  } else if (/enqueue|ادخل.*طابور|طابور/.test(norm) && actions.has('enqueue')) {
    const pushVal = val !== undefined ? val : 42;
    steps.push({
      target: 'viz-stage',
      mood: 'predict',
      titleAr: `enqueue(${pushVal})`,
      titleEn: `enqueue(${pushVal})`,
      textAr: `أضفتُ ${pushVal} إلى مؤخرة الطابور (Rear) وفق قاعدة FIFO.`,
      textEn: `Enqueued ${pushVal} at the Rear following FIFO.`,
      simoAction: { type: 'enqueue', value: pushVal },
    });
  } else if (/dequeue|اخرج.*طابور/.test(norm) && actions.has('dequeue')) {
    steps.push({
      target: 'viz-stage',
      mood: 'idle',
      titleAr: 'dequeue()',
      titleEn: 'dequeue()',
      textAr: 'أخرجتُ أول عنصر من المقدمة (Front) وفق قاعدة FIFO.',
      textEn: 'Dequeued the oldest element from Front following FIFO.',
      simoAction: { type: 'dequeue' },
    });
  } else if (/peek|معاينه|قراءه فقط/.test(norm) && /pop|حذف|ازاله/.test(norm) && actions.has('peek') && actions.has('pop')) {
    steps.push({
      target: capabilities.kind === 'memory-peek' ? 'ram-counters' : targetForStack,
      mood: 'predict',
      titleAr: '1. معاينة peek()',
      titleEn: '1. Read-Only peek()',
      textAr: 'لاحظ أن peek() تقرأ القمة فقط دون تغيير الحجم أو تحريك المؤشر!',
      textEn: 'Notice peek() reads Top only without changing size or moving top!',
      simoAction: { type: 'peek' },
    });
    steps.push({
      target: capabilities.kind === 'memory-peek' ? 'ram-counters' : targetForStack,
      mood: 'thinking',
      titleAr: '2. حذف pop()',
      titleEn: '2. Mutating pop()',
      textAr: 'أما pop() فتزيل العنصر العلوي وتُرجعه فينقص الحجم بمقدار 1.',
      textEn: 'Meanwhile pop() removes and returns Top, shrinking size by 1.',
      simoAction: { type: 'pop' },
    });
  } else if (/\bpush\b|ادفع|اضف|أضف|اضافه/.test(norm) && actions.has('push')) {
    const pushVal = val !== undefined ? val : 99;
    const actionPayload = isWorkspace
      ? [
          { type: 'switch_component', value: 'stack', delayMs: 0 },
          { type: 'push', value: pushVal, delayMs: 140 },
        ]
      : { type: 'push', value: pushVal };
    steps.push({
      target: targetForStack,
      mood: 'predict',
      titleAr: `تنفيذ push(${pushVal})`,
      titleEn: `Executing push(${pushVal})`,
      textAr: `أضفتُ ${pushVal} فوق القمة مباشرة في O(1) دون تحريك العناصر السفلى!`,
      textEn: `Pushed ${pushVal} directly onto Top in O(1) with zero shifting!`,
      simoAction: actionPayload,
    });
  } else if (/\bpop\b|احذف|ازل|أزل|اخراج|اخرج/.test(norm) && actions.has('pop')) {
    steps.push({
      target: capabilities.kind === 'concept-pop' ? 'returned-tray' : targetForStack,
      mood: 'thinking',
      titleAr: 'تنفيذ pop()',
      titleEn: 'Executing pop()',
      textAr: 'أزلتُ العنصر العلوي (Top) وأرجعته في O(1) لينتقل المؤشر للعنصر تحته.',
      textEn: 'Popped and returned the Top element in O(1), exposing the item underneath.',
      simoAction: { type: 'pop' },
    });
  } else if (/\bpeek\b|قراءه|اطلع/.test(norm) && actions.has('peek')) {
    steps.push({
      target: targetForStack,
      mood: 'idle',
      titleAr: 'تنفيذ peek()',
      titleEn: 'Executing peek()',
      textAr: 'قرأتُ القمة فقط دون حذفها أو تغيير حجم المكدس.',
      textEn: 'Inspected Top without deleting it or changing Stack size.',
      simoAction: { type: 'peek' },
    });
  } else if (/is_empty|فارغ/.test(norm) && actions.has('is_empty')) {
    steps.push({
      target: 'viz-stage',
      mood: 'idle',
      titleAr: 'فحص is_empty()',
      titleEn: 'Checking is_empty()',
      textAr: 'فحصتُ هل المكدس فارغ حالياً أم لا — عملية قراءة آمنة تماماً!',
      textEn: 'Checked whether the Stack is currently empty — a safe read-only check!',
      simoAction: { type: 'is_empty' },
    });
  } else if (/lifo|عكس|overflow|underflow|ممتلئ/.test(norm) && actions.has('demo')) {
    steps.push({
      target: 'demo-btn',
      mood: 'thinking',
      titleAr: isAr ? 'عرض حي على المحاكي' : 'Live Visualizer Demo',
      titleEn: 'Live Visualizer Demo',
      textAr: 'شغّلتُ لك العرض التفاعلي لتشاهد الفكرة تتحرك أمامك خطوة بخطوة!',
      textEn: 'Launched the live demo so you can watch every step unfold!',
      simoAction: { type: 'demo' },
    });
  } else if (shouldAutoLaunchDemo(question, 1) && actions.has('demo')) {
    steps.push({
      target: 'demo-btn',
      mood: 'thinking',
      titleAr: 'عرض حي من سيمو',
      titleEn: 'Simo Live Demo',
      textAr: 'شغّلتُ العرض على المحاكي لتشاهد الفكرة مباشرة!',
      textEn: 'Started the live demo so you can watch it directly!',
      simoAction: { type: 'demo' },
    });
  }

  if (steps.length === 0) return null;
  return {
    steps,
    autoLaunch: shouldAutoLaunchDemo(question, steps.length),
  };
}
