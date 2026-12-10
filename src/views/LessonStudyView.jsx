import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import { AiGuideDrawer } from "../components/AiGuideDrawer";
import { CodeEditor } from "../components/CodeEditor";
import { CodeTask } from "../components/CodeTask";
import { ConsoleOutput } from "../components/ConsoleOutput";
import { SceneRenderer } from "../components/SceneRenderer";
import { StackView } from "../components/StackView";
import { StepExplanation } from "../components/StepExplanation";
import { TimelineControls } from "../components/TimelineControls";
import { SimoOwl } from "../components/brand/SimoOwl";
import { CodeToken } from "../components/ui/CodeToken";
import {
  BINARY_SEARCH_DEFAULT,
  CPU_DEFAULT_PROCESSES,
  generateBinarySearchSteps,
  generateCpuSchedulingSteps,
  parseNumberList,
} from "../engine/simulations";
import { useExecution } from "../hooks/useExecution";
import { useTimeline } from "../hooks/useTimeline";
import { BALANCED_BRACKETS_TASK } from "../tasks/balancedBrackets";
import { GUIDED_WALKTHROUGH_TASK } from "../tasks/guidedWalkthrough";
import { SimoFab } from "../components/SimoFab";
// import { StackInternals } from "../components/StackInternals";

const STACK_STEPS = [
  { id: 1, ar: "1. ما هو Stack؟", en: "1. What is Stack?" },
  { id: 2, ar: "2. push", en: "2. push" },
  { id: 3, ar: "3. pop والأخطاء", en: "3. pop & Underflow" },
  { id: 4, ar: "4. peek و is_empty", en: "4. peek & is_empty" },
  { id: 5, ar: "5. الـ Stack من الداخل", en: "5. Inside the Stack" },
  { id: 6, ar: "6. الكود خطوة بخطوة", en: "6. Python Code" },
  { id: 7, ar: "7. تحدي عملي", en: "7. Challenge" },
];

const REFERENCE_STACK_PY = `stack = [10, 20]
stack.append(35)   # push(35)
top = stack[-1]    # peek() -> 35
val = stack.pop()  # pop()  -> 35
is_empty = len(stack) == 0`;

