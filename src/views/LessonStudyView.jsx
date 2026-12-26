import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileText,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
import { CodeTask } from '../components/CodeTask';
import { ConsoleOutput } from '../components/ConsoleOutput';
import { SimoTutorialGuide } from '../components/SimoTutorialGuide';
import { MicroCheckpointCard } from '../components/lesson/MicroCheckpointCard';
import { SceneRenderer } from '../components/SceneRenderer';
import { StackView } from '../components/StackView';
import { TimelineControls } from '../components/TimelineControls';
import { LessonFooterNav } from '../components/lesson/LessonFooterNav';
import { StackRoadmapView } from '../components/lesson/StackRoadmapView';
import { CodeToken } from '../components/ui/CodeToken';
import { AppErrorBoundary } from '../components/ui/AppErrorBoundary';
import { SimoLoader } from '../components/ui/SimoLoader';
import { getCachedTrackConfig, loadTrackConfig, resolveTrackId } from '../data/trackConfigLoader';
import { buildExplanation } from '../engine/stepExplanation';
import { useExecution } from '../hooks/useExecution';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useStackProgress } from '../hooks/useStackProgress';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { useTimeline } from '../hooks/useTimeline';

const CodeEditor = lazy(() =>
  import('../components/CodeEditor').then((m) => ({ default: m.CodeEditor }))
);
const CpuSchedulingStudyPanel = lazy(() =>
  import('../components/lesson/CpuSchedulingStudyPanel').then((m) => ({
    default: m.CpuSchedulingStudyPanel,
  }))
);
const StackTrackLab = lazy(() =>
  import('../components/lesson/tracks/StackTrackLab').then((m) => ({ default: m.StackTrackLab }))
);
const StackTraceLab = lazy(() =>
  import('../components/lesson/tracks/StackTrackLab').then((m) => ({ default: m.StackTraceLab }))
);
const QueueTrackLab = lazy(() =>
  import('../components/lesson/tracks/QueueTrackLab').then((m) => ({ default: m.QueueTrackLab }))
);
const QueueTraceLab = lazy(() =>
  import('../components/lesson/tracks/QueueTrackLab').then((m) => ({ default: m.QueueTraceLab }))
);
const DsIntroTrackLab = lazy(() =>
  import('../components/lesson/tracks/DsIntroTrackLab').then((m) => ({ default: m.DsIntroTrackLab }))
);
const AlgoIntroTrackLab = lazy(() =>
  import('../components/lesson/tracks/AlgoIntroTrackLab').then((m) => ({
    default: m.AlgoIntroTrackLab,
  }))
);
const LinearSearchTrackLab = lazy(() =>
  import('../components/lesson/tracks/LinearSearchTrackLab').then((m) => ({
    default: m.LinearSearchTrackLab,
  }))
);
const LinearSearchTraceLab = lazy(() =>
  import('../components/lesson/tracks/LinearSearchTrackLab').then((m) => ({
    default: m.LinearSearchTraceLab,
  }))
);
const BinarySearchTrackLab = lazy(() =>
  import('../components/lesson/tracks/BinarySearchTrackLab').then((m) => ({
    default: m.BinarySearchTrackLab,
  }))
);
const BinarySearchTraceLab = lazy(() =>
  import('../components/lesson/tracks/BinarySearchTrackLab').then((m) => ({
    default: m.BinarySearchTraceLab,
  }))
);

const EMPTY_DIAGNOSTICS = [];
const EMPTY_STACK = [];
const EMPTY_QUEUE = [];

const REFERENCE_STACK_PY = `stack = [10, 20]
stack.append(35)   # push(35) -> O(1) amortized
top = stack[-1]    # peek()   -> 35
val = stack.pop()  # pop()    -> 35
is_empty = len(stack) == 0`;

function pickBuilderStarter(exercises, key, lang) {
  const ex = exercises[key];
  if (!ex) return '';
  return lang === 'ar' ? ex.starterCodeAr || ex.starterCode : ex.starterCodeEn || ex.starterCode;
}

function StackVisualizerHost({ trackId, activeSubLesson, lang, onGoalComplete }) {
  if (!activeSubLesson) return null;
  let content = null;
  switch (trackId) {
    case 'ds-intro':
      content = <DsIntroTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
    case 'algo-intro':
      content = <AlgoIntroTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
    case 'queue':
      content = <QueueTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
    case 'linear-search':
      content = <LinearSearchTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
    case 'binary-search':
      content = <BinarySearchTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
    case 'stack':
    default:
      content = <StackTrackLab activeSubLesson={activeSubLesson} lang={lang} onGoalComplete={onGoalComplete} />;
      break;
  }
  return <Suspense fallback={<SimoLoader variant="panel" lang={lang} />}>{content}</Suspense>;
}

export function LessonStudyView(props) {
  const { lessonId = 'stack', lang = 'ar', onBackToExplore, onUpdateSimoContext = null } = props;
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const isCpu = lessonId === 'cpu-scheduling';
  const resolvedTrackId = resolveTrackId(lessonId);

  const cachedConfig = isCpu ? null : getCachedTrackConfig(resolvedTrackId);
  const [loadedConfig, setLoadedConfig] = useState(cachedConfig);
  const activeConfig =
    cachedConfig || (loadedConfig?.id === resolvedTrackId ? loadedConfig : null);

  useEffect(() => {
    if (isCpu || cachedConfig) return undefined;
    let cancelled = false;
    loadTrackConfig(resolvedTrackId).then((cfg) => {
      if (!cancelled) setLoadedConfig(cfg);
    });
    return () => {
      cancelled = true;
    };
  }, [isCpu, cachedConfig, resolvedTrackId]);

  if (isCpu) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="lab-header-strip">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              onClick={() => onBackToExplore?.()}
            >
              <BackIcon size={14} />
              <span>{isAr ? 'المسار' : 'Roadmap'}</span>
            </button>
            <strong style={{ fontSize: '0.94rem' }}>
              {isAr ? 'درس جدولة المعالج (CPU Scheduling)' : 'CPU Scheduling Lesson'}
            </strong>
          </div>
        </div>
        <Suspense fallback={<SimoLoader variant="page" lang={lang} />}>
          <CpuSchedulingStudyPanel
            lang={lang}
            completedStagesCount={0}
            onUpdateSimoContext={onUpdateSimoContext}
          />
        </Suspense>
      </div>
    );
  }

  if (!activeConfig) {
    return <SimoLoader variant="page" lang={lang} />;
  }

  return <LessonStudyViewInner key={resolvedTrackId} curriculum={activeConfig} {...props} />;
}

