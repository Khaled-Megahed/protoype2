/**
 * 12 Atomic Binary Search Algorithm Lessons
 * Internally organized as Intuition & Invariant (01-04) -> Edge Cases, Bugs & Complexity (05-08) -> Code & Challenge (09-12).
 * `_stage` is strictly internal metadata and MUST NEVER be rendered to the user.
 * No textbook/author citations are shown in the UI.
 */

export const BS_COMPLEXITY_ROWS = [
  {
    op: 'Best Case',
    fnAr: 'الهدف يقع مباشرة في أول منتصف (arr[mid] == target)',
    fnEn: 'Target sits right at the very first midpoint',
    time: 'O(1)',
  },
  {
    op: 'Average Case',
    fnAr: 'تقسيم النطاق للنصف في كل خطوة حتى العثور على الهدف',
    fnEn: 'Halving the search window repeatedly until match',
    time: 'O(log n)',
  },
  {
    op: 'Worst Case',
    fnAr: 'الهدف غائب أو عند آخر عنصر متبقٍ (⌊log₂ n⌋ + 1 مقارنة)',
    fnEn: 'Target absent or last item checked (⌊log₂ n⌋ + 1 steps)',
    time: 'O(log n)',
  },
  {
    op: 'Space (Iterative)',
    fnAr: 'ثلاثة مؤشرات فقط: low و mid و high بدون استدعاءات متداخلة',
    fnEn: 'Only three pointer variables: low, mid, and high',
    time: 'O(1)',
  },
  {
    op: 'Space (Recursive)',
    fnAr: 'عمق إطارات Call Stack يساوي عدد مرات التقسيم للنصف',
    fnEn: 'Call Stack depth equals number of halving calls',
    time: 'O(log n)',
  },
  {
    op: 'Precondition',
    fnAr: 'يجب أن تكون المصفوفة مرتّبة تصاعدياً قبل البحث',
    fnEn: 'Input array must be sorted before searching',
    time: 'Required',
  },
];

export const BS_MICRO_CHECKPOINTS = {
  1: {
    id: 'bsmc-1',
    questionAr:
      'قرار التنصيف: في المصفوفة المرتّبة [4, 9, 13, 18, 25, 31, 40] نبحث عن 31، وفحصنا mid = 3 حيث arr[3] = 18. أي تحديث صحيح؟',
    questionEn:
      'Halving decision: In sorted [4, 9, 13, 18, 25, 31, 40] searching for 31, we checked mid = 3 (arr[3] = 18). Which update is correct?',
    options: [
      { id: 'a', ar: 'high = mid - 1 (نبحث يساراً في [0..2])', en: 'high = mid - 1 (search left [0..2])' },
      { id: 'b', ar: 'low = mid + 1 (نبحث يميناً في [4..6])', en: 'low = mid + 1 (search right [4..6])' },
      { id: 'c', ar: 'نعيد -1 فوراً لأن 18 != 31', en: 'Return -1 immediately because 18 != 31' },
    ],
    correctId: 'b',
    explainAr:
      'صحيح! بما أن 31 أكبر من 18 والمصفوفة مرتّبة، فلا يمكن أن يوجد الهدف في [0..3]، لذا نرفع low = mid + 1.',
    explainEn:
      'Exact! Since 31 > 18 in a sorted array, [0..3] cannot hold the target, so we advance low = mid + 1.',
  },
  2: {
    id: 'bsmc-2',
    questionAr:
      'تحليل الأخطاء: لماذا يسبّب السطر low = mid (بدلاً من low = mid + 1) حلقة لا نهائية على المصفوفة [5, 9] عند البحث عن 9؟',
    questionEn:
      'Bug analysis: Why does low = mid (instead of low = mid + 1) cause an infinite loop on [5, 9] when searching for 9?',
    options: [
      { id: 'a', ar: 'لأن mid = (0 + 1) // 2 = 0، فيبقى low = 0 للأبد ولا تتقلّص النافذة!', en: 'Because mid = (0 + 1) // 2 = 0, so low stays 0 forever and the window never shrinks!' },
      { id: 'b', ar: 'لأن بايثون ترفض جمع low + high على مصفوفة من عنصرين', en: 'Because Python rejects low + high on 2-element arrays' },
      { id: 'c', ar: 'لأن العنصر 9 غير موجود في المصفوفة أصلاً', en: 'Because 9 is not in the array' },
    ],
    correctId: 'a',
    explainAr:
      'دقيق! لأن القسمة الصحيحة تقرّب للأسفل: (0+1)//2 = 0. إبقاء low = mid يجمّد النافذة عند [0..1] إلى ما لا نهاية!',
    explainEn:
      'Spot on! Integer floor division gives (0 + 1) // 2 = 0, so low = mid freezes [low..high] at [0..1] forever!',
  },
  3: {
    id: 'bsmc-3',
    questionAr:
      'البحث عن أول ظهور (Lower Bound): وجدنا arr[mid] == 4 في مصفوفة بها تكرارات. ماذا نفعل لضمان الوصول لأول فهرس؟',
    questionEn:
      'Lower Bound (first occurrence): We hit arr[mid] == 4 in an array with duplicates. What should we do next?',
    options: [
      { id: 'a', ar: 'نعيد mid فوراً ونتوقف', en: 'Return mid immediately and stop' },
      { id: 'b', ar: 'نحفظ ans = mid ثم نكمّل يساراً عبر high = mid - 1', en: 'Save ans = mid and keep searching left via high = mid - 1' },
      { id: 'c', ar: 'ننتقل يميناً عبر low = mid + 1', en: 'Search right via low = mid + 1' },
    ],
    correctId: 'b',
    explainAr:
      'ممتاز! نسجّل ans = mid كأفضل مرشح حتى الآن، لكن نضيّق النافذة نحو اليسار (high = mid - 1) لنعرف إن كان هناك ظهور أبكر للـ 4!',
    explainEn:
      'Awesome! Recording ans = mid keeps our best match while high = mid - 1 checks if an earlier 4 exists to the left!',
  },
};