export function LessonStudyView({
  lessonId = "stack",
  onBackToExplore,
  onGoToAiLab,
  lang = "ar",
  theme = "light",
  onStepVisited,
  onRecordDiagnostics,
  onHintUsed,
}) {
  const isAr = lang === "ar";
  const [step, setStep] = useState(1);
  const [visitedSteps, setVisitedSteps] = useState(() => new Set([1]));
  const [showRefCode, setShowRefCode] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  // Interactive Stack Sandbox state for Steps 1..4
  const [demoStack, setDemoStack] = useState([10, 20]);
  const [pushInput, setPushInput] = useState("30");
  const [demoStepCount, setDemoStepCount] = useState(0);
  const [demoLastEvent, setDemoLastEvent] = useState(null);

  // Pyodide IDE state for Steps 5 & 6
  const [walkthroughCode, setWalkthroughCode] = useState(
    GUIDED_WALKTHROUGH_TASK.starterCode,
  );
  const [challengeCode, setChallengeCode] = useState(
    BALANCED_BRACKETS_TASK.starterCode,
  );
  const [failedSubmits, setFailedSubmits] = useState(0);
  const [challengeInput, setChallengeInput] = useState(
    BALANCED_BRACKETS_TASK.defaultInput,
  );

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
  } = useExecution();

  const ideEvents = useMemo(
    () => executionResult?.events || [],
    [executionResult],
  );
  const ideTimeline = useTimeline(ideEvents);

  // Binary Search Study state
  const [bsInputText, setBsInputText] = useState(
    BINARY_SEARCH_DEFAULT.array.join(", "),
  );
  const [bsTarget, setBsTarget] = useState(
    String(BINARY_SEARCH_DEFAULT.target),
  );
  const bsParsed = useMemo(() => parseNumberList(bsInputText), [bsInputText]);
  const bsSim = useMemo(() => {
    const arr = bsParsed.ok ? bsParsed.values : BINARY_SEARCH_DEFAULT.array;
    const targetNum = /^-?\d+$/.test(bsTarget.trim())
      ? Number(bsTarget.trim())
      : BINARY_SEARCH_DEFAULT.target;
    return generateBinarySearchSteps(arr, targetNum);
  }, [bsParsed, bsTarget]);
  const bsTimeline = useTimeline(bsSim.steps);

  // CPU Scheduling Study state
  const [cpuAlgo, setCpuAlgo] = useState("fcfs");
  const [cpuQuantum, setCpuQuantum] = useState(2);
  const cpuSim = useMemo(
    () =>
      generateCpuSchedulingSteps({
        algorithm: cpuAlgo,
        processes: CPU_DEFAULT_PROCESSES,
        quantum: cpuQuantum,
      }),
    [cpuAlgo, cpuQuantum],
  );
  const cpuTimeline = useTimeline(cpuSim.steps);

  const activeMode = step === 7 ? "challenge" : "walkthrough";
  const currentCode =
    activeMode === "walkthrough" ? walkthroughCode : challengeCode;
  const setCurrentCode = useCallback(
    (next) => {
      if (activeMode === "walkthrough") setWalkthroughCode(next);
      else setChallengeCode(next);
    },
    [activeMode],
  );

  const goToStep = useCallback(
    (nextStep) => {
      const clamped = Math.max(1, Math.min(7, nextStep));
      if (clamped === step) return;
      if (step >= 6 || clamped >= 6) {
        ideTimeline.reset();
        clearExecution();
      }
      setStep(clamped);
      setVisitedSteps((prev) => {
        const next = new Set(prev);
        next.add(clamped);
        return next;
      });
      if (onStepVisited) onStepVisited(clamped);
    },
    [step, ideTimeline, clearExecution, onStepVisited],
  );

  const handleIdeRun = useCallback(async () => {
    const res = await executeCode({
      code: currentCode,
      input: activeMode === "challenge" ? challengeInput : "",
      mode: activeMode,
    });
    const recorded = res?.events || [];
    ideTimeline.startPlaybackFromBeginning(recorded.length);
  }, [executeCode, currentCode, activeMode, challengeInput, ideTimeline]);

  const handleIdeSubmit = useCallback(async () => {
    const report = await submitChallenge({ code: challengeCode });
    if (report?.results?.some((r) => !r.passed)) setFailedSubmits((n) => n + 1);
    const firstTraceLen =
      (report?.results?.find((r) => !r.passed) || report?.results?.[0])?.events
        ?.length || 0;
    ideTimeline.startPlaybackFromBeginning(firstTraceLen);
    if (report?.summaryDiagnostics?.length && onRecordDiagnostics) {
      onRecordDiagnostics(
        report.summaryDiagnostics.map((d) => ({
          code: d.code,
          title: d.titleAr,
          detail: d.detailAr,
        })),
      );
    }
  }, [submitChallenge, challengeCode, ideTimeline, onRecordDiagnostics]);

  const handleResetCode = useCallback(() => {
    ideTimeline.reset();
    clearExecution();
    if (activeMode === "walkthrough") {
      setWalkthroughCode(GUIDED_WALKTHROUGH_TASK.starterCode);
    } else {
      setChallengeCode(BALANCED_BRACKETS_TASK.starterCode);
      setChallengeInput(BALANCED_BRACKETS_TASK.defaultInput);
      setFailedSubmits(0);
    }
  }, [activeMode, ideTimeline, clearExecution]);

  const handleInspectTestResult = useCallback(
    (testResult) => {
      inspectTestResult(testResult);
      ideTimeline.startPlaybackFromBeginning(testResult?.events?.length || 0);
    },
    [inspectTestResult, ideTimeline],
  );

  // Interactive Stack Sandbox actions
  const tryPush = (customVal) => {
    const raw = customVal !== undefined ? String(customVal) : pushInput.trim();
    if (!raw) return;
    const val = /^-?\d+$/.test(raw) ? Number(raw) : raw;
    const nextStack = [...demoStack, val];
    const nextStep = demoStepCount + 1;
    setDemoStack(nextStack);
    setDemoStepCount(nextStep);
    setDemoLastEvent({
      step: nextStep,
      op: "push",
      value: val,
      stack: nextStack,
      result: null,
    });
    if (customVal === undefined && /^-?\d+$/.test(raw)) {
      setPushInput(String(Number(raw) + 10));
    }
  };

  const tryPop = () => {
    const nextStep = demoStepCount + 1;
    setDemoStepCount(nextStep);
    if (demoStack.length === 0) {
      setDemoLastEvent({
        step: nextStep,
        op: "pop",
        value: null,
        stack: [],
        result: null,
        error: "Stack Underflow: cannot call pop() on an empty stack.",
      });
      return;
    }
    const popped = demoStack[demoStack.length - 1];
    const nextStack = demoStack.slice(0, -1);
    setDemoStack(nextStack);
    setDemoLastEvent({
      step: nextStep,
      op: "pop",
      value: popped,
      stack: nextStack,
      result: popped,
    });
  };

  const tryPeek = () => {
    const nextStep = demoStepCount + 1;
    setDemoStepCount(nextStep);
    if (demoStack.length === 0) {
      setDemoLastEvent({
        step: nextStep,
        op: "peek",
        value: null,
        stack: [],
        result: null,
        error: "Stack Underflow: cannot call peek() on an empty stack.",
      });
      return;
    }
    const top = demoStack[demoStack.length - 1];
    setDemoLastEvent({
      step: nextStep,
      op: "peek",
      value: top,
      stack: [...demoStack],
      result: top,
    });
  };

  const tryIsEmpty = () => {
    const nextStep = demoStepCount + 1;
    setDemoStepCount(nextStep);
    setDemoLastEvent({
      step: nextStep,
      op: "is_empty",
      value: null,
      stack: [...demoStack],
      result: demoStack.length === 0,
    });
  };

  const resetDemo = () => {
    setDemoStack([10, 20]);
    setDemoStepCount(0);
    setDemoLastEvent(null);
  };

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;
  const busy = isRunning || isSubmitting;

  const activeAiEvent =
    lessonId === "stack"
      ? step >= 6
        ? ideTimeline.currentEvent
        : demoLastEvent
      : lessonId === "binary-search"
        ? bsTimeline.currentEvent
        : cpuTimeline.currentEvent;

  const activeDiagnostics =
    submissionReport?.summaryDiagnostics || singleEvaluation?.diagnostics || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Study Top Bar */}
      <div className="lab-header-strip">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            onClick={onBackToExplore}
          >
            <BackIcon size={14} />
            <span>{isAr ? "الدروس" : "Lessons"}</span>
          </button>

          <strong style={{ fontSize: "0.94rem" }}>
            {lessonId === "stack"
              ? isAr
                ? "درس المكدس (Stack)"
                : "Stack Lesson"
              : lessonId === "binary-search"
                ? isAr
                  ? "درس البحث الثنائي (Binary Search)"
                  : "Binary Search Lesson"
                : isAr
                  ? "درس جدولة المعالج (CPU Scheduling)"
                  : "CPU Scheduling Lesson"}
          </strong>

          {lessonId === "stack" && (
            <div className="lab-stage-tabs" role="tablist">
              {STACK_STEPS.map((st) => {
                const isActive = step === st.id;
                const isDone = visitedSteps.has(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`stage-tab ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""}`}
                    onClick={() => goToStep(st.id)}
                  >
                    <span className="stage-tab-num">{st.id}</span>
                    <span>
                      {isAr
                        ? st.ar.replace(/^\d+\.\s*/, "")
                        : st.en.replace(/^\d+\.\s*/, "")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          {lessonId === "stack" && step >= 6 && (
            <span
              className={`badge ${runtimeStatus === "ready" ? "badge--push" : "badge--brand"}`}
            >
              {(isRunning || isSubmitting || runtimeStatus === "loading") && (
                <Loader2 size={12} className="spin-icon" />
              )}
              <span>
                {runtimeStatus === "ready"
                  ? isAr
                    ? "Python جاهز"
                    : "Python Ready"
                  : isAr
                    ? "تهيئة Python..."
                    : "Loading Python..."}
              </span>
            </span>
          )}

          {/* <button
            type="button"
            className="btn btn--sm"
            onClick={() => setAiOpen(true)}
          >
            <Bot size={14} />
            <span>{isAr ? "اسأل سيمو" : "Ask Simo"}</span>
          </button> */}

          <button
            type="button"
            className="btn btn--sm btn--signal"
            onClick={onGoToAiLab}
          >
            <Sparkles size={14} />
            <span>{isAr ? "اختبر نفسك في المختبر" : "Test in AI Lab"}</span>
          </button>
        </div>
      </div>

      {runtimeError && lessonId === "stack" && (
        <div className="alert-box alert-box--error">
          <AlertTriangle size={16} />
          <span>{runtimeError}</span>
        </div>
      )}

      {/* =====================================================================
          STACK LESSON — 6 Simple Arabic Steps + English CS Terms
          ===================================================================== */}
      {lessonId === "stack" && step === 5 && (
        <StackInternals
          lang={lang}
          onPrevStep={() => goToStep(4)}
          onNextStep={() => goToStep(6)}
        />
      )}
      {lessonId === "stack" && step !== 5 && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? `الخطوة ${step} من 7` : `Step ${step} of 7`}{" "}
              </strong>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  className="btn btn--sm"
                  disabled={step <= 1}
                  onClick={() => goToStep(step - 1)}
                >
                  <BackIcon size={13} />
                  <span>{isAr ? "السابق" : "Prev"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  disabled={step >= 7}
                  onClick={() => goToStep(step + 1)}
                >
                  <span>{isAr ? "التالي" : "Next"}</span>
                  <NextIcon size={13} />
                </button>
              </div>
            </div>

            <div className="lab-pane-body">
              {step === 1 && (
                <>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <SimoOwl mood="idle" size={42} />
                    <div>
                      <h2 style={{ margin: 0, fontSize: "1.24rem" }}>
                        {isAr ? "1. ما هو الـ " : "1. What is a "}
                        <CodeToken tone="brand">Stack</CodeToken>
                        {isAr ? "؟" : "?"}
                      </h2>
                    </div>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.94rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.75,
                    }}
                  >
                    {isAr ? (
                      <>
                        تخيّل كومة أطباق فوق بعضها: عندما تضع طبقاً جديداً تضعه
                        في الأعلى، وعندما تأخذ طبقاً تأخذ الطبق العلوي أولاً.
                        هذا بالضبط هو الـ{" "}
                        <CodeToken tone="brand">Stack</CodeToken>! كل إضافة أو
                        حذف يحدث من طرف واحد فقط اسمه{" "}
                        <CodeToken tone="signal">Top</CodeToken>، وهذه القاعدة
                        تُسمى <CodeToken>LIFO</CodeToken> (آخر من يدخل هو أول من
                        يخرج).
                      </>
                    ) : (
                      <>
                        Think of a stack of plates: you place new plates on top
                        and take the top plate first. That is a{" "}
                        <CodeToken tone="brand">Stack</CodeToken> following{" "}
                        <CodeToken>LIFO</CodeToken> (Last In, First Out) at{" "}
                        <CodeToken tone="signal">Top</CodeToken>.
                      </>
                    )}
                  </p>

                  <div
                    className="card card--padded"
                    style={{
                      background: "var(--bg-subtle)",
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <strong style={{ fontSize: "0.86rem" }}>
                      {isAr ? "شاهده وجرّبه الآن:" : "See and try it now:"}
                    </strong>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn--sm btn--push"
                        onClick={() => tryPush(30)}
                      >
                        <ArrowDown size={14} />
                        <bdi dir="ltr" className="font-mono">
                          push(30)
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--pop"
                        onClick={tryPop}
                      >
                        <ArrowUp size={14} />
                        <bdi dir="ltr" className="font-mono">
                          pop()
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        onClick={resetDemo}
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? "إعادة" : "Reset"}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <SimoOwl mood="predict" size={42} />
                    <h2 style={{ margin: 0, fontSize: "1.24rem" }}>
                      {isAr ? "2. الإضافة عبر " : "2. Adding via "}
                      <CodeToken tone="brand">push(value)</CodeToken>
                    </h2>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.94rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.75,
                    }}
                  >
                    {isAr ? (
                      <>
                        دالة <CodeToken tone="brand">push(value)</CodeToken> تضع
                        عنصراً جديداً فوق جميع العناصر الموجودة، فيتحرك مؤشر{" "}
                        <CodeToken tone="signal">Top</CodeToken> خطوة للأعلى
                        ليُشير إلى العنصر الجديد. لا يمكنك أبداً الإضافة في
                        الأسفل أو المنتصف!
                      </>
                    ) : (
                      <>
                        <CodeToken tone="brand">push(value)</CodeToken> places a
                        new value directly on top, moving the{" "}
                        <CodeToken tone="signal">Top</CodeToken> pointer up by
                        one slot.
                      </>
                    )}
                  </p>

                  <div
                    className="card card--padded"
                    style={{
                      background: "var(--bg-subtle)",
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <strong style={{ fontSize: "0.86rem" }}>
                      {isAr
                        ? "اكتب أي رقم أو كلمة وجرّب push:"
                        : "Type any value and push it:"}
                    </strong>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="text"
                        className="input-field input-field--mono"
                        style={{ width: 92 }}
                        value={pushInput}
                        onChange={(e) => setPushInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn--sm btn--push"
                        onClick={() => tryPush()}
                      >
                        <ArrowDown size={14} />
                        <bdi dir="ltr" className="font-mono">
                          push({pushInput || "30"})
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        onClick={resetDemo}
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? "إعادة" : "Reset"}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <SimoOwl mood="diagnose" size={42} />
                    <h2 style={{ margin: 0, fontSize: "1.24rem" }}>
                      {isAr ? "3. الحذف عبر " : "3. Removing via "}
                      <CodeToken tone="signal">pop()</CodeToken>
                    </h2>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.94rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.75,
                    }}
                  >
                    {isAr ? (
                      <>
                        دالة <CodeToken tone="signal">pop()</CodeToken> تحذف
                        العنصر الموجود في <CodeToken>Top</CodeToken> وتُرجع
                        قيمته. لكن انتبه: إذا كان الـ{" "}
                        <CodeToken>Stack</CodeToken> فارغاً تماماً واستدعيت{" "}
                        <CodeToken>pop()</CodeToken> سيحدث خطأ اسمه{" "}
                        <CodeToken tone="signal">Stack Underflow</CodeToken>!
                      </>
                    ) : (
                      <>
                        <CodeToken tone="signal">pop()</CodeToken> removes and
                        returns the <CodeToken>Top</CodeToken> element. Calling
                        it when empty raises{" "}
                        <CodeToken tone="signal">Stack Underflow</CodeToken>.
                      </>
                    )}
                  </p>

                  <div
                    className="card card--padded"
                    style={{
                      background: "var(--bg-subtle)",
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <strong style={{ fontSize: "0.86rem" }}>
                      {isAr
                        ? "جرّب تفريغ الـ Stack بالضغط على pop() مرتين ثم مرة ثالثة!"
                        : "Try popping until empty, then pop once more!"}
                    </strong>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn--sm btn--pop"
                        onClick={tryPop}
                      >
                        <ArrowUp size={14} />
                        <bdi dir="ltr" className="font-mono">
                          pop()
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--push"
                        onClick={() => tryPush(40)}
                      >
                        <ArrowDown size={14} />
                        <bdi dir="ltr" className="font-mono">
                          push(40)
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        onClick={resetDemo}
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? "إعادة" : "Reset"}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {step === 4 && (
                <>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <SimoOwl mood="verified" size={42} />
                    <h2 style={{ margin: 0, fontSize: "1.24rem" }}>
                      {isAr ? "4. الفحص الآمن: " : "4. Safe Inspection: "}
                      <CodeToken tone="brand">peek()</CodeToken> &amp;{" "}
                      <CodeToken>is_empty()</CodeToken>
                    </h2>
                  </div>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.94rem",
                      color: "var(--ink-secondary)",
                      lineHeight: 1.75,
                    }}
                  >
                    {isAr ? (
                      <>
                        قبل أن تحذف بـ <CodeToken>pop()</CodeToken>، اسأل أولاً{" "}
                        <CodeToken>is_empty()</CodeToken> هل الـ{" "}
                        <CodeToken>Stack</CodeToken> فارغ؟ وإذا أردت فقط معرفة
                        قيمة <CodeToken>Top</CodeToken> دون حذفها استخدم{" "}
                        <CodeToken tone="brand">peek()</CodeToken>.
                      </>
                    ) : (
                      <>
                        Before calling <CodeToken>pop()</CodeToken>, check{" "}
                        <CodeToken>is_empty()</CodeToken>. To read{" "}
                        <CodeToken>Top</CodeToken> without removing it, use{" "}
                        <CodeToken tone="brand">peek()</CodeToken>.
                      </>
                    )}
                  </p>

                  <div
                    className="card card--padded"
                    style={{
                      background: "var(--bg-subtle)",
                      padding: 14,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn--sm btn--peek"
                        onClick={tryPeek}
                      >
                        <Eye size={14} />
                        <bdi dir="ltr" className="font-mono">
                          peek()
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--check"
                        onClick={tryIsEmpty}
                      >
                        <CheckCircle2 size={14} />
                        <bdi dir="ltr" className="font-mono">
                          is_empty()
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--push"
                        onClick={() => tryPush(50)}
                      >
                        <ArrowDown size={14} />
                        <bdi dir="ltr" className="font-mono">
                          push(50)
                        </bdi>
                      </button>
                      <button
                        type="button"
                        className="btn btn--sm btn--pop"
                        onClick={tryPop}
                      >
                        <ArrowUp size={14} />
                        <bdi dir="ltr" className="font-mono">
                          pop()
                        </bdi>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="disclosure-toggle"
                    onClick={() => setShowRefCode((v) => !v)}
                  >
                    <span>
                      {isAr
                        ? "عرض الكود المرجعي في Python"
                        : "Show Python Reference Code"}
                    </span>
                    {showRefCode ? (
                      <ChevronUp size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>

                  {showRefCode && (
                    <pre
                      dir="ltr"
                      className="font-mono"
                      style={{
                        margin: 0,
                        padding: "10px 12px",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid var(--border-subtle)",
                        background: "var(--bg-ide)",
                        fontSize: "0.78rem",
                        overflowX: "auto",
                      }}
                    >
                      {REFERENCE_STACK_PY}
                    </pre>
                  )}
                </>
              )}

              {(step === 6 || step === 7) && (
                <>
                  {step === 6 ? (
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.88rem",
                        color: "var(--ink-secondary)",
                      }}
                    >
                      {isAr
                        ? "شغّل هذا المثال في Python وشاهد كيف يتظلل كل سطر مع حركة الـ Stack على اليسار."
                        : "Run this Python walkthrough to watch line highlights sync with the Stack."}
                    </p>
                  ) : (
                    <CodeTask
                      inputValue={challengeInput}
                      onChangeInput={setChallengeInput}
                      singleEvaluation={singleEvaluation}
                      lang={lang}
                    />
                  )}

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn--sm btn--signal"
                        onClick={handleIdeRun}
                        disabled={busy}
                      >
                        {isRunning ? (
                          <Loader2 size={14} className="spin-icon" />
                        ) : (
                          <Play size={14} />
                        )}
                        <span>{isAr ? "تشغيل" : "Run"}</span>
                      </button>

                      {step === 7 && (
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          onClick={handleIdeSubmit}
                          disabled={busy}
                        >
                          {isSubmitting ? (
                            <Loader2 size={14} className="spin-icon" />
                          ) : (
                            <Send size={13} />
                          )}
                          <span>
                            {isAr ? "تقييم 7 اختبارات" : "Submit (7)"}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        onClick={handleResetCode}
                        disabled={busy}
                      >
                        <RotateCcw size={13} />
                        <span>{isAr ? "إعادة" : "Reset"}</span>
                      </button>
                      {activeMode === "challenge" && failedSubmits >= 2 && (
                        <button
                          type="button"
                          className="btn btn--sm btn--subtle"
                          onClick={() =>
                            setChallengeCode(
                              BALANCED_BRACKETS_TASK.solutionCode,
                            )
                          }
                        >
                          <span>{isAr ? "اعرض الحل" : "Show solution"}</span>
                        </button>
                      )}
                    </div>

                    <CodeToken>push, pop, peek, is_empty</CodeToken>
                  </div>

                  <CodeEditor
                    code={currentCode}
                    onChange={setCurrentCode}
                    activeLine={ideTimeline.activeLine}
                    errorLine={executionResult?.errorLine ?? null}
                    theme={theme}
                  />

                  <ConsoleOutput
                    executionResult={executionResult}
                    singleEvaluation={singleEvaluation}
                    submissionReport={submissionReport}
                    activeInputLabel={activeInputLabel}
                    onInspectTestResult={handleInspectTestResult}
                    isRunning={isRunning}
                    isSubmitting={isSubmitting}
                    activeMode={activeMode}
                    lang={lang}
                  />
                </>
              )}
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "الشكل الحي للـ Stack" : "Live Stack Visual"}
              </strong>
              {step === 7 && activeInputLabel !== "" && (
                <CodeToken tone="brand">
                  {JSON.stringify(activeInputLabel)}
                </CodeToken>
              )}
            </div>

            <div className="lab-pane-body">
              {step <= 4 ? (
                <>
                  <StackView
                    stack={demoStack}
                    currentEvent={demoLastEvent}
                    currentStep={demoStepCount}
                    totalSteps={demoStepCount}
                    hasExecuted={true}
                    lang={lang}
                  />
                  <StepExplanation
                    currentEvent={demoLastEvent}
                    hasExecuted={true}
                    lang={lang}
                    stack={demoStack}
                  />
                </>
              ) : (
                <>
                  <StackView
                    stack={ideTimeline.currentStack}
                    currentEvent={ideTimeline.currentEvent}
                    currentStep={ideTimeline.currentStep}
                    totalSteps={ideTimeline.totalSteps}
                    hasExecuted={Boolean(executionResult)}
                    lang={lang}
                  />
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
                  <StepExplanation
                    currentEvent={ideTimeline.currentEvent}
                    hasExecuted={Boolean(executionResult)}
                    lang={lang}
                    stack={ideTimeline.currentStack}
                  />
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* BINARY SEARCH STUDY */}
      {lessonId === "binary-search" && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "كيف يعمل Binary Search؟" : "How Binary Search Works"}
              </strong>
              <CodeToken tone="brand">O(log n)</CodeToken>
            </div>
            <div className="lab-pane-body">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <SimoOwl mood="idle" size={40} />
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.92rem",
                    color: "var(--ink-secondary)",
                  }}
                >
                  {isAr ? (
                    <>
                      بدلاً من فحص كل العناصر واحداً تلو الآخر، يقسّم{" "}
                      <CodeToken tone="brand">Binary Search</CodeToken> المصفوفة
                      المرتبة من المنتصف <CodeToken>mid</CodeToken> ويستبعد نصف
                      العناصر في كل خطوة!
                    </>
                  ) : (
                    <>
                      <CodeToken tone="brand">Binary Search</CodeToken> checks
                      the midpoint <CodeToken>mid</CodeToken> of a sorted array
                      and eliminates half of the remaining items each step.
                    </>
                  )}
                </p>
              </div>

              <div className="two-col-grid">
                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                    {isAr ? "جرّب أرقاماً من اختيارك:" : "Custom Array:"}
                  </label>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={bsInputText}
                    onChange={(e) => {
                      setBsInputText(e.target.value);
                      bsTimeline.reset();
                    }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                    {isAr ? "الرقم المطلوب (Target):" : "Target:"}
                  </label>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={bsTarget}
                    onChange={(e) => {
                      setBsTarget(e.target.value);
                      bsTimeline.reset();
                    }}
                  />
                </div>
              </div>

              {!bsParsed.ok && (
                <div className="alert-box alert-box--error">
                  <AlertTriangle size={15} />
                  <span>{isAr ? bsParsed.errorAr : bsParsed.errorEn}</span>
                </div>
              )}
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "التتبّع المرئي (L / MID / H)" : "Live Search Stage"}
              </strong>
              <span className="badge badge--mono">
                Comparisons:{" "}
                {bsTimeline.currentEvent?.metrics?.comparisons ?? 0}
              </span>
            </div>
            <div className="lab-pane-body">
              <SceneRenderer
                componentType="binary-search"
                currentStepData={bsTimeline.currentEvent}
                currentStep={bsTimeline.currentStep}
                totalSteps={bsTimeline.totalSteps}
                lang={lang}
                fallbackState={{
                  array: bsSim.sortedArray,
                  target: Number(bsTarget) || BINARY_SEARCH_DEFAULT.target,
                }}
              />
              <TimelineControls
                currentStep={bsTimeline.currentStep}
                totalSteps={bsTimeline.totalSteps}
                isPlaying={bsTimeline.isPlaying}
                speed={bsTimeline.speed}
                onTogglePlay={bsTimeline.togglePlay}
                onNext={bsTimeline.nextStep}
                onPrev={bsTimeline.prevStep}
                onReset={bsTimeline.reset}
                onChangeSpeed={bsTimeline.setSpeed}
                onGoToStep={bsTimeline.goToStep}
                lang={lang}
              />
              <StepExplanation
                currentEvent={bsTimeline.currentEvent}
                hasExecuted={true}
                lang={lang}
              />
            </div>
          </div>
        </section>
      )}

      {/* CPU SCHEDULING STUDY */}
      {lessonId === "cpu-scheduling" && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "جدولة المعالج: FCFS و Round Robin" : "CPU Scheduling"}
              </strong>
              <CodeToken tone="signal">Ready Queue</CodeToken>
            </div>
            <div className="lab-pane-body">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <SimoOwl mood="idle" size={40} />
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.92rem",
                    color: "var(--ink-secondary)",
                  }}
                >
                  {isAr ? (
                    <>
                      في <CodeToken>FCFS</CodeToken> تنتظر كل عملية حتى تنهي
                      التي قبلها وقتها كاملاً، أما في{" "}
                      <CodeToken tone="signal">Round Robin</CodeToken> فيعطي
                      المعالج كل عملية شريحة وقت متساوية (
                      <CodeToken>Time Quantum</CodeToken>).
                    </>
                  ) : (
                    <>
                      <CodeToken>FCFS</CodeToken> finishes each process before
                      switching, while{" "}
                      <CodeToken tone="signal">Round Robin</CodeToken> rotates
                      processes every <CodeToken>Time Quantum</CodeToken>.
                    </>
                  )}
                </p>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div className="segmented-control">
                  <button
                    type="button"
                    className={`segmented-btn ${cpuAlgo === "fcfs" ? "is-active" : ""}`}
                    onClick={() => {
                      setCpuAlgo("fcfs");
                      cpuTimeline.reset();
                    }}
                  >
                    FCFS
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${cpuAlgo === "rr" ? "is-active" : ""}`}
                    onClick={() => {
                      setCpuAlgo("rr");
                      cpuTimeline.reset();
                    }}
                  >
                    Round Robin
                  </button>
                </div>

                {cpuAlgo === "rr" && (
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: "0.84rem",
                      fontWeight: 600,
                    }}
                  >
                    <span>Quantum:</span>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      className="input-field input-field--mono"
                      style={{ width: 64 }}
                      value={cpuQuantum}
                      onChange={(e) => {
                        setCpuQuantum(Number(e.target.value) || 2);
                        cpuTimeline.reset();
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "مراقبة المعالج ومخطط Gantt" : "CPU & Gantt Timeline"}
              </strong>
              <span className="badge badge--mono">
                {cpuAlgo === "fcfs" ? "FCFS" : `RR (q=${cpuQuantum})`}
              </span>
            </div>
            <div className="lab-pane-body">
              <SceneRenderer
                componentType="cpu"
                currentStepData={cpuTimeline.currentEvent}
                currentStep={cpuTimeline.currentStep}
                totalSteps={cpuTimeline.totalSteps}
                lang={lang}
                fallbackState={{
                  processes: CPU_DEFAULT_PROCESSES,
                  totalBurst: cpuSim.totalBurst,
                  algorithmLabel:
                    cpuAlgo === "fcfs"
                      ? "FCFS"
                      : `Round Robin (q=${cpuQuantum})`,
                }}
              />
              <TimelineControls
                currentStep={cpuTimeline.currentStep}
                totalSteps={cpuTimeline.totalSteps}
                isPlaying={cpuTimeline.isPlaying}
                speed={cpuTimeline.speed}
                onTogglePlay={cpuTimeline.togglePlay}
                onNext={cpuTimeline.nextStep}
                onPrev={cpuTimeline.prevStep}
                onReset={cpuTimeline.reset}
                onChangeSpeed={cpuTimeline.setSpeed}
                onGoToStep={cpuTimeline.goToStep}
                lang={lang}
              />
              <StepExplanation
                currentEvent={cpuTimeline.currentEvent}
                hasExecuted={true}
                lang={lang}
              />
            </div>
          </div>
        </section>
      )}
      <SimoFab onClick={() => setAiOpen(true)} lang={lang} />
      <AiGuideDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        lessonId={lessonId}
        stage={step}
        currentEvent={activeAiEvent}
        lastDiagnostics={activeDiagnostics}
        lang={lang}
        onHintUsed={onHintUsed}
      />
    </div>
  );
}
