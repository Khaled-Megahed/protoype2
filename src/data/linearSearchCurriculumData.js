/**
 * 8 Atomic Linear Search Algorithm Lessons
 * Internally organized as Intuition & Trade-offs (01-05) -> Python Code & Challenge (06-08).
 * `_stage` is strictly internal metadata and MUST NEVER be rendered to the user.
 * No textbook/author citations are shown in the UI.
 */

export const LS_COMPLEXITY_ROWS = [
  {
    op: 'Best Case',
    fnAr: 'الهدف موجود في أول خانة (i = 0) — مقارنة واحدة فقط!',
    fnEn: 'Target sits at index 0 — just 1 comparison!',
    time: 'O(1)',
  },
  {
    op: 'Average Case',
    fnAr: 'العثور على الهدف في المنتصف تقريباً (n / 2 مقارنة)',
    fnEn: 'Target found halfway on average (n / 2 comparisons)',
    time: 'O(n)',
  },
  {
    op: 'Worst Case',
    fnAr: 'الهدف عند آخر خانة أو غير موجود (فحص جميع العناصر n)',
    fnEn: 'Target at the last slot or missing (all n items checked)',
    time: 'O(n)',
  },
  {
    op: 'Space Complexity',
    fnAr: 'متغير فهرس واحد فقط (i) بدون أي مصفوفات إضافية',
    fnEn: 'Only a single index variable (i), zero extra arrays',
    time: 'O(1)',
  },
  {
    op: 'Precondition',
    fnAr: 'لا يشترط أي ترتيب! يعمل على المصفوفات غير المرتّبة مباشرةً',
    fnEn: 'None — works directly on unsorted data!',
    time: 'None',
  },
];

export const LS_MICRO_CHECKPOINTS = {
  1: {
    id: 'lsmc-1',
    questionAr:
      'التوقف المبكر (Early Exit): في المصفوفة [14, 7, 29, 3, 18, 25] نبحث عن الرقم 7. بعد كم مقارنة يتوقف البحث الخطي؟',
    questionEn:
      'Early Exit: Searching for 7 in [14, 7, 29, 3, 18, 25], how many comparisons does Linear Search perform?',
    options: [
      { id: 'a', ar: 'مقارنة واحدة (عند i = 0)', en: '1 comparison (at i = 0)' },
      { id: 'b', ar: 'مقارنتان فقط (i = 0 ثم i = 1) ويتوقف فوراً!', en: '2 comparisons (i = 0 then i = 1) and stops immediately!' },
      { id: 'c', ar: '6 مقارنات لأن الحلقة تمر دائماً على كل العناصر', en: '6 comparisons because loops always finish all items' },
    ],
    correctId: 'b',
    explainAr:
      'صحيح! بمجرد أن نجد arr[1] == 7 نعيد الفهرس 1 فوراً (Early Exit) ولا نضيع الوقت في فحص [29, 3, 18, 25].',
    explainEn:
      'Exact! As soon as arr[1] == 7 matches, we return 1 immediately (Early Exit) without scanning the remaining items.',
  },
  2: {
    id: 'lsmc-2',
    questionAr:
      'تحليل الأداء: متى يكون البحث الخطي O(n) فعلاً في أسوأ حالة (Worst Case)؟',
    questionEn:
      'Complexity check: When does Linear Search hit its worst case O(n)?',
    options: [
      { id: 'a', ar: 'عندما يكون الهدف في الفهرس الأول [0]', en: 'When the target sits at index [0]' },
      { id: 'b', ar: 'عندما تكون المصفوفة غير مرتّبة والهدف في [1]', en: 'When the array is unsorted and target is at [1]' },
      { id: 'c', ar: 'عندما يكون الهدف في آخر خانة أو غير موجود إطلاقاً', en: 'When the target is at the last slot or absent entirely' },
    ],
    correctId: 'c',
    explainAr:
      'ممتاز! عندما يختفي الهدف أو يجلس في آخر خانة، يُجبر البحث الخطي على فحص كل العناصر n من البداية للنهاية.',
    explainEn:
      'Spot on! When the target is missing or sits at the very end, Linear Search must inspect all n elements.',
  },
};

