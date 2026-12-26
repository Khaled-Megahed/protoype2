/**
 * 15 Atomic One-Concept Queue Lessons
 * Internally organized as Concepts (01-06) -> Memory (07-11) -> Code (12-15).
 * `_stage` is strictly internal metadata and MUST NEVER be rendered to the user.
 * No textbook/author citations are shown in the UI.
 */

export const QUEUE_CORE_API = [
  {
    op: 'enqueue(x)',
    fnAr: 'إضافة العنصر x في نهاية الطابور (Rear)',
    fnEn: 'Insert element x strictly at the Rear',
    retAr: 'لا شيء (None)',
    retEn: 'None',
    time: 'O(1)',
  },
  {
    op: 'dequeue()',
    fnAr: 'إزالة وإرجاع العنصر الأقدم من المقدمة (Front)',
    fnEn: 'Remove and return the Front element',
    retAr: 'القيمة المُزالة',
    retEn: 'Removed element',
    time: 'O(1)',
  },
  {
    op: 'front()',
    fnAr: 'قراءة قيمة المقدمة فقط دون حذفها',
    fnEn: 'Read Front element without removing it',
    retAr: 'قيمة المقدمة',
    retEn: 'Front value',
    time: 'O(1)',
  },
  {
    op: 'is_empty()',
    fnAr: 'التحقق هل الطابور فارغ أم لا',
    fnEn: 'Check whether the Queue is empty',
    retAr: 'True / False',
    retEn: 'True / False',
    time: 'O(1)',
  },
  {
    op: 'size() / len()',
    fnAr: 'إرجاع عدد العناصر النشطة داخل الطابور',
    fnEn: 'Return number of active elements',
    retAr: 'عدد صحيح (Integer)',
    retEn: 'Integer',
    time: 'O(1)',
  },
];

export const QUEUE_MEMORY_COMPARISON_ROWS = [
  {
    criterionAr: 'زمن enqueue(x)',
    criterionEn: 'enqueue(x) Time',
    fixed: 'O(1)',
    dynamic: 'O(1) Amortized',
    linked: 'O(1)',
  },
  {
    criterionAr: 'زمن dequeue()',
    criterionEn: 'dequeue() Time',
    fixed: 'O(1) circular',
    dynamic: 'O(1) Amortized',
    linked: 'O(1)',
  },
  {
    criterionAr: 'زمن front()',
    criterionEn: 'front() Time',
    fixed: 'O(1)',
    dynamic: 'O(1)',
    linked: 'O(1)',
  },
  {
    criterionAr: 'تنظيم الذاكرة (RAM Layout)',
    criterionEn: 'Memory Layout',
    fixedAr: 'حلقة متجاورة (Cache ممتاز)',
    fixedEn: 'Contiguous ring (Cache-friendly)',
    dynamicAr: 'مصفوفة دائرية قابلة للتوسيع',
    dynamicEn: 'Resizable circular buffer',
    linkedAr: 'عُقد متفرقة في الـ Heap (head/tail)',
    linkedEn: 'Scattered Heap nodes (head/tail)',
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
    criterionAr: 'خطر الامتلاء الثابت (Overflow)',
    criterionEn: 'Fixed Overflow Risk',
    fixedAr: 'نعم (size == capacity)',
    fixedEn: 'Yes (at capacity)',
    dynamicAr: 'لا (توسّع وفكّ الحلقة)',
    dynamicEn: 'No (auto-unrolls & grows)',
    linkedAr: 'لا (محدود بذاكرة الجهاز)',
    linkedEn: 'No (system RAM bound)',
  },
];

export const QUEUE_MICRO_CHECKPOINTS = {
  1: {
    id: 'qmc-1',
    questionAr:
      'توقّع النتيجة: بعد تنفيذ enqueue(5)، enqueue(9)، dequeue()، enqueue(2)، front() — ما قيمة Front وما قيمة size()؟',
    questionEn:
      'Predict the output: After enqueue(5), enqueue(9), dequeue(), enqueue(2), front() — what are Front and size()?',
    options: [
      { id: 'a', ar: 'Front = 5 و size() = 3', en: 'Front = 5, size() = 3' },
      { id: 'b', ar: 'Front = 9 و size() = 2 (العناصر [9, 2])', en: 'Front = 9, size() = 2 (items [9, 2])' },
      { id: 'c', ar: 'Front = 2 و size() = 2', en: 'Front = 2, size() = 2' },
    ],
    correctId: 'b',
    explainAr:
      'أحسنت! أخرجت dequeue() العنصر الأقدم (5) فبقي [9]، ثم أضفنا 2 في الخلف → [9, 2]. أما front() فقرأت 9 فقط دون حذف! إذن Front = 9 و size() = 2.',
    explainEn:
      'Spot on! dequeue() removed the oldest item (5) leaving [9], enqueue(2) gave [9, 2], and front() read 9 without deleting it (Front = 9, size() = 2).',
  },
  2: {
    id: 'qmc-2',
    questionAr:
      'اكتشف الخطأ: ماذا يحدث إذا استدعينا dequeue() أو front() بينما الطابور فارغ (size == 0)؟',
    questionEn:
      'Spot the bug: What happens if we call dequeue() or front() on an empty Queue (size == 0)?',
    options: [
      { id: 'a', ar: 'Queue Underflow — لا يوجد عنصر في المقدمة', en: 'Queue Underflow — no item exists at Front' },
      { id: 'b', ar: 'Queue Overflow — امتلاء المصفوفة الدائرية', en: 'Queue Overflow — circular buffer full' },
      { id: 'c', ar: 'يعيد آخر عنصر تمت إضافته تلقائياً', en: 'Automatically returns the last enqueued item' },
    ],
    correctId: 'a',
    explainAr:
      'صحيح! الحذف أو القراءة من طابور فارغ يسبّب Queue Underflow، لذلك يجب الفحص بـ is_empty() أولاً.',
    explainEn:
      'Correct! Reading or removing from an empty queue triggers Queue Underflow, so always guard with is_empty().',
  },
  3: {
    id: 'qmc-3',
    questionAr:
      'قرار هندسي: لدينا مصفوفة دائرية سعتها N = 5، ووصل المؤشر rear إلى الفهرس 4 مع وجود خانة فارغة في الفهرس 0. أين يوضع العنصر التالي؟',
    questionEn:
      'Engineering decision: A circular buffer has capacity N = 5, rear is at index 4, and slot 0 is free. Where does the next item go?',
    options: [
      { id: 'a', ar: 'الفهرس 5 (خارج حدود المصفوفة)', en: 'Index 5 (out of bounds)' },
      { id: 'b', ar: 'الفهرس 0 عبر المعادلة (4 + 1) % 5 = 0', en: 'Index 0 via (4 + 1) % 5 = 0' },
      { id: 'c', ar: 'نزيح جميع العناصر لليسار في O(n)', en: 'Shift all elements left in O(n)' },
    ],
    correctId: 'b',
    explainAr:
      'ممتاز! عملية باقي القسمة % تلتف بسلاسة إلى الفهرس 0 وتعيد استخدام الخانات المُفرَّغة في زمن O(1) بدون أي إزاحة!',
    explainEn:
      'Exact! Modulo wrap-around jumps smoothly to index 0 and reuses freed slots in strict O(1) with zero shifting!',
  },
};

export const HOT_POTATO_TRACE_PRESETS = [
  {
    id: 'standard',
    expr: 'Ali,Sara,Omar,Lina|2',
    labelAr: 'كلاسيكي (k=2)',
    labelEn: 'Classic (k=2)',
    steps: [
      { token: 'init', actionAr: 'البداية: إضافة 4 لاعبين إلى الطابور', actionEn: 'Start: enqueue 4 players', queue: ['Ali', 'Sara', 'Omar', 'Lina'], status: 'enqueue' },
      { token: 'pass 1', actionAr: 'تمرير 1: Ali ينتقل من المقدمة إلى الخلف', actionEn: 'Pass 1: Ali rotates to Rear', queue: ['Sara', 'Omar', 'Lina', 'Ali'], status: 'rotate' },
      { token: 'pass 2', actionAr: 'تمرير 2: Sara تنتقل من المقدمة إلى الخلف', actionEn: 'Pass 2: Sara rotates to Rear', queue: ['Omar', 'Lina', 'Ali', 'Sara'], status: 'rotate' },
      { token: 'OUT', actionAr: 'إقصاء Omar بـ dequeue()', actionEn: 'Eliminate Omar via dequeue()', queue: ['Lina', 'Ali', 'Sara'], status: 'dequeue' },
      { token: 'round 2', actionAr: 'تمريرتان (Lina, Ali) → إقصاء Sara', actionEn: '2 passes (Lina, Ali) → eliminate Sara', queue: ['Lina', 'Ali'], status: 'dequeue' },
      { token: 'round 3', actionAr: 'تمريرتان (Lina, Ali) → إقصاء Lina', actionEn: '2 passes (Lina, Ali) → eliminate Lina', queue: ['Ali'], status: 'valid' },
    ],
  },
  {
    id: 'k0',
    expr: 'Noor,Zaid,Maya|0',
    labelAr: 'بدون تمرير (k=0)',
    labelEn: 'Zero passes (k=0)',
    steps: [
      { token: 'init', actionAr: 'إضافة Noor, Zaid, Maya', actionEn: 'Enqueue Noor, Zaid, Maya', queue: ['Noor', 'Zaid', 'Maya'], status: 'enqueue' },
      { token: 'OUT', actionAr: 'k=0 → إقصاء Noor فوراً', actionEn: 'k=0 → eliminate Noor immediately', queue: ['Zaid', 'Maya'], status: 'dequeue' },
      { token: 'OUT', actionAr: 'k=0 → إقصاء Zaid فوراً', actionEn: 'k=0 → eliminate Zaid immediately', queue: ['Maya'], status: 'valid' },
    ],
  },
  {
    id: 'solo',
    expr: 'Solo|5',
    labelAr: 'لاعب واحد',
    labelEn: 'Single player',
    steps: [
      { token: 'init', actionAr: 'إضافة Solo — الحجم = 1', actionEn: 'Enqueue Solo — size = 1', queue: ['Solo'], status: 'enqueue' },
      { token: 'WIN', actionAr: 'الشرط size > 1 غير متحقق → الفائز Solo', actionEn: 'size > 1 is False → winner is Solo', queue: ['Solo'], status: 'valid' },
    ],
  },
];

