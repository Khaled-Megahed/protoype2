/**
 * 15 Atomic One-Concept Stack Lessons
 * Internally organized as Concepts (01-06) -> Memory (07-11) -> Code (12-15).
 * `_stage` is strictly internal metadata and MUST NEVER be rendered to the user.
 *
 * All content is grounded in authoritative CS references compiled in
 * references/stack_academic_references.md:
 *   - Goodrich, Tamassia & Goldwasser, Data Structures and Algorithms in Python (Ch. 6.1)
 *   - Cormen, Leiserson, Rivest & Stein (CLRS), Introduction to Algorithms (Sec. 10.1)
 *   - Jay Wengrow, A Common-Sense Guide to Data Structures and Algorithms (Ch. 9)
 *   - Robert Sedgewick & Kevin Wayne, Algorithms, 4th Ed. (Sec. 1.3)
 *   - Pat Morin, Open Data Structures (Sec. 2.1)
 *   - Runestone Academy, Problem Solving with Algorithms & Data Structures using Python (Ch. 3)
 *   - CPython Objects/listobject.c (PyListObject growth strategy)
 */

export const STACK_CORE_API = [
  {
    op: 'push(x)',
    fnAr: 'إضافة العنصر x فوق القمة (Top)',
    fnEn: 'Insert element x strictly at the Top',
    retAr: 'لا شيء (None)',
    retEn: 'None',
    time: 'O(1)',
  },
  {
    op: 'pop()',
    fnAr: 'إزالة وإرجاع العنصر الموجود في القمة',
    fnEn: 'Remove and return the Top element',
    retAr: 'القيمة المُزالة',
    retEn: 'Removed element',
    time: 'O(1)',
  },
  {
    op: 'peek() / top()',
    fnAr: 'قراءة قيمة القمة فقط دون حذفها',
    fnEn: 'Read Top element without removing it',
    retAr: 'قيمة القمة',
    retEn: 'Top value',
    time: 'O(1)',
  },
  {
    op: 'is_empty()',
    fnAr: 'التحقق هل المكدس فارغ أم لا',
    fnEn: 'Check whether the Stack is empty',
    retAr: 'True / False',
    retEn: 'True / False',
    time: 'O(1)',
  },
  {
    op: 'size() / len()',
    fnAr: 'إرجاع عدد العناصر النشطة داخل المكدس',
    fnEn: 'Return number of active elements',
    retAr: 'عدد صحيح (Integer)',
    retEn: 'Integer',
    time: 'O(1)',
  },
];

export const MEMORY_COMPARISON_ROWS = [
  {
    criterionAr: 'زمن push (المتوسط / Amortized)',
    criterionEn: 'push Time (Average / Amortized)',
    fixed: 'O(1)',
    dynamic: 'O(1) Amortized',
    linked: 'O(1)',
  },
  {
    criterionAr: 'زمن push (أسوأ حالة Worst-Case)',
    criterionEn: 'push Time (Worst Case)',
    fixed: 'O(1)',
    dynamic: 'O(n) resize',
    linked: 'O(1)',
  },
  {
    criterionAr: 'زمن pop() و peek()',
    criterionEn: 'pop() & peek() Time',
    fixed: 'O(1)',
    dynamic: 'O(1)',
    linked: 'O(1)',
  },
  {
    criterionAr: 'تنظيم الذاكرة (RAM Layout)',
    criterionEn: 'Memory Layout',
    fixedAr: 'متجاورة (سريعة للـ Cache)',
    fixedEn: 'Contiguous (Cache-friendly)',
    dynamicAr: 'متجاورة (سريعة للـ Cache)',
    dynamicEn: 'Contiguous (Cache-friendly)',
    linkedAr: 'متفرقة في الـ Heap',
    linkedEn: 'Scattered in Heap',
  },
  {
    criterionAr: 'استهلاك الذاكرة الإضافي',
    criterionEn: 'Space Overhead',
    fixedAr: 'خانات فارغة محجوزة مسبقاً',
    fixedEn: 'Pre-allocated empty slots',
    dynamicAr: 'مساحة احتياطية بعد 2×',
    dynamicEn: 'Spare buffer after doubling',
    linkedAr: 'مؤشر next إضافي لكل عقدة',
    linkedEn: 'Extra next pointer per node',
  },
  {
    criterionAr: 'خطر الامتلاء الثابت (Fixed Overflow)',
    criterionEn: 'Fixed Overflow Risk',
    fixedAr: 'نعم (size == capacity)',
    fixedEn: 'Yes (at capacity)',
    dynamicAr: 'لا (يتوسّع تلقائياً)',
    dynamicEn: 'No (auto-resizes)',
    linkedAr: 'لا (محدود بذاكرة الجهاز)',
    linkedEn: 'No (system RAM bound)',
  },
];

export const STACK_MICRO_CHECKPOINTS = {
  1: {
    id: 'mc-1',
    questionAr:
      'توقّع النتيجة: إذا نفّذنا بالترتيب: push(5), push(9), pop(), push(2), peek(), push(7) — ما قيمة القمة Top وما قيمة size()؟',
    questionEn:
      'Predict the output: After push(5), push(9), pop(), push(2), peek(), push(7) — what are Top and size()?',
    options: [
      { id: 'a', ar: 'Top = 2 و size() = 4', en: 'Top = 2, size() = 4' },
      { id: 'b', ar: 'Top = 7 و size() = 3 (العناصر [5, 2, 7])', en: 'Top = 7, size() = 3 (items [5, 2, 7])' },
      { id: 'c', ar: 'Top = 9 و size() = 3', en: 'Top = 9, size() = 3' },
    ],
    correctId: 'b',
    explainAr:
      'صحيح! pop() أزالت 9 فبقي [5]، ثم push(2) → [5, 2]، ثم peek() قرأت 2 دون تغيير الحجم، وأخيراً push(7) → [5, 2, 7]. إذن Top = 7 و size() = 3.',
    explainEn:
      'Correct! pop() removed 9 leaving [5], push(2) gave [5, 2], peek() read 2 without changing size, and push(7) produced [5, 2, 7] (Top = 7, size() = 3).',
  },
  2: {
    id: 'mc-2',
    questionAr:
      'اكتشف الخطأ: إذا حاولت استدعاء pop() بينما المكدس فارغ تماماً (لا يوجد أي عنصر داخله)، ماذا يحدث؟',
    questionEn:
      'Spot the bug: What happens if you call pop() on a completely empty Stack?',
    options: [
      { id: 'a', ar: 'Stack Underflow — لا يوجد عنصر لحذفه', en: 'Stack Underflow — nothing exists to remove' },
      { id: 'b', ar: 'Stack Overflow — امتلاء الذاكرة', en: 'Stack Overflow — buffer is full' },
      { id: 'c', ar: 'يرجع العنصر الأول في المصفوفة تلقائياً', en: 'Automatically returns the first item' },
    ],
    correctId: 'a',
    explainAr:
      'ممتاز! محاولة إخراج عنصر من مكدس فارغ هي حالة Stack Underflow، لذلك نفحص is_empty() قبل pop().',
    explainEn:
      'Spot on! Removing from an empty stack triggers Stack Underflow, which is why we always guard with is_empty().',
  },
  3: {
    id: 'mc-3',
    questionAr:
      'قرار هندسي: لديك نظام لحظي (Real-Time) حساس للتأخير ولا يتحمل توقفاً مفاجئاً في عملية push واحدة؛ أيهما تختار؟',
    questionEn:
      'Engineering decision: A latency-sensitive real-time system cannot tolerate a sudden resize spike on a single push(); which do you pick?',
    options: [
      { id: 'a', ar: 'Dynamic Array لأن كل عملياته لا تنسخ الذاكرة أبداً', en: 'Dynamic Array (never copies memory)' },
      { id: 'b', ar: 'Linked List (أو Fixed Array بسعة محجوزة مسبقاً) لتجنب طفرة النسخ O(n)', en: 'Linked List (or pre-sized Fixed Array) to avoid O(n) resize spikes' },
      { id: 'c', ar: 'Dynamic Array مع التقليص الفوري عند 50%', en: 'Dynamic Array shrinking immediately at 50%' },
    ],
    correctId: 'b',
    explainAr:
      'قرار سليم! Dynamic Array يحقق O(1) بالمتوسط لكنه قد يسبّب طفرة O(n) لحظة النسخ؛ أما Linked List أو Fixed Array فيضمن O(1) في أسوأ حالة.',
    explainEn:
      'Right choice! Dynamic Arrays take O(n) during resize spikes; Linked List or pre-sized Fixed Array guarantees strict O(1) worst-case.',
  },
};

export const BRACKET_TRACE_PRESETS = [
  {
    id: 'valid',
    expr: '({[]})',
    labelAr: 'متوازن صحيح ({[]})',
    labelEn: 'Valid ({[]})',
    steps: [
      { ch: '-', actionAr: 'البداية: مكدس فارغ', actionEn: 'Start: empty stack', stack: [], status: 'neutral' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['('], status: 'push' },
      { ch: '{', actionAr: "push('{')", actionEn: "push('{')", stack: ['(', '{'], status: 'push' },
      { ch: '[', actionAr: "push('[')", actionEn: "push('[')", stack: ['(', '{', '['], status: 'push' },
      { ch: ']', actionAr: "pop() → طابَق '[' بنجاح", actionEn: "pop() matched '['", stack: ['(', '{'], status: 'pop' },
      { ch: '}', actionAr: "pop() → طابَق '{' بنجاح", actionEn: "pop() matched '{'", stack: ['('], status: 'pop' },
      { ch: ')', actionAr: "pop() → طابَق '(' والنهاية فارغة (Valid)", actionEn: "pop() matched '(' → Empty (Valid)", stack: [], status: 'valid' },
    ],
  },
  {
    id: 'mismatch',
    expr: '([)]',
    labelAr: 'خطأ تطابق ([)]',
    labelEn: 'Mismatch ([)]',
    steps: [
      { ch: '-', actionAr: 'البداية: مكدس فارغ', actionEn: 'Start: empty stack', stack: [], status: 'neutral' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['('], status: 'push' },
      { ch: '[', actionAr: "push('[')", actionEn: "push('[')", stack: ['(', '['], status: 'push' },
      { ch: ')', actionAr: "تضارب! القمة '[' لا تطابق ')'", actionEn: "Mismatch! Top '[' != ')'", stack: ['(', '['], status: 'error' },
    ],
  },
  {
    id: 'unclosed',
    expr: '((()',
    labelAr: 'ناقص إغلاق ((()',
    labelEn: 'Unclosed ((()',
    steps: [
      { ch: '-', actionAr: 'البداية: مكدس فارغ', actionEn: 'Start: empty stack', stack: [], status: 'neutral' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['('], status: 'push' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['(', '('], status: 'push' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['(', '(', '('], status: 'push' },
      { ch: ')', actionAr: "pop() → طابَق '(' ولكن انتهى النص والمكدس غير فارغ!", actionEn: "End of string with non-empty stack!", stack: ['(', '('], status: 'error' },
    ],
  },
  {
    id: 'underflow',
    expr: '())',
    labelAr: 'إغلاق زائد ())',
    labelEn: 'Underflow ())',
    steps: [
      { ch: '-', actionAr: 'البداية: مكدس فارغ', actionEn: 'Start: empty stack', stack: [], status: 'neutral' },
      { ch: '(', actionAr: "push('(')", actionEn: "push('(')", stack: ['('], status: 'push' },
      { ch: ')', actionAr: "pop() → طابَق '(' بنجاح", actionEn: "pop() matched '('", stack: [], status: 'pop' },
      { ch: ')', actionAr: "خطأ Underflow! لا يوجد قوس فتح مقابل ')'", actionEn: "Underflow! Empty stack on ')'", stack: [], status: 'error' },
    ],
  },
];