export const LS_TRACE_PRESETS = [
  {
    id: 'found-mid',
    labelAr: 'إيجاد هدف في المنتصف',
    labelEn: 'Found in Middle',
    descAr: 'البحث عن 18 في [14, 7, 29, 3, 18, 25]',
    descEn: 'Search for 18 in [14, 7, 29, 3, 18, 25]',
    array: [14, 7, 29, 3, 18, 25],
    target: 18,
    steps: [
      { index: 0, actionAr: 'arr[0] = 14 != 18 ← ننتقل إلى i = 1', actionEn: 'arr[0] = 14 != 18 -> move to i = 1' },
      { index: 1, actionAr: 'arr[1] = 7 != 18 ← ننتقل إلى i = 2', actionEn: 'arr[1] = 7 != 18 -> move to i = 2' },
      { index: 2, actionAr: 'arr[2] = 29 != 18 ← ننتقل إلى i = 3', actionEn: 'arr[2] = 29 != 18 -> move to i = 3' },
      { index: 3, actionAr: 'arr[3] = 3 != 18 ← ننتقل إلى i = 4', actionEn: 'arr[3] = 3 != 18 -> move to i = 4' },
      { index: 4, found: true, actionAr: 'arr[4] = 18 == 18 ← وجدناه! نعيد 4 فوراً.', actionEn: 'arr[4] = 18 == 18 -> Found! Return 4.' },
    ],
  },
  {
    id: 'first-duplicate',
    labelAr: 'أول ظهور لقيمة مكررة',
    labelEn: 'First Duplicate',
    descAr: 'أول فهرس للقيمة 5 في [9, 5, 12, 5, 3, 5]',
    descEn: 'First index of 5 in [9, 5, 12, 5, 3, 5]',
    array: [9, 5, 12, 5, 3, 5],
    target: 5,
    steps: [
      { index: 0, actionAr: 'arr[0] = 9 != 5 ← نكمل إلى i = 1', actionEn: 'arr[0] = 9 != 5 -> continue to i = 1' },
      { index: 1, found: true, actionAr: 'arr[1] = 5 == 5 ← نعيد أول ظهور [1] ونتوقف!', actionEn: 'arr[1] = 5 == 5 -> Return first index [1]!' },
    ],
  },
  {
    id: 'not-found',
    labelAr: 'عنصر غير موجود (-1)',
    labelEn: 'Missing Target (-1)',
    descAr: 'البحث عن 99 في [10, 20, 30, 40]',
    descEn: 'Search for 99 in [10, 20, 30, 40]',
    array: [10, 20, 30, 40],
    target: 99,
    steps: [
      { index: 0, actionAr: 'arr[0] = 10 != 99', actionEn: 'arr[0] = 10 != 99' },
      { index: 1, actionAr: 'arr[1] = 20 != 99', actionEn: 'arr[1] = 20 != 99' },
      { index: 2, actionAr: 'arr[2] = 30 != 99', actionEn: 'arr[2] = 30 != 99' },
      { index: 3, notFound: true, actionAr: 'arr[3] = 40 != 99 ← انتهت القائمة، نعيد -1.', actionEn: 'arr[3] = 40 != 99 -> End reached, return -1.' },
    ],
  },
];

export const LS_ROADMAP_TUTORIAL_STEPS = [
  {
    target: 'roadmap-active',
    mood: 'idle',
    titleAr: 'رحلة البحث الخطي',
    titleEn: 'Linear Search Journey',
    textAr: '8 دروس مركّزة: ابدأ من الفحص التسلسلي وميزة البيانات غير المرتّبة حتى كود Python وتحدي O(n)!',
    textEn: '8 focused lessons: from sequential scanning and unsorted strength to Python code and an O(n) challenge!',
  },
  {
    target: 'roadmap-progress',
    mood: 'predict',
    titleAr: 'تمهيد للبحث الثنائي',
    titleEn: 'Bridge to Binary Search',
    textAr: 'إتقان البحث الخطي سيجعلك تفهم تماماً لماذا نحتاج للبحث الثنائي بعده!',
    textEn: 'Mastering Linear Search makes the leap to Binary Search crystal clear!',
  },
  {
    target: 'simo-chat-fab',
    mood: 'thinking',
    titleAr: 'اسأل سيمو دائماً',
    titleEn: 'Ask Simo Anytime',
    textAr: 'افتح المحادثة لأشرح لك أي خطوة وأحرّك المصفوفة أمامك مباشرة.',
    textEn: 'Open chat anytime and I will walk through the scan live!',
  },
];