export const QUEUE_ROADMAP_TUTORIAL_STEPS = [
  {
    target: 'roadmap-active',
    mood: 'idle',
    titleAr: 'بداية رحلة الطابور!',
    titleEn: 'Start the Queue Journey!',
    textAr: 'كل محطة تعلّمك فكرة واحدة من الـ Queue بهدوء — من FIFO حتى الطابور الدائري والكود!',
    textEn: 'Each station teaches one clear Queue idea — from FIFO to circular memory and Python code!',
  },
  {
    target: 'roadmap-progress',
    mood: 'predict',
    titleAr: 'تقدّمك المستقل',
    titleEn: 'Independent Progress',
    textAr: 'تقدّمك في مسار الطابور يُحفظ بشكل مستقل تماماً عن مسار المكدس.',
    textEn: 'Your Queue track progress is saved completely independently from Stack.',
  },
  {
    target: 'simo-chat-fab',
    mood: 'thinking',
    titleAr: 'اسأل سيمو دائماً',
    titleEn: 'Ask Simo Anytime',
    textAr: 'افتح الدردشة في الأسفل لأشرح لك وأحرّك الطابور مباشرة أمامك!',
    textEn: 'Open chat below anytime and I will explain and manipulate the Queue live!',
  },
];

export const QUEUE_SUB_LESSONS = [
  // ---- Internal Organization: concepts (01..06) ----
  {
    id: 'what-is-queue',
    num: '01',
    _stage: 'concepts',
    iconKey: 'layers',
    titleAr: 'ما هو الـ Queue؟',
    titleEn: 'What is a Queue?',
    summaryAr: 'بنية بيانات مقيدة لها طرفان: دخول من الخلف Rear وخروج من المقدمة Front.',
    summaryEn: 'A two-ended constrained structure: enter at Rear, exit strictly at Front.',
    explanationAr:
      'الـ Queue (الطابور) يشبه صف الانتظار عند شباك التذاكر أو قائمة الطباعة.\n• قارن بينه وبين المكدس (Stack): المكدس له طرف واحد فقط (Top) للدخول والخروج معاً؛ أما الطابور فله طرفان منفصلان تماماً:\n  - الدخول enqueue(x) يحدث دائماً من الخلف (Rear).\n  - الخروج dequeue() يحدث دائماً من المقدمة (Front).\n• لا يُسمح بتخطي الصف أو سحب عنصر من المنتصف — وهذا القيد المقصود يضمن معالجة عادلة ومرتّبة للطلبات!',
    explanationEn:
      'A Queue works like a ticket line or printer spooler.\n• Contrast with Stack: a Stack operates at ONE end (Top), while a Queue enforces TWO distinct endpoints:\n  - enqueue(x) always joins at the back (Rear).\n  - dequeue() always exits from the front (Front).\n• Cutting into the middle is strictly forbidden — guaranteeing fair, orderly request processing!',
    keyPointAr: 'Stack = طرف واحد (Top)  |  Queue = طرفان منفصلان (دخول Rear / خروج Front)!',
    keyPointEn: 'Stack = 1 end (Top) | Queue = 2 separate ends (insert Rear, remove Front)!',
    tryGoalAr: 'انقر على عنصر في منتصف الطابور لترى الحظر، ثم نفّذ enqueue أو dequeue.',
    tryGoalEn: 'Click a middle item to see access blocked, then run enqueue or dequeue.',
    visualizerType: 'queue-intro',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'أهلاً! هذا هو الطابور',
        titleEn: 'Meet the Queue!',
        textAr: 'تخيّله صفاً حقيقياً: من يصل أولاً يقف في المقدمة (Front)، ومن يصل آخراً يقف في الخلف (Rear).',
        textEn: 'Think of a real line: first arrivals stand at Front, newest arrivals wait at Rear.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'click_locked' },
        titleAr: 'لا تخطّي للصف!',
        titleEn: 'No Cutting in Line',
        textAr: 'حاولتُ سحب عنصر من المنتصف — تم منعه فوراً لأن الطابور يسمح بالخروج من Front فقط.',
        textEn: 'Tried grabbing a middle item — blocked because Queues only remove from Front.',
      },
      {
        target: 'demo-btn',
        mood: 'thinking',
        simoAction: { type: 'enqueue', value: 'D' },
        titleAr: 'الدخول من الخلف فقط',
        titleEn: 'Join at the Rear',
        textAr: 'أضفتُ "D" عند Rear! لاحظ أن Front بقي كما هو تماماً.',
        textEn: 'Enqueued "D" at the Rear! Notice Front stayed completely unchanged.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'انقر على عنصر مقفل في المنتصف، ثم جرّب enqueue أو dequeue!',
        textEn: 'Click a locked middle item, then try enqueue or dequeue!',
      },
    ],
  },
  {
    id: 'fifo-rule',
    num: '02',
    _stage: 'concepts',
    iconKey: 'refresh',
    titleAr: 'قاعدة FIFO: الأول دخولاً يخرج أولاً',
    titleEn: 'FIFO Rule: First-In, First-Out',
    summaryAr: 'يحافظ الطابور على ترتيب الوصول العادل بعكس المكدس (LIFO).',
    summaryEn: 'Queues preserve fair arrival order — the exact opposite of LIFO Stacks.',
    explanationAr:
      'تعمل الـ Queue بقاعدة FIFO اختصاراً لـ First-In, First-Out (الأول دخولاً هو الأول خروجاً).\n• تتبّع الفرق عن LIFO: لو أدخلنا A ثم B ثم C:\n  - في Stack (LIFO): تخرج معكوسة → C ثم B ثم A.\n  - في Queue (FIFO): تخرج بالترتيب نفسه → A ثم B ثم C!\n• تطبيقات حقيقية: طابور العمليات الجاهزة في نظام التشغيل (OS Ready Queue)، طلبات الطباعة، وخوارزمية البحث بالعرض (BFS).\n\nلماذا لا نعكس الترتيب هنا؟ لأن تأخير أول عملية وصلت إلى آخر الصف (Starvation) غير عادل في أنظمة الانتظار!',
    explanationEn:
      'A Queue enforces FIFO (First-In, First-Out): whoever arrives first gets served first.\n• Direct contrast after pushing/enqueuing A, B, C:\n  - Stack (LIFO) exits reversed: C, B, A.\n  - Queue (FIFO) exits in arrival order: A, B, C!\n• Real-world uses: OS CPU Ready Queues, print spoolers, message brokers, and Breadth-First Search (BFS).\n\nWhy fairness matters: serving newest arrivals first would starve earlier jobs waiting in line!',
    keyPointAr: 'FIFO يحافظ على ترتيب الوصول [A, B, C → A, B, C]؛ LIFO يعكسه [A, B, C → C, B, A].',
    keyPointEn: 'FIFO preserves arrival order [A, B, C -> A, B, C]; LIFO reverses it [A, B, C -> C, B, A].',
    tryGoalAr: 'أضف عنصرين ثم أخرجهما لتتأكد أن الأقدم يخرج أولاً.',
    tryGoalEn: 'Enqueue two items then dequeue them to verify arrival order is preserved.',
    visualizerType: 'queue-fifo',
    checkpointId: 1,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'قانون العدالة FIFO',
        titleEn: 'The Fairness Law: FIFO',
        textAr: 'الأول في الدخول هو الأول في الخروج — سنختبر ذلك عملياً الآن.',
        textEn: 'First in, first out — let’s prove it live.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: [
          { type: 'reset', delayMs: 0 },
          { type: 'enqueue', value: 'A', delayMs: 140 },
          { type: 'enqueue', value: 'B', delayMs: 420 },
          { type: 'enqueue', value: 'C', delayMs: 700 },
        ],
        titleAr: 'ندخل A ثم B ثم C',
        titleEn: 'Enqueue A, B, C',
        textAr: 'لاحظ ترتيب الوقوف: A في Front، و C في Rear.',
        textEn: 'Look at the line: A is at Front, and C waits at Rear.',
      },
      {
        target: 'viz-stage',
        mood: 'thinking',
        simoAction: { type: 'dequeue' },
        titleAr: 'من يخرج أولاً؟',
        titleEn: 'Who Exits First?',
        textAr: 'خرج A أولاً لأنه وصل قبل الجميع! هذا هو FIFO بعكس LIFO.',
        textEn: 'A exited first because it arrived first! Pure FIFO.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'جرّب enqueue ثم dequeue، ثم أجب عن سؤال التحقق أسفل الشرح!',
        textEn: 'Try enqueue and dequeue, then answer the Quick Check below!',
      },
    ],
  },
  {
    id: 'concept-enqueue',
    num: '03',
    _stage: 'concepts',
    iconKey: 'plus',
    titleAr: 'عملية enqueue(x): الإضافة في الخلف',
    titleEn: 'enqueue(x): Insert at the Rear',
    summaryAr: 'إضافة عنصر جديد عند مؤخرة الطابور في خطوة واحدة O(1).',
    summaryEn: 'Append a new item directly at the Rear in one O(1) step.',
    explanationAr:
      'تضيف enqueue(x) عنصراً جديداً عند الطرف الخلفي (Rear) مباشرةً في خطوة ثابتة O(1) وتعيد None.\n• مثال سريع: كان الصف [10, 20, 30] → نفّذنا enqueue(40) → يصبح [10, 20, 30, 40]. لاحظ أن 10 و 20 و 30 لم تتحرك إطلاقاً!\n• حالة استثنائية مهمة: عندما يكون الطابور فارغاً تماماً (size == 0)، فإن أول عنصر يدخل يصبح هو Front و Rear معاً! بعد ذلك تتحرّك Rear فقط مع كل enqueue جديدة.',
    explanationEn:
      'enqueue(x) attaches a new item directly at the Rear in constant O(1) time and returns None.\n• Quick trace: [10, 20, 30] -> enqueue(40) -> [10, 20, 30, 40] with zero shifting!\n• Important edge case: when the Queue starts empty (size == 0), the very first item sets BOTH Front and Rear. Every subsequent enqueue(x) advances only Rear.',
    keyPointAr: 'enqueue(x) تحرّك Rear فقط — الاستثناء الوحيد هو أول عنصر في طابور فارغ (يحدّد Front و Rear معاً)!',
    keyPointEn: 'enqueue(x) moves only Rear — except on an empty Queue, where the first item sets both Front and Rear!',
    tryGoalAr: 'أضف عنصرين جديدين باستخدام enqueue ولاحظ تحرك مؤشر Rear.',
    tryGoalEn: 'Enqueue two new items and watch the Rear marker advance.',
    visualizerType: 'queue-enqueue',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'بوابة الدخول الخلفية',
        titleEn: 'The Rear Entry Gate',
        textAr: 'عملية enqueue(x) تضيف العنصر الجديد خلف آخر عنصر فقط.',
        textEn: 'enqueue(x) always attaches the new element right behind the current Rear.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'enqueue', value: 40 },
        titleAr: 'مثال: enqueue(40)',
        titleEn: 'Example: enqueue(40)',
        textAr: 'أضفتُ 40 في الخلف! لاحظ أن Front بقي ثابتاً دون أي إزاحة.',
        textEn: 'Enqueued 40 at the Rear! Front never moved and nothing shifted.',
      },
      {
        target: 'viz-stage',
        mood: 'thinking',
        simoAction: { type: 'enqueue', value: 50 },
        titleAr: 'مثال ثانٍ: enqueue(50)',
        titleEn: 'Second: enqueue(50)',
        textAr: 'تقدّم Rear خطوة واحدة فقط وارتفع الحجم في زمن O(1).',
        textEn: 'Rear advanced one slot and size incremented in O(1).',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بنفسك!',
        titleEn: 'Try It Yourself!',
        textAr: 'اكتب أي قيمة وأضفها بـ enqueue لتشاهد المؤشر يتحرّك.',
        textEn: 'Type any value and press enqueue to watch Rear move.',
      },
    ],
  },
  {
    id: 'concept-dequeue',
    num: '04',
    _stage: 'concepts',
    iconKey: 'minus',
    titleAr: 'عملية dequeue(): الإخراج من المقدمة',
    titleEn: 'dequeue(): Remove from the Front',
    summaryAr: 'إزالة وإرجاع أقدم عنصر في الطابور عند المقدمة (Front).',
    summaryEn: 'Remove and return the oldest element sitting at the Front.',
    explanationAr:
      'تُخرج dequeue() أقدم عنصر في الطابور من المقدمة (Front)، وتُعيده للبرنامج، وتُنقص size بمقدار 1.\n• مثال سريع: كان لدينا [A, B, C] → val = dequeue() → يرجع val = A ويصبح B هو Front الجديد ([B, C]).\n\nتحذير مهم سنكتشف حله في دروس الذاكرة: لو استخدمت list.pop(0) في Python لتنفيذ dequeue()، فستضطر المصفوفة لإزاحة كل العناصر الباقية لليسار في زمن بطيء O(n)! لذلك سنستخدم الطابور الدائري بمؤشر Front لتحقيق O(1) حقيقية.',
    explanationEn:
      'dequeue() removes and returns the oldest item sitting at Front, promoting the next item to Front and decrementing size by 1.\n• Quick trace: [A, B, C] -> val = dequeue() -> returns A, leaving [B, C] with B at Front.\n\nPerformance warning (solved soon in our memory lessons!): calling list.pop(0) in Python shifts every remaining item left in slow O(n)! Moving a Front pointer in a circular buffer keeps dequeue() strictly O(1).',
    keyPointAr: 'تجنّب list.pop(0) في الطوابير الحقيقية (O(n) إزاحة) — استخدم مؤشر Front لتحصل على O(1)!',
    keyPointEn: 'Watch out: list.pop(0) shifts everything in O(n) — a Front pointer keeps dequeue() O(1)!',
    tryGoalAr: 'نفّذ dequeue مرتين لترى انتقال العناصر إلى سلة المُخرجات (Served Tray).',
    tryGoalEn: 'Run dequeue twice and watch removed items land in the Served Tray.',
    visualizerType: 'queue-dequeue',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'بوابة الخروج الأمامية',
        titleEn: 'The Front Exit Gate',
        textAr: 'dequeue() تخدم العنصر الأقدم وتُخرجه من Front مباشرة.',
        textEn: 'dequeue() serves and removes the oldest item directly from Front.',
      },
      {
        target: 'returned-tray',
        mood: 'predict',
        simoAction: { type: 'dequeue' },
        titleAr: 'أول dequeue()',
        titleEn: 'First dequeue()',
        textAr: 'خرج العنصر الأول إلى سلة المُخرجات وأصبح العنصر التالي هو Front الجديد!',
        textEn: 'First item exited to the served tray, promoting the next item to Front!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'اضغط dequeue لتخدم عنصراً آخر من المقدمة!',
        textEn: 'Click dequeue to serve another item from the Front!',
      },
    ],
  },
  {
    id: 'concept-front-isempty',
    num: '05',
    _stage: 'concepts',
    iconKey: 'eye',
    titleAr: 'عمليتا front() و is_empty()',
    titleEn: 'front() & is_empty() Operations',
    summaryAr: 'قراءة المقدمة بأمان وفحص الفراغ قبل أي حذف مع جدول الواجهة الكاملة.',
    summaryEn: 'Peek at Front safely and guard empty states, plus the complete 5-op API.',
    explanationAr:
      'متى نستخدم front() بدلاً من dequeue()؟ عندما نريد «الاستعداد أو القرار» دون إزالة العميل أو المهمة من الصف!\n• مثال عملي: طابعة تتحقّق أولاً عبر front() هل الورق يكفي للمستند القادم — إن لم يكفِ، تترك المستند في مكانه ولا تضيّعه!\n• أما is_empty(): فهي شرط الأمان الأساسي قبل أي front() أو dequeue() لمنع Queue Underflow.\n\nكل العمليات الخمس في واجهة الطابور القياسية تعمل في زمن ثابت O(1).',
    explanationEn:
      'Use front() for lookahead decisions — whenever you need to check the next job without losing it!\n• Real example: a printer inspects front() to check if enough paper exists before dequeuing the job. If not, the job waits safely at the head of the line.\n• Pair it with is_empty(): your required safety guard before front() or dequeue().\n\nAll 5 core Queue operations execute in strict O(1) time.',
    keyPointAr: 'front() للمعاينة الآمنة (size ثابت)  |  dequeue() للخدمة والإزالة (size −1).',
    keyPointEn: 'front() is read-only lookahead (size unchanged) | dequeue() serves and removes (size −1).',
    tryGoalAr: 'جرّب is_empty() ثم front() وقارنهما بـ dequeue().',
    tryGoalEn: 'Run is_empty(), then front(), and compare with dequeue().',
    visualizerType: 'queue-front',
    showApiTable: true,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'قراءة بلا تعديل!',
        titleEn: 'Read Without Mutating',
        textAr: 'سأفحص الطابور الآن بعمليتي is_empty() و front() دون إخراج أي عنصر.',
        textEn: 'Let’s inspect the Queue with is_empty() and front() without removing anything.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'is_empty' },
        titleAr: 'فحص الأمان is_empty()',
        titleEn: 'Guard Check: is_empty()',
        textAr: 'عاد False — يعني أن الطابور يحتوي عناصر وآمن للقراءة!',
        textEn: 'Returned False — safe to inspect or dequeue!',
      },
      {
        target: 'viz-stage',
        mood: 'thinking',
        simoAction: { type: 'front' },
        titleAr: 'معاينة front()',
        titleEn: 'Peek with front()',
        textAr: 'شاهدنا العنصر في Front لكن عدد العناصر بقي كما هو تماماً!',
        textEn: 'We read Front while size remained completely unchanged!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'قارن بنفسك بين front() و dequeue() وتفحّص جدول العمليات الخمس أدناه!',
        textEn: 'Compare front() and dequeue() yourself, and review the 5-op API table below!',
      },
    ],
  },
  {
    id: 'concept-queue-edge',
    num: '06',
    _stage: 'concepts',
    iconKey: 'warning',
    titleAr: 'الحالات الحرجة: Underflow و Overflow',
    titleEn: 'Edge Cases: Queue Underflow & Overflow',
    summaryAr: 'ماذا يحدث عند الحذف من طابور فارغ أو الإضافة إلى طابور ثابت ممتلئ؟',
    summaryEn: 'Understand empty dequeue (Underflow) and full bounded enqueue (Overflow).',
    explanationAr:
      'للطابور محدود السعة حدّان يجب حمايته منهما صراحةً:\n• Queue Overflow: محاولة استدعاء enqueue(x) عندما يكون الطابور ممتلئاً تماماً (size == capacity) — مثل امتلاء طابور طلبات الخادم أو مخزن الصوت.\n• Queue Underflow: محاولة استدعاء dequeue() أو front() بينما الطابور فارغ (size == 0) — لا يوجد أي عنصر في المقدمة لخدمته!\n\nفحص الحالتين قبل التنفيذ يحمي النظام من الانهيار المفاجئ أو فقدان الطلبات بصمت.',
    explanationEn:
      'Every bounded Queue enforces two explicit boundary guards:\n• Queue Overflow: calling enqueue(x) when size == capacity (e.g., a saturated server request queue or audio buffer).\n• Queue Underflow: calling dequeue() or front() when size == 0 — nothing sits at Front to serve!\n\nChecking both limits upfront prevents crashes and silent request drops.',
    keyPointAr: 'ممتلئ (size == cap) + enqueue() = Overflow  |  فارغ (size == 0) + dequeue() = Underflow.',
    keyPointEn: 'Full (size == cap) + enqueue() = Overflow | Empty (size == 0) + dequeue() = Underflow.',
    tryGoalAr: 'جرّب تشغيل زر إثارة Underflow أو Overflow لمشاهدة الحارس يحميك.',
    tryGoalEn: 'Trigger both Underflow and Overflow guards to see boundary protection in action.',
    visualizerType: 'queue-edge',
    checkpointId: 2,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'حدود الأمان',
        titleEn: 'Boundary Safety',
        textAr: 'للطابور الثابت حدّان: فارغ (Underflow) وممتلئ (Overflow).',
        textEn: 'A bounded Queue has two limits: empty (Underflow) and full (Overflow).',
      },
      {
        target: 'viz-stage',
        mood: 'diagnose',
        simoAction: { type: 'trigger_overflow' },
        titleAr: 'حالة Queue Overflow',
        titleEn: 'Queue Overflow',
        textAr: 'املأ الطابور وحاول الإضافة مجدداً — الحارس يرفض الكتابة خارج السعة!',
        textEn: 'Adding past capacity triggers Overflow — the guard protects RAM!',
      },
      {
        target: 'viz-stage',
        mood: 'thinking',
        simoAction: { type: 'trigger_underflow' },
        titleAr: 'حالة Queue Underflow',
        titleEn: 'Queue Underflow',
        textAr: 'الإخراج من طابور فارغ يسبّب Underflow — لذلك نستخدم is_empty() دائماً!',
        textEn: 'Dequeuing when empty triggers Underflow — always guard with is_empty()!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب وأجب!',
        titleEn: 'Try & Answer!',
        textAr: 'اختبر الحالتين ثم أجب عن سؤال التحقق أسفل الشرح.',
        textEn: 'Trigger a boundary check yourself, then complete the Quick Check!',
      },
    ],
  },

  // ---- Internal Organization: memory (07..11) ----
  {
    id: 'queue-memory-layout',
    num: '07',
    _stage: 'memory',
    iconKey: 'memory',
    titleAr: 'الطابور الخطي في الذاكرة ومشكلة الانزياح',
    titleEn: 'Linear Array Queue & False Overflow',
    summaryAr: 'شاهد في الرام كيف تتحرك front لليمين وتترك خانات فارغة ضائعة (False Overflow).',
    summaryEn: 'Watch Front drift right in RAM, stranding free slots behind it (False Overflow).',
    explanationAr:
      'انظر ماذا يحدث لو بنينا الطابور بمصفوفة خطية سعتها 5 خانات [0..4] بدون التفاف:\n1) نضيف 5 عناصر: تصبح الخانات [0..4] ممتلئة (front = 0, rear = 4).\n2) نخرج عنصرين عبر dequeue(): يتحرّك front → 2، فتفرغ الخانتان [0] و [1] تماماً!\n3) الآن نحاول enqueue(99): يصل rear إلى نهاية المصفوفة [4] فيرفض الطابور الإضافة… رغم وجود خانتين فارغتين فعلياً!\n\nهذه الظاهرة تُسمّى False Overflow (امتلاء كاذب). وإذا حاولنا إزاحة كل العناصر لليسار في كل مرة، نخسر سرعة O(1) ونهبط إلى O(n)!',
    explanationEn:
      'Watch what breaks in a naive 5-slot linear array [0..4]:\n1) Enqueue 5 items: slots [0..4] fill up (front = 0, rear = 4).\n2) Dequeue 2 items: front drifts right to 2, leaving slots [0] and [1] completely free!\n3) Try enqueue(99): rear is trapped at the end [4], so the queue rejects inserts even though 2 slots sit empty!\n\nThat wasted capacity is called False Overflow — and shifting everything back left costs slow O(n) every time.',
    keyPointAr: 'False Overflow: الخانات [0] و [1] فارغة خلف front = 2، لكن rear عالق عند النهاية!',
    keyPointEn: 'False Overflow: slots [0] and [1] sit free behind front = 2, yet rear is stuck at the wall!',
    tryGoalAr: 'نفّذ enqueue ثم dequeue مرتين ثم enqueue لترى مشكلة False Overflow.',
    tryGoalEn: 'Enqueue, dequeue twice, then enqueue to witness False Overflow in RAM.',
    visualizerType: 'queue-memory-linear',
    tutorialSteps: [
      {
        target: 'ram-strip',
        mood: 'idle',
        titleAr: 'الطابور الخطي في RAM',
        titleEn: 'Linear Queue in RAM',
        textAr: 'الخلايا متجاورة في الذاكرة بعناوين متسلسلة Base + i × 4.',
        textEn: 'Slots sit contiguously at Base + i × 4.',
      },
      {
        target: 'ram-strip',
        mood: 'predict',
        simoAction: [
          { type: 'dequeue', delayMs: 0 },
          { type: 'dequeue', delayMs: 450 },
        ],
        titleAr: 'لاحظ الخانات المهجورة!',
        titleEn: 'Stranded Empty Slots',
        textAr: 'أخرجنا عنصرين من Front — انظر كيف أصبحت الخانتان [0] و [1] فارغتين خلف المؤشر!',
        textEn: 'Dequeued two items — slots [0] and [1] are now free yet stranded behind Front!',
      },
      {
        target: 'ram-strip',
        mood: 'diagnose',
        simoAction: { type: 'enqueue', value: 99 },
        titleAr: 'مأزق False Overflow!',
        titleEn: 'False Overflow!',
        textAr: 'عندما يصل rear للنهاية، يعجز الطابور الخطي عن استخدام [0] و [1]!',
        textEn: 'Once rear hits the end, a linear queue cannot reuse [0] or [1]!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'جرّب enqueue و dequeue أو انقر «تغيير Base» لترى تغيّر العناوين!',
        textEn: 'Test enqueue/dequeue or shift the Base address to inspect RAM slots!',
      },
    ],
  },
  {
    id: 'queue-memory-circular',
    num: '08',
    _stage: 'memory',
    iconKey: 'refresh',
    titleAr: 'الطابور الدائري ومعادلة Modulo (%)',
    titleEn: 'Circular Buffer & Modulo Wrap-Around',
    summaryAr: 'الحل العبقري: لفّ المؤشرات عبر (index + 1) % capacity في زمن O(1).',
    summaryEn: 'The elegant fix: wrap pointers via (index + 1) % capacity in strict O(1).',
    explanationAr:
      'الحل العبقري لمشكلة False Overflow هو معاملة المصفوفة الخطية كـ «ساعة حائط»!\n• مثلما يعود عقرب الساعة بعد 12 مباشرةً إلى 1، يعود المؤشر بعد آخر خانة مباشرةً إلى [0] باستخدام باقي القسمة Modulo (%):\n  next = (index + 1) % capacity\n• مثال بالأرقام (سعة 5 خانات [0..4]): إذا كان rear = 4 والخانة [0] فارغة، فإن:\n  (4 + 1) % 5 = 0!\n\nبذلك نعيد استخدام كل خانة فارغة في خطوة واحدة O(1) بلا أي إزاحة للعناصر — وتبقى الذاكرة متجاورة وسريعة للـ Cache!',
    explanationEn:
      'The Circular Queue solves False Overflow by treating a flat RAM array like a clock face!\n• Just as a clock rolls from 12 straight back to 1, pointers wrap from the last index straight back to [0] using modulo (%):\n  next = (index + 1) % capacity\n• Concrete example (capacity 5, indices [0..4]): when rear = 4 and slot [0] is free:\n  (4 + 1) % 5 = 0!\n\nEvery freed slot gets reused instantly in strict O(1) with zero shifting and great cache locality.',
    keyPointAr: 'مثل عقرب الساعة (12 → 1): في مصفوفة سعتها 5، (4 + 1) % 5 يعيدك فوراً إلى الخانة [0]!',
    keyPointEn: 'Like a clock face (12 -> 1): with capacity 5, (4 + 1) % 5 wraps straight back to slot [0]!',
    tryGoalAr: 'أخرج عنصراً من المقدمة ثم أضف عنصراً جديداً لتشاهده يلتف إلى الفهرس [0]!',
    tryGoalEn: 'Dequeue from Front, then enqueue a new value to watch it wrap into slot [0]!',
    visualizerType: 'queue-memory-circular',
    checkpointId: 3,
    tutorialSteps: [
      {
        target: 'ram-strip',
        mood: 'idle',
        titleAr: 'حلقة في الذاكرة',
        titleEn: 'A Ring in RAM',
        textAr: 'تبقى المصفوفة خطية في الرام، لكننا نربط نهايتها ببدايتها باستخدام %!',
        textEn: 'RAM stays linear, while modulo (%) connects the last index right back to 0!',
      },
      {
        target: 'ram-strip',
        mood: 'predict',
        simoAction: { type: 'dequeue' },
        titleAr: 'نفرّغ الخانة [0]',
        titleEn: 'Free Slot [0]',
        textAr: 'تحرّك front إلى [1] وأصبحت الخانة [0] جاهزة لإعادة الاستخدام.',
        textEn: 'front moved to [1], opening slot [0] for instant reuse.',
      },
      {
        target: 'ram-strip',
        mood: 'verified',
        simoAction: { type: 'enqueue', value: 77 },
        titleAr: 'شاهد الالتفاف!',
        titleEn: 'Watch the Wrap-Around!',
        textAr: 'التفّ rear عبر (4 + 1) % 5 = 0 وكتب 77 في الخانة [0] في زمن O(1)!',
        textEn: 'rear wrapped via (4 + 1) % 5 = 0 and placed 77 into slot [0] in O(1)!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'نفّذ enqueue و dequeue وتابع عداد Modulo، ثم أجب عن سؤال التحقق!',
        textEn: 'Run enqueue/dequeue to trace modulo live, then solve the Quick Check!',
      },
    ],
  },
  {
    id: 'queue-memory-dequeue',
    num: '09',
    _stage: 'memory',
    iconKey: 'broom',
    titleAr: 'الحذف الكسول ومشكلة Loitering في الطابور',
    titleEn: 'Lazy Deletion & Loitering in Queues',
    summaryAr: 'تحريك front فقط يترك المرجع القديم عالقاً في RAM — نظّفه إلى None!',
    summaryEn: 'Advancing front alone leaves stale references lingering — clear slots to None!',
    explanationAr:
      'عند تنفيذ dequeue() في مصفوفة دائرية، الترتيب الصحيح للسطور الثلاثة جوهري جداً:\n1) val = _data[front]  (نحفظ القيمة أولاً)\n2) _data[front] = None  (نمسح المرجع القديم لمنع Object Loitering)\n3) front = (front + 1) % cap  (نقدّم المؤشر أخيراً)\n\nلماذا نمسح الخانة قبل تحريك front؟\nلو حرّكت front أولاً، ثم كتبت _data[front] = None، فستمسح العنصر التالي في الصف بالخطأ بدلاً من العنصر المحذوف!',
    explanationEn:
      'Inside dequeue(), the exact order of these 3 lines prevents subtle bugs AND memory leaks:\n1) val = _data[front]           (capture the value first)\n2) _data[front] = None          (clear the reference to stop Object Loitering)\n3) front = (front + 1) % cap    (advance front last)\n\nWhy clear BEFORE advancing front?\nIf you move front first and then assign _data[front] = None, you accidentally erase the NEXT active item waiting in line instead of the removed one!',
    keyPointAr: 'احفظ القيمة ← صفّر إلى None ← حرّك front بـ Modulo! (التبديل يمسح العنصر التالي خطأً!)',
    keyPointEn: 'Save val -> clear to None -> wrap front! (Reversing lines 2 & 3 wipes the next live item!)',
    tryGoalAr: 'نفّذ dequeue لتشاهد الشبح LAZY، ثم اضغط "تنظيف Loitering".',
    tryGoalEn: 'Run dequeue to spot the LAZY ghost, then click Clear Loitering.',
    visualizerType: 'queue-memory-lazy',
    tutorialSteps: [
      {
        target: 'ram-strip',
        mood: 'idle',
        titleAr: 'ماذا بقي في الخانة القديمة؟',
        titleEn: 'What Stays Behind?',
        textAr: 'عندما نخرج عنصراً من Front، هل تختفي بايتاته من الرام تلقائياً؟',
        textEn: 'When we dequeue an item, do its bytes vanish from RAM automatically?',
      },
      {
        target: 'ram-strip',
        mood: 'diagnose',
        simoAction: { type: 'dequeue' },
        titleAr: 'شبح LAZY في الذاكرة!',
        titleEn: 'LAZY Ghost Reference',
        textAr: 'انظر! الخانة السابقة تحمل القيمة كشبح LAZY لأننا حرّكنا front فقط!',
        textEn: 'Look! The old slot still holds a LAZY ghost because only front moved!',
      },
      {
        target: 'ram-strip',
        mood: 'verified',
        simoAction: { type: 'clear_loitering' },
        titleAr: 'تنظيف None يمنع التسريب',
        titleEn: 'Clearing to None Fixes It',
        textAr: 'الآن مسحنا الخانة إلى None ليتمكن جامع القمامة من تحرير الذاكرة فوراً!',
        textEn: 'Cleared the vacated slots to None so the Garbage Collector can reclaim RAM!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بنفسك!',
        titleEn: 'Try It Yourself!',
        textAr: 'نفّذ dequeue ثم نظّف الخانات العالقة وشاهد الرام تصبح نظيفة.',
        textEn: 'Dequeue an item and clear lingering references to inspect clean RAM.',
      },
    ],
  },
  {
    id: 'queue-memory-front',
    num: '10',
    _stage: 'memory',
    iconKey: 'sliders',
    titleAr: 'عدادات الرام: front() مقابل dequeue()',
    titleEn: 'RAM Counters: front() vs. dequeue()',
    summaryAr: 'قارن مباشرة عدد القراءات والكتابات في الذاكرة بين المعاينة والحذف.',
    summaryEn: 'Compare RAM Read vs. Write counters live between peeking and dequeuing.',
    explanationAr:
      'قارن مباشرةً ماذا يلمس كل أمر في RAM:\n• front(): قراءة بحتة لخلية _data[front] ← Reads +1 و Writes +0! (مثالية للفحص المتكرر بدون آثار جانبية.)\n• dequeue(): تقرأ القيمة، تمسح الخانة إلى None، وتحدّث front و size ← Reads +1 و Writes +1+!\n\nلاحظ أن العمليتين تبقيان O(1) — الفرق هو أن front() لا تعدّل أي بايت في الذاكرة.',
    explanationEn:
      'Compare exact memory traffic directly:\n• front(): pure read of _data[front] -> Reads +1, Writes +0 (safe for repeated lookahead with zero mutation).\n• dequeue(): reads the item, clears the slot to None, and updates front & size -> Reads +1, Writes +1+!\n\nBoth execute in strict O(1) — the difference is zero memory mutation vs. mutating state.',
    keyPointAr: 'front() = Reads +1 / Writes 0  |  dequeue() = Reads +1 / Writes +1 مع تحديث front.',
    keyPointEn: 'front() = Reads +1 / Writes 0 | dequeue() = Reads +1 / Writes +1 updating front.',
    tryGoalAr: 'اضغط front() ثم dequeue() وراقب عدّادَي RAM Reads و RAM Writes.',
    tryGoalEn: 'Click front() then dequeue() and compare the RAM Read/Write counters.',
    visualizerType: 'queue-memory-front',
    tutorialSteps: [
      {
        target: 'ram-counters',
        mood: 'idle',
        titleAr: 'راقب عدّادَي الرام هنا',
        titleEn: 'Watch the RAM Counters',
        textAr: 'سنقارن أثر front() مقابل dequeue() على القراءات والكتابات الفعلية.',
        textEn: 'We will compare the exact Read/Write impact of front() vs. dequeue().',
      },
      {
        target: 'ram-counters',
        mood: 'predict',
        simoAction: { type: 'front' },
        titleAr: 'front() = قراءة فقط',
        titleEn: 'front() = Read Only',
        textAr: 'زاد Reads بمقدار +1 وبقي Writes دون تغيير لأننا لم نمسّ شيئاً في الرام!',
        textEn: 'Reads jumped by +1 while Writes stayed unchanged — zero mutation!',
      },
      {
        target: 'ram-counters',
        mood: 'verified',
        simoAction: { type: 'dequeue' },
        titleAr: 'dequeue() = قراءة + كتابة',
        titleEn: 'dequeue() = Read + Write',
        textAr: 'الآن ارتفع Writes أيضاً لأننا حدّثنا الخانة والمؤشر front.',
        textEn: 'Now Writes incremented too because we cleared the slot and updated front.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب المقارنة بنفسك!',
        titleEn: 'Compare Yourself!',
        textAr: 'اضغط front() و dequeue() وتابع كل عملية على العدّادات.',
        textEn: 'Click front() and dequeue() to watch the counters respond.',
      },
    ],
  },
  {
    id: 'queue-memory-growth',
    num: '11',
    _stage: 'memory',
    iconKey: 'cpu',
    titleAr: 'التوسيع 2× مقابل القائمة المترابطة (Linked Queue)',
    titleEn: 'Dynamic Circular Resize vs. Linked Queue',
    summaryAr: 'كيف تُفكّ الحلقة عند التوسيع 2× ومتى نختار عُقد Heap بـ head و tail؟',
    summaryEn: 'Watch circular unrolling during 2x resize and compare against Linked Heap nodes.',
    explanationAr:
      'عندما تمتلئ المصفوفة الدائرية، لماذا لا نستطيع نسخ الخانات مباشرةً [0..cap-1] إلى المصفوفة الجديدة ذات السعة 2×؟\n• تخيّل أن الطابور ملفوف! قد يكون الترتيب الفيزيائي [50, 60, 30, 40] مع front = 2 (أي الأقدم هو 30!). لو نسخت خاماً إلى مصفوفة 2×، سيختلط ترتيب FIFO وتنكسر العدالة!\n• الحل هو «فكّ الحلقة» (Unrolling): ننسخ بالترتيب المنطقي باستخدام (front + k) % cap إلى الفهارس [0, 1, 2, ...] ثم نضبط front = 0.\n• أما LinkedQueue فتستخدم عُقد Heap مع مؤشرَي head (للحذف) و tail (للإضافة) — زمن O(1) مضمون في أسوأ حالة بلا أي نسخ!',
    explanationEn:
      'Why can’t we blindly copy raw slots [0..cap-1] when doubling a full Circular Queue?\n• Because a wrapped ring is NOT sorted from index 0! Physical RAM might hold [50, 60, 30, 40] with front = 2 (oldest item is 30!). Raw copying into a 2× buffer scrambles FIFO order!\n• Instead we unroll logically: new_arr[k] = old[(front + k) % cap], then reset front = 0.\n• By contrast, LinkedQueue chains Heap nodes with head (Front) and tail (Rear) pointers — guaranteeing strict worst-case O(1) with zero resize copies!',
    keyPointAr: 'النسخ الخام يكسر الحلقة الملفوفة — يجب فكّ العناصر عبر (front + k) % cap إلى new_arr[k]!',
    keyPointEn: 'Raw copying breaks wrapped rings — unroll logically via old[(front + k) % cap] -> new_arr[k]!',
    tryGoalAr: 'ادفع عناصر حتى تتوسّع الحلقة 2×، ثم بدّل إلى Linked Queue لمشاهدة عُقد الـ Heap.',
    tryGoalEn: 'Enqueue until the ring doubles 2x, then switch to Linked Queue to inspect Heap nodes.',
    visualizerType: 'queue-memory-growth',
    showComparisonTable: true,
    tutorialSteps: [
      {
        target: 'ram-strip',
        mood: 'idle',
        titleAr: 'توسيع الحلقة 2×',
        titleEn: '2x Ring Unroll Resize',
        textAr: 'عند امتلاء المصفوفة الدائرية، نحجز كتلة 2× ونفكّ العناصر بدءاً من Front إلى الفهرس 0.',
        textEn: 'When full, we allocate a 2x block and unroll items starting from Front to index 0.',
      },
      {
        target: 'ram-strip',
        mood: 'predict',
        simoAction: { type: 'enqueue', value: 88 },
        titleAr: 'إضافة عنصر لتوسيع الذاكرة',
        titleEn: 'Trigger Buffer Growth',
        textAr: 'راقب إعادة الترتيب النظيفة في الذاكرة عند الوصول للسعة القصوى!',
        textEn: 'Watch the clean logical layout when capacity expands!',
      },
      {
        target: 'impl-switch',
        mood: 'verified',
        simoAction: { type: 'switch_impl', value: 'linked' },
        titleAr: 'التحول إلى Linked Queue',
        titleEn: 'Switch to Linked Queue',
        textAr: 'هنا لا توجد مصفوفة ولا نسخ: head يشير لـ Front و tail يشير لـ Rear في الـ Heap!',
        textEn: 'Zero array, zero copies: head tracks Front and tail tracks Rear on the Heap!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'بدّل بين Circular Array و Linked List وقارن المقايضات في الجدول أدناه!',
        textEn: 'Toggle between Circular Array and Linked List and inspect the trade-off table!',
      },
    ],
  },

  // ---- Internal Organization: code (12..15) ----
  {
    id: 'queue-code-class',
    num: '12',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'بناء كلاس ArrayQueue (الحلقة الدائرية)',
    titleEn: 'Building ArrayQueue (Circular Class)',
    summaryAr: 'هيّئ _data و _front و _size لبدء طابور دائري احترافي في Python.',
    summaryEn: 'Initialize _data, _front, and _size for an O(1) circular Queue in Python.',
    explanationAr:
      'تجنّب الفخ الأشهر في Python: استخدام list.pop(0) لتنفيذ dequeue يكلف O(n) في كل مرة لأن بايثون تزيح كل العناصر المتبقية!\n• نبني هنا ArrayQueue دائرية بـ 3 حقول فقط:\n  - self._data = [None] * capacity (مصفوفة ثابتة)\n  - self._front = 0 (مكان أقدم عنصر)\n  - self._size = 0 (عدد العناصر النشطة)\n• ومن هذه الثلاثة نجد مكان الإدراج فوراً بلا حاجة لمؤشر rear منفصل: avail = (self._front + self._size) % len(self._data).',
    explanationEn:
      'Avoid Python’s #1 Queue performance trap: list.pop(0) shifts every remaining item in slow O(n)!\n• Build a true O(1) circular ArrayQueue using just 3 fields:\n  - self._data = [None] * capacity\n  - self._front = 0\n  - self._size = 0\n• From those three values, the next insert slot computes instantly without even storing rear:\n  avail = (self._front + self._size) % len(self._data).',
    keyPointAr: 'ثلاثة حقول فقط (_data و _front و _size) تمنحك طابوراً دائرياً سريعاً O(1) بلا list.pop(0)!',
    keyPointEn: 'Just 3 fields (_data, _front, _size) deliver a true O(1) circular Queue — no list.pop(0)!',
    tryGoalAr: 'شغّل الكلاس وشاهد عناصر الطابور الحي تُرسم من Front إلى Rear.',
    tryGoalEn: 'Run the class and watch the live Queue render in Front -> Rear order.',
    visualizerType: 'code-builder',
    builderKey: 'queue-code-class',
    showListRef: false,
    tutorialSteps: [
      {
        target: 'code-line',
        line: 2,
        lineEnd: 5,
        mood: 'idle',
        titleAr: 'ثلاثة حقول فقط!',
        titleEn: 'Three Clean Fields',
        textAr: 'نخزّن المصفوفة _data ومؤشر البداية _front وعدد العناصر النشطة _size.',
        textEn: 'We store backing array _data, start index _front, and active count _size.',
      },
      {
        target: 'code-line',
        line: 7,
        lineEnd: 11,
        mood: 'predict',
        titleAr: 'دالتا __len__ و is_empty',
        titleEn: '__len__ & is_empty',
        textAr: 'كلا الدالتين تقرآن _size فقط في زمن O(1) فوري.',
        textEn: 'Both read _size directly in instant O(1) time.',
      },
      {
        target: 'code-line',
        line: 13,
        lineEnd: 16,
        mood: 'thinking',
        titleAr: 'حساب موقع Rear بـ Modulo',
        titleEn: 'Modulo Rear Index',
        textAr: 'نحسب avail = (self._front + self._size) % len(self._data) لنكتب بدون إزاحة!',
        textEn: 'Compute avail = (self._front + self._size) % len(self._data) to write with zero shifting!',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الكلاس!',
        titleEn: 'Run the Class!',
        textAr: 'اضغط «تشغيل الكود» وشاهد عناصر الطابور تتحرّك في المحاكي الحي!',
        textEn: 'Click Run Code to trace your circular Queue live!',
      },
    ],
  },
  {
    id: 'queue-code-ops',
    num: '13',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'كتابة enqueue() و dequeue() بالحماية الدائرية',
    titleEn: 'Safe enqueue() & dequeue() with Guards',
    summaryAr: 'نفّذ حراس Overflow و Underflow مع تنظيف None لمنع Loitering.',
    summaryEn: 'Add Overflow/Underflow guards and None cleanup to prevent Loitering.',
    explanationAr:
      'الآن نحصّن عمليتَي الإضافة والإخراج:\n• enqueue(x): تفحص self._size == len(self._data) لرفع OverflowError، ثم تكتب في الخانة الدائرية avail وتزيد _size.\n• dequeue(): تفحص is_empty() لرفع IndexError، تحفظ القيمة في val، تصفّر الخانة إلى None لمنع Loitering، تلفّ _front بعملية %، ثم تنقص _size.\n\nجرّب إزالة # عن السطر 34 (# q.enqueue(60)) لتختبر حارس Overflow حياً!',
    explanationEn:
      'Now we harden both mutating operations with boundary guards:\n• enqueue(x): checks self._size == len(self._data) -> raises OverflowError, writes at circular slot avail, increments _size.\n• dequeue(): checks is_empty() -> raises IndexError, saves val, clears slot to None (no Loitering!), wraps _front with %, decrements _size.\n\nTry uncommenting line 34 (# q.enqueue(60)) to trigger the Overflow guard live!',
    keyPointAr: 'لا تنسَ الترتيب في dequeue(): احفظ val ← صفّر None ← لفّ _front بـ % ← أنقص _size!',
    keyPointEn: 'Remember dequeue() order: save val -> clear None -> wrap _front with % -> decrement _size!',
    tryGoalAr: 'شغّل الكود ثم أزل # عن سطر Overflow أو Underflow لتختبر الخطأ الحدودي.',
    tryGoalEn: 'Run the code, then uncomment an Overflow or Underflow line to test the guard.',
    visualizerType: 'code-builder',
    builderKey: 'queue-code-ops',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 10,
        lineEnd: 15,
        mood: 'predict',
        titleAr: 'حارس Overflow في enqueue',
        titleEn: 'Overflow Guard in enqueue',
        textAr: 'إذا وصل _size إلى طول _data نرفع OverflowError فوراً قبل الكتابة.',
        textEn: 'When _size reaches len(_data), raise OverflowError before writing.',
      },
      {
        target: 'code-line',
        line: 17,
        lineEnd: 24,
        mood: 'diagnose',
        titleAr: 'حارس Underflow وتنظيف None',
        titleEn: 'Underflow Guard & None Clear',
        textAr: 'نقرأ القيمة، نضع None لمنع Loitering، ثم نلف _front بالباقي %!',
        textEn: 'Save the item, clear slot to None, then wrap _front using modulo %!',
      },
      {
        target: 'code-line',
        line: 26,
        lineEnd: 34,
        mood: 'thinking',
        titleAr: 'اختبر الالتفاف والحدود',
        titleEn: 'Test Wrap & Boundaries',
        textAr: 'شاهد كيف نُفرّغ خانتين ثم نضيف 40 و 50 فتلتفّ إلى الخانة [0] — أزل # من السطر 34 لاختبار Overflow!',
        textEn: 'Watch two dequeues then 40 & 50 wrap back into [0] — uncomment line 34 to test Overflow!',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الكود الآن!',
        titleEn: 'Run It Now!',
        textAr: 'اضغط «تشغيل الكود» وتتبع كل عملية enqueue و dequeue على المحاكي!',
        textEn: 'Click Run Code to step through every enqueue and dequeue!',
      },
    ],
  },
  {
    id: 'queue-code-complete',
    num: '14',
    _stage: 'code',
    iconKey: 'layers',
    titleAr: 'الكلاس الكامل ArrayQueue (5 عمليات)',
    titleEn: 'Complete 5-Method ArrayQueue',
    summaryAr: 'اجمع enqueue و dequeue و front و is_empty و __len__ في كلاس واحد جاهز.',
    summaryEn: 'Combine enqueue, dequeue, front, is_empty, and __len__ into one clean class.',
    explanationAr:
      'هنا يجتمع الطابور الدائري كاملاً بخمس عمليات قياسية كلها O(1):\nenqueue(x) و dequeue() و front() و is_empty() و __len__().\n• قارن أثناء التتبّع بين s = q.front() (يقرأ Job-1 ويبقى الطول 3) وبين q.dequeue() (يخرج Job-1 وينخفض الطول إلى 2 مع تنظيف None).',
    explanationEn:
      'Here is the complete 5-method circular ArrayQueue — all in strict O(1):\nenqueue(x), dequeue(), front(), is_empty(), and __len__().\n• During the trace, contrast q.front() (reads Job-1, size stays 3) against q.dequeue() (removes Job-1, clears to None, size drops to 2).',
    keyPointAr: 'جميع العمليات الخمس تحقق O(1) حقيقية بفضل الحساب الدائري (%).',
    keyPointEn: 'All five operations execute in genuine O(1) time via modulo wrap-around.',
    tryGoalAr: 'شغّل الكلاس الكامل وتنقّل في الخط الزمني لمقارنة front() مع dequeue().',
    tryGoalEn: 'Run the complete class and step through the timeline comparing front() vs. dequeue().',
    visualizerType: 'code-builder',
    builderKey: 'queue-code-complete',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 13,
        lineEnd: 16,
        mood: 'idle',
        titleAr: 'معاينة front() الآمنة',
        titleEn: 'Read-Only front()',
        textAr: 'تحمي من الفراغ وتعيد self._data[self._front] دون تحريك المؤشر أو مسح الخانة.',
        textEn: 'Guards empty state and returns self._data[self._front] without mutating anything.',
      },
      {
        target: 'code-line',
        line: 18,
        lineEnd: 23,
        mood: 'predict',
        titleAr: 'الإضافة enqueue()',
        titleEn: 'Circular enqueue()',
        textAr: 'تحسب الخانة الدائرية وتضع العنصر في O(1).',
        textEn: 'Computes the circular slot and inserts in O(1).',
      },
      {
        target: 'code-line',
        line: 25,
        lineEnd: 32,
        mood: 'thinking',
        titleAr: 'الحذف dequeue()',
        titleEn: 'Circular dequeue()',
        textAr: 'تفرّغ المرجع إلى None وتلف _front بعملية % في O(1).',
        textEn: 'Clears the reference to None and wraps _front in O(1).',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الكلاس الكامل!',
        titleEn: 'Run the Full Class!',
        textAr: 'اضغط «تشغيل الكود» وشاهد الخط الزمني الكامل أمامك!',
        textEn: 'Click Run Code and trace the full timeline live!',
      },
    ],
  },
  {
    id: 'queue-code-challenge',
    num: '15',
    _stage: 'code',
    iconKey: 'trophy',
    titleAr: 'تحدي عملي: لعبة البطاطا الساخنة',
    titleEn: 'Challenge: Hot Potato Queue',
    summaryAr: 'اكتب دالة solve(text) لتدوير اللاعبين واجتز 7 اختبارات آلية باستخدام Queue.',
    summaryEn: 'Write solve(text) using FIFO rotations and pass all 7 automated test cases.',
    explanationAr:
      'حان وقت التطبيق! لعبة البطاطا الساخنة هي محاكاة مباشرة لجدولة Round-Robin:\n1) أدخل جميع اللاعبين إلى الطابور بـ enqueue(name).\n2) ما دام هناك أكثر من لاعب (size > 1):\n   • دوّر اللاعب الأمامي للخلف k مرات عبر سطر واحد ذكي: enqueue(dequeue()).\n   • ثم أقصِ من توقفت عنده الكرة بـ dequeue().\n3) بعد توقّف الحلقة، يبقى ناجٍ وحيد — أعده بـ dequeue()!\n\nانتبه لحالتين حدّيتين: k = 0 (لا تدوير، يُقصى Front فوراً) ولاعب واحد فقط (تتخطى الحلقة وتعيده مباشرة!).',
    explanationEn:
      'Time to apply FIFO! Hot Potato directly models Round-Robin CPU scheduling:\n1) Enqueue every player with enqueue(name).\n2) While more than one player remains (size > 1):\n   • Rotate Front to Rear k times in one clean idiom: enqueue(dequeue()).\n   • Eliminate whoever holds the potato via dequeue().\n3) Once 1 player remains, return them via dequeue()!\n\nEdge cases to watch: k = 0 (zero rotations — Front is eliminated immediately) and a solo player (loop skips and returns them!).',
    keyPointAr: 'التدوير في سطر واحد: enqueue(dequeue()) — وانتبه لحالة k = 0 ولاعب واحد!',
    keyPointEn: 'One-line FIFO rotation: enqueue(dequeue()) — watch edge cases k = 0 and 1 player!',
    tryGoalAr: 'أكمل دالة solve(text) واضغط "تقييم 7 اختبارات" لتنجح في كل الحالات.',
    tryGoalEn: 'Complete solve(text) and click Submit (7) to pass all automated test cases.',
    visualizerType: 'code-challenge',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 2,
        lineEnd: 7,
        mood: 'idle',
        titleAr: 'قراءة الأسماء و k',
        titleEn: 'Parse Names & k',
        textAr: 'نفصل النص عند "|" لاستخراج قائمة اللاعبين names وعدد التمريرات k.',
        textEn: 'Split input at "|" to extract the player list and pass count k.',
      },
      {
        target: 'code-line',
        line: 9,
        mood: 'predict',
        titleAr: 'الخطوة 1: أدخل اللاعبين',
        titleEn: 'Step 1: Enqueue Players',
        textAr: 'مرّ على كل name في names وأضفه إلى الطابور بـ enqueue(name).',
        textEn: 'Loop over every player and call enqueue(name).',
      },
      {
        target: 'code-line',
        line: 12,
        lineEnd: 16,
        mood: 'thinking',
        titleAr: 'الخطوة 2 و 3: التدوير والإقصاء',
        titleEn: 'Step 2 & 3: Rotate & Eliminate',
        textAr: 'نفّذ enqueue(dequeue()) عدد k مرات، ثم أقصِ المقدمة بـ dequeue() وأنقص size.',
        textEn: 'Run enqueue(dequeue()) k times, then call dequeue() to eliminate Front.',
      },
      {
        target: 'code-line',
        line: 18,
        lineEnd: 19,
        mood: 'diagnose',
        titleAr: 'الخطوة 4: أعد الفائز',
        titleEn: 'Step 4: Return Survivor',
        textAr: 'أعد اللاعب الوحيد المتبقي عبر dequeue() أو front().',
        textEn: 'Return the final remaining player via dequeue() or front().',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'اختبر حلّك!',
        titleEn: 'Test Your Solution!',
        textAr: 'اضغط «تشغيل الكود» أو «تقييم 7 اختبارات» وشاهد التدوير مباشرة!',
        textEn: 'Click Run Code or Submit (7) and watch the Queue rotate live!',
      },
    ],
  },
];

