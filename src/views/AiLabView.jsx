import { useCallback, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bot,
  CheckCircle2,
  Code2,
  Eye,
  HelpCircle,
  Loader2,
  Play,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import { AiGuideDrawer } from "../components/AiGuideDrawer";
import { CodeEditor } from "../components/CodeEditor";
import { CodeTask } from "../components/CodeTask";
import { ConsoleOutput } from "../components/ConsoleOutput";
import { PredictionCheckpointCard } from "../components/PredictionCheckpointCard";
import { StackView } from "../components/StackView";
import { StepExplanation } from "../components/StepExplanation";
import { TimelineControls } from "../components/TimelineControls";
import { SimoOwl } from "../components/brand/SimoOwl";
import { CodeToken } from "../components/ui/CodeToken";
import { STACK_PREDICT_CHECKPOINTS } from "../engine/simulations";
import { useExecution } from "../hooks/useExecution";
import { useTimeline } from "../hooks/useTimeline";
import { BALANCED_BRACKETS_TASK } from "../tasks/balancedBrackets";
import { SimoFab } from "../components/SimoFab";

const VISUAL_TASKS = [
  {
    id: "viz-1",
    start: [10, 20],
    target: [10, 35, 50],
    titleAr: "حوّل الـ Stack من [10, 20] إلى [10, 35, 50] باستخدام pop و push",
    titleEn: "Transform Stack from [10, 20] to [10, 35, 50] using pop and push",
    hintAr: "تحتاج أولاً لإزالة 20 بـ pop()، ثم إضافة 35 ثم 50 بـ push().",
    hintEn: "Pop 20 first, then push 35 and push 50.",
  },
  {
    id: "viz-2",
    start: [5, 15, 25],
    target: [5],
    titleAr: "فرّغ القيم العلوية حتى يبقى العنصر [5] فقط في القاع",
    titleEn: "Pop top elements until only [5] remains at the bottom",
    hintAr: "استدعِ pop() مرتين لإزالة 25 ثم 15.",
    hintEn: "Call pop() twice to remove 25 and 15.",
  },
];

export function AiLabView({
  lang = "ar",
  theme = "light",
  onRecordPrediction,
  onRecordDiagnostics,
  onHintUsed,
}) {
  const isAr = lang === "ar";
  const [labTab, setLabTab] = useState("questions"); // 'questions' | 'visual' | 'code'
  const [aiOpen, setAiOpen] = useState(false);

  // Tab 1: Questions Test state
  const [questionIdx, setQuestionIdx] = useState(0);

  // Tab 2: Interactive Visualization Test state
  const [vizIdx, setVizIdx] = useState(0);
  const currentVizTask = VISUAL_TASKS[vizIdx];
  const [vizStack, setVizStack] = useState(() => [...currentVizTask.start]);
  const [vizInput, setVizInput] = useState("35");
  const [vizEvent, setVizEvent] = useState(null);
  const [vizSteps, setVizSteps] = useState(0);
  const [vizCheck, setVizCheck] = useState(null); // null | 'pass' | 'fail'

  // Tab 3: Code Test (Balanced Brackets + Pyodide)
  const [challengeCode, setChallengeCode] = useState(
    BALANCED_BRACKETS_TASK.starterCode,
  );
  const [challengeInput, setChallengeInput] = useState(
    BALANCED_BRACKETS_TASK.defaultInput,
  );

  const {
    runtimeStatus,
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

  const selectVizTask = (idx) => {
    setVizIdx(idx);
    setVizStack([...VISUAL_TASKS[idx].start]);
    setVizEvent(null);
    setVizSteps(0);
    setVizCheck(null);
    setVizInput(idx === 0 ? "35" : "10");
  };

  const vizPush = () => {
    const raw = vizInput.trim();
    if (!raw) return;
    const val = /^-?\d+$/.test(raw) ? Number(raw) : raw;
    const next = [...vizStack, val];
    const nextStep = vizSteps + 1;
    setVizStack(next);
    setVizSteps(nextStep);
    setVizEvent({
      step: nextStep,
      op: "push",
      value: val,
      stack: next,
      result: null,
    });
    setVizCheck(null);
    if (val === 35) setVizInput("50");
  };

  const vizPop = () => {
    const nextStep = vizSteps + 1;
    setVizSteps(nextStep);
    setVizCheck(null);
    if (vizStack.length === 0) {
      setVizEvent({
        step: nextStep,
        op: "pop",
        value: null,
        stack: [],
        result: null,
        error: "Stack Underflow: cannot pop empty stack.",
      });
      return;
    }
    const popped = vizStack[vizStack.length - 1];
    const next = vizStack.slice(0, -1);
    setVizStack(next);
    setVizEvent({
      step: nextStep,
      op: "pop",
      value: popped,
      stack: next,
      result: popped,
    });
  };

  const verifyVizGoal = () => {
    const matched =
      vizStack.length === currentVizTask.target.length &&
      vizStack.every((v, i) => v === currentVizTask.target[i]);
    setVizCheck(matched ? "pass" : "fail");
    if (onRecordPrediction) {
      onRecordPrediction({
        checkpointId: currentVizTask.id,
        passed: matched,
        mistakeTag: matched ? null : "VISUAL_STACK_TARGET_MISMATCH",
        hintLevelUsed: 0,
      });
    }
  };

  const handleCodeRun = useCallback(async () => {
    const res = await executeCode({
      code: challengeCode,
      input: challengeInput,
      mode: "challenge",
    });
    ideTimeline.startPlaybackFromBeginning(res?.events?.length || 0);
  }, [executeCode, challengeCode, challengeInput, ideTimeline]);

  const handleCodeSubmit = useCallback(async () => {
    const report = await submitChallenge({ code: challengeCode });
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

  const handleInspectTestResult = useCallback(
    (testResult) => {
      inspectTestResult(testResult);
      ideTimeline.startPlaybackFromBeginning(testResult?.events?.length || 0);
    },
    [inspectTestResult, ideTimeline],
  );

  const busy = isRunning || isSubmitting;
  const activeDiagnostics =
    submissionReport?.summaryDiagnostics || singleEvaluation?.diagnostics || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {/* AI Lab Header Strip */}
      <div className="lab-header-strip">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <SimoOwl
            mood={
              vizCheck === "pass"
                ? "verified"
                : vizCheck === "fail"
                  ? "diagnose"
                  : "predict"
            }
            size={36}
          />
          <div>
            <strong style={{ fontSize: "0.96rem" }}>
              {isAr ? "المختبر الذكي — اختبارات سيمو" : "Simo AI Testing Lab"}
            </strong>
            <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)" }}>
              {isAr
                ? "اختبر فهمك في الأسئلة، الرسم التفاعلي، وكتابة الكود"
                : "Test your skills across Questions, Visual Tasks, and Python Code"}
            </div>
          </div>

          <div className="segmented-control" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={labTab === "questions"}
              className={`segmented-btn ${labTab === "questions" ? "is-active" : ""}`}
              onClick={() => setLabTab("questions")}
            >
              <HelpCircle size={13} />
              <span>{isAr ? "1. أسئلة" : "1. Questions"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={labTab === "visual"}
              className={`segmented-btn ${labTab === "visual" ? "is-active" : ""}`}
              onClick={() => setLabTab("visual")}
            >
              <Eye size={13} />
              <span>{isAr ? "2. اختبار الرسم" : "2. Visual Test"}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={labTab === "code"}
              className={`segmented-btn ${labTab === "code" ? "is-active" : ""}`}
              onClick={() => setLabTab("code")}
            >
              <Code2 size={13} />
              <span>{isAr ? "3. اختبار الكود" : "3. Code Test"}</span>
            </button>
          </div>
        </div>

        {/* <button type="button" className="btn btn--sm btn--primary" onClick={() => setAiOpen(true)}>
          <Bot size={14} />
          <span>{isAr ? 'تحدّث مع سيمو' : 'Ask Simo'}</span>
        </button> */}
      </div>

      {/* TAB 1: QUESTIONS TEST */}
      {labTab === "questions" && (
        <div className="two-col-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <strong style={{ fontSize: "0.94rem" }}>
                {isAr ? "اختبار الفهم السريع" : "Concept Diagnostic Questions"}
              </strong>
              <div className="segmented-control">
                {STACK_PREDICT_CHECKPOINTS.map((cp, idx) => (
                  <button
                    key={cp.id}
                    type="button"
                    className={`segmented-btn ${questionIdx === idx ? "is-active" : ""}`}
                    onClick={() => setQuestionIdx(idx)}
                  >
                    Q{idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <PredictionCheckpointCard
              key={STACK_PREDICT_CHECKPOINTS[questionIdx].id}
              checkpoint={STACK_PREDICT_CHECKPOINTS[questionIdx]}
              lang={lang}
              onRecordResult={onRecordPrediction}
            />
          </div>

          <div
            className="card card--padded"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              justifyContent: "center",
              alignItems: "center",
              textAlign: "center",
            }}
          >
            <SimoOwl mood="predict" size={64} />
            <h3 style={{ margin: 0, fontSize: "1.08rem" }}>
              {isAr
                ? "سيمو يقيس فهمك قبل الكشف"
                : "Simo checks your mental model"}
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: "0.86rem",
                color: "var(--ink-secondary)",
                maxWidth: "38ch",
              }}
            >
              {isAr
                ? "إذا أخطأت في سؤال، سيعطيك سيمو تلميحاً متدرجاً دون كشف الإجابة مباشرة، ويسجّل النتيجة في صفحة تقدّمك."
                : "Wrong answers trigger progressive hints without spoiling the solution, and update your Progress report."}
            </p>
            <button
              type="button"
              className="btn btn--sm btn--signal"
              onClick={() => setLabTab("visual")}
            >
              {isAr ? "انتقل لاختبار الرسم ←" : "Next: Visual Test →"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: VISUALIZATION TEST */}
      {labTab === "visual" && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr
                  ? "اختبار التتبّع المرئي مع سيمو"
                  : "Visual Stack Challenge"}
              </strong>
              <div className="segmented-control">
                {VISUAL_TASKS.map((tItem, idx) => (
                  <button
                    key={tItem.id}
                    type="button"
                    className={`segmented-btn ${vizIdx === idx ? "is-active" : ""}`}
                    onClick={() => selectVizTask(idx)}
                  >
                    T{idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="lab-pane-body">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <SimoOwl
                  mood={
                    vizCheck === "pass"
                      ? "verified"
                      : vizCheck === "fail"
                        ? "diagnose"
                        : "predict"
                  }
                  size={42}
                />
                <h3 style={{ margin: 0, fontSize: "1.04rem" }}>
                  {isAr ? currentVizTask.titleAr : currentVizTask.titleEn}
                </h3>
              </div>

              <div className="alert-box alert-box--info">
                <span>
                  {isAr ? "الهدف المطلوب:" : "Target State:"}{" "}
                  <CodeToken tone="brand">
                    [{currentVizTask.target.join(", ")}]
                  </CodeToken>
                </span>
              </div>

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
                  style={{ width: 82 }}
                  value={vizInput}
                  onChange={(e) => setVizInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn--sm btn--push"
                  onClick={vizPush}
                >
                  <ArrowDown size={14} />
                  <bdi dir="ltr" className="font-mono">
                    push({vizInput || "35"})
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--pop"
                  onClick={vizPop}
                >
                  <ArrowUp size={14} />
                  <bdi dir="ltr" className="font-mono">
                    pop()
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={() => selectVizTask(vizIdx)}
                >
                  <RotateCcw size={13} />
                  <span>{isAr ? "إعادة" : "Reset"}</span>
                </button>
              </div>

              <div>
                <button
                  type="button"
                  className="btn btn--signal"
                  onClick={verifyVizGoal}
                >
                  <CheckCircle2 size={15} />
                  <span>
                    {isAr ? "تحقق من الحالة النهائية" : "Verify Target Stack"}
                  </span>
                </button>
              </div>

              {vizCheck === "pass" && (
                <div className="alert-box alert-box--success">
                  <CheckCircle2 size={16} />
                  <span>
                    {isAr
                      ? "رائع! وصلت للـ Stack المطلوب بدقة."
                      : "Excellent! You reached the exact target Stack."}
                  </span>
                </div>
              )}

              {vizCheck === "fail" && (
                <div className="alert-box alert-box--warning">
                  <XCircle size={16} />
                  <div>
                    <strong>
                      {isAr ? "لم تصل للهدف بعد:" : "Not matching target yet:"}
                    </strong>{" "}
                    <span>
                      {isAr ? currentVizTask.hintAr : currentVizTask.hintEn}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "لوحة التنفيذ" : "Stack Execution Stage"}
              </strong>
              <CodeToken>Current: [{vizStack.join(", ")}]</CodeToken>
            </div>
            <div className="lab-pane-body">
              <StackView
                stack={vizStack}
                currentEvent={vizEvent}
                currentStep={vizSteps}
                totalSteps={vizSteps}
                hasExecuted={true}
                lang={lang}
              />
              <StepExplanation
                currentEvent={vizEvent}
                hasExecuted={true}
                lang={lang}
              />
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: PYTHON CODE TEST */}
      {labTab === "code" && (
        <section className="unified-lab-bench">
          <div className="lab-pane lab-pane--left">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "اختبار كتابة الكود (Python)" : "Python Coding Test"}
              </strong>
              <span
                className={`badge ${runtimeStatus === "ready" ? "badge--push" : "badge--brand"}`}
              >
                {runtimeStatus === "ready"
                  ? "Python Ready"
                  : "Loading Python..."}
              </span>
            </div>

            <div className="lab-pane-body">
              <CodeTask
                inputValue={challengeInput}
                onChangeInput={setChallengeInput}
                singleEvaluation={singleEvaluation}
                lang={lang}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn--sm btn--signal"
                    onClick={handleCodeRun}
                    disabled={busy}
                  >
                    {isRunning ? (
                      <Loader2 size={14} className="spin-icon" />
                    ) : (
                      <Play size={14} />
                    )}
                    <span>{isAr ? "تشغيل" : "Run"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    onClick={handleCodeSubmit}
                    disabled={busy}
                  >
                    {isSubmitting ? (
                      <Loader2 size={14} className="spin-icon" />
                    ) : (
                      <Send size={13} />
                    )}
                    <span>{isAr ? "تقييم 7 اختبارات" : "Submit (7)"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    disabled={busy}
                    onClick={() => {
                      ideTimeline.reset();
                      clearExecution();
                      setChallengeCode(BALANCED_BRACKETS_TASK.starterCode);
                      setChallengeInput(BALANCED_BRACKETS_TASK.defaultInput);
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>{isAr ? "إعادة" : "Reset"}</span>
                  </button>
                </div>
                <CodeToken>push, pop, peek, is_empty</CodeToken>
              </div>

              <CodeEditor
                code={challengeCode}
                onChange={setChallengeCode}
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
                activeMode="challenge"
                lang={lang}
              />
            </div>
          </div>

          <div className="lab-pane lab-pane--right">
            <div className="lab-pane-bar">
              <strong style={{ fontSize: "0.86rem" }}>
                {isAr ? "تتبّع الكود على الـ Stack" : "Code Trace on Stack"}
              </strong>
              {activeInputLabel !== "" && (
                <CodeToken tone="brand">
                  {JSON.stringify(activeInputLabel)}
                </CodeToken>
              )}
            </div>
            <div className="lab-pane-body">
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
              />
            </div>
          </div>
        </section>
      )}
      <SimoFab onClick={() => setAiOpen(true)} lang={lang} />
      <AiGuideDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        lessonId="stack"
        stage={labTab === "code" ? 6 : 2}
        currentEvent={labTab === "code" ? ideTimeline.currentEvent : vizEvent}
        lastDiagnostics={activeDiagnostics}
        lang={lang}
        onHintUsed={onHintUsed}
      />
    </div>
  );
}
