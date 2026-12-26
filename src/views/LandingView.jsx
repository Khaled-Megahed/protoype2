import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Cpu,
  Database,
  FlaskConical,
  GitBranch,
  Layers,
  Lightbulb,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { SUBJECT_CATALOG } from '../data/catalogData';
import {
  fetchArenaCatalogStats,
  getOfficialCurriculumStats,
  getSubjectShowcaseMeta,
} from '../data/platformStats';
import { SimoOwl } from '../components/brand/SimoOwl';
import { SubjectSchematic } from '../components/brand/SubjectSchematic';
import { StackView } from '../components/StackView';
import { CodeToken } from '../components/ui/CodeToken';

function renderBidiText(text) {
  return String(text || '').split(/(O\([^)]+\))/g).map((part, idx) =>
    idx % 2 === 1 ? (
      <span
        key={idx}
        dir="ltr"
        style={{ display: 'inline-block', direction: 'ltr', unicodeBidi: 'isolate' }}
      >
        {part}
      </span>
    ) : (
      part
    )
  );
}

const TRACK_ICONS = {
  stack: Layers,
  queue: Activity,
  'linear-search': Search,
  'binary-search': Zap,
  'ds-intro': Database,
  'algo-intro': Compass,
  'cpu-scheduling': Cpu,
};

const PLATFORM_TOOL_PREVIEW = [
  { id: 'arena', icon: Trophy, ar: 'ساحة التحديات', en: 'Arena' },
  { id: 'ide', icon: Terminal, ar: 'بيئة بايثون', en: 'Python IDE' },
  { id: 'practice', icon: Lightbulb, ar: 'التدريب الذكي', en: 'Practice' },
];

const ROADMAPS = [
  {
    id: 'stack',
    labelAr: 'المكدس (Stack)',
    labelEn: 'Stack (LIFO)',
    steps: [
      { icon: BookOpen, ar: 'مفهوم LIFO', en: 'LIFO Intuition' },
      { icon: Layers, ar: 'Push و Pop', en: 'Push & Pop' },
      { icon: Database, ar: 'الذاكرة والمؤشر', en: 'Top & Memory' },
      { icon: Activity, ar: 'أخطاء Overflow', en: 'Overflow Guards' },
      { icon: Code2, ar: 'كود بايثون', en: 'Python Trace' },
      { icon: Trophy, ar: 'الأقواس المتوازنة', en: 'Balanced Brackets', milestone: true },
    ],
  },
  {
    id: 'queue',
    labelAr: 'الطابور (Queue)',
    labelEn: 'Queue (FIFO)',
    steps: [
      { icon: BookOpen, ar: 'مفهوم FIFO', en: 'FIFO Intuition' },
      { icon: Activity, ar: 'Enqueue / Dequeue', en: 'Enqueue & Dequeue' },
      { icon: Database, ar: 'المؤشرين Front/Rear', en: 'Front & Rear' },
      { icon: GitBranch, ar: 'الطابور الدائري', en: 'Circular Buffer' },
      { icon: Code2, ar: 'تطبيق بايثون', en: 'Python Queue' },
      { icon: Trophy, ar: 'البطاطا الساخنة', en: 'Hot Potato', milestone: true },
    ],
  },
  {
    id: 'ds-intro',
    labelAr: 'مقدمة هياكل البيانات',
    labelEn: 'DS Intro',
    steps: [
      { icon: Database, ar: 'الرام والعناوين', en: 'RAM Addresses' },
      { icon: Layers, ar: 'المصفوفات المتجاورة', en: 'Contiguous Arrays' },
      { icon: GitBranch, ar: 'العُقد المترابطة', en: 'Linked Nodes' },
      { icon: Compass, ar: 'مفهوم ADT', en: 'Abstract Data Type' },
      { icon: Zap, ar: 'تكلفة العمليات', en: 'Operation Cost' },
      { icon: CheckCircle2, ar: 'اختيار الهيكل', en: 'Pick the Structure', milestone: true },
    ],
  },
  {
    id: 'algo-intro',
    labelAr: 'مقدمة الخوارزميات',
    labelEn: 'Algorithms Intro',
    steps: [
      { icon: Compass, ar: 'ما هي الخوارزمية', en: 'What Is an Algo' },
      { icon: Activity, ar: 'عدّ الخطوات', en: 'Step Counting' },
      { icon: Zap, ar: 'رموز Big-O', en: 'Big-O Growth' },
      { icon: Layers, ar: 'الحالات الثلاث', en: 'Best / Avg / Worst' },
      { icon: Database, ar: 'الوقت والذاكرة', en: 'Time vs Space' },
      { icon: ShieldCheck, ar: 'الحالات الحدّية', en: 'Edge Cases', milestone: true },
    ],
  },
  {
    id: 'linear-search',
    labelAr: 'البحث الخطي',
    labelEn: 'Linear Search',
    steps: [
      { icon: Search, ar: 'الفحص التسلسلي', en: 'Sequential Scan' },
      { icon: Compass, ar: 'بيانات غير مرتّبة', en: 'Unsorted Power' },
      { icon: Zap, ar: 'التوقف المبكر', en: 'Early Exit' },
      { icon: Code2, ar: 'تنويعات الكود', en: 'Code Variants' },
      { icon: Activity, ar: 'أسوأ حالة O(n)', en: 'Worst Case O(n)' },
      { icon: Trophy, ar: 'تحدي أول موقع', en: 'First Index Lab', milestone: true },
    ],
  },
  {
    id: 'binary-search',
    labelAr: 'البحث الثنائي',
    labelEn: 'Binary Search',
    steps: [
      { icon: Search, ar: 'البدء من المنتصف', en: 'Halving Search' },
      { icon: Activity, ar: 'سباق مع الخطي', en: 'Race vs Linear' },
      { icon: ShieldCheck, ar: 'شرط الترتيب', en: 'Sorted Invariant' },
      { icon: Code2, ar: 'مختبر الأخطاء', en: 'Off-by-One Lab' },
      { icon: Zap, ar: 'كفاءة O(log n)', en: 'O(log n) Cost' },
      { icon: Trophy, ar: 'موضع الإدراج', en: 'Insert Position', milestone: true },
    ],
  },
];