export const ROADMAP_TUTORIAL_STEPS = [
  {
    target: 'roadmap-active',
    mood: 'idle',
    titleAr: 'نقطة البداية!',
    titleEn: 'Start Here!',
    textAr: 'كل محطة تعلّمك فكرة واحدة فقط بهدوء. اضغط هنا لفتح درسك التالي!',
    textEn: 'Each station teaches just one clear idea. Click here to open your next lesson!',
  },
  {
    target: 'roadmap-progress',
    mood: 'predict',
    titleAr: 'تقدّمك ونقاطك',
    titleEn: 'Your Progress & XP',
    textAr: 'كل درس تجرّبه يرفع حلقة الإنجاز ونقاط الخبرة هنا تلقائياً.',
    textEn: 'Every lesson you try fills this progress ring and adds XP automatically.',
  },
  {
    target: 'simo-chat-fab',
    mood: 'thinking',
    titleAr: 'اسألني في أي لحظة',
    titleEn: 'Ask Me Anytime',
    textAr: 'اضغط على أيقونتي في الأسفل في أي لحظة لفتح المحادثة معي!',
    textEn: 'Click my icon at the bottom anytime to open our chat!',
  },
];

export const STACK_SUB_LESSONS = [
  // ---- Internal Organization: concepts (01..06) ----
  {
    id: 'what-is-stack',
    num: '01',
    _stage: 'concepts',
    iconKey: 'layers',
    titleAr: 'ما هو الـ Stack؟',
    titleEn: 'What is a Stack?',
    summaryAr: 'بنية بيانات مقيدة تسمح بالدخول والخروج من القمة Top فقط.',
    summaryEn: 'A constrained structure where elements enter and leave strictly at the Top.',
    explanationAr:
      'الـ Stack (المكدس) هو نوع بيانات مجرد (ADT) يخزّن العناصر فوق بعضها مثل كومة أطباق في المطبخ.\n• القاعدة الحديدية: لا يمكنك الوصول إلا إلى طرف واحد فقط يُسمى القمة (Top) — لا يمكنك سحب طبق من المنتصف أو القاع مباشرةً.\n• مثال: لو كانت الكومة [A, B, C] (حيث C في الأعلى)، فأنت مجبر على التعامل مع C أولاً قبل لمس B أو A.\n\nلماذا نقيّد أنفسنا عمداً؟ لأن هذا القيد يمنع أخطاء التعديل العشوائي في منتصف البيانات، ويضمن سلوكاً متوقعاً وبسيطاً يسهل تتبّعه واختباره!',
    explanationEn:
      'A Stack is an Abstract Data Type (ADT) that organizes items like a vertical pile of plates.\n• The strict rule: you can touch only one endpoint called the Top — never pull a plate straight out of the middle or bottom.\n• Example: if the stack holds [A, B, C] (with C on Top), you must handle C before ever reaching B or A.\n\nWhy accept this restriction? Because constrained access prevents accidental mid-array bugs and guarantees fast, predictable, easy-to-debug behavior!',
    keyPointAr: 'قاعدة ذهبية: لا وصول مباشر للمنتصف أو القاع — هذا القيد المقصود هو سر أمان المكدس وسرعته!',
    keyPointEn: 'Golden rule: Top-only access is a feature, not a flaw — it prevents mid-array bugs!',
    tryGoalAr: 'انقر على عنصر أسفل القمة لتلاحظ الحظر، ثم نفّذ push أو pop من القمة.',
    tryGoalEn: 'Click an item below the Top to see access blocked, then run push or pop at Top.',
    visualizerType: 'concept-intro',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'أهلاً! هذا هو الـ Stack',
        titleEn: 'Meet the Stack!',
        textAr: 'تخيّله ككومة أطباق: كل تعاملك يكون من الأعلى فقط (Top).',
        textEn: 'Think of a pile of plates: every interaction happens strictly at the Top.',
      },
      {
        target: 'stack-chamber',
        mood: 'predict',
        simoAction: { type: 'click_locked' },
        titleAr: 'القاع مقفل!',
        titleEn: 'Lower Items Are Locked',
        textAr: 'العناصر تحت القمة مقفلة! هذا التقييد يمنع الأخطاء العرضية.',
        textEn: 'Items below Top are locked — constrained access prevents mid-array bugs.',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'push', value: 'D' },
        titleAr: 'شاهدني أولاً',
        titleEn: 'Watch Me First',
        textAr: 'أضفتُ "D" عند القمة فقط! يمكنك أيضاً الضغط على «شاهد كيف تعمل» لعرض كامل.',
        textEn: 'I pushed "D" strictly at Top! You can also click Watch Demo for the full replay.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'انقر على عنصر مقفل أسفل القمة، ثم جرّب push أو pop من القمة!',
        textEn: 'Click a locked item below Top, then run push or pop at the Top!',
      },
    ],
  },
  {
    id: 'lifo-rule',
    num: '02',
    _stage: 'concepts',
    iconKey: 'repeat',
    titleAr: 'قاعدة LIFO',
    titleEn: 'The LIFO Principle',
    summaryAr: 'آخر عنصر يدخل المكدس هو أول عنصر يخرج منه.',
    summaryEn: 'Last-In, First-Out: the most recently added item is always removed first.',
    explanationAr:
      'يعمل الـ Stack بقانون LIFO اختصاراً لـ Last-In, First-Out (آخر من يدخل يخرج أولاً).\n• تتبّع المثال: ادفع A ثم B ثم C ← يصبح C في القمة. عند الإخراج يخرجون بالعكس تماماً: C ← B ← A!\n• تطبيقات حقيقية حولك:\n  - زر التراجع (Undo) في المحررات يعيدك لآخر خطوة فعلتها.\n  - زر الرجوع (Back) في المتصفح يعيدك لآخر صفحة زرتها.\n  - عكس السلاسل النصية (تتحوّل "ABC" إلى "CBA" بخروجها من المكدس!).\n\nانتبه: لو كان هدفك خدمة العناصر بترتيب وصولها العادل، فالمكدس ليس مناسباً — ستحتاج للطابور (Queue).',
    explanationEn:
      'A Stack strictly obeys LIFO (Last-In, First-Out): the newest arrival always leaves first.\n• Quick trace: push A, then B, then C -> C sits on Top. Pop them out and they reverse completely: C -> B -> A!\n• Real-world uses:\n  - Undo history (reverts your very last edit first).\n  - Browser Back button (returns to the most recent page).\n  - String reversal ("ABC" pushed then popped yields "CBA" automatically).\n\nPitfall: if you need fair arrival-order serving instead of reversal, do NOT use a Stack — use a Queue (FIFO)!',
    keyPointAr: 'ترتيب الدخول [A, B, C] يتحوّل دائماً إلى ترتيب خروج معكوس [C, B, A] — وهذا سر زر Undo وعكس النصوص!',
    keyPointEn: 'Entry order [A, B, C] always exits reversed as [C, B, A] — the power behind Undo and reversal!',
    tryGoalAr: 'أدخل عنصرين على الأقل ثم أخرجهما لتقارن ترتيب الدخول بترتيب الخروج.',
    tryGoalEn: 'Push at least 2 items and pop at least 2 items to compare In Order vs. Out Order.',
    visualizerType: 'concept-lifo',
    checkpointId: 1,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'قاعدة LIFO الذهبية',
        titleEn: 'The Golden LIFO Rule',
        textAr: 'آخر من يدخل يخرج أولاً (Last-In, First-Out) — تماماً مثل التراجع Undo!',
        textEn: 'Last-In, First-Out — the exact reason Undo always reverts your newest action.',
      },
      {
        target: 'lifo-orders',
        mood: 'predict',
        titleAr: 'راقب الانعكاس هنا',
        titleEn: 'Watch the Reversal',
        textAr: 'قارن ترتيب الدخول (In) بترتيب الخروج (Out): سيخرج دائماً بالعكس!',
        textEn: 'Compare In Order vs. Out Order — exit order is always the exact reverse!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'demo' },
        titleAr: 'شاهد A, B, C تنعكس',
        titleEn: 'Watch A, B, C Reverse',
        textAr: 'سأشغّل لك العرض الآن لتشاهد A ثم B ثم C تخرج C ثم B ثم A.',
        textEn: 'Watch me run the demo: A, B, C pop back out as C, B, A.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بنفسك!',
        titleEn: 'Try It Yourself!',
        textAr: 'ادفع عنصرين على الأقل ثم أخرجهما بـ pop() لتشاهد انعكاس الترتيب.',
        textEn: 'Push at least 2 items, then pop both to verify the reversal!',
      },
    ],
  },
  {
    id: 'concept-push',
    num: '03',
    _stage: 'concepts',
    iconKey: 'arrow-down',
    titleAr: 'عملية الإضافة push(x)',
    titleEn: 'The push(x) Operation',
    summaryAr: 'إضافة عنصر جديد فوق القمة دون تحريك العناصر السفلى.',
    summaryEn: 'Place a new item on top of the Stack without shifting lower items.',
    explanationAr:
      'تضع عملية push(x) العنصر الجديد x مباشرةً فوق القمة الحالية، فتصبح x هي Top الجديدة ويزداد size بمقدار +1.\n• مثال سريع: كان لدينا [10, 20] → نفّذنا push(30) → أصبح [10, 20, 30] و Top = 30.\n• لماذا تبقى سريعة حتى لو كبر المكدس جداً؟ لأن أياً من العناصر القديمة لا يتحرك ولا يُزاح! سواء كان في المكدس 5 عناصر أم 1,000,000 عنصر، تستغرق push(x) خطوة واحدة ثابتة O(1) فقط.\n\nانتبه: في المكدس محدود السعة، إذا كان ممتلئاً تماماً تفشل push(x) بخطأ Overflow.',
    explanationEn:
      'push(x) places the new item x directly above the current Top, updates Top to x, and increments size by +1.\n• Quick trace: [10, 20] -> push(30) -> [10, 20, 30] with Top = 30.\n• Why it stays lightning-fast at any scale: zero existing items move or shift! Whether the stack holds 5 items or 1,000,000 items, push(x) still performs one constant O(1) update.\n\nWatch out: on a fixed-capacity stack, pushing when full triggers Stack Overflow.',
    keyPointAr: 'سواء كان المكدس يحوي 5 عناصر أم 1,000,000 عنصر: push(x) خطوة واحدة ثابتة O(1) بلا أي إزاحة!',
    keyPointEn: 'Whether holding 5 items or 1,000,000: push(x) is strictly one O(1) step with zero shifting!',
    tryGoalAr: 'اضغط push مرتين على الأقل بقيم مختلفة وراقب تحديث القمة والعدد.',
    tryGoalEn: 'Run push at least 2 times with different values and watch Top and size update.',
    visualizerType: 'concept-push',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'كيف تعمل push(x)؟',
        titleEn: 'How push(x) Works',
        textAr: 'تضيف عنصراً جديداً فوق القمة فقط في خطوة واحدة ثابتة O(1).',
        textEn: 'Adds a new element directly above Top in one constant O(1) step.',
      },
      {
        target: 'stack-chamber',
        mood: 'predict',
        simoAction: { type: 'push', value: 40 },
        titleAr: 'القاع لا يتحرك!',
        titleEn: 'Nothing Below Shifts',
        textAr: 'دفعتُ 40 أمامك — لاحظ أن 10 بقي ثابتاً تماماً وفقط Top و size تحدّثا!',
        textEn: 'I just pushed 40 — notice 10 stayed completely still; only Top and size updated!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        titleAr: 'شاهد الإضافة المتتالية',
        titleEn: 'Watch Items Stack Up',
        textAr: 'اضغط «شاهد كيف تعمل» لترى 20 ثم 30 ثم 40 تصعد فوق القمة.',
        textEn: 'Click Watch Demo to watch 20, 30, and 40 land smoothly on Top.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك!',
        titleEn: 'Your Turn!',
        textAr: 'اضغط push مرتين على الأقل بقيم مختلفة وراقب تغيّر Top.',
        textEn: 'Run push at least 2 times and watch Top and size update!',
      },
    ],
  },
  {
    id: 'concept-pop',
    num: '04',
    _stage: 'concepts',
    iconKey: 'arrow-up',
    titleAr: 'عملية الحذف pop()',
    titleEn: 'The pop() Operation',
    summaryAr: 'إزالة العنصر العلوي وإرجاعه لينتقل المؤشر للعنصر تحته.',
    summaryEn: 'Remove and return the Top element, exposing the item underneath.',
    explanationAr:
      'تنفّذ عملية pop() مهمتين في خطوة واحدة متكاملة (Atomic): تُزيل العنصر الموجود في القمة (Top)، وتُعيد قيمته إليك لتستفيد منها، وينخفض size بمقدار 1.\n• مثال سريع: كان لدينا [10, 20, 40] → val = pop() → يرجع val = 40 ويصبح المكدس [10, 20] و Top = 20.\n\nخطأ شائع: استدعاء pop() فقط لمجرد قراءة القمة! إذا لم تخزّن القيمة المُعادة أو كنت تريد إبقاءها داخل المكدس، فقد ضيّعت العنصر إلى الأبد — استخدم peek() بدلاً منها.',
    explanationEn:
      'pop() performs two actions atomically: it removes the Top element from the stack AND returns its value to your program, decrementing size by 1.\n• Quick trace: [10, 20, 40] -> val = pop() -> returns 40 and leaves [10, 20] with Top = 20.\n\nCommon pitfall: calling pop() just to inspect Top or forgetting to store its return value discards that element permanently! Use peek() when you only want to look.',
    keyPointAr: 'pop() تحذف وتُرجع معاً — احفظ القيمة المُعادة إن كنت تحتاجها، ولا تستخدمها للمعاينة فقط!',
    keyPointEn: 'pop() removes AND returns atomically — capture the returned value or use peek() to just look!',
    tryGoalAr: 'اضغط pop() مرتين على الأقل وشاهد انتقال القيم المُعادة إلى السلة.',
    tryGoalEn: 'Call pop() at least 2 times and watch returned values collect in the tray.',
    visualizerType: 'concept-pop',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'كيف تعمل pop()؟',
        titleEn: 'How pop() Works',
        textAr: 'تُزيل العنصر العلوي وتُرجعه لك في نفس اللحظة!',
        textEn: 'Removes the Top item AND returns its value to you at the same time!',
      },
      {
        target: 'returned-tray',
        mood: 'predict',
        simoAction: { type: 'pop' },
        titleAr: 'سلة القيم المُعادة',
        titleEn: 'Returned Values Tray',
        textAr: 'نفّذتُ pop() الآن! انتقلت القيمة العلوية إلى هنا وأصبح العنصر تحته هو القمة الجديدة.',
        textEn: 'I ran pop() live! The Top item moved here while the item underneath became Top.',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        titleAr: 'شاهد عمليتي pop()',
        titleEn: 'Watch Two Pops',
        textAr: 'اضغط «شاهد كيف تعمل» لترى خروج 40 ثم 30 من القمة.',
        textEn: 'Click Watch Demo to watch 40 and then 30 leave the Top.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب pop() بنفسك',
        titleEn: 'Try pop() Yourself',
        textAr: 'اضغط pop() مرتين على الأقل وتابع تقلّص size.',
        textEn: 'Click pop() at least 2 times and watch size decrease.',
      },
    ],
  },
  {
    id: 'concept-peek-isempty',
    num: '05',
    _stage: 'concepts',
    iconKey: 'eye',
    titleAr: 'القراءة الآمنة peek() و is_empty()',
    titleEn: 'peek() & is_empty()',
    summaryAr: 'اطّلع على القمة أو افحص الفراغ دون حذف أي عنصر.',
    summaryEn: 'Inspect the Top value or check emptiness without modifying the Stack.',
    explanationAr:
      'متى تكون peek() أفضل من pop()؟ كلما احتجت أن تفحص القمة قبل اتخاذ قرار!\n• مثال عملي: عند تحويل التعبيرات الحسابية أو مقارنة أولوية المشغّلات (+ مقابل *)، تقرأ peek() أولاً لتسأل: «هل أولوية ما في القمة أعلى؟» — فإن لم تكن أعلى، تتركه مكانه ولا تحذفه.\n• أما is_empty(): فهي حارس الأمان الإلزامي الذي يرجع True عند الفراغ — تفحصها قبل أي pop() أو peek() لتفادي انهيار البرنامج.\n\nالفرق الحاسم: peek() تُبقي size ثابتاً، بينما pop() تُنقصه بمقدار 1.',
    explanationEn:
      'When does peek() beat pop()? Anytime you need to decide before mutating!\n• Real example: when parsing arithmetic expressions and comparing operator precedence (+ vs *), peek() inspects the Top operator first — if it should stay, nothing gets removed.\n• Pair it with is_empty(): your mandatory safety guard returning True when empty, preventing crashes on pop() or peek().\n\nKey contrast: peek() keeps size unchanged; pop() shrinks size by 1.',
    keyPointAr: 'استخدم peek() عندما تريد «الاطلاع قبل القرار» — وافحص is_empty() قبل كل peek() أو pop()!',
    keyPointEn: 'Use peek() to inspect before deciding — always guard with is_empty() first!',
    tryGoalAr: 'استخدم peek() مرة ثم is_empty() أو pop() وقارن أثر كل منهما على الحجم.',
    tryGoalEn: 'Try peek() once, then is_empty() or pop(), and compare their effect on size.',
    visualizerType: 'concept-peek',
    showApiTable: true,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'نظرة دون حذف!',
        titleEn: 'Look Without Removing',
        textAr: 'peek() تقرأ القمة فقط دون حذفها، و is_empty() تفحص إن كان المكدس فارغاً.',
        textEn: 'peek() inspects Top without removing; is_empty() safely checks for empty.',
      },
      {
        target: 'peek-metrics',
        mood: 'predict',
        simoAction: { type: 'peek' },
        titleAr: 'راقب size هنا',
        titleEn: 'Watch size Here',
        textAr: 'نفّذتُ peek() أمامك: بقي size ثابتاً تماماً دون حذف أي عنصر!',
        textEn: 'I just ran peek() — size stayed locked with zero removal!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'is_empty' },
        titleAr: 'فحص is_empty()',
        titleEn: 'Safe is_empty() Check',
        textAr: 'والآن فحصتُ is_empty(): ترجع False لأن المكدس لا يزال يحتوي عناصر.',
        textEn: 'And I checked is_empty(): it returns False while items remain.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'جرّب peek() مرة ثم is_empty() أو pop() وشاهد النتيجة بنفسك.',
        textEn: 'Click peek() once, then is_empty() or pop() to compare!',
      },
    ],
  },
  {
    id: 'concept-edge-cases',
    num: '06',
    _stage: 'concepts',
    iconKey: 'shield-alert',
    titleAr: 'حالتا Underflow و Overflow',
    titleEn: 'Underflow & Overflow',
    summaryAr: 'الخطآن الحدوديان عند محاولة الحذف من فارغ أو الإضافة لممتلئ.',
    summaryEn: 'The two boundary errors: popping empty and pushing full.',
    explanationAr:
      'كل مكدس محدود السعة يحمل حدّين حرجَين يجب حراستهما دائماً:\n• Stack Overflow (تجاوز السعة): يحدث عند استدعاء push() على مكدس ممتلئ (size == capacity) — مثل مخزن مؤقت (Bounded Buffer) امتلأ بالكامل، أو دالة عودية (Recursion) لا نهائية تملأ Call Stack!\n• Stack Underflow (سحب من فراغ): يحدث عند استدعاء pop() أو peek() على مكدس فارغ (size == 0) — مثل فحص التعبير "())" حيث يصل القوس الثاني ")" ولا يجد أي قوس فتح ليقابله.\n\nقاعدة الأمان: افحص السعة قبل push() وافحص is_empty() قبل pop() دائماً.',
    explanationEn:
      'Every bounded Stack has two critical boundary faults to guard explicitly:\n• Stack Overflow: pushing onto a full stack (size == capacity) — seen in fixed buffers OR runaway infinite recursion exhausting the Call Stack!\n• Stack Underflow: calling pop() or peek() when empty (size == 0) — e.g. scanning "())", where the second ")" arrives with zero matching openers left.\n\nSafety rule: guard capacity before push(), and guard is_empty() before pop() / peek().',
    keyPointAr: 'ممتلئ + push() = Overflow (أو recursion لا نهائي)  |  فارغ + pop() = Underflow (مثل قوس زائد "())").',
    keyPointEn: 'Full + push() = Overflow (e.g. infinite recursion) | Empty + pop() = Underflow (e.g. extra ")" in "())").',
    tryGoalAr: 'جرّب إحداث كلٍّ من Stack Overflow و Stack Underflow بنفسك لإكمال التحدي.',
    tryGoalEn: 'Trigger both Stack Overflow and Stack Underflow yourself to complete the check.',
    visualizerType: 'concept-edge',
    checkpointId: 2,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'diagnose',
        titleAr: 'الخطآن الحدوديان!',
        titleEn: 'Two Boundary Errors',
        textAr: 'ممتلئ + push = Stack Overflow | فارغ + pop = Stack Underflow.',
        textEn: 'Full + push = Stack Overflow | Empty + pop = Stack Underflow.',
      },
      {
        target: 'edge-checklist',
        mood: 'predict',
        titleAr: 'مهمتك المزدوجة',
        titleEn: 'Your 2-Error Checklist',
        textAr: 'حاول أن تحوّل كلتا الدائرتين هنا إلى ✓ بإحداث الخطأين بنفسك!',
        textEn: 'Light up both badges here by triggering both boundary errors yourself!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'demo' },
        titleAr: 'شاهد الخطأين أولاً',
        titleEn: 'Watch Both Trigger',
        textAr: 'أشغّل لك العرض الآن لترى Overflow و Underflow بأمان.',
        textEn: 'Running the demo live so you can see Overflow and Underflow safely.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'افعلها بنفسك!',
        titleEn: 'Trigger Both!',
        textAr: 'امْلأ المكدس ثم اضغط push لـ Overflow، وبعدها فرّغه واضغط pop لـ Underflow!',
        textEn: 'Fill then push for Overflow, then empty and pop for Underflow!',
      },
    ],
  },

  // ---- Internal Organization: memory (07..11) ----
  {
    id: 'memory-layout',
    num: '07',
    _stage: 'memory',
    iconKey: 'database',
    titleAr: 'الـ Stack داخل الذاكرة (RAM)',
    titleEn: 'The Stack in Memory (RAM)',
    summaryAr: 'كيف تُحجز خلايا متجاورة بعناوين ثابتة ومؤشر top يبدأ من -1.',
    summaryEn: 'Contiguous memory slots with fixed byte offsets and a top index starting at -1.',
    explanationAr:
      'عند تمثيل الـ Stack بمصفوفة داخل RAM، تُحجز له خانات متجاورة تبدأ من Base Address مثل 0x1000، وكل عدد صحيح (4 بايت) يقفز بمقدار 4:\n  [0] → 0x1000  |  [1] → 0x1004  |  [2] → 0x1008\nوللوصول لأي خانة مباشرةً يستخدم المعالج: Address = Base + (index × 4).\n\nلماذا يبدأ المؤشر top بالقيمة -1 وليس 0 عند الفراغ؟\nلأن الفهرس 0 هو أول خانة صالحة تحتوي عنصراً فعلاً! لو بدأنا بـ top = 0 لاختلط الأمر بين «مكدس فارغ» و«مكدس فيه عنصر واحد عند [0]». مع top = -1، أول push ترفعه إلى -1 + 1 = 0 فتكتب بأمان في أول خانة!',
    explanationEn:
      'An array-backed Stack reserves contiguous RAM slots starting at a Base Address (like 0x1000), stepping by 4 bytes per integer:\n  [0] -> 0x1000  |  [1] -> 0x1004  |  [2] -> 0x1008\nThe CPU locates any slot immediately via Address = Base + (index × 4).\n\nWhy does top start at -1 instead of 0 when empty?\nBecause index [0] is already a valid data slot! If empty used 0, you could not distinguish empty from having 1 element at [0]. Starting at top = -1 means the very first push steps cleanly from -1 -> 0!',
    keyPointAr: 'top = -1 تعني «لا توجد أي خانة مشغولة بعد» — وأول push ترفعه من -1 إلى [0] مباشرةً!',
    keyPointEn: 'top = -1 distinguishes empty from 1 item at [0] — the first push moves -1 -> 0!',
    tryGoalAr: 'انقر على خليتين مختلفتين في الـ RAM (أو غيّر عنوان البداية Base) لترى حساب العنوان.',
    tryGoalEn: 'Click 2 different RAM cells (or switch Base Address) to inspect live address offsets.',
    visualizerType: 'memory-layout',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'الآن داخل الذاكرة RAM!',
        titleEn: 'Welcome Inside RAM!',
        textAr: 'تُحجز خانات متجاورة بعناوين ثابتة، ويبدأ المؤشر top = -1 عند الفراغ.',
        textEn: 'Contiguous memory slots hold your stack, with top = -1 when empty.',
      },
      {
        target: 'ram-strip',
        mood: 'predict',
        titleAr: 'كل خلية = 4 بايت',
        titleEn: '4-Byte Adjacent Cells',
        textAr: 'لاحظ القفزة الثابتة: 0x1000 ثم 0x1004 ثم 0x1008!',
        textEn: 'Notice the constant stride: 0x1000, 0x1004, 0x1008, ...',
      },
      {
        target: 'formula-box',
        mood: 'thinking',
        simoAction: { type: 'select_index', value: 2 },
        titleAr: 'سر السرعة O(1)',
        titleEn: 'The O(1) Formula',
        textAr: 'حدّدتُ الخانة [2] مباشرة! المعالج يحسب Address = Base + (2 × 4) فوراً دون حلقة.',
        textEn: 'I selected slot [2] directly — the CPU computes Address = Base + (2 × 4) in constant cycles!',
      },
      {
        target: 'ram-strip',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'استكشف الخلايا!',
        titleEn: 'Explore the Cells!',
        textAr: 'انقر على خليتين مختلفتين (أو بدّل عنوان Base) لترى العنوان يتغيّر.',
        textEn: 'Click 2 different RAM cells (or switch Base Address) to test the formula!',
      },
    ],
  },
  {
    id: 'memory-push',
    num: '08',
    _stage: 'memory',
    iconKey: 'hard-drive-download',
    titleAr: 'push(x) داخل الذاكرة',
    titleEn: 'push(x) in Memory',
    summaryAr: 'خطوتان بالترتيب: رفع top أولاً ثم الكتابة عند Base + top × 4.',
    summaryEn: 'Two strict hardware steps: increment top first, then write at Base + top × 4.',
    explanationAr:
      'في الذاكرة الفيزيائية تنفّذ push(x) خطوتين بالترتيب الصارم:\n1) رفع المؤشر أولاً: top = top + 1\n2) الكتابة عند العنوان الجديد: RAM[Base + (top × 4)] = x\n\nماذا ينكسر لو عكست الترتيب (كتبت قبل رفع top)؟\n• عند مكدس فارغ (top = -1): ستكتب خارج المصفوفة في العنوان Base - 4 (تلف ذاكرة عشوائي!).\n• عند مكدس غير فارغ (top = 1): ستكتب فوق العنصر الموجود في [1] وتمحوه بدلاً من وضعه في [2]!\n\nلو وصل top إلى capacity - 1 تتوقف العملية بخطأ Overflow قبل أي كتابة.',
    explanationEn:
      'Physical RAM executes push(x) in two strict steps:\n1) Increment first: top = top + 1\n2) Write second: RAM[Base + (top × 4)] = x\n\nWhat breaks if you accidentally write BEFORE incrementing top?\n• On an empty stack (top = -1): you write out of bounds at Base - 4 (memory corruption!).\n• On a non-empty stack (top = 1): you overwrite the existing Top item at [1] instead of adding at [2]!\n\nAnd if top == capacity - 1, Overflow blocks the write before step 1.',
    keyPointAr: 'الكتابة قبل رفع top كارثة: تمسح القمة الحالية أو تكتب في Base - 4 خارج المصفوفة!',
    keyPointEn: 'Writing before top += 1 corrupts Base - 4 when empty or overwrites the current Top!',
    tryGoalAr: 'نفّذ push مرتين في الذاكرة لتتابع انتقال top والكتابة في العنوان الجديد.',
    tryGoalEn: 'Run push at least 2 times to watch top increment and write into the new RAM slot.',
    visualizerType: 'memory-push',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'push(x) داخل الرام',
        titleEn: 'push(x) in Physical RAM',
        textAr: 'تحدث دائماً على مرحلتين بالترتيب الصارم.',
        textEn: 'Always executes in two strict hardware phases.',
      },
      {
        target: 'hw-micro-ops',
        mood: 'predict',
        simoAction: { type: 'push', value: 50 },
        titleAr: 'خطوتان بالترتيب',
        titleEn: 'Strict 2-Step Sequence',
        textAr: 'دفعتُ 50 الآن: أولاً تحرّك top بـ +1، ثم كُتبت القيمة عند Base + top × 4!',
        textEn: 'I pushed 50 live: first top incremented +1, then 50 wrote at Base + top × 4!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        titleAr: 'شاهد المرحلتين تضيئان',
        titleEn: 'Watch Both Phases Glow',
        textAr: 'اضغط «شاهد كيف تعمل» لترى إضاءة كل مرحلة ثم Overflow.',
        textEn: 'Click Watch Demo to watch both phases light up through Overflow.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'ادفع قيمتين بنفسك',
        titleEn: 'Push Two Values!',
        textAr: 'نفّذ push مرتين هنا وتابع تحديث العنوان الفيزيائي.',
        textEn: 'Run push twice here and watch the physical RAM address update!',
      },
    ],
  },
  {
    id: 'memory-pop',
    num: '09',
    _stage: 'memory',
    iconKey: 'eraser',
    titleAr: 'pop() والحذف الكسول في الذاكرة',
    titleEn: 'pop() in Memory (Lazy Deletion)',
    summaryAr: 'إنزال top يترك القيمة القديمة عالقة في RAM ما لم نمسح مرجعها.',
    summaryEn: 'Decrementing top leaves stale bytes in RAM until overwritten or nulled (no loitering).',
    explanationAr:
      'المفاجأة عند فحص RAM: عملية pop() لا تمسح البايتات القديمة فعلياً! بل تقرأ القيمة ثم تُنزل المؤشر top بمقدار 1 فقط (Lazy Deletion)، فتبقى القيمة القديمة كشبح (LAZY) حتى تُكتب فوقها قيمة جديدة.\n\nلماذا يشكل هذا خطراً حقيقياً (Object Loitering)؟\nتخيّل أنك دفعت صورة بحجم 50MB إلى المكدس ثم عملت لها pop()! رغم أن البرنامج يعتبرها محذوفة، يظل المرجع داخل المصفوفة يمنع جامع القمامة (Garbage Collector) من تحرير تلك الـ 50MB — فتتسرب ذاكرة جهازك دون سبب!\nالحل الاحترافي في Python و Java: وضع الخانة المُزالة إلى None / null فوراً.',
    explanationEn:
      'Inside physical RAM, pop() does NOT actually erase old bytes — it reads the value and simply decrements top by 1 (Lazy Deletion), leaving stale data lingering above top until overwritten.\n\nWhy this leaks real memory (Object Loitering):\nImagine pushing a 50MB image object onto a Stack and then calling pop(). Logically it is gone, yet the hidden array slot still holds a reference to that 50MB image — preventing the Garbage Collector from freeing it!\nThe clean fix in Python/Java: explicitly set the vacated slot to None / null.',
    keyPointAr: 'بدون None / null قد تحتجز خانة LAZY واحدة صورة 50MB في الذاكرة وتمنع جامع القمامة من تحريرها!',
    keyPointEn: 'Without clearing to None, a stale LAZY slot can pin a 50MB object in RAM forever!',
    tryGoalAr: 'نفّذ pop() لتظهر خانة LAZY، ثم امسحها بـ Clear Loitering أو اكتب فوقها بـ push.',
    tryGoalEn: 'Pop to create a LAZY ghost slot, then either Clear Loitering or overwrite it with push.',
    visualizerType: 'memory-pop',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'مفاجأة pop() في RAM!',
        titleEn: 'The pop() Surprise!',
        textAr: 'المصفوفة لا تمسح القيمة القديمة فعلياً — بل تُنزل top فقط (Lazy Deletion)!',
        textEn: 'pop() only decrements top — old bytes linger in RAM until cleared!',
      },
      {
        target: 'ram-strip',
        mood: 'diagnose',
        simoAction: { type: 'pop' },
        titleAr: 'خطر Loitering',
        titleEn: 'Beware Loitering',
        textAr: 'نفّذتُ pop() الآن! لاحظ كيف بقيت القيمة القديمة كشبح LAZY فوق المؤشر top.',
        textEn: 'I ran pop() live! Notice the stale LAZY value lingering above top.',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'clear_loitering' },
        titleAr: 'تنظيف الذاكرة',
        titleEn: 'Clearing Stale Slots',
        textAr: 'والآن مسحتُ الخانة فوق top إلى None لمنع Loitering وتحرير الذاكرة!',
        textEn: 'Now I cleared the slot above top to None so Garbage Collection can reclaim it!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّبها بنفسك!',
        titleEn: 'Try It Yourself!',
        textAr: 'اضغط pop() ليظهر الشبح LAZY، ثم Clear Loitering أو اكتب فوقه بـ push.',
        textEn: 'Pop to reveal a LAZY ghost, then Clear Loitering or overwrite with push!',
      },
    ],
  },
  {
    id: 'memory-peek',
    num: '10',
    _stage: 'memory',
    iconKey: 'activity',
    titleAr: 'peek() و is_empty() في الذاكرة',
    titleEn: 'peek() & is_empty() in Memory',
    summaryAr: 'صفر كتابة في RAM: قراءة عنوان القمة أو فحص top == -1 فقط.',
    summaryEn: 'Zero RAM writes: read Base + top × 4 or check top == -1 directly.',
    explanationAr:
      'على مستوى العتاد، هناك فرق جوهري بين عمليات «القراءة فقط» وعمليات «التعديل»:\n• peek(): تقرأ خلية الذاكرة عند Base + (top × 4) فقط → Reads +1 و Writes = 0، ويبقى top ثابتاً.\n• is_empty(): أسرع حتى من peek()! فهي تقارن قيمة المسجّل top == -1 مباشرةً في المعالج دون لمس أي خلية من خلايا البيانات في RAM!\n• pop(): تقرأ القيمة وتغيّر top (ويمسح المرجع عند التنظيف) → ترتفع القراءات والكتابات معاً.\n\nلماذا يهمك ذلك؟ لأن العمليات التي تكتب صفراً في الذاكرة آمنة تماماً ولا تسبّب أي آثار جانبية.',
    explanationEn:
      'Hardware counters expose a sharp divide between inspection and mutation:\n• peek(): reads RAM[Base + (top × 4)] only -> Reads +1, Writes = 0, and top stays locked.\n• is_empty(): even cheaper — it compares the register top == -1 inside the CPU without touching any data slot in RAM!\n• pop(): reads the item AND mutates top (plus slot cleanup) -> both Reads and Writes tick up.\n\nWhy it matters: read-only operations are side-effect free and safe to call repeatedly.',
    keyPointAr: 'peek() = Reads +1 / Writes 0  |  is_empty() = مقارنة مسجّل top == -1 فقط بلا لمس بيانات RAM!',
    keyPointEn: 'peek() = Reads +1 / Writes 0 | is_empty() = register-only check (top == -1)!',
    tryGoalAr: 'اضغط peek() أو is_empty() ثم اضغط pop() وقارن عدّاد القراءة مقابل الكتابة.',
    tryGoalEn: 'Click peek() or is_empty(), then pop(), and compare RAM Reads vs. RAM Writes.',
    visualizerType: 'memory-peek',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'صفر كتابة في RAM!',
        titleEn: 'Zero RAM Writes!',
        textAr: 'دالتا peek() و is_empty() تقرآن فقط دون تعديل أي بايت في الذاكرة.',
        textEn: 'peek() and is_empty() are pure reads — they never mutate memory.',
      },
      {
        target: 'ram-counters',
        mood: 'predict',
        simoAction: { type: 'peek' },
        titleAr: 'راقب العدّادين هنا',
        titleEn: 'Watch Both Counters',
        textAr: 'نفّذتُ peek() الآن: زاد Reads بمقدار +1 وبقي Writes صفراً!',
        textEn: 'I ran peek() live: Reads ticked +1 while Writes stayed 0!',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'pop' },
        titleAr: 'الآن قارن مع pop()',
        titleEn: 'Now Compare With pop()',
        textAr: 'ونفّذتُ pop() الآن: زاد Reads و Writes معاً لأن المؤشر top تغيّر!',
        textEn: 'And I ran pop() live: both Reads and Writes incremented because top moved!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'اختبر العدّادين',
        titleEn: 'Test the Counters!',
        textAr: 'اضغط peek() أو is_empty() ثم pop() وقارن النتيجة!',
        textEn: 'Click peek() or is_empty(), then pop(), and compare Reads vs. Writes!',
      },
    ],
  },
  {
    id: 'memory-growth',
    num: '11',
    _stage: 'memory',
    iconKey: 'cpu',
    titleAr: 'توسيع الذاكرة: Array مقابل Linked List',
    titleEn: 'Growing Memory: Array vs. Linked List',
    summaryAr: 'مضاعفة 2× وتقليص 25% في المصفوفة مقابل عقد متفرقة في Heap.',
    summaryEn: '2× doubling & 25% anti-thrashing shrink vs. scattered Heap nodes with strict O(1).',
    explanationAr:
      'عندما نريد مكدساً غير محدود السعة، أمامنا استراتيجيتان:\n1) Dynamic Array (مضاعفة 2×): تحجز كتلة متجاورة سريعة للـ Cache. عند الامتلاء تنسخ العناصر لكتلة 2× (طفرة O(n) واحدة تمنحك O(1) بالمتوسط!).\n• لماذا نقلّص المصفوفة عند 25% وليس 50%؟ (منع الاهتزاز / Anti-Thrashing):\n  تخيّل مصفوفة سعتها cap = 8 وبها 4 عناصر (50%). لو قلّصت عند 50% لَنزلت إلى cap = 4 فوراً، ثم push واحدة تُجبرك على مضاعفتها إلى 8 مجدداً، ثم pop تقصّها إلى 4… وهكذا دوامة نسخ O(n) في كل خطوة! أما الانتظار حتى 25% (size = 2) فيمنع هذه الدوامة تماماً.\n  (ملاحظة عملية: قوائم Python الحقيقية تنمو بنسبة لطيفة ~1.125× لتوازن بين الذاكرة والنسخ.)\n2) Linked List: عقد متفرقة في Heap مع مؤشر next* — زمن O(1) مضمون في أسوأ حالة بلا أي نسخ!',
    explanationEn:
      'Unbounded Stacks pick between two RAM growth strategies:\n1) Dynamic Array (2× Doubling): contiguous cache-friendly memory. When full, it copies into a 2× block (an occasional O(n) spike averaging to O(1) amortized).\n• Why shrink at 25% full instead of 50%? (Anti-Thrashing):\n  Take cap = 8 with 4 items (50%). If you halved at 50%, cap drops to 4 — the very next push() forces doubling back to 8, the next pop() shrinks back to 4… repeating O(n) copies on EVERY call! Waiting until 25% full (size = 2) breaks that loop completely.\n  (In practice, Python lists grow gently by ~1.125× to balance RAM and copying.)\n2) Linked List: scattered Heap nodes with next* pointers — strict worst-case O(1) with zero resize spikes!',
    keyPointAr: 'مثال منع الاهتزاز: عند cap = 8، نُقلّص عند size = 2 (25%) وليس size = 4 (50%) لمنع دوامة نسخ O(n)!',
    keyPointEn: 'Anti-thrashing: at cap = 8, shrink at size = 2 (25%) — NOT size = 4 (50%) — to avoid resize loops!',
    tryGoalAr: 'جرّب النموذجين (Dynamic Array ثم Linked List) لتشاهد فرق النسخ وتوزيع العناوين.',
    tryGoalEn: 'Test both Dynamic Array and Linked List modes to compare copies and addresses.',
    visualizerType: 'memory-growth',
    showComparisonTable: true,
    checkpointId: 3,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'كيف ينمو المكدس بلا حد؟',
        titleEn: 'Unbounded Stack Growth',
        textAr: 'لدينا استراتيجيتان شهيرتان في RAM: المصفوفة الديناميكية أو القائمة المترابطة.',
        textEn: 'Two classic RAM layouts: Dynamic Array (2×) vs. Linked List (Heap).',
      },
      {
        target: 'ram-strip',
        mood: 'predict',
        simoAction: { type: 'demo' },
        titleAr: 'متجاورة أم متفرقة؟',
        titleEn: 'Contiguous vs. Scattered',
        textAr: 'أشغّل لك العرض الآن لترى مضاعفة المصفوفة وتكلفة النسخ مباشرة!',
        textEn: 'Watch the live demo showing array doubling and copy costs!',
      },
      {
        target: 'impl-switch',
        mood: 'thinking',
        simoAction: { type: 'switch_impl', value: 'linked' },
        titleAr: 'بدّل بين النموذجين',
        titleEn: 'Switch Memory Models',
        textAr: 'بدّلتُ إلى Linked List الآن لتشاهد عقداً متفرقة في Heap بلا أي نسخ!',
        textEn: 'I switched to Linked List so you can see scattered Heap nodes with zero copies!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب النموذجين!',
        titleEn: 'Test Both Models!',
        textAr: 'نفّذ push في Dynamic Array ثم بدّل إلى Linked List وجرّبها أيضاً.',
        textEn: 'Try pushing in Dynamic Array, then switch to Linked List to compare!',
      },
    ],
  },

  // ---- Internal Organization: code (12..15) ----
  {
    id: 'code-build-class',
    num: '12',
    _stage: 'code',
    iconKey: 'box',
    titleAr: 'بناء كلاس ArrayStack في Python',
    titleEn: 'Building the ArrayStack Class',
    summaryAr: 'تغليف قائمة بايثون داخلية self._data وفق نمط Adapter.',
    summaryEn: 'Wrap Python’s built-in list inside ArrayStack using the Adapter pattern.',
    explanationAr:
      'الآن نحول المفهوم وتفاصيل RAM إلى كود Python حقيقي بنمط Adapter:\n• نُغلّف قائمة خاصة self._data = [] داخل كلاس ArrayStack ونخفي كل دوال القائمة التي تخالف LIFO (مثل insert في المنتصف!).\n• لماذا نجعل نهاية القائمة هي القمة Top؟ لأن append(x) و pop() من النهاية تعملان في O(1) بالمتوسط، بينما الإضافة أو الحذف من البداية [0] تجبر Python على إزاحة كل العناصر في O(n)!',
    explanationEn:
      'Now we translate the concept and RAM layout into clean Python using the Adapter pattern:\n• Wrap a private list self._data = [] inside class ArrayStack and hide non-LIFO methods (like mid-list insert!).\n• Why map Top to the END of the list? Because tail append(x) and pop() run in O(1) amortized, whereas operating at index [0] forces Python to shift every element in O(n)!',
    keyPointAr: 'نهاية القائمة = القمة Top ← عمليات append/pop فورية O(1) بلا إزاحة!',
    keyPointEn: 'Map Top to the list tail -> O(1) amortized append/pop with zero shifting!',
    tryGoalAr: 'شغّل الكود ثم أضف سطر s.push(30) وشاهد المكدس الحي يتحدّث.',
    tryGoalEn: 'Run the code, then add s.push(30) and watch the live Stack animate.',
    visualizerType: 'code-builder',
    builderKey: 'code-build-class',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 1,
        mood: 'idle',
        titleAr: 'تعريف كلاس المكدس',
        titleEn: 'Defining the Stack Class',
        textAr: 'نعرف هيكل الـ Stack ككائن مستقل (ADT) يخفي تفاصيل التخزين الداخلي خلف واجهة نظيفة.',
        textEn: 'Define the Stack ADT to encapsulate internal storage behind a clean LIFO interface.',
      },
      {
        target: 'code-line',
        line: 2,
        lineEnd: 3,
        mood: 'thinking',
        titleAr: 'المخزن الداخلي self._data',
        titleEn: 'Internal Storage self._data',
        textAr: 'في __init__ ننشئ قائمة بايثون فارغة self._data = [] تحجز بنية PyListObject بطول ob_size = 0.',
        textEn: '__init__ initializes an empty Python list self._data = [] (CPython PyListObject with ob_size = 0).',
      },
      {
        target: 'code-line',
        line: 5,
        lineEnd: 6,
        mood: 'idle',
        titleAr: 'معرفة الحجم في O(1)',
        titleEn: 'Constant-Time Length',
        textAr: 'دالة __len__ ترجع len(self._data) وتقرأ الحقل ob_size مباشرة في زمن ثابت دون حلقة عدّ.',
        textEn: '__len__ returns len(self._data), reading ob_size directly in O(1) without looping.',
      },
      {
        target: 'code-line',
        line: 8,
        lineEnd: 9,
        mood: 'idle',
        titleAr: 'فحص هل المكدس فارغ',
        titleEn: 'Checking Emptiness',
        textAr: 'دالة is_empty() ترجع True إذا كان عدد العناصر 0، وهي خطوة الأمان الأساسية قبل pop() أو peek().',
        textEn: 'is_empty() returns True when ob_size == 0 — the safety check before pop() or peek().',
      },
      {
        target: 'code-line',
        line: 11,
        lineEnd: 12,
        mood: 'predict',
        titleAr: 'إضافة عنصر عند القمة',
        titleEn: 'Pushing to the Top',
        textAr: 'push(x) تستخدم self._data.append(x) لأن نهاية القائمة هي القمة Top، فتعمل في O(1) بالمتوسط.',
        textEn: 'push(x) calls self._data.append(x) since the tail is Top, running in O(1) amortized time.',
      },
      {
        target: 'code-line',
        line: 15,
        lineEnd: 17,
        mood: 'idle',
        titleAr: 'إنشاء وتجربة الكائن',
        titleEn: 'Creating & Using the Stack',
        textAr: 'ننشئ كائن s = ArrayStack() ثم ندفع 10 وبعده 20 ليصبح 20 هو القمة الجديدة فوق 10.',
        textEn: 'Create s = ArrayStack(), then push 10 and 20 so 20 sits on Top above 10.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الكود وتابعني!',
        titleEn: 'Run It & Watch Me Trace!',
        textAr: 'اضغط «تشغيل الكود» (أو أضف s.push(30) أولاً) وسأتتبع معك كل سطر يُنفَّذ مباشرة!',
        textEn: 'Click Run Code (or add s.push(30) first) and I will follow every executed line live!',
      },
    ],
  },
  {
    id: 'code-push-pop',
    num: '13',
    _stage: 'code',
    iconKey: 'shield-check',
    titleAr: 'كتابة push(x) و pop() مع الحماية',
    titleEn: 'Coding push(x) & pop() with Guards',
    summaryAr: 'إضافة فحص السعة (Overflow) وفحص الفراغ (Underflow) في الكود.',
    summaryEn: 'Implement Overflow capacity guards in push() and is_empty() guards in pop().',
    explanationAr:
      'الكود الجاهز للإنتاج لا يفترض أن المستخدم سيتصرّف دائماً بشكل مثالي:\n• داخل push(x): نحرس السعة القصوى قبل append — إذا كان len(self._data) >= self.capacity نرفع OverflowError واضحاً بدلاً من تجاوز الحد المسموح.\n• داخل pop(): نحرس الفراغ أولاً عبر if self.is_empty(): ونرفع IndexError واضحاً (Stack Underflow).\n\nجرّب بنفسك: أزل علامة # من السطر 23 أو 27 في المحرّر لترى الحارس يعمل أمامك!',
    explanationEn:
      'Production-safe Stack code validates both boundaries before mutating:\n• Inside push(x): verify len(self._data) >= self.capacity first and raise a clear OverflowError when full.\n• Inside pop(): check if self.is_empty(): first and raise a clear IndexError (Stack Underflow) before removing.\n\nTry it live: uncomment line 23 or 27 in the editor to trigger either guard intentionally!',
    keyPointAr: 'كل push() محدودة تحرس Overflow قبل الكتابة، وكل pop() تحرس is_empty() قبل الحذف.',
    keyPointEn: 'Bounded push() guards Overflow before writing; every pop() guards is_empty() before removing.',
    tryGoalAr: 'شغّل الكود، ثم أزل علامة # من سطر Overflow أو Underflow لترى رسالة الحماية.',
    tryGoalEn: 'Run the code, then uncomment the Overflow or Underflow line to observe the guard.',
    visualizerType: 'code-builder',
    builderKey: 'code-push-pop',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 2,
        lineEnd: 4,
        mood: 'idle',
        titleAr: 'تحديد السعة القصوى',
        titleEn: 'Setting Max Capacity',
        textAr: 'نخزن self.capacity بجانب self._data لنحاكي مصفوفة محدودة السعة يمكن أن تمتلئ.',
        textEn: 'We store self.capacity alongside self._data to model a bounded Stack buffer.',
      },
      {
        target: 'code-line',
        line: 10,
        lineEnd: 11,
        mood: 'diagnose',
        titleAr: 'حارس Stack Overflow',
        titleEn: 'Stack Overflow Guard',
        textAr: 'قبل أي إضافة نتحقق: هل وصل الطول للسعة؟ إن نعم نرفع OverflowError واضحاً بدلاً من تجاوز الحد.',
        textEn: 'Before appending, check if length reached capacity and raise a clear OverflowError.',
      },
      {
        target: 'code-line',
        line: 12,
        mood: 'predict',
        titleAr: 'الكتابة الآمنة في القمة',
        titleEn: 'Safe Push Append',
        textAr: 'بعد نجاح فحص الأمان فقط نكتب x عند نهاية self._data في O(1).',
        textEn: 'Only after passing the guard do we append x at the tail of self._data in O(1).',
      },
      {
        target: 'code-line',
        line: 15,
        lineEnd: 16,
        mood: 'diagnose',
        titleAr: 'حارس Stack Underflow',
        titleEn: 'Stack Underflow Guard',
        textAr: 'قبل أي حذف نتحقق من is_empty()؛ إذا كان المكدس فارغاً نرفع IndexError لحمايته من الانهيار.',
        textEn: 'Check is_empty() before removing; if empty, raise IndexError to prevent Underflow.',
      },
      {
        target: 'code-line',
        line: 17,
        mood: 'idle',
        titleAr: 'إرجاع وحذف القمة',
        titleEn: 'Pop & Return Top',
        textAr: 'self._data.pop() تعيد العنصر العلوي وتخفض الطول ob_size بمقدار 1 في O(1).',
        textEn: 'self._data.pop() returns the Top element and decrements ob_size in O(1).',
      },
      {
        target: 'code-line',
        line: 23,
        lineEnd: 27,
        mood: 'thinking',
        titleAr: 'جرّب تفعيل الخطأين!',
        titleEn: 'Trigger Either Guard',
        textAr: 'هذه السطور تدفع 3 عناصر وتفرغها. أزل علامة # عن السطر 23 أو 27 لتشاهد الحارس يعمل بنفسك.',
        textEn: 'These calls fill and drain 3 items. Uncomment line 23 or 27 to trigger a guard live.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل واختبر الحارس!',
        titleEn: 'Run & Test a Guard!',
        textAr: 'اضغط «تشغيل الكود» وسأتابع معك كل عملية push() و pop() مباشرة على السطور!',
        textEn: 'Click Run Code and I will trace every push() and pop() call right beside the editor!',
      },
    ],
  },
  {
    id: 'code-complete-stack',
    num: '14',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'الكلاس الكامل ArrayStack وتتبع الكود',
    titleEn: 'Complete ArrayStack & Python Trace',
    summaryAr: 'جمع العمليات الخمس معاً وتتبع تنفيذ كل سطر متزامناً مع الذاكرة.',
    summaryEn: 'Combine all 5 core methods and trace every line live against the Stack visualizer.',
    explanationAr:
      'هنا يجتمع كل ما بنيناه في كلاس ArrayStack مكتمل بخمس عمليات قياسية:\n__init__ و __len__ و is_empty و push و peek و pop — كلها تعمل في O(1)!\n• راقب peek(): تتحقق من الفراغ أولاً ثم تقرأ self._data[-1] دون أن تغيّر الطول أبداً.\n• راقب pop(): تقرأ وتحذف آخر عنصر فينقص len(s) بمقدار 1.\n\nشغّل الكود وتابع السطور المظلّلة في الخط الزمني لتلاحظ الفرق الحي بين s.peek() و s.pop().',
    explanationEn:
      'Here everything comes together into a complete 5-method ArrayStack:\n__init__, __len__, is_empty, push, peek, and pop — all running in O(1)!\n• Notice peek(): guards emptiness first, then reads self._data[-1] without altering length.\n• Notice pop(): removes and returns the tail item so len(s) shrinks by 1.\n\nPython natively recommends this exact end-of-list mapping. Run the code and step through the timeline to contrast s.peek() vs. s.pop()!',
    keyPointAr: 'self._data[-1] تقرأ القمة في O(1) دون حذف — والعمل عند نهاية القائمة يمنع أي إزاحة.',
    keyPointEn: 'self._data[-1] inspects Top in O(1) without deleting — tail ops avoid all shifting.',
    tryGoalAr: 'شغّل الكلاس الكامل وتنقّل في الخط الزمني لتتبع الفرق بين peek() و pop().',
    tryGoalEn: 'Run the complete class and step through the timeline to compare peek() vs. pop().',
    visualizerType: 'code-builder',
    builderKey: 'code-complete-stack',
    showListRef: true,
    tutorialSteps: [
      {
        target: 'code-line',
        line: 11,
        lineEnd: 12,
        mood: 'idle',
        titleAr: 'الإضافة عند القمة push',
        titleEn: 'Push at the Tail',
        textAr: 'push(x) تضع العنصر الجديد فوق القمة عبر append(x) دون إزاحة أي عنصر سابق.',
        textEn: 'push(x) places the new item on Top via append(x) with zero shifting.',
      },
      {
        target: 'code-line',
        line: 14,
        lineEnd: 16,
        mood: 'diagnose',
        titleAr: 'حماية peek() من الفراغ',
        titleEn: 'Guarding peek()',
        textAr: 'مثل pop()، يجب أن تتأكد peek() أن المكدس غير فارغ قبل محاولة قراءة القمة.',
        textEn: 'Just like pop(), peek() checks is_empty() before reading the Top slot.',
      },
      {
        target: 'code-line',
        line: 17,
        mood: 'predict',
        titleAr: 'قراءة فقط: self._data[-1]',
        titleEn: 'Read-Only: self._data[-1]',
        textAr: 'الفهرس -1 يقرأ آخر عنصر في O(1) دون حذفه أو تغيير حجم المكدس.',
        textEn: 'Index -1 reads the last item in O(1) without deleting or changing size.',
      },
      {
        target: 'code-line',
        line: 19,
        lineEnd: 22,
        mood: 'thinking',
        titleAr: 'إزالة القمة pop()',
        titleEn: 'Mutating pop()',
        textAr: 'pop() تتحقق من is_empty() ثم تعيد العنصر العلوي وتزيله فينقص size بمقدار 1.',
        textEn: 'pop() guards is_empty(), then removes and returns Top, shrinking size by 1.',
      },
      {
        target: 'code-line',
        line: 29,
        lineEnd: 30,
        mood: 'idle',
        titleAr: 'قارن بين peek و pop',
        titleEn: 'Compare peek vs. pop',
        textAr: 'لاحظ كيف يبقى size ثابتاً بعد s.peek() ثم ينقص بعد s.pop().',
        textEn: 'Watch size stay unchanged after s.peek(), then decrease after s.pop().',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الكلاس الكامل!',
        titleEn: 'Run the Full Class!',
        textAr: 'اضغط «تشغيل الكود» وسأنتقل معك على كل سطر لتقارن peek() مع pop() مباشرة!',
        textEn: 'Click Run Code and I will step through every line comparing peek() and pop()!',
      },
    ],
  },
  {
    id: 'code-challenge-brackets',
    num: '15',
    _stage: 'code',
    iconKey: 'trophy',
    titleAr: 'تحدي عملي: الأقواس المتوازنة',
    titleEn: 'Challenge: Balanced Brackets',
    summaryAr: 'اكتب دالة solve(text) واجتز 7 اختبارات آلية باستخدام المكدس.',
    summaryEn: 'Write solve(text) using a Stack and pass all 7 automated test cases.',
    explanationAr:
      'حان وقت التطبيق العملي! فحص توازن الأقواس هو أحد أشهر استخدامات المكدس في مترجمات الكود (Compilers):\n1) كلما مرّ قوس فتح "(", "[", "{" ادفعه فوراً إلى المكدس عبر push(char).\n2) كلما مرّ قوس إغلاق ")", "]", "}": افحص is_empty() أولاً (إن كان فارغاً فهناك قوس إغلاق زائد → return False!)، ثم اسحب pop() وتحقّق أنه يساوي pairs[char].\n3) بعد نهاية النص: أعد is_empty()! (لو أرجعت True فقط دون فحص، ستنجح نصوص ناقصة الإغلاق مثل "(((" خطأً!).',
    explanationEn:
      'Time to apply everything! Balanced bracket checking is a classic Stack problem used inside real compilers:\n1) On every opener "(", "[", "{", push(char) onto the Stack.\n2) On every closer ")", "]", "}": guard is_empty() first (extra closer -> return False!), then pop() and verify it matches pairs[char].\n3) After the loop ends: return is_empty()! Returning True blindly would falsely accept unclosed strings like "((("!',
    keyPointAr: 'الحالات الثلاث للفشل: (1) إغلاق زائد على مكدس فارغ، (2) عدم تطابق مثل ([)]، (3) أقواس مفتوحة متبقية مثل ((().',
    keyPointEn: 'All 3 failure traps: (1) closer on empty stack, (2) mismatch like ([)], (3) unclosed openers like ((().',
    tryGoalAr: 'أكمل دالة solve(text) واضغط "تقييم 7 اختبارات" لتنجح في كل الحالات.',
    tryGoalEn: 'Complete solve(text) and click Submit (7) to pass all automated test cases.',
    visualizerType: 'code-challenge',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 3,
        lineEnd: 7,
        mood: 'idle',
        titleAr: 'خريطة الأقواس pairs',
        titleEn: 'Bracket Matching Map',
        textAr: 'كل قوس إغلاق يرتبط بقوس الفتح المقابل له: ) مع (، و ] مع [، و } مع {.',
        textEn: 'Each closing bracket maps to its exact expected opener: ) -> (, ] -> [, } -> {.',
      },
      {
        target: 'code-line',
        line: 9,
        lineEnd: 10,
        mood: 'predict',
        titleAr: 'الخطوة 1: ادفع قوس الفتح',
        titleEn: 'Step 1: Push Openers',
        textAr: 'مرّ على كل حرف char في text؛ إذا كان قوس فتح "(" أو "[" أو "{" ادفعه فوراً بـ push(char).',
        textEn: 'Loop through each char; if it is an opening bracket, push(char) onto the Stack.',
      },
      {
        target: 'code-line',
        line: 12,
        lineEnd: 15,
        mood: 'diagnose',
        titleAr: 'الخطوة 2: طابق قوس الإغلاق',
        titleEn: 'Step 2: Guard & Match Closers',
        textAr: 'عند قوس إغلاق: افحص is_empty() أولاً (وإلا return False)، ثم اسحب pop() وطابقه مع pairs[char].',
        textEn: 'On a closer: guard is_empty() first (return False), then pop() and verify it equals pairs[char].',
      },
      {
        target: 'code-line',
        line: 17,
        lineEnd: 18,
        mood: 'thinking',
        titleAr: 'الخطوة 3: فحص النهاية',
        titleEn: 'Step 3: Final Empty Check',
        textAr: 'بدّل return False لتعيد is_empty() حتى نضمن عدم بقاء أي قوس مفتوح بلا إغلاق.',
        textEn: 'Return is_empty() at the end to confirm no unclosed opening brackets remain.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'اختبر حلّك!',
        titleEn: 'Test Your Solution!',
        textAr: 'اضغط «تشغيل الكود» أو «تقييم 7 اختبارات» وسأتابع معك تنفيذ كل قوس مباشرة!',
        textEn: 'Click Run Code or Submit (7) and I will trace your Stack step by step!',
      },
    ],
  },
];