export const BS_TRACE_PRESETS = [
  {
    id: 'exact',
    labelAr: 'بحث دقيق (Exact Match)',
    labelEn: 'Exact Match',
    descAr: 'البحث عن 19 في [3, 7, 11, 15, 19, 22, 30]',
    descEn: 'Search for 19 in [3, 7, 11, 15, 19, 22, 30]',
    array: [3, 7, 11, 15, 19, 22, 30],
    target: 19,
    steps: [
      { low: 0, mid: 3, high: 6, actionAr: 'arr[3] = 15 < 19 ← ننتقل لليمين (low = 4)', actionEn: 'arr[3] = 15 < 19 -> go right (low = 4)' },
      { low: 4, mid: 5, high: 6, actionAr: 'arr[5] = 22 > 19 ← ننتقل لليسار (high = 4)', actionEn: 'arr[5] = 22 > 19 -> go left (high = 4)' },
      { low: 4, mid: 4, high: 4, found: true, actionAr: 'arr[4] = 19 == 19 ← وُجد الهدف عند [4]!', actionEn: 'arr[4] = 19 == 19 -> Found at [4]!' },
    ],
  },
  {
    id: 'first-occurrence',
    labelAr: 'أول ظهور (Lower Bound)',
    labelEn: 'First Occurrence',
    descAr: 'أول فهرس للقيمة 4 في [2, 4, 4, 4, 4, 7, 9]',
    descEn: 'First index of 4 in [2, 4, 4, 4, 4, 7, 9]',
    array: [2, 4, 4, 4, 4, 7, 9],
    target: 4,
    steps: [
      { low: 0, mid: 3, high: 6, actionAr: 'arr[3] = 4 ← نحفظ ans=3 ونبحث يساراً (high=2)', actionEn: 'arr[3] = 4 -> save ans=3, move left (high=2)' },
      { low: 0, mid: 1, high: 2, actionAr: 'arr[1] = 4 ← نحدّث ans=1 ونبحث يساراً (high=0)', actionEn: 'arr[1] = 4 -> update ans=1, move left (high=0)' },
      { low: 0, mid: 0, high: 0, found: true, actionAr: 'arr[0] = 2 < 4 ← نعود بأول ظهور ans = 1!', actionEn: 'arr[0] = 2 < 4 -> return first occurrence ans = 1!' },
    ],
  },
  {
    id: 'bad-version',
    labelAr: 'أول نسخة معطّلة',
    labelEn: 'First Bad Version',
    descAr: 'G = سليمة، B = معطّلة: [G, G, G, B, B, B, B]',
    descEn: 'G = good, B = bad: [G, G, G, B, B, B, B]',
    array: ['G', 'G', 'G', 'B', 'B', 'B', 'B'],
    target: 'B',
    steps: [
      { low: 0, mid: 3, high: 6, actionAr: 'الإصدار [3] معطّل (B) ← نحفظ ans=3 ونفحص اليسار', actionEn: 'v[3] is Bad -> save ans=3, check earlier versions' },
      { low: 0, mid: 1, high: 2, actionAr: 'الإصدار [1] سليم (G) ← نتحرّك يميناً (low=2)', actionEn: 'v[1] is Good -> move right (low=2)' },
      { low: 2, mid: 2, high: 2, found: true, actionAr: 'الإصدار [2] سليم (G) ← أول نسخة معطّلة هي [3]!', actionEn: 'v[2] is Good -> First Bad Version is [3]!' },
    ],
  },
];

export const BS_ROADMAP_TUTORIAL_STEPS = [
  {
    target: 'roadmap-active',
    mood: 'idle',
    titleAr: 'رحلة البحث الثنائي',
    titleEn: 'Binary Search Journey',
    textAr: '12 درساً متدرجاً: من فكرة التنصيف ومختبر الأخطاء حتى كود Python وتحدي O(log n)!',
    textEn: '12 focused lessons: from halving intuition and bug lab to real Python and an O(log n) challenge!',
  },
  {
    target: 'roadmap-progress',
    mood: 'predict',
    titleAr: 'تقدّمك المستقل',
    titleEn: 'Independent Progress',
    textAr: 'تقدّمك في البحث الثنائي يُحفظ منفصلاً عن مساري المكدس والطابور.',
    textEn: 'Your Binary Search progress is saved independently from Stack and Queue.',
  },
  {
    target: 'simo-chat-fab',
    mood: 'thinking',
    titleAr: 'اسأل سيمو دائماً',
    titleEn: 'Ask Simo Anytime',
    textAr: 'افتح المحادثة في الأسفل لأشرح لك أي خطوة وأحرّك المصفوفة أمامك!',
    textEn: 'Open chat anytime and I will explain and step through the array live!',
  },
];