function LessonStudyViewInner({
  curriculum,
  lessonId = 'stack',
  initialSubLessonId = null,
  onSubLessonChange = null,
  onBackToExplore,
  onRecordPrediction,
  lang = 'ar',
  theme = 'light',
  onStepVisited,
  onRecordDiagnostics,
  simoOpen = false,
  externalGuideActive = false,
  onUpdateSimoContext = null,
  onOpenPractice = null,
}) {
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const isQueueTrack = curriculum.id === 'queue';
  const isLinearSearchTrack = curriculum.id === 'linear-search';
  const isBinarySearchTrack = curriculum.id === 'binary-search';
  const isCurriculumTrack = true;
  const curriculumLessons = curriculum.lessons;
  const curriculumBuilderExercises = curriculum.builderExercises;
  const curriculumChallengeTask = curriculum.challengeTask;
  const validInitSub = useMemo(() => {
    const candidate =
      initialSubLessonId !== null && initialSubLessonId !== undefined
        ? initialSubLessonId
        : typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('sub') || null
        : null;
    if (!candidate) return null;
    return curriculumLessons.some((s) => s.id === candidate) ? candidate : null;
  }, [initialSubLessonId, curriculumLessons]);

  const {
    completedSubLessons,
    triedLessons,
    finishedExplanations,
    passedCheckpoints,
    markCompleted,
    markTriedEntry,
    markExplanationFinished,
    markCheckpointPassed,
    resetProgress,
  } = useStackProgress(onStepVisited, curriculum.storageKey);

  const [activeSubLessonId, setActiveSubLessonId] = useState(validInitSub);
  const [showConceptList, setShowConceptList] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showRefCode, setShowRefCode] = useState(false);

  const checkpointRef = useRef(null);
  const scrollRafRef = useRef(null);
  const { schedule } = useTimeoutManager();

  useEffect(() => () => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  }, []);

  // Moving Game-Tutorial Simo Guide state
  const [guideActive, setGuideActive] = useState(() => Boolean(validInitSub));
  const [guideStep, setGuideStep] = useState(0);
  const [traceGuideActive, setTraceGuideActive] = useState(false);

  // Pyodide IDE state for Code Lessons (12-15)
  const [challengeCode, setChallengeCode] = useState(
    () => curriculumChallengeTask?.scaffoldCode || curriculumChallengeTask?.starterCode || ''
  );
  const [challengeInput, setChallengeInput] = useState(
    () => curriculumChallengeTask?.defaultInput || ''
  );
  const [failedSubmits, setFailedSubmits] = useState(0);
  const editedBuilderKeysRef = useRef(new Set());
  const [builderCodes, setBuilderCodes] = useState(() => {
    const initial = {};
    for (const key of Object.keys(curriculumBuilderExercises)) {
      initial[key] = pickBuilderStarter(curriculumBuilderExercises, key, lang);
    }
    return initial;
  });
  const [rightTab, setRightTab] = useState('live'); // 'live' | 'trace'

  // Update untouched builder starter code comments when language toggles
  useEffect(() => {
    setBuilderCodes((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(curriculumBuilderExercises)) {
        if (editedBuilderKeysRef.current.has(key)) continue;
        const localized = pickBuilderStarter(curriculumBuilderExercises, key, lang);
        if (next[key] !== localized) {
          next[key] = localized;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [lang, curriculumBuilderExercises]);

  const {
    runtimeStatus,
    runtimeError,
    isRunning,
    isSubmitting,
    executionResult,
    singleEvaluation,
    submissionReport,
    activeInputLabel,
    executeCode,
    submitChallenge,
    inspectTestResult,
    clearExecution,
  } = useExecution(
    isLinearSearchTrack
      ? 'linear-search'
      : isBinarySearchTrack
      ? 'binary-search'
      : isQueueTrack
      ? 'queue'
      : 'stack'
  );

  const ideEvents = useMemo(() => executionResult?.events || [], [executionResult]);
  const ideTimeline = useTimeline(ideEvents);

  const activeSubLesson = isCurriculumTrack
    ? curriculumLessons.find((s) => s.id === activeSubLessonId) || null
    : null;
  const activeSubIdx = activeSubLesson
    ? curriculumLessons.findIndex((s) => s.id === activeSubLesson.id)
    : -1;
  const prevSubLesson = activeSubIdx > 0 ? curriculumLessons[activeSubIdx - 1] : null;
  const nextSubLesson =
    activeSubIdx >= 0 && activeSubIdx + 1 < curriculumLessons.length
      ? curriculumLessons[activeSubIdx + 1]
      : null;

  const isBuilderLesson = activeSubLesson?.visualizerType === 'code-builder';
  const isChallengeLesson = activeSubLesson?.visualizerType === 'code-challenge';
  const isIdeLesson = isBuilderLesson || isChallengeLesson;
  const activeTryDone = activeSubLesson ? triedLessons.has(activeSubLesson.id) : false;
  const activeNeedsCheckpoint = Boolean(activeSubLesson?.checkpointId);
  const activeCheckpointPassed = activeSubLesson ? passedCheckpoints.has(activeSubLesson.id) : false;
  const isCurrentLessonFinished = Boolean(
    activeSubLesson &&
      (completedSubLessons.has(activeSubLesson.id) ||
        (activeTryDone && (!activeNeedsCheckpoint || activeCheckpointPassed)))
  );

  const lockHintText = isChallengeLesson
    ? isAr
      ? 'اجتز جميع الاختبارات (7) لإكمال الدرس، أو اخرج إلى «جميع الدروس».'
      : 'Pass all 7 tests to finish, or exit to All Lessons.'
    : isBuilderLesson
    ? isAr
      ? 'شغّل الكود بنجاح للانتقال للدرس التالي، أو اخرج إلى «جميع الدروس».'
      : 'Run the code to unlock Next, or exit to All Lessons.'
    : activeTryDone && activeNeedsCheckpoint && !activeCheckpointPassed
    ? isAr
      ? 'أجب عن سؤال التحقق السريع للانتقال للدرس التالي، أو اخرج إلى «جميع الدروس».'
      : 'Pass the Quick Check to unlock Next, or exit to All Lessons.'
    : isAr
    ? 'أكمل التجربة التفاعلية أولاً للانتقال للدرس التالي، أو اخرج إلى «جميع الدروس».'
    : 'Complete the hands-on task to unlock Next, or exit to All Lessons.';

  const currentCode =
    isBuilderLesson && activeSubLesson?.builderKey
      ? builderCodes[activeSubLesson.builderKey] || ''
      : challengeCode;

  const setCurrentCode = useCallback(
    (next) => {
      if (isBuilderLesson && activeSubLesson?.builderKey) {
        editedBuilderKeysRef.current.add(activeSubLesson.builderKey);
        setBuilderCodes((prev) => ({ ...prev, [activeSubLesson.builderKey]: next }));
        return;
      }
      setChallengeCode(next);
    },
    [isBuilderLesson, activeSubLesson]
  );

  const unlockCheckpoint = useCallback(
    (subId, shouldScroll = false) => {
      if (!subId) return;
      markExplanationFinished(subId);
      if (shouldScroll) {
        if (scrollRafRef.current !== null) cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null;
          schedule(
            () => {
              checkpointRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            },
            80,
            'scroll-checkpoint'
          );
        });
      }
    },
    [markExplanationFinished, schedule]
  );

  const markTried = useCallback(
    (subId, opts = {}) => {
      if (!subId) return;
      const sub = curriculumLessons.find((s) => s.id === subId);
      const needsCheckpoint = Boolean(sub?.checkpointId);
      const nowCompleted = !needsCheckpoint || passedCheckpoints.has(subId);

      markTriedEntry(subId);
      markExplanationFinished(subId);

      if (nowCompleted) {
        markCompleted(subId);
        if (
          !opts.skipGuideJump &&
          subId === activeSubLessonId &&
          activeSubLesson?.tutorialSteps?.length
        ) {
          const tryIdx = activeSubLesson.tutorialSteps.findIndex((s) => s.isTryStep);
          if (tryIdx >= 0) {
            setGuideStep(tryIdx);
            setGuideActive(true);
          }
        }
      } else if (subId === activeSubLessonId) {
        setGuideActive(false);
        unlockCheckpoint(subId, true);
      }
    },
    [
      curriculumLessons,
      markTriedEntry,
      markExplanationFinished,
      markCompleted,
      passedCheckpoints,
      activeSubLessonId,
      activeSubLesson,
      unlockCheckpoint,
    ]
  );

  const handleActiveGoalComplete = useCallback(() => {
    markTried(activeSubLessonId);
  }, [markTried, activeSubLessonId]);

  const openSubLesson = useCallback(
    (subId) => {
      ideTimeline.reset();
      clearExecution();
      setRightTab('live');
      setShowRefCode(false);
      setShowNotes(false);
      setActiveSubLessonId(subId);
      setGuideStep(0);
      setGuideActive(true);
      setTraceGuideActive(false);
      onSubLessonChange?.(subId);
    },
    [ideTimeline, clearExecution, onSubLessonChange]
  );

  const backToRoadmap = useCallback(() => {
    setActiveSubLessonId(null);
    setShowNotes(false);
    setGuideStep(0);
    setGuideActive(false);
    setTraceGuideActive(false);
    onSubLessonChange?.(null);
  }, [onSubLessonChange]);

  // Keep active sub-lesson synced with external URL changes (e.g. browser Back/Forward)
  const lastPropSubRef = useRef(initialSubLessonId);
  useEffect(() => {
    if (lastPropSubRef.current === initialSubLessonId) return;
    lastPropSubRef.current = initialSubLessonId;
    const nextValid =
      initialSubLessonId && curriculumLessons.some((s) => s.id === initialSubLessonId)
        ? initialSubLessonId
        : null;
    setActiveSubLessonId((prev) => {
      if (prev === nextValid) return prev;
      ideTimeline.reset();
      clearExecution();
      setRightTab('live');
      setShowRefCode(false);
      setShowNotes(false);
      setGuideStep(0);
      setGuideActive(Boolean(nextValid));
      setTraceGuideActive(false);
      return nextValid;
    });
  }, [initialSubLessonId, curriculumLessons, ideTimeline, clearExecution]);

  const startTour = useCallback(() => {
    setShowConceptList(false);
    setTraceGuideActive(false);
    setGuideStep(0);
    setGuideActive(true);
  }, []);

  const handleGoNextLesson = useCallback(() => {
    if (!isCurrentLessonFinished) return;
    if (activeSubLessonId) markCompleted(activeSubLessonId);
    if (nextSubLesson) {
      openSubLesson(nextSubLesson.id);
    } else {
      backToRoadmap();
    }
  }, [isCurrentLessonFinished, activeSubLessonId, nextSubLesson, markCompleted, openSubLesson, backToRoadmap]);

  const handleFinishTrack = useCallback(() => {
    if (!isCurrentLessonFinished || !activeSubLesson) return;
    markCompleted(activeSubLesson.id);
    backToRoadmap();
  }, [isCurrentLessonFinished, activeSubLesson, markCompleted, backToRoadmap]);

  const handleIdeRun = useCallback(async () => {
    setRightTab('live');
    const res = await executeCode({
      code: currentCode,
      input: isChallengeLesson ? challengeInput : '',
      mode: isChallengeLesson ? 'challenge' : 'walkthrough',
      requireSolve: isChallengeLesson,
    });
    const recorded = res?.events || [];
    ideTimeline.startPlaybackFromBeginning(recorded.length);
    if (recorded.length > 0) {
      setGuideActive(false);
      setTraceGuideActive(true);
    }
    if (isBuilderLesson && activeSubLessonId && res?.ok) {
      markTried(activeSubLessonId, { skipGuideJump: recorded.length > 0 });
    }
  }, [
    executeCode,
    currentCode,
    isChallengeLesson,
    isBuilderLesson,
    activeSubLessonId,
    challengeInput,
    ideTimeline,
    markTried,
  ]);

  const handleIdeSubmit = useCallback(async () => {
    setRightTab('live');
    const report = await submitChallenge({ code: challengeCode });
    const firstTraceLen =
      (report?.results?.find((r) => !r.passed) || report?.results?.[0])?.events?.length || 0;
    ideTimeline.startPlaybackFromBeginning(firstTraceLen);
    if (firstTraceLen > 0) {
      setGuideActive(false);
      setTraceGuideActive(true);
    }
    const allPassed = Boolean(
      report?.totalCount > 0 && report?.passedCount === report?.totalCount
    );
    if (report?.results?.some((r) => !r.passed)) {
      setFailedSubmits((n) => n + 1);
    } else if (allPassed) {
      markTried(activeSubLessonId, { skipGuideJump: firstTraceLen > 0 });
    }
    if (onRecordDiagnostics) {
      const diagItems = (report?.summaryDiagnostics || []).map((d) => ({
        code: d.code,
        title: d.titleAr,
        detail: d.detailAr,
      }));
      if (diagItems.length > 0 || allPassed) {
        onRecordDiagnostics(diagItems, {
          trackId: curriculum.id,
          allPassed,
          eventKey: `submit-${curriculum.id}-${Date.now()}`,
        });
      }
    }
  }, [
    submitChallenge,
    challengeCode,
    ideTimeline,
    activeSubLessonId,
    markTried,
    onRecordDiagnostics,
    curriculum.id,
  ]);

  const handleResetCode = useCallback(() => {
    ideTimeline.reset();
    clearExecution();
    setTraceGuideActive(false);
    if (isBuilderLesson && activeSubLesson?.builderKey) {
      const key = activeSubLesson.builderKey;
      editedBuilderKeysRef.current.delete(key);
      setBuilderCodes((prev) => ({
        ...prev,
        [key]: pickBuilderStarter(curriculumBuilderExercises, key, lang),
      }));
      return;
    }
    setChallengeCode(curriculumChallengeTask?.scaffoldCode || curriculumChallengeTask?.starterCode || '');
    setChallengeInput(curriculumChallengeTask?.defaultInput || '');
    setFailedSubmits(0);
  }, [isBuilderLesson, activeSubLesson, lang, ideTimeline, clearExecution, curriculumBuilderExercises, curriculumChallengeTask]);

  const handleInspectTestResult = useCallback(
    (testResult) => {
      inspectTestResult(testResult);
      const len = testResult?.events?.length || 0;
      ideTimeline.startPlaybackFromBeginning(len);
      if (len > 0) {
        setGuideActive(false);
        setTraceGuideActive(true);
      }
    },
    [inspectTestResult, ideTimeline]
  );

  useSimoVizController(
    'code-ide',
    ['run_code', 'reset'],
    (action) => {
      if (action.type === 'run_code') handleIdeRun();
      else if (action.type === 'reset') handleResetCode();
    },
    isCurriculumTrack && isIdeLesson
  );

  const busy = isRunning || isSubmitting;

  const activeDiagnostics = useMemo(
    () => submissionReport?.summaryDiagnostics || singleEvaluation?.diagnostics || EMPTY_DIAGNOSTICS,
    [submissionReport, singleEvaluation]
  );

  // Sync live Stack/Queue lesson context to global Simo assistant
  const stackSimoContext = useMemo(() => {
    if (!isCurriculumTrack) return null;
    const subTitle = activeSubLesson
      ? `${activeSubLesson.num}. ${isAr ? activeSubLesson.titleAr : activeSubLesson.titleEn}`
      : null;

    const lessonResources = activeSubLesson
      ? {
          title: subTitle,
          summary: isAr ? activeSubLesson.summaryAr : activeSubLesson.summaryEn,
          explanation: isAr ? activeSubLesson.explanationAr : activeSubLesson.explanationEn,
          keyPoint: isAr ? activeSubLesson.keyPointAr : activeSubLesson.keyPointEn,
          tryGoal: isAr ? activeSubLesson.tryGoalAr : activeSubLesson.tryGoalEn,
          isFinished: isCurrentLessonFinished,
          needsCheckpoint: activeNeedsCheckpoint,
          checkpointPassed: activeCheckpointPassed,
          checkpointQuestion:
            activeNeedsCheckpoint &&
            !activeCheckpointPassed &&
            finishedExplanations.has(activeSubLesson.id)
              ? isAr
                ? curriculum.checkpoints[activeSubLesson.checkpointId]?.questionAr
                : curriculum.checkpoints[activeSubLesson.checkpointId]?.questionEn
              : null,
        }
      : {
          title: isAr ? curriculum.roadmapTitleAr : curriculum.roadmapTitleEn,
          roadmapSummary: isAr
            ? `أكملت ${completedSubLessons.size} من أصل ${curriculumLessons.length} درساً.`
            : `You have completed ${completedSubLessons.size} of ${curriculumLessons.length} lessons.`,
        };

    return {
      activeView: 'explore',
      pageTitle: subTitle || (isAr ? curriculum.titleAr : curriculum.titleEn),
      lessonId,
      subLessonTitle: activeSubLesson
        ? isAr
          ? activeSubLesson.titleAr
          : activeSubLesson.titleEn
        : null,
      lessonResources,
      stage: isChallengeLesson ? 4 : activeSubIdx + 1,
      currentEvent: isIdeLesson ? ideTimeline.currentEvent : null,
      lastDiagnostics: activeDiagnostics,
      studentCode: isIdeLesson ? currentCode : null,
      pageState: {
        view: !activeSubLesson ? 'lesson-roadmap' : 'lesson-study',
        lessonId,
        activeSubLessonId,
        lessonNum: activeSubLesson?.num || null,
        tried: activeTryDone,
        isFinished: isCurrentLessonFinished,
        completedStagesCount: completedSubLessons.size,
        totalStackLessons: curriculumLessons.length,
        stackState:
          lessonId === 'stack' && isIdeLesson
            ? ideTimeline.currentEvent?.stack || EMPTY_STACK
            : EMPTY_STACK,
        queueState: isQueueTrack && isIdeLesson ? ideTimeline.currentEvent?.queue || EMPTY_QUEUE : EMPTY_QUEUE,
        execution:
          isIdeLesson && executionResult
            ? {
                ok: executionResult.ok,
                stdout: executionResult.stdout,
                error: executionResult.error,
                errorLine: executionResult.errorLine,
                result: executionResult.result,
                finalStack: executionResult.finalStack,
                finalQueue: executionResult.finalQueue,
              }
            : null,
        submission: submissionReport
          ? {
              passedCount: submissionReport.passedCount,
              totalCount: submissionReport.totalCount,
            }
          : null,
        binarySearch: null,
        cpu: null,
        challengeMode: isChallengeLesson ? curriculum.challengeMode : null,
      },
    };
  }, [
    isCurriculumTrack,
    isQueueTrack,
    curriculum,
    curriculumLessons.length,
    lessonId,
    activeSubLesson,
    activeSubLessonId,
    activeSubIdx,
    isAr,
    isCurrentLessonFinished,
    activeNeedsCheckpoint,
    activeCheckpointPassed,
    finishedExplanations,
    completedSubLessons.size,
    isChallengeLesson,
    isIdeLesson,
    activeDiagnostics,
    currentCode,
    activeTryDone,
    ideTimeline.currentEvent,
    executionResult,
    submissionReport,
  ]);

  useEffect(() => {
    if (!isCurriculumTrack) return;
    onUpdateSimoContext?.(stackSimoContext);
  }, [isCurriculumTrack, onUpdateSimoContext, stackSimoContext]);

  useEffect(() => {
    if (!isCurriculumTrack) return undefined;
    return () => {
      onUpdateSimoContext?.(null);
    };
  }, [isCurriculumTrack, onUpdateSimoContext]);

  // Tutorial steps for the current screen (Roadmap OR Active Lesson)
  const activeTutorialSteps = useMemo(() => {
    if (!isCurriculumTrack) return [];
    return activeSubLesson ? activeSubLesson.tutorialSteps || [] : curriculum.roadmapTutorialSteps;
  }, [isCurriculumTrack, curriculum.roadmapTutorialSteps, activeSubLesson]);

  // Live trace steps narrated by Flying Simo while stepping through executed Python
  const liveTraceSteps = useMemo(() => {
    if (!isIdeLesson || ideEvents.length === 0) return [];
    return ideEvents.map((evt) => {
      const info = buildExplanation(evt, true, lang, curriculum.id);
      const hasLine = typeof evt.sourceLine === 'number' && evt.sourceLine >= 1;
      return {
        target: hasLine ? 'code-line' : 'live-stack',
        line: hasLine ? evt.sourceLine : undefined,
        mood: info.mood,
        titleAr: info.title,
        titleEn: info.title,
        textAr: info.body,
        textEn: info.body,
      };
    });
  }, [isIdeLesson, ideEvents, lang, curriculum.id]);

  const isLiveTraceSimo = isIdeLesson && traceGuideActive && liveTraceSteps.length > 0;
  const simoSteps = isLiveTraceSimo ? liveTraceSteps : activeTutorialSteps;
  const simoActive = isLiveTraceSimo ? true : guideActive;
  const simoStepIndex = isLiveTraceSimo
    ? Math.max(0, Math.min(liveTraceSteps.length - 1, ideTimeline.currentStep - 1))
    : guideStep;

  const activeGuideLines = useMemo(() => {
    if (!isIdeLesson) return null;
    if (isLiveTraceSimo) {
      const evt = ideTimeline.currentEvent || ideEvents[0];
      if (evt && typeof evt.sourceLine === 'number' && evt.sourceLine >= 1) {
        return { start: evt.sourceLine, end: evt.sourceLine };
      }
      return null;
    }
    if (guideActive && activeTutorialSteps[guideStep]?.target === 'code-line') {
      const st = activeTutorialSteps[guideStep];
      if (typeof st.line === 'number') {
        return { start: st.line, end: st.lineEnd ?? st.line };
      }
    }
    return null;
  }, [isIdeLesson, isLiveTraceSimo, ideTimeline.currentEvent, ideEvents, guideActive, activeTutorialSteps, guideStep]);

  const renderIdeRightPane = () => {
    if (isChallengeLesson && rightTab === 'trace') {
      return (
        <Suspense fallback={<SimoLoader variant="panel" lang={lang} />}>
          {isLinearSearchTrack ? (
            <LinearSearchTraceLab lang={lang} />
          ) : isBinarySearchTrack ? (
            <BinarySearchTraceLab lang={lang} />
          ) : isQueueTrack ? (
            <QueueTraceLab lang={lang} />
          ) : (
            <StackTraceLab lang={lang} />
          )}
        </Suspense>
      );
    }

    return (
      <div data-simo-target="live-stack" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {!executionResult && (
          <div className="alert-box alert-box--info">
            <span style={{ fontSize: '0.82rem' }}>
              {isChallengeLesson
                ? isAr
                  ? curriculum.challengeHintAr
                  : curriculum.challengeHintEn
                : isAr
                ? curriculum.builderHintAr
                : curriculum.builderHintEn}
            </span>
          </div>
        )}
        {isLinearSearchTrack ? (
          <SceneRenderer
            componentType="linear-search"
            currentStepData={ideTimeline.currentEvent}
            currentStep={ideTimeline.currentStep}
            totalSteps={ideTimeline.totalSteps}
            hasExecuted={Boolean(executionResult)}
            fallbackState={{
              array: ideTimeline.currentEvent?.array || executionResult?.finalArray || [],
              target: ideTimeline.currentEvent?.target ?? executionResult?.target ?? undefined,
            }}
            lang={lang}
          />
        ) : isBinarySearchTrack ? (
          <SceneRenderer
            componentType="binary-search"
            currentStepData={ideTimeline.currentEvent}
            currentStep={ideTimeline.currentStep}
            totalSteps={ideTimeline.totalSteps}
            hasExecuted={Boolean(executionResult)}
            fallbackState={{
              array: ideTimeline.currentEvent?.array || executionResult?.finalArray || [],
              target: ideTimeline.currentEvent?.target ?? executionResult?.target ?? undefined,
            }}
            lang={lang}
          />
        ) : isQueueTrack ? (
          <SceneRenderer
            componentType="queue"
            currentStepData={ideTimeline.currentEvent}
            currentStep={ideTimeline.currentStep}
            totalSteps={ideTimeline.totalSteps}
            hasExecuted={Boolean(executionResult)}
            fallbackState={{ queue: ideTimeline.currentQueue }}
            lang={lang}
          />
        ) : (
          <StackView
            stack={ideTimeline.currentStack}
            currentEvent={ideTimeline.currentEvent}
            currentStep={ideTimeline.currentStep}
            totalSteps={ideTimeline.totalSteps}
            hasExecuted={Boolean(executionResult)}
            lang={lang}
          />
        )}
        <TimelineControls
          currentStep={ideTimeline.currentStep}
          totalSteps={ideTimeline.totalSteps}
          isPlaying={ideTimeline.isPlaying}
          speed={ideTimeline.speed}
          onTogglePlay={ideTimeline.togglePlay}
          onNext={ideTimeline.nextStep}
          onPrev={ideTimeline.prevStep}
          onReset={ideTimeline.reset}
          onChangeSpeed={ideTimeline.setSpeed}
          onGoToStep={ideTimeline.goToStep}
          lang={lang}
        />
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Study Top Bar */}
      <div className="lab-header-strip">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            onClick={() => {
              if (isCurriculumTrack && activeSubLessonId) {
                backToRoadmap();
              } else if (onBackToExplore) {
                onBackToExplore();
              }
            }}
          >
            <BackIcon size={14} />
            <span>
              {isCurriculumTrack && activeSubLessonId
                ? isAr
                  ? 'جميع الدروس'
                  : 'All Lessons'
                : isAr
                ? 'المسار'
                : 'Roadmap'}
            </span>
          </button>

          <strong style={{ fontSize: '0.94rem' }}>
            {isCurriculumTrack
              ? activeSubLesson
                ? `${activeSubLesson.num}. ${isAr ? activeSubLesson.titleAr : activeSubLesson.titleEn}`
                : isAr
                ? curriculum.titleAr
                : curriculum.titleEn
              : lessonId === 'binary-search'
              ? isAr
                ? 'درس البحث الثنائي (Binary Search)'
                : 'Binary Search Lesson'
              : isAr
              ? 'درس جدولة المعالج (CPU Scheduling)'
              : 'CPU Scheduling Lesson'}
          </strong>

          {isCurriculumTrack && activeSubLesson && (
            <span className="badge badge--mono">
              <bdi dir="ltr">
                {activeSubLesson.num} / {curriculumLessons.length}
              </bdi>
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {isCurriculumTrack && isIdeLesson && (
            <span className={`badge ${runtimeStatus === 'ready' ? 'badge--push' : 'badge--brand'}`}>
              {(isRunning || isSubmitting || runtimeStatus === 'loading') && (
                <SimoLoader variant="inline" lang={lang} compact={true} />
              )}
              <span>
                {runtimeStatus === 'ready'
                  ? isAr
                    ? 'Python جاهز'
                    : 'Python Ready'
                  : isAr
                  ? 'تهيئة Python...'
                  : 'Loading Python...'}
              </span>
            </span>
          )}

          {isCurriculumTrack && (
            <button type="button" className="btn btn--sm btn--subtle" onClick={startTour}>
              <Compass size={14} />
              <span>{isAr ? 'جولة سيمو' : 'Simo Tour'}</span>
            </button>
          )}
        </div>
      </div>

      {runtimeError && isCurriculumTrack && (
        <div className="alert-box alert-box--error">
          <AlertTriangle size={16} />
          <span>{runtimeError}</span>
        </div>
      )}

      {/* 15-Segment Interactive Journey Strip (no stage labels or dividers) */}
      {isCurriculumTrack && activeSubLesson && (
        <nav
          className="lesson-journey-strip"
          aria-label={isAr ? curriculum.journeyAriaAr : curriculum.journeyAriaEn}
        >
          {curriculumLessons.map((sub, subIdx) => {
            const isCurrent = sub.id === activeSubLesson.id;
            const isDone = completedSubLessons.has(sub.id);
            const isLockedForward = !isCurrentLessonFinished && subIdx > activeSubIdx;
            const label = isLockedForward
              ? `${sub.num}. ${isAr ? sub.titleAr : sub.titleEn} — ${
                  isAr ? 'أكمل الدرس الحالي أولاً' : 'Finish the current lesson first'
                }`
              : `${sub.num}. ${isAr ? sub.titleAr : sub.titleEn}`;
            return (
              <button
                key={sub.id}
                type="button"
                disabled={isLockedForward}
                aria-disabled={isLockedForward || undefined}
                title={label}
                aria-label={label}
                aria-current={isCurrent ? 'step' : undefined}
                className={`lesson-journey-seg ${
                  isCurrent ? 'is-active' : isDone ? 'is-done' : ''
                } ${isLockedForward ? 'is-locked' : ''}`}
                onClick={() => !isLockedForward && openSubLesson(sub.id)}
              >
                <span className="lesson-journey-num">{sub.num}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* VIEW A: 15-Station Serpentine Winding Road Map */}
      {isCurriculumTrack && !activeSubLesson && (
        <StackRoadmapView
          lessons={curriculumLessons}
          heroTitleAr={curriculum.heroTitleAr}
          heroTitleEn={curriculum.heroTitleEn}
          heroDescAr={curriculum.heroDescAr}
          heroDescEn={curriculum.heroDescEn}
          tipAr={curriculum.tipAr}
          tipEn={curriculum.tipEn}
          completedSubLessons={completedSubLessons}
          showConceptList={showConceptList}
          onToggleConceptList={() => setShowConceptList((v) => !v)}
          onOpenSubLesson={openSubLesson}
          onStartTour={startTour}
          guideActive={simoActive}
          onResetProgress={resetProgress}
          onOpenPractice={
            onOpenPractice
              ? () => {
                  const topicMap = {
                    stack: 'stack-trace',
                    queue: 'queue-trace',
                    'linear-search': 'linear-search-trace',
                    'binary-search': 'binary-search-trace',
                    'ds-intro': 'memory-address',
                    'algo-intro': 'complexity',
                  };
                  onOpenPractice({
                    topic: topicMap[curriculum.id] || 'all',
                    mode: 'guided',
                  });
                }
              : null
          }
          lang={lang}
        />
      )}

      {/* VIEW B1: Hero Centered Visualization (Lessons 01-11) */}
      {isCurriculumTrack && activeSubLesson && !isIdeLesson && (
        <motion.section
          key={activeSubLesson.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="lesson-focus-stage"
        >
          <div className="lesson-focus-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="badge badge--mono badge--brand">
                <bdi dir="ltr">
                  {activeSubLesson.num} / {curriculumLessons.length}
                </bdi>
              </span>
              <h1 dir="auto" style={{ margin: 0, fontSize: '1.28rem' }}>
                {isAr ? activeSubLesson.titleAr : activeSubLesson.titleEn}
              </h1>
              {activeTryDone && (
                <span className="badge badge--mono badge--push">
                  <CheckCircle2 size={12} />
                  <span>{isAr ? 'مكتمل' : 'Tried'}</span>
                </span>
              )}
            </div>

            <button
              type="button"
              className={`btn btn--sm ${showNotes ? 'btn--primary' : 'btn--subtle'}`}
              onClick={() => setShowNotes((v) => !v)}
            >
              <FileText size={13} />
              <span>{isAr ? 'ملخص الدرس' : 'Lesson Notes'}</span>
              {showNotes ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          <div className={`lesson-mission-bar ${activeTryDone ? 'is-done' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {activeTryDone ? (
                <CheckCircle2 size={15} style={{ color: 'var(--state-push)', flexShrink: 0 }} />
              ) : (
                <Sparkles size={15} style={{ color: 'var(--accent-signal)', flexShrink: 0 }} />
              )}
              <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                {activeTryDone
                  ? isAr
                    ? 'أحسنت! أتممت تجربة هذا الدرس بنجاح.'
                    : 'Great! You completed this lesson’s hands-on mission.'
                  : isAr
                  ? activeSubLesson.tryGoalAr
                  : activeSubLesson.tryGoalEn}
              </span>
            </div>
            {activeTryDone && <span className="simo-xp-badge">+40 XP</span>}
          </div>

          {showNotes && (
            <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.8, whiteSpace: 'pre-line' }}>
                {isAr ? activeSubLesson.explanationAr : activeSubLesson.explanationEn}
              </p>
              <div className="alert-box alert-box--info">
                <Lightbulb size={15} />
                <span style={{ fontSize: '0.83rem', fontWeight: 600 }}>
                  {isAr ? activeSubLesson.keyPointAr : activeSubLesson.keyPointEn}
                </span>
              </div>
            </div>
          )}

          <StackVisualizerHost
            trackId={curriculum.id}
            activeSubLesson={activeSubLesson}
            lang={lang}
            onGoalComplete={handleActiveGoalComplete}
          />

          {activeSubLesson.showApiTable && (
            <div className="stack-table-wrap">
              <table className="stack-table">
                <thead>
                  <tr>
                    <th>{isAr ? 'العملية' : 'Operation'}</th>
                    <th>{isAr ? 'الوظيفة' : 'Function'}</th>
                    <th>{isAr ? 'الزمن' : 'Time'}</th>
                  </tr>
                </thead>
                <tbody>
                  {curriculum.coreApi.map((row) => (
                    <tr key={row.op}>
                      <td><CodeToken tone="brand">{row.op}</CodeToken></td>
                      <td>{isAr ? row.fnAr : row.fnEn}</td>
                      <td className="font-mono">{row.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeSubLesson.showComparisonTable && (
            <div className="stack-table-wrap">
              <table className="stack-table">
                <thead>
                  <tr>
                    <th>{isAr ? 'المعيار' : 'Criterion'}</th>
                    <th>{curriculum.comparisonHeaders[0]}</th>
                    <th>{curriculum.comparisonHeaders[1]}</th>
                    <th>{curriculum.comparisonHeaders[2]}</th>
                  </tr>
                </thead>
                <tbody>
                  {curriculum.comparisonRows.map((row) => (
                    <tr key={row.criterionEn}>
                      <td><strong>{isAr ? row.criterionAr : row.criterionEn}</strong></td>
                      <td>{row.fixed || (isAr ? row.fixedAr : row.fixedEn)}</td>
                      <td>{row.dynamic || (isAr ? row.dynamicAr : row.dynamicEn)}</td>
                      <td>{row.linked || (isAr ? row.linkedAr : row.linkedEn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Quick Check Question — shown ONLY after finishing the explanation */}
          {activeSubLesson.checkpointId &&
            (finishedExplanations.has(activeSubLesson.id) ? (
              <motion.div
                ref={checkpointRef}
                key={`cp-wrap-${activeSubLesson.id}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
              >
                <MicroCheckpointCard
                  key={`cp-${activeSubLesson.id}`}
                  checkpoint={curriculum.checkpoints[activeSubLesson.checkpointId]}
                  lang={lang}
                  passed={activeCheckpointPassed}
                  onAttempt={(passed) => {
                    const cpTag =
                      `CHECKPOINT_${curriculum.checkpoints[activeSubLesson.checkpointId]?.id || activeSubLesson.id}`.toUpperCase();
                    onRecordPrediction?.({
                      passed,
                      mistakeTag: cpTag,
                      hintLevelUsed: 0,
                      eventKey: `cp-${curriculum.id}-${activeSubLesson.id}-${passed ? 'pass' : 'fail'}-${Date.now()}`,
                    });
                  }}
                  onPass={() => markCheckpointPassed(activeSubLesson.id)}
                />
              </motion.div>
            ) : !guideActive ? (
              <button
                type="button"
                className="checkpoint-unlock-bar"
                onClick={() => unlockCheckpoint(activeSubLesson.id, true)}
              >
                <Sparkles size={15} style={{ color: 'var(--accent-signal)' }} />
                <span>
                  {isAr
                    ? 'أنهيت الشرح؟ افتح سؤال التحقق السريع'
                    : 'Finished the explanation? Unlock Quick Check'}
                </span>
              </button>
            ) : null)}

          <LessonFooterNav
            prevSubLesson={prevSubLesson}
            nextSubLesson={nextSubLesson}
            isCurrentLessonFinished={isCurrentLessonFinished}
            lockHintText={lockHintText}
            onSelectSubLesson={openSubLesson}
            onGoNextLesson={handleGoNextLesson}
            onFinishTrack={handleFinishTrack}
            lang={lang}
            style={{ paddingTop: 10 }}
          />
        </motion.section>
      )}

      {/* VIEW B2: Clean Code IDE + Live Visualizer Bench (Lessons 12-15) */}
      {isCurriculumTrack && activeSubLesson && isIdeLesson && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: '0.86rem' }}>
                  {isAr ? activeSubLesson.titleAr : activeSubLesson.titleEn}
                </strong>
                {activeTryDone && (
                  <span className="badge badge--mono badge--push">
                    <CheckCircle2 size={11} />
                    <span>{isAr ? 'تمت التجربة' : 'Tried'}</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                className={`btn btn--sm ${guideActive && !isLiveTraceSimo ? 'btn--primary' : 'btn--subtle'}`}
                onClick={() => {
                  setTraceGuideActive(false);
                  setGuideStep(0);
                  setGuideActive(true);
                }}
              >
                <Sparkles size={13} />
                <span>{isAr ? 'شرح سطر بسطر' : 'Explain Line by Line'}</span>
              </button>
            </div>

            <div className="lab-pane-body" style={{ overflowY: 'auto' }}>
              <div className={`lesson-mission-bar ${activeTryDone ? 'is-done' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {activeTryDone ? (
                    <CheckCircle2 size={14} style={{ color: 'var(--state-push)', flexShrink: 0 }} />
                  ) : (
                    <Sparkles size={14} style={{ color: 'var(--accent-signal)', flexShrink: 0 }} />
                  )}
                  <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                    {activeTryDone
                      ? isAr
                        ? 'أحسنت! شغّلت الكود بنجاح.'
                        : 'Awesome! Code mission complete.'
                      : isAr
                      ? activeSubLesson.tryGoalAr
                      : activeSubLesson.tryGoalEn}
                  </span>
                </div>
                {activeTryDone && <span className="simo-xp-badge">+40 XP</span>}
              </div>

              {activeSubLesson.showListRef && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <button
                    type="button"
                    className="disclosure-toggle"
                    onClick={() => setShowRefCode((v) => !v)}
                  >
                    <span>
                      {isAr
                        ? 'مقارنة سريعة: استخدام Python list كـ Stack'
                        : 'Quick Reference: Python list as Stack'}
                    </span>
                    {showRefCode ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {showRefCode && (
                    <pre
                      dir="ltr"
                      className="font-mono"
                      style={{
                        margin: 0,
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-ide)',
                        fontSize: '0.75rem',
                      }}
                    >
                      {REFERENCE_STACK_PY}
                    </pre>
                  )}
                </div>
              )}

              {isChallengeLesson && (
                <CodeTask
                  task={curriculumChallengeTask}
                  inputValue={challengeInput}
                  onChangeInput={setChallengeInput}
                  singleEvaluation={singleEvaluation}
                  lang={lang}
                />
              )}

              <div
                data-simo-target="run-btn"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn--sm btn--signal"
                    onClick={handleIdeRun}
                    disabled={busy}
                  >
                    {isRunning ? <Loader2 size={14} className="spin-icon" /> : <Play size={14} />}
                    <span>{isAr ? 'تشغيل الكود' : 'Run Code'}</span>
                  </button>

                  {isChallengeLesson && (
                    <button
                      type="button"
                      className="btn btn--sm btn--primary"
                      onClick={handleIdeSubmit}
                      disabled={busy}
                    >
                      {isSubmitting ? <Loader2 size={14} className="spin-icon" /> : <Send size={13} />}
                      <span>{isAr ? 'تقييم 7 اختبارات' : 'Submit (7)'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    onClick={handleResetCode}
                    disabled={busy}
                  >
                    <RotateCcw size={13} />
                    <span>{isAr ? 'إعادة' : 'Reset'}</span>
                  </button>

                  {isChallengeLesson && failedSubmits >= 2 && (
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      onClick={() => setChallengeCode(curriculumChallengeTask.solutionCode)}
                    >
                      <span>{isAr ? 'اعرض الحل المرجعي' : 'Show Solution'}</span>
                    </button>
                  )}
                </div>

                {isChallengeLesson && <CodeToken>{curriculum.helperTokens}</CodeToken>}
              </div>

              <div data-simo-target="code-editor">
                <AppErrorBoundary
                  lang={lang}
                  scope="panel"
                  resetKey={`${lessonId}:${activeSubLessonId || ''}`}
                >
                  <Suspense fallback={<SimoLoader variant="panel" lang={lang} />}>
                    <CodeEditor
                      code={currentCode}
                      onChange={setCurrentCode}
                      activeLine={ideTimeline.activeLine}
                      errorLine={executionResult?.errorLine ?? null}
                      guideLines={activeGuideLines}
                      theme={theme}
                      lang={lang}
                    />
                  </Suspense>
                </AppErrorBoundary>
              </div>

              <ConsoleOutput
                executionResult={executionResult}
                singleEvaluation={singleEvaluation}
                submissionReport={submissionReport}
                activeInputLabel={activeInputLabel}
                onInspectTestResult={handleInspectTestResult}
                isRunning={isRunning}
                isSubmitting={isSubmitting}
                activeMode={isChallengeLesson ? 'challenge' : 'walkthrough'}
                track={
                  isLinearSearchTrack
                    ? 'linear-search'
                    : isBinarySearchTrack
                    ? 'binary-search'
                    : isQueueTrack
                    ? 'queue'
                    : 'stack'
                }
                lang={lang}
              />

              <LessonFooterNav
                prevSubLesson={prevSubLesson}
                nextSubLesson={nextSubLesson}
                isCurrentLessonFinished={isCurrentLessonFinished}
                lockHintText={lockHintText}
                onSelectSubLesson={openSubLesson}
                onGoNextLesson={handleGoNextLesson}
                onFinishTrack={handleFinishTrack}
                lang={lang}
              />
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              {isBuilderLesson ? (
                <>
                  <strong style={{ fontSize: '0.86rem' }}>
                    {isAr ? curriculum.liveLabelAr : curriculum.liveLabelEn}
                  </strong>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {isLinearSearchTrack ? (
                      <>
                        <span className="badge badge--mono badge--predict">
                          cmp = {ideTimeline.currentEvent?.metrics?.comparisons ?? executionResult?.comparisons ?? 0}
                        </span>
                        <span className="badge badge--mono">
                          {typeof ideTimeline.currentEvent?.index === 'number'
                            ? `i=${ideTimeline.currentEvent.index}`
                            : 'O(n)'}
                        </span>
                      </>
                    ) : isBinarySearchTrack ? (
                      <>
                        <span className="badge badge--mono badge--predict">
                          cmp = {ideTimeline.currentEvent?.metrics?.comparisons ?? executionResult?.comparisons ?? 0}
                        </span>
                        <span className="badge badge--mono">
                          {ideTimeline.currentEvent?.low !== undefined && ideTimeline.currentEvent?.high !== undefined
                            ? `L=${ideTimeline.currentEvent.low} · H=${ideTimeline.currentEvent.high}`
                            : 'O(log n)'}
                        </span>
                      </>
                    ) : isQueueTrack ? (
                      <>
                        <span className="badge badge--mono badge--predict">
                          front = {ideTimeline.currentQueue.length > 0 ? String(ideTimeline.currentQueue[0]) : '—'}
                        </span>
                        <span className="badge badge--mono">
                          size = {ideTimeline.currentQueue.length}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="badge badge--mono badge--predict">
                          top = {ideTimeline.currentStack.length - 1}
                        </span>
                        <span className="badge badge--mono">
                          size = {ideTimeline.currentStack.length}
                        </span>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="segmented-control">
                    <button
                      type="button"
                      className={`segmented-btn ${rightTab === 'live' ? 'is-active' : ''}`}
                      onClick={() => setRightTab('live')}
                    >
                      {isAr ? curriculum.liveLabelAr : curriculum.liveLabelEn}
                    </button>
                    <button
                      type="button"
                      data-simo-target="guide-tab"
                      className={`segmented-btn ${rightTab === 'trace' ? 'is-active' : ''}`}
                      onClick={() => setRightTab('trace')}
                    >
                      {isAr ? curriculum.traceTabAr : curriculum.traceTabEn}
                    </button>
                  </div>
                  {rightTab === 'live' && (
                    <span className="badge badge--mono">
                      {isLinearSearchTrack || isBinarySearchTrack
                        ? `cmp = ${ideTimeline.currentEvent?.metrics?.comparisons ?? executionResult?.comparisons ?? 0}`
                        : `size = ${isQueueTrack ? ideTimeline.currentQueue.length : ideTimeline.currentStack.length}`}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="lab-pane-body">{renderIdeRightPane()}</div>
          </div>
        </section>
      )}

      {/* Moving Game-Tutorial Simo Guide (Roadmap + Every Stack/Queue Lesson + Live Trace) */}
      {isCurriculumTrack && simoSteps.length > 0 && (
        <SimoTutorialGuide
          steps={simoSteps}
          active={simoActive}
          stepIndex={simoStepIndex}
          onStepChange={(nextIdx) => {
            if (isLiveTraceSimo) {
              ideTimeline.goToStep(nextIdx + 1);
            } else {
              setGuideStep(nextIdx);
            }
          }}
          onClose={() => {
            if (isLiveTraceSimo) {
              setTraceGuideActive(false);
            } else {
              setGuideActive(false);
            }
          }}
          onFinish={() => {
            if (isLiveTraceSimo) {
              setTraceGuideActive(false);
              return;
            }
            setGuideActive(false);
            if (activeSubLesson) {
              unlockCheckpoint(activeSubLesson.id, Boolean(activeSubLesson.checkpointId));
            }
          }}
          finishLabel={
            isLiveTraceSimo
              ? isAr
                ? 'تمت المتابعة!'
                : 'Done Tracing!'
              : activeSubLesson?.checkpointId && !finishedExplanations.has(activeSubLesson.id)
              ? isAr
                ? 'فهمت — افتح السؤال!'
                : 'Got it — Show Question!'
              : null
          }
          onReopen={() => {
            if (isIdeLesson && liveTraceSteps.length > 0) {
              setTraceGuideActive(true);
            } else {
              if (guideStep >= activeTutorialSteps.length - 1) setGuideStep(0);
              setGuideActive(true);
            }
          }}
          completed={isLiveTraceSimo ? false : isCurrentLessonFinished}
          onNextLesson={
            activeSubLesson && nextSubLesson && isCurrentLessonFinished
              ? handleGoNextLesson
              : null
          }
          nextLessonLabel={
            nextSubLesson
              ? isAr
                ? `الدرس ${nextSubLesson.num}`
                : `Lesson ${nextSubLesson.num}`
              : null
          }
          lang={lang}
          paused={simoOpen || externalGuideActive}
          hideDockPill={!activeSubLesson}
          measureKey={
            activeGuideLines
              ? `${activeSubLessonId || ''}-${activeGuideLines.start}-${activeGuideLines.end}-${isLiveTraceSimo ? ideTimeline.currentStep : guideStep}`
              : `${activeSubLessonId || ''}-${guideStep}`
          }
        />
      )}
    </div>
  );
}