export const STACK_CODE_ANNOTATIONS = {
  classDef: {
    titleAr: 'بناء كلاس Stack في Python (نمط Adapter)',
    titleEn: 'Building ArrayStack in Python (Adapter Pattern)',
    rows: [
      { code: 'class ArrayStack:', ar: 'تعريف هيكل الـ Stack ككائن مستقل (ADT) يخفي تفاصيل المصفوفة.', en: 'Define the Stack ADT encapsulating storage behind a clean interface.' },
      { code: '  def __init__(self):', ar: 'دالة التهيئة تُستدعى مرة واحدة عند إنشاء المكدس.', en: 'Constructor called once when creating an empty stack.' },
      { code: '    self._data = []', ar: 'مخزن داخلي: يحجز في CPython بنية PyListObject (ob_size = 0).', en: 'Internal backing list (CPython PyListObject with ob_size = 0).' },
      { code: '  def __len__(self):', ar: 'إرجاع عدد العناصر النشطة فقط.', en: 'Returns logical element count in O(1).' },
      { code: '    return len(self._data)', ar: 'يقرأ الحقل ob_size مباشرة في O(1) دون عدّ.', en: 'Reads ob_size directly in O(1).' },
      { code: '  def is_empty(self):', ar: 'فحص سريع هل المكدس فارغ.', en: 'Quick check for empty stack.' },
      { code: '    return len(self._data) == 0', ar: 'يرجع True إذا كان ob_size == 0.', en: 'Returns True when ob_size == 0.' },
    ],
  },
  pushPopOp: {
    titleAr: 'كتابة push(x) و pop() مع الحماية الحدودية',
    titleEn: 'Safe push(x) & pop() with Boundary Guards',
    rows: [
      { code: 'if len(self._data) >= self.capacity:', ar: 'حارس Overflow: نتأكد وجود خانة متاحة قبل الكتابة.', en: 'Overflow guard: verify free capacity before writing.' },
      { code: '  raise OverflowError(...)', ar: 'رفع خطأ واضح بدلاً من تجاوز السعة المحددة.', en: 'Raise a clear OverflowError when bounded stack is full.' },
      { code: 'self._data.append(x)', ar: 'كتابة x عند نهاية القائمة (ob_item[ob_size]) ورفع ob_size.', en: 'Write x at the tail (ob_item[ob_size]) and advance ob_size.' },
      { code: 'if self.is_empty():', ar: 'حارس Underflow الإلزامي قبل الحذف.', en: 'Mandatory Underflow guard before popping.' },
      { code: '  raise IndexError(...)', ar: 'منع الحذف من مكدس فارغ.', en: 'Prevent removing from an empty stack.' },
      { code: 'return self._data.pop()', ar: 'إرجاع العنصر العلوي وتقليص ob_size في O(1).', en: 'Return Top item and decrement ob_size in O(1).' },
    ],
  },
  completeStackOp: {
    titleAr: 'الكلاس الكامل ArrayStack (العمليات الخمس)',
    titleEn: 'Complete 5-Method ArrayStack Reference',
    rows: [
      { code: 'def push(self, x): self._data.append(x)', ar: 'إضافة فوق القمة في O(1) بالمتوسط.', en: 'Insert at Top in O(1) amortized.' },
      { code: 'def peek(self):', ar: 'قراءة العنصر العلوي فقط دون حذفه.', en: 'Read Top value without removing it.' },
      { code: '  if self.is_empty(): raise IndexError', ar: 'حماية من قراءة مكدس فارغ.', en: 'Guard against peeking an empty stack.' },
      { code: '  return self._data[-1]', ar: 'قراءة آخر عنصر: RAM Reads +1 و RAM Writes = 0.', en: 'Read last item: RAM Reads +1, RAM Writes = 0.' },
      { code: 'def pop(self): ... return self._data.pop()', ar: 'إزالة وإرجاع القمة بعد فحص is_empty().', en: 'Remove and return Top after checking is_empty().' },
      { code: 'def is_empty(self): return len(self._data) == 0', ar: 'فحص الفراغ في O(1).', en: 'Empty check in O(1).' },
    ],
  },
};