export const LS_SUB_LESSONS = [
  // ---- Internal Organization: intuition (01..05) ----
  {
    id: 'ls-what-is',
    num: '01',
    _stage: 'intuition',
    iconKey: 'search',
    titleAr: 'ما هو البحث الخطي؟ (الفحص التسلسلي)',
    titleEn: 'What is Linear Search?',
    summaryAr: 'أبسط خوارزمية بحث: نفحص العناصر واحداً تلو الآخر من البداية إلى النهاية.',
    summaryEn: 'The simplest search: inspect elements one by one from start to finish.',
    explanationAr:
      'البحث الخطي (Linear Search) يشبه البحث عن كتاب مفقود على رف غير مرتّب: تبدأ من أول خانة [0] وتتحقق من كل عنصر بالترتيب حتى تجد الهدف أو تصل للنهاية.\n• تتبّع المثال [14, 7, 29, 3, 18, 25] بحثاً عن 18:\n  - i=0: 14 != 18  →  i=1: 7 != 18  →  i=2: 29 != 18  →  i=3: 3 != 18\n  - i=4: 18 == 18 ← وجدناه بعد 5 مقارنات فقط ونعيد الفهرس 4!\n• إذا انتهت القائمة دون مطابقة، نعيد القيمة -1 كإشارة «غير موجود».',
    explanationEn:
      'Linear Search works like checking books on an unsorted shelf: start at [0] and compare each slot left to right until you hit a match or reach the end.\n• Trace [14, 7, 29, 3, 18, 25] searching for 18:\n  - i=0: 14 != 18 -> i=1: 7 != 18 -> i=2: 29 != 18 -> i=3: 3 != 18\n  - i=4: 18 == 18 -> Found on the 5th check! Return index 4.\n• If the loop finishes with zero match, return -1 to signal "not found".',
    keyPointAr: 'يفحص بالتتابع من [0] نحو النهاية — يتوقف ويعيد i عند التطابق، أو -1 إذا غاب الهدف.',
    keyPointEn: 'Scans left to right from [0] — returns i on match, or -1 if absent.',
    tryGoalAr: 'اضغط «افحص التالي» عدة مرات حتى تعثر على الهدف 18.',
    tryGoalEn: 'Click Check Next step by step until you locate target 18.',
    visualizerType: 'ls-intro',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'نبدأ من الخانة الأولى',
        titleEn: 'Start at Index 0',
        textAr: 'لدينا قائمة أرقام ونبحث عن 18. سيقف المؤشر i عند أول خانة ثم يتحرك خطوةً خطوة!',
        textEn: 'We are looking for 18. Pointer i starts at [0] and walks right one slot at a time!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'step_next' },
        titleAr: 'خطوة واحدة فقط',
        titleEn: 'One Step Forward',
        textAr: 'فحصنا أول خانة ولم تطابق الهدف — ننتقل تلقائياً للخانة التالية!',
        textEn: 'Checked the first slot — no match, so advance to the next slot!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بنفسك!',
        titleEn: 'Your Turn!',
        textAr: 'اضغط «افحص التالي» حتى تجد الهدف 18 وتلاحظ عدد المقارنات!',
        textEn: 'Click Check Next until you hit 18 and see the comparison count!',
      },
    ],
  },
  {
    id: 'ls-unsorted-strength',
    num: '02',
    _stage: 'intuition',
    iconKey: 'sliders',
    titleAr: 'نقطة القوة الكبرى: يعمل بدون ترتيب!',
    titleEn: 'Superpower: Works on Unsorted Data',
    summaryAr: 'بعكس الخوارزميات السريعة، لا يشترط البحث الخطي أي ترتيب مسبق للبيانات.',
    summaryEn: 'Unlike faster search algorithms, Linear Search requires zero sorting.',
    explanationAr:
      'لأن البحث الخطي لا يتخطى أي عنصر أبداً ولا يفترض ترتيباً مسبقاً، فهو ينجح بنسبة 100% حتى لو كانت البيانات مبعثرة تماماً!\n• متى يتفوّق البحث الخطي على البحث الثنائي؟\n  عندما تبحث مرّة واحدة فقط في قائمة غير مرتّبة! لأن ترتيب القائمة أولاً يكلّف O(n log n) ثم البحث الثنائي O(log n) — بينما البحث الخطي المباشر يكلّف O(n) فقط ويوفر وقت الترتيب كاملاً!',
    explanationEn:
      'Because Linear Search never skips elements and makes zero order assumptions, it works 100% reliably on completely shuffled lists!\n• When does Linear Search actually beat Binary Search?\n  For a single lookup on unsorted data! Sorting first costs O(n log n) before Binary Search even begins — whereas scanning straight through linearly finishes in O(n) with zero sorting overhead!',
    keyPointAr: 'بحث واحد على بيانات غير مرتّبة؟ الخطي O(n) أسرع من «الترتيب + الثنائي» O(n log n)!',
    keyPointEn: 'One lookup on unsorted data? Linear O(n) beats Sort + Binary O(n log n)!',
    tryGoalAr: 'اضغط «خلط المصفوفة» ثم شغّل البحث الخطي لترى أنه يعثر على الهدف دائماً.',
    tryGoalEn: 'Click Shuffle Array and run Linear Search to confirm it always succeeds.',
    visualizerType: 'ls-unsorted',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'بيانات مبعثرة تماماً',
        titleEn: 'Completely Shuffled Data',
        textAr: 'المصفوفة غير مرتّبة، لكن البحث الخطي لا يشترط أي ترتيب مسبق!',
        textEn: 'The array is unsorted, and Linear Search has zero sorting precondition!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'shuffle' },
        titleAr: 'بعثرنا العناصر عشوائياً',
        titleEn: 'Shuffled Randomly',
        textAr: 'الآن تغيّرت أماكن كل الأرقام — لنجرّب البحث الخطي عليها مباشرة!',
        textEn: 'Every element just moved randomly — let’s scan it directly!',
      },
      {
        target: 'viz-stage',
        mood: 'verified',
        simoAction: { type: 'run_scan' },
        titleAr: 'يعثر عليه في كل مرة!',
        titleEn: 'Finds It Every Time!',
        textAr: 'يمرّ على كل خانة بالترتيب حتى يصطاد الهدف بدقة مضمونة 100%!',
        textEn: 'Checks every slot in order until it hits the exact match — 100% reliable!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'اختبر بنفسك!',
        titleEn: 'Test It Yourself!',
        textAr: 'اضغط «خلط المصفوفة» مجدداً ثم أعد البحث لتتأكد أنه لا يفشل أبداً!',
        textEn: 'Click Shuffle Array again and re-run to prove it never misses!',
      },
    ],
  },
  {
    id: 'ls-early-exit',
    num: '03',
    _stage: 'intuition',
    iconKey: 'zap',
    titleAr: 'التوقف المبكر: أفضل حالة مقابل أسوأ حالة',
    titleEn: 'Early Exit: Best vs. Worst Case',
    summaryAr: 'بمجرد إيجاد الهدف نتوقف فوراً — موقع الهدف يحدّد عدد المقارنات!',
    summaryEn: 'Stop the instant you match — target position determines comparisons!',
    explanationAr:
      'موقع الهدف وحده يغيّر عدد المقارنات جذرياً:\n• أفضل حالة (Best Case — O(1)): الهدف في أول خانة [0] ← مقارنة واحدة فقط (1 check) ثم توقف مبكر!\n• أسوأ حالة (Worst Case — O(n)): الهدف في آخر خانة أو مفقود تماماً ← نفحص كل العناصر الستة (6 checks)!\n\nلماذا يهمّنا التوقف المبكر؟ بدون return i داخل الحلقة، سيستمر الكود في فحص بقية المصفوفة بلا أي فائدة!',
    explanationEn:
      'Target position alone dramatically swings comparison counts:\n• Best Case (O(1)): target sits at [0] -> just 1 check and immediate early exit!\n• Worst Case (O(n)): target is last or missing -> scans all 6 slots (6 checks)!\n\nWhy early exit matters: without returning immediately on a match, the loop wastes work scanning slots you no longer need.',
    keyPointAr: 'أفضل حالة = 1 مقارنة (عند [0])  |  أسوأ حالة = n مقارنة (في النهاية أو مفقود)!',
    keyPointEn: 'Best Case = 1 check (at [0]) | Worst Case = n checks (last slot or missing)!',
    tryGoalAr: 'جرّب حالتين مختلفتين (مثلاً أول خانة ثم عنصر مفقود)، بعدها أجب عن سؤال التحقق.',
    tryGoalEn: 'Compare at least two cases (e.g., First Item and Missing), then answer the Quick Check.',
    visualizerType: 'ls-early-exit',
    checkpointId: 1,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'أين يختبئ الهدف؟',
        titleEn: 'Where Is the Target?',
        textAr: 'شاهد كيف يقفز عدد المقارنات من 1 إلى فحص القائمة كاملة حسب موقع الهدف!',
        textEn: 'Watch checks swing from 1 to the full array based strictly on target position!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'select_case', value: 'first' },
        titleAr: 'أفضل حالة: أول خانة [0]',
        titleEn: 'Best Case: Index [0]',
        textAr: 'الهدف في البداية تماماً — لنشغّل الفحص ونرى التوقف المبكر!',
        textEn: 'Target sits right at [0] — let’s run early exit!',
      },
      {
        target: 'viz-stage',
        mood: 'verified',
        simoAction: { type: 'run_scan' },
        titleAr: 'مقارنة واحدة فقط!',
        titleEn: 'Just 1 Comparison!',
        textAr: 'توقّف فوراً عند i = 0! الآن جرّب حالة «مفقود» لترى أسوأ حالة.',
        textEn: 'Exited instantly at i = 0! Now test Missing for Worst Case.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب «مفقود» وأجب!',
        titleEn: 'Test Missing & Answer!',
        textAr: 'اختر «مفقود» وشغّل الفحص لتقارن 1 ضد 6، ثم أجب عن سؤال التحقق بالأسفل.',
        textEn: 'Pick Missing and run to compare 1 vs 6 checks, then answer the Quick Check.',
      },
    ],
  },
  {
    id: 'ls-complexity',
    num: '04',
    _stage: 'intuition',
    iconKey: 'activity',
    titleAr: 'التعقيد الزمني O(n): متى يصبح البحث الخطي بطيئاً؟',
    titleEn: 'O(n) Scaling: When Linear Search Slows Down',
    summaryAr: 'عند مضاعفة البيانات يتضاعف الوقت — شاهد التكلفة عند مليون عنصر!',
    summaryEn: 'Double the data, double the work — inspect the cost at 1,000,000 items!',
    explanationAr:
      'مع 10 عناصر يبدو البحث الخطي فورياً — لكن مع 1,000,000 عنصر، تحتاج أسوأ حالة إلى 1,000,000 مقارنة!\n• لماذا نكتب متوسط الحالة n / 2 بصيغة O(n) وليس O(n/2)؟\n  لأن Big-O يهتم بشكل النمو فقط ويحذف الثوابت مثل 1/2: إذا ضاعفت حجم البيانات n مرتين، تتضاعف الخطوات مرتين دائماً (سواء n أم n/2)!\n\nهذا السقف الزمني هو بالضبط الدافع لاختراع البحث الثنائي في المسار التالي (مليون عنصر في 20 خطوة فقط!).',
    explanationEn:
      'On 10 items Linear Search feels instant — on 1,000,000 items, worst case requires 1,000,000 comparisons!\n• Why do we write Average Case (n / 2) as O(n) instead of O(n/2)?\n  Because Big-O tracks growth shape and drops constant multipliers like 1/2: double n and work still doubles!\n\nThis exact scaling ceiling motivates Binary Search next — slashing 1,000,000 checks down to just 20!',
    keyPointAr: 'مضاعفة n تضاعف العمل مباشرةً (والثابت 1/2 يُحذف في Big-O) ← تمهيد مثالي للبحث الثنائي!',
    keyPointEn: 'Doubling n doubles work (constants like 1/2 drop in Big-O) -> hello Binary Search!',
    tryGoalAr: 'جرّب حجمين مختلفين (مثل 1,000 و 1,000,000) ثم أجب عن سؤال التحقق.',
    tryGoalEn: 'Test at least two sizes (e.g., 1,000 and 1,000,000), then solve the Quick Check.',
    visualizerType: 'ls-complexity',
    showApiTable: true,
    checkpointId: 2,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'النمو الخطي O(n)',
        titleEn: 'Linear Growth O(n)',
        textAr: 'كلما كبرت القائمة زاد عدد المقارنات بنفس النسبة بالضبط!',
        textEn: 'Every time the array grows, comparisons grow proportionally!',
      },
      {
        target: 'viz-stage',
        mood: 'diagnose',
        simoAction: { type: 'set_n', value: 1000000 },
        titleAr: 'مليون عنصر = مليون فحص!',
        titleEn: '1,000,000 Items = 1,000,000 Checks!',
        textAr: 'هذا هو القيد الحقيقي الذي سيجعلنا نتحمّس للبحث الثنائي في المسار التالي!',
        textEn: 'This bottleneck sets up why Binary Search is so exciting next!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'استكشف الجدول وأجب!',
        titleEn: 'Explore & Check!',
        textAr: 'جرّب الأحجام المختلفة وراجع جدول التعقيد، ثم أجب عن السؤال.',
        textEn: 'Compare sizes, inspect the table, and complete the Quick Check.',
      },
    ],
  },
  {
    id: 'ls-variants',
    num: '05',
    _stage: 'intuition',
    iconKey: 'git-branch',
    titleAr: 'تنويعات عملية: البحث عن الكل وأكبر قيمة',
    titleEn: 'Variants: Find All & Find Maximum',
    summaryAr: 'متى لا نتوقف مبكراً؟ عند جمع كل المطابقات أو إيجاد أكبر عنصر.',
    summaryEn: 'When do we skip early exit? Collecting all matches or finding the max.',
    explanationAr:
      'نفس حلقة الفحص الخطي تخدم مهاماً مختلفة — الفرق فقط هو: هل نتوقف مبكراً أم نكمل للنهاية؟\n• Find First (أول تطابق): يتوقف عند المطابقة الأولى ← أفضل حالة O(1).\n• Find All (جمع كل الظهورات): لا يمكنه التوقف مبكراً لأن القيمة قد تتكرر لاحقاً ← دائماً O(n)!\n• Find Max (أكبر قيمة): لا يمكنه التوقف مبكراً لأن أكبر رقم قد يختبئ في آخر خانة ← دائماً O(n)!',
    explanationEn:
      'The exact same loop solves several everyday problems — the key difference is whether early exit is allowed:\n• Find First: stops on first match -> Best Case O(1).\n• Find All: must finish scanning in case more duplicates appear later -> ALWAYS O(n)!\n• Find Max: must finish scanning in case the largest value sits last -> ALWAYS O(n)!',
    keyPointAr: 'Find First يملك O(1) أفضل حالة، أما Find All و Find Max فدائماً O(n) لأنهما يمرّان على كل عنصر!',
    keyPointEn: 'Find First can exit in O(1); Find All & Find Max are ALWAYS O(n)!',
    tryGoalAr: 'جرّب تشغيل الوضعين («إيجاد الكل» و«أكبر عنصر») لملاحظة الفرق عن التوقف المبكر.',
    tryGoalEn: 'Run both Find All and Find Max modes to contrast with early exit.',
    visualizerType: 'ls-variants',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'نفس الحلقة لمهام متعددة',
        titleEn: 'One Loop, Multiple Uses',
        textAr: 'هنا لا نستطيع التوقف مبكراً لأننا يجب أن نتفحص كل عنصر لضمان الدقة!',
        textEn: 'Here we cannot exit early because every single element can change the answer!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'run_scan' },
        titleAr: 'شاهد المسح الكامل',
        titleEn: 'Watch the Full Scan',
        textAr: 'لاحظ أن المؤشر i يواصل حتى آخر خانة دون break!',
        textEn: 'Notice pointer i scans all the way to the end with zero break!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب الوضع الآخر!',
        titleEn: 'Try the Other Mode!',
        textAr: 'بدّل بين «إيجاد كل الظهورات» و«إيجاد أكبر قيمة» وشغّل الفحص مجدداً.',
        textEn: 'Switch between Find All and Find Max and run the scan again!',
      },
    ],
  },

  // ---- Internal Organization: code (06..08) ----
  {
    id: 'ls-code-loop',
    num: '06',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'كتابة حلقة البحث الخطي في Python',
    titleEn: 'Code: Sequential for Loop',
    summaryAr: 'اكتب حلقة for i in range(len(arr)) وشاهد الفحص يتحرك على المصفوفة حياً.',
    summaryEn: 'Write a for loop scan in Python and watch pointer i move live.',
    explanationAr:
      'نكتب حلقة for i in range(len(arr)) تمرّ بالفهارس من 0 إلى len(arr) - 1.\n• نجهّز found = -1 قبل الحلقة كقيمة افتراضية إذا لم نعثر على الهدف.\n• عند تحقق arr[i] == target نحفظ found = i ونخرج فوراً عبر break لتنفيذ التوقف المبكر.\n\nشغّل الكود وتابع السطر 11 (print("Result index:", found)) في النهاية!',
    explanationEn:
      'Loop for i in range(len(arr)) walks every index from 0 through len(arr) - 1.\n• Initialize found = -1 before the loop as the default when missing.\n• When arr[i] == target, save found = i and break immediately for early exit.\n\nRun the code and trace all the way to line 11 (print("Result index:", found))!',
    keyPointAr: 'احفظ found = -1 قبل الحلقة، وضع break بعد إيجاد الهدف لمنع المقارنات الضائعة.',
    keyPointEn: 'Set found = -1 before looping, and break on match to avoid wasted checks.',
    tryGoalAr: 'شغّل الكود لمشاهدة حركة المؤشر i خطوة بخطوة على المصفوفة.',
    tryGoalEn: 'Run Code to trace index i live across the array stage.',
    visualizerType: 'code-builder',
    builderKey: 'ls-code-loop',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 1,
        lineEnd: 3,
        mood: 'idle',
        titleAr: 'المصفوفة والهدف',
        titleEn: 'Array & Target',
        textAr: 'نجهّز قائمة غير مرتّبة، والهدف 18، ومتغير found = -1 كقيمة افتراضية.',
        textEn: 'Prepare an unsorted list, target 18, and default found = -1.',
      },
      {
        target: 'code-line',
        line: 5,
        lineEnd: 9,
        mood: 'predict',
        titleAr: 'الفحص والتوقف المبكر',
        titleEn: 'Scan & Early Exit',
        textAr: 'نفحص arr[i] == target بالترتيب، وبمجرد المطابقة نحفظ i وننفّذ break!',
        textEn: 'Check arr[i] == target in order, save i and break immediately on match!',
      },
      {
        target: 'code-line',
        line: 11,
        mood: 'thinking',
        titleAr: 'طباعة النتيجة النهائية',
        titleEn: 'Print Final Index',
        textAr: 'تُطبع القيمة i إذا وُجد الهدف، أو -1 إذا انتهت الحلقة دون نجاح.',
        textEn: 'Prints index i if found, or -1 if the loop ended without a match.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل وتتبع حياً!',
        titleEn: 'Run & Trace Live!',
        textAr: 'اضغط «تشغيل الكود» وشاهد المؤشر i يتنقل بين العناصر على المسرح!',
        textEn: 'Click Run Code and watch pointer i animate across the array!',
      },
    ],
  },
  {
    id: 'ls-code-function',
    num: '07',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'دالة كاملة linear_search(arr, target)',
    titleEn: 'Code: Full linear_search Function',
    summaryAr: 'نظّم الكود داخل دالة قابلة لإعادة الاستخدام تعيد الفهرس أو -1.',
    summaryEn: 'Wrap the scan in a reusable function returning index or -1.',
    explanationAr:
      'داخل الدالة تصبح الكتابة أنظف: نعيد return i مباشرةً عند التطابق بدلاً من found و break.\n\nأشهر خطأ للمبتدئين على الإطلاق:\nوضع else: return -1 داخل الحلقة! إذا فعلت ذلك، فبمجرد ألا يطابق العنصر الأول arr[0] ستُنهي الدالة عملها وتعيد -1 فوراً دون فحص بقية العناصر! يجب أن تبقى return -1 خارج الحلقة بمحاذاة for.',
    explanationEn:
      'Inside a function, return i replaces both found and break cleanly.\n\nThe #1 beginner Linear Search bug:\nWriting else: return -1 INSIDE the loop! That exits immediately on i = 0 whenever the first item does not match — never even checking arr[1..n-1]! Keep return -1 outside the loop, aligned directly with for.',
    keyPointAr: 'خطأ قاتل شائع: وضع else: return -1 داخل الحلقة ينهي الدالة عند i = 0 فوراً!',
    keyPointEn: '#1 beginner bug: else: return -1 inside the loop exits wrongly at i = 0!',
    tryGoalAr: 'شغّل الدالة وجرّب استدعاءها بقيمة موجودة وأخرى مفقودة.',
    tryGoalEn: 'Run the function to verify both a found match and a missing -1 case.',
    visualizerType: 'code-builder',
    builderKey: 'ls-code-function',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 1,
        lineEnd: 4,
        mood: 'predict',
        titleAr: 'إرجاع فوري عند التطابق',
        titleEn: 'Immediate Return',
        textAr: 'إذا تطابق arr[i] == target نعيد i فوراً دون الحاجة لمتغير found.',
        textEn: 'Return i directly on a match — no extra flag variable needed.',
      },
      {
        target: 'code-line',
        line: 5,
        mood: 'diagnose',
        titleAr: 'احذر مكان return -1!',
        titleEn: 'Watch return -1 Placement!',
        textAr: 'return -1 بمحاذاة for (خارج الحلقة) — وضعها داخل else يقتل الدالة عند i = 0!',
        textEn: 'return -1 sits outside the loop — putting it in else exits wrongly at i = 0!',
      },
      {
        target: 'code-line',
        line: 7,
        lineEnd: 9,
        mood: 'thinking',
        titleAr: 'اختبار موجود ومفقود',
        titleEn: 'Test Found & Missing',
        textAr: 'نستدعي الدالة على 15 (يعيد الفهرس 3) ثم 99 (يفحص الكل ويعيد -1).',
        textEn: 'Test both 15 (returns index 3) and 99 (scans everything, returns -1).',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الدالة!',
        titleEn: 'Run the Function!',
        textAr: 'اضغط «تشغيل الكود» وشاهد الفحص الكامل لـ 15 و 99!',
        textEn: 'Click Run Code to trace searching for 15 and 99!',
      },
    ],
  },
  {
    id: 'ls-code-challenge',
    num: '08',
    _stage: 'code',
    iconKey: 'trophy',
    titleAr: 'تحدي عملي: البحث الخطي (7 اختبارات)',
    titleEn: 'Challenge: Linear Search (7 Tests)',
    summaryAr: 'أكمل solve(text) واجتز 7 اختبارات شاملة تشمل التكرارات والقائمة الفارغة.',
    summaryEn: 'Implement solve(text) passing 7 tests including duplicates and empty lists.',
    explanationAr:
      'أكمل دالة solve(text) لتجتاز 7 اختبارات شاملة بدون استخدام list.index():\n1) تعمل على القوائم غير المرتّبة مباشرةً.\n2) تعيد أول فهرس مطابق عند وجود قيم مكرّرة.\n3) تعيد -1 للقيمة المفقودة أو القائمة الفارغة [].\n\nتذكّر: لا تضع else: return -1 داخل الحلقة — ضع return -1 خارج الحلقة بمحاذاة for!',
    explanationEn:
      'Complete solve(text) to pass all 7 tests without list.index():\n1) Works directly on unsorted arrays.\n2) Returns the first matching index on duplicates.\n3) Returns -1 for missing targets or empty lists [].\n\nWatch out: keep return -1 outside the for loop — never inside an else branch!',
    keyPointAr: 'حلقة for تفحص الكل، return i فور التطابق، و return -1 خارج الحلقة في النهاية.',
    keyPointEn: 'Scan with for, return i on first match, and return -1 outside the loop.',
    tryGoalAr: 'أكمل الدالة واضغط «تقييم 7 اختبارات» لتفتح مسار البحث الثنائي بثقة!',
    tryGoalEn: 'Complete solve(text) and click Submit (7) to prove O(n) mastery!',
    visualizerType: 'code-challenge',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 6,
        lineEnd: 9,
        mood: 'predict',
        titleAr: 'اكتب شرط التطابق',
        titleEn: 'Write the Match Check',
        textAr: 'داخل حلقة for تحقّق من nums[i] == target ثم أعد i فوراً.',
        textEn: 'Inside the for loop, check nums[i] == target and return i immediately.',
      },
      {
        target: 'code-line',
        line: 11,
        lineEnd: 12,
        mood: 'thinking',
        titleAr: 'إرجاع -1 خارج الحلقة',
        titleEn: 'Return -1 Outside Loop',
        textAr: 'إذا انتهت الحلقة دون إيجاد الهدف نُرجع -1 تلقائياً.',
        textEn: 'If the loop completes with no match, return -1 cleanly.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'قيّم حلّك!',
        titleEn: 'Submit Your Solution!',
        textAr: 'اضغط «تقييم 7 اختبارات» وشاهد التقييم الحي لجميع الحالات!',
        textEn: 'Click Submit (7) to verify all 7 edge cases live!',
      },
    ],
  },
];

