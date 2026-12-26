/**
 * Automatic Code Evaluation & Educational Feedback Module.
 *
 * Security / Production Note:
 * Client-side test sets and JS reference grading are visible in the browser and are
 * appropriate for this interactive educational prototype. Production grading and
 * hidden test verification must be executed on a secure backend server.
 */

import {
  BALANCED_BRACKETS_TESTS,
  solveBalancedBracketsReference,
} from '../tasks/balancedBrackets';
import {
  BINARY_SEARCH_TESTS,
  parseBinarySearchInput,
  solveBinarySearchReference,
} from '../tasks/binarySearchTask';
import {
  HOT_POTATO_TESTS,
  solveHotPotatoReference,
} from '../tasks/hotPotatoQueue';
import {
  LINEAR_SEARCH_TESTS,
  parseLinearSearchInput,
  solveLinearSearchReference,
} from '../tasks/linearSearchTask';
import { BINARY_SEARCH_HELPERS_PY } from './binarySearchHelpers';
import { LINEAR_SEARCH_HELPERS_PY } from './linearSearchHelpers';
import { runPython } from './pythonRunner';
import { QUEUE_HELPERS_PY } from './queueHelpers';
import { STACK_HELPERS_PY } from './stackHelpers';

const OPENING_BRACKETS = new Set(['(', '[', '{']);
const CLOSING_BRACKETS = new Set([')', ']', '}']);
const BRACKET_PAIRS = {
  ')': '(',
  ']': '[',
  '}': '{',
};

/**
 * Analyzes recorded Stack events and execution results to detect recognizable
 * educational mistakes while keeping functional correctness separate from
 * Stack-technique verification.
 */
export function analyzeStackMistakes(input, runResult, expected) {
  const events = Array.isArray(runResult?.events) ? runResult.events : [];
  const finalStack = Array.isArray(runResult?.finalStack)
    ? runResult.finalStack
    : [];
  const diagnostics = [];

  // 1. Pop or Peek on empty stack (Stack Underflow)
  const underflowEvent = events.find(
    (evt) => evt.error && (evt.op === 'pop' || evt.op === 'peek')
  );
  if (underflowEvent || (runResult?.errorType === 'IndexError' && /empty/i.test(runResult?.error || ''))) {
    const opName = underflowEvent?.op || 'pop';
    diagnostics.push({
      code: 'EMPTY_STACK_OP',
      titleAr: 'محاولة الوصول إلى مكدس فارغ (Stack Underflow)',
      detailAr: `تم استدعاء ${opName}() عندما كان المكدس فارغاً. تحقق دائماً باستخدام is_empty() قبل الحذف أو القراءة عند مواجهة قوس إغلاق.`,
    });
  }

  // 2. Closing bracket pushed onto the stack
  const pushedClosing = events.find(
    (evt) => evt.op === 'push' && CLOSING_BRACKETS.has(evt.value)
  );
  if (pushedClosing) {
    diagnostics.push({
      code: 'CLOSING_BRACKET_PUSHED',
      titleAr: 'دفع قوس إغلاق إلى المكدس',
      detailAr: `تم دفع قوس الإغلاق "${pushedClosing.value}" إلى المكدس. القاعدة الصحيحة هي دفع أقواس الفتح فقط ( [ {، ومقارنة أقواس الإغلاق مع أعلى المكدس عبر pop().`,
    });
  }

  // 3. Unclosed opening brackets left on the stack
  if (!runResult?.error && finalStack.length > 0 && runResult?.result !== expected) {
    diagnostics.push({
      code: 'UNCLOSED_OPENING_BRACKETS',
      titleAr: 'أقواس فتح متبقية لم تُغلق',
      detailAr: `انتهت الدالة وما زالت عناصر في المكدس: [${finalStack.join(', ')}]. تأكد من إرجاع is_empty() في نهاية الدالة للتأكد من إغلاق جميع الأقواس.`,
    });
  }

  // 4. Mismatched opening/closing brackets ignored or handled incorrectly
  if (!runResult?.error && runResult?.result !== expected) {
    // Trace expected mismatch in input vs what student code popped
    const popEvents = events.filter((evt) => evt.op === 'pop' && !evt.error);
    let hasMismatchEvidence = false;
    if (typeof input === 'string') {
      const refStack = [];
      for (const ch of input) {
        if (OPENING_BRACKETS.has(ch)) {
          refStack.push(ch);
        } else if (CLOSING_BRACKETS.has(ch)) {
          const top = refStack.pop();
          if (top && top !== BRACKET_PAIRS[ch]) {
            hasMismatchEvidence = true;
            break;
          }
        }
      }
    }
    if (
      hasMismatchEvidence &&
      (popEvents.length > 0 || (expected === false && runResult?.result === true))
    ) {
      diagnostics.push({
        code: 'BRACKET_MISMATCH',
        titleAr: 'عدم تطابق بين قوس الفتح وقوس الإغلاق',
        detailAr:
          'يحتوي الإدخال على أقواس متداخلة أو غير متطابقة (مثل ([)]). يجب التأكد من أن العنصر المحذوف عبر pop() يطابق قوس الفتح الخاص بقوس الإغلاق الحالي، وإرجاع False فوراً عند الاختلاف.',
      });
    }
  }

  // 5. Wrong return type
  if (!runResult?.error && typeof runResult?.result !== 'boolean') {
    diagnostics.push({
      code: 'INVALID_RETURN_TYPE',
      titleAr: 'نوع القيمة المُرجعة غير صحيح',
      detailAr: `الدالة أرجعت (${String(runResult?.result)}) بدلاً من قيمة منطقية True أو False.`,
    });
  }

  const usedStack = events.some(
    (evt) => evt.op === 'push' || evt.op === 'pop'
  );

  return {
    diagnostics,
    usedStack,
  };
}