export const BS_SUB_LESSONS = [
  // ---- Internal Organization: intuition (01..05) ----
  {
    id: 'bs-what-is',
    num: '01',
    _stage: 'intuition',
    iconKey: 'compass',
    titleAr: 'ما هو البحث الثنائي؟ (فكرة البدء من المنتصف)',
    titleEn: 'What is Binary Search? (The Midpoint Idea)',
    summaryAr: 'افتح المصفوفة المرتّبة من منتصفها مباشرةً وتخلّص من نصف الاحتمالات في خطوة واحدة.',
    summaryEn: 'Start right in the middle of a sorted list and throw away half the items per step.',
    explanationAr:
      'تخيّل أنك تبحث عن كلمة في قاموس ورقي أو صفحة في كتاب مرتّب — هل تبدأ من الصفحة 1؟ لا! تفتح المنتصف مباشرةً.\n• تتبّع المثال [5..94] (13 رقماً مرتّباً) بحثاً عن الهدف 70:\n  - أول منتصف: mid = 6 حيث arr[6] = 48 < 70.\n  - بما أن 70 أكبر من 48، فكل الخانات [0..6] (7 عناصر كاملة!) مستحيل أن تحوي 70 → نرميها دفعة واحدة!\n  - نواصل التنصيف داخل النصف الأيمن فقط حتى نجد 70 في خطوات معدودة!\n\nهذه الفكرة هي جوهر البحث الثنائي: كل مقارنة واحدة تقطع نصف مساحة البحث فوراً.',
    explanationEn:
      'Imagine opening a dictionary for a word — you never start on page 1, you open straight to the middle!\n• Concrete trace on 13 sorted items [5..94] searching for 70:\n  - First midpoint: mid = 6 where arr[6] = 48 < 70.\n  - Since 70 > 48, all 7 slots [0..6] cannot possibly hold 70 -> discard all 7 in ONE comparison!\n  - Repeat inside the right half until 70 lands in just a handful of steps!\n\nThat single halving rule IS Binary Search: cut the search space by 50% on every check.',
    keyPointAr: 'مثالنا الحي: مقارنة واحدة عند mid[6]=48 استبعدت 7 خانات كاملة دفعة واحدة!',
    keyPointEn: 'Live trace: one check at mid[6]=48 discarded 7 full slots instantly!',
    tryGoalAr: 'اضغط «افتح المنتصف (Check Middle)» حتى تصل إلى الهدف 70 وتلاحظ كم عنصراً استبعدنا!',
    tryGoalEn: 'Click Check Middle until you find 70 and see how many elements were eliminated!',
    visualizerType: 'bs-intro',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'لا نبدأ من البداية!',
        titleEn: 'Never Start at Index 0!',
        textAr: 'لدينا 13 رقماً مرتّباً ونبحث عن 70. في البحث الخطي كنا سنمشي من [0] — هنا نفتح المنتصف فوراً!',
        textEn: '13 sorted numbers, searching for 70. Instead of walking from [0], we open the middle first!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'check_mid' },
        titleAr: 'حذفنا نصف المصفوفة!',
        titleEn: 'Half Eliminated Instantly!',
        textAr: 'بمقارنة واحدة فقط تخلّصنا من 7 عناصر كاملة لأن المصفوفة مرتّبة!',
        textEn: 'One single comparison discarded 7 full slots because the list is sorted!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'أكمل حتى تجد 70!',
        titleEn: 'Find 70 Yourself!',
        textAr: 'اضغط «افتح المنتصف» مجدداً حتى تصل للهدف 70 في خطوات معدودة!',
        textEn: 'Click Check Middle again to reach 70 in just a few checks!',
      },
    ],
  },
  {
    id: 'bs-race',
    num: '02',
    _stage: 'intuition',
    iconKey: 'zap',
    titleAr: 'سباق السرعة: الخطي مقابل الثنائي',
    titleEn: 'Linear vs. Binary Race',
    summaryAr: 'بعد ما فهمت فكرة البحث الخطي وتنصيف المنتصف، شاهد السباق بينهما مباشرةً!',
    summaryEn: 'Now that you know both Linear scanning and midpoint halving, watch them race live!',
    explanationAr:
      'الآن بعد إتقانك للبحث الخطي في المسار السابق وفهمك لفكرة التنصيف في الدرس 01، لنضعهما في سباق مباشر!\n• البحث الخطي (المسار العلوي): يفحص خانةً خانة O(n) — لكنه يعمل حتى بدون ترتيب.\n• البحث الثنائي (المسار السفلي): يقفز للمنتصف ويرمي 50% من المصفوفة في كل خطوة O(log n) — لكنه يشترط أن تكون البيانات مرتّبة.\n\nشاهد فرق عدد المقارنات على نفس الهدف تماماً!',
    explanationEn:
      'Now that you mastered Linear Search in the previous track and saw midpoint halving in Lesson 01, watch them race side by side!\n• Linear Search (top lane): checks slot by slot in O(n) — works on unsorted data.\n• Binary Search (bottom lane): discards 50% per check in O(log n) — requires sorted data.\n\nCompare their exact comparison counts on the very same target!',
    keyPointAr: 'مقارنة واحدة في البحث الثنائي تحذف 50% من الاحتمالات دفعة واحدة.',
    keyPointEn: 'One comparison in Binary Search eliminates 50% of the search space.',
    tryGoalAr: 'شغّل السباق وشاهد عدد خطوات كل خوارزمية حتى الوصول للهدف.',
    tryGoalEn: 'Run the race and compare how many steps each algorithm takes to find the target.',
    visualizerType: 'bs-race',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'سباق الخوارزميتين',
        titleEn: 'Two Algorithms Race',
        textAr: 'المسار العلوي يفحص كل عنصر بالترتيب (خطي)، والسفلي يقسم المصفوفة للنصف (ثنائي)!',
        textEn: 'Top lane scans linearly; bottom lane cuts the array in half!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'run_race' },
        titleAr: 'انطلق السباق!',
        titleEn: 'Start the Race!',
        textAr: 'شاهد كيف سبق البحث الثنائي الخطي بعدد خطوات أقل بكثير!',
        textEn: 'Watch Binary Search beat Linear Search in far fewer steps!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'دورك الآن!',
        titleEn: 'Your Turn!',
        textAr: 'غيّر الهدف واضغط «تشغيل السباق» لترى الفرق بنفسك!',
        textEn: 'Pick another target and run the race yourself!',
      },
    ],
  },
  {
    id: 'bs-sorted-invariant',
    num: '03',
    _stage: 'intuition',
    iconKey: 'shield-alert',
    titleAr: 'الشرط الذهبي: لماذا يجب الترتيب؟',
    titleEn: 'The Sorted Precondition',
    summaryAr: 'جرّب البحث الثنائي على مصفوفة غير مرتّبة لترى بنفسك كيف يفشل!',
    summaryEn: 'Run Binary Search on unsorted data and watch it discard the right answer.',
    explanationAr:
      'في الدرس 01 رمينا نصف المصفوفة بأمان! لماذا كان ذلك مضموناً؟\nلأن الترتيب التصاعدي يحقق قاعدة ثابتة (Invariant): كل ما يسار mid أصغر منه، وكل ما يمين mid أكبر منه.\n• شاهد الكارثة على المصفوفة غير المرتّبة هنا: الهدف 19 جالس أمام عينيك عند الفهرس [0]! لكن لأن arr[3] = 8 < 19، ظن البحث الثنائي أن 19 لا يمكن أن يكون يساراً فرمى النصف الأيسر كاملاً وأرجع -1 خطأً!',
    explanationEn:
      'Lesson 01 safely threw away half the array — why did that work?\nSorted order guarantees the invariant: everything left of mid is smaller, and everything right is larger.\n• Watch it fail right here on unsorted data: target 19 sits in plain sight at index [0]! Yet because arr[3] = 8 < 19, Binary Search assumes 19 cannot be on the left, throws away [0..3], and falsely returns -1!',
    keyPointAr: 'لا تستخدم Binary Search أبداً إلا بعد التأكد أن البيانات مرتّبة (وإلا استخدم البحث الخطي!).',
    keyPointEn: 'Never trust Binary Search on unsorted data (use Linear Search instead!).',
    tryGoalAr: 'شغّل البحث على المصفوفة غير المرتّبة، ثم اضغط «رتّب المصفوفة» وأعد البحث.',
    tryGoalEn: 'Run the search while unsorted, then click Sort Array and run again.',
    visualizerType: 'bs-sorted',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'مصفوفة غير مرتّبة!',
        titleEn: 'Unsorted Trap',
        textAr: 'الرقم 19 موجود في الفهرس [0]، لكن المصفوفة غير مرتّبة!',
        textEn: 'Target 19 sits at index [0], yet the array is unsorted!',
      },
      {
        target: 'viz-stage',
        mood: 'diagnose',
        simoAction: { type: 'run_search' },
        titleAr: 'شاهد الخطأ القاتل!',
        titleEn: 'Watch It Fail!',
        textAr: 'لأن arr[3] = 8 أصغر من 19، رمى البحث النصف الأيسر كاملاً فضاع 19 وأرجع -1!',
        textEn: 'Because arr[3]=8 < 19, Binary Search discarded the left half and missed 19!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'أصلح الشرط بنفسك!',
        titleEn: 'Fix the Invariant!',
        textAr: 'اضغط «رتّب المصفوفة» ثم أعد تشغيل البحث لتجد 19 فوراً!',
        textEn: 'Click Sort Array and re-run to watch it find 19 immediately!',
      },
    ],
  },
  {
    id: 'bs-pointers-window',
    num: '04',
    _stage: 'intuition',
    iconKey: 'sliders',
    titleAr: 'نافذة البحث: المؤشرات low و mid و high',
    titleEn: 'The Search Window (low, mid, high)',
    summaryAr: 'تحكّم في حدود النافذة [low .. high] واكتشف معادلة المنتصف الآمنة.',
    summaryEn: 'Slide low and high bounds and see how mid splits the active window.',
    explanationAr:
      'البحث الثنائي لا ينسخ شرائح من المصفوفة أبداً (لو نسخ، لاستهلك ذاكرة ووقتاً إضافيين!) — بل يكتفي بثلاثة مؤشرات عددية فقط (مساحة O(1) ثابتة!):\n• low و high يحدّدان النافذة النشطة [low .. high].\n• نحسب المنتصف بالمعادلة الآمنة:\n  mid = low + (high - low) // 2\n\nلماذا هذه الصيغة أفضل من (low + high) // 2؟ في لغات الأعداد الثابتة (32-bit مثل C/Java)، إذا كان low و high كبيرين جداً فقد يتجاوز مجموعهما low + high الحد الأقصى للعدد الصحيح (Integer Overflow)! الطرح أولاً يمنع ذلك تماماً.',
    explanationEn:
      'Binary Search never copies array slices (slicing wastes time & RAM!) — it moves only 3 integer indices for strict O(1) auxiliary space:\n• low and high frame the active window [low .. high].\n• Compute the midpoint safely with:\n  mid = low + (high - low) // 2\n\nWhy prefer this over (low + high) // 2? In fixed-width 32-bit integer languages (C/Java), adding two huge indices can overflow before dividing! Subtracting first guarantees zero overflow.',
    keyPointAr: 'النافذة النشطة هي دائماً [low .. high]، وما خارجها مُستبعد تماماً.',
    keyPointEn: 'The active window is always [low .. high]; everything outside is eliminated.',
    tryGoalAr: 'غيّر قيمتي low أو high مرتين وراقب تغيّر موقع MID.',
    tryGoalEn: 'Adjust low or high twice and watch the MID formula update live.',
    visualizerType: 'bs-window',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'ثلاثة مؤشرات فقط',
        titleEn: 'Just Three Pointers',
        textAr: 'لا نسخ للمصفوفة: low و high يحدّدان النافذة و mid يقف في المنتصف.',
        textEn: 'Zero array copying: low and high frame the window while mid splits it.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'set_window', value: { low: 4, high: 9 } },
        titleAr: 'تقليص النافذة لليمين',
        titleEn: 'Narrow Right',
        textAr: 'لاحظ أننا أخفينا [0..3] وأصبح mid = (4 + 9) // 2 = 6!',
        textEn: '[0..3] dimmed out and mid jumped straight to (4 + 9) // 2 = 6!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بنفسك!',
        titleEn: 'Try It Yourself!',
        textAr: 'حرّك شريطَي low و high وشاهد المعادلة تحسب المنتصف فوراً!',
        textEn: 'Move low and high sliders to inspect live midpoint calculations!',
      },
    ],
  },
  {
    id: 'bs-halving-decision',
    num: '05',
    _stage: 'intuition',
    iconKey: 'search',
    titleAr: 'العب البحث الثنائي: اتخذ قرار التنصيف',
    titleEn: 'Play Binary Search (Halving Decision)',
    summaryAr: 'قارن arr[mid] بالهدف واختر النصف الصحيح بنفسك حتى تصل للإجابة.',
    summaryEn: 'Compare arr[mid] against target and choose left, right, or found yourself.',
    explanationAr:
      'في كل جولة قرار أمامك 3 احتمالات واضحة:\n1) arr[mid] == target ← وجدناه! نعيد mid.\n2) arr[mid] < target ← الهدف يميناً، إذن low = mid + 1.\n3) arr[mid] > target ← الهدف يساراً، إذن high = mid - 1.\n\nلماذا نكتب mid + 1 و mid - 1 ولا نكتب mid أبداً؟ لأننا فحصنا arr[mid] للتو وتأكّدنا أنه لا يساوي الهدف! إبقاء mid في النافذة قد يعيد فحصه للأبد ويسبّب حلقة لا نهائية.',
    explanationEn:
      'Every round has exactly 3 clean outcomes:\n1) arr[mid] == target -> Found! Return mid.\n2) arr[mid] < target -> Go Right (low = mid + 1).\n3) arr[mid] > target -> Go Left (high = mid - 1).\n\nWhy ALWAYS mid + 1 / mid - 1 (never mid)? Because we already checked arr[mid] and proved it is NOT the target! Leaving mid inside risks freezing the window forever.',
    keyPointAr: 'دائماً mid + 1 أو mid - 1 لأن الخانة mid فُحصت بالفعل ولم تطابق الهدف!',
    keyPointEn: 'Always mid + 1 or mid - 1 because mid has already been ruled out!',
    tryGoalAr: 'اتخذ القرار الصحيح في كل خطوة حتى تعثر على الهدف، ثم أجب عن سؤال التحقق.',
    tryGoalEn: 'Make the right halving decisions until you find the target, then answer the Quick Check.',
    visualizerType: 'bs-decision',
    checkpointId: 1,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'حان وقت القرار!',
        titleEn: 'Your Turn to Decide',
        textAr: 'قارن قيمة MID مع الهدف (Target) واختر النصف الوحيد الذي قد يحتوي الإجابة.',
        textEn: 'Compare MID against Target and pick the only half that can still hold the answer.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        titleAr: 'لا تُعد فحص mid أبداً!',
        titleEn: 'Never Re-check mid!',
        textAr: 'إذا كان arr[mid] أصغر من الهدف نرفع low = mid + 1؛ وإذا كان أكبر ننزل high = mid - 1.',
        textEn: 'If arr[mid] < target set low = mid + 1; if larger set high = mid - 1.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'العب حتى تجد الهدف!',
        titleEn: 'Find the Target!',
        textAr: 'اختر «اذهب يساراً» أو «اذهب يميناً» أو «وجدناه!» حتى تصل للهدف، ثم أجب عن السؤال.',
        textEn: 'Click Go Left, Go Right, or Found! to locate the target, then complete the Quick Check.',
      },
    ],
  },

  // ---- Internal Organization: analysis (06..09) ----
  {
    id: 'bs-not-found',
    num: '06',
    _stage: 'analysis',
    iconKey: 'eye',
    titleAr: 'حالة عدم الوجود: تقاطع low > high',
    titleEn: 'Target Not Found (low > high)',
    summaryAr: 'تتبّع هدفاً غائباً حتى يعبر low فوق high وتصبح النافذة فارغة تماماً.',
    summaryEn: 'Trace a missing value until low crosses high and terminates cleanly with -1.',
    explanationAr:
      'كيف يضمن البحث الثنائي التوقّف إذا كان العنصر مفقوداً تماماً؟\n• تتبّع اللحظة الحاسمة عندما تتقلص النافذة إلى خانة واحدة فقط [3..3] (low = 3, high = 3):\n  - نفحص mid = 3 → ليس هو الهدف! (لو كان الهدف أصغر، ننزل high = 2 → يصبح low = 3, high = 2!)\n  - الآن تحقق low > high (3 > 2)، فأصبحت النافذة فارغة رياضياً!\n  - يتوقف الشرط while low <= high فوراً ونعيد -1 بأمان.',
    explanationEn:
      'How does Binary Search guarantee termination on a missing item?\n• Trace the final single-slot window [3..3] (low = 3, high = 3):\n  - Check mid = 3 -> still not target! Suppose target is smaller, so high = mid - 1 = 2.\n  - Now low = 3 crosses above high = 2 (low > high) — the window is mathematically empty!\n  - while low <= high turns False and we cleanly return -1.',
    keyPointAr: 'الشرط الصحيح للاستمرار هو while low <= high (لأن low == high تعني خانة واحدة متبقية!).',
    keyPointEn: 'Always loop while low <= high (low == high still holds one valid element!).',
    tryGoalAr: 'تابع الخطوات حتى تصل إلى لحظة تقاطع low > high وتظهر نتيجة -1.',
    tryGoalEn: 'Step forward until low crosses high and returns -1.',
    visualizerType: 'bs-not-found',
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'أين يختبئ 18؟',
        titleEn: 'Missing Target: 18',
        textAr: 'الرقم 18 غير موجود في المصفوفة — لنشاهد كيف يتوقف البحث بأمان!',
        textEn: '18 is absent — let’s watch the window shrink until termination.',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'step_next' },
        titleAr: 'أول استبعاد',
        titleEn: 'First Elimination',
        textAr: 'arr[3] = 21 أكبر من 18 ← نحذف النصف الأيمن فوراً.',
        textEn: 'arr[3] = 21 > 18 -> discard the right half.',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'أكمل حتى التقاطع!',
        titleEn: 'Step to Crossover!',
        textAr: 'اضغط «خطوة تالية» حتى ترى low > high ويعود البرنامج بـ -1.',
        textEn: 'Click Next Step until low > high triggers return -1.',
      },
    ],
  },
  {
    id: 'bs-bug-lab',
    num: '07',
    _stage: 'analysis',
    iconKey: 'bug',
    titleAr: 'مختبر الأخطاء: الحلقة اللانهائية و Off-by-One',
    titleEn: 'Bug Lab: Infinite Loops & Off-by-One',
    summaryAr: 'اكتشف أشهر خطأين في البحث الثنائي على المصفوفة الفخ [5, 9].',
    summaryEn: 'Debug the two classic Binary Search traps on [5, 9].',
    explanationAr:
      'أكثر من نصف أخطاء البحث الثنائي تأتي من سطر واحد — جرّبها على المصفوفة الفخ [5, 9] بحثاً عن 9:\n• خطأ 1 (low = mid بدل mid + 1): عند low = 0, high = 1 يكون mid = (0 + 1) // 2 = 0 و arr[0] = 5 < 9. لو كتبت low = mid فسيبقى low = 0 للأبد ← حلقة لا نهائية!\n• خطأ 2 (while low < high بدل <=): بعد أن نرفع low = 1 يصبح low = 1, high = 1. الشرط low < high (1 < 1) يصبح False فيخرج ويفوّت arr[1] = 9 ويعيد -1 لعنصر موجود فعلاً!',
    explanationEn:
      'More than half of real Binary Search bugs come from 1 line — trace both on [5, 9] searching for 9:\n• Bug 1 (low = mid instead of mid + 1): at [0..1], mid = (0 + 1) // 2 = 0 and 5 < 9. Assigning low = mid sets low = 0 again -> infinite loop forever!\n• Bug 2 (while low < high instead of <=): after low advances to 1, we have [1..1]. 1 < 1 is False, so the loop exits early, skips arr[1] = 9, and falsely returns -1!',
    keyPointAr: 'التركيبة الآمنة دائماً: while low <= high مع low = mid + 1 و high = mid - 1.',
    keyPointEn: 'Always pair while low <= high with low = mid + 1 and high = mid - 1.',
    tryGoalAr: 'جرّب أحد الأخطاء لترى الانهيار، ثم بدّل إلى «الكود الصحيح» وشغّله، ثم أجب عن السؤال.',
    tryGoalEn: 'Trigger a bug mode first, then switch to Fixed code and run it, then answer the Quick Check.',
    visualizerType: 'bs-bugs',
    checkpointId: 2,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'الفخ الكلاسيكي [5, 9]',
        titleEn: 'The Classic [5, 9] Trap',
        textAr: 'مصفوفة من عنصرين فقط تكشف أخطاء low = mid و low < high فوراً!',
        textEn: 'A tiny 2-item array exposes both classic bugs instantly!',
      },
      {
        target: 'viz-stage',
        mood: 'diagnose',
        simoAction: { type: 'run_trace' },
        titleAr: 'إنذار حلقة لا نهائية!',
        titleEn: 'Infinite Loop Alarm!',
        textAr: 'شاهد! mid = 0 أعطى low = 0 مجدداً فتجمّدت النافذة إلى الأبد!',
        textEn: 'mid = 0 kept resetting low = 0 forever — classic infinite loop!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'جرّب بقية الأوضاع!',
        titleEn: 'Compare All Modes!',
        textAr: 'بدّل بين الخطأين ثم الكود الصحيح (Fixed)، وبعدها أجب عن سؤال التحقق!',
        textEn: 'Test both bugs and the Fixed version, then complete the Quick Check!',
      },
    ],
  },
  {
    id: 'bs-complexity-scale',
    num: '08',
    _stage: 'analysis',
    iconKey: 'activity',
    titleAr: 'لماذا O(log n) خارقة مع البيانات الضخمة؟',
    titleEn: 'Why O(log n) Scales Effortlessly',
    summaryAr: 'حرّك n حتى 1,000,000 وشاهد كيف تنهار لمقارنتين عشريتين فقط (20 خطوة).',
    summaryEn: 'Scale n up to 1,000,000 and watch halving finish in just 20 steps.',
    explanationAr:
      'الفرق بين O(n) و O(log n) هو أحد أروع الحقائق في علوم الحاسب — شاهد سحر المضاعفة:\nكلما ضاعفت حجم البيانات مرتين (2×)، يحتاج البحث الثنائي إلى مقارنة واحدة إضافية فقط (+1)!\n• n = 1,000 (ألف عنصر) ← ~10 مقارنات!\n• n = 1,000,000 (مليون عنصر) ← ~20 مقارنة فقط! (بدل مليون فحص خطي!)\n• n = 1,000,000,000 (مليار عنصر) ← ~30 مقارنة فقط!',
    explanationEn:
      'Here is one of the coolest scaling laws in CS — the doubling magic of O(log n):\nEvery time you double input size (2×), Binary Search needs only ONE extra comparison (+1)!\n• n = 1,000 -> ~10 checks!\n• n = 1,000,000 -> ~20 checks! (vs. 1,000,000 linear checks!)\n• n = 1,000,000,000 -> ~30 checks!',
    keyPointAr: 'مضاعفة حجم البيانات (2×n) تضيف مقارنة واحدة فقط (+1) للبحث الثنائي.',
    keyPointEn: 'Doubling input size (2n) adds only ONE extra comparison to Binary Search.',
    tryGoalAr: 'جرّب حجمين مختلفين (مثل 1,024 و 1,000,000) لمشاهدة قمع التنصيف.',
    tryGoalEn: 'Explore at least two input sizes (like 1,024 and 1,000,000) in the halving funnel.',
    visualizerType: 'bs-complexity',
    showApiTable: true,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'قوة التنصيف المتكرر',
        titleEn: 'Power of Halving',
        textAr: 'كل خطوة تقسم المساحة على 2 — حتى مليون عنصر تنتهي في 20 خطوة!',
        textEn: 'Every step divides n by 2 — even 1,000,000 items collapse in 20 steps!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'set_n', value: 1000000 },
        titleAr: 'اختبر n = 1,000,000!',
        titleEn: 'Test n = 1,000,000!',
        textAr: '1,000,000 ← 500,000 ← 250,000 ... حتى 1 في 20 مقارنة فقط!',
        textEn: '1,000,000 -> 500,000 -> 250,000 ... down to 1 in just 20 checks!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'قارن أحجاماً أخرى!',
        titleEn: 'Try Other Sizes!',
        textAr: 'انقر على أزرار الأحجام وراجع جدول التعقيد الزمني والمكاني بالأسفل.',
        textEn: 'Try different sizes and inspect the time/space complexity table below.',
      },
    ],
  },
  {
    id: 'bs-lower-bound',
    num: '09',
    _stage: 'analysis',
    iconKey: 'git-branch',
    titleAr: 'التكرارات وأول ظهور (Lower Bound)',
    titleEn: 'Duplicates & First Occurrence',
    summaryAr: 'عند وجود قيم مكررة، لا تتوقف عند أول تطابق — احفظ المرشح وواصل يساراً!',
    summaryEn: 'With duplicate keys, save the match and keep narrowing left for the earliest index.',
    explanationAr:
      'البحث الثنائي العادي قد يقف عند أي نسخة من 4 في [2, 4, 4, 4, 4, 7, 9] — لكن ماذا لو أردنا أول ظهور تحديداً (Lower Bound)؟\n• القاعدة: عندما يتحقق arr[mid] == target، لا تتوقف! احفظ المرشّح ans = mid ثم واصل يساراً عبر high = mid - 1!\n• تطبيق واقعي شهير: أداة git bisect (أو First Bad Version) في هندسة البرمجيات — تكتشف أول commit أدخل خطأً في تاريخ مشروع يحوي آلاف التعديلات خلال خطوات معدودة O(log n)!',
    explanationEn:
      'Standard Binary Search may land on any duplicate copy of 4 in [2, 4, 4, 4, 4, 7, 9]. What if you strictly need the earliest index (Lower Bound)?\n• Save the candidate ans = mid when arr[mid] == target, then keep narrowing left via high = mid - 1!\n• Real-world superpower: git bisect (First Bad Version) pinpoints the exact commit that broke production out of thousands of releases in just O(log n) steps!',
    keyPointAr: 'نفس زمن O(log n) — الفرق الوحيد: سجّل ans = mid وتابع يساراً.',
    keyPointEn: 'Still O(log n) — just record ans = mid and continue left.',
    tryGoalAr: 'تابع خطوات Lower Bound حتى تكتمل، ثم أجب عن سؤال التحقق الأخير.',
    tryGoalEn: 'Step through Lower Bound until completion, then answer the Quick Check.',
    visualizerType: 'bs-lower-bound',
    checkpointId: 3,
    tutorialSteps: [
      {
        target: 'viz-stage',
        mood: 'idle',
        titleAr: 'مشكلة القيم المكرّرة',
        titleEn: 'The Duplicate Trap',
        textAr: 'هناك أربع نسخ للرقم 4 في [1, 2, 3, 4] — نريد الفهرس الأول [1] تحديداً!',
        textEn: 'Four copies of 4 exist at [1..4] — we strictly want the earliest index [1]!',
      },
      {
        target: 'viz-stage',
        mood: 'predict',
        simoAction: { type: 'step_next' },
        titleAr: 'نحفظ ونكمل يساراً!',
        titleEn: 'Save & Go Left!',
        textAr: 'سجّلنا ans=3 ولم نتوقف — ضيّقنا high = mid - 1 للبحث عن نسخة أبكر!',
        textEn: 'Recorded ans=3 and kept narrowing high = mid - 1 to check earlier copies!',
      },
      {
        target: 'controls',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'أكمل التتبّع وأجب!',
        titleEn: 'Finish & Check!',
        textAr: 'اضغط «خطوة تالية» حتى تصل للفهرس [1]، ثم أجب عن سؤال التحقق!',
        textEn: 'Step until you reach index [1], then solve the Quick Check!',
      },
    ],
  },

  // ---- Internal Organization: code (10..12) ----
  {
    id: 'bs-code-iterative',
    num: '10',
    _stage: 'code',
    iconKey: 'code',
    titleAr: 'الدالة الكاملة Iterative Binary Search',
    titleEn: 'Code: Full Iterative Binary Search',
    summaryAr: 'اكتب حلقة while والمؤشرات الثلاثة في Python بزمن O(log n) ومساحة O(1).',
    summaryEn: 'Build the complete iterative loop in clean O(log n) time / O(1) space Python.',
    explanationAr:
      'النسخة التكرارية (Iterative) هي المفضلة في الإنتاج لأنها تعمل بزمن O(log n) وتستهلك ذاكرة إضافية ثابتة O(1) بدون أي حمل على Call Stack.',
    explanationEn:
      'Iterative Binary Search is the production workhorse: O(log n) worst-case time and strict O(1) auxiliary space with zero call-stack overhead.',
    keyPointAr: 'تبدأ النافذة من low = 0 إلى high = len(arr) - 1، وتُعيد -1 خارج الحلقة.',
    keyPointEn: 'Initialize low = 0, high = len(arr) - 1, and return -1 after the loop.',
    tryGoalAr: 'شغّل الدالة الكاملة وجرّب تغيير قيمة target إلى 14 لاختبار حالة -1.',
    tryGoalEn: 'Run the full function and try target = 14 to test both found and -1.',
    visualizerType: 'code-builder',
    builderKey: 'bs-code-iterative',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 2,
        lineEnd: 3,
        mood: 'idle',
        titleAr: 'تهيئة حدود النافذة',
        titleEn: 'Initialize Bounds',
        textAr: 'نبدأ بتغطية المصفوفة كاملة عبر low = 0 و high = len(arr) - 1.',
        textEn: 'Start covering the full array with low = 0 and high = len(arr) - 1.',
      },
      {
        target: 'code-line',
        line: 6,
        mood: 'thinking',
        titleAr: 'حساب المنتصف الآمن',
        titleEn: 'Overflow-Safe Midpoint',
        textAr: 'نستخدم mid = low + (high - low) // 2 لتجنّب integer overflow في لغات الأعداد الثابتة.',
        textEn: 'Use mid = low + (high - low) // 2 to avoid integer overflow in fixed-width languages.',
      },
      {
        target: 'code-line',
        line: 5,
        lineEnd: 12,
        mood: 'predict',
        titleAr: 'الفروع الثلاثة داخل while',
        titleEn: '3 Decision Branches',
        textAr: 'ما دام low <= high: تطابق → mid؛ أصغر → low = mid + 1؛ أكبر → high = mid - 1.',
        textEn: 'While low <= high: match -> mid; smaller -> low = mid + 1; larger -> high = mid - 1.',
      },
      {
        target: 'code-line',
        line: 14,
        mood: 'thinking',
        titleAr: 'حالة عدم الوجود (-1)',
        titleEn: 'Missing Target (-1)',
        textAr: 'إذا خرجت الحلقة لأن low > high نعيد -1 بأمان.',
        textEn: 'Once low > high exits the loop, cleanly return -1.',
      },
      {
        target: 'code-line',
        line: 16,
        lineEnd: 18,
        mood: 'idle',
        titleAr: 'جرّب هدفاً غائباً (14)',
        titleEn: 'Try Missing Target (14)',
        textAr: 'غيّر target = 23 إلى 14 بعد التشغيل الأول لترى low يعبر فوق high ويعيد -1!',
        textEn: 'Change target = 23 to 14 after your first run to watch low cross high and return -1!',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل الدالة!',
        titleEn: 'Run the Function!',
        textAr: 'اضغط «تشغيل الكود» وتتبع كل مقارنة على المصفوفة الحية!',
        textEn: 'Click Run Code and step through every comparison live!',
      },
    ],
  },
  {
    id: 'bs-code-recursive',
    num: '11',
    _stage: 'code',
    iconKey: 'layers',
    titleAr: 'النسخة العودية Recursive Binary Search',
    titleEn: 'Code: Recursive Binary Search',
    summaryAr: 'قارن النسخة العودية بالتكرارية ولاحظ استهلاك Call Stack O(log n).',
    summaryEn: 'Trace recursive Binary Search and contrast O(log n) Call Stack space vs. O(1).',
    explanationAr:
      'يمكن كتابة البحث الثنائي بدالة تستدعي نفسها على نصف النطاق في كل مرة مع حالة الأساس if low > high: return -1. رغم وضوحها، فإن كل استدعاء يضيف إطاراً جديداً إلى Call Stack لذا تستهلك ذاكرة O(log n).',
    explanationEn:
      'Binary Search maps cleanly to recursion with base case if low > high: return -1. While concise, each recursive call allocates a Call Stack frame, increasing auxiliary space to O(log n).',
    keyPointAr: 'كلا النسختين O(log n) زمناً؛ التكرارية O(1) مساحة والعودية O(log n) مساحة.',
    keyPointEn: 'Same O(log n) time; iterative uses O(1) space while recursive uses O(log n).',
    tryGoalAr: 'شغّل النسخة العودية وشاهد عمق الاستدعاءات في الخط الزمني.',
    tryGoalEn: 'Run the recursive version and watch its calls trace on the live array.',
    visualizerType: 'code-builder',
    builderKey: 'bs-code-recursive',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 1,
        mood: 'idle',
        titleAr: 'تمرير الحدود كمعاملات',
        titleEn: 'Pass Bounds as Parameters',
        textAr: 'في النسخة العودية نمرّر low و high في كل استدعاء بدلاً من تحديثهما داخل حلقة while.',
        textEn: 'Recursion passes low and high as parameters instead of looping with while.',
      },
      {
        target: 'code-line',
        line: 2,
        lineEnd: 3,
        mood: 'diagnose',
        titleAr: 'حالة الأساس (Base Case)',
        titleEn: 'Base Case',
        textAr: 'إذا أصبح low > high نتوقف فوراً ونعيد -1 لمنع recursion لا نهائي!',
        textEn: 'Stopping immediately when low > high prevents infinite recursion!',
      },
      {
        target: 'code-line',
        line: 5,
        lineEnd: 11,
        mood: 'predict',
        titleAr: 'الاستدعاء على نصف واحد فقط',
        titleEn: 'Recurse on One Half',
        textAr: 'كل استدعاء يضيّق low أو high ويضيف إطاراً في Call Stack (مساحة O(log n)).',
        textEn: 'Each call recurses on one half, adding a Call Stack frame (O(log n) space).',
      },
      {
        target: 'code-line',
        line: 13,
        lineEnd: 15,
        mood: 'thinking',
        titleAr: 'أول استدعاء بالنطاق الكامل',
        titleEn: 'Initial Full-Range Call',
        textAr: 'نبدأ الاستدعاء الأول بـ 0 و len(arr) - 1 ليغطي كامل المصفوفة المرتّبة.',
        textEn: 'Kick off recursion with 0 and len(arr) - 1 to span the entire sorted array.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'شغّل النسخة العودية!',
        titleEn: 'Run Recursive Version!',
        textAr: 'اضغط «تشغيل الكود» وشاهد الخط الزمني يتنقل بين الاستدعاءات!',
        textEn: 'Click Run Code to watch the recursive trace live!',
      },
    ],
  },
  {
    id: 'bs-code-challenge',
    num: '12',
    _stage: 'code',
    iconKey: 'trophy',
    titleAr: 'تحدي عملي: البحث الثنائي (7 اختبارات)',
    titleEn: 'Challenge: Binary Search (7 Tests)',
    summaryAr: 'اكتب دالة solve(text) واجتز 7 حالات حدّية مع التحقق من زمن O(log n).',
    summaryEn: 'Implement solve(text) passing 7 edge-case tests with O(log n) verification.',
    explanationAr:
      'حان وقت الإتقان! أكمل دالة solve(text) لتجتاز 7 حالات حدّية مع التحقق من زمن O(log n):\n• أول عنصر، آخر عنصر، عنصر مفقود، عنصر واحد [42]، ومصفوفة فارغة [].\n• تذكّر القاعدة الآمنة: while low <= high (وليس <!)، وحرّك low = mid + 1 و high = mid - 1 (وليس mid!).',
    explanationEn:
      'Time to prove mastery! Complete solve(text) across 7 edge cases with genuine O(log n) halving:\n• First item, last item, absent value, single element [42], and empty list [].\n• Keep the safe trio: while low <= high (never <!), low = mid + 1, and high = mid - 1 (never mid!).',
    keyPointAr: 'تذكّر: while low <= high، وحساب mid، ثم low = mid + 1 أو high = mid - 1.',
    keyPointEn: 'Key: while low <= high, compute mid, then low = mid + 1 or high = mid - 1.',
    tryGoalAr: 'أكمل الدالة واضغط «تقييم 7 اختبارات» لتنجح في كل الحالات بـ O(log n).',
    tryGoalEn: 'Complete solve(text) and click Submit (7) to pass all tests with O(log n).',
    visualizerType: 'code-challenge',
    tutorialSteps: [
      {
        target: 'code-line',
        line: 6,
        lineEnd: 8,
        mood: 'idle',
        titleAr: 'تهيئة النافذة',
        titleEn: 'Setup Bounds',
        textAr: 'تأكد من تهيئة low = 0 و high = len(nums) - 1.',
        textEn: 'Initialize low = 0 and high = len(nums) - 1.',
      },
      {
        target: 'code-line',
        line: 10,
        lineEnd: 14,
        mood: 'predict',
        titleAr: 'حلقة التنصيف',
        titleEn: 'Halving Loop',
        textAr: 'أضف الشروط الثلاثة مقارنة nums[mid] مع target وتحديث low أو high.',
        textEn: 'Add the 3 branches comparing nums[mid] to target and updating low or high.',
      },
      {
        target: 'run-btn',
        mood: 'verified',
        isTryStep: true,
        titleAr: 'قيّم حلّك!',
        titleEn: 'Submit Your Solution!',
        textAr: 'اضغط «تقييم 7 اختبارات» وشاهد نتيجة O(log n) مباشرة!',
        textEn: 'Click Submit (7) to verify correctness and O(log n) halving!',
      },
    ],
  },
];

