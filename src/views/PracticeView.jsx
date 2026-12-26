import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Eye,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { SimoOwl } from '../components/brand/SimoOwl';
import { PracticeVisualProof } from '../components/practice/PracticeVisualProof';
import { ProgressRing } from '../components/ui/ProgressRing';
import { resolveMisconception } from '../data/misconceptionRegistry';
import {
  PRACTICE_FAMILIES,
  generatePracticeSession,
} from '../engine/practiceGenerator';
import {
  clampQuestionIndex,
  gradePracticeSession,
  stepQuestionIndex,
  tickCountdown,
} from '../engine/practiceSessionUtils';
import { generateRandomSeed } from '../engine/seededRandom';
import { renderBidiText } from '../utils/bidiText';
import { summarizeMistakes } from '../utils/mistakeTracker';

const DIFFICULTY_OPTIONS = [
  { id: 'foundations', ar: 'أساسيات', en: 'Foundations' },
  { id: 'exam', ar: 'مستوى الاختبار', en: 'Exam Level' },
  { id: 'edge', ar: 'حالات حدّية', en: 'Edge Cases' },
];

const COUNT_OPTIONS = [5, 10, 15];

function formatCountdown(sec) {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getFamilyMeta(familyId) {
  return PRACTICE_FAMILIES.find((f) => f.id === familyId) || null;
}

function renderDataPreview(preview, isAr) {
  if (!preview || typeof preview !== 'object') return null;

  if (preview.kind === 'ops') {
    return (
      <div className="practice-preview-strip">
        <div className="practice-preview-row">
          <span className="practice-preview-label">
            {isAr ? 'البداية:' : 'Initial:'}
          </span>
          <code className="badge badge--mono" dir="ltr">
            [{Array.isArray(preview.initial) ? preview.initial.join(', ') : ''}]
          </code>
        </div>
        {Array.isArray(preview.ops) && preview.ops.length > 0 && (
          <div className="practice-preview-row">
            <span className="practice-preview-label">
              {isAr ? 'العمليات:' : 'Ops:'}
            </span>
            <div className="practice-ops-pills" dir="ltr">
              {preview.ops.map((op, i) => (
                <span key={`${op}-${i}`} className="badge badge--mono badge--brand">
                  {op}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (Array.isArray(preview.array)) {
    return (
      <div className="practice-preview-strip">
        <div className="practice-preview-row">
          <span className="practice-preview-label">
            {isAr ? 'المصفوفة:' : 'Array:'}
          </span>
          <code className="badge badge--mono" dir="ltr">
            [{preview.array.join(', ')}]
          </code>
        </div>
        {preview.target !== undefined && preview.target !== null && (
          <div className="practice-preview-row">
            <span className="practice-preview-label">
              {isAr ? 'الهدف:' : 'Target:'}
            </span>
            <code className="badge badge--mono badge--predict" dir="ltr">
              {String(preview.target)}
            </code>
          </div>
        )}
      </div>
    );
  }

  if (preview.kind === 'ram' || preview.kind === 'circular' || preview.kind === 'resize') {
    return (
      <div className="practice-preview-strip" dir="ltr">
        {preview.baseAddr && (
          <span className="badge badge--mono">Base={preview.baseAddr}</span>
        )}
        {preview.elemBytes !== undefined && (
          <span className="badge badge--mono">{preview.elemBytes}B</span>
        )}
        {preview.index !== undefined && (
          <span className="badge badge--mono badge--brand">idx={preview.index}</span>
        )}
        {preview.capacity !== undefined && (
          <span className="badge badge--mono">cap={preview.capacity}</span>
        )}
        {preview.frontIdx !== undefined && (
          <span className="badge badge--mono badge--brand">front={preview.frontIdx}</span>
        )}
        {preview.count !== undefined && (
          <span className="badge badge--mono">count={preview.count}</span>
        )}
      </div>
    );
  }

  return null;
}

export function PracticeView({
  lang = 'ar',
  initialConfig = null,
  diagnosedMistakes = [],
  practiceSummary = null,
  onRouteConfigChange = null,
  onAnswerRecorded = null,
  onSessionComplete = null,
  onHintUsed = null,
  onOpenLesson = null,
  onOpenSimo = null,
  onUpdateSimoContext = null,
  onNavigate = null,
}) {
  const isAr = lang === 'ar';
  const ArrowNext = isAr ? ArrowLeft : ArrowRight;
  const ArrowPrev = isAr ? ArrowRight : ArrowLeft;

  const mistakeSummary = useMemo(() => summarizeMistakes(diagnosedMistakes), [diagnosedMistakes]);
  const unresolvedCodes = useMemo(
    () => (mistakeSummary.activeItems || []).map((m) => m.code),
    [mistakeSummary.activeItems]
  );

  // Setup state
  const [mode, setMode] = useState(initialConfig?.mode === 'exam' ? 'exam' : 'guided');
  const [topic, setTopic] = useState(initialConfig?.topic || 'all');
  const [difficulty, setDifficulty] = useState(initialConfig?.diff || 'exam');
  const [count, setCount] = useState(
    [5, 10, 15].includes(Number(initialConfig?.count)) ? Number(initialConfig.count) : 5
  );
  const [mistakeCode, setMistakeCode] = useState(initialConfig?.mistake || null);
  const [seedInput, setSeedInput] = useState(() => initialConfig?.seed || generateRandomSeed());

  // Session runtime state
  const [phase, setPhase] = useState(() =>
    initialConfig?.mistake ? 'active' : 'setup'
  ); // 'setup' | 'active' | 'summary'
  const [session, setSession] = useState(() =>
    initialConfig?.mistake
      ? generatePracticeSession({
          difficulty: initialConfig?.diff || 'exam',
          count: [5, 10, 15].includes(Number(initialConfig?.count))
            ? Number(initialConfig.count)
            : 5,
          seed: seedInput,
          mode: initialConfig?.mode === 'exam' ? 'exam' : 'guided',
          mistakeCode: initialConfig.mistake,
        })
      : null
  );
  const [qIndex, setQIndex] = useState(0);
  const [selectedByQ, setSelectedByQ] = useState({});
  const [checkedByQ, setCheckedByQ] = useState({});
  const [hintsShownByQ, setHintsShownByQ] = useState({});
  const [proofOpenByQ, setProofOpenByQ] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(() =>
    initialConfig?.mistake && initialConfig?.mode === 'exam'
      ? ([5, 10, 15].includes(Number(initialConfig?.count)) ? Number(initialConfig.count) : 5) * 60
      : 0
  );
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [lastGrade, setLastGrade] = useState(null);
  const startedAtRef = useRef(0);
  const savedSessionIdRef = useRef(null);
  const autoLaunchedMistakeRef = useRef(initialConfig?.mistake || null);

  // Sync when caller explicitly changes target mistake from ProgressView
  useEffect(() => {
    const incomingMistake = initialConfig?.mistake || null;
    if (!incomingMistake || incomingMistake === autoLaunchedMistakeRef.current) return;
    autoLaunchedMistakeRef.current = incomingMistake;
    const nextSeed = initialConfig?.seed || generateRandomSeed();
    const nextDiff = initialConfig?.diff || 'exam';
    const nextCount = [5, 10, 15].includes(Number(initialConfig?.count))
      ? Number(initialConfig.count)
      : 5;
    const nextMode = initialConfig?.mode === 'exam' ? 'exam' : 'guided';
    setMistakeCode(incomingMistake);
    setSeedInput(nextSeed);
    setDifficulty(nextDiff);
    setCount(nextCount);
    setMode(nextMode);
    const built = generatePracticeSession({
      difficulty: nextDiff,
      count: nextCount,
      seed: nextSeed,
      mode: nextMode,
      mistakeCode: incomingMistake,
    });
    setSession(built);
    setQIndex(0);
    setSelectedByQ({});
    setCheckedByQ({});
    setHintsShownByQ({});
    setProofOpenByQ({});
    setSecondsLeft(nextMode === 'exam' ? nextCount * 60 : 0);
    setElapsedSec(0);
    setTimedOut(false);
    setLastGrade(null);
    startedAtRef.current = Date.now();
    savedSessionIdRef.current = null;
    setPhase('active');
  }, [initialConfig]);

  useEffect(() => {
    if (phase === 'active' && startedAtRef.current === 0) {
      startedAtRef.current = Date.now();
    }
  }, [phase]);

  const startSession = useCallback(
    (overrides = {}) => {
      const nextMode = overrides.mode ?? mode;
      const nextTopic = overrides.topic ?? topic;
      const nextDiff = overrides.difficulty ?? difficulty;
      const nextCount = overrides.count ?? count;
      const nextMistake = overrides.mistakeCode !== undefined ? overrides.mistakeCode : mistakeCode;
      const nextSeed = (overrides.seed ?? seedInput).trim() || generateRandomSeed();

      const useWeak = !nextMistake && nextTopic === 'weak';
      const built = generatePracticeSession({
        topics: !nextMistake && !useWeak && nextTopic !== 'all' ? [nextTopic] : null,
        focusCodes: useWeak ? unresolvedCodes : [],
        difficulty: nextDiff,
        count: nextCount,
        seed: nextSeed,
        mode: nextMode,
        mistakeCode: nextMistake || null,
      });

      setSeedInput(nextSeed);
      setSession(built);
      setQIndex(0);
      setSelectedByQ({});
      setCheckedByQ({});
      setHintsShownByQ({});
      setProofOpenByQ({});
      setSecondsLeft(nextMode === 'exam' ? built.count * 60 : 0);
      setElapsedSec(0);
      setTimedOut(false);
      setLastGrade(null);
      startedAtRef.current = Date.now();
      savedSessionIdRef.current = null;
      setPhase('active');

      onRouteConfigChange?.({
        topic: nextTopic,
        mode: nextMode,
        diff: nextDiff,
        count: nextCount,
        mistake: nextMistake || null,
        seed: nextSeed,
      });
    },
    [mode, topic, difficulty, count, mistakeCode, seedInput, unresolvedCodes, onRouteConfigChange]
  );

  const finishSession = useCallback(
    ({ forceAnswers = null, isTimeout = false } = {}) => {
      if (!session || savedSessionIdRef.current === session.sessionId) return;
      savedSessionIdRef.current = session.sessionId;

      const answersMap = forceAnswers || selectedByQ;
      const nowElapsed =
        startedAtRef.current > 0
          ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
          : elapsedSec;
      setElapsedSec(nowElapsed);
      setTimedOut(Boolean(isTimeout));

      const graded = gradePracticeSession(session, answersMap, {
        elapsedSec: nowElapsed,
        timedOut: Boolean(isTimeout),
      });
      setLastGrade(graded);

      if (session.mode === 'exam') {
        session.questions.forEach((q, idx) => {
          const outcome = graded.questionOutcomes[idx];
          if (!checkedByQ[q.id] && outcome?.answered) {
            const meta = resolveMisconception(q.mistakeCode);
            onAnswerRecorded?.({
              question: q,
              chosenOptionId: outcome.chosenOptionId,
              isCorrect: outcome.isCorrect,
              targetMistakeCode: session.mistakeCode || null,
              eventKey: `prac-${session.sessionId}-${q.id}`,
              evidenceKey: q.id,
              seed: q.seed,
              mistakeTitle: isAr ? meta.titleAr : meta.titleEn,
              mistakeDetail: isAr ? meta.detailAr : meta.detailEn,
              hintsUsed: hintsShownByQ[q.id] || 0,
              mode: session.mode,
            });
          }
        });
      }

      const allChecked = { ...checkedByQ };
      session.questions.forEach((q) => {
        allChecked[q.id] = true;
      });
      setCheckedByQ(allChecked);
      setPhase('summary');

      onSessionComplete?.(graded);
    },
    [session, selectedByQ, checkedByQ, elapsedSec, hintsShownByQ, isAr, onAnswerRecorded, onSessionComplete]
  );

  // Timed Exam countdown
  useEffect(() => {
    if (phase !== 'active' || session?.mode !== 'exam') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        const tick = tickCountdown(prev);
        if (tick.expired) {
          clearInterval(timer);
        }
        return tick.nextSeconds;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, session?.mode]);

  useEffect(() => {
    if (phase === 'active' && session?.mode === 'exam' && secondsLeft === 0 && startedAtRef.current > 0) {
      finishSession({ isTimeout: true });
    }
  }, [phase, session?.mode, secondsLeft, finishSession]);

  const currentQuestion = session?.questions?.[qIndex] || null;
  const currentSelected = currentQuestion ? selectedByQ[currentQuestion.id] || null : null;
  const currentChecked = currentQuestion ? Boolean(checkedByQ[currentQuestion.id]) : false;
  const currentHintsShown = currentQuestion ? hintsShownByQ[currentQuestion.id] || 0 : 0;
  const currentProofOpen = currentQuestion ? Boolean(proofOpenByQ[currentQuestion.id]) : false;
  const currentIsCorrect =
    currentQuestion && currentChecked
      ? currentSelected === currentQuestion.correctOptionId
      : false;
  const currentMistakeMeta = currentQuestion
    ? resolveMisconception(currentQuestion.mistakeCode)
    : null;

  // Keep Simo aware of the active Practice question (no-spoiler before check, verified explanation after!)
  useEffect(() => {
    if (!onUpdateSimoContext) return;
    if (phase !== 'active' || !currentQuestion) {
      onUpdateSimoContext({
        activeView: 'practice',
        pageTitle: isAr ? 'التدريب والاختبار' : 'Practice & Exam',
        lessonId: 'stack',
        lessonResources: {
          practiceContext: null,
        },
      });
      return;
    }

    const chosenOpt = currentQuestion.options.find((o) => o.id === currentSelected);
    const correctOpt = currentQuestion.options.find((o) => o.id === currentQuestion.correctOptionId);

    onUpdateSimoContext({
      activeView: 'practice',
      pageTitle: isAr ? 'التدريب والاختبار' : 'Practice & Exam',
      lessonId: currentQuestion.topicId || 'stack',
      subLessonTitle: isAr ? currentQuestion.promptAr : currentQuestion.promptEn,
      lessonResources: {
        practiceContext: {
          answered: currentChecked,
          isCorrect: currentIsCorrect,
          prompt: isAr ? currentQuestion.promptAr : currentQuestion.promptEn,
          correctAnswer: isAr
            ? correctOpt?.labelAr || currentQuestion.correctAnswerDisplay
            : correctOpt?.labelEn || currentQuestion.correctAnswerDisplay,
          chosenAnswer: chosenOpt ? (isAr ? chosenOpt.labelAr : chosenOpt.labelEn) : null,
          explanation: isAr ? currentQuestion.explanationAr : currentQuestion.explanationEn,
        },
      },
    });
  }, [
    onUpdateSimoContext,
    phase,
    currentQuestion,
    currentSelected,
    currentChecked,
    currentIsCorrect,
    isAr,
  ]);

  const handleSelectOption = (optionId) => {
    if (!currentQuestion) return;
    if (session?.mode === 'guided' && currentChecked) return;
    setSelectedByQ((prev) => ({ ...prev, [currentQuestion.id]: optionId }));
  };

  const handleCheckGuided = () => {
    if (!currentQuestion || !currentSelected || currentChecked) return;
    const isCorrect = currentSelected === currentQuestion.correctOptionId;
    const meta = resolveMisconception(currentQuestion.mistakeCode);
    setCheckedByQ((prev) => ({ ...prev, [currentQuestion.id]: true }));
    setProofOpenByQ((prev) => ({ ...prev, [currentQuestion.id]: !isCorrect }));
    onAnswerRecorded?.({
      question: currentQuestion,
      chosenOptionId: currentSelected,
      isCorrect,
      targetMistakeCode: session.mistakeCode || null,
      eventKey: `prac-${session.sessionId}-${currentQuestion.id}`,
      evidenceKey: currentQuestion.id,
      seed: currentQuestion.seed,
      mistakeTitle: isAr ? meta.titleAr : meta.titleEn,
      mistakeDetail: isAr ? meta.detailAr : meta.detailEn,
      hintsUsed: currentHintsShown,
      mode: 'guided',
    });
  };

  const handleRevealHint = () => {
    if (!currentQuestion) return;
    const maxHints = (isAr ? currentQuestion.hintsAr : currentQuestion.hintsEn)?.length || 0;
    if (currentHintsShown >= maxHints) return;
    setHintsShownByQ((prev) => ({ ...prev, [currentQuestion.id]: currentHintsShown + 1 }));
    onHintUsed?.();
  };

  const activeMistakeBanner = mistakeCode ? resolveMisconception(mistakeCode) : null;

  /* ----------------------------------------------------------------------
     VIEW 1: Setup Panel
     ---------------------------------------------------------------------- */
  if (phase === 'setup') {
    const activeCount = mistakeSummary.unresolvedCount;
    const masteredCount = practiceSummary?.masteredConceptsCount || 0;
    const totalConcepts = practiceSummary?.totalConceptsCount || 6;
    const masteredPct = totalConcepts > 0 ? Math.min(100, Math.round((masteredCount / totalConcepts) * 100)) : 0;
    const accVal = practiceSummary?.totalAnswered > 0 ? practiceSummary.accuracyPct : 0;

    return (
      <div className="ref-two-col">
        {/* Main Column */}
        <div className="ref-main">
          <div>
            <span className="section-kicker">
              <span className="diamond-bullet" />
              <span>{isAr ? 'التدريب والاختبارات' : 'Practice & Assessment'}</span>
            </span>
            <h1 style={{ margin: '4px 0 0', fontSize: '1.48rem' }}>
              {isAr ? 'تدرّب واختبر نفسك' : 'Practice & Exam Mode'}
            </h1>
          </div>

          {/* Featured Adaptive Practice Hero Banner (Ref 04 Pattern) */}
          <section className="ref-hero-banner">
            <div className="ref-hero-banner-body">
              <div className="ref-hero-badge-row">
                <span className="ref-hero-pill">
                  {activeCount > 0
                    ? isAr
                      ? `${activeCount} نقاط ضعف نشطة`
                      : `${activeCount} active weak spots`
                    : isAr
                    ? 'تدريب موجّه'
                    : 'Guided Practice'}
                </span>
              </div>
              <h2 className="ref-hero-title">
                {activeCount > 0
                  ? isAr
                    ? 'تمرين مخصّص لنقاط ضعفك'
                    : 'Targeted Weak-Spot Practice'
                  : isAr
                  ? 'تمرين تفاعلي موجّه'
                  : 'Custom Guided Practice'}
              </h2>
              <p className="ref-hero-desc">
                {isAr
                  ? 'أسئلة تفاعلية مولّدة من محاكيات سيميولار الفعلية مع تلميحات متدرجة وإثبات بصري لكل خطوة.'
                  : 'Interactive questions powered by SIMULAR’s simulation engines with step-by-step hints and visual proof.'}
              </p>
              <div className="ref-hero-actions">
                <button
                  type="button"
                  className="ref-hero-cta"
                  onClick={() =>
                    startSession({
                      mode: 'guided',
                      topic: activeCount > 0 ? 'weak' : 'all',
                    })
                  }
                >
                  <Play size={16} />
                  <span>{isAr ? 'ابدأ التمرين' : 'Start Practice'}</span>
                </button>
              </div>
            </div>
            <div className="ref-hero-mascot" aria-hidden="true">
              <SimoOwl mood="thinking" size={62} />
            </div>
          </section>

          {/* Stacked Mode Shortcut Cards (Ref 04 Pattern) */}
          <div className="ref-mode-stack">
            <section className="panel ref-mode-card">
              <div className="ref-mode-card-copy">
                <h2>{isAr ? 'اختبار مؤقّت' : 'Timed Exam'}</h2>
                <p>
                  {isAr
                    ? 'مؤقّت حقيقي مع تصحيح مؤجّل وتقرير أداء شامل في نهاية الجلسة.'
                    : 'Real countdown timer with deferred scorecard at submission.'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--primary"
                style={{ minHeight: 42 }}
                onClick={() => startSession({ mode: 'exam' })}
              >
                <Clock size={15} />
                <span>{isAr ? `ابدأ الاختبار (${count}د)` : `Start Exam (${count}m)`}</span>
              </button>
            </section>

            {onNavigate && (
              <section className="panel ref-mode-card">
                <div className="ref-mode-card-copy">
                  <h2>{isAr ? 'تحديات البرمجة (Arena)' : 'Coding Challenges (Arena)'}</h2>
                  <p>
                    {isAr
                      ? 'طبّق المكدس والطابور والبحث في تحديات برمجية باختبارات خادمية.'
                      : 'Solve Stack, Queue, and Search coding challenges with server-side tests.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn--subtle"
                  style={{ minHeight: 42 }}
                  onClick={() => onNavigate('arena')}
                >
                  <Trophy size={15} />
                  <span>{isAr ? 'تصفّح الكل' : 'Browse Arena'}</span>
                </button>
              </section>
            )}
          </div>

          {/* Full Custom Session Builder Panel */}
          <div className="card card--padded practice-setup-card">
            <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
              {isAr ? 'خصّص جلستك' : 'Customize Session'}
            </h2>

            {/* Mode Toggle */}
            <div className="practice-setup-group">
              <label className="practice-setup-label">
                {isAr ? 'وضع الجلسة' : 'Session Mode'}
              </label>
              <div className="practice-mode-grid">
                <button
                  type="button"
                  className={`practice-mode-tile ${mode === 'guided' ? 'is-active' : ''}`}
                  onClick={() => setMode('guided')}
                >
                  <Lightbulb size={18} />
                  <div>
                    <strong>{isAr ? 'تدريب موجّه' : 'Guided Practice'}</strong>
                    <span>
                      {isAr
                        ? 'تلميحات متدرجة، تصحيح فوري، وإثبات بصري'
                        : 'Hints, instant feedback & visual proof'}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  className={`practice-mode-tile ${mode === 'exam' ? 'is-active' : ''}`}
                  onClick={() => setMode('exam')}
                >
                  <Clock size={18} />
                  <div>
                    <strong>{isAr ? 'اختبار مؤقّت' : 'Timed Exam'}</strong>
                    <span>
                      {isAr
                        ? 'مؤقّت حقيقي وتصحيح مؤجّل في النهاية'
                        : 'Countdown timer & deferred scorecard'}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {/* Topic Selection */}
            <div className="practice-setup-group">
              <label className="practice-setup-label">
                {isAr ? 'الموضوع المستهدف' : 'Topic Scope'}
              </label>
              <div className="practice-chip-row">
                <button
                  type="button"
                  className={`chip ${topic === 'all' && !mistakeCode ? 'is-active' : ''}`}
                  onClick={() => {
                    setTopic('all');
                    setMistakeCode(null);
                  }}
                >
                  {isAr ? 'جميع المواضيع' : 'All Topics'}
                </button>
                {activeCount > 0 && (
                  <button
                    type="button"
                    className={`chip ${topic === 'weak' && !mistakeCode ? 'is-active' : ''}`}
                    onClick={() => {
                      setTopic('weak');
                      setMistakeCode(null);
                    }}
                  >
                    <AlertTriangle size={13} />
                    <span>
                      {isAr ? `نقاط الضعف (${activeCount})` : `Weak Spots (${activeCount})`}
                    </span>
                  </button>
                )}
                {PRACTICE_FAMILIES.map((fam) => (
                  <button
                    key={fam.id}
                    type="button"
                    className={`chip ${topic === fam.id && !mistakeCode ? 'is-active' : ''}`}
                    onClick={() => {
                      setTopic(fam.id);
                      setMistakeCode(null);
                    }}
                  >
                    {isAr ? fam.labelAr : fam.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty + Count + Seed */}
            <div className="practice-setup-row">
              <div className="practice-setup-group">
                <label className="practice-setup-label">
                  {isAr ? 'مستوى الصعوبة' : 'Difficulty'}
                </label>
                <div className="practice-chip-row">
                  {DIFFICULTY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`chip ${difficulty === opt.id ? 'is-active' : ''}`}
                      onClick={() => setDifficulty(opt.id)}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="practice-setup-group">
                <label className="practice-setup-label">
                  {isAr ? 'عدد الأسئلة' : 'Question Count'}
                </label>
                <div className="practice-chip-row">
                  {COUNT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`chip font-mono ${count === n ? 'is-active' : ''}`}
                      onClick={() => setCount(n)}
                    >
                      <bdi dir="ltr">{n}</bdi>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="practice-setup-foot">
              <div className="practice-seed-group">
                <label htmlFor="practice-seed-input" className="practice-setup-label">
                  {isAr ? 'رمز الجلسة (Seed)' : 'Session Seed'}
                </label>
                <div className="practice-seed-row">
                  <input
                    id="practice-seed-input"
                    type="text"
                    className="input font-mono"
                    dir="ltr"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value.slice(0, 32))}
                    placeholder="SIM-1234"
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    style={{ minHeight: 40 }}
                    onClick={() => setSeedInput(generateRandomSeed())}
                    title={isAr ? 'بذرة جديدة' : 'New Seed'}
                  >
                    <RefreshCw size={14} />
                    <span>{isAr ? 'بذرة جديدة' : 'New'}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="btn btn--primary btn--lg"
                style={{ minHeight: 44 }}
                onClick={() => startSession()}
              >
                <Play size={16} />
                <span>
                  {mode === 'exam'
                    ? isAr
                      ? `ابدأ الاختبار (${count}د)`
                      : `Start Exam (${count}m)`
                    : isAr
                    ? 'ابدأ التدريب'
                    : 'Start Practice'}
                </span>
              </button>
            </div>
          </div>

          {/* Recent Practice History Strip */}
          {practiceSummary?.recentSessions?.length > 0 && (
            <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.02rem' }}>
                  {isAr ? 'آخر الجلسات المسجّلة' : 'Recent Sessions'}
                </h2>
                <span className="badge badge--mono">
                  <bdi dir="ltr">
                    {practiceSummary.totalCorrect} / {practiceSummary.totalAnswered}
                  </bdi>
                </span>
              </div>
              <div className="practice-history-list">
                {practiceSummary.recentSessions.slice(0, 4).map((s) => (
                  <div key={s.sessionId} className="practice-history-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={`badge ${s.mode === 'exam' ? 'badge--predict' : 'badge--brand'}`}>
                        {s.mode === 'exam' ? (isAr ? 'اختبار' : 'Exam') : isAr ? 'تدريب' : 'Guided'}
                      </span>
                      <span className="badge badge--mono" dir="ltr">{s.seed}</span>
                      {s.mistakeCode && (
                        <span className="badge badge--mono badge--pop">{s.mistakeCode}</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong className="font-mono" dir="ltr">
                        {s.correct}/{s.total} ({s.accuracyPct}%)
                      </strong>
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        style={{ minHeight: 40 }}
                        onClick={() =>
                          startSession({
                            mode: s.mode,
                            difficulty: s.difficulty,
                            count: [5, 10, 15].includes(s.total) ? s.total : 5,
                            seed: s.seed,
                            mistakeCode: s.mistakeCode || null,
                          })
                        }
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? 'إعادة' : 'Replay'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Side Rail */}
        <aside className="ref-rail" aria-label={isAr ? 'ملخص التدريب' : 'Practice snapshot'}>
          <div className="panel ref-rail-card">
            <h3 className="ref-rail-card-title">
              <Target size={15} style={{ color: 'var(--brand-primary)' }} />
              <span>{isAr ? 'إحصاءات التدريب' : 'Practice Stats'}</span>
            </h3>
            <div className="ref-donut-layout">
              <ProgressRing
                value={accVal}
                max={100}
                size={104}
                strokeWidth={9}
                centerValue={practiceSummary?.totalAnswered > 0 ? `${accVal}%` : '—'}
                centerLabel={isAr ? 'الدقّة' : 'Accuracy'}
                tone="push"
              />
              <div className="ref-donut-breakdown">
                <div className="ref-donut-row">
                  <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'الجلسات' : 'Sessions'}</span>
                  <span className="ref-donut-count">{practiceSummary?.sessionsCount || 0}</span>
                </div>
                <div className="ref-donut-row">
                  <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'الأسئلة' : 'Answered'}</span>
                  <span className="ref-donut-count">{practiceSummary?.totalAnswered || 0}</span>
                </div>
                <div className="ref-donut-row">
                  <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'الصحيحة' : 'Correct'}</span>
                  <span className="ref-donut-count">{practiceSummary?.totalCorrect || 0}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="panel ref-rail-card">
            <div className="ref-rail-card-head">
              <h3 className="ref-rail-card-title">
                <Dumbbell size={15} style={{ color: 'var(--accent-signal)' }} />
                <span>{isAr ? 'الإتقان ونقاط الضعف' : 'Mastery & Weak Spots'}</span>
              </h3>
              {onNavigate && (
                <button
                  type="button"
                  className="ref-rail-link"
                  onClick={() => onNavigate('progress')}
                >
                  {isAr ? 'عرض' : 'View'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'المفاهيم المتقنة' : 'Concepts Mastered'}</span>
                  <span className="ref-ratio">{masteredCount}/{totalConcepts}</span>
                </div>
                <div className="ref-slim-bar">
                  <div className="ref-slim-bar-fill is-done" style={{ width: `${masteredPct}%` }} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', padding: '8px 10px', borderRadius: 'var(--radius-sm)', background: activeCount > 0 ? 'var(--state-pop-soft)' : 'var(--bg-subtle)' }}>
                <span style={{ color: 'var(--ink-primary)' }}>
                  {isAr ? 'نقاط الضعف النشطة' : 'Active Weak Spots'}
                </span>
                <span className={`badge ${activeCount > 0 ? 'badge--pop' : 'badge--push'}`}>
                  <bdi dir="ltr">{activeCount}</bdi>
                </span>
              </div>
            </div>
          </div>

          {onNavigate && (
            <div className="panel ref-rail-card">
              <div className="ref-rail-card-head">
                <h3 className="ref-rail-card-title">
                  <Trophy size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>{isAr ? 'ساحة التحديات' : 'SIMULAR Arena'}</span>
                </h3>
                <button
                  type="button"
                  className="ref-rail-link"
                  onClick={() => onNavigate('arena')}
                >
                  {isAr ? 'عرض' : 'View'}
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {isAr
                  ? 'انتقل من أسئلة الفهم إلى تحديات بايثون حقيقية باختبارات خادمية.'
                  : 'Move from trace drills into real Python coding challenges.'}
              </p>
            </div>
          )}
        </aside>
      </div>
    );
  }

  /* ----------------------------------------------------------------------
     VIEW 2: Summary / Scorecard
     ---------------------------------------------------------------------- */
  if (phase === 'summary' && session) {
    const computed =
      lastGrade ||
      gradePracticeSession(session, selectedByQ, { elapsedSec, timedOut });
    const total = computed.total;
    const correctCount = computed.correct;
    const unansweredCount = computed.unansweredCount;
    const pct = computed.accuracyPct;
    const breakdownMap = computed.familyBreakdown;

    return (
      <div className="practice-page">
        {timedOut && (
          <div className="alert-box alert-box--warning">
            <Clock size={16} />
            <span style={{ fontSize: '0.86rem' }}>
              {isAr
                ? 'انتهى وقت الاختبار وتم التسليم تلقائياً بالإجابات المُختارة.'
                : 'Time expired — the exam was automatically submitted with your selected answers.'}
            </span>
          </div>
        )}
        <div className="card card--padded practice-summary-hero">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <SimoOwl mood={pct >= 75 ? 'verified' : 'thinking'} size={58} />
            <div style={{ flex: 1, minWidth: 200 }}>
              <span className="badge badge--brand">
                {session.mode === 'exam'
                  ? isAr
                    ? 'نتيجة الاختبار المؤقّت'
                    : 'Timed Exam Scorecard'
                  : isAr
                  ? 'ملخص جلسة التدريب'
                  : 'Practice Session Summary'}
              </span>
              <h1 style={{ margin: '6px 0 4px', fontSize: '1.5rem' }}>
                <bdi dir="ltr">{correctCount} / {total} ({pct}%)</bdi>
              </h1>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                <span className="badge badge--mono" dir="ltr">seed: {session.seed}</span>
                <span className="badge badge--mono" dir="ltr">
                  <Clock size={12} /> {formatCountdown(elapsedSec)}
                </span>
                {unansweredCount > 0 && (
                  <span className="badge badge--pop">
                    {isAr
                      ? `${unansweredCount} بدون إجابة`
                      : `${unansweredCount} skipped`}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                {isAr
                  ? 'ملاحظة: تجاوز خطأ معيّن يتطلب إجابتَين مختلفتَين صحيحتَين؛ إتقان المفهوم يتطلب 4 أسئلة مختلفة عبر مستويَي صعوبة (80%+).'
                  : 'Note: Resolving a mistake takes 2 distinct correct answers; full Concept Mastery requires ≥ 4 distinct questions across ≥ 2 difficulty levels (≥ 80%).'}
              </div>
            </div>
            <Trophy
              size={34}
              style={{
                color: pct >= 80 ? 'var(--state-push)' : pct >= 50 ? 'var(--accent-signal)' : 'var(--ink-muted)',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => startSession({ seed: generateRandomSeed() })}
            >
              <RefreshCw size={15} />
              <span>{isAr ? 'جلسة جديدة' : 'New Session'}</span>
            </button>
            <button
              type="button"
              className="btn btn--subtle"
              onClick={() => setPhase('setup')}
            >
              <span>{isAr ? 'إعدادات التدريب' : 'Back to Setup'}</span>
            </button>
          </div>
        </div>

        {/* Topic Breakdown */}
        <section className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
            {isAr ? 'تحليل الأداء حسب الموضوع' : 'Topic Breakdown'}
          </h2>
          <div className="practice-breakdown-grid">
            {Object.entries(breakdownMap).map(([famId, stats]) => {
              const meta = getFamilyMeta(famId);
              const fpct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
              return (
                <div key={famId} className="practice-breakdown-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{meta ? (isAr ? meta.labelAr : meta.labelEn) : famId}</strong>
                    <span className={`badge badge--mono ${fpct >= 75 ? 'badge--push' : fpct >= 40 ? 'badge--brand' : 'badge--pop'}`}>
                      <bdi dir="ltr">{stats.correct}/{stats.total}</bdi>
                    </span>
                  </div>
                  <div className="track-progress-bar">
                    <div
                      className={`track-progress-fill ${fpct >= 75 ? 'is-done' : ''}`}
                      style={{ width: `${fpct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Full Answer Review */}
        <section className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
            {isAr ? 'مراجعة جميع الإجابات والإثباتات' : 'Full Question Review'}
          </h2>
          {session.questions.map((q, idx) => {
            const chosenId = selectedByQ[q.id] || null;
            const ok = chosenId === q.correctOptionId;
            const chosenOpt = q.options.find((o) => o.id === chosenId);
            const rightOpt = q.options.find((o) => o.id === q.correctOptionId);
            const meta = resolveMisconception(q.mistakeCode);
            const canReview =
              (meta.mappingScope === 'exact' && meta.trackId && meta.subLessonId) ||
              (meta.mappingScope === 'track' && meta.trackId);
            return (
              <div
                key={q.id}
                className={`alert-box ${ok ? 'alert-box--success' : 'alert-box--warning'}`}
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%' }}>
                  {ok ? (
                    <CheckCircle2 size={16} style={{ color: 'var(--state-push)' }} />
                  ) : (
                    <XCircle size={16} style={{ color: 'var(--state-pop)' }} />
                  )}
                  <span className="badge badge--mono">#{idx + 1}</span>
                  <strong style={{ fontSize: '0.88rem' }}>
                    {renderBidiText(isAr ? q.promptAr : q.promptEn)}
                  </strong>
                </div>
                <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span>
                    <strong>{isAr ? 'إجابتك:' : 'Your answer:'}</strong>{' '}
                    {chosenOpt
                      ? renderBidiText(isAr ? chosenOpt.labelAr : chosenOpt.labelEn)
                      : isAr
                      ? 'لم تُجب'
                      : 'Skipped'}
                  </span>
                  {!ok && (
                    <span>
                      <strong>{isAr ? 'الإجابة الصحيحة:' : 'Correct answer:'}</strong>{' '}
                      {renderBidiText(isAr ? rightOpt?.labelAr : rightOpt?.labelEn)}
                    </span>
                  )}
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    {renderBidiText(isAr ? q.explanationAr : q.explanationEn)}
                  </span>
                </div>
                {!ok && canReview && onOpenLesson && (
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    onClick={() => onOpenLesson(meta.trackId, meta.subLessonId || null)}
                  >
                    <BookOpen size={13} />
                    <span>{isAr ? 'راجع الدرس' : 'Review Lesson'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  /* ----------------------------------------------------------------------
     VIEW 3: Active Guided Practice / Timed Exam
     ---------------------------------------------------------------------- */
  if (!session || !currentQuestion) return null;

  const hintsList = isAr ? currentQuestion.hintsAr : currentQuestion.hintsEn;
  const maxHints = Array.isArray(hintsList) ? hintsList.length : 0;
  const isExam = session.mode === 'exam';
  const answeredCount = session.questions.filter((q) => Boolean(selectedByQ[q.id])).length;
  const famMeta = getFamilyMeta(currentQuestion.family);
  const canReviewLesson =
    currentMistakeMeta &&
    ((currentMistakeMeta.mappingScope === 'exact' &&
      currentMistakeMeta.trackId &&
      currentMistakeMeta.subLessonId) ||
      (currentMistakeMeta.mappingScope === 'track' && currentMistakeMeta.trackId));

  return (
    <div className="practice-page">
      {/* Compact Session Strip */}
      <div className="lab-header-strip">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            onClick={() => setPhase('setup')}
          >
            <ArrowPrev size={14} />
            <span>{isAr ? 'إنهاء والعودة' : 'Exit'}</span>
          </button>
          <span className={`badge ${isExam ? 'badge--predict' : 'badge--brand'}`}>
            {isExam ? (isAr ? 'اختبار مؤقّت' : 'Timed Exam') : isAr ? 'تدريب موجّه' : 'Guided'}
          </span>
          <span className="badge badge--mono" dir="ltr">
            {qIndex + 1} / {session.questions.length}
          </span>
          <span className="badge badge--mono" dir="ltr">
            {session.seed}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {isExam && (
            <span
              className={`badge badge--mono ${secondsLeft <= 60 ? 'badge--pop' : 'badge--brand'}`}
              dir="ltr"
              role="timer"
              aria-live="off"
            >
              <Clock size={13} />
              <span>{formatCountdown(secondsLeft)}</span>
            </span>
          )}
          {isExam && (
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={() => finishSession()}
            >
              <span>
                {isAr
                  ? `تسليم (${answeredCount}/${session.questions.length})`
                  : `Submit (${answeredCount}/${session.questions.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Targeted Mistake Banner */}
      {activeMistakeBanner && (
        <div className="alert-box alert-box--info">
          <Target size={16} />
          <span style={{ fontSize: '0.84rem' }}>
            <strong>{isAr ? 'تدريب علاجي لتجاوز خطأ:' : 'Targeted Mistake Drill:'}</strong>{' '}
            {renderBidiText(isAr ? activeMistakeBanner.titleAr : activeMistakeBanner.titleEn)}
            <span style={{ color: 'var(--ink-secondary)' }}>
              {isAr
                ? ' — يتطلب سؤالَين مختلفَين لتجاوز الخطأ، بينما يتطلب إتقان المفهوم 4 أسئلة عبر مستويَين.'
                : ' — 2 distinct questions resolve this mistake; full Concept Mastery requires 4 across 2 difficulties.'}
            </span>
          </span>
        </div>
      )}

      {/* Question Navigator Pills */}
      <div className="practice-q-nav" role="navigation" aria-label={isAr ? 'التنقل بين الأسئلة' : 'Question navigation'}>
        {session.questions.map((q, idx) => {
          const isCurrent = idx === qIndex;
          const isAnswered = Boolean(selectedByQ[q.id]);
          const isChecked = Boolean(checkedByQ[q.id]);
          const isOk = isChecked && selectedByQ[q.id] === q.correctOptionId;
          let cls = 'practice-q-pill';
          if (isCurrent) cls += ' is-current';
          if (!isExam && isChecked) cls += isOk ? ' is-correct' : ' is-wrong';
          else if (isAnswered) cls += ' is-answered';
          return (
            <button
              key={q.id}
              type="button"
              className={cls}
              onClick={() => setQIndex(clampQuestionIndex(idx, session.questions.length))}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <bdi dir="ltr">{idx + 1}</bdi>
            </button>
          );
        })}
      </div>

      {/* Question Card */}
      <article className="card card--padded practice-question-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span className="badge badge--brand">
            {famMeta ? (isAr ? famMeta.labelAr : famMeta.labelEn) : currentQuestion.family}
          </span>
          <span className="badge badge--mono">
            {DIFFICULTY_OPTIONS.find((d) => d.id === currentQuestion.difficulty)?.[isAr ? 'ar' : 'en'] ||
              currentQuestion.difficulty}
          </span>
        </div>

        <h2 className="practice-question-prompt">
          {renderBidiText(isAr ? currentQuestion.promptAr : currentQuestion.promptEn)}
        </h2>

        {renderDataPreview(currentQuestion.dataPreview, isAr)}

        <div className="practice-options-grid" role="radiogroup" aria-label={isAr ? 'خيارات الإجابة' : 'Answer options'}>
          {currentQuestion.options.map((opt, optIdx) => {
            const isSelected = currentSelected === opt.id;
            const isCorrectOpt = opt.id === currentQuestion.correctOptionId;
            let optClass = 'practice-option-btn';
            if (isSelected) optClass += ' is-selected';
            if (!isExam && currentChecked) {
              if (isCorrectOpt) optClass += ' is-correct';
              else if (isSelected && !isCorrectOpt) optClass += ' is-wrong';
            }
            const letters = ['A', 'B', 'C', 'D'];
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={!isExam && currentChecked}
                className={optClass}
                onClick={() => handleSelectOption(opt.id)}
              >
                <span className="practice-option-letter" dir="ltr">
                  {letters[optIdx] || opt.id.toUpperCase()}
                </span>
                <span className="practice-option-text">
                  {renderBidiText(isAr ? opt.labelAr : opt.labelEn)}
                </span>
                {!isExam && currentChecked && isCorrectOpt && (
                  <CheckCircle2 size={17} style={{ color: 'var(--state-push)', flexShrink: 0 }} />
                )}
                {!isExam && currentChecked && isSelected && !isCorrectOpt && (
                  <XCircle size={17} style={{ color: 'var(--state-pop)', flexShrink: 0 }} />
                )}
              </button>
            );
          })}
        </div>

        {/* Hints (Guided mode only) */}
        {!isExam && currentHintsShown > 0 && (
          <div className="practice-hints-stack">
            {hintsList.slice(0, currentHintsShown).map((h, i) => (
              <div key={i} className="alert-box alert-box--info">
                <Lightbulb size={15} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '0.84rem' }}>{renderBidiText(h)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="practice-actions-row">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!isExam && !currentChecked && (
              <button
                type="button"
                className="btn btn--primary"
                disabled={!currentSelected}
                onClick={handleCheckGuided}
              >
                <CheckCircle2 size={15} />
                <span>{isAr ? 'تحقق من الإجابة' : 'Check Answer'}</span>
              </button>
            )}

            {!isExam && !currentChecked && currentHintsShown < maxHints && (
              <button
                type="button"
                className="btn btn--subtle"
                onClick={handleRevealHint}
              >
                <Lightbulb size={15} />
                <span>
                  {isAr
                    ? `تلميح (${currentHintsShown}/${maxHints})`
                    : `Hint (${currentHintsShown}/${maxHints})`}
                </span>
              </button>
            )}

            {!isExam && currentChecked && (
              <button
                type="button"
                className="btn btn--subtle"
                onClick={() =>
                  setProofOpenByQ((prev) => ({
                    ...prev,
                    [currentQuestion.id]: !prev[currentQuestion.id],
                  }))
                }
              >
                <Eye size={15} />
                <span>
                  {currentProofOpen
                    ? isAr
                      ? 'إخفاء الإثبات البصري'
                      : 'Hide Visual Proof'
                    : isAr
                    ? 'عرض الإثبات البصري'
                    : 'Show Visual Proof'}
                </span>
                {currentProofOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}

            {!isExam && currentChecked && onOpenSimo && (
              <button
                type="button"
                className="btn btn--subtle"
                onClick={() => onOpenSimo()}
              >
                <Sparkles size={15} />
                <span>{isAr ? 'اسأل سيمو لماذا' : 'Ask Simo Why'}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--subtle"
              disabled={qIndex === 0}
              onClick={() => setQIndex((i) => stepQuestionIndex(i, -1, session.questions.length))}
            >
              <ArrowPrev size={15} />
              <span>{isAr ? 'السابق' : 'Prev'}</span>
            </button>

            {qIndex + 1 < session.questions.length ? (
              <button
                type="button"
                className={`btn ${isExam || currentChecked ? 'btn--primary' : 'btn--subtle'}`}
                onClick={() => setQIndex((i) => stepQuestionIndex(i, 1, session.questions.length))}
              >
                <span>{isAr ? 'التالي' : 'Next'}</span>
                <ArrowNext size={15} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => finishSession()}
              >
                <Trophy size={15} />
                <span>{isAr ? 'عرض النتيجة' : 'Finish & Score'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Immediate Verified Explanation (Guided Mode) */}
        {!isExam && currentChecked && (
          <div className="practice-feedback-panel">
            <div
              className={`alert-box ${currentIsCorrect ? 'alert-box--success' : 'alert-box--error'}`}
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {currentIsCorrect ? (
                  <CheckCircle2 size={17} style={{ color: 'var(--state-push)' }} />
                ) : (
                  <XCircle size={17} style={{ color: 'var(--state-pop)' }} />
                )}
                <strong>
                  {currentIsCorrect
                    ? isAr
                      ? 'إجابة صحيحة! تم توثيق تقدّمك.'
                      : 'Correct! Your progress has been updated.'
                    : isAr
                    ? 'إجابة غير دقيقة — إليك الشرح خطوة بخطوة:'
                    : 'Not quite — here is the step-by-step explanation:'}
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.7 }}>
                {renderBidiText(isAr ? currentQuestion.explanationAr : currentQuestion.explanationEn)}
              </p>
              {!currentIsCorrect && canReviewLesson && onOpenLesson && (
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={() =>
                    onOpenLesson(currentMistakeMeta.trackId, currentMistakeMeta.subLessonId || null)
                  }
                >
                  <BookOpen size={13} />
                  <span>{isAr ? 'راجع الدرس المرتبط' : 'Review Related Lesson'}</span>
                </button>
              )}
            </div>

            {currentProofOpen && (
              <PracticeVisualProof
                key={currentQuestion.id}
                visualProof={currentQuestion.visualProof}
                lang={lang}
              />
            )}
          </div>
        )}
      </article>
    </div>
  );
}
