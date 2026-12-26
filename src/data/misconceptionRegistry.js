/**
 * Central Misconception & Diagnostic Remediation Registry.
 * Maps every verified rule-engine diagnostic code, checkpoint tag, and
 * practice-engine misconception code to its exact curriculum destination,
 * canonical concept key, bilingual explanation, and practice family.
 *
 * Unknown codes MUST resolve as `mappingScope: 'unresolved'` with null
 * destinations — never fabricate a lesson link.
 */

import { getCodesForTrackChallenge } from './misconceptionIndex.js';

export { getCodesForTrackChallenge };

function entry(
  code,
  trackId,
  subLessonId,
  conceptKey,
  titleAr,
  titleEn,
  detailAr,
  detailEn,
  remediationAr,
  remediationEn,
  practiceFamily,
  practiceFocus = null
) {
  return {
    code,
    trackId,
    subLessonId,
    mappingScope: subLessonId ? 'exact' : trackId ? 'track' : 'unresolved',
    conceptKey,
    titleAr,
    titleEn,
    detailAr,
    detailEn,
    remediationAr,
    remediationEn,
    practiceFamily,
    practiceFocus,
  };
}

const RAW_ENTRIES = [
  // =========================================================================
  // 14 checkTask.js Coding Diagnostic Codes
  // =========================================================================
  entry(
    'EMPTY_STACK_OP',
    'stack',
    'concept-edge-cases',
    'stack-underflow',
    'محاولة الوصول إلى مكدس فارغ (Stack Underflow)',
    'Access on Empty Stack (Stack Underflow)',
    'تم استدعاء pop() أو peek() عندما كان المكدس فارغاً، ما يسبب IndexError.',
    'Called pop() or peek() on an empty stack, triggering IndexError.',
    'تحقّق دائماً من is_empty() قبل الحذف أو القراءة، ثم تدرّب على حالات Underflow.',
    'Always guard with is_empty() before popping or peeking, then drill Underflow edge cases.',
    'stack-trace',
    'underflow'
  ),
  entry(
    'CLOSING_BRACKET_PUSHED',
    'stack',
    'code-challenge-brackets',
    'stack-lifo-brackets',
    'دفع قوس إغلاق إلى المكدس',
    'Closing Bracket Pushed onto Stack',
    'القاعدة الصحيحة هي دفع أقواس الفتح فقط ( [ {، ومقارنة أقواس الإغلاق مع أعلى المكدس.',
    'Only opening brackets ( [ { should be pushed; closing brackets must match and pop.',
    'راجع تتبّع تحدي الأقواس المتوازنة ثم تدرّب على قاعدة LIFO.',
    'Review the Balanced Brackets trace and practice LIFO ordering.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'UNCLOSED_OPENING_BRACKETS',
    'stack',
    'code-challenge-brackets',
    'stack-lifo-brackets',
    'أقواس فتح متبقية لم تُغلق',
    'Unclosed Opening Brackets Remaining',
    'انتهت الدالة وما زالت عناصر في المكدس؛ يجب إرجاع is_empty() في النهاية.',
    'Function returned while opening brackets remained; return is_empty() at the end.',
    'تأكد من إرجاع is_empty() بعد الحلقة وراجع ترتيب LIFO في المكدس.',
    'Return is_empty() after the loop and review LIFO stack state tracking.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'BRACKET_MISMATCH',
    'stack',
    'code-challenge-brackets',
    'stack-lifo-brackets',
    'عدم تطابق بين قوس الفتح وقوس الإغلاق',
    'Mismatched Opening & Closing Brackets',
    'الأقواس المتداخلة مثل ([)] تتطلب مطابقة أحدث قوس فتح عبر pop() مع قوس الإغلاق الحالي.',
    'Nested brackets like ([)] require matching the most recent popped opener with the closer.',
    'راجع تحدي الأقواس المتوازنة وتدرّب على تتبّع القمة عند pop().',
    'Review Balanced Brackets and trace the popped Top element on each step.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'INVALID_RETURN_TYPE',
    'stack',
    'code-challenge-brackets',
    'stack-peek-pop',
    'نوع القيمة المُرجعة غير صحيح (Stack)',
    'Invalid Return Type (Stack Challenge)',
    'أرجعت الدالة قيمة غير منطقية بدلاً من True أو False.',
    'The function returned a non-boolean value instead of True or False.',
    'تحقق من قيم الإرجاع في كل مسار داخل الدالة وراجع الفرق بين القراءة والحذف.',
    'Verify boolean return values across all paths and review peek() vs pop() returns.',
    'stack-trace',
    'peek-pop'
  ),
  entry(
    'EMPTY_QUEUE_OP',
    'queue',
    'concept-queue-edge',
    'queue-underflow',
    'محاولة الوصول إلى طابور فارغ (Queue Underflow)',
    'Access on Empty Queue (Queue Underflow)',
    'تم استدعاء dequeue() أو front() بينما كان الطابور فارغاً.',
    'Called dequeue() or front() when the queue was empty.',
    'تحقق دائماً من size > 0 أو is_empty() قبل الإخراج وتدرّب على حالات Underflow.',
    'Always guard with size > 0 or is_empty() before dequeuing, and drill Underflow cases.',
    'queue-trace',
    'underflow'
  ),
  entry(
    'INVALID_QUEUE_RETURN_TYPE',
    'queue',
    'queue-code-challenge',
    'queue-fifo',
    'نوع القيمة المُرجعة غير صحيح (Queue)',
    'Invalid Return Type (Queue Challenge)',
    'يجب أن تُرجع دالة البطاطا الساخنة اسم اللاعب الناجي كنص (str).',
    'The Hot Potato solver must return the surviving player name as a string.',
    'أرجع dequeue() الأخيرة بعد انتهاء الحلقة while len(q) > 1.',
    'Return the final dequeue() string once the while len(q) > 1 loop terminates.',
    'queue-trace',
    'fifo'
  ),
  entry(
    'WRONG_ROTATION_ORDER',
    'queue',
    'queue-code-challenge',
    'queue-fifo',
    'خطأ في ترتيب التدوير أو توقيت الإقصاء',
    'Wrong Rotation Order or Elimination Timing',
    'يجب تدوير المقدمة إلى النهاية k مرة باستخدام enqueue(dequeue()) ثم الإقصاء خارج الحلقة.',
    'Rotate k times via enqueue(dequeue()), then dequeue once outside the pass loop.',
    'راجع تتبّع البطاطا الساخنة وتدرّب على عمليات FIFO المتتالية.',
    'Review the Hot Potato trace and practice sequential FIFO operations.',
    'queue-trace',
    'fifo'
  ),
  entry(
    'BS_INFINITE_LOOP',
    'binary-search',
    'bs-bug-lab',
    'bs-halving-bounds',
    'حلقة لا نهائية في البحث الثنائي',
    'Binary Search Infinite Loop',
    'توقفت low/mid/high عن التغيّر؛ يجب تحديث low = mid + 1 و high = mid - 1 وليس mid فقط.',
    'Window stopped shrinking; update low = mid + 1 and high = mid - 1, never mid.',
    'راجع مختبر أخطاء البحث الثنائي وتدرّب على تحديث الحدود بعد mid.',
    'Review the Binary Search Bug Lab and drill low/high boundary updates.',
    'binary-search-trace',
    'halving'
  ),
  entry(
    'BS_INVALID_RETURN_TYPE',
    'binary-search',
    'bs-code-challenge',
    'bs-not-found',
    'نوع القيمة المُرجعة غير صحيح (Binary Search)',
    'Invalid Return Type (Binary Search)',
    'يجب إرجاع الفهرس كعدد صحيح (int) أو -1 عند عدم وجود الهدف.',
    'Return an integer index (int) or -1 when the target is absent.',
    'راجع إرجاع الفهرس الصحيح وحالة عدم العثور (-1).',
    'Verify integer index returns and the -1 absent-target branch.',
    'binary-search-trace',
    'not-found'
  ),
  entry(
    'BS_OFF_BY_ONE_SINGLE',
    'binary-search',
    'bs-bug-lab',
    'bs-boundary',
    'خطأ Off-by-One في مصفوفة العنصر الواحد',
    'Off-by-One Error on Single-Element Array',
    'عندما low == high تبقى خانة لم تُفحص؛ استخدم while low <= high وليس low < high.',
    'When low == high one slot remains unchecked; use while low <= high.',
    'راجع مختبر الأخطاء وتدرّب على الحالات الحدّية للبحث الثنائي.',
    'Review the Bug Lab and practice single-element / edge-index Binary Search.',
    'binary-search-trace',
    'boundary'
  ),
  entry(
    'LS_BUILTIN_INDEX',
    'linear-search',
    'ls-code-loop',
    'ls-sequential-scan',
    'استخدام list.index() الجاهزة بدلاً من الحلقة',
    'Used Built-in list.index() Instead of Loop',
    'الهدف هو كتابة حلقة for i in range(len(nums)) ومقارنة العناصر يدوياً.',
    'Implement the sequential loop with for i in range(len(nums)) instead of .index().',
    'راجع درس كتابة حلقة الفحص التسلسلي وتدرّب على تتبّع المؤشر i.',
    'Review the sequential loop lesson and practice tracing pointer i.',
    'linear-search-trace',
    'scan'
  ),
  entry(
    'LS_INVALID_RETURN_TYPE',
    'linear-search',
    'ls-code-challenge',
    'ls-not-found',
    'نوع القيمة المُرجعة غير صحيح (Linear Search)',
    'Invalid Return Type (Linear Search)',
    'أرجعت الدالة قيمة ليست عدداً صحيحاً (int)؛ يجب إرجاع الفهرس أو -1.',
    'Return an integer index (int) or -1 when the target is not found.',
    'تأكد من إرجاع i عند التطابق و -1 بعد انتهاء الحلقة.',
    'Return i on match and -1 after the loop finishes.',
    'linear-search-trace',
    'not-found'
  ),
  entry(
    'LS_EARLY_MINUS_ONE',
    'linear-search',
    'ls-code-function',
    'ls-not-found',
    'وضع return -1 مبكراً داخل الحلقة',
    'Early return -1 Inside the Loop',
    'يجب وضع return -1 خارج حلقة for حتى تُفحص جميع العناصر قبل الحكم بعدم وجود الهدف.',
    'Place return -1 outside the for loop so every element is inspected first.',
    'راجع درس بناء دالة linear_search الكاملة وتدرّب على حالة عدم العثور.',
    'Review the full linear_search lesson and practice not-found scan counts.',
    'linear-search-trace',
    'not-found'
  ),

  // =========================================================================
  // 3 simulations.js STACK_PREDICT_CHECKPOINTS tags
  // =========================================================================
  entry(
    'LIFO_INSERT_AT_BOTTOM',
    'stack',
    'concept-push',
    'stack-lifo-order',
    'افتراض الإضافة في أسفل المكدس بدلاً من القمة',
    'Inserted at Bottom Instead of Top (LIFO)',
    'عملية push(x) تُضيف دائماً في الأعلى (Top) دون إزاحة العناصر القديمة.',
    'push(x) always inserts at Top without shifting older elements.',
    'راجع درس push(x) وتدرّب على تتبّع ترتيب LIFO.',
    'Review the push(x) lesson and drill LIFO stack traces.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'CONFUSE_PEEK_WITH_POP',
    'stack',
    'concept-peek-isempty',
    'stack-peek-pop',
    'الخلط بين القراءة peek() والحذف pop()',
    'Confusing Read-Only peek() with Mutating pop()',
    'دالة peek() تقرأ القمة دون حذفها أو تغيير حجم المكدس، عكس pop().',
    'peek() reads Top without mutating the stack, unlike pop().',
    'راجع درس peek() & is_empty() وتدرّب على المقارنة بين peek و pop.',
    'Review peek() & is_empty() and practice distinguishing reads from pops.',
    'stack-trace',
    'peek-pop'
  ),
  entry(
    'EMPTY_STACK_UNDERFLOW_MISS',
    'stack',
    'concept-edge-cases',
    'stack-underflow',
    'تجاهل خطأ Stack Underflow عند الفراغ',
    'Missing Stack Underflow on Empty Stack',
    'استدعاء pop() على مكدس فارغ يرفع IndexError (Stack Underflow) وليس Overflow.',
    'Calling pop() on an empty stack raises Stack Underflow (IndexError), not Overflow.',
    'راجع درس الحالات الحدّية وتدرّب على أسئلة Underflow.',
    'Review Underflow & Overflow and practice empty-stack edge cases.',
    'stack-trace',
    'underflow'
  ),

  // =========================================================================
  // 15 Curriculum Micro-Checkpoint Tags (CHECKPOINT_${cp.id.toUpperCase()})
  // =========================================================================
  entry(
    'CHECKPOINT_DSMC-1',
    'ds-intro',
    'ds-adt-vs-impl',
    'ds-adt-choice',
    'الخلط بين الواجهة المجردة (ADT) وطريقة التنفيذ',
    'Confusing ADT Interface with Implementation',
    'الـ ADT يحدد العمليات والسلوك فقط، بينما المصفوفة أو القائمة المترابطة هي طريقة تنفيذ داخلية.',
    'An ADT defines behavior/operations, while arrays or linked lists are internal implementations.',
    'راجع درس ADT مقابل التنفيذ وتدرّب على أسئلة اختيار البنية.',
    'Review ADT vs Implementation and practice structure-selection questions.',
    'complexity',
    'ds-choice'
  ),
  entry(
    'CHECKPOINT_DSMC-2',
    'ds-intro',
    'ds-choose-structure',
    'ds-adt-choice',
    'اختيار هيكل بيانات غير مناسب للمسألة',
    'Choosing a Mismatched Data Structure',
    'طابق قيد المسألة (LIFO / FIFO / بحث سريع) مع البنية الأنسب وتكلفتها الزمنية.',
    'Match problem constraints (LIFO, FIFO, unsorted vs sorted search) to the right structure.',
    'راجع درس اختيار هيكل البيانات الأنسب وتدرّب على أسئلة الاختيار.',
    'Review Choosing the Right Data Structure and drill constraint-based questions.',
    'complexity',
    'ds-choice'
  ),
  entry(
    'CHECKPOINT_ALGOMC-1',
    'algo-intro',
    'algo-best-avg-worst',
    'complexity-cases',
    'الخلط بين أفضل حالة وأسوأ حالة',
    'Confusing Best, Average & Worst Case',
    'أسوأ حالة تقيس أكبر عدد خطوات ممكن (مثل الهدف في النهاية أو مفقود) وليست الأسرع.',
    'Worst case counts the maximum possible steps (e.g., last or absent target), not the fastest.',
    'راجع درس الحالات الثلاث وتدرّب على تحليل أفضل وأسوأ حالة.',
    'Review Best/Average/Worst Case and drill complexity case questions.',
    'complexity',
    'cases'
  ),
  entry(
    'CHECKPOINT_ALGOMC-2',
    'algo-intro',
    'algo-preconditions-correctness',
    'complexity-cases',
    'إغفال الشروط المسبقة والحالات الحدّية للخوارزمية',
    'Missing Preconditions & Edge Cases',
    'كل خوارزمية تحتاج فحص المدخلات الحدّية (فارغة، عنصر واحد، غير مرتبة) قبل التنفيذ.',
    'Always validate preconditions (empty, single-element, unsorted) before trusting output.',
    'راجع درس الشروط المسبقة والحالات الحدّية وتدرّب على تحليل الحالات.',
    'Review Preconditions & Edge Cases and practice boundary case analysis.',
    'complexity',
    'cases'
  ),
  entry(
    'CHECKPOINT_MC-1',
    'stack',
    'lifo-rule',
    'stack-lifo-order',
    'خطأ في قاعدة LIFO (الداخل أخيراً يخرج أولاً)',
    'LIFO Ordering Misconception',
    'آخر عنصر يدخل المكدس هو أول عنصر يخرج عند pop().',
    'In a Stack, the last item pushed is always the first item popped.',
    'راجع درس قاعدة LIFO وتدرّب على تتبّع عمليات المكدس.',
    'Review the LIFO Principle lesson and practice Stack trace questions.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'CHECKPOINT_MC-2',
    'stack',
    'concept-edge-cases',
    'stack-underflow',
    'الخلط بين Overflow و Underflow في المكدس',
    'Confusing Stack Overflow & Underflow',
    'Underflow يحدث عند الحذف من مكدس فارغ، بينما Overflow يحدث عند الإضافة لمكدس ممتلئ.',
    'Underflow occurs when removing from an empty stack; Overflow when pushing to a full fixed stack.',
    'راجع درس Underflow و Overflow وتدرّب على حالات الفراغ.',
    'Review Underflow & Overflow and practice empty-stack edge questions.',
    'stack-trace',
    'underflow'
  ),
  entry(
    'CHECKPOINT_MC-3',
    'stack',
    'memory-growth',
    'memory-resize',
    'خطأ في تكلفة توسيع المصفوفة الديناميكية (2× Resize)',
    'Dynamic Array Resize Cost Misconception',
    'عند امتلاء السعة يتم حجز ضعف الحجم ونسخ n عنصر في عملية O(n) متقطعة (O(1) بالمتوسط).',
    'When full, dynamic arrays double capacity and copy all n items (O(n) spike, O(1) amortized).',
    'راجع درس نمو الذاكرة وتدرّب على حساب عدد النسخ والسعة الجديدة.',
    'Review Growing Memory and drill resize-copy & capacity calculations.',
    'memory-address',
    'resize'
  ),
  entry(
    'CHECKPOINT_QMC-1',
    'queue',
    'fifo-rule',
    'queue-fifo',
    'خطأ في قاعدة FIFO (الداخل أولاً يخرج أولاً)',
    'FIFO Ordering Misconception',
    'في الطابور يدخل العنصر الجديد من Rear ويخرج أقدم عنصر من Front.',
    'In a Queue, new items enqueue at Rear and oldest items dequeue from Front.',
    'راجع درس قاعدة FIFO وتدرّب على تتبّع عمليات الطابور.',
    'Review the FIFO Rule lesson and practice Queue trace questions.',
    'queue-trace',
    'fifo'
  ),
  entry(
    'CHECKPOINT_QMC-2',
    'queue',
    'concept-queue-edge',
    'queue-underflow',
    'خطأ في حالات Queue Underflow / Overflow',
    'Queue Underflow & Overflow Misconception',
    'استدعاء dequeue() على طابور فارغ يرفع Underflow، لذا افحص is_empty() أولاً.',
    'Calling dequeue() on an empty queue raises Underflow — guard with is_empty().',
    'راجع درس الحالات الحدّية للطابور وتدرّب على أسئلة Underflow.',
    'Review Queue Edge Cases and practice empty-queue edge questions.',
    'queue-trace',
    'underflow'
  ),
  entry(
    'CHECKPOINT_QMC-3',
    'queue',
    'queue-memory-circular',
    'memory-circular-wrap',
    'خطأ في حساب المؤشر الدائري باستخدام Modulo (%)',
    'Circular Buffer Modulo Wrap-Around Error',
    'يُحسب الفهرس الدائري دائماً عبر (front + count) % capacity لإعادة استخدام الخانات الأمامية.',
    'Circular slot index wraps around via (front + count) % capacity to reuse freed front slots.',
    'راجع درس الطابور الدائري وتدرّب على حسابات التفاف المؤشرات.',
    'Review Circular Buffer & Modulo and drill wrap-around index calculations.',
    'memory-address',
    'circular-wrap'
  ),
  entry(
    'CHECKPOINT_LSMC-1',
    'linear-search',
    'ls-early-exit',
    'ls-early-exit',
    'إغفال التوقف المبكر في البحث الخطي',
    'Missing Early Exit in Linear Search',
    'يتوقف البحث الخطي فور إيجاد الهدف عند index i بعد i + 1 مقارنة فقط.',
    'Linear Search stops immediately upon match at index i after only i + 1 comparisons.',
    'راجع درس التوقف المبكر وتدرّب على حساب المقارنات.',
    'Review Early Exit and practice exact comparison-count questions.',
    'linear-search-trace',
    'early-exit'
  ),
  entry(
    'CHECKPOINT_LSMC-2',
    'linear-search',
    'ls-complexity',
    'complexity-growth',
    'خطأ في تقدير نمو O(n) للبحث الخطي',
    'O(n) Linear Growth Misconception',
    'مضاعفة حجم البيانات في البحث الخطي تضاعف عدد المقارنات في أسوأ حالة.',
    'Doubling array size doubles worst-case Linear Search comparisons.',
    'راجع درس تعقيد O(n) وتدرّب على مقارنة نمو O(n) مقابل O(log n).',
    'Review O(n) Scaling and practice growth-rate comparison questions.',
    'complexity',
    'growth'
  ),
  entry(
    'CHECKPOINT_BSMC-1',
    'binary-search',
    'bs-halving-decision',
    'bs-halving-bounds',
    'اتجاه تنصيف خاطئ أو تحديث غير دقيق لـ low / high',
    'Wrong Halving Direction or Pointer Update',
    'إذا كان arr[mid] < target ننقل low = mid + 1، وإذا كان أكبر ننقل high = mid - 1.',
    'If arr[mid] < target set low = mid + 1; if arr[mid] > target set high = mid - 1.',
    'راجع درس قرار التنصيف وتدرّب على تتبّع low و high بعد mid.',
    'Review Halving Decision and drill low/high updates after comparing mid.',
    'binary-search-trace',
    'halving'
  ),
  entry(
    'CHECKPOINT_BSMC-2',
    'binary-search',
    'bs-bug-lab',
    'bs-boundary',
    'خطأ في شرط الحلقة أو حساب المنتصف في البحث الثنائي',
    'Loop Condition or Midpoint Bug',
    'استخدم while low <= high و mid = (low + high) // 2 وتجنّب إبقاء mid داخل الحدود.',
    'Use while low <= high and mid = (low + high) // 2, excluding mid on updates.',
    'راجع مختبر أخطاء البحث الثنائي وتدرّب على الحالات الحدّية.',
    'Review the Binary Search Bug Lab and practice boundary cases.',
    'binary-search-trace',
    'boundary'
  ),
  entry(
    'CHECKPOINT_BSMC-3',
    'binary-search',
    'bs-lower-bound',
    'bs-duplicates',
    'خطأ في البحث عن أول ظهور عند وجود تكرارات (Lower Bound)',
    'Duplicates / Lower Bound Misconception',
    'عند العثور على الهدف مع تكرارات، نُخزّن النتيجة ونواصل يساراً high = mid - 1 لإيجاد أول ظهور.',
    'To find the first occurrence among duplicates, record mid and keep searching left (high = mid - 1).',
    'راجع درس التكرارات وLower Bound وتدرّب على مصفوفات مكررة.',
    'Review Duplicates & First Occurrence and practice lower-bound traces.',
    'binary-search-trace',
    'duplicates'
  ),

  // =========================================================================
  // 16 Practice-Engine Misconception Codes (PRAC_*)
  // =========================================================================
  entry(
    'PRAC_STACK_LIFO_ORDER',
    'stack',
    'lifo-rule',
    'stack-lifo-order',
    'خطأ في تتبّع ترتيب LIFO في المكدس',
    'Stack LIFO Trace Error',
    'تذكّر أن كل push يضيف فوق القمة وكل pop يحذف أحدث عنصر مضاف.',
    'Remember every push adds to Top and every pop removes the most recently pushed item.',
    'راجع درس قاعدة LIFO وتدرّب على تتبّع سلسلة عمليات جديدة.',
    'Review the LIFO Principle lesson and drill another Stack trace.',
    'stack-trace',
    'lifo'
  ),
  entry(
    'PRAC_STACK_PEEK_POP',
    'stack',
    'concept-peek-isempty',
    'stack-peek-pop',
    'الخلط بين أثر peek() و pop() على الحجم والقمة',
    'Stack peek() vs pop() Trace Error',
    'دالة peek() تقرأ فقط ولا تنقص size، بينما pop() تُرجع القمة وتحذفها.',
    'peek() only reads Top without changing size; pop() returns and removes Top.',
    'راجع درس peek() & is_empty() وتدرّب على تمييز القراءة عن الحذف.',
    'Review peek() & is_empty() and drill read-vs-remove Stack questions.',
    'stack-trace',
    'peek-pop'
  ),
  entry(
    'PRAC_STACK_UNDERFLOW',
    'stack',
    'concept-edge-cases',
    'stack-underflow',
    'خطأ في توقّع سلوك المكدس الفارغ (Underflow)',
    'Empty Stack Underflow Prediction Error',
    'تنفيذ pop() أو peek() عندما يكون المكدس فارغاً يرفع IndexError (Underflow).',
    'Calling pop() or peek() on an empty stack triggers Underflow (IndexError).',
    'راجع درس Underflow و Overflow وتدرّب على حالات الفراغ.',
    'Review Underflow & Overflow and practice empty-stack edge cases.',
    'stack-trace',
    'underflow'
  ),
  entry(
    'PRAC_QUEUE_FIFO_ORDER',
    'queue',
    'fifo-rule',
    'queue-fifo',
    'خطأ في تتبّع ترتيب FIFO في الطابور',
    'Queue FIFO Trace Error',
    'الإضافة عند Rear والإزالة عند Front دائماً — أول عنصر يدخل هو أول عنصر يخرج.',
    'Insertions occur at Rear and removals at Front — oldest element leaves first.',
    'راجع درس قاعدة FIFO وتدرّب على تتبّع طابور جديد.',
    'Review the FIFO Rule lesson and practice another Queue trace.',
    'queue-trace',
    'fifo'
  ),
  entry(
    'PRAC_QUEUE_FRONT_DEQUEUE',
    'queue',
    'concept-front-isempty',
    'queue-front-dequeue',
    'الخلط بين أثر front() و dequeue() على الطابور',
    'Queue front() vs dequeue() Trace Error',
    'دالة front() تقرأ المقدمة فقط دون تغيير length، بينما dequeue() تُخرجها من الطابور.',
    'front() inspects the front without mutating length; dequeue() removes it.',
    'راجع درس front() & is_empty() وتدرّب على مقارنة القراءة بالحذف.',
    'Review front() & is_empty() and practice read-vs-remove Queue traces.',
    'queue-trace',
    'front-dequeue'
  ),
  entry(
    'PRAC_QUEUE_UNDERFLOW',
    'queue',
    'concept-queue-edge',
    'queue-underflow',
    'خطأ في توقّع سلوك الطابور الفارغ (Underflow)',
    'Empty Queue Underflow Prediction Error',
    'محاولة dequeue() أو front() لطابور فارغ تطلق Queue Underflow (IndexError).',
    'Calling dequeue() or front() on an empty queue raises Queue Underflow.',
    'راجع درس الحالات الحدّية للطابور وتدرّب على حالات الفراغ.',
    'Review Queue Edge Cases and practice empty-queue edge questions.',
    'queue-trace',
    'underflow'
  ),
  entry(
    'PRAC_RAM_OFFSET_STRIDE',
    'stack',
    'memory-push',
    'memory-ram-offset',
    'خطأ في حساب عنوان الذاكرة (Base + i × Bytes)',
    'RAM Address Offset Calculation Error',
    'كل خانة تشغل stride بايت (4 أو 8)؛ العنوان هو Base + index × elemBytes بنظام Hex.',
    'Each slot occupies elemBytes (4 or 8); address is Base + index × elemBytes in hex.',
    'راجع درس push(x) في الذاكرة وتدرّب على حساب العناوين الست عشرية.',
    'Review push(x) in Memory and drill hex address offset math.',
    'memory-address',
    'ram-offset'
  ),
  entry(
    'PRAC_CIRCULAR_MODULO_WRAP',
    'queue',
    'queue-memory-circular',
    'memory-circular-wrap',
    'خطأ في حساب مؤشر الالتفاف الدائري (% capacity)',
    'Circular Buffer Wrap-Around Index Error',
    'استخدم (front + count) % capacity لمعرفة موضع الكتابة التالي في الطابور الدائري.',
    'Compute the next write slot as (front + count) % capacity.',
    'راجع درس الطابور الدائري وتدرّب على أمثلة الالتفاف.',
    'Review Circular Buffer & Modulo and drill wrap-around slots.',
    'memory-address',
    'circular-wrap'
  ),
  entry(
    'PRAC_DYNAMIC_RESIZE_COPIES',
    'stack',
    'memory-growth',
    'memory-resize',
    'خطأ في حساب عدد النسخ أو السعة عند التوسيع الديناميكي',
    'Dynamic Resize Copies / Capacity Error',
    'عند امتلاء السعة الحالية (cap)، تُضاعف إلى 2×cap وتُنسخ جميع العناصر السابقة (cap عنصر).',
    'When full at capacity cap, resize allocates 2×cap and copies all cap existing elements.',
    'راجع درس نمو الذاكرة وتدرّب على حسابات 2× Resize.',
    'Review Growing Memory and practice dynamic doubling calculations.',
    'memory-address',
    'resize'
  ),
  entry(
    'PRAC_LS_COMPARISON_COUNT',
    'linear-search',
    'ls-early-exit',
    'ls-early-exit',
    'خطأ في عدد مقارنات البحث الخطي',
    'Linear Search Comparison Count Error',
    'عدّ المقارنات يبدأ من الفهرس 0 ويتوقف عند أول تطابق (index + 1 مقارنة).',
    'Counting starts at index 0 and exits early on match (index + 1 comparisons).',
    'راجع درس التوقف المبكر وتدرّب على عدّ مقارنات الفحص التسلسلي.',
    'Review Early Exit and drill Linear Search comparison counts.',
    'linear-search-trace',
    'early-exit'
  ),
  entry(
    'PRAC_LS_NOT_FOUND',
    'linear-search',
    'ls-code-function',
    'ls-not-found',
    'خطأ في نتيجة البحث الخطي عند غياب الهدف (-1)',
    'Linear Search Not-Found Error',
    'عند غياب الهدف تُفحص جميع العناصر n وتُرجع الدالة -1.',
    'When absent, Linear Search inspects all n elements and returns -1.',
    'راجع دالة linear_search الكاملة وتدرّب على حالات غياب الهدف.',
    'Review linear_search and practice absent-target traces.',
    'linear-search-trace',
    'not-found'
  ),
  entry(
    'PRAC_BS_MID_CALC',
    'binary-search',
    'bs-pointers-window',
    'bs-mid-calc',
    'خطأ في حساب مؤشر المنتصف mid = ⌊(low + high) / 2⌋',
    'Binary Search Midpoint Calculation Error',
    'يُحسب المنتصف دائماً بالقسمة الصحيحة للأسفل: Math.floor((low + high) / 2).',
    'Always compute integer floor division: mid = Math.floor((low + high) / 2).',
    'راجع درس نافذة البحث (low, mid, high) وتدرّب على حساب mid.',
    'Review Search Window (low, mid, high) and practice midpoint math.',
    'binary-search-trace',
    'mid'
  ),
  entry(
    'PRAC_BS_HALVING_BOUND',
    'binary-search',
    'bs-halving-decision',
    'bs-halving-bounds',
    'خطأ في تحديث low أو high بعد مقارنة mid',
    'Binary Search Halving Bound Error',
    'إذا كان arr[mid] < target استبعد النصف الأيسر (low = mid + 1)؛ والعكس (high = mid - 1).',
    'If arr[mid] < target discard left (low = mid + 1); otherwise high = mid - 1.',
    'راجع درس قرار التنصيف وتدرّب على تقليص النافذة.',
    'Review Halving Decision and drill low/high pointer updates.',
    'binary-search-trace',
    'halving'
  ),
  entry(
    'PRAC_BS_NOT_FOUND_COLLAPSE',
    'binary-search',
    'bs-not-found',
    'bs-not-found',
    'خطأ في حالة عدم العثور (low > high) وعدد المقارنات',
    'Binary Search Not-Found Collapse Error',
    'يتوقف البحث الثنائي عندما تصبح low > high ويرجع -1 بعد مقارنة واحدة في كل تنصيف.',
    'Search stops when low > high and returns -1 after halving each step.',
    'راجع درس عدم العثور وتدرّب على انهيار نافذة البحث.',
    'Review Target Not Found (low > high) and practice collapse traces.',
    'binary-search-trace',
    'not-found'
  ),
  entry(
    'PRAC_COMPLEXITY_GROWTH',
    'algo-intro',
    'algo-big-o-curves',
    'complexity-growth',
    'خطأ في تقدير نمو التعقيد الزمني Big-O',
    'Big-O Growth Scaling Error',
    'في البحث الثنائي O(log n)، مضاعفة n تضيف مقارنة واحدة فقط؛ أما الخطي O(n) فيتضاعف.',
    'In O(log n) doubling n adds just +1 step; in O(n) work doubles.',
    'راجع درس منحنيات Big-O وتدرّب على مقارنة سرعات النمو.',
    'Review Big-O Growth Rates and practice scaling questions.',
    'complexity',
    'growth'
  ),
  entry(
    'PRAC_COMPLEXITY_CASES',
    'algo-intro',
    'algo-best-avg-worst',
    'complexity-cases',
    'خطأ في التمييز بين أفضل وأسوأ حالة زمنية',
    'Best vs Worst Case Analysis Error',
    'قارن عدد الخطوات عند وجود الهدف في أول فحص (أفضل حالة) مقابل آخر فحص أو غيابه (أسوأ حالة).',
    'Compare steps when target is checked first (best case) vs last or missing (worst case).',
    'راجع درس أفضل وأسوأ حالة وتدرّب على أمثلة جديدة.',
    'Review Best, Average & Worst Case and drill case comparisons.',
    'complexity',
    'cases'
  ),
];

