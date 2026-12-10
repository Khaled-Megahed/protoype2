import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Dices,
  Eye,
  FolderOpen,
  Layers,
  ListOrdered,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import { AiGuideDrawer } from "../components/AiGuideDrawer";
import { SceneRenderer } from "../components/SceneRenderer";
import { StepExplanation } from "../components/StepExplanation";
import { TimelineControls } from "../components/TimelineControls";
import { SimoOwl } from "../components/brand/SimoOwl";
import { CodeToken } from "../components/ui/CodeToken";
import {
  generateBinarySearchSteps,
  generateBubbleSortSteps,
  generateCpuSchedulingSteps,
  parseNumberList,
} from "../engine/simulations";
import { useTimeline } from "../hooks/useTimeline";
import { SimoFab } from "../components/SimoFab";

const COMPONENTS = [
  {
    id: "stack",
    icon: Layers,
    ar: "Stack",
    en: "Stack",
    time: "O(1)",
    space: "O(n)",
  },
  {
    id: "queue",
    icon: ListOrdered,
    ar: "Queue",
    en: "Queue",
    time: "O(1)",
    space: "O(n)",
  },
  {
    id: "array",
    icon: Search,
    ar: "Array (Search / Sort)",
    en: "Array",
    time: "O(log n) / O(n²)",
    space: "O(1)",
  },
  {
    id: "cpu",
    icon: Cpu,
    ar: "CPU Scheduler",
    en: "CPU Scheduler",
    time: "O(n)",
    space: "O(n)",
  },
];

const FREE_SPEEDS = [
  { val: 0.25, ar: "0.25x بطيء جداً", en: "0.25x Very Slow" },
  { val: 0.5, ar: "0.5x بطيء", en: "0.5x Slow" },
  { val: 1, ar: "1x عادي", en: "1x Normal" },
  { val: 2, ar: "2x سريع", en: "2x Fast" },
];