export const BS_BUILDER_EXERCISES = {
  'bs-code-iterative': {
    goalAr: 'شغّل البحث الثنائي التكراري وجرّب تغيير target إلى 14 لاختبار حالة -1.',
    goalEn: 'Run iterative Binary Search and try target = 14 to test the -1 case.',
    starterCodeAr: `def binary_search(arr, target):
    low = 0
    high = len(arr) - 1

    while low <= high:
        mid = low + (high - low) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1

arr = [2, 5, 8, 12, 16, 23, 38, 56]
target = 23  # جرّب تغييره إلى 14
print("Result:", binary_search(arr, target))
`,
    starterCodeEn: `def binary_search(arr, target):
    low = 0
    high = len(arr) - 1

    while low <= high:
        mid = low + (high - low) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1

arr = [2, 5, 8, 12, 16, 23, 38, 56]
target = 23  # Try changing to 14
print("Result:", binary_search(arr, target))
`,
    starterCode: `def binary_search(arr, target):
    low = 0
    high = len(arr) - 1

    while low <= high:
        mid = low + (high - low) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1

    return -1

arr = [2, 5, 8, 12, 16, 23, 38, 56]
target = 23  # Try changing to 14
print("Result:", binary_search(arr, target))
`,
  },
  'bs-code-recursive': {
    goalAr: 'شغّل النسخة العودية ولاحظ تتبّع كل إطار استدعاء حتى الوصول للهدف.',
    goalEn: 'Run recursive Binary Search and watch each frame narrow the window.',
    starterCodeAr: `def binary_search_rec(arr, target, low, high):
    if low > high:
        return -1

    mid = (low + high) // 2
    if arr[mid] == target:
        return mid
    elif arr[mid] < target:
        return binary_search_rec(arr, target, mid + 1, high)
    else:
        return binary_search_rec(arr, target, low, mid - 1)

arr = [4, 9, 13, 18, 25, 31, 40, 52]
target = 31
print("Recursive result:", binary_search_rec(arr, target, 0, len(arr) - 1))
`,
    starterCodeEn: `def binary_search_rec(arr, target, low, high):
    if low > high:
        return -1

    mid = (low + high) // 2
    if arr[mid] == target:
        return mid
    elif arr[mid] < target:
        return binary_search_rec(arr, target, mid + 1, high)
    else:
        return binary_search_rec(arr, target, low, mid - 1)

arr = [4, 9, 13, 18, 25, 31, 40, 52]
target = 31
print("Recursive result:", binary_search_rec(arr, target, 0, len(arr) - 1))
`,
    starterCode: `def binary_search_rec(arr, target, low, high):
    if low > high:
        return -1

    mid = (low + high) // 2
    if arr[mid] == target:
        return mid
    elif arr[mid] < target:
        return binary_search_rec(arr, target, mid + 1, high)
    else:
        return binary_search_rec(arr, target, low, mid - 1)

arr = [4, 9, 13, 18, 25, 31, 40, 52]
target = 31
print("Recursive result:", binary_search_rec(arr, target, 0, len(arr) - 1))
`,
  },
};