const PRACTICE_MODES = [
  {
    id: 'arena',
    route: 'arena',
    labelAr: 'ساحة التحديات',
    labelEn: 'Arena Judge',
    file: 'balanced_brackets.py',
    descAr: 'اكتب حلّك، اختبر الأمثلة فوراً، ثم أرسله لتقييمه على اختبارات مخفية شاملة.',
    descEn: 'Solve curated problems, run sample cases immediately, then submit for evaluation on hidden test suites.',
    ctaAr: 'افتح ساحة التحديات',
    ctaEn: 'Open Arena',
    code: [
      'def solve(s):',
      '    stack = []',
      '    pairs = {")": "(", "]": "[", "}": "{"}',
      '    for ch in s:',
      '        if ch in pairs:',
      '            if not stack or stack.pop() != pairs[ch]: return False',
      '        else: stack.append(ch)',
      '    return len(stack) == 0',
    ],
    tests: [
      { label: 'solve("({[]})") -> True', status: 'PASS', pass: true },
      { label: 'solve("([)]") -> False', status: 'PASS', pass: true },
      { label: 'Hidden suite edge cases', status: 'AC', pass: true },
    ],
  },
  {
    id: 'ide',
    route: 'ide',
    labelAr: 'بيئة بايثون',
    labelEn: 'Python IDE',
    file: 'main.py',
    descAr: 'محرر متكامل لكتابة وتشغيل كود بايثون مع مدخلات stdin وعرض المخرجات فوراً في مكان واحد.',
    descEn: 'Integrated editor for writing and running Python code with stdin and live output in one place.',
    ctaAr: 'افتح بيئة بايثون',
    ctaEn: 'Launch Python IDE',
    code: [
      'queue = ["P1", "P2", "P3"]',
      'quantum = 2',
      'print("Ready Queue:", queue)',
      'active = queue.pop(0)',
      'print(f"Dispatching {active} for {quantum}ms")',
    ],
    tests: [
      { label: 'stdout: Ready Queue: ["P1", "P2", "P3"]', status: 'EXIT 0', pass: true },
      { label: 'stdout: Dispatching P1 for 2ms', status: 'OK', pass: true },
    ],
  },
  {
    id: 'practice',
    route: 'practice',
    labelAr: 'التدريب الذكي',
    labelEn: 'Guided Practice',
    file: 'binary_search_check.py',
    descAr: 'جلسات تدريب وامتحان موجّهة تتعقّب الأخطاء المفاهيمية الشائعة وتعيدك للدرس المناسب عند الحاجة.',
    descEn: 'Targeted drills and timed exams that detect recurring misconceptions and link back to the right lesson.',
    ctaAr: 'ابدأ جلسة تدريب',
    ctaEn: 'Start Practice',
    code: [
      '# Trace midpoint when lo=0, hi=7',
      'mid = (lo + hi) // 2  # mid = 3',
      '# Predict the next search range if target > nums[3]:',
      'lo = mid + 1          # [4 .. 7]',
    ],
    tests: [
      { label: 'Prediction: lo moves to mid + 1', status: 'VERIFIED', pass: true },
      { label: 'Off-by-one risk check', status: 'CLEAR', pass: true },
    ],
  },
  {
    id: 'workspace',
    route: 'workspace',
    labelAr: 'المساحة الحرة',
    labelEn: 'Free Visual Lab',
    file: 'visual_experiment.sim',
    descAr: 'جرّب المكدس والطابور والبحث وجدولة المعالج والمقارنة جنباً إلى جنب مع تراجع وإعادة وحفظ تجاربك.',
    descEn: 'Experiment freely with Stack, Queue, Search, CPU Scheduling, and side-by-side comparisons.',
    ctaAr: 'ادخل المساحة الحرة',
    ctaEn: 'Open Visual Lab',
    code: [
      'lab.topic = "compare-search"',
      'lab.input = [4, 9, 15, 22, 31, 48, 63]',
      'lab.target = 48',
      'lab.run()  # Linear: 6 steps vs Binary: 3 steps',
    ],
    tests: [
      { label: 'Linear Search comparisons: 6', status: 'O(n)', pass: true },
      { label: 'Binary Search comparisons: 3', status: 'O(log n)', pass: true },
    ],
  },
];

function buildMasteryPillars(curriculumStats, arenaTotal) {
  const hasArenaTotal = Number.isInteger(arenaTotal) && arenaTotal >= 0;
  return [
    {
      id: 'visualizers',
      icon: Layers,
      labelAr: 'محاكيات تفاعلية',
      labelEn: 'Visualizers',
      titleAr: 'شاهد كل تغيّر في الذاكرة خطوة بخطوة',
      titleEn: 'Watch every memory state transition live',
      descAr: 'كل درس يربط بين الرسم المتحرك، الكود المتزامن، وسؤال التوقّع قبل الكشف لترسيخ الفهم العميق.',
      descEn: 'Every lesson couples interactive visualization, synced code, and predict-before-reveal prompts.',
      activeDots: 3,
      metrics: [
        { ar: 'دروس تفاعلية', en: 'Interactive Lessons', val: String(curriculumStats.totalLessons) },
        { ar: 'مسارات رسمية', en: 'Official Tracks', val: String(curriculumStats.trackCount) },
      ],
    },
    {
      id: 'arena',
      icon: Trophy,
      labelAr: 'ساحة التحديات',
      labelEn: 'Arena Judge',
      titleAr: 'ممارسة برمجية بأسلوب المسابقات الاحترافية',
      titleEn: 'Structured coding challenges & fair scoring',
      descAr: hasArenaTotal
        ? `${arenaTotal} تحدياً أصلياً مع اختبارات مخفية وتاريخ محاولات ونقاط تحدٍ واضحة بدون عقوبة على المحاولات الفاشلة.`
        : 'تحديات برمجية أصلية مع اختبارات مخفية وتاريخ محاولات ونقاط تحدٍ واضحة بدون عقوبة على المحاولات الفاشلة.',
      descEn: hasArenaTotal
        ? `${arenaTotal} original problems with hidden-test judging, submission history, and transparent Weighted Arena Score.`
        : 'Original problems with hidden-test judging, submission history, and transparent Weighted Arena Score.',
      activeDots: 5,
      metrics: [
        {
          ar: hasArenaTotal ? 'تحديات متاحة' : 'تحديات Arena',
          en: hasArenaTotal ? 'Available Problems' : 'Arena Problems',
          val: hasArenaTotal ? String(arenaTotal) : '—',
        },
        { ar: 'عقوبة الأخطاء', en: 'Failed-Try Penalty', val: '0' },
      ],
    },
    {
      id: 'remediation',
      icon: ShieldCheck,
      labelAr: 'التشخيص والتدريب',
      labelEn: 'Remediation',
      titleAr: 'رصد الأخطاء المفاهيمية وإصلاحها عملياً',
      titleEn: 'Pinpoint misconceptions and practice them away',
      descAr: 'لا يكتفي النظام بقول «خطأ»؛ بل يصنّف السبب (مثل تجاوز الحد أو نسيان شرط الترتيب) ويبني تدريباً علاجياً له.',
      descEn: 'Instead of a bare red X, SIMULAR tags the misconception family and generates targeted remediation drills.',
      activeDots: 6,
      metrics: [
        { ar: 'أنماط التدريب', en: 'Practice Modes', val: '2' },
        { ar: 'معاينة الحل', en: 'Predict-First', val: '100%' },
      ],
    },
    {
      id: 'simo',
      icon: Sparkles,
      labelAr: 'معلّم سيمو الذكي',
      labelEn: 'Simo AI Tutor',
      titleAr: 'توجيه سقراطي يضيء لك الخطوة دون حرق الحل',
      titleEn: 'Socratic guidance that points you where to look',
      descAr: 'يعرف سيمو الدرس الحالي وحالة المحاكي والكود المكتوب ليقدّم لك تلميحاً مخصصاً يساعدك على التفكير بنفسك.',
      descEn: 'Simo sees your active lesson, visualizer state, and code so hints stay grounded and genuinely helpful.',
      activeDots: 7,
      metrics: [
        { ar: 'لغات الدعم', en: 'Languages', val: 'AR / EN' },
        { ar: 'متاح أثناء الدراسة', en: 'Context-Aware', val: '24/7' },
      ],
    },
  ];
}

