/**
 * Grounded AI Guide Engine (Client-side Pedagogical Responder for Prototype)
 * Rules determine correctness; the guide only explains deterministic simulation states
 * and diagnosed mistake codes without leaking unattempted full solutions.
 */

export function generateGroundedAiReply({
  lessonId = 'stack',
  workspaceComponent = null,
  stage = 1,
  currentEvent = null,
  lastDiagnostics = [],
  question = '',
  lang = 'ar',
}) {
  const q = (question || '').toLowerCase().trim();
  const isAr = lang === 'ar';

  if (lastDiagnostics.length > 0 && (q.includes('خطأ') || q.includes('error') || q.includes('why') || q.includes('لماذا') || !q)) {
    const first = lastDiagnostics[0];
    return {
      sourceTag: isAr
        ? `مبني على رمز الخطأ: ${first.code}`
        : `Grounded in mistake code: ${first.code}`,
      text: isAr
        ? `رصد محرك القواعد الخطأ (${first.titleAr || first.title || first.code}): ${first.detailAr || first.detail || ''} جرّب تتبّع الخطوة الفاشلة في شريط الزمن لترى حالة البنية قبل هذا السطر مباشرة.`
        : `The rule engine classified (${first.code}): ${first.detailAr || first.detail || ''} Inspect the failing trace on the timeline to examine the exact snapshot before that line.`,
    };
  }

  // Handle Workspace-specific interactive questions
  if (workspaceComponent === 'queue' || q.includes('queue') || q.includes('طابور') || q.includes('enqueue') || q.includes('dequeue') || q.includes('fifo')) {
    const qPreview = Array.isArray(currentEvent?.queue) ? `[${currentEvent.queue.join(', ')}]` : null;
    if (currentEvent?.error) {
      return {
        sourceTag: isAr ? 'مساعد سيمو • Queue Underflow' : 'Simo Helper • Queue Underflow',
        text: isAr
          ? 'حاولت تنفيذ dequeue() أو front() على طابور (Queue) فارغ []. في FIFO يجب التأكد بـ is_empty() قبل السحب من الأمام (Front).'
          : 'You called dequeue() or front() on an empty Queue []. Always guard with is_empty() before removing from Front.',
      };
    }
    if (q.includes('front') || q.includes('dequeue') || q.includes('difference') || q.includes('فرق')) {
      return {
        sourceTag: isAr ? 'مقارنة Queue (FIFO)' : 'Queue (FIFO) Rule',
        text: isAr
          ? 'في الطابور (Queue): الإضافة بـ enqueue() تدخل دائماً من النهاية (Rear)، بينما الحذف بـ dequeue() يخرج من المقدمة (Front) — أي أول من يدخل أول من يخرج (FIFO). دالة front() تقرأ العنصر الأول فقط دون حذفه.'
          : 'In a Queue: enqueue() adds at Rear and dequeue() removes from Front (First-In, First-Out). front() reads the first item without removing it.',
      };
    }
    return {
      sourceTag: isAr ? 'مساعد سيمو • المساحة الحرة (Queue)' : 'Simo Helper • Free Space (Queue)',
      text: isAr
        ? `${qPreview ? `حالة الطابور الحالية هي ${qPreview}. ` : ''}العمليات الأساسية في Queue تعمل بتعقيد O(1): أضف عدة أرقام دفعة واحدة (مثل 10, 20, 30) ثم راقب خروج العنصر من Front عند dequeue(). (سيتم ربط نموذج الذكاء الاصطناعي الكامل لاحقاً للإجابة عن كل أسئلتك الحرة).`
        : `${qPreview ? `Current Queue state is ${qPreview}. ` : ''}Core Queue operations run in O(1): enqueue items (even comma-separated like 10, 20, 30) and watch Front elements leave via dequeue(). (Full live AI will connect here later.)`,
    };
  }

  if (workspaceComponent === 'cpu' || lessonId === 'cpu-scheduling' || q.includes('cpu') || q.includes('quantum') || q.includes('round robin') || q.includes('fcfs') || q.includes('جدولة')) {
    return {
      sourceTag: isAr ? 'مساعد سيمو • جدولة المعالج (OS)' : 'Simo Helper • CPU Scheduling',
      text: isAr
        ? 'في FCFS تحصل كل عملية على المعالج بالترتيب حتى تنهي Burst Time كاملاً. أما في Round Robin فتعمل كل عملية لمدة Time Quantum فقط، وإذا تبقى لها وقت تعود لنهاية Ready Queue. جرّب إضافة حتى 15 عملية وتغيير Quantum في المساحة الحرة لترى كيف يتغيّر الانتظار (Waiting Time)!'
        : 'In FCFS each process holds the CPU until completion. In Round Robin, each gets one Time Quantum slice before rotating back to the Ready Queue if remaining burst > 0. Try adding up to 15 processes and tuning Quantum to observe Waiting Time changes!',
    };
  }

  if (workspaceComponent === 'array' || lessonId === 'binary-search' || q.includes('binary') || q.includes('bubble') || q.includes('sort') || q.includes('بحث') || q.includes('ترتيب')) {
    return {
      sourceTag: isAr ? 'مساعد سيمو • المصفوفات والخوارزميات' : 'Simo Helper • Arrays & Algorithms',
      text: isAr
        ? 'في Binary Search (تعقيد O(log n)) نرتّب المصفوفة أولاً ثم نقارن arr[mid] بالهدف فنستبعد نصف العناصر في كل خطوة. أما في Bubble Sort (تعقيد O(n²)) فتتحرك القيم الكبيرة نحو النهاية عبر تبديل العناصر المتجاورة. يمكنك إدخال حتى 30 رقماً أو إبطاء السرعة إلى 0.25x.'
        : 'Binary Search (O(log n)) requires a sorted array and discards half the search space each step. Bubble Sort (O(n²)) bubbles larger elements right through adjacent swaps. You can test up to 30 numbers and slow down playback to 0.25x.',
    };
  }

  if (currentEvent && (currentEvent.kind === 'stack' || workspaceComponent === 'stack' || lessonId === 'stack')) {
    const stackPreview = Array.isArray(currentEvent.stack)
      ? `[${currentEvent.stack.join(', ')}]`
      : '[]';
    if (currentEvent.error) {
      return {
        sourceTag: isAr
          ? `حالة المحرك • الخطوة ${currentEvent.step}`
          : `Engine Snapshot • Step ${currentEvent.step}`,
        text: isAr
          ? `في الخطوة ${currentEvent.step} حاولت تنفيذ ${currentEvent.op}() بينما الـ Stack فارغ []. قاعدة LIFO تمنع الحذف أو القراءة عند الفراغ (Stack Underflow). افحص is_empty() أولاً!`
          : `At step ${currentEvent.step}, ${currentEvent.op}() ran on an empty stack []. Always check is_empty() before pop() or peek() to prevent Stack Underflow.`,
      };
    }

    if (currentEvent.op === 'push' || currentEvent.op === 'pop' || currentEvent.op === 'peek' || currentEvent.op === 'is_empty') {
      return {
        sourceTag: isAr
          ? `حالة المحرك • الخطوة ${currentEvent.step}`
          : `Engine Snapshot • Step ${currentEvent.step}`,
        text: isAr
          ? `في الخطوة ${currentEvent.step} نُفّذت ${currentEvent.op}(${currentEvent.value ?? ''})، وأصبح الـ Stack الآن ${stackPreview}. لاحظ أن أي حركة تدخل أو تخرج من القمة (Top) فقط دون لمس القاعدة.`
          : `At step ${currentEvent.step}, ${currentEvent.op}() executed and Stack is now ${stackPreview}. Notice elements only enter and exit from Top.`,
      };
    }
  }

  if (q.includes('pop') || q.includes('peek') || q.includes('فرق')) {
    return {
      sourceTag: isAr ? 'توضيح سيمو • Stack' : 'Simo Clarification • Stack',
      text: isAr
        ? 'الفرق الأساسي: دالة pop() تحذف عنصر القمة (Top) وتُخرجه من الـ Stack، بينما peek() تنظر إلى قيمة القمة فقط دون حذفها.'
        : 'pop() removes and returns the Top element, whereas peek() inspects Top without removing it.',
    };
  }

  if (q.includes('underflow')) {
    return {
      sourceTag: isAr ? 'حماية الأخطاء • Stack Underflow' : 'Safety Rule • Stack Underflow',
      text: isAr
        ? 'يحدث Stack Underflow عندما نطلب pop() أو peek() والـ Stack فارغ []. لتجنّبه نتحقق دائماً باستخدام is_empty() قبل القراءة أو الحذف.'
        : 'Stack Underflow happens when calling pop() or peek() on an empty stack []. Guard with is_empty() first.',
    };
  }

  if (stage === 4 || q.includes('bracket') || q.includes('قوس')) {
    return {
      sourceTag: isAr ? 'تلميح موجّه (دون كشف الحل)' : 'Guided Hint (No Spoiler)',
      text: isAr
        ? 'تذكّر ثلاث حالات لتوازن الأقواس: (1) قوس فتح يُضاف بـ push، (2) قوس إغلاق يحتاج فحص is_empty() قبل pop()، (3) عند انتهاء النص يجب أن يكون الـ Stack فارغاً تماماً.'
        : 'Track three invariants: (1) push opening brackets, (2) verify is_empty() is False before pop() on closing brackets, (3) return is_empty() at the end.',
    };
  }

  if (workspaceComponent) {
    return {
      sourceTag: isAr ? 'سيمو في المساحة الحرة (نسخة تجريبية)' : 'Simo Helper (Preview Hook)',
      text: isAr
        ? 'أنا هنا بجانبك في المساحة الحرة! يمكنك سؤالي عن الفرق بين العمليات، سبب Stack Underflow، أو كيفية مقارنة الخوارزميات هنا — وفي المرحلة القادمة سيتم ربط الذكاء الاصطناعي الكامل للإجابة عن أي سؤال مفتوح في علوم الحاسب.'
        : 'I am right here in Free Space! Ask me about operation differences, Underflow/Overflow, or how the algorithms behave — live full-AI chat will plug straight into this drawer later.',
    };
  }

  return {
    sourceTag: isAr ? 'موجّه بسياق الدرس الحالي' : 'Grounded in Active Lesson',
    text: isAr
      ? 'اسألني عن سبب أي خطوة في التنفيذ، أو عن الفرق بين pop() و peek()، أو لماذا فشل أحد اختبارات تحدي الأقواس.'
      : 'Ask me why a specific step happened, how pop() differs from peek(), or why a Balanced Brackets test case failed.',
  };
}
