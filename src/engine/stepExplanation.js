import { formatPythonValue } from '../utils/formatters';

export function buildExplanation(event, hasExecuted, lang, componentType = 'stack') {
  const isAr = lang === 'ar';

  if (!event) {
    if (!hasExecuted) {
      return {
        title: isAr ? 'جاهز للتشغيل' : 'Ready to Execute',
        body: isAr
          ? 'اضغط "تشغيل" لتشاهد الحركة خطوة بخطوة.'
          : 'Click Run to trace execution step by step.',
        tone: 'info',
        mood: 'idle',
      };
    }
    if (componentType === 'linear-search') {
      return {
        title: isAr ? 'جاهز للبحث الخطي' : 'Ready for Linear Search',
        body: isAr
          ? 'اضغط "تشغيل" أو "التالي" لفحص العناصر بالتتابع خطوة بخطوة.'
          : 'Press Play or Next to scan elements sequentially step by step.',
        tone: 'info',
        mood: 'idle',
      };
    }
    if (componentType === 'binary-search') {
      return {
        title: isAr ? 'جاهز للبحث الثنائي' : 'Ready for Binary Search',
        body: isAr
          ? 'اضغط "تشغيل" أو "التالي" لمشاهدة تنصيف النطاق عند المنتصف mid.'
          : 'Press Play or Next to watch the search range halve around mid.',
        tone: 'info',
        mood: 'idle',
      };
    }
    if (componentType === 'queue') {
      return {
        title: isAr ? 'البداية: الطابور (Queue) جاهز' : 'Start: Queue Ready',
        body: isAr
          ? 'استخدم أزرار الإضافة والحذف أو شريط الخطوات لمتابعة قاعدة FIFO.'
          : 'Use Enqueue/Dequeue or the timeline controls to trace FIFO behavior.',
        tone: 'info',
        mood: 'idle',
      };
    }
    if (componentType === 'cpu') {
      return {
        title: isAr ? 'جاهز لجدولة المعالج (CPU)' : 'Ready for CPU Scheduling',
        body: isAr
          ? 'اضغط "تشغيل" أو "التالي" لمشاهدة توزيع الزمن على العمليات في مخطط Gantt.'
          : 'Press Play or Next to watch processes execute across the Gantt timeline.',
        tone: 'info',
        mood: 'idle',
      };
    }
    return {
      title: isAr ? 'البداية: المكدس جاهز' : 'Start: Stack Ready',
      body: isAr
        ? 'استخدم أزرار التحكم لتشاهد كل خطوة وتفهم ماذا تغيّر.'
        : 'Use the controls to step through each change.',
      tone: 'info',
      mood: 'idle',
    };
  }

  if (event.explanationAr || event.explanationEn) {
    return {
      title: isAr ? `الخطوة ${event.step}` : `Step ${event.step}`,
      body: isAr ? event.explanationAr : event.explanationEn,
      tone: event.op === 'not-found' ? 'warning' : 'info',
      mood: event.op === 'found' || event.op === 'sorted' ? 'verified' : 'idle',
    };
  }

  const stack = Array.isArray(event.stack)
    ? event.stack
    : Array.isArray(event.queue)
    ? event.queue
    : [];
  const stackStr = `[${stack.map(formatPythonValue).join(', ')}]`;
  const valStr = formatPythonValue(event.value);
  const resStr = formatPythonValue(event.result);

  const isQueueEvent =
    event.kind === 'queue' ||
    event.op === 'enqueue' ||
    event.op === 'dequeue' ||
    event.op === 'front';

  if (event.error) {
    const isOverflow = /overflow/i.test(String(event.error));
    const structAr = isQueueEvent ? 'الطابور (Queue)' : 'الـ Stack';
    const structEn = isQueueEvent ? 'Queue' : 'Stack';
    if (isOverflow) {
      return {
        title: isAr
          ? `خطأ: ${structEn} Overflow!`
          : `Fault: ${structEn} Overflow!`,
        body: isAr
          ? `حاولنا تنفيذ ${event.op}() رغم امتلاء ${structAr} بالكامل (بلغ السعة القصوى).`
          : `${event.op}() triggered ${structEn} Overflow because the fixed buffer is full.`,
        tone: 'error',
        mood: 'diagnose',
        stackStr,
        resultText: 'OverflowError',
      };
    }
    return {
      title: isAr
        ? `خطأ: ${event.op}() و${isQueueEvent ? 'الطابور' : 'الـ Stack'} فارغ!`
        : `Fault: ${event.op}() on empty ${structEn}`,
      body: isAr
        ? `حاولنا تنفيذ ${event.op}() بينما لا يوجد أي عنصر، وهذا يسبب ${structEn} Underflow. افحص is_empty() أولاً.`
        : `${event.op}() triggered ${structEn} Underflow; guard with is_empty() first.`,
      tone: 'error',
      mood: 'diagnose',
      stackStr,
      resultText: 'IndexError',
    };
  }

  switch (event.op) {
    case 'push':
      return {
        title: `push(${valStr})`,
        body: isAr
          ? `وضعنا ${valStr} فوق القمة (Top)، فأصبح عدد العناصر ${stack.length}.`
          : `Placed ${valStr} on Top; total items = ${stack.length}.`,
        tone: 'success',
        mood: 'verified',
        stackStr,
        resultText: 'None',
      };
    case 'enqueue':
      return {
        title: `enqueue(${valStr})`,
        body: isAr
          ? `أضفنا ${valStr} في نهاية الـ Queue (Rear)، فأصبح عدد العناصر ${stack.length}.`
          : `Added ${valStr} at Rear; total items = ${stack.length}.`,
        tone: 'success',
        mood: 'verified',
        stackStr,
        resultText: 'None',
      };
    case 'pop':
      return {
        title: `pop() ← ${resStr}`,
        body: isAr
          ? `أزلنا العنصر العلوي (${resStr}) وأرجعناه؛ بقي ${stack.length} عنصر.`
          : `Removed Top (${resStr}) and returned it; ${stack.length} left.`,
        tone: 'warning',
        mood: 'idle',
        stackStr,
        resultText: resStr,
      };
    case 'dequeue':
      return {
        title: `dequeue() ← ${resStr}`,
        body: isAr
          ? `خرج (${resStr}) من مقدمة الـ Queue (Front) لأنه أول من دخل.`
          : `Removed (${resStr}) from Front (FIFO).`,
        tone: 'warning',
        mood: 'idle',
        stackStr,
        resultText: resStr,
      };
    case 'peek':
    case 'front':
      return {
        title: `${event.op}() ← ${resStr}`,
        body: isAr
          ? `قرأنا (${resStr}) فقط لنعرف قيمتها دون حذفها.`
          : `Inspected (${resStr}) without removing it.`,
        tone: 'info',
        mood: 'idle',
        stackStr,
        resultText: resStr,
      };
    case 'is_empty':
      return {
        title: `is_empty() ← ${resStr}`,
        body: isAr
          ? `فحصنا هل ${isQueueEvent ? 'الـ Queue' : 'الـ Stack'} فارغ أم لا، فكانت النتيجة ${resStr}.`
          : `Checked if empty → ${resStr}.`,
        tone: 'info',
        mood: 'idle',
        stackStr,
        resultText: resStr,
      };
    default:
      return {
        title: `${event.op}`,
        body: `${event.op}`,
        tone: 'info',
        mood: 'idle',
        stackStr,
        resultText: resStr,
      };
  }
}