function buildFaqItems(curriculumStats) {
  return [
    {
      qAr: 'هل أحتاج لتثبيت أي برامج للبدء في سيميولار؟',
      qEn: 'Do I need to install anything locally to use SIMULAR?',
      aAr: 'لا. يمكنك استكشاف الدروس والمحاكيات التفاعلية والمساحة الحرة ومحرّر بايثون مباشرة عبر المتصفح دون الحاجة لتثبيت أي برامج.',
      aEn: 'No. You can explore lessons, interactive visualizers, the Free Visual Lab, and Python IDE right in your browser without local installation.',
    },
    {
      qAr: 'كيف تعمل التقييمات ونقاط التحدي في ساحة Arena؟',
      qEn: 'How do Arena judging and Arena Score work?',
      aAr: 'تشغّل أمثلة الشرح فوراً لتتأكد من فكرتك، وعند الإرسال تُقيّم الشيفرة على اختبارات مخفية. نقاط التحدي (Weighted Arena Score) تُحتسب مرة واحدة لكل تحدٍ مقبول دون خصم على المحاولات التجريبية الفاشلة.',
      aEn: 'Public samples run right away so you can verify your idea. Submissions are evaluated on private hidden tests. Arena Score awards credit once per solved challenge with zero penalty for ordinary failed debugging tries.',
    },
    {
      qAr: 'هل الشهادات الصادرة موثّقة وقابلة للتحقق؟',
      qEn: 'Are SIMULAR certificates verifiable?',
      aAr: 'نعم، تُصدر الشهادات الرسمية بعد اجتياز التقييمات والتحديات المطلوبة، وتُوقّع رقمياً مع معرّف فريد يتيح لأي شخص التحقق من صحتها عبر صفحة التحقق العامة.',
      aEn: 'Yes. Official certificates are awarded after passing the required assessments and coding challenges, digitally signed with a unique ID that anyone can verify on our public verification page.',
    },
    {
      qAr: 'هل مختبر جدولة المعالج (CPU Scheduling) يُحسب ضمن المسارات الرسمية؟',
      qEn: 'Is CPU Scheduling counted inside the official tracks?',
      aAr: `لا — نعرضه بوضوح كمختبر تفاعلي مستقل (Standalone Lab) لمحاكاة FCFS و Round Robin ومخطط Gantt، بينما تشمل المسارات الرسمية (${curriculumStats.trackCount}) ما مجموعه ${curriculumStats.totalLessons} درساً تفاعلياً.`,
      aEn: `No. CPU Scheduling is explicitly labeled as a Standalone Interactive Lab for FCFS, Round Robin, and Gantt charts, separate from the ${curriculumStats.totalLessons} lessons across our ${curriculumStats.trackCount} official tracks.`,
    },
    {
      qAr: 'هل تدعم المنصة اللغة العربية والوضع الليلي بالكامل؟',
      qEn: 'Does SIMULAR fully support Arabic RTL and Dark Mode?',
      aAr: 'نعم، تدعم المنصة الواجهة العربية (RTL) والإنجليزية (LTR)، مع إمكانية التبديل السلس بين المظهرين النهاري والليلي في أي وقت.',
      aEn: 'Yes. SIMULAR supports both Arabic RTL and English LTR, with seamless switching between Light and Dark themes anytime.',
    },
    {
      qAr: 'كيف يضمن سيمو عدم إعطاء الإجابة الجاهزة فوراً؟',
      qEn: 'How does Simo guide learning without spoiling solutions?',
      aAr: 'يركّز سيمو على التلميحات السقراطية وطرح الأسئلة الفاحصة المرتبطة بحالة المحاكي الحالية، كما ترتبط تلميحات Arena بسياسة شفافة توضّح معامل نقاط التحدي عند كشف التلميح.',
      aEn: 'Simo gives Socratic hints grounded in your current visualizer state and code. In Arena, revealing hints transparently applies the documented Arena Score multiplier without hiding the rules.',
    },
  ];
}