export const QUEUE_BUILDER_EXERCISES = {
  'queue-code-class': {
    goalAr: 'شغّل كلاس ArrayQueue لتشاهد الحساب الدائري _front و _size، ثم جرّب إضافة q.enqueue("D").',
    goalEn: 'Run class ArrayQueue to see _front and _size in action, then add q.enqueue("D").',
    starterCodeAr: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

# أنشئ كائن Queue جديد وأضف عناصر فيه
q = ArrayQueue(capacity=5)
q.enqueue("A")
q.enqueue("B")
q.enqueue("C")
# جرّب إضافة q.enqueue("D") هنا ثم اضغط تشغيل
print("Size:", len(q))
print("Is empty:", q.is_empty())
`,
    starterCodeEn: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

# Create a circular Queue and enqueue items
q = ArrayQueue(capacity=5)
q.enqueue("A")
q.enqueue("B")
q.enqueue("C")
# Try adding q.enqueue("D") here, then click Run Code
print("Size:", len(q))
print("Is empty:", q.is_empty())
`,
    starterCode: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

# Create a circular Queue and enqueue items
q = ArrayQueue(capacity=5)
q.enqueue("A")
q.enqueue("B")
q.enqueue("C")
# Try adding q.enqueue("D") here, then click Run Code
print("Size:", len(q))
print("Is empty:", q.is_empty())
`,
  },
  'queue-code-ops': {
    goalAr: 'شغّل الكلاس بسعة capacity=4 لتتبع الالتفاف الدائري، ثم أزل # لتجربة Overflow أو Underflow.',
    goalEn: 'Run with capacity=4 to trace wrap-around, then uncomment Overflow or Underflow tests.',
    starterCodeAr: `class ArrayQueue:
    def __init__(self, capacity=4):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

q = ArrayQueue(capacity=4)
q.enqueue(10)
q.enqueue(20)
q.enqueue(30)
print("Dequeued:", q.dequeue())
print("Dequeued:", q.dequeue())
q.enqueue(40)
q.enqueue(50)  # يلتفّ إلى الفهرس 0!
# q.enqueue(60)  # أزل # لتجربة Queue Overflow
print("Next:", q.dequeue())
`,
    starterCodeEn: `class ArrayQueue:
    def __init__(self, capacity=4):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

q = ArrayQueue(capacity=4)
q.enqueue(10)
q.enqueue(20)
q.enqueue(30)
print("Dequeued:", q.dequeue())
print("Dequeued:", q.dequeue())
q.enqueue(40)
q.enqueue(50)  # Wraps cleanly into index 0!
# q.enqueue(60)  # Uncomment to test Queue Overflow
print("Next:", q.dequeue())
`,
    starterCode: `class ArrayQueue:
    def __init__(self, capacity=4):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def is_empty(self):
        return self._size == 0

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

q = ArrayQueue(capacity=4)
q.enqueue(10)
q.enqueue(20)
q.enqueue(30)
print("Dequeued:", q.dequeue())
print("Dequeued:", q.dequeue())
q.enqueue(40)
q.enqueue(50)  # Wraps cleanly into index 0!
# q.enqueue(60)  # Uncomment to test Queue Overflow
print("Next:", q.dequeue())
`,
  },
  'queue-code-complete': {
    goalAr: 'شغّل الكلاس الكامل (5 عمليات) وقارن في الخط الزمني بين front() و dequeue().',
    goalEn: 'Run the complete 5-method ArrayQueue and compare front() vs. dequeue() in the timeline.',
    starterCodeAr: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def front(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: nothing at front!")
        return self._data[self._front]

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

# قارن بين front (قراءة فقط) و dequeue (إخراج)
q = ArrayQueue()
q.enqueue("Job-1")
q.enqueue("Job-2")
q.enqueue("Job-3")
print("Front (read-only):", q.front(), "| Size:", len(q))
print("Dequeue (removes):", q.dequeue(), "| Size:", len(q))
print("New front:", q.front())
print("Is empty?", q.is_empty())
`,
    starterCodeEn: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def front(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: nothing at front!")
        return self._data[self._front]

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

# Compare read-only front() against mutating dequeue()
q = ArrayQueue()
q.enqueue("Job-1")
q.enqueue("Job-2")
q.enqueue("Job-3")
print("Front (read-only):", q.front(), "| Size:", len(q))
print("Dequeue (removes):", q.dequeue(), "| Size:", len(q))
print("New front:", q.front())
print("Is empty?", q.is_empty())
`,
    starterCode: `class ArrayQueue:
    def __init__(self, capacity=5):
        self._data = [None] * capacity
        self._front = 0
        self._size = 0

    def __len__(self):
        return self._size

    def is_empty(self):
        return self._size == 0

    def front(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: nothing at front!")
        return self._data[self._front]

    def enqueue(self, x):
        if self._size == len(self._data):
            raise OverflowError("Queue Overflow: buffer is full!")
        avail = (self._front + self._size) % len(self._data)
        self._data[avail] = x
        self._size += 1

    def dequeue(self):
        if self.is_empty():
            raise IndexError("Queue Underflow: queue is empty!")
        val = self._data[self._front]
        self._data[self._front] = None
        self._front = (self._front + 1) % len(self._data)
        self._size -= 1
        return val

# Compare read-only front() against mutating dequeue()
q = ArrayQueue()
q.enqueue("Job-1")
q.enqueue("Job-2")
q.enqueue("Job-3")
print("Front (read-only):", q.front(), "| Size:", len(q))
print("Dequeue (removes):", q.dequeue(), "| Size:", len(q))
print("New front:", q.front())
print("Is empty?", q.is_empty())
`,
  },
};