export const MISCONCEPTION_REGISTRY = Object.freeze(
  Object.fromEntries(RAW_ENTRIES.map((item) => [item.code, Object.freeze(item)]))
);

export function getMisconception(code) {
  const key = String(code || '').trim().toUpperCase();
  return key ? MISCONCEPTION_REGISTRY[key] || null : null;
}

/**
 * Resolves a diagnostic code without ever fabricating a lesson destination.
 * Unknown codes return `mappingScope: 'unresolved'` and null destinations.
 */
export function resolveMisconception(code, fallbackMeta = {}) {
  const key = String(code || '').trim().toUpperCase();
  const known = getMisconception(key);
  if (known) return known;

  const fallbackTitle = fallbackMeta?.title || fallbackMeta?.titleAr || key || 'UNKNOWN';
  const fallbackDetail = fallbackMeta?.detail || fallbackMeta?.detailAr || '';

  return {
    code: key || 'UNKNOWN',
    trackId: null,
    subLessonId: null,
    mappingScope: 'unresolved',
    conceptKey: key ? `unresolved:${key.toLowerCase()}` : 'unresolved:unknown',
    titleAr: fallbackTitle,
    titleEn: fallbackTitle,
    detailAr:
      fallbackDetail ||
      'لم يتم ربط هذا الرمز بعد بدرس محدد داخل السجل المعرفي.',
    detailEn:
      fallbackDetail ||
      'This diagnostic code is not yet mapped to a specific lesson in the registry.',
    remediationAr: 'راجع آخر درس أو تجربة مرتبطة بهذا الخطأ.',
    remediationEn: 'Review the latest lesson or experiment related to this error.',
    practiceFamily: null,
    practiceFocus: null,
  };
}