export function LandingView({
  lang = 'ar',
  onNavigate,
  onOpenLesson,
  onOpenCertificates = null,
}) {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  // Preserved interactive Stack mini-lab state
  const [heroStack, setHeroStack] = useState([12, 24]);
  const [heroGuess, setHeroGuess] = useState(null);
  const [heroEvent, setHeroEvent] = useState(null);

  // Source-driven canonical stats (tracks, official lessons, standalone labs, live Arena count)
  const curriculumStats = useMemo(() => getOfficialCurriculumStats(), []);
  const [arenaStats, setArenaStats] = useState({ status: 'loading', totalPublished: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchArenaCatalogStats({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setArenaStats(res);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError' && !controller.signal.aborted) {
          setArenaStats({ status: 'error', totalPublished: null });
        }
      });
    return () => controller.abort();
  }, []);

  const hasArenaTotal = Number.isInteger(arenaStats.totalPublished) && arenaStats.totalPublished >= 0;

  const topicStripItems = useMemo(() => {
    const officialItems = curriculumStats.tracks.map((track) => ({
      id: track.id,
      icon: TRACK_ICONS[track.id] || Layers,
      ar: track.shortAr,
      en: track.shortEn,
    }));
    const labItems = curriculumStats.standaloneLabs.map((lab) => ({
      id: lab.id,
      icon: TRACK_ICONS[lab.id] || Cpu,
      ar: lab.id === 'cpu-scheduling' ? 'جدولة المعالج' : lab.titleAr,
      en: lab.id === 'cpu-scheduling' ? 'CPU Scheduling' : lab.titleEn,
    }));
    return [...officialItems, ...labItems, ...PLATFORM_TOOL_PREVIEW];
  }, [curriculumStats]);

  const masteryPillars = useMemo(
    () => buildMasteryPillars(curriculumStats, arenaStats.totalPublished),
    [curriculumStats, arenaStats.totalPublished]
  );

  const faqItems = useMemo(() => buildFaqItems(curriculumStats), [curriculumStats]);

  // Interactive landing showcases
  const [activeRoadmapId, setActiveRoadmapId] = useState('stack');
  const [activePracticeId, setActivePracticeId] = useState('arena');
  const [activePillarIdx, setActivePillarIdx] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const activeRoadmap = ROADMAPS.find((r) => r.id === activeRoadmapId) || ROADMAPS[0];
  const activeRoadmapLessonsCount = curriculumStats.lessonCountByTrack[activeRoadmap.id] || 0;
  const stackLessonsCount = curriculumStats.lessonCountByTrack.stack || 0;
  const activePractice = PRACTICE_MODES.find((m) => m.id === activePracticeId) || PRACTICE_MODES[0];
  const activePillar = masteryPillars[activePillarIdx] || masteryPillars[0];
  const ActivePillarIcon = activePillar.icon;
  const featuredSubjects = SUBJECT_CATALOG.slice(0, 3);

  const handleHeroPredict = (choice) => {
    setHeroGuess(choice);
    if (choice === 'top-40') {
      const next = [12, 24, 40];
      setHeroStack(next);
      setHeroEvent({ step: 1, op: 'push', value: 40, stack: next, result: null });
    } else {
      setHeroStack([12, 24]);
      setHeroEvent(null);
    }
  };

  const resetHeroMiniLab = () => {
    setHeroStack([12, 24]);
    setHeroGuess(null);
    setHeroEvent(null);
  };

  const handleOpenCerts = () => {
    if (onOpenCertificates) {
      onOpenCertificates();
    } else {
      onNavigate('progress');
    }
  };

  return (
    <div className="lp-root">
      {/* 1. Centered Hero + Simo Horizon Dome + Full-Width Dark Topic Strip */}
      <section className="lp-hero-shell" aria-label={isAr ? 'مقدمة سيميولار' : 'SIMULAR Hero'}>
        <div className="lp-hero-top">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>
              {isAr
                ? 'مختبر سيميولار لعلوم الحاسب • جامعة المنصورة'
                : 'SIMULAR CS Lab • Mansoura University'}
            </span>
          </span>

          <h1 className="lp-hero-h1">
            {isAr ? (
              <>
                تعلّم <span className="lp-hero-highlight">علوم الحاسب</span> بالممارسة والتصوّر
              </>
            ) : (
              <>
                Learn <span className="lp-hero-highlight">Computer Science</span> Hands-On
              </>
            )}
          </h1>

          <p className="lp-hero-sub">
            {isAr
              ? hasArenaTotal
                ? `${curriculumStats.totalLessons} درساً تفاعلياً عبر ${curriculumStats.trackCount} مسارات رسمية، محاكيات ذاكرة حيّة، ساحة تحديات بـ ${arenaStats.totalPublished} مسألة أصلية، ومعلّم سيمو الذكي — بالعربية والإنجليزية.`
                : `${curriculumStats.totalLessons} درساً تفاعلياً عبر ${curriculumStats.trackCount} مسارات رسمية، محاكيات ذاكرة حيّة، ساحة تحديات برمجية بتقييم فوري، ومعلّم سيمو الذكي — بالعربية والإنجليزية.`
              : hasArenaTotal
              ? `${curriculumStats.totalLessons} interactive lessons across ${curriculumStats.trackCount} official tracks, live memory visualizers, a ${arenaStats.totalPublished}-problem Arena, and Simo AI guidance — in Arabic & English.`
              : `${curriculumStats.totalLessons} interactive lessons across ${curriculumStats.trackCount} official tracks, live memory visualizers, an interactive coding Arena, and Simo AI guidance — in Arabic & English.`}
          </p>

          <button
            type="button"
            className="lp-hero-cta-primary"
            onClick={() => onNavigate('home')}
          >
            <span>{isAr ? 'ابدأ التعلّم الآن' : 'Start Learning Now'}</span>
            <ArrowIcon size={18} />
          </button>

          <div className="lp-hero-alt-row">
            <button type="button" className="btn btn--sm btn--subtle" onClick={() => onNavigate('explore')}>
              <Compass size={14} />
              <span>{isAr ? 'استكشف الدروس' : 'Explore Lessons'}</span>
            </button>
            <button type="button" className="btn btn--sm btn--subtle" onClick={() => onNavigate('arena')}>
              <Trophy size={14} />
              <span>{isAr ? 'ساحة التحديات' : 'Arena'}</span>
            </button>
            <button type="button" className="btn btn--sm btn--subtle" onClick={() => onNavigate('workspace')}>
              <FlaskConical size={14} />
              <span>{isAr ? 'المساحة الحرة' : 'Visual Lab'}</span>
            </button>
            <button type="button" className="btn btn--sm btn--subtle" onClick={() => onNavigate('ide')}>
              <Terminal size={14} />
              <span>{isAr ? 'محرر بايثون' : 'Python IDE'}</span>
            </button>
          </div>
        </div>

        <div className="lp-hero-stage">
          <div className="lp-hero-owl">
            <SimoOwl mood="verified" size={88} label={isAr ? 'سيمو البومة الذكية' : 'Simo the Cyborg Owl'} />
          </div>
          <div className="lp-hero-dome">
            <div className="lp-dome-chips">
              <span className="lp-dome-chip">
                {isAr
                  ? `${curriculumStats.totalLessons} درساً تفاعلياً`
                  : `${curriculumStats.totalLessons} Interactive Lessons`}
              </span>
              <span className="lp-dome-chip">
                {isAr
                  ? `${curriculumStats.trackCount} مسارات رسمية`
                  : `${curriculumStats.trackCount} Official Tracks`}
              </span>
              <span className="lp-dome-chip">
                {hasArenaTotal
                  ? isAr
                    ? `${arenaStats.totalPublished} تحدي Arena`
                    : `${arenaStats.totalPublished} Arena Challenges`
                  : isAr
                  ? 'تحديات Arena التفاعلية'
                  : 'Interactive Arena Challenges'}
              </span>
              {curriculumStats.cpuLab && (
                <span className="lp-dome-chip">
                  {isAr ? 'مختبر جدولة المعالج مستقل' : 'Standalone CPU Lab'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div
          className="lp-topic-strip"
          role="region"
          aria-label={isAr ? 'مواضيع وميزات سيميولار' : 'SIMULAR learning topics and features'}
        >
          <div className="lp-marquee-viewport">
            <div className="lp-marquee-track">
              <ul className="lp-marquee-group">
                {topicStripItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id} className="lp-marquee-item">
                      <span className="lp-topic-pill">
                        <Icon size={15} className="lp-topic-icon" aria-hidden="true" />
                        <span className="lp-topic-label">{isAr ? item.ar : item.en}</span>
                      </span>
                      <span className="lp-marquee-sep" aria-hidden="true" />
                    </li>
                  );
                })}
              </ul>
              <ul className="lp-marquee-group lp-marquee-group--clone" aria-hidden="true">
                {topicStripItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={`${item.id}-clone`} className="lp-marquee-item">
                      <span className="lp-topic-pill">
                        <Icon size={15} className="lp-topic-icon" aria-hidden="true" />
                        <span className="lp-topic-label">{isAr ? item.ar : item.en}</span>
                      </span>
                      <span className="lp-marquee-sep" aria-hidden="true" />
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive 2-Column Serpentine Roadmap Split */}
      <section className="lp-band lp-split">
        <div className="lp-split-copy">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'خارطة طريق منظّمة' : 'Guided Roadmaps'}</span>
          </span>
          <h2 className="lp-h2">
            {isAr
              ? 'تعلّم بترتيب منطقي، لا دروساً مبعثرة'
              : 'Follow a structured path, not random tutorials'}
          </h2>
          <p className="lp-lead">
            {isAr
              ? 'كل مسار رسمي يبني الفكرة تدريجياً: من الحدس البصري وتمثيل الذاكرة حتى كود بايثون وتحدي التطبيق العملي.'
              : 'Every official track builds intuition step by step: from visual memory models through Python code and capstone challenges.'}
          </p>

          <div className="lp-chip-cloud" role="tablist" aria-label={isAr ? 'اختر المسار' : 'Select track'}>
            {ROADMAPS.map((rm) => (
              <button
                key={rm.id}
                type="button"
                role="tab"
                aria-selected={activeRoadmap.id === rm.id}
                className={`lp-mode-pill ${activeRoadmap.id === rm.id ? 'is-active' : ''}`}
                onClick={() => setActiveRoadmapId(rm.id)}
              >
                <span>{isAr ? rm.labelAr : rm.labelEn}</span>
              </button>
            ))}
          </div>

          <button type="button" className="lp-inline-link" onClick={() => onNavigate('explore')}>
            <span>{isAr ? 'تصفح جميع المسارات والمواد' : 'Browse all tracks & subjects'}</span>
            <ArrowIcon size={16} />
          </button>
        </div>

        <div className="lp-split-visual">
          <div className="lp-dark-panel lp-showcase-static">
            <div className="lp-dark-panel-head">
              <span className="lp-dark-tag">
                <Layers size={14} style={{ color: '#5fd1c7' }} />
                <span>{isAr ? activeRoadmap.labelAr : activeRoadmap.labelEn}</span>
                <span style={{ opacity: 0.72, fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }} dir="ltr">
                  {activeRoadmapLessonsCount} {isAr ? 'درس' : 'lessons'}
                </span>
              </span>
              <span className="lp-dark-preview-label">
                {isAr ? 'معاينة المسار' : 'Track Preview'}
              </span>
            </div>

            <div className="lp-roadmap-grid">
              {activeRoadmap.steps.map((step, idx) => {
                const StepIcon = step.icon;
                return (
                  <div
                    key={idx}
                    className={`lp-roadmap-node ${step.milestone ? 'is-milestone' : ''}`}
                  >
                    <div className="lp-node-tile">
                      <span className="lp-node-num" dir="ltr">
                        {idx + 1}
                      </span>
                      <StepIcon size={22} />
                    </div>
                    <span className="lp-node-label">{isAr ? step.ar : step.en}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Full-Catalog Strip + Tinted "Learn by Doing" Dark Code/Verdict Split */}
      <section className="lp-band" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="lp-catalog-banner">
          <div>
            <h2>
              {isAr
                ? 'استكشف كامل المحتوى التفاعلي في مكان واحد'
                : 'Explore the complete interactive curriculum'}
            </h2>
            <p>
              {isAr
                ? 'تعلّم هياكل البيانات والخوارزميات بالتجربة، واستكشف مختبر جدولة المعالج التفاعلي.'
                : 'Learn Data Structures and Algorithms hands-on, and explore the interactive CPU Scheduling lab.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            style={{ minHeight: 44 }}
            onClick={() => onNavigate('explore')}
          >
            <span>{isAr ? 'افتح دليل المواد' : 'Open Subject Catalog'}</span>
            <ArrowIcon size={15} />
          </button>
        </div>

        <div className="lp-band--tinted">
          <div className="lp-split">
            <div className="lp-split-copy">
              <span className="section-kicker">
                <span className="diamond-bullet" />
                <span>{isAr ? 'تعلّم بالتطبيق الفعلي' : 'Learn by Doing'}</span>
              </span>
              <h2 className="lp-h2">
                {isAr
                  ? 'اكتب الكود، شغّل المختبر، وشاهد النتيجة فوراً'
                  : 'Write code, run experiments, see real verdicts'}
              </h2>
              <p className="lp-lead">
                {isAr ? activePractice.descAr : activePractice.descEn}
              </p>

              <div className="lp-chip-cloud" role="tablist" aria-label={isAr ? 'بيئات التطبيق' : 'Practice environments'}>
                {PRACTICE_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={activePractice.id === m.id}
                    className={`lp-mode-pill ${activePractice.id === m.id ? 'is-active' : ''}`}
                    onClick={() => setActivePracticeId(m.id)}
                  >
                    <span>{isAr ? m.labelAr : m.labelEn}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn--primary"
                style={{ minHeight: 44 }}
                onClick={() => onNavigate(activePractice.route)}
              >
                <span>{isAr ? activePractice.ctaAr : activePractice.ctaEn}</span>
                <ArrowIcon size={15} />
              </button>
            </div>

            <div className="lp-split-visual">
              <div className="lp-code-panel">
                <div className="lp-code-bar">
                  <span className="lp-code-filename">
                    <span className="lp-code-dot" />
                    <span>{activePractice.file}</span>
                  </span>
                  <span className="badge badge--mono" style={{ fontSize: '0.68rem' }}>
                    SIMULAR
                  </span>
                </div>
                <div className="lp-code-body">
                  {activePractice.code.map((line, i) => (
                    <div key={i} className="lp-code-line">
                      <span className="lp-code-ln">{i + 1}</span>
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
                <div className="lp-code-tests">
                  <span className="lp-code-tests-label">
                    {isAr ? 'المخرجات والاختبارات' : 'OUTPUT & CHECKS'}
                  </span>
                  {activePractice.tests.map((t, i) => (
                    <div key={i} className={`lp-test-row ${t.pass ? 'is-pass' : 'is-fail'}`}>
                      <span>{t.label}</span>
                      <strong>{t.status}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Visual-First Interactive Live Mini-Lab (Preserved StackView push(40)) */}
      <section className="lp-band lp-split lp-split--visual-first">
        <div className="lp-split-copy">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'توقّع قبل المشاهدة' : 'Predict Before Reveal'}</span>
          </span>
          <h2 className="lp-h2">
            {isAr
              ? 'جرّب بنفسك: أين يذهب العنصر الجديد داخل المكدس؟'
              : 'Try it yourself: where does push(40) land on a Stack?'}
          </h2>
          <p className="lp-lead">
            {isAr
              ? 'هذا نموذج حيّ مصغّر من محرك سيميولار. سجّل توقّعك أولاً ليكشف المحرك الانتقال الفعلي وفق قاعدة LIFO.'
              : 'A live miniature of the SIMULAR engine. Commit your prediction first to reveal the exact LIFO transition.'}
          </p>
          <button
            type="button"
            className="btn btn--primary"
            style={{ minHeight: 44 }}
            onClick={() => onOpenLesson('stack')}
          >
            <Play size={15} />
            <span>
              {isAr
                ? `افتح مسار المكدس الكامل (${stackLessonsCount} درساً)`
                : `Open Full Stack Track (${stackLessonsCount} Lessons)`}
            </span>
          </button>
        </div>

        <div className="lp-split-visual">
          <div className="hero-minilab" style={{ width: '100%' }}>
            <div className="hero-minilab-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SimoOwl
                  mood={
                    heroGuess === null
                      ? 'predict'
                      : heroGuess === 'top-40'
                      ? 'verified'
                      : 'diagnose'
                  }
                  size={36}
                />
                <strong style={{ fontSize: '0.88rem' }}>
                  {isAr ? 'توقّع النتيجة قبل التشغيل' : 'Predict Before Reveal'}
                </strong>
              </div>
              {heroGuess && (
                <button type="button" className="btn btn--sm btn--subtle" onClick={resetHeroMiniLab}>
                  {isAr ? 'إعادة' : 'Reset'}
                </button>
              )}
            </div>

            <div className="hero-minilab-body">
              <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                {isAr ? (
                  <>
                    المكدس يبدأ بـ <bdi dir="ltr">[12, 24]</bdi>. أين يذهب العنصر عند{' '}
                  </>
                ) : (
                  'Stack is [12, 24]. Where does 40 go on '
                )}
                <CodeToken tone="brand">push(40)</CodeToken>
                {isAr ? '؟' : '?'}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`chip-btn ${heroGuess === 'top-40' ? 'is-active' : ''}`}
                  onClick={() => handleHeroPredict('top-40')}
                >
                  {isAr ? 'فوق 24 (يصبح Top)' : 'Above 24 (new Top)'}
                </button>
                <button
                  type="button"
                  className={`chip-btn ${heroGuess === 'bottom-40' ? 'is-active' : ''}`}
                  onClick={() => handleHeroPredict('bottom-40')}
                >
                  {isAr ? 'أسفل 12' : 'Below 12'}
                </button>
              </div>

              {heroGuess === 'top-40' && (
                <div className="alert-box alert-box--success" style={{ padding: '7px 10px' }}>
                  <CheckCircle2 size={15} />
                  <span style={{ fontSize: '0.82rem' }}>
                    {isAr
                      ? 'صحيح — وفق قاعدة LIFO يدخل العنصر الجديد إلى القمة مباشرة.'
                      : 'Correct — under LIFO, push(40) lands directly on Top.'}
                  </span>
                </div>
              )}

              {heroGuess === 'bottom-40' && (
                <div className="alert-box alert-box--error" style={{ padding: '7px 10px' }}>
                  <XCircle size={15} />
                  <span style={{ fontSize: '0.82rem' }}>
                    {isAr
                      ? 'المكدس لا يضيف من القاعدة؛ جرّب الاختيار الآخر.'
                      : 'Stacks never insert at the bottom; try the other option.'}
                  </span>
                </div>
              )}

              <StackView
                stack={heroStack}
                currentEvent={heroEvent}
                currentStep={heroEvent ? 1 : 0}
                totalSteps={1}
                hasExecuted={true}
                lang={lang}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Tinted Verifiable Certificate Preview Split */}
      <section className="lp-band lp-band--tinted">
        <div className="lp-split">
          <div className="lp-split-copy">
            <span className="section-kicker">
              <span className="diamond-bullet" />
              <span>{isAr ? 'شهادات قائمة على الدليل' : 'Evidence-Based Certificates'}</span>
            </span>
            <h2 className="lp-h2">
              {isAr
                ? 'أثبت إتقانك بشهادة موقّعة رقمياً وقابلة للتحقق'
                : 'Prove mastery with cryptographically verifiable credentials'}
            </h2>
            <p className="lp-lead">
              {isAr ? (
                <>
                  تُمنح الشهادات الرسمية بعد اجتياز اختبارات المسار (
                  <bdi dir="ltr">≥80%</bdi>
                  ) وحل التحديات البرمجية المطلوبة بنجاح. كل شهادة تحمل معرّفاً فريداً وتوقيعاً رقمياً يمكن التحقق منه عبر صفحة التحقق العامة.
                </>
              ) : (
                'Official credentials are earned by passing track capstone assessments (≥80%) and solving the required Arena challenges. Every certificate carries a unique ID and digital signature that anyone can verify online.'
              )}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--primary" style={{ minHeight: 44 }} onClick={handleOpenCerts}>
                <Award size={15} />
                <span>{isAr ? 'استعرض مركز الشهادات' : 'Open Certificate Center'}</span>
              </button>
              <button type="button" className="btn btn--subtle" style={{ minHeight: 44 }} onClick={() => onNavigate('verify')}>
                <ShieldCheck size={15} />
                <span>{isAr ? 'التحقق من شهادة' : 'Verify a Certificate'}</span>
              </button>
            </div>
          </div>

          <div className="lp-split-visual">
            <div className="lp-cert-stack">
              <div className="lp-cert-shadow" aria-hidden="true" />
              <div className="lp-cert-card">
                <div className="sim-cert-seal">
                  <Award size={22} />
                </div>
                <span className="lp-cert-kicker">SIMULAR • VERIFIED CREDENTIAL</span>
                <div className="lp-cert-name">{isAr ? 'مسار هياكل البيانات' : 'Data Structures Track'}</div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', maxWidth: '30ch' }}>
                  {isAr
                    ? 'معاينة توضيحية للشهادة الرقمية الصادرة بعد اجتياز التقييم المعتمد والتحديات المطلوبة.'
                    : 'Illustrative preview of a credential issued after passing the official assessment and required problems.'}
                </p>
                <div className="lp-cert-foot">
                  <span dir="ltr">SIM-CERT-2026-DS</span>
                  <span dir="ltr">VERIFIED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Interactive Mastery Pillars Stage + < > Pager */}
      <section className="lp-band lp-split">
        <div className="lp-split-copy">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'كل خطوة تُصنع للبقاء' : 'Built to Stick'}</span>
          </span>
          <h2 className="lp-h2">
            {isAr
              ? 'أربعة ركائز تحوّل الحفظ إلى فهم هندسي'
              : 'Four pillars that turn memorization into intuition'}
          </h2>
          <p className="lp-lead">
            {isAr
              ? 'لا تكتفي سيميولار بشرح النظريات نصياً؛ بل تدمج المحاكاة، التحكيم، تشخيص الأخطاء، ومساعدة سيمو في رحلة واحدة.'
              : 'SIMULAR unites visual simulation, online judging, misconception tracking, and Socratic tutoring inside one cohesive flow.'}
          </p>

          <div className="lp-chip-cloud" role="tablist" aria-label={isAr ? 'ركائز التعلّم' : 'Mastery pillars'}>
            {masteryPillars.map((p, idx) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={activePillarIdx === idx}
                  className={`lp-mode-pill ${activePillarIdx === idx ? 'is-active' : ''}`}
                  onClick={() => setActivePillarIdx(idx)}
                >
                  <Icon size={14} />
                  <span>{isAr ? p.labelAr : p.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lp-split-visual" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lp-pillar-stage">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="sim-cert-seal">
                  <ActivePillarIcon size={20} />
                </span>
                <div>
                  <strong style={{ display: 'block', fontSize: '1.02rem' }}>
                    {isAr ? activePillar.titleAr : activePillar.titleEn}
                  </strong>
                  <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                    {isAr
                      ? `الركيزة ${activePillarIdx + 1} من ${masteryPillars.length}`
                      : `Pillar ${activePillarIdx + 1} of ${masteryPillars.length}`}
                  </span>
                </div>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
              {isAr ? activePillar.descAr : activePillar.descEn}
            </p>

            <div className="lp-pillar-dots" aria-hidden="true">
              {Array.from({ length: 7 }).map((_, i) => (
                <span
                  key={i}
                  className={`lp-step-dot ${
                    i < activePillar.activeDots - 1
                      ? 'is-done'
                      : i === activePillar.activeDots - 1
                      ? 'is-active'
                      : ''
                  }`}
                >
                  {i + 1}
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {activePillar.metrics.map((m, i) => (
                <span key={i} className="badge badge--neutral" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                  <strong dir="ltr" className="font-mono" style={{ marginInlineEnd: 6 }}>
                    {m.val}
                  </strong>
                  <span>{isAr ? m.ar : m.en}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="lp-pager-row">
            <button
              type="button"
              className="lp-pager-btn"
              aria-label={isAr ? 'الركيزة السابقة' : 'Previous pillar'}
              onClick={() => setActivePillarIdx((i) => (i - 1 + masteryPillars.length) % masteryPillars.length)}
            >
              <PrevIcon size={18} />
            </button>
            <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }} dir="ltr">
              {activePillarIdx + 1} / {masteryPillars.length}
            </span>
            <button
              type="button"
              className="lp-pager-btn"
              aria-label={isAr ? 'الركيزة التالية' : 'Next pillar'}
              onClick={() => setActivePillarIdx((i) => (i + 1) % masteryPillars.length)}
            >
              <NextIcon size={18} />
            </button>
          </div>
        </div>
      </section>

      {/* 7. Tinted Simo Diagnostic Error-Highlight Split */}
      <section className="lp-band lp-band--tinted">
        <div className="lp-split">
          <div className="lp-split-copy">
            <span className="section-kicker">
              <span className="diamond-bullet" />
              <span>{isAr ? 'تعلّم من كل خطأ' : 'Simo Diagnostic Guidance'}</span>
            </span>
            <h2 className="lp-h2">
              {isAr
                ? 'هل تعثّرت؟ سيمو يدلّك أين تنظر دون أن يحرق الحل'
                : 'Stuck? Simo shows you where to look — without spoiling it'}
            </h2>
            <p className="lp-lead">
              {isAr
                ? 'بدلاً من إلقاء الإجابة الجاهزة، يلتقط النظام نوع الخطأ (مثل تجاوز حدود المصفوفة أو سحب عنصر من مكدس فارغ) ويوجّهك سيمو لسؤال يقودك للحل بنفسك.'
                : 'Rather than dumping an answer, our rule engine flags the exact mistake family (like off-by-one indexing or empty-stack pop) and Simo gives a crisp Socratic hint.'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--primary" style={{ minHeight: 44 }} onClick={() => onNavigate('practice')}>
                <Lightbulb size={15} />
                <span>{isAr ? 'جرّب التدريب الذكي' : 'Try Guided Practice'}</span>
              </button>
              <button type="button" className="btn btn--subtle" style={{ minHeight: 44 }} onClick={() => onNavigate('progress')}>
                <span>{isAr ? 'سجل الأخطاء والتقدّم' : 'Progress & Mistakes'}</span>
              </button>
            </div>
          </div>

          <div className="lp-split-visual">
            <div className="lp-code-panel">
              <div className="lp-code-bar">
                <span className="lp-code-filename">
                  <span className="lp-code-dot" style={{ background: '#df6b4d' }} />
                  <span>safe_pop.py</span>
                </span>
                <span className="badge badge--error" style={{ fontSize: '0.68rem' }}>
                  {isAr ? 'حالة حدّية' : 'EDGE CASE'}
                </span>
              </div>
              <div className="lp-code-body">
                <div className="lp-code-line">
                  <span className="lp-code-ln">1</span>
                  <span>def safe_pop(stack):</span>
                </div>
                <div className="lp-code-line is-error">
                  <span className="lp-code-ln">2</span>
                  <span>    return stack.pop()  # What if stack is empty?</span>
                </div>
                <div className="lp-code-line">
                  <span className="lp-code-ln">3</span>
                  <span># Check precondition before mutating top</span>
                </div>
              </div>
              <div className="lp-code-diag-row">
                <SimoOwl mood="thinking" size={44} />
                <div className="lp-hint-bubble">
                  {isAr
                    ? 'تلميح سيمو: قبل تنفيذ pop() على المكدس، ماذا يحدث إذا كان طوله يساوي صفراً؟ أضف شرطاً يحمي هذه الحالة أولاً.'
                    : 'Simo Hint: Before calling pop(), what happens when len(stack) == 0? Guard that boundary condition first.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Static Display-Only Lessons & Subjects Showcase */}
      <section className="lp-band lp-showcase-section" aria-labelledby="lp-showcase-heading">
        <div className="lp-showcase-header">
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'معاينة الدروس والمواد' : 'Lessons Showcase'}</span>
          </span>
          <h2 id="lp-showcase-heading" className="lp-h2">
            {isAr
              ? 'نظرة على تجربة الدروس التفاعلية'
              : 'A glimpse inside SIMULAR interactive lessons'}
          </h2>
          <p className="lp-lead" style={{ textAlign: 'center' }}>
            {isAr
              ? 'نماذج بصرية وتطبيقات عملية عبر هياكل البيانات والخوارزميات ونظم التشغيل لبناء الفهم خطوة بخطوة.'
              : 'Visual models and structured lessons across Data Structures, Algorithms, and Operating Systems built for lasting intuition.'}
          </p>
        </div>

        <div className="lp-subjects-mini-grid">
          {featuredSubjects.map((subj) => {
            const meta = getSubjectShowcaseMeta(subj, curriculumStats);
            const badgeText =
              meta.officialTrackCount > 0
                ? isAr
                  ? `${meta.officialTrackCount} مسارات • ${meta.officialLessonCount} درساً`
                  : `${meta.officialTrackCount} tracks • ${meta.officialLessonCount} lessons`
                : meta.standaloneLabs.length > 0
                ? isAr
                  ? 'مختبر تفاعلي مستقل'
                  : 'Standalone Lab'
                : isAr
                ? `${subj.lessons.length} موضوعات`
                : `${subj.lessons.length} topics`;

            return (
              <article key={subj.id} className="lp-subject-mini-card lp-showcase-static">
                <div className="lp-subject-mini-visual arabesque-stage">
                  <SubjectSchematic kind={subj.schematic} />
                </div>
                <div className="lp-subject-mini-body">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.98rem' }}>
                      {isAr ? subj.titleAr : subj.titleEn}
                    </strong>
                    <span className="badge badge--brand">
                      {badgeText}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--ink-secondary)' }}>
                    {renderBidiText(isAr ? subj.summaryAr : subj.summaryEn)}
                  </p>
                  {meta.availableItems.length > 0 && (
                    <div className="lp-showcase-chips">
                      {meta.availableItems.map((lesson) => (
                        <span key={lesson.id} className="lp-showcase-chip">
                          {isAr ? lesson.titleAr : lesson.titleEn}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 9. Centered FAQ Accordion */}
      <section className="lp-faq" aria-labelledby="lp-faq-heading">
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'أسئلة شائعة' : 'FAQ'}</span>
          </span>
          <h2 id="lp-faq-heading" className="lp-h2">
            {isAr ? 'إجابات سريعة قبل أن تبدأ' : 'Quick answers before you start'}
          </h2>
        </div>

        <div className="lp-faq-list">
          {faqItems.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={idx} className="lp-faq-item">
                <button
                  type="button"
                  className="lp-faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx((cur) => (cur === idx ? -1 : idx))}
                >
                  <span>{isAr ? item.qAr : item.qEn}</span>
                  <ChevronDown
                    size={18}
                    style={{
                      flexShrink: 0,
                      color: 'var(--brand-primary)',
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.16s ease',
                    }}
                  />
                </button>
                {isOpen && (
                  <div className="lp-faq-body">{isAr ? item.aAr : item.aEn}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Bottom Curved Wave Final CTA */}
      <section className="lp-finale" aria-label={isAr ? 'دعوة للبدء' : 'Start Learning CTA'}>
        <div className="lp-finale-copy">
          <h2 className="lp-h2" style={{ maxWidth: '22ch' }}>
            {isAr ? 'جاهز لتحويل المفاهيم إلى حدس برمجي حقيقي؟' : 'Ready to turn CS concepts into intuition?'}
          </h2>
          <p className="lp-lead" style={{ textAlign: 'center' }}>
            {isAr
              ? 'ابدأ من مسارك الأول الآن، جرّب في المساحة الحرة، واختبر مهارتك في ساحة التحديات.'
              : 'Jump into your first track, experiment in the Visual Lab, and test yourself in the Arena.'}
          </p>
          <button
            type="button"
            className="lp-hero-cta-primary"
            onClick={() => onNavigate('home')}
          >
            <span>{isAr ? 'ابدأ رحلتك الآن' : 'Start Your Journey'}</span>
            <ArrowIcon size={18} />
          </button>
        </div>

        <div className="lp-finale-wave">
          <div className="lp-finale-icons" aria-hidden="true">
            <span className="lp-float-badge">
              <Layers size={20} />
            </span>
            <span className="lp-float-badge lp-float-badge--signal">
              <Code2 size={20} />
            </span>
            <div style={{ transform: 'translateY(-4px)' }}>
              <SimoOwl mood="verified" size={76} label={isAr ? 'سيمو' : 'Simo'} />
            </div>
            <span className="lp-float-badge lp-float-badge--push">
              <Trophy size={20} />
            </span>
            <span className="lp-float-badge">
              <Award size={20} />
            </span>
          </div>
          <svg
            className="lp-finale-wave-svg"
            viewBox="0 0 1440 140"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M0,76 C240,128 480,16 720,66 C960,116 1200,14 1440,68 L1440,140 L0,140 Z"
            />
          </svg>
        </div>
      </section>
    </div>
  );
}