/**
 * Evaluates a single Balanced Brackets run without modifying execution logic.
 */
export function evaluateSingleBalancedRun(input, runResult) {
  const expected = solveBalancedBracketsReference(input);
  const functionallyCorrect =
    Boolean(runResult?.ok) &&
    !runResult?.error &&
    runResult?.result === expected;

  const { diagnostics, usedStack } = analyzeStackMistakes(
    input,
    runResult,
    expected
  );

  const hasBrackets =
    typeof input === 'string' &&
    [...input].some((ch) => OPENING_BRACKETS.has(ch) || CLOSING_BRACKETS.has(ch));

  const demonstratedStack = hasBrackets ? usedStack : true;

  return {
    input,
    expected,
    actual: runResult?.result,
    ok: Boolean(runResult?.ok),
    passed: functionallyCorrect,
    usedStack,
    demonstratedStack,
    diagnostics,
    error: runResult?.error || null,
    errorLine: runResult?.errorLine ?? null,
    timedOut: Boolean(runResult?.timedOut),
    events: runResult?.events || [],
    finalStack: runResult?.finalStack || [],
  };
}

/**
 * Runs all Balanced Brackets sample tests sequentially in the isolated worker.
 */
export async function checkBalancedBracketsTask(code, tests = BALANCED_BRACKETS_TESTS) {
  const results = [];

  for (const testCase of tests) {
    const runResult = await runPython({
      setup: STACK_HELPERS_PY,
      code,
      input: testCase.input,
    });

    const evaluation = evaluateSingleBalancedRun(testCase.input, runResult);
    results.push({
      id: testCase.id,
      ...evaluation,
      stdout: runResult.stdout,
      traceback: runResult.traceback,
    });

    // If the student's code timed out (e.g. infinite loop), stop running remaining tests
    // rather than stalling the UI for 35 seconds.
    if (runResult.timedOut) {
      break;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = tests.length;
  const allPassed = passedCount === totalCount && results.length === totalCount;
  const usedStackInSuite = results.some((r) => r.usedStack);

  // Aggregate unique educational diagnostics across failed cases
  const seenCodes = new Set();
  const summaryDiagnostics = [];
  for (const res of results) {
    for (const diag of res.diagnostics) {
      if (!seenCodes.has(diag.code)) {
        seenCodes.add(diag.code);
        summaryDiagnostics.push({ ...diag, exampleInput: res.input });
      }
    }
  }

  let methodStatus = 'pending';
  let methodMessageAr = '';
  if (allPassed && usedStackInSuite) {
    methodStatus = 'verified';
    methodMessageAr =
      'ممتاز! نجحت في جميع الاختبارات واستخدمت عمليات المكدس (push / pop) لتطبيق الخوارزمية بشكل صحيح.';
  } else if (allPassed && !usedStackInSuite) {
    methodStatus = 'missing_stack';
    methodMessageAr =
      'النتيجة صحيحة وظيفياً، لكن الحل لم يستخدم عمليات المكدس (push / pop). يهدف هذا التحدي إلى إتقان حل المشكلة باستخدام المكدس.';
  } else if (results.some((r) => r.timedOut)) {
    methodStatus = 'timeout';
    methodMessageAr =
      'توقف التقييم بسبب انتهاء المهلة الزمنية (Timeout) في أحد الاختبارات. تحقق من عدم وجود حلقة لا نهائية.';
  } else if (results.some((r) => r.error)) {
    methodStatus = 'error';
    methodMessageAr =
      'حدث خطأ برمجي أثناء تنفيذ أحد الاختبارات. راجع تفاصيل الخطأ وشرح المكدس أدناه.';
  } else {
    methodStatus = 'failed';
    methodMessageAr =
      'بعض الاختبارات لم تنجح بعد. يمكنك النقر على أي اختبار فاشل لمعاينة خطوات المكدس الخاصة به واكتشاف السبب.';
  }

  return {
    passedCount,
    totalCount,
    allPassed,
    usedStackInSuite,
    methodStatus,
    methodMessageAr,
    summaryDiagnostics,
    results,
  };
}

/**
 * Analyzes recorded Queue events for the Hot Potato (Round-Robin Queue) challenge.
 */
export function analyzeQueueMistakes(input, runResult, expected) {
  const events = Array.isArray(runResult?.events) ? runResult.events : [];
  const diagnostics = [];

  const underflowEvent = events.find(
    (evt) => evt.error && (evt.op === 'dequeue' || evt.op === 'front')
  );
  if (underflowEvent || (runResult?.errorType === 'IndexError' && /empty/i.test(runResult?.error || ''))) {
    const opName = underflowEvent?.op || 'dequeue';
    diagnostics.push({
      code: 'EMPTY_QUEUE_OP',
      titleAr: 'محاولة الوصول إلى طابور فارغ (Queue Underflow)',
      detailAr: `تم استدعاء ${opName}() بينما كان الطابور فارغاً. تحقق دائماً من size > 1 أو is_empty() قبل الإخراج.`,
    });
  }

  if (!runResult?.error && typeof runResult?.result !== 'string') {
    diagnostics.push({
      code: 'INVALID_QUEUE_RETURN_TYPE',
      titleAr: 'نوع القيمة المُرجعة غير صحيح',
      detailAr: `الدالة أرجعت (${String(runResult?.result)}) بدلاً من اسم اللاعب الناجي (نص string).`,
    });
  }

  const usedQueue = events.some(
    (evt) => evt.op === 'enqueue' || evt.op === 'dequeue'
  );

  if (!runResult?.error && expected && runResult?.result !== expected && usedQueue) {
    diagnostics.push({
      code: 'WRONG_ROTATION_ORDER',
      titleAr: 'تحقق من عدد التمريرات k وتوقيت الإقصاء',
      detailAr:
        'تأكد من تدوير المقدمة إلى النهاية k مرة باستخدام enqueue(dequeue())، ثم استدعاء dequeue() مرة واحدة للإقصاء خارج حلقة التمرير.',
    });
  }

  return {
    diagnostics,
    usedQueue,
  };
}

export function evaluateSingleHotPotatoRun(input, runResult) {
  const expected = solveHotPotatoReference(input);
  const functionallyCorrect =
    Boolean(runResult?.ok) &&
    !runResult?.error &&
    runResult?.result === expected;

  const { diagnostics, usedQueue } = analyzeQueueMistakes(
    input,
    runResult,
    expected
  );

  const hasPlayers = Boolean(expected);
  const demonstratedQueue = hasPlayers ? usedQueue : true;

  return {
    input,
    expected,
    actual: runResult?.result,
    ok: Boolean(runResult?.ok),
    passed: functionallyCorrect,
    usedStack: usedQueue,
    usedQueue,
    demonstratedStack: demonstratedQueue,
    demonstratedQueue,
    diagnostics,
    error: runResult?.error || null,
    errorLine: runResult?.errorLine ?? null,
    timedOut: Boolean(runResult?.timedOut),
    events: runResult?.events || [],
    finalStack: runResult?.finalStack || [],
    finalQueue: runResult?.finalQueue || [],
  };
}

export async function checkHotPotatoQueueTask(code, tests = HOT_POTATO_TESTS) {
  const results = [];

  for (const testCase of tests) {
    const runResult = await runPython({
      setup: QUEUE_HELPERS_PY,
      code,
      input: testCase.input,
    });

    const evaluation = evaluateSingleHotPotatoRun(testCase.input, runResult);
    results.push({
      id: testCase.id,
      ...evaluation,
      stdout: runResult.stdout,
      traceback: runResult.traceback,
    });

    if (runResult.timedOut) {
      break;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = tests.length;
  const allPassed = passedCount === totalCount && results.length === totalCount;
  const usedQueueInSuite = results.some((r) => r.usedQueue);

  const seenCodes = new Set();
  const summaryDiagnostics = [];
  for (const res of results) {
    for (const diag of res.diagnostics) {
      if (!seenCodes.has(diag.code)) {
        seenCodes.add(diag.code);
        summaryDiagnostics.push({ ...diag, exampleInput: res.input });
      }
    }
  }

  let methodStatus = 'pending';
  let methodMessageAr = '';
  if (allPassed && usedQueueInSuite) {
    methodStatus = 'verified';
    methodMessageAr =
      'ممتاز! نجحت في جميع اختبارات الطابور السبعة واستخدمت enqueue / dequeue لتطبيق التدوير الدائري بشكل صحيح.';
  } else if (allPassed && !usedQueueInSuite) {
    methodStatus = 'missing_stack';
    methodMessageAr =
      'النتيجة صحيحة وظيفياً، لكن الحل لم يستخدم عمليات الطابور (enqueue / dequeue). يهدف هذا التحدي إلى إتقان الحل عبر الطابور.';
  } else if (results.some((r) => r.timedOut)) {
    methodStatus = 'timeout';
    methodMessageAr =
      'توقف التقييم بسبب انتهاء المهلة الزمنية (Timeout) في أحد الاختبارات. تحقق من شرط إنهاء الحلقة while size > 1.';
  } else if (results.some((r) => r.error)) {
    methodStatus = 'error';
    methodMessageAr =
      'حدث خطأ برمجي أثناء تنفيذ أحد الاختبارات. راجع تفاصيل الخطأ وحركة الطابور أدناه.';
  } else {
    methodStatus = 'failed';
    methodMessageAr =
      'بعض الاختبارات لم تنجح بعد. انقر على أي اختبار فاشل لمشاهدة خطوات تدوير الطابور واكتشاف السبب.';
  }

  return {
    passedCount,
    totalCount,
    allPassed,
    usedStackInSuite: usedQueueInSuite,
    usedQueueInSuite,
    methodStatus,
    methodMessageAr,
    summaryDiagnostics,
    results,
  };
}

/**
 * Analyzes recorded Binary Search trace events and verifies genuine O(log n) halving.
 */
export function analyzeBinarySearchMistakes(input, runResult, expected) {
  const { nums } = parseBinarySearchInput(input);
  const events = Array.isArray(runResult?.events) ? runResult.events : [];
  const comparisons = Number(runResult?.comparisons || events.length || 0);
  const diagnostics = [];

  if (/infinite loop/i.test(runResult?.error || '') || runResult?.timedOut) {
    diagnostics.push({
      code: 'BS_INFINITE_LOOP',
      titleAr: 'حلقة لا نهائية بسبب عدم تقليص النافذة',
      detailAr:
        'توقفت low/mid/high عن التغيّر. تأكد دائماً من تحديث low = mid + 1 و high = mid - 1 وليس mid فقط.',
    });
  }

  if (!runResult?.error && (typeof runResult?.result !== 'number' || !Number.isInteger(runResult.result))) {
    diagnostics.push({
      code: 'BS_INVALID_RETURN_TYPE',
      titleAr: 'نوع القيمة المُرجعة غير صحيح',
      detailAr: `الدالة أرجعت (${String(runResult?.result)}) بدلاً من فهرس عدد صحيح (int) أو -1.`,
    });
  }

  if (!runResult?.error && nums.length === 1 && runResult?.result !== expected) {
    diagnostics.push({
      code: 'BS_OFF_BY_ONE_SINGLE',
      titleAr: 'خطأ Off-by-One في مصفوفة العنصر الواحد',
      detailAr:
        'عندما low == high توجد خانة واحدة لم تُفحص بعد! تأكد أن شرط الحلقة هو while low <= high وليس low < high.',
    });
  }

  const maxAllowed = nums.length >= 4 ? Math.ceil(Math.log2(nums.length + 1)) + 3 : 4;
  const usedBinarySearch =
    nums.length <= 1
      ? true
      : events.length > 0 && comparisons <= maxAllowed;

  return {
    diagnostics,
    usedBinarySearch,
    comparisons,
  };
}

export function evaluateSingleBinarySearchRun(input, runResult) {
  const { nums, target } = parseBinarySearchInput(input);
  const expected = solveBinarySearchReference(input);
  const functionallyCorrect =
    Boolean(runResult?.ok) &&
    !runResult?.error &&
    runResult?.result === expected;

  const { diagnostics, usedBinarySearch, comparisons } = analyzeBinarySearchMistakes(
    input,
    runResult,
    expected
  );

  return {
    input,
    expected,
    actual: runResult?.result,
    ok: Boolean(runResult?.ok),
    passed: functionallyCorrect,
    usedStack: usedBinarySearch,
    usedBinarySearch,
    demonstratedStack: nums.length >= 2 ? usedBinarySearch : true,
    demonstratedBinarySearch: nums.length >= 2 ? usedBinarySearch : true,
    diagnostics,
    comparisons,
    error: runResult?.error || null,
    errorLine: runResult?.errorLine ?? null,
    timedOut: Boolean(runResult?.timedOut),
    events: runResult?.events || [],
    finalStack: runResult?.finalStack || [],
    finalQueue: runResult?.finalQueue || [],
    finalArray: runResult?.finalArray || nums,
    target: runResult?.target ?? target,
  };
}

export async function checkBinarySearchTask(code, tests = BINARY_SEARCH_TESTS) {
  const results = [];

  for (const testCase of tests) {
    const runResult = await runPython({
      setup: BINARY_SEARCH_HELPERS_PY,
      code,
      input: testCase.input,
    });

    const evaluation = evaluateSingleBinarySearchRun(testCase.input, runResult);
    results.push({
      id: testCase.id,
      ...evaluation,
      stdout: runResult.stdout,
      traceback: runResult.traceback,
    });

    if (runResult.timedOut) {
      break;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = tests.length;
  const allPassed = passedCount === totalCount && results.length === totalCount;
  const usedBsInSuite = results
    .filter((r) => parseBinarySearchInput(r.input).nums.length >= 4)
    .every((r) => r.usedBinarySearch);

  const seenCodes = new Set();
  const summaryDiagnostics = [];
  for (const res of results) {
    for (const diag of res.diagnostics) {
      if (!seenCodes.has(diag.code)) {
        seenCodes.add(diag.code);
        summaryDiagnostics.push({ ...diag, exampleInput: res.input });
      }
    }
  }

  let methodStatus = 'pending';
  let methodMessageAr = '';
  if (allPassed && usedBsInSuite) {
    methodStatus = 'verified';
    methodMessageAr =
      'ممتاز! اجتزت جميع الحالات الحدّية السبعة وحققت تنصيفاً حقيقياً بزمن O(log n).';
  } else if (allPassed && !usedBsInSuite) {
    methodStatus = 'missing_stack';
    methodMessageAr =
      'النتيجة صحيحة وظيفياً، لكن الحل لم يُظهر تتبع low/mid/high بزمن O(log n). تجنّب البحث الخطي أو list.index().';
  } else if (results.some((r) => r.timedOut || /infinite loop/i.test(r.error || ''))) {
    methodStatus = 'timeout';
    methodMessageAr =
      'تم رصد حلقة لا نهائية! راجع تحديث low = mid + 1 و high = mid - 1.';
  } else if (results.some((r) => r.error)) {
    methodStatus = 'error';
    methodMessageAr =
      'حدث خطأ برمجي في أحد الاختبارات. راجع تفاصيل الخطأ أدناه.';
  } else {
    methodStatus = 'failed';
    methodMessageAr =
      'بعض الحالات الحدّية لم تنجح بعد. انقر على أي اختبار فاشل لمشاهدة حركة low / mid / high.';
  }

  return {
    passedCount,
    totalCount,
    allPassed,
    usedStackInSuite: usedBsInSuite,
    usedBinarySearchInSuite: usedBsInSuite,
    methodStatus,
    methodMessageAr,
    summaryDiagnostics,
    results,
  };
}

/**
 * Analyzes recorded Linear Search trace events and verifies sequential loop scanning.
 */
export function analyzeLinearSearchMistakes(input, runResult, expected, code = '') {
  const { nums } = parseLinearSearchInput(input);
  const events = Array.isArray(runResult?.events) ? runResult.events : [];
  const comparisons = Number(runResult?.comparisons || events.length || 0);
  const diagnostics = [];
  const usedBuiltinIndex = /\.\s*index\s*\(/.test(String(code || ''));

  if (usedBuiltinIndex) {
    diagnostics.push({
      code: 'LS_BUILTIN_INDEX',
      titleAr: 'تم استخدام دالة list.index() الجاهزة',
      detailAr:
        'استخدم حلقة for i in range(len(nums)) لمقارنة العناصر يدوياً بدلاً من استدعاء .index() الجاهز.',
    });
  }

  if (!runResult?.error && (typeof runResult?.result !== 'number' || !Number.isInteger(runResult.result))) {
    diagnostics.push({
      code: 'LS_INVALID_RETURN_TYPE',
      titleAr: 'نوع القيمة المُرجعة غير صحيح',
      detailAr: `الدالة أرجعت (${String(runResult?.result)}) بدلاً من فهرس عدد صحيح (int) أو -1.`,
    });
  }

  if (!runResult?.error && nums.length > 0 && expected >= 0 && runResult?.result === -1) {
    diagnostics.push({
      code: 'LS_EARLY_MINUS_ONE',
      titleAr: 'تحقق من موقع return -1',
      detailAr:
        'تأكد من وضع return -1 خارج حلقة for حتى تُفحص جميع العناصر قبل الحكم بعدم وجود الهدف.',
    });
  }

  const usedLinearSearch =
    nums.length === 0
      ? !usedBuiltinIndex
      : !usedBuiltinIndex && events.length > 0;

  return {
    diagnostics,
    usedLinearSearch,
    comparisons,
  };
}

export function evaluateSingleLinearSearchRun(input, runResult, code = '') {
  const { nums, target } = parseLinearSearchInput(input);
  const expected = solveLinearSearchReference(input);
  const functionallyCorrect =
    Boolean(runResult?.ok) &&
    !runResult?.error &&
    runResult?.result === expected;

  const { diagnostics, usedLinearSearch, comparisons } = analyzeLinearSearchMistakes(
    input,
    runResult,
    expected,
    code
  );

  return {
    input,
    expected,
    actual: runResult?.result,
    ok: Boolean(runResult?.ok),
    passed: functionallyCorrect,
    usedStack: usedLinearSearch,
    usedLinearSearch,
    demonstratedStack: nums.length >= 1 ? usedLinearSearch : true,
    demonstratedLinearSearch: nums.length >= 1 ? usedLinearSearch : true,
    diagnostics,
    comparisons,
    error: runResult?.error || null,
    errorLine: runResult?.errorLine ?? null,
    timedOut: Boolean(runResult?.timedOut),
    events: runResult?.events || [],
    finalStack: runResult?.finalStack || [],
    finalQueue: runResult?.finalQueue || [],
    finalArray: runResult?.finalArray || nums,
    target: runResult?.target ?? target,
  };
}

export async function checkLinearSearchTask(code, tests = LINEAR_SEARCH_TESTS) {
  const results = [];

  for (const testCase of tests) {
    const runResult = await runPython({
      setup: LINEAR_SEARCH_HELPERS_PY,
      code,
      input: testCase.input,
    });

    const evaluation = evaluateSingleLinearSearchRun(testCase.input, runResult, code);
    results.push({
      id: testCase.id,
      ...evaluation,
      stdout: runResult.stdout,
      traceback: runResult.traceback,
    });

    if (runResult.timedOut) {
      break;
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = tests.length;
  const allPassed = passedCount === totalCount && results.length === totalCount;
  const usedLsInSuite = results
    .filter((r) => parseLinearSearchInput(r.input).nums.length >= 1)
    .every((r) => r.usedLinearSearch);

  const seenCodes = new Set();
  const summaryDiagnostics = [];
  for (const res of results) {
    for (const diag of res.diagnostics) {
      if (!seenCodes.has(diag.code)) {
        seenCodes.add(diag.code);
        summaryDiagnostics.push({ ...diag, exampleInput: res.input });
      }
    }
  }

  let methodStatus = 'pending';
  let methodMessageAr = '';
  if (allPassed && usedLsInSuite) {
    methodStatus = 'verified';
    methodMessageAr =
      'ممتاز! اجتزت جميع الحالات السبعة وطبّقت البحث الخطي التسلسلي O(n) مع التوقف المبكر!';
  } else if (allPassed && !usedLsInSuite) {
    methodStatus = 'missing_stack';
    methodMessageAr =
      'النتيجة صحيحة وظيفياً، لكن الحل لم يُظهر حلقة فحص تسلسلية (أو استخدم .index()). استخدم for i in range(len(nums)).';
  } else if (results.some((r) => r.timedOut)) {
    methodStatus = 'timeout';
    methodMessageAr =
      'انتهت المهلة الزمنية (Timeout) أثناء تشغيل أحد الاختبارات. تحقق من الحلقة.';
  } else if (results.some((r) => r.error)) {
    methodStatus = 'error';
    methodMessageAr =
      'حدث خطأ برمجي في أحد الاختبارات. راجع تفاصيل الخطأ أدناه.';
  } else {
    methodStatus = 'failed';
    methodMessageAr =
      'بعض الحالات لم تنجح بعد. انقر على أي اختبار فاشل لمشاهدة حركة المؤشر i خطوة بخطوة.';
  }

  return {
    passedCount,
    totalCount,
    allPassed,
    usedStackInSuite: usedLsInSuite,
    usedLinearSearchInSuite: usedLsInSuite,
    methodStatus,
    methodMessageAr,
    summaryDiagnostics,
    results,
  };
}
