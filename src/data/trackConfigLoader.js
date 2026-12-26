/**
 * On-demand dynamic loader for curriculum track configs and challenge tasks.
 * Keeps all 6 heavy curriculum data files out of the LessonStudyView shell chunk,
 * while importing the tiny task descriptors statically (already in checkTask.js/CodeTask.jsx)
 * to eliminate Vite INEFFECTIVE_DYNAMIC_IMPORT notices.
 */
import { BALANCED_BRACKETS_TASK } from '../tasks/balancedBrackets';
import { BINARY_SEARCH_TASK } from '../tasks/binarySearchTask';
import { HOT_POTATO_TASK } from '../tasks/hotPotatoQueue';
import { LINEAR_SEARCH_TASK } from '../tasks/linearSearchTask';

const configCache = new Map();

export function resolveTrackId(lessonId) {
  switch (lessonId) {
    case 'ds-intro':
    case 'algo-intro':
    case 'stack':
    case 'queue':
    case 'linear-search':
    case 'binary-search':
      return lessonId;
    default:
      return 'stack';
  }
}

export function getCachedTrackConfig(lessonId) {
  const id = resolveTrackId(lessonId);
  return configCache.get(id) || null;
}

export async function loadTrackConfig(lessonId) {
  const id = resolveTrackId(lessonId);
  if (configCache.has(id)) {
    return configCache.get(id);
  }

  let config;

  if (id === 'ds-intro') {
    const mod = await import('./dsIntroCurriculumData');
    config = {
      id: 'ds-intro',
      storageKey: 'simular:ds-intro-progress:v1',
      lessons: mod.DS_INTRO_SUB_LESSONS,
      builderExercises: {},
      coreApi: mod.DS_CORE_OPS_ROWS,
      comparisonRows: [],
      comparisonHeaders: [],
      checkpoints: mod.DS_INTRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.DS_INTRO_ROADMAP_TUTORIAL_STEPS,
      challengeTask: null,
      challengeMode: null,
      titleAr: 'مقدمة في هياكل البيانات',
      titleEn: 'Introduction to Data Structures',
      roadmapTitleAr: 'خريطة مقدمة هياكل البيانات',
      roadmapTitleEn: 'Data Structures Intro Roadmap',
      heroTitleAr: 'مقدمة في هياكل البيانات — الأساس قبل البدء',
      heroTitleEn: 'Data Structures Intro — Essential Foundations',
      heroDescAr:
        '6 دروس تفاعلية قصيرة تشرح الرام، العناوين، المصفوفة مقابل العُقد المترابطة، ADT، واختيار البنية الأنسب.',
      heroDescEn:
        '6 short interactive lessons covering RAM addressing, Arrays vs Linked Nodes, ADTs, and choosing structures.',
      tipAr: 'أنهِ هذه المقدمة السريعة أولاً لتصبح رحلتك في المكدس والطابور أسهل بكثير!',
      tipEn: 'Finish this short intro first so Stack and Queue feel effortless!',
      helperTokens: '',
      traceTabAr: '',
      traceTabEn: '',
      liveLabelAr: '',
      liveLabelEn: '',
      builderHintAr: '',
      builderHintEn: '',
      challengeHintAr: '',
      challengeHintEn: '',
      journeyAriaAr: 'التنقل بين دروس مقدمة هياكل البيانات',
      journeyAriaEn: 'Jump across Data Structures Intro lessons',
    };
  } else if (id === 'algo-intro') {
    const mod = await import('./algoIntroCurriculumData');
    config = {
      id: 'algo-intro',
      storageKey: 'simular:algo-intro-progress:v1',
      lessons: mod.ALGO_INTRO_SUB_LESSONS,
      builderExercises: {},
      coreApi: mod.ALGO_BIG_O_ROWS,
      comparisonRows: [],
      comparisonHeaders: [],
      checkpoints: mod.ALGO_INTRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.ALGO_INTRO_ROADMAP_TUTORIAL_STEPS,
      challengeTask: null,
      challengeMode: null,
      titleAr: 'مقدمة في الخوارزميات',
      titleEn: 'Introduction to Algorithms',
      roadmapTitleAr: 'خريطة مقدمة الخوارزميات',
      roadmapTitleEn: 'Algorithms Intro Roadmap',
      heroTitleAr: 'مقدمة في الخوارزميات — الأساس قبل البدء',
      heroTitleEn: 'Algorithms Intro — Essential Foundations',
      heroDescAr:
        '6 دروس تفاعلية تشرح تعريف الخوارزمية، عدّ الخطوات، Big-O، الحالات الثلاث، مقايضة الوقت بالذاكرة، والحالات الحدّية.',
      heroDescEn:
        '6 short interactive lessons on algorithms, step counting, Big-O, cases, time vs space, and edge cases.',
      tipAr: 'ابدأ هنا قبل البحث الخطي والثنائي لتفهم تماماً كيف نقيس سرعة وصحة أي خوارزمية!',
      tipEn: 'Start here before Linear & Binary Search to master algorithm speed and correctness!',
      helperTokens: '',
      traceTabAr: '',
      traceTabEn: '',
      liveLabelAr: '',
      liveLabelEn: '',
      builderHintAr: '',
      builderHintEn: '',
      challengeHintAr: '',
      challengeHintEn: '',
      journeyAriaAr: 'التنقل بين دروس مقدمة الخوارزميات',
      journeyAriaEn: 'Jump across Algorithms Intro lessons',
    };
  } else if (id === 'queue') {
    const mod = await import('./queueCurriculumData');
    config = {
      id: 'queue',
      storageKey: 'simular:queue-progress:v1',
      lessons: mod.QUEUE_SUB_LESSONS,
      builderExercises: mod.QUEUE_BUILDER_EXERCISES,
      coreApi: mod.QUEUE_CORE_API,
      comparisonRows: mod.QUEUE_MEMORY_COMPARISON_ROWS,
      comparisonHeaders: ['Circular Fixed', 'Dynamic Ring', 'Linked Queue'],
      checkpoints: mod.QUEUE_MICRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.QUEUE_ROADMAP_TUTORIAL_STEPS,
      challengeTask: HOT_POTATO_TASK,
      challengeMode: 'hot-potato-queue',
      titleAr: 'دروس الطابور (Queue)',
      titleEn: 'Queue Lessons',
      roadmapTitleAr: 'خريطة دروس الطابور (Queue)',
      roadmapTitleEn: 'Queue Lessons Roadmap',
      heroTitleAr: 'الطابور (Queue — FIFO) — فكرة واحدة في كل درس',
      heroTitleEn: 'Queue (FIFO) — One Concept Per Lesson',
      heroDescAr:
        '15 درساً تفاعلياً: من قاعدة FIFO والطابور الدائري في RAM إلى كود Python وتحدي البطاطا الساخنة.',
      heroDescEn:
        '15 interactive lessons: from FIFO and circular RAM buffers to Python code and Hot Potato.',
      tipAr: 'افتح أي درس في مسار الطابور وسأنتقل معك بجانب المحاكي لأشرح لك خطوة بخطوة!',
      tipEn: 'Open any Queue lesson and I will guide you live beside the circular buffer visualizer!',
      helperTokens: 'enqueue, dequeue, front, is_empty',
      traceTabAr: 'تتبّع البطاطا',
      traceTabEn: 'Hot Potato Trace',
      liveLabelAr: 'الطابور الحي',
      liveLabelEn: 'Live Queue',
      builderHintAr:
        'اضغط "تشغيل الكود" لترى تنفيذ كلاس ArrayQueue الدائري هنا، وسيشرح لك سيمو كل سطر مباشرة!',
      builderHintEn:
        'Click Run Code to trace your circular ArrayQueue live here — Simo narrates every line!',
      challengeHintAr:
        'اضغط "تشغيل" أو "تقييم 7 اختبارات" لتشاهد تدوير الطابور هنا، أو بدّل إلى تبويب "تتبّع البطاطا" أولاً.',
      challengeHintEn:
        'Click Run or Submit (7) to animate Queue rotations here, or open "Hot Potato Trace" first.',
      journeyAriaAr: 'التنقل بين دروس الطابور',
      journeyAriaEn: 'Jump across Queue lessons',
    };
  } else if (id === 'linear-search') {
    const mod = await import('./linearSearchCurriculumData');
    config = {
      id: 'linear-search',
      storageKey: 'simular:linear-search-progress:v1',
      lessons: mod.LS_SUB_LESSONS,
      builderExercises: mod.LS_BUILDER_EXERCISES,
      coreApi: mod.LS_COMPLEXITY_ROWS,
      comparisonRows: [],
      comparisonHeaders: [],
      checkpoints: mod.LS_MICRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.LS_ROADMAP_TUTORIAL_STEPS,
      challengeTask: LINEAR_SEARCH_TASK,
      challengeMode: 'linear-search-challenge',
      titleAr: 'دروس البحث الخطي (Linear Search)',
      titleEn: 'Linear Search Lessons',
      roadmapTitleAr: 'خريطة دروس البحث الخطي (Linear Search)',
      roadmapTitleEn: 'Linear Search Lessons Roadmap',
      heroTitleAr: 'البحث الخطي (Linear Search) — O(n) خطوة بخطوة',
      heroTitleEn: 'Linear Search — O(n) Step by Step',
      heroDescAr:
        '8 دروس تفاعلية: الفحص التسلسلي، البيانات غير المرتّبة، التوقف المبكر، وتحدي Python بزمن O(n).',
      heroDescEn:
        '8 interactive lessons: sequential scan, unsorted strength, early exit, and O(n) Python challenge.',
      tipAr: 'ابدأ هنا أولاً! بعد إتقان البحث الخطي ستصبح فكرة البحث الثنائي بديهية وسهلة جداً.',
      tipEn: 'Start here! Mastering Linear Search makes Binary Search click effortlessly.',
      helperTokens: 'for i, arr[i], O(n)',
      traceTabAr: 'أنماط التتبّع',
      traceTabEn: 'Pattern Traces',
      liveLabelAr: 'الفحص الحي',
      liveLabelEn: 'Live Scan',
      builderHintAr: 'اضغط "تشغيل الكود" لترى حركة المؤشر i يفحص المصفوفة خانةً خانة!',
      builderHintEn: 'Click Run Code to watch pointer i scan the array slot by slot!',
      challengeHintAr:
        'اضغط "تشغيل" أو "تقييم 7 اختبارات" لتشاهد مسح O(n)، أو افتح "أنماط التتبّع" أولاً.',
      challengeHintEn:
        'Click Run or Submit (7) to animate O(n) scanning, or inspect Pattern Traces first.',
      journeyAriaAr: 'التنقل بين دروس البحث الخطي',
      journeyAriaEn: 'Jump across Linear Search lessons',
    };
  } else if (id === 'binary-search') {
    const mod = await import('./binarySearchCurriculumData');
    config = {
      id: 'binary-search',
      storageKey: 'simular:binary-search-progress:v1',
      lessons: mod.BS_SUB_LESSONS,
      builderExercises: mod.BS_BUILDER_EXERCISES,
      coreApi: mod.BS_COMPLEXITY_ROWS,
      comparisonRows: [],
      comparisonHeaders: [],
      checkpoints: mod.BS_MICRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.BS_ROADMAP_TUTORIAL_STEPS,
      challengeTask: BINARY_SEARCH_TASK,
      challengeMode: 'binary-search-challenge',
      titleAr: 'دروس البحث الثنائي (Binary Search)',
      titleEn: 'Binary Search Lessons',
      roadmapTitleAr: 'خريطة دروس البحث الثنائي (Binary Search)',
      roadmapTitleEn: 'Binary Search Lessons Roadmap',
      heroTitleAr: 'البحث الثنائي (Binary Search) — O(log n) خطوة بخطوة',
      heroTitleEn: 'Binary Search — O(log n) Step by Step',
      heroDescAr:
        '12 درساً تفاعلياً: سباق السرعة، الشرط المرتّب، مختبر الأخطاء، Lower Bound، وتحدي Python بزمن O(log n).',
      heroDescEn:
        '12 interactive lessons: race vs Linear, sorted invariant, bug lab, Lower Bound, and O(log n) Python challenge.',
      tipAr: 'افتح أي درس وسأنتقل معك بجانب المصفوفة لأشرح كل قرار تنصيف خطوة بخطوة!',
      tipEn: 'Open any Binary Search lesson and I will guide every halving step right beside the array!',
      helperTokens: 'low, mid, high, O(log n)',
      traceTabAr: 'أنماط التتبّع',
      traceTabEn: 'Pattern Traces',
      liveLabelAr: 'المصفوفة الحيّة',
      liveLabelEn: 'Live Search',
      builderHintAr: 'اضغط "تشغيل الكود" لترى حركة low و mid و high مباشرةً على المصفوفة!',
      builderHintEn: 'Click Run Code to trace low, mid, and high live on the array stage!',
      challengeHintAr:
        'اضغط "تشغيل" أو "تقييم 7 اختبارات" لتشاهد تتبّع O(log n)، أو افتح "أنماط التتبّع" أولاً.',
      challengeHintEn:
        'Click Run or Submit (7) to animate O(log n) halving, or inspect Pattern Traces first.',
      journeyAriaAr: 'التنقل بين دروس البحث الثنائي',
      journeyAriaEn: 'Jump across Binary Search lessons',
    };
  } else {
    const mod = await import('./stackCurriculumData');
    config = {
      id: 'stack',
      storageKey: 'simular:stack-progress:v1',
      lessons: mod.STACK_SUB_LESSONS,
      builderExercises: mod.STACK_BUILDER_EXERCISES,
      coreApi: mod.STACK_CORE_API,
      comparisonRows: mod.MEMORY_COMPARISON_ROWS,
      comparisonHeaders: ['Fixed', 'Dynamic', 'Linked'],
      checkpoints: mod.STACK_MICRO_CHECKPOINTS,
      roadmapTutorialSteps: mod.ROADMAP_TUTORIAL_STEPS,
      challengeTask: BALANCED_BRACKETS_TASK,
      challengeMode: 'balanced-brackets',
      titleAr: 'دروس المكدس (Stack)',
      titleEn: 'Stack Lessons',
      roadmapTitleAr: 'خريطة دروس المكدس (Stack)',
      roadmapTitleEn: 'Stack Lessons Roadmap',
      heroTitleAr: 'المكدس (Stack) — فكرة واحدة في كل درس',
      heroTitleEn: 'Stack — One Concept Per Lesson',
      heroDescAr:
        '15 درساً تفاعلياً: يرشدك سيمو خطوة بخطوة فوق المحاكي لتفهم وتجرّب بنفسك.',
      heroDescEn:
        '15 interactive lessons: Simo flies beside every visualizer to guide you step-by-step.',
      tipAr: 'افتح أي درس وسأنتقل معك بجانب المحاكي لأشرح كل جزء خطوة بخطوة!',
      tipEn:
        'Open any lesson and I will glide right beside the visualizer to guide you step-by-step!',
      helperTokens: 'push, pop, peek, is_empty',
      traceTabAr: 'تتبّع الأقواس',
      traceTabEn: 'Bracket Trace',
      liveLabelAr: 'المحاكي الحي',
      liveLabelEn: 'Live Stack',
      builderHintAr:
        'اضغط "تشغيل الكود" لترى تنفيذ كلاس ArrayStack هنا، وسيشرح لك سيمو كل سطر مباشرة بجانب المحرر!',
      builderHintEn:
        'Click Run Code to trace your ArrayStack live here — Simo will narrate every executed line beside the editor!',
      challengeHintAr:
        'اضغط "تشغيل" أو "تقييم 7 اختبارات" لتشاهد تنفيذ كودك هنا، أو بدّل إلى تبويب "تتبع الأقواس" لمشاهدة الفكرة بصرياً أولاً.',
      challengeHintEn:
        'Click Run or Submit (7) to animate your solution here, or switch to "Bracket Trace" to watch the algorithm visually first.',
      journeyAriaAr: 'التنقل بين دروس المكدس',
      journeyAriaEn: 'Jump across Stack lessons',
    };
  }

  configCache.set(id, config);
  return config;
}