export const LS_BUILDER_EXERCISES = {
  'ls-code-loop': {
    goalAr: 'شغّل حلقة البحث الخطي وشاهد المؤشر i يفحص القائمة خطوة بخطوة.',
    goalEn: 'Run the Linear Search loop and watch pointer i scan step by step.',
    starterCodeAr: `arr = [14, 7, 29, 3, 18, 25]
target = 18
found = -1

for i in range(len(arr)):
    print(f"Check i={i}: arr[{i}]={arr[i]}")
    if arr[i] == target:
        found = i
        break

print("Result index:", found)
`,
    starterCodeEn: `arr = [14, 7, 29, 3, 18, 25]
target = 18
found = -1

for i in range(len(arr)):
    print(f"Check i={i}: arr[{i}]={arr[i]}")
    if arr[i] == target:
        found = i
        break

print("Result index:", found)
`,
  },
  'ls-code-function': {
    goalAr: 'شغّل دالة linear_search(arr, target) وراقب الفرق بين وجود العنصر وغيابه.',
    goalEn: 'Run linear_search(arr, target) and compare found vs missing traces.',
    starterCodeAr: `def linear_search(arr, target):
    for i in range(len(arr)):
        if arr[i] == target:
            return i
    return -1

data = [22, 9, 41, 15, 7, 33]
print("Find 15:", linear_search(data, 15))
print("Find 99:", linear_search(data, 99))
`,
    starterCodeEn: `def linear_search(arr, target):
    for i in range(len(arr)):
        if arr[i] == target:
            return i
    return -1

data = [22, 9, 41, 15, 7, 33]
print("Find 15:", linear_search(data, 15))
print("Find 99:", linear_search(data, 99))
`,
  },
};