const STORAGE_KEY = "simular_saved_experiments_v2";

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function FreeWorkspaceView({
  lang = "ar",
  initialComponent = "stack",
  onSavedCountChange,
}) {
  const isAr = lang === "ar";
  const [placedType, setPlacedType] = useState(
    initialComponent === "bubble-sort" ? "array" : initialComponent || "stack",
  );
  const [freeSpeed, setFreeSpeed] = useState(1);

  // Live Interactive Stack & Queue State (Full Freedom!)
  const [liveStack, setLiveStack] = useState([10, 20]);
  const [stackInput, setStackInput] = useState("35");
  const [stackHistory, setStackHistory] = useState([]);
  const [stackCursor, setStackCursor] = useState(0); // 0..stackHistory.length

  const [liveQueue, setLiveQueue] = useState([12, 24]);
  const [queueInput, setQueueInput] = useState("36");
  const [queueHistory, setQueueHistory] = useState([]);
  const [queueCursor, setQueueCursor] = useState(0);
  const [queueHeadOffset, setQueueHeadOffset] = useState(0);

  // Simo AI Helper drawer in Free Space
  const [simoOpen, setSimoOpen] = useState(false);

  // Array & CPU custom inputs
  const [elementsInput, setElementsInput] = useState("24, 9, 17, 5, 13, 31");
  const [arrayAlgo, setArrayAlgo] = useState("binary-search");
  const [searchTarget, setSearchTarget] = useState("17");

  const [cpuProcesses, setCpuProcesses] = useState([
    { id: "P1", burst: 5 },
    { id: "P2", burst: 3 },
    { id: "P3", burst: 2 },
  ]);
  const [cpuAlgo, setCpuAlgo] = useState("rr");
  const [cpuQuantum, setCpuQuantum] = useState(2);

  // Saved Experiments drawer
  const [showSaved, setShowSaved] = useState(false);
  const [expName, setExpName] = useState("");
  const [savedList, setSavedList] = useState(() => loadSaved());

  // Stack Free Operations
  const recordStackOp = (op, value, nextStack, result, error = null) => {
    const entry = {
      step: stackHistory.length + 1,
      kind: "stack",
      op,
      value,
      stack: [...nextStack],
      result,
      error,
    };
    const nextHist = [...stackHistory, entry];
    setLiveStack(nextStack);
    setStackHistory(nextHist);
    setStackCursor(nextHist.length);
  };

  const handleStackPush = (customVal) => {
    const raw = customVal !== undefined ? String(customVal) : stackInput.trim();
    if (!raw) return;
    const tokens = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    let runningStack = [...liveStack];
    const addedEntries = [];
    tokens.forEach((tok, i) => {
      const val = /^-?\d+$/.test(tok) ? Number(tok) : tok;
      runningStack = [...runningStack, val];
      addedEntries.push({
        step: stackHistory.length + i + 1,
        kind: "stack",
        op: "push",
        value: val,
        stack: [...runningStack],
        result: null,
        error: null,
      });
    });

    const nextHist = [...stackHistory, ...addedEntries];
    setLiveStack(runningStack);
    setStackHistory(nextHist);
    setStackCursor(nextHist.length);

    if (
      customVal === undefined &&
      tokens.length === 1 &&
      /^-?\d+$/.test(tokens[0])
    ) {
      setStackInput(String(Number(tokens[0]) + 5));
    }
  };

  const handleStackPop = () => {
    if (liveStack.length === 0) {
      recordStackOp("pop", null, [], null, "Stack Underflow: empty stack.");
      return;
    }
    const popped = liveStack[liveStack.length - 1];
    recordStackOp("pop", popped, liveStack.slice(0, -1), popped);
  };

  const handleStackPeek = () => {
    if (liveStack.length === 0) {
      recordStackOp("peek", null, [], null, "Stack Underflow: empty stack.");
      return;
    }
    const top = liveStack[liveStack.length - 1];
    recordStackOp("peek", top, [...liveStack], top);
  };

  const handleStackIsEmpty = () => {
    recordStackOp("is_empty", null, [...liveStack], liveStack.length === 0);
  };

  const handleStackClear = () => {
    setLiveStack([]);
    setStackHistory([]);
    setStackCursor(0);
  };

  const handleStackRandom = () => {
    const rand = Math.floor(Math.random() * 90) + 10;
    handleStackPush(rand);
  };

  // Queue Free Operations
  const recordQueueOp = (
    op,
    value,
    nextQueue,
    result,
    error = null,
    headOffset = queueHeadOffset,
  ) => {
    const entry = {
      step: queueHistory.length + 1,
      kind: "queue",
      op,
      value,
      queue: [...nextQueue],
      headOffset,
      result,
      error,
    };
    const nextHist = [...queueHistory, entry];
    setLiveQueue(nextQueue);
    setQueueHistory(nextHist);
    setQueueCursor(nextHist.length);
  };

  const handleQueueEnqueue = (customVal) => {
    const raw = customVal !== undefined ? String(customVal) : queueInput.trim();
    if (!raw) return;
    const tokens = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    let runningQueue = [...liveQueue];
    const addedEntries = [];
    tokens.forEach((tok, i) => {
      const val = /^-?\d+$/.test(tok) ? Number(tok) : tok;
      runningQueue = [...runningQueue, val];
      addedEntries.push({
        step: queueHistory.length + i + 1,
        kind: "queue",
        op: "enqueue",
        value: val,
        queue: [...runningQueue],
        headOffset: queueHeadOffset,
        result: null,
        error: null,
      });
    });

    const nextHist = [...queueHistory, ...addedEntries];
    setLiveQueue(runningQueue);
    setQueueHistory(nextHist);
    setQueueCursor(nextHist.length);

    if (
      customVal === undefined &&
      tokens.length === 1 &&
      /^-?\d+$/.test(tokens[0])
    ) {
      setQueueInput(String(Number(tokens[0]) + 6));
    }
  };

  const handleQueueDequeue = () => {
    if (liveQueue.length === 0) {
      recordQueueOp("dequeue", null, [], null, "Queue Underflow: empty queue.");
      return;
    }
    const front = liveQueue[0];
    const nextOffset = queueHeadOffset + 1;
    setQueueHeadOffset(nextOffset);
    recordQueueOp(
      "dequeue",
      front,
      liveQueue.slice(1),
      front,
      null,
      nextOffset,
    );
  };

  const handleQueueFront = () => {
    if (liveQueue.length === 0) {
      recordQueueOp("front", null, [], null, "Queue Underflow: empty queue.");
      return;
    }
    recordQueueOp("front", liveQueue[0], [...liveQueue], liveQueue[0]);
  };

  const handleQueueIsEmpty = () => {
    recordQueueOp("is_empty", null, [...liveQueue], liveQueue.length === 0);
  };

  const handleQueueClear = () => {
    setLiveQueue([]);
    setQueueHistory([]);
    setQueueCursor(0);
    setQueueHeadOffset(0);
  };

  // Array & CPU timeline simulations
  const parsed = useMemo(() => parseNumberList(elementsInput), [elementsInput]);

  const timelineSim = useMemo(() => {
    if (placedType === "array") {
      if (!parsed.ok)
        return {
          rendererType: "binary-search",
          steps: [],
          fallback: { array: [] },
        };
      if (arrayAlgo === "binary-search") {
        const tgt = /^-?\d+$/.test(searchTarget.trim())
          ? Number(searchTarget.trim())
          : parsed.values[0];
        const res = generateBinarySearchSteps(parsed.values, tgt);
        return {
          rendererType: "binary-search",
          steps: res.steps,
          fallback: { array: res.sortedArray, target: tgt },
        };
      }
      const res = generateBubbleSortSteps(parsed.values);
      return {
        rendererType: "bubble-sort",
        steps: res.steps,
        fallback: { array: parsed.values },
      };
    }
    if (placedType === "cpu") {
      const res = generateCpuSchedulingSteps({
        algorithm: cpuAlgo,
        processes: cpuProcesses,
        quantum: cpuQuantum,
      });
      return {
        rendererType: "cpu",
        steps: res.steps,
        fallback: {
          processes: cpuProcesses,
          totalBurst: res.totalBurst,
          algorithmLabel:
            cpuAlgo === "fcfs" ? "FCFS" : `Round Robin (q=${cpuQuantum})`,
        },
      };
    }
    return { rendererType: "stack", steps: [], fallback: {} };
  }, [
    placedType,
    parsed,
    arrayAlgo,
    searchTarget,
    cpuAlgo,
    cpuProcesses,
    cpuQuantum,
  ]);

  const timeline = useTimeline(timelineSim.steps);

  const handleSpeedSelect = (val) => {
    setFreeSpeed(val);
    timeline.setSpeed(val);
  };

  // Active snapshots for Stack / Queue when scrubbing history
  const activeStackEvent =
    stackCursor > 0 ? stackHistory[stackCursor - 1] : null;
  const displayedStack = activeStackEvent ? activeStackEvent.stack : liveStack;

  const activeQueueEvent =
    queueCursor > 0 ? queueHistory[queueCursor - 1] : null;
  const displayedQueue = activeQueueEvent ? activeQueueEvent.queue : liveQueue;

  const handleSave = () => {
    const entry = {
      id: `free-${Date.now()}`,
      name:
        expName.trim() ||
        `${placedType.toUpperCase()} (${new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })})`,
      placedType,
      liveStack,
      liveQueue,
      elementsInput,
      arrayAlgo,
      searchTarget,
      cpuProcesses,
      cpuAlgo,
      cpuQuantum,
    };
    const next = [entry, ...savedList].slice(0, 8);
    setSavedList(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    setExpName("");
    if (onSavedCountChange) onSavedCountChange(next.length);
  };

  const handleLoad = (item) => {
    setPlacedType(item.placedType);
    if (item.liveStack) setLiveStack(item.liveStack);
    if (item.liveQueue) setLiveQueue(item.liveQueue);
    if (item.elementsInput) setElementsInput(item.elementsInput);
    if (item.arrayAlgo) setArrayAlgo(item.arrayAlgo);
    if (item.searchTarget) setSearchTarget(item.searchTarget);
    if (item.cpuProcesses) setCpuProcesses(item.cpuProcesses);
    if (item.cpuAlgo) setCpuAlgo(item.cpuAlgo);
    if (item.cpuQuantum) setCpuQuantum(item.cpuQuantum);
    setStackHistory([]);
    setStackCursor(0);
    setQueueHistory([]);
    setQueueCursor(0);
    setQueueHeadOffset(0);
    timeline.reset();
  };

  const handleDeleteSaved = (id) => {
    const next = savedList.filter((e) => e.id !== id);
    setSavedList(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    if (onSavedCountChange) onSavedCountChange(next.length);
  };

  const activeMeta = COMPONENTS.find((c) => c.id === placedType);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Component & Speed Bar */}
      <div className="ws-topbar">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <strong style={{ fontSize: "0.92rem" }}>
            {isAr ? "المساحة الحرة:" : "Free Space:"}
          </strong>
          {COMPONENTS.map((comp) => {
            const Icon = comp.icon;
            return (
              <button
                key={comp.id}
                type="button"
                className={`chip-btn ${placedType === comp.id ? "is-active" : ""}`}
                onClick={() => {
                  setPlacedType(comp.id);
                  timeline.reset();
                }}
              >
                <Icon size={14} />
                <span>{isAr ? comp.ar : comp.en}</span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <div
            className="segmented-control"
            aria-label="Simulation animation speed"
          >
            {FREE_SPEEDS.map((sp) => (
              <button
                key={sp.val}
                type="button"
                className={`segmented-btn ${freeSpeed === sp.val ? "is-active" : ""}`}
                onClick={() => handleSpeedSelect(sp.val)}
              >
                {isAr ? sp.ar : sp.en}
              </button>
            ))}
          </div>

          {/* <button
            type="button"
            className="btn btn--sm btn--signal"
            onClick={() => setSimoOpen(true)}
            style={{ gap: 6 }}
          >
            <SimoOwl mood="idle" size={22} />
            <span>{isAr ? 'اسأل سيمو' : 'Ask Simo'}</span>
          </button> */}

          <button
            type="button"
            className="disclosure-toggle"
            onClick={() => setShowSaved((v) => !v)}
          >
            <span>
              {isAr ? "المحفوظة" : "Saved"} ({savedList.length})
            </span>
            {showSaved ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {showSaved && (
        <div
          className="card card--padded"
          style={{
            padding: 14,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              type="text"
              className="input-field"
              style={{ maxWidth: 250 }}
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              placeholder={isAr ? "اسم التجربة للحفظ..." : "Experiment name..."}
            />
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={handleSave}
            >
              <Save size={14} />
              <span>{isAr ? "حفظ الحالية" : "Save Current"}</span>
            </button>
          </div>
          {savedList.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {savedList.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 8px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-subtle)",
                    fontSize: "0.78rem",
                  }}
                >
                  <span>{item.name}</span>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    style={{ padding: 2 }}
                    onClick={() => handleLoad(item)}
                  >
                    <FolderOpen size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    style={{ padding: 2, color: "var(--state-error)" }}
                    onClick={() => handleDeleteSaved(item.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Open Playground 2-Column Layout */}
      <div className="ws-two-col">
        {/* Main Live Visual Canvas */}
        <section className="card ws-canvas-card">
          {placedType === "stack" && (
            <>
              <SceneRenderer
                componentType="stack"
                currentStepData={activeStackEvent}
                currentStep={stackCursor}
                totalSteps={stackHistory.length}
                hasExecuted={true}
                lang={lang}
                animSpeed={freeSpeed}
                fallbackState={{ stack: displayedStack }}
              />
              <StepExplanation
                currentEvent={activeStackEvent}
                hasExecuted={true}
                lang={lang}
              />
              {stackHistory.length > 0 && (
                <div className="history-trail">
                  <span
                    style={{
                      fontSize: "0.76rem",
                      color: "var(--ink-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {isAr
                      ? "سجل الحركات (اضغط للرجوع):"
                      : "History (click to rewind):"}
                  </span>
                  {stackHistory.map((h, i) => (
                    <button
                      key={h.step}
                      type="button"
                      className={`chip-btn font-mono ${stackCursor === i + 1 ? "is-active" : ""}`}
                      style={{ padding: "3px 8px", fontSize: "0.74rem" }}
                      onClick={() => {
                        setStackCursor(i + 1);
                        setLiveStack([...h.stack]);
                      }}
                    >
                      {h.op}({h.value ?? ""})
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {placedType === "queue" && (
            <>
              <SceneRenderer
                componentType="queue"
                currentStepData={activeQueueEvent}
                currentStep={queueCursor}
                totalSteps={queueHistory.length}
                hasExecuted={true}
                lang={lang}
                animSpeed={freeSpeed}
                fallbackState={{
                  queue: displayedQueue,
                  headOffset: queueHeadOffset,
                }}
              />
              <StepExplanation
                currentEvent={activeQueueEvent}
                hasExecuted={true}
                lang={lang}
              />
              {queueHistory.length > 0 && (
                <div className="history-trail">
                  <span
                    style={{
                      fontSize: "0.76rem",
                      color: "var(--ink-muted)",
                      fontWeight: 600,
                    }}
                  >
                    {isAr ? "سجل الحركات:" : "History:"}
                  </span>
                  {queueHistory.map((h, i) => (
                    <button
                      key={h.step}
                      type="button"
                      className={`chip-btn font-mono ${queueCursor === i + 1 ? "is-active" : ""}`}
                      style={{ padding: "3px 8px", fontSize: "0.74rem" }}
                      onClick={() => {
                        setQueueCursor(i + 1);
                        setLiveQueue([...h.queue]);
                        setQueueHeadOffset(h.headOffset ?? 0);
                      }}
                    >
                      {h.op}({h.value ?? ""})
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {(placedType === "array" || placedType === "cpu") && (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <strong>{isAr ? activeMeta?.ar : activeMeta?.en}</strong>
                <button
                  type="button"
                  className="btn btn--sm btn--signal"
                  disabled={timelineSim.steps.length === 0}
                  onClick={() =>
                    timeline.startPlaybackFromBeginning(
                      timelineSim.steps.length,
                    )
                  }
                >
                  <Play size={14} />
                  <span>{isAr ? "تشغيل كامل" : "Play All"}</span>
                </button>
              </div>
              <SceneRenderer
                componentType={timelineSim.rendererType}
                currentStepData={timeline.currentEvent}
                currentStep={timeline.currentStep}
                totalSteps={timeline.totalSteps}
                hasExecuted={true}
                lang={lang}
                animSpeed={freeSpeed}
                fallbackState={timelineSim.fallback}
              />
              <TimelineControls
                currentStep={timeline.currentStep}
                totalSteps={timeline.totalSteps}
                isPlaying={timeline.isPlaying}
                speed={timeline.speed}
                onTogglePlay={timeline.togglePlay}
                onNext={timeline.nextStep}
                onPrev={timeline.prevStep}
                onReset={timeline.reset}
                onChangeSpeed={handleSpeedSelect}
                onGoToStep={timeline.goToStep}
                lang={lang}
              />
              <StepExplanation
                currentEvent={timeline.currentEvent}
                hasExecuted={true}
                lang={lang}
              />
            </>
          )}
        </section>

        {/* Right Free Controls Panel */}
        <aside className="card ws-controls-card">
          <strong style={{ fontSize: "0.96rem" }}>
            {isAr ? "لوحة التجربة الحرة" : "Playground Controls"}
          </strong>

          {placedType === "stack" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={stackInput}
                    onChange={(e) => setStackInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleStackPush();
                    }}
                    placeholder={
                      isAr ? "مثال: 35 أو 10, 20, 30" : "e.g. 35 or 10, 20, 30"
                    }
                  />
                  <button
                    type="button"
                    className="btn btn--push"
                    onClick={() => handleStackPush()}
                  >
                    <ArrowDown size={15} />
                    <bdi dir="ltr" className="font-mono">
                      push
                    </bdi>
                  </button>
                </div>
                <span
                  style={{ fontSize: "0.73rem", color: "var(--ink-muted)" }}
                >
                  {isAr
                    ? "تلميح: اكتب رقماً واحداً أو عدة قيم مفصولة بفاصلة لدفعها دفعة واحدة."
                    : "Tip: Enter one value or comma-separated values to push a batch."}
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn--sm btn--pop"
                  onClick={handleStackPop}
                >
                  <ArrowUp size={14} />
                  <bdi dir="ltr" className="font-mono">
                    pop()
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--peek"
                  onClick={handleStackPeek}
                >
                  <Eye size={14} />
                  <bdi dir="ltr" className="font-mono">
                    peek()
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--check"
                  onClick={handleStackIsEmpty}
                >
                  <CheckCircle2 size={14} />
                  <bdi dir="ltr" className="font-mono">
                    is_empty()
                  </bdi>
                </button>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={handleStackRandom}
                >
                  <Dices size={14} />
                  <span>{isAr ? "قيمة عشوائية" : "Random Push"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={handleStackClear}
                >
                  <RotateCcw size={14} />
                  <span>{isAr ? "تفريغ كامل" : "Clear All"}</span>
                </button>
              </div>
            </>
          )}

          {placedType === "queue" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={queueInput}
                    onChange={(e) => setQueueInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleQueueEnqueue();
                    }}
                    placeholder={
                      isAr ? "مثال: 36 أو 40, 50, 60" : "e.g. 36 or 40, 50, 60"
                    }
                  />
                  <button
                    type="button"
                    className="btn btn--push"
                    onClick={() => handleQueueEnqueue()}
                  >
                    <Plus size={15} />
                    <bdi dir="ltr" className="font-mono">
                      enqueue
                    </bdi>
                  </button>
                </div>
                <span
                  style={{ fontSize: "0.73rem", color: "var(--ink-muted)" }}
                >
                  {isAr
                    ? "تلميح: يمكنك إدخال عدة قيم مفصولة بفاصلة لإضافتها في الطابور."
                    : "Tip: Comma-separated values enqueue a batch at once."}
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn--sm btn--pop"
                  onClick={handleQueueDequeue}
                >
                  <bdi dir="ltr" className="font-mono">
                    dequeue()
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--peek"
                  onClick={handleQueueFront}
                >
                  <bdi dir="ltr" className="font-mono">
                    front()
                  </bdi>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--check"
                  onClick={handleQueueIsEmpty}
                >
                  <bdi dir="ltr" className="font-mono">
                    is_empty()
                  </bdi>
                </button>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={() =>
                    handleQueueEnqueue(Math.floor(Math.random() * 90) + 10)
                  }
                >
                  <Dices size={14} />
                  <span>{isAr ? "قيمة عشوائية" : "Random"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  onClick={handleQueueClear}
                >
                  <RotateCcw size={14} />
                  <span>{isAr ? "تفريغ كامل" : "Clear"}</span>
                </button>
              </div>
            </>
          )}

          {placedType === "array" && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                  {isAr
                    ? "عناصر المصفوفة (حتى 30 عنصر):"
                    : "Array Values (up to 30 items):"}
                </label>
                <input
                  type="text"
                  className="input-field input-field--mono"
                  value={elementsInput}
                  onChange={(e) => {
                    setElementsInput(e.target.value);
                    timeline.reset();
                  }}
                />
                {!parsed.ok && (
                  <div
                    className="alert-box alert-box--error"
                    style={{ padding: "7px 9px", fontSize: "0.78rem" }}
                  >
                    <AlertTriangle size={14} />
                    <span>{isAr ? parsed.errorAr : parsed.errorEn}</span>
                  </div>
                )}
              </div>

              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${arrayAlgo === "binary-search" ? "is-active" : ""}`}
                  onClick={() => {
                    setArrayAlgo("binary-search");
                    timeline.reset();
                  }}
                >
                  Binary Search
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${arrayAlgo === "bubble-sort" ? "is-active" : ""}`}
                  onClick={() => {
                    setArrayAlgo("bubble-sort");
                    timeline.reset();
                  }}
                >
                  Bubble Sort
                </button>
              </div>

              {arrayAlgo === "binary-search" && (
                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                    Target:
                  </label>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={searchTarget}
                    onChange={(e) => {
                      setSearchTarget(e.target.value);
                      timeline.reset();
                    }}
                  />
                </div>
              )}

              <button
                type="button"
                className="btn btn--sm btn--subtle"
                onClick={() => {
                  const arr = Array.from(
                    { length: 10 },
                    () => Math.floor(Math.random() * 65) + 3,
                  );
                  setElementsInput(arr.join(", "));
                  setSearchTarget(String(arr[Math.floor(arr.length / 2)]));
                  timeline.reset();
                }}
              >
                <Dices size={14} />
                <span>{isAr ? "توليد أرقام عشوائية" : "Random Array"}</span>
              </button>
            </>
          )}

          {placedType === "cpu" && (
            <>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${cpuAlgo === "fcfs" ? "is-active" : ""}`}
                  onClick={() => {
                    setCpuAlgo("fcfs");
                    timeline.reset();
                  }}
                >
                  FCFS
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${cpuAlgo === "rr" ? "is-active" : ""}`}
                  onClick={() => {
                    setCpuAlgo("rr");
                    timeline.reset();
                  }}
                >
                  Round Robin
                </button>
              </div>

              {cpuAlgo === "rr" && (
                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 600 }}>
                    Time Quantum (1-25):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    className="input-field input-field--mono"
                    value={cpuQuantum}
                    onChange={(e) => {
                      const val = Math.max(
                        1,
                        Math.min(25, Number(e.target.value) || 2),
                      );
                      setCpuQuantum(val);
                      timeline.reset();
                    }}
                  />
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                    {isAr
                      ? "العمليات (Burst 1-50):"
                      : "Processes (Burst 1-50):"}
                  </span>
                  {cpuProcesses.length < 15 && (
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      onClick={() => {
                        setCpuProcesses((prev) => [
                          ...prev,
                          { id: `P${prev.length + 1}`, burst: 4 },
                        ]);
                        timeline.reset();
                      }}
                    >
                      <Plus size={13} />
                      <span>{isAr ? "إضافة عملية" : "Add"}</span>
                    </button>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    maxHeight: 240,
                    overflowY: "auto",
                  }}
                >
                  {cpuProcesses.map((proc, idx) => (
                    <div
                      key={proc.id}
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <CodeToken tone="brand">{proc.id}</CodeToken>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        className="input-field input-field--mono"
                        value={proc.burst}
                        onChange={(e) => {
                          const val = Math.max(
                            1,
                            Math.min(50, Number(e.target.value) || 1),
                          );
                          setCpuProcesses((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, burst: val } : p,
                            ),
                          );
                          timeline.reset();
                        }}
                      />
                      {cpuProcesses.length > 2 && (
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          style={{ color: "var(--state-error)" }}
                          onClick={() => {
                            setCpuProcesses((prev) =>
                              prev.filter((_, i) => i !== idx),
                            );
                            timeline.reset();
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <div
            style={{
              paddingTop: 10,
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <CodeToken tone="brand">Time: {activeMeta?.time}</CodeToken>
              <CodeToken>Space: {activeMeta?.space}</CodeToken>
            </div>

            {/* <div
              className="alert-box alert-box--info"
              style={{
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <SimoOwl mood="idle" size={30} />
                <div>
                  <strong style={{ fontSize: "0.82rem", display: "block" }}>
                    {isAr ? "محتار أو عندك سؤال؟" : "Need help while testing?"}
                  </strong>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    {isAr
                      ? "اسأل سيمو عن أي عملية أو سلوك هنا."
                      : "Ask Simo anything about your live trace."}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => setSimoOpen(true)}
              >
                {isAr ? "تحدّث مع سيمو" : "Ask Simo"}
              </button>
            </div> */}
          </div>
        </aside>
      </div>
      <SimoFab onClick={() => setSimoOpen(true)} lang={lang} />
      <AiGuideDrawer
        open={simoOpen}
        onClose={() => setSimoOpen(false)}
        workspaceComponent={placedType}
        lessonId={
          placedType === "cpu"
            ? "cpu-scheduling"
            : placedType === "array"
              ? arrayAlgo
              : placedType
        }
        currentEvent={
          placedType === "stack"
            ? activeStackEvent
            : placedType === "queue"
              ? activeQueueEvent
              : timeline.currentEvent
        }
        lang={lang}
        unlimited={true}
      />
    </div>
  );
}