export const STACK_BUILDER_EXERCISES = {
  'code-build-class': {
    annotationKey: 'classDef',
    goalAr: 'شغّل كلاس ArrayStack لتشاهد إنشاء المخزن الداخلي self._data، ثم جرّب إضافة s.push(30) وشاهد المكدس الحي يتحدّث.',
    goalEn: 'Run class ArrayStack to see self._data initialized, then add s.push(30) and watch the live Stack update.',
    starterCodeAr: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

# أنشئ كائن Stack جديد وادفع عناصر فيه
s = ArrayStack()
s.push(10)
s.push(20)
# جرّب إضافة s.push(30) هنا ثم اضغط تشغيل
print("Size:", len(s))
print("Is empty:", s.is_empty())
`,
    starterCodeEn: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

# Create a new Stack and push two elements
s = ArrayStack()
s.push(10)
s.push(20)
# Try adding s.push(30) here, then click Run Code
print("Size:", len(s))
print("Is empty:", s.is_empty())
`,
    starterCode: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

# Create a new Stack and push two elements
s = ArrayStack()
s.push(10)
s.push(20)
# Try adding s.push(30) here, then click Run Code
print("Size:", len(s))
print("Is empty:", s.is_empty())
`,
  },
  'code-push-pop': {
    annotationKey: 'pushPopOp',
    goalAr: 'شغّل push(x) و pop() بسعة capacity=3 لتتبّع الحماية، ثم أزل # عن سطر Overflow أو Underflow لاختبار الخطأ الحدودي.',
    goalEn: 'Run push(x) & pop() with capacity=3 to see both guards, then uncomment an Overflow or Underflow line to test it.',
    starterCodeAr: `class ArrayStack:
    def __init__(self, capacity=3):
        self._data = []
        self.capacity = capacity

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        if len(self._data) >= self.capacity:
            raise OverflowError("Stack Overflow: buffer is full!")
        self._data.append(x)

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

s = ArrayStack(capacity=3)
s.push(10)
s.push(20)
s.push(30)
# s.push(40)  # أزل # لتجربة Stack Overflow
print("Popped:", s.pop())
print("Popped:", s.pop())
print("Popped:", s.pop())
# s.pop()     # أزل # لتجربة Stack Underflow
`,
    starterCodeEn: `class ArrayStack:
    def __init__(self, capacity=3):
        self._data = []
        self.capacity = capacity

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        if len(self._data) >= self.capacity:
            raise OverflowError("Stack Overflow: buffer is full!")
        self._data.append(x)

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

s = ArrayStack(capacity=3)
s.push(10)
s.push(20)
s.push(30)
# s.push(40)  # Uncomment to test Stack Overflow
print("Popped:", s.pop())
print("Popped:", s.pop())
print("Popped:", s.pop())
# s.pop()     # Uncomment to test Stack Underflow
`,
    starterCode: `class ArrayStack:
    def __init__(self, capacity=3):
        self._data = []
        self.capacity = capacity

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        if len(self._data) >= self.capacity:
            raise OverflowError("Stack Overflow: buffer is full!")
        self._data.append(x)

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

s = ArrayStack(capacity=3)
s.push(10)
s.push(20)
s.push(30)
# s.push(40)  # Uncomment to test Stack Overflow
print("Popped:", s.pop())
print("Popped:", s.pop())
print("Popped:", s.pop())
# s.pop()     # Uncomment to test Stack Underflow
`,
  },
  'code-complete-stack': {
    annotationKey: 'completeStackOp',
    goalAr: 'شغّل الكلاس الكامل (5 عمليات) وتتبع في الخط الزمني كيف تحفظ peek() الحجم بينما تنقصه pop().',
    goalEn: 'Run the complete 5-method ArrayStack and step through the timeline to compare peek() vs. pop().',
    starterCodeAr: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

    def peek(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: nothing to peek!")
        return self._data[-1]

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

# جرّب التمييز بين peek (قراءة فقط) و pop (إزالة)
s = ArrayStack()
s.push(15)
s.push(25)
s.push(35)
print("Peek (read-only):", s.peek(), "| Size:", len(s))
print("Pop (removes top):", s.pop(), "| Size:", len(s))
print("New top via peek:", s.peek())
print("Is empty?", s.is_empty())
`,
    starterCodeEn: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

    def peek(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: nothing to peek!")
        return self._data[-1]

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

# Compare read-only peek() against mutating pop()
s = ArrayStack()
s.push(15)
s.push(25)
s.push(35)
print("Peek (read-only):", s.peek(), "| Size:", len(s))
print("Pop (removes top):", s.pop(), "| Size:", len(s))
print("New top via peek:", s.peek())
print("Is empty?", s.is_empty())
`,
    starterCode: `class ArrayStack:
    def __init__(self):
        self._data = []

    def __len__(self):
        return len(self._data)

    def is_empty(self):
        return len(self._data) == 0

    def push(self, x):
        self._data.append(x)

    def peek(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: nothing to peek!")
        return self._data[-1]

    def pop(self):
        if self.is_empty():
            raise IndexError("Stack Underflow: stack is empty!")
        return self._data.pop()

# Compare read-only peek() against mutating pop()
s = ArrayStack()
s.push(15)
s.push(25)
s.push(35)
print("Peek (read-only):", s.peek(), "| Size:", len(s))
print("Pop (removes top):", s.pop(), "| Size:", len(s))
print("New top via peek:", s.peek())
print("Is empty?", s.is_empty())
`,
  },
};
