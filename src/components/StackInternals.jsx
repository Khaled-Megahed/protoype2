import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileCode2,
  Play,
  RotateCcw,
} from "lucide-react";
import { TimelineControls } from "./TimelineControls";
import { SimoOwl } from "./brand/SimoOwl";
import { CodeToken } from "./ui/CodeToken";
import { useTimeline } from "../hooks/useTimeline";
import {
  DEFAULT_PROGRAM,
  INTERNAL_CODE,
  START_STATE,
  STACK_CAPACITY,
  memoryAddress,
  programLineText,
  traceProgram,
} from "../engine/stackInternals";
import "../styles/stack-internals.css";

const MAX_PROGRAM_LINES = 7;
const PY_KEYWORDS = new Set([
  "def",
  "if",
  "elif",
  "else",
  "return",
  "raise",
  "None",
  "True",
  "False",
  "for",
  "in",
]);

function tokenize(line) {
  const out = [];
  const re = /(#.*$)|("[^"]*")|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;
  let m;
  while ((m = re.exec(line))) {
    let cls = "";
    if (m[1]) cls = "si-tok-comment";
    else if (m[2]) cls = "si-tok-string";
    else if (m[3]) cls = "si-tok-number";
    else if (m[4] && PY_KEYWORDS.has(m[4])) cls = "si-tok-keyword";
    out.push({ text: m[0], cls });
  }
  return out;
}

function CodeLines({ lines, activeLine, errorLine, results }) {
  return (
    <div className="si-code">
      {lines.map((text, idx) => {
        const n = idx + 1;
        const isError = errorLine === n;
        const isActive = activeLine === n || isError;
        const result = results?.[idx];
        return (
          <div
            key={n}
            className={`si-line ${isActive ? "is-active" : ""} ${isError ? "is-error" : ""}`}
          >
            <span className="si-glyph">
              {isActive && <span className="si-glyph-dot" />}
            </span>
            <span className="si-num">{n}</span>
            <span className="si-bar" />
            <span className="si-text">
              {tokenize(text).map((t, i) => (
                <span key={i} className={t.cls}>
                  {t.text}
                </span>
              ))}
            </span>
            {result && (
              <span
                className={`badge badge--mono ${result.error ? "badge--error" : "badge--brand"} si-result`}
              >
                → {result.value}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

const OP_BADGE = {
  push: { label: "PUSH", cls: "badge--push" },
  pop: { label: "POP", cls: "badge--pop" },
  peek: { label: "PEEK", cls: "badge--peek" },
  is_empty: { label: "IS_EMPTY", cls: "badge--check" },
};

export function StackInternals({
  lang = "ar",
  stepNumber = 5,
  totalLessonSteps = 7,
  onPrevStep,
  onNextStep,
}) {
  const isAr = lang === "ar";
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  const [program, setProgram] = useState(DEFAULT_PROGRAM);
  const [trace, setTrace] = useState({ events: [], results: [] });
  const timeline = useTimeline(trace.events);

  const ev = timeline.currentEvent;
  const hasRun = trace.events.length > 0;
  const snapshot = ev || START_STATE;

  const editProgram = (next) => {
    timeline.reset();
    setTrace({ events: [], results: [] });
    setProgram(next);
  };

  const handleRun = () => {
    const t = traceProgram(program);
    setTrace(t);
    timeline.startPlaybackFromBeginning(t.events.length);
  };

  const addLine = (op) => {
    if (program.length >= MAX_PROGRAM_LINES) return;
    const pushes = program.filter((o) => o.op === "push").length;
    editProgram([
      ...program,
      op === "push" ? { op, arg: 30 + pushes * 10 } : { op },
    ]);
  };

  // main.py lines: "s = Stack()" + the program
  const programLines = useMemo(
    () => ["s = Stack()  # [10, 20]", ...program.map(programLineText)],
    [program],
  );
  const programResults = useMemo(() => {
    const shown = [null];
    program.forEach((_, k) => {
      const r = trace.results[k];
      shown.push(r && timeline.currentStep >= r.atStep ? r : null);
    });
    return shown;
  }, [program, trace.results, timeline.currentStep]);

  const activeProgramLine = ev ? ev.progIndex + 2 : null;
  const fnLines = ev?.op ? INTERNAL_CODE[ev.op] : [];
  const fnActiveLine = ev && !ev.error ? ev.line : null;
  const fnErrorLine = ev?.error ? ev.line : null;

  const cells = [];
  for (let idx = STACK_CAPACITY - 1; idx >= 0; idx -= 1) {
    const val = snapshot.data[idx];
    const inStack = idx <= snapshot.top;
    let state = "is-free";
    if (ev && ev.hlCell === idx) state = "is-changing";
    else if (inStack && val != null)
      state = idx === snapshot.top ? "is-top" : "is-filled";
    else if (inStack) state = "is-cleared";
    cells.push({ idx, val, inStack, state });
  }

  const stackStr = `[${snapshot.data
    .slice(0, snapshot.top + 1)
    .map((v) => (v == null ? "None" : v))
    .join(", ")}]`;

  const opBadge = ev?.error
    ? { label: "ERROR", cls: "badge--error" }
    : ev?.op
      ? OP_BADGE[ev.op]
      : { label: "READY", cls: "" };

  const explainTitle =
    ev?.code || (hasRun ? "Start" : isAr ? "جاهز للتشغيل" : "Ready to Execute");
  const explainBody = ev
    ? isAr
      ? ev.textAr
      : ev.textEn
    : hasRun
      ? isAr
        ? "الـ Stack يبدأ بـ [10, 20] في الخانتين [0] و [1]. استخدم أزرار التحكم لتشاهد كل خطوة."
        : "The stack starts as [10, 20] in cells [0] and [1]. Use the controls to step through."
      : isAr
        ? "اضغط «تشغيل» لتتبّع البرنامج سطراً سطراً داخل الدالة وفي الذاكرة."
        : "Press Run to trace the program inside each function and in memory.";

  return (
    <section className="unified-lab-bench">
      {/* ===================== Code pane ===================== */}
      <div className="lab-pane lab-pane--left">
        <div className="lab-pane-bar">
          <strong style={{ fontSize: "0.86rem" }}>
            {isAr
              ? `الخطوة ${stepNumber} من ${totalLessonSteps}`
              : `Step ${stepNumber} of ${totalLessonSteps}`}
          </strong>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="btn btn--sm" onClick={onPrevStep}>
              <BackIcon size={13} />
              <span>{isAr ? "السابق" : "Prev"}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={onNextStep}
            >
              <span>{isAr ? "التالي" : "Next"}</span>
              <NextIcon size={13} />
            </button>
          </div>
        </div>

        <div className="lab-pane-body">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <SimoOwl mood="idle" size={42} />
            <h2 style={{ margin: 0, fontSize: "1.24rem" }}>
              {isAr ? `${stepNumber}. الـ ` : `${stepNumber}. Inside the `}
              <CodeToken tone="brand">Stack</CodeToken>
              {isAr ? " من الداخل" : ""}
            </h2>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: "0.88rem",
              color: "var(--ink-secondary)",
              lineHeight: 1.75,
            }}
          >
            {isAr
              ? "اكتب برنامجاً صغيراً ثم اضغط «تشغيل». ستشاهد السطر الذي كتبته، والسطر الذي يُنفَّذ داخل الدالة، وخانات الذاكرة، كلها تتحرك معاً خطوة بخطوة."
              : "Build a small program and press Run. Your line, the line inside the function, and the memory cells all move together, one step at a time."}
          </p>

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
                onClick={handleRun}
              >
                <Play size={14} />
                <span>{isAr ? "تشغيل" : "Run"}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                onClick={() => editProgram(DEFAULT_PROGRAM)}
              >
                <RotateCcw size={13} />
                <span>{isAr ? "إعادة" : "Reset"}</span>
              </button>
            </div>
            <CodeToken>push, pop, peek, is_empty</CodeToken>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
              {isAr ? "أضف سطراً:" : "Add a line:"}
            </span>
            {["push", "pop", "peek", "is_empty"].map((op) => (
              <button
                key={op}
                type="button"
                className="btn btn--sm font-mono"
                dir="ltr"
                disabled={program.length >= MAX_PROGRAM_LINES}
                onClick={() => addLine(op)}
              >
                + {op}
              </button>
            ))}
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              disabled={program.length === 0}
              onClick={() => editProgram(program.slice(0, -1))}
            >
              {isAr ? "حذف آخر سطر" : "Remove last"}
            </button>
          </div>

          {/* main.py */}
          <div className="ide-editor-wrap si-editor" dir="ltr">
            <div className="ide-editor-topbar">
              <div className="si-topbar-title">
                <FileCode2
                  size={14}
                  style={{ color: "var(--brand-primary)" }}
                />
                <span>main.py</span>
                <span className="badge badge--mono badge--brand">Python 3</span>
              </div>
              {activeProgramLine && (
                <span className="badge badge--mono badge--peek">
                  Line {activeProgramLine}
                </span>
              )}
            </div>
            <CodeLines
              lines={programLines}
              activeLine={activeProgramLine}
              results={programResults}
            />
          </div>

          {/* stack.py — inside the function */}
          <div className="ide-editor-wrap si-editor" dir="ltr">
            <div className="ide-editor-topbar">
              <div className="si-topbar-title">
                <FileCode2
                  size={14}
                  style={{ color: "var(--brand-primary)" }}
                />
                <span>stack.py</span>
                <span className="badge badge--mono">
                  {ev?.op ? `Stack.${ev.op}()` : "Stack"}
                </span>
                <span
                  dir="rtl"
                  style={{
                    fontFamily: "inherit",
                    fontWeight: 500,
                    color: "var(--ink-muted)",
                  }}
                >
                  {isAr ? "داخل الدالة" : "inside the function"}
                </span>
              </div>
              {ev?.line > 0 && (
                <span
                  className={`badge badge--mono ${ev.error ? "badge--error" : "badge--peek"}`}
                >
                  Line {ev.line}
                </span>
              )}
            </div>
            {fnLines.length > 0 ? (
              <CodeLines
                lines={fnLines}
                activeLine={fnActiveLine}
                errorLine={fnErrorLine}
              />
            ) : (
              <div className="si-code-empty" dir={isAr ? "rtl" : "ltr"}>
                {isAr
                  ? "اضغط «تشغيل» لترى كود الدالة التي تُنفَّذ."
                  : "Press Run to see the function being executed."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================== Memory pane ===================== */}
      <div className="lab-pane lab-pane--right">
        <div className="lab-pane-bar">
          <strong style={{ fontSize: "0.86rem" }}>
            {isAr ? "الـ Stack في الذاكرة" : "Stack in Memory"}
          </strong>
          <span className="badge badge--mono">capacity = {STACK_CAPACITY}</span>
        </div>

        <div className="lab-pane-body">
          <div className="si-memory">
            <div className="si-memory-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span className={`badge badge--mono ${opBadge.cls}`}>
                  {opBadge.label}
                </span>
                <bdi
                  dir="ltr"
                  className="font-mono"
                  style={{ fontSize: "0.82rem", fontWeight: 700 }}
                >
                  {ev?.op
                    ? programLineText(
                        program[ev.progIndex] || { op: ev.op },
                      ).replace("s.", "")
                    : "Initial State"}
                </bdi>
              </div>
              <div dir="ltr" style={{ display: "flex", gap: 6 }}>
                <span
                  className={`badge badge--mono ${ev?.hlTop ? "si-chip-hot" : "badge--brand"}`}
                >
                  top = {snapshot.top}
                </span>
                {ev?.value != null && (
                  <span className="badge badge--mono badge--predict">
                    value = {ev.value}
                  </span>
                )}
              </div>
            </div>

            <div className="si-memory-cells" dir="ltr">
              {cells.map((c) => (
                <div key={c.idx} className="si-cell-row">
                  <span className="si-addr">{memoryAddress(c.idx)}</span>
                  <span className="si-addr">[{c.idx}]</span>
                  <div className={`si-cell ${c.state}`}>
                    {c.val == null ? (c.inStack ? "None" : "—") : c.val}
                  </div>
                  {c.idx === snapshot.top ? (
                    <span
                      className={`badge badge--mono si-top-tag ${ev?.hlTop ? "si-chip-hot" : "badge--brand"}`}
                    >
                      ◄ TOP
                    </span>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
              {snapshot.top === -1 && (
                <div className="si-empty-note">top = -1 → empty</div>
              )}
            </div>

            <div className="si-memory-foot" dir="ltr">
              <span>Stack (bottom → top):</span>
              <span className="font-mono">{stackStr}</span>
            </div>
          </div>

          <TimelineControls
            currentStep={timeline.currentStep}
            totalSteps={timeline.totalSteps}
            isPlaying={timeline.isPlaying}
            speed={timeline.speed}
            onTogglePlay={timeline.togglePlay}
            onNext={timeline.nextStep}
            onPrev={timeline.prevStep}
            onReset={timeline.reset}
            onChangeSpeed={timeline.setSpeed}
            onGoToStep={timeline.goToStep}
            lang={lang}
          />

          <div
            className={`alert-box ${ev?.error ? "alert-box--error" : "alert-box--info"}`}
            style={{ flexDirection: "column", gap: 6 }}
          >
            <div
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <SimoOwl mood={ev?.error ? "diagnose" : "idle"} size={28} />
                <strong
                  dir="ltr"
                  className="font-mono"
                  style={{ fontSize: "0.84rem" }}
                >
                  {explainTitle}
                </strong>
              </div>
              {ev?.line > 0 && (
                <span className="badge badge--mono badge--brand">
                  line {ev.line}
                </span>
              )}
            </div>
            <p
              style={{
                margin: 0,
                fontSize: "0.84rem",
                color: "var(--ink-secondary)",
              }}
            >
              {explainBody}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
