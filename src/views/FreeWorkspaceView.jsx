import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dices,
  Eye,
  FastForward,
  FolderOpen,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Scale,
  Shuffle,
  Trash2,
  Undo2,
} from 'lucide-react';
import { SceneRenderer } from '../components/SceneRenderer';
import { StepExplanation } from '../components/StepExplanation';
import { TimelineControls } from '../components/TimelineControls';
import { CodeToken } from '../components/ui/CodeToken';
import { SpeedControl } from '../components/ui/SpeedControl';
import { WorkspaceCommandBar } from '../components/workspace/WorkspaceCommandBar';
import { WorkspaceCompareCanvas } from '../components/workspace/WorkspaceCompareCanvas';
import { WorkspaceMemoryPanel } from '../components/workspace/WorkspaceMemoryPanel';
import { WorkspaceModeSwitcher } from '../components/workspace/WorkspaceModeSwitcher';
import {
  findWorkstationItem,
  getCompareModeForTopic,
  getDefaultSingleForCompare,
} from '../components/workspace/workstationTopics';
import { WorkspaceTopicPicker } from '../components/workspace/WorkspaceTopicPicker';
import {
  generateBinarySearchSteps,
  generateCpuSchedulingSteps,
  generateLinearSearchSteps,
  generateRandomIntArray,
  isArraySortedAsc,
  MAX_WORKSTATION_ARRAY_LEN,
  parseNumberList,
} from '../engine/simulations';
import {
  countQueueLazySlots,
  countStackLazySlots,
  createQueueMemory,
  createStackMemory,
  memClearQueueLoitering,
  memClearStackLoitering,
  memDequeueQueue,
  memEnqueueQueue,
  memInspectQueueSlot,
  memPeekStack,
  memPopStack,
  memPushStack,
  memSyncQueueValues,
  memSyncStackValues,
} from '../engine/workspaceMemory';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { clampPlaybackSpeed, useTimeline } from '../hooks/useTimeline';
import { formatHexAddress } from '../utils/formatters';

const VALID_TOPICS = new Set([
  'stack',
  'queue',
  'linear-search',
  'binary-search',
  'cpu',
  'compare-search',
  'compare-ds',
  'compare-cpu',
]);

function normalizeTopicId(raw) {
  if (!raw) return 'stack';
  if (raw === 'array' || raw === 'bubble-sort') return 'binary-search';
  return VALID_TOPICS.has(raw) ? raw : 'stack';
}

const DEFAULT_CPU_PROCESSES = [
  { id: 'P1', burst: 5 },
  { id: 'P2', burst: 3 },
  { id: 'P3', burst: 2 },
];

function WsDisclosure({ title, badge = null, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`ws-disclosure ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="ws-disclosure-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ws-disclosure-title">
          <span>{title}</span>
          {badge !== null && badge !== undefined && (
            <span className="badge badge--mono ws-disclosure-badge" dir="ltr">
              {badge}
            </span>
          )}
        </span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && <div className="ws-disclosure-body">{children}</div>}
    </div>
  );
}

const STORAGE_KEY = 'simular_saved_experiments_v2';

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function parseBatchValues(raw) {
  return String(raw ?? '')
    .split(/[,،]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((tok) => (/^-?\d+$/.test(tok) ? Number(tok) : tok));
}

export function FreeWorkspaceView({
  lang = 'ar',
  initialComponent = 'stack',
  onTopicChange = null,
  onSavedCountChange,
  onUpdateSimoContext = null,
  onNavigate = null,
}) {
  const isAr = lang === 'ar';
  const { schedule, clearTimer } = useTimeoutManager();

  const [localPlacedType, setLocalPlacedType] = useState(() =>
    normalizeTopicId(initialComponent)
  );
  const placedType = onTopicChange
    ? normalizeTopicId(initialComponent)
    : localPlacedType;
  const setPlacedType = useCallback(
    (nextId) => {
      const normalized = normalizeTopicId(nextId);
      if (onTopicChange) {
        onTopicChange(normalized);
      } else {
        setLocalPlacedType(normalized);
      }
    },
    [onTopicChange]
  );
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'visual' | 'memory'
  const [freeSpeed, setFreeSpeed] = useState(1);
  const freeSpeedRef = useRef(1);

  // Live Interactive Stack & RAM/Heap Memory State
  const [liveStack, setLiveStack] = useState([10, 20]);
  const [stackMemory, setStackMemory] = useState(() => createStackMemory([10, 20]));
  const [stackInput, setStackInput] = useState('35');
  const [stackHistory, setStackHistory] = useState([]);
  const [stackCursor, setStackCursor] = useState(0);
  const [stackUndo, setStackUndo] = useState([]);
  const [stackRedo, setStackRedo] = useState([]);

  // Live Interactive Queue & Circular RAM/Heap Memory State
  const [liveQueue, setLiveQueue] = useState([12, 24]);
  const [queueMemory, setQueueMemory] = useState(() => createQueueMemory([12, 24]));
  const [queueInput, setQueueInput] = useState('36');
  const [queueHistory, setQueueHistory] = useState([]);
  const [queueCursor, setQueueCursor] = useState(0);
  const [queueHeadOffset, setQueueHeadOffset] = useState(0);
  const [queueUndo, setQueueUndo] = useState([]);
  const [queueRedo, setQueueRedo] = useState([]);

  // Compare Stack vs Queue shared controls
  const [compareDsInput, setCompareDsInput] = useState('15');
  const [compareDsLog, setCompareDsLog] = useState({ inOrder: [], stackOut: [], queueOut: [] });

  // Search Array & RAM State (Linear Search, Binary Search & Compare Search)
  const [elementsInput, setElementsInput] = useState('5, 9, 13, 17, 24, 31, 38, 45');
  const [largeArrayOverride, setLargeArrayOverride] = useState(null);
  const [searchTarget, setSearchTarget] = useState('31');
  const [randomLen, setRandomLen] = useState(10);
  const [randomSorted, setRandomSorted] = useState(true);
  const [arrayBaseAddr, setArrayBaseAddr] = useState(0x3000);
  const [arrayStride, setArrayStride] = useState(4);
  const [arrMutIdx, setArrMutIdx] = useState('0');
  const [arrMutVal, setArrMutVal] = useState('42');
  const [arrSwapJ, setArrSwapJ] = useState('1');
  const [arrayUndo, setArrayUndo] = useState([]);
  const [arrayRedo, setArrayRedo] = useState([]);

  // CPU State
  const [cpuProcesses, setCpuProcesses] = useState(DEFAULT_CPU_PROCESSES);
  const [cpuAlgo, setCpuAlgo] = useState('rr');
  const [cpuQuantum, setCpuQuantum] = useState(2);

  // Command script runner state
  const [isScriptRunning, setIsScriptRunning] = useState(false);

  // Saved Experiments drawer
  const [showSaved, setShowSaved] = useState(false);
  const [expName, setExpName] = useState('');
  const [savedList, setSavedList] = useState(() => loadSaved());

  const schedulePulseClear = useCallback(
    (kind) => {
      schedule(
        () => {
          if (kind === 'stack') {
            setStackMemory((prev) =>
              prev.lastPulse?.idx === -1 ? prev : { ...prev, lastPulse: { idx: -1, type: '' } }
            );
          } else {
            setQueueMemory((prev) =>
              prev.lastPulse?.idx === -1 ? prev : { ...prev, lastPulse: { idx: -1, type: '' } }
            );
          }
        },
        560,
        `pulse-${kind}`
      );
    },
    [schedule]
  );

  // Snapshot helpers for Undo / Redo
  const pushStackUndoSnap = () => {
    setStackUndo((prev) => [
      ...prev.slice(-19),
      { values: [...liveStack], mem: stackMemory, history: [...stackHistory], cursor: stackCursor },
    ]);
    setStackRedo([]);
  };

  const pushQueueUndoSnap = () => {
    setQueueUndo((prev) => [
      ...prev.slice(-19),
      {
        values: [...liveQueue],
        mem: queueMemory,
        history: [...queueHistory],
        cursor: queueCursor,
        headOffset: queueHeadOffset,
      },
    ]);
    setQueueRedo([]);
  };

  const pushArrayUndoSnap = () => {
    setArrayUndo((prev) => [
      ...prev.slice(-19),
      { elementsInput, largeArrayOverride, searchTarget },
    ]);
    setArrayRedo([]);
  };

  // Record Stack history entry synchronized with exact RAM/Heap snapshot
  const commitStackState = (op, value, nextStack, nextMem, result, error = null) => {
    const entry = {
      step: stackHistory.length + 1,
      kind: 'stack',
      op,
      value,
      stack: [...nextStack],
      memSnapshot: nextMem,
      result,
      error,
    };
    const nextHist = [...stackHistory, entry];
    setLiveStack(nextStack);
    setStackMemory(nextMem);
    setStackHistory(nextHist);
    setStackCursor(nextHist.length);
    if (nextMem.lastPulse?.idx >= 0) schedulePulseClear('stack');
  };

  const handleStackPush = (customVal) => {
    const vals =
      customVal !== undefined
        ? Array.isArray(customVal)
          ? customVal
          : parseBatchValues(customVal)
        : parseBatchValues(stackInput);
    if (vals.length === 0) return;

    pushStackUndoSnap();
    const res = memPushStack(stackMemory, liveStack, vals);

    let runningStack = [...liveStack];
    const addedEntries = [];
    res.pushed.forEach((val, i) => {
      runningStack = [...runningStack, val];
      addedEntries.push({
        step: stackHistory.length + i + 1,
        kind: 'stack',
        op: 'push',
        value: val,
        stack: [...runningStack],
        memSnapshot: res.mem,
        result: null,
        error: null,
      });
    });

    if (!res.ok) {
      addedEntries.push({
        step: stackHistory.length + addedEntries.length + 1,
        kind: 'stack',
        op: 'push',
        value: vals[vals.length - 1],
        stack: [...runningStack],
        memSnapshot: res.mem,
        result: null,
        error: res.error,
      });
    }

    const nextHist = [...stackHistory, ...addedEntries];
    setLiveStack(runningStack);
    setStackMemory(res.mem);
    setStackHistory(nextHist);
    setStackCursor(nextHist.length);
    if (res.mem.lastPulse?.idx >= 0) schedulePulseClear('stack');

    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setStackInput(String(vals[0] + 5));
    }
  };

  const handleStackPop = () => {
    pushStackUndoSnap();
    if (liveStack.length === 0) {
      const nextMem = memPopStack(stackMemory, 0);
      commitStackState('pop', null, [], nextMem, null, 'Stack Underflow: empty stack.');
      return;
    }
    const popped = liveStack[liveStack.length - 1];
    const nextMem = memPopStack(stackMemory, liveStack.length);
    commitStackState('pop', popped, liveStack.slice(0, -1), nextMem, popped);
  };

  const handleStackPeek = () => {
    const nextMem = memPeekStack(stackMemory, liveStack.length);
    if (liveStack.length === 0) {
      commitStackState('peek', null, [], nextMem, null, 'Stack Underflow: empty stack.');
      return;
    }
    const top = liveStack[liveStack.length - 1];
    commitStackState('peek', top, [...liveStack], nextMem, top);
  };

  const handleStackIsEmpty = () => {
    const nextMem = {
      ...stackMemory,
      reads: stackMemory.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: `is_empty() → ${liveStack.length === 0 ? 'True' : 'False'} (قراءة المسجّل top فقط).`,
      lastDiffEn: `is_empty() → ${liveStack.length === 0 ? 'True' : 'False'} (read register top only).`,
    };
    commitStackState('is_empty', null, [...liveStack], nextMem, liveStack.length === 0);
  };

  const handleStackSwapTop = () => {
    if (liveStack.length < 2) return;
    pushStackUndoSnap();
    const next = [...liveStack];
    const top = next.length - 1;
    [next[top], next[top - 1]] = [next[top - 1], next[top]];
    const nextMem = memSyncStackValues(
      stackMemory,
      next,
      `تبديل القمتين [${top}] و [${top - 1}] في RAM مباشرة.`,
      `Swapped top two slots [${top}] and [${top - 1}] in RAM.`,
      { deltaWrites: 2, pulseIdx: top }
    );
    commitStackState('swap', null, next, nextMem, null);
  };

  const handleStackReverse = () => {
    if (liveStack.length < 2) return;
    pushStackUndoSnap();
    const next = [...liveStack].reverse();
    const nextMem = memSyncStackValues(
      stackMemory,
      next,
      `عكس جميع العناصر (${next.length}) وتحديث RAM/Heap بالكامل.`,
      `Reversed all ${next.length} elements and synced RAM/Heap.`,
      { deltaWrites: next.length }
    );
    commitStackState('reverse', null, next, nextMem, null);
  };

  const handleStackClearLoitering = () => {
    const nextMem = memClearStackLoitering(stackMemory, liveStack.length);
    setStackMemory(nextMem);
    setStackHistory((prev) =>
      prev.length > 0
        ? prev.map((entry, idx) =>
            idx === prev.length - 1 ? { ...entry, memSnapshot: nextMem } : entry
          )
        : prev
    );
  };

  const handleStackClear = () => {
    pushStackUndoSnap();
    const nextMem = memSyncStackValues(
      stackMemory,
      [],
      'تم تفريغ المكدس وتحرير جميع الخانات إلى None.',
      'Cleared Stack and freed all RAM slots to None.',
      { shrink: true, deltaWrites: liveStack.length, pulseIdx: -1 }
    );
    setLiveStack([]);
    setStackMemory(nextMem);
    setStackHistory([]);
    setStackCursor(0);
  };

  const handleStackUndo = () => {
    if (stackUndo.length === 0) return;
    const prev = stackUndo[stackUndo.length - 1];
    setStackRedo((r) => [
      ...r,
      { values: [...liveStack], mem: stackMemory, history: [...stackHistory], cursor: stackCursor },
    ]);
    setStackUndo((u) => u.slice(0, -1));
    setLiveStack(prev.values);
    setStackMemory(prev.mem);
    setStackHistory(prev.history);
    setStackCursor(prev.cursor);
  };

  const handleStackRedo = () => {
    if (stackRedo.length === 0) return;
    const next = stackRedo[stackRedo.length - 1];
    setStackUndo((u) => [
      ...u,
      { values: [...liveStack], mem: stackMemory, history: [...stackHistory], cursor: stackCursor },
    ]);
    setStackRedo((r) => r.slice(0, -1));
    setLiveStack(next.values);
    setStackMemory(next.mem);
    setStackHistory(next.history);
    setStackCursor(next.cursor);
  };

  // Queue operations synchronized with Circular RAM / Heap
  const commitQueueState = (
    op,
    value,
    nextQueue,
    nextMem,
    result,
    error = null,
    headOffset = queueHeadOffset
  ) => {
    const entry = {
      step: queueHistory.length + 1,
      kind: 'queue',
      op,
      value,
      queue: [...nextQueue],
      memSnapshot: nextMem,
      headOffset,
      result,
      error,
    };
    const nextHist = [...queueHistory, entry];
    setLiveQueue(nextQueue);
    setQueueMemory(nextMem);
    setQueueHistory(nextHist);
    setQueueCursor(nextHist.length);
    if (nextMem.lastPulse?.idx >= 0) schedulePulseClear('queue');
  };

  const handleQueueEnqueue = (customVal) => {
    const vals =
      customVal !== undefined
        ? Array.isArray(customVal)
          ? customVal
          : parseBatchValues(customVal)
        : parseBatchValues(queueInput);
    if (vals.length === 0) return;

    pushQueueUndoSnap();
    const nextMem = memEnqueueQueue(queueMemory, vals);
    let runningQueue = [...liveQueue];
    const addedEntries = vals.map((val, i) => {
      runningQueue = [...runningQueue, val];
      return {
        step: queueHistory.length + i + 1,
        kind: 'queue',
        op: 'enqueue',
        value: val,
        queue: [...runningQueue],
        memSnapshot: nextMem,
        headOffset: queueHeadOffset,
        result: null,
        error: null,
      };
    });
    const nextHist = [...queueHistory, ...addedEntries];
    setLiveQueue(runningQueue);
    setQueueMemory(nextMem);
    setQueueHistory(nextHist);
    setQueueCursor(nextHist.length);
    if (nextMem.lastPulse?.idx >= 0) schedulePulseClear('queue');

    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setQueueInput(String(vals[0] + 6));
    }
  };

  const handleQueueDequeue = () => {
    pushQueueUndoSnap();
    if (liveQueue.length === 0) {
      const nextMem = memDequeueQueue(queueMemory);
      commitQueueState('dequeue', null, [], nextMem, null, 'Queue Underflow: empty queue.');
      return;
    }
    const front = liveQueue[0];
    const nextOffset = queueHeadOffset + 1;
    const nextMem = memDequeueQueue(queueMemory);
    setQueueHeadOffset(nextOffset);
    commitQueueState('dequeue', front, liveQueue.slice(1), nextMem, front, null, nextOffset);
  };

  const handleQueueFront = () => {
    const nextMem = memInspectQueueSlot(queueMemory, 'front');
    if (liveQueue.length === 0) {
      commitQueueState('front', null, [], nextMem, null, 'Queue Underflow: empty queue.');
      return;
    }
    commitQueueState('front', liveQueue[0], [...liveQueue], nextMem, liveQueue[0]);
  };

  const handleQueueRear = () => {
    const nextMem = memInspectQueueSlot(queueMemory, 'rear');
    if (liveQueue.length === 0) {
      commitQueueState('rear', null, [], nextMem, null, 'Queue Underflow: empty queue.');
      return;
    }
    const rearVal = liveQueue[liveQueue.length - 1];
    commitQueueState('rear', rearVal, [...liveQueue], nextMem, rearVal);
  };

  const handleQueueIsEmpty = () => {
    const nextMem = {
      ...queueMemory,
      reads: queueMemory.reads + 1,
      lastPulse: { idx: -1, type: '' },
      lastDiffAr: `is_empty() → ${liveQueue.length === 0 ? 'True' : 'False'}.`,
      lastDiffEn: `is_empty() → ${liveQueue.length === 0 ? 'True' : 'False'}.`,
    };
    commitQueueState('is_empty', null, [...liveQueue], nextMem, liveQueue.length === 0);
  };

  const handleQueueReverse = () => {
    if (liveQueue.length < 2) return;
    pushQueueUndoSnap();
    const next = [...liveQueue].reverse();
    const nextMem = memSyncQueueValues(
      queueMemory,
      next,
      `عكس الطابور (${next.length} عناصر) وتحديث الذاكرة.`,
      `Reversed Queue (${next.length} items) and synced RAM/Heap.`
    );
    commitQueueState('reverse', null, next, nextMem, null);
  };

  const handleQueueClearLoitering = () => {
    const nextMem = memClearQueueLoitering(queueMemory);
    setQueueMemory(nextMem);
    setQueueHistory((prev) =>
      prev.length > 0
        ? prev.map((entry, idx) =>
            idx === prev.length - 1 ? { ...entry, memSnapshot: nextMem } : entry
          )
        : prev
    );
  };

  const handleQueueClear = () => {
    pushQueueUndoSnap();
    const nextMem = memSyncQueueValues(
      queueMemory,
      [],
      'تم تفريغ الطابور وتحرير الخانات الدائرية.',
      'Cleared Queue and freed circular RAM slots.'
    );
    setLiveQueue([]);
    setQueueMemory(nextMem);
    setQueueHistory([]);
    setQueueCursor(0);
    setQueueHeadOffset(0);
  };

  const handleQueueUndo = () => {
    if (queueUndo.length === 0) return;
    const prev = queueUndo[queueUndo.length - 1];
    setQueueRedo((r) => [
      ...r,
      {
        values: [...liveQueue],
        mem: queueMemory,
        history: [...queueHistory],
        cursor: queueCursor,
        headOffset: queueHeadOffset,
      },
    ]);
    setQueueUndo((u) => u.slice(0, -1));
    setLiveQueue(prev.values);
    setQueueMemory(prev.mem);
    setQueueHistory(prev.history);
    setQueueCursor(prev.cursor);
    setQueueHeadOffset(prev.headOffset);
  };

  const handleQueueRedo = () => {
    if (queueRedo.length === 0) return;
    const next = queueRedo[queueRedo.length - 1];
    setQueueUndo((u) => [
      ...u,
      {
        values: [...liveQueue],
        mem: queueMemory,
        history: [...queueHistory],
        cursor: queueCursor,
        headOffset: queueHeadOffset,
      },
    ]);
    setQueueRedo((r) => r.slice(0, -1));
    setLiveQueue(next.values);
    setQueueMemory(next.mem);
    setQueueHistory(next.history);
    setQueueCursor(next.cursor);
    setQueueHeadOffset(next.headOffset);
  };

  // Mode classification helpers
  const isSearchMode =
    placedType === 'linear-search' ||
    placedType === 'binary-search' ||
    placedType === 'compare-search';
  const isCpuMode = placedType === 'cpu' || placedType === 'compare-cpu';
  const isCompareMode = placedType.startsWith('compare-');

  // Array & CPU timeline simulations
  const rawParsed = useMemo(() => parseNumberList(elementsInput), [elementsInput]);
  const parsed = useMemo(
    () =>
      largeArrayOverride
        ? { ok: true, values: largeArrayOverride, errorAr: null, errorEn: null }
        : rawParsed,
    [largeArrayOverride, rawParsed]
  );
  const numericTarget = useMemo(() => {
    if (!parsed.ok || parsed.values.length === 0) return 0;
    return /^-?\d+$/.test(searchTarget.trim()) ? Number(searchTarget.trim()) : parsed.values[0];
  }, [parsed, searchTarget]);
  const isParsedSorted = useMemo(
    () => (parsed.ok ? isArraySortedAsc(parsed.values) : true),
    [parsed]
  );

  const linearSim = useMemo(() => {
    if (!isSearchMode || !parsed.ok) {
      return { array: [], foundIndex: -1, totalSteps: 0, totalComparisons: 0, getStep: () => null, steps: [] };
    }
    return generateLinearSearchSteps(parsed.values, numericTarget);
  }, [isSearchMode, parsed, numericTarget]);

  const binarySim = useMemo(() => {
    if (!isSearchMode || !parsed.ok) {
      return { sortedArray: [], steps: [], foundIndex: -1, wasAlreadySorted: true, totalSteps: 0, totalComparisons: 0, getStep: () => null };
    }
    return generateBinarySearchSteps(parsed.values, numericTarget);
  }, [isSearchMode, parsed, numericTarget]);

  const fcfsSim = useMemo(() => {
    if (!isCpuMode) return { steps: [], totalBurst: 0 };
    return generateCpuSchedulingSteps({
      algorithm: 'fcfs',
      processes: cpuProcesses,
      quantum: cpuQuantum,
    });
  }, [isCpuMode, cpuProcesses, cpuQuantum]);

  const rrSim = useMemo(() => {
    if (!isCpuMode) return { steps: [], totalBurst: 0 };
    return generateCpuSchedulingSteps({
      algorithm: 'rr',
      processes: cpuProcesses,
      quantum: cpuQuantum,
    });
  }, [isCpuMode, cpuProcesses, cpuQuantum]);

  const timelineSim = useMemo(() => {
    if (placedType === 'linear-search') {
      return {
        rendererType: 'linear-search',
        steps: { totalSteps: linearSim.totalSteps, getStep: linearSim.getStep },
        totalSteps: linearSim.totalSteps,
        fallback: { array: linearSim.array, target: numericTarget },
      };
    }
    if (placedType === 'binary-search') {
      return {
        rendererType: 'binary-search',
        steps: { totalSteps: binarySim.totalSteps, getStep: binarySim.getStep },
        totalSteps: binarySim.totalSteps,
        fallback: { array: binarySim.sortedArray, target: numericTarget },
      };
    }
    if (placedType === 'compare-search') {
      const len = Math.max(linearSim.totalSteps, binarySim.totalSteps);
      return {
        rendererType: 'compare-search',
        steps: { totalSteps: len, getStep: (s) => ({ step: s, kind: 'compare-search' }) },
        totalSteps: len,
        fallback: {},
      };
    }
    if (placedType === 'cpu') {
      const res = cpuAlgo === 'fcfs' ? fcfsSim : rrSim;
      return {
        rendererType: 'cpu',
        steps: res.steps,
        totalSteps: res.steps.length,
        fallback: {
          processes: cpuProcesses,
          totalBurst: res.totalBurst,
          algorithmLabel: cpuAlgo === 'fcfs' ? 'FCFS' : `Round Robin (q=${cpuQuantum})`,
        },
      };
    }
    if (placedType === 'compare-cpu') {
      const len = Math.max(fcfsSim.steps.length, rrSim.steps.length);
      return {
        rendererType: 'compare-cpu',
        steps: { totalSteps: len, getStep: (s) => ({ step: s, kind: 'compare-cpu' }) },
        totalSteps: len,
        fallback: {},
      };
    }
    return { rendererType: 'stack', steps: [], totalSteps: 0, fallback: {} };
  }, [placedType, linearSim, binarySim, numericTarget, cpuAlgo, fcfsSim, rrSim, cpuProcesses, cpuQuantum]);

  const timeline = useTimeline(timelineSim.steps);

  const handleSelectTopic = useCallback(
    (nextId) => {
      clearTimer('cmd-script');
      setIsScriptRunning(false);
      const normalized = normalizeTopicId(nextId);
      setPlacedType(normalized);
      if (normalized === 'linear-search') setRandomSorted(false);
      else if (normalized === 'binary-search' || normalized === 'compare-search') setRandomSorted(true);
      timeline.reset();
    },
    [clearTimer, timeline, setPlacedType]
  );

  // Shared Compare Stack vs Queue handlers
  const handleCompareInsertBoth = (customVal) => {
    const raw = customVal !== undefined ? customVal : compareDsInput;
    const vals = Array.isArray(raw) ? raw : parseBatchValues(raw);
    if (vals.length === 0) return;
    handleStackPush(vals);
    handleQueueEnqueue(vals);
    setCompareDsLog((prev) => ({
      ...prev,
      inOrder: [...prev.inOrder, ...vals].slice(-20),
    }));
    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setCompareDsInput(String(vals[0] + 10));
    }
  };

  const handleCompareRemoveBoth = () => {
    const poppedVal = liveStack.length > 0 ? liveStack[liveStack.length - 1] : null;
    const deqVal = liveQueue.length > 0 ? liveQueue[0] : null;
    handleStackPop();
    handleQueueDequeue();
    if (poppedVal !== null || deqVal !== null) {
      setCompareDsLog((prev) => ({
        ...prev,
        stackOut: poppedVal !== null ? [...prev.stackOut, poppedVal].slice(-20) : prev.stackOut,
        queueOut: deqVal !== null ? [...prev.queueOut, deqVal].slice(-20) : prev.queueOut,
      }));
    }
  };

  const handleCompareInspectBoth = () => {
    handleStackPeek();
    handleQueueFront();
  };

  const handleCompareClearBoth = () => {
    handleStackClear();
    handleQueueClear();
    setCompareDsLog({ inOrder: [], stackOut: [], queueOut: [] });
  };

  const handleGenerateRandomArray = () => {
    const n = Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(randomLen) || 10)));
    setRandomLen(n);
    const arr = generateRandomIntArray(n, { sorted: randomSorted });
    applyArrayUpdate(arr);
    // Pick a value near 72% depth so Linear vs Binary comparison is striking
    const pickIdx = Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * 0.72)));
    setSearchTarget(String(arr[pickIdx]));
  };

  const handleSetMissingTarget = () => {
    if (!parsed.ok || parsed.values.length === 0) return;
    let maxVal = parsed.values[0];
    for (let i = 1; i < parsed.values.length; i += 1) {
      if (parsed.values[i] > maxVal) maxVal = parsed.values[i];
    }
    setSearchTarget(String(maxVal + 7));
    timeline.reset();
  };

  // Flexible Array Direct Mutations
  const applyArrayUpdate = (nextArr) => {
    pushArrayUndoSnap();
    if (nextArr.length > 200) {
      setLargeArrayOverride(nextArr);
    } else {
      setLargeArrayOverride(null);
      setElementsInput(nextArr.join(', '));
    }
    timeline.reset();
  };

  const handleArraySet = (idxArg, valArg) => {
    if (!parsed.ok) return;
    const idx = Math.max(0, Math.min(parsed.values.length - 1, Number(idxArg ?? arrMutIdx) || 0));
    const val = Number(valArg ?? arrMutVal);
    if (!Number.isFinite(val)) return;
    const next = [...parsed.values];
    next[idx] = val;
    applyArrayUpdate(next);
  };

  const handleArrayInsert = (idxArg, valArg) => {
    const base = parsed.ok ? [...parsed.values] : [];
    if (base.length >= MAX_WORKSTATION_ARRAY_LEN) return;
    const idx = Math.max(0, Math.min(base.length, Number(idxArg ?? arrMutIdx) || 0));
    const val = Number(valArg ?? arrMutVal);
    if (!Number.isFinite(val)) return;
    base.splice(idx, 0, val);
    applyArrayUpdate(base);
  };

  const handleArrayDelete = (idxArg) => {
    if (!parsed.ok || parsed.values.length <= 1) return;
    const idx = Math.max(0, Math.min(parsed.values.length - 1, Number(idxArg ?? arrMutIdx) || 0));
    const next = parsed.values.filter((_, i) => i !== idx);
    applyArrayUpdate(next);
  };

  const handleArraySwap = (iArg, jArg) => {
    if (!parsed.ok || parsed.values.length < 2) return;
    const i = Math.max(0, Math.min(parsed.values.length - 1, Number(iArg ?? arrMutIdx) || 0));
    const j = Math.max(0, Math.min(parsed.values.length - 1, Number(jArg ?? arrSwapJ) || 0));
    const next = [...parsed.values];
    [next[i], next[j]] = [next[j], next[i]];
    applyArrayUpdate(next);
  };

  const handleArrayReverse = () => {
    if (!parsed.ok) return;
    applyArrayUpdate([...parsed.values].reverse());
  };

  const handleArraySort = () => {
    if (!parsed.ok) return;
    applyArrayUpdate([...parsed.values].sort((a, b) => a - b));
  };

  const handleArrayShuffle = () => {
    if (!parsed.ok) return;
    const next = [...parsed.values];
    for (let i = next.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    applyArrayUpdate(next);
  };

  const handleArrayUndo = () => {
    if (arrayUndo.length === 0) return;
    const prev = arrayUndo[arrayUndo.length - 1];
    setArrayRedo((r) => [...r, { elementsInput, largeArrayOverride, searchTarget }]);
    setArrayUndo((u) => u.slice(0, -1));
    setElementsInput(prev.elementsInput);
    setLargeArrayOverride(prev.largeArrayOverride ?? null);
    setSearchTarget(prev.searchTarget);
    timeline.reset();
  };

  const handleArrayRedo = () => {
    if (arrayRedo.length === 0) return;
    const next = arrayRedo[arrayRedo.length - 1];
    setArrayUndo((u) => [...u, { elementsInput, largeArrayOverride, searchTarget }]);
    setArrayRedo((r) => r.slice(0, -1));
    setElementsInput(next.elementsInput);
    setLargeArrayOverride(next.largeArrayOverride ?? null);
    setSearchTarget(next.searchTarget);
    timeline.reset();
  };

  // Single-command dispatcher (ref-backed so animated Step Run always reads fresh state)
  const executeSingleCommand = (cmd) => {
    if (!cmd) return;
    if (placedType === 'stack') {
      if (cmd.type === 'push') handleStackPush(cmd.value);
      else if (cmd.type === 'pop') handleStackPop();
      else if (cmd.type === 'peek') handleStackPeek();
      else if (cmd.type === 'is_empty') handleStackIsEmpty();
      else if (cmd.type === 'swap') handleStackSwapTop();
      else if (cmd.type === 'reverse') handleStackReverse();
      else if (cmd.type === 'clear_loitering') handleStackClearLoitering();
      else if (cmd.type === 'clear') handleStackClear();
    } else if (placedType === 'queue') {
      if (cmd.type === 'enqueue') handleQueueEnqueue(cmd.value);
      else if (cmd.type === 'dequeue') handleQueueDequeue();
      else if (cmd.type === 'front') handleQueueFront();
      else if (cmd.type === 'rear') handleQueueRear();
      else if (cmd.type === 'is_empty') handleQueueIsEmpty();
      else if (cmd.type === 'reverse') handleQueueReverse();
      else if (cmd.type === 'clear_loitering') handleQueueClearLoitering();
      else if (cmd.type === 'clear') handleQueueClear();
    } else if (isSearchMode) {
      if (cmd.type === 'set') handleArraySet(cmd.index, cmd.value);
      else if (cmd.type === 'insert') handleArrayInsert(cmd.index, cmd.value);
      else if (cmd.type === 'delete') handleArrayDelete(cmd.index);
      else if (cmd.type === 'swap') handleArraySwap(cmd.i, cmd.j);
      else if (cmd.type === 'reverse') handleArrayReverse();
      else if (cmd.type === 'sort') handleArraySort();
      else if (cmd.type === 'shuffle') handleArrayShuffle();
    }
  };

  const cmdRunnerRef = useRef(executeSingleCommand);
  useEffect(() => {
    cmdRunnerRef.current = executeSingleCommand;
  });

  const handleRunCommands = (commands, { animated = true } = {}) => {
    clearTimer('cmd-script');
    if (!Array.isArray(commands) || commands.length === 0) return;

    if (!animated) {
      // Deterministic synchronous batch execution against local copies
      if (placedType === 'stack') {
        pushStackUndoSnap();
        let curVals = [...liveStack];
        let curMem = stackMemory;
        const addedHist = [];
        commands.forEach((cmd) => {
          if (cmd.type === 'push') {
            const res = memPushStack(curMem, curVals, cmd.value);
            curMem = res.mem;
            res.pushed.forEach((v) => {
              curVals = [...curVals, v];
              addedHist.push({ step: stackHistory.length + addedHist.length + 1, kind: 'stack', op: 'push', value: v, stack: [...curVals], memSnapshot: curMem, result: null, error: null });
            });
            if (!res.ok) {
              addedHist.push({ step: stackHistory.length + addedHist.length + 1, kind: 'stack', op: 'push', value: cmd.value[cmd.value.length - 1], stack: [...curVals], memSnapshot: curMem, result: null, error: res.error });
            }
          } else if (cmd.type === 'pop') {
            curMem = memPopStack(curMem, curVals.length);
            if (curVals.length > 0) {
              const p = curVals[curVals.length - 1];
              curVals = curVals.slice(0, -1);
              addedHist.push({ step: stackHistory.length + addedHist.length + 1, kind: 'stack', op: 'pop', value: p, stack: [...curVals], memSnapshot: curMem, result: p, error: null });
            }
          } else if (cmd.type === 'peek') {
            curMem = memPeekStack(curMem, curVals.length);
          } else if (cmd.type === 'swap' && curVals.length >= 2) {
            const top = curVals.length - 1;
            [curVals[top], curVals[top - 1]] = [curVals[top - 1], curVals[top]];
            curMem = memSyncStackValues(curMem, curVals, 'تبديل القمتين.', 'Swapped top two.', { deltaWrites: 2 });
            addedHist.push({ step: stackHistory.length + addedHist.length + 1, kind: 'stack', op: 'swap', value: null, stack: [...curVals], memSnapshot: curMem, result: null, error: null });
          } else if (cmd.type === 'reverse' && curVals.length >= 2) {
            curVals = [...curVals].reverse();
            curMem = memSyncStackValues(curMem, curVals, 'عكس المكدس.', 'Reversed stack.', { deltaWrites: curVals.length });
            addedHist.push({ step: stackHistory.length + addedHist.length + 1, kind: 'stack', op: 'reverse', value: null, stack: [...curVals], memSnapshot: curMem, result: null, error: null });
          } else if (cmd.type === 'clear_loitering') {
            curMem = memClearStackLoitering(curMem, curVals.length);
          } else if (cmd.type === 'clear') {
            curVals = [];
            curMem = memSyncStackValues(curMem, [], 'تفريغ المكدس.', 'Cleared stack.', { shrink: true });
          }
        });
        const nextHist = [...stackHistory, ...addedHist];
        setLiveStack(curVals);
        setStackMemory(curMem);
        setStackHistory(nextHist);
        setStackCursor(nextHist.length);
        return;
      }

      if (placedType === 'queue') {
        pushQueueUndoSnap();
        let curVals = [...liveQueue];
        let curMem = queueMemory;
        let curOff = queueHeadOffset;
        const addedHist = [];
        commands.forEach((cmd) => {
          if (cmd.type === 'enqueue') {
            curMem = memEnqueueQueue(curMem, cmd.value);
            cmd.value.forEach((v) => {
              curVals = [...curVals, v];
              addedHist.push({ step: queueHistory.length + addedHist.length + 1, kind: 'queue', op: 'enqueue', value: v, queue: [...curVals], memSnapshot: curMem, headOffset: curOff, result: null, error: null });
            });
          } else if (cmd.type === 'dequeue') {
            curMem = memDequeueQueue(curMem);
            if (curVals.length > 0) {
              const f = curVals[0];
              curVals = curVals.slice(1);
              curOff += 1;
              addedHist.push({ step: queueHistory.length + addedHist.length + 1, kind: 'queue', op: 'dequeue', value: f, queue: [...curVals], memSnapshot: curMem, headOffset: curOff, result: f, error: null });
            }
          } else if (cmd.type === 'front' || cmd.type === 'rear') {
            curMem = memInspectQueueSlot(curMem, cmd.type);
          } else if (cmd.type === 'reverse' && curVals.length >= 2) {
            curVals = [...curVals].reverse();
            curMem = memSyncQueueValues(curMem, curVals, 'عكس الطابور.', 'Reversed queue.');
          } else if (cmd.type === 'clear_loitering') {
            curMem = memClearQueueLoitering(curMem);
          } else if (cmd.type === 'clear') {
            curVals = [];
            curOff = 0;
            curMem = memSyncQueueValues(curMem, [], 'تفريغ الطابور.', 'Cleared queue.');
          }
        });
        const nextHist = [...queueHistory, ...addedHist];
        setLiveQueue(curVals);
        setQueueMemory(curMem);
        setQueueHeadOffset(curOff);
        setQueueHistory(nextHist);
        setQueueCursor(nextHist.length);
        return;
      }

      if (isSearchMode) {
        let curArr = parsed.ok ? [...parsed.values] : [];
        commands.forEach((cmd) => {
          if (cmd.type === 'set' && curArr.length > 0) {
            curArr[Math.max(0, Math.min(curArr.length - 1, cmd.index))] = cmd.value;
          } else if (cmd.type === 'insert' && curArr.length < MAX_WORKSTATION_ARRAY_LEN) {
            curArr.splice(Math.max(0, Math.min(curArr.length, cmd.index)), 0, cmd.value);
          } else if (cmd.type === 'delete' && curArr.length > 1) {
            curArr.splice(Math.max(0, Math.min(curArr.length - 1, cmd.index)), 1);
          } else if (cmd.type === 'swap' && curArr.length >= 2) {
            const i = Math.max(0, Math.min(curArr.length - 1, cmd.i));
            const j = Math.max(0, Math.min(curArr.length - 1, cmd.j));
            [curArr[i], curArr[j]] = [curArr[j], curArr[i]];
          } else if (cmd.type === 'reverse') {
            curArr.reverse();
          } else if (cmd.type === 'sort') {
            curArr.sort((a, b) => a - b);
          } else if (cmd.type === 'shuffle') {
            for (let i = curArr.length - 1; i > 0; i -= 1) {
              const j = Math.floor(Math.random() * (i + 1));
              [curArr[i], curArr[j]] = [curArr[j], curArr[i]];
            }
          }
        });
        applyArrayUpdate(curArr);
      }
      return;
    }

    // Animated step-by-step execution (reads live speed & batches above ~20x)
    setIsScriptRunning(true);
    const runAt = (idx) => {
      if (idx >= commands.length) {
        setIsScriptRunning(false);
        return;
      }
      const curSpeed = clampPlaybackSpeed(freeSpeedRef.current || 1);
      const rawDelay = 700 / curSpeed;
      const delayMs = Math.max(35, Math.round(rawDelay));
      const batchSize =
        rawDelay < 35 ? Math.max(1, Math.round((35 * curSpeed) / 700)) : 1;
      const endIdx = Math.min(commands.length, idx + batchSize);
      for (let k = idx; k < endIdx; k += 1) {
        cmdRunnerRef.current(commands[k]);
      }
      if (endIdx >= commands.length) {
        setIsScriptRunning(false);
        return;
      }
      schedule(() => runAt(endIdx), delayMs, 'cmd-script');
    };
    runAt(0);
  };

  useSimoVizController(
    'free-workspace',
    [
      'push',
      'pop',
      'peek',
      'is_empty',
      'enqueue',
      'dequeue',
      'front',
      'switch_component',
      'set_array_algo',
      'set_array_input',
      'set_cpu_algo',
      'set_memory_mode',
      'set_base',
      'clear_loitering',
      'set_view_mode',
      'reverse',
      'swap_top',
      'timeline_step',
      'reset',
      'clear',
    ],
    (action) => {
      if (action.type === 'switch_component') {
        handleSelectTopic(action.value);
        return;
      }
      if (action.type === 'set_view_mode') {
        if (['split', 'visual', 'memory'].includes(action.value)) setViewMode(action.value);
        return;
      }
      if (action.type === 'set_memory_mode') {
        if (placedType === 'stack' && ['dynamic', 'fixed', 'linked'].includes(action.value)) {
          setStackMemory((m) => createStackMemory(liveStack, { ...m, backing: action.value }));
        } else if (placedType === 'queue' && ['circular', 'linked'].includes(action.value)) {
          setQueueMemory((m) => createQueueMemory(liveQueue, { ...m, backing: action.value }));
        }
        return;
      }
      if (action.type === 'set_base') {
        const nextBase = Number(action.value);
        if (Number.isFinite(nextBase) && nextBase >= 0x1000) {
          if (placedType === 'stack') setStackMemory((m) => ({ ...m, baseAddr: nextBase }));
          else if (placedType === 'queue') setQueueMemory((m) => ({ ...m, baseAddr: nextBase }));
          else if (isSearchMode) setArrayBaseAddr(nextBase);
        }
        return;
      }
      if (action.type === 'clear_loitering') {
        if (placedType === 'queue') handleQueueClearLoitering();
        else handleStackClearLoitering();
        return;
      }
      if (action.type === 'reverse') {
        if (placedType === 'queue') handleQueueReverse();
        else if (isSearchMode) handleArrayReverse();
        else handleStackReverse();
        return;
      }
      if (action.type === 'swap_top') {
        handleStackSwapTop();
        return;
      }
      if (action.type === 'set_array_algo') {
        handleSelectTopic(action.value);
        return;
      }
      if (action.type === 'set_array_input') {
        if (!isSearchMode) setPlacedType('binary-search');
        if (action.array !== undefined) {
          if (Array.isArray(action.array) && action.array.length > 200) {
            setLargeArrayOverride(action.array);
          } else {
            setLargeArrayOverride(null);
            setElementsInput(Array.isArray(action.array) ? action.array.join(', ') : String(action.array));
          }
        }
        if (action.target !== undefined) setSearchTarget(String(action.target));
        timeline.reset();
        return;
      }
      if (action.type === 'set_cpu_algo') {
        setPlacedType('cpu');
        setCpuAlgo((action.algo || action.value) === 'fcfs' ? 'fcfs' : 'rr');
        if (typeof action.quantum === 'number' && Number.isFinite(action.quantum)) {
          setCpuQuantum(Math.max(1, Math.min(25, Math.round(action.quantum))));
        }
        timeline.reset();
        return;
      }
      if (action.type === 'timeline_step') {
        const mode = action.value;
        if (mode === 'next') timeline.nextStep();
        else if (mode === 'prev') timeline.prevStep();
        else if (mode === 'reset') timeline.reset();
        else if (mode === 'play') timeline.startPlaybackFromBeginning(timelineSim.steps.length);
        else timeline.goToStep(Number(action.step ?? mode ?? 0));
        return;
      }
      if (action.type === 'push') {
        if (placedType !== 'stack') setPlacedType('stack');
        handleStackPush(action.value);
      } else if (action.type === 'pop') {
        if (placedType !== 'stack') setPlacedType('stack');
        handleStackPop();
      } else if (action.type === 'peek') {
        if (placedType !== 'stack') setPlacedType('stack');
        handleStackPeek();
      } else if (action.type === 'enqueue') {
        if (placedType !== 'queue') setPlacedType('queue');
        handleQueueEnqueue(action.value);
      } else if (action.type === 'dequeue') {
        if (placedType !== 'queue') setPlacedType('queue');
        handleQueueDequeue();
      } else if (action.type === 'front') {
        if (placedType !== 'queue') setPlacedType('queue');
        handleQueueFront();
      } else if (action.type === 'is_empty') {
        if (placedType === 'queue') handleQueueIsEmpty();
        else handleStackIsEmpty();
      } else if (action.type === 'reset' || action.type === 'clear') {
        if (placedType === 'queue') handleQueueClear();
        else if (placedType === 'stack') handleStackClear();
        else timeline.reset();
      }
    }
  );

  const handleSpeedSelect = (val) => {
    const next = clampPlaybackSpeed(val);
    freeSpeedRef.current = next;
    setFreeSpeed(next);
    timeline.setSpeed(next);
  };

  // Active snapshots when scrubbing history (only override live memory when rewound)
  const activeStackEvent = stackCursor > 0 ? stackHistory[stackCursor - 1] : null;
  const isStackRewound = stackCursor > 0 && stackCursor < stackHistory.length;
  const displayedStack = activeStackEvent ? activeStackEvent.stack : liveStack;
  const displayedStackMemory = isStackRewound
    ? activeStackEvent?.memSnapshot || stackMemory
    : stackMemory;

  const activeQueueEvent = queueCursor > 0 ? queueHistory[queueCursor - 1] : null;
  const isQueueRewound = queueCursor > 0 && queueCursor < queueHistory.length;
  const displayedQueue = activeQueueEvent ? activeQueueEvent.queue : liveQueue;
  const displayedQueueMemory = isQueueRewound
    ? activeQueueEvent?.memSnapshot || queueMemory
    : queueMemory;

  const handleSave = () => {
    const entry = {
      id: `free-${Date.now()}`,
      name:
        expName.trim() ||
        `${placedType.toUpperCase()} (${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })})`,
      placedType,
      liveStack,
      liveQueue,
      stackBacking: stackMemory.backing,
      stackBaseAddr: stackMemory.baseAddr,
      stackElemBytes: stackMemory.elemBytes,
      queueBacking: queueMemory.backing,
      queueBaseAddr: queueMemory.baseAddr,
      queueElemBytes: queueMemory.elemBytes,
      elementsInput: largeArrayOverride ? largeArrayOverride.slice(0, 200).join(', ') : elementsInput,
      searchTarget,
      randomLen,
      randomSorted,
      arrayBaseAddr,
      arrayStride,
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
    import('../utils/localDb').then(({ idbPut }) => {
      idbPut('experiments', { ...entry, id: String(entry.id) });
    }).catch(() => {});
    setExpName('');
    onSavedCountChange?.(next.length);
  };

  const handleLoad = (item) => {
    setPlacedType(item.placedType);
    const loadedStack = Array.isArray(item.liveStack) ? item.liveStack : [10, 20];
    const loadedQueue = Array.isArray(item.liveQueue) ? item.liveQueue : [12, 24];
    setLiveStack(loadedStack);
    setStackMemory(
      createStackMemory(loadedStack, {
        backing: item.stackBacking || 'dynamic',
        baseAddr: item.stackBaseAddr || 0x1000,
        elemBytes: item.stackElemBytes || 4,
      })
    );
    setLiveQueue(loadedQueue);
    setQueueMemory(
      createQueueMemory(loadedQueue, {
        backing: item.queueBacking || 'circular',
        baseAddr: item.queueBaseAddr || 0x2000,
        elemBytes: item.queueElemBytes || 4,
      })
    );
    if (item.elementsInput) {
      setLargeArrayOverride(null);
      setElementsInput(item.elementsInput);
    }
    if (item.searchTarget) setSearchTarget(item.searchTarget);
    if (typeof item.randomLen === 'number') setRandomLen(item.randomLen);
    if (typeof item.randomSorted === 'boolean') setRandomSorted(item.randomSorted);
    if (item.arrayBaseAddr) setArrayBaseAddr(item.arrayBaseAddr);
    if (item.arrayStride) setArrayStride(item.arrayStride);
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
    import('../utils/localDb').then(({ idbDelete }) => {
      idbDelete('experiments', String(id));
    }).catch(() => {});
    onSavedCountChange?.(next.length);
  };

  const activeMeta = findWorkstationItem(placedType);
  const compareTargetMode = getCompareModeForTopic(placedType);

  const compareArrayInfo = useMemo(() => {
    if (placedType !== 'compare-search') return null;
    const t = timeline.currentStep;
    const linEvt =
      t > 0 && linearSim.totalSteps > 0
        ? linearSim.getStep(Math.min(t, linearSim.totalSteps))
        : null;
    const binEvt =
      t > 0 && binarySim.totalSteps > 0
        ? binarySim.getStep(Math.min(t, binarySim.totalSteps))
        : null;
    return {
      linearIdx: linEvt?.index,
      binaryMid: binEvt?.mid,
      binaryLow: binEvt?.low,
      binaryHigh: binEvt?.high,
      linearFound: linEvt?.foundIndex,
      binaryFound: binEvt?.foundIndex,
    };
  }, [placedType, timeline.currentStep, linearSim, binarySim]);

  const workspaceSimoContext = useMemo(() => {
    const labelMap = {
      stack: 'Stack',
      queue: 'Queue',
      'linear-search': 'Linear Search',
      'binary-search': 'Binary Search',
      'compare-search': 'Linear vs Binary Search',
      'compare-ds': 'Stack vs Queue',
      'compare-cpu': 'FCFS vs Round Robin',
      cpu: 'CPU Scheduler',
    };
    const memorySummary =
      placedType === 'stack'
        ? {
            backing: stackMemory.backing,
            baseAddr: formatHexAddress(stackMemory.baseAddr),
            elemBytes: stackMemory.elemBytes,
            capacity: stackMemory.capacity,
            lazyCount: countStackLazySlots(stackMemory, liveStack.length),
            reads: stackMemory.reads,
            writes: stackMemory.writes,
            copies: stackMemory.copies,
            lastDiff: isAr ? stackMemory.lastDiffAr : stackMemory.lastDiffEn,
          }
        : placedType === 'queue'
        ? {
            backing: queueMemory.backing,
            baseAddr: formatHexAddress(queueMemory.baseAddr),
            elemBytes: queueMemory.elemBytes,
            capacity: queueMemory.capacity,
            frontIdx: queueMemory.frontIdx,
            lazyCount: countQueueLazySlots(queueMemory),
            reads: queueMemory.reads,
            writes: queueMemory.writes,
            copies: queueMemory.copies,
            lastDiff: isAr ? queueMemory.lastDiffAr : queueMemory.lastDiffEn,
          }
        : isSearchMode
        ? {
            baseAddr: formatHexAddress(arrayBaseAddr),
            elemBytes: arrayStride,
            length: parsed.ok ? parsed.values.length : 0,
          }
        : {
            baseAddr: '0x8000',
            pcbCount: cpuProcesses.length,
          };

    return {
      activeView: 'workspace',
      pageTitle: isAr
        ? `محطة العمل • ${labelMap[placedType] || placedType}`
        : `Workstation • ${labelMap[placedType] || placedType}`,
      workspaceComponent: placedType,
      lessonId: isCpuMode ? 'cpu-scheduling' : placedType === 'compare-search' ? 'binary-search' : placedType,
      currentEvent:
        placedType === 'stack'
          ? activeStackEvent
          : placedType === 'queue'
          ? activeQueueEvent
          : timeline.currentEvent,
      pageState: {
        view: 'free-workspace',
        component: placedType,
        viewMode,
        memory: memorySummary,
        stack: placedType === 'stack' || placedType === 'compare-ds' ? liveStack : undefined,
        queue: placedType === 'queue' || placedType === 'compare-ds' ? liveQueue : undefined,
        array: isSearchMode
          ? {
              algo: placedType,
              input:
                parsed.ok && parsed.values.length > 15
                  ? `[${parsed.values.slice(0, 10).join(', ')}, …, ${parsed.values.slice(-3).join(', ')}] (n=${parsed.values.length})`
                  : elementsInput,
              target: searchTarget,
              sorted: isParsedSorted,
            }
          : undefined,
        cpu: isCpuMode
          ? { algo: cpuAlgo, quantum: cpuQuantum, processes: cpuProcesses }
          : undefined,
      },
    };
  }, [
    isAr,
    placedType,
    isSearchMode,
    isCpuMode,
    viewMode,
    activeStackEvent,
    activeQueueEvent,
    timeline.currentEvent,
    liveStack,
    liveQueue,
    stackMemory,
    queueMemory,
    arrayBaseAddr,
    arrayStride,
    parsed,
    isParsedSorted,
    elementsInput,
    searchTarget,
    cpuAlgo,
    cpuQuantum,
    cpuProcesses,
  ]);

  useEffect(() => {
    onUpdateSimoContext?.(workspaceSimoContext);
  }, [onUpdateSimoContext, workspaceSimoContext]);

  useEffect(() => () => {
    onUpdateSimoContext?.(null);
  }, [onUpdateSimoContext]);

  const showVisual = viewMode !== 'memory';
  const showMemory = viewMode !== 'visual';
  const usesTimelineBar =
    (!isCompareMode &&
      (placedType === 'linear-search' || placedType === 'binary-search' || placedType === 'cpu')) ||
    placedType === 'compare-search' ||
    placedType === 'compare-cpu';

  return (
    <div className="ws-root">
      {/* Unified Free Space Workbench Header */}
      <div className="ws-topbar fs-topbar">
        <div className="ws-topbar-group fs-topbar-start">
          <WorkspaceModeSwitcher mode="workspace" onSwitch={onNavigate} lang={lang} />
          <WorkspaceTopicPicker
            activeId={placedType}
            onSelect={handleSelectTopic}
            lang={lang}
          />
          <button
            type="button"
            className={`btn btn--sm ${isCompareMode ? 'btn--signal' : 'btn--subtle'}`}
            onClick={() => {
              if (isCompareMode) {
                handleSelectTopic(getDefaultSingleForCompare(placedType));
              } else if (compareTargetMode) {
                handleSelectTopic(compareTargetMode);
              }
            }}
            title={isAr ? 'مقارنة جنباً إلى جنب' : 'Side-by-side comparison'}
          >
            <Scale size={13} />
            <span>
              {isCompareMode
                ? isAr
                  ? 'خروج من المقارنة'
                  : 'Exit Compare'
                : isAr
                ? 'قارن'
                : 'Compare'}
            </span>
          </button>
        </div>

        <div className="ws-topbar-group fs-topbar-end">
          <div className="segmented-control" aria-label={isAr ? 'وضع العرض' : 'View Mode'}>
            {[
              { id: 'split', ar: 'مرئي + ذاكرة', en: 'Split' },
              { id: 'visual', ar: 'مرئي', en: 'Visual' },
              { id: 'memory', ar: 'ذاكرة', en: 'Memory' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`segmented-btn ${viewMode === mode.id ? 'is-active' : ''}`}
                onClick={() => setViewMode(mode.id)}
              >
                {isAr ? mode.ar : mode.en}
              </button>
            ))}
          </div>

          {!usesTimelineBar && (
            <SpeedControl
              speed={freeSpeed}
              onChange={handleSpeedSelect}
              lang={lang}
            />
          )}

          <button
            type="button"
            className={`btn btn--sm ${showSaved ? 'btn--primary' : 'btn--subtle'}`}
            onClick={() => setShowSaved((v) => !v)}
          >
            <FolderOpen size={13} />
            <span>
              {isAr ? 'المحفوظة' : 'Saved'} ({savedList.length})
            </span>
            {showSaved ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {showSaved && (
        <div className="card ws-saved-drawer">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              className="input-field"
              style={{ maxWidth: 260 }}
              value={expName}
              onChange={(e) => setExpName(e.target.value)}
              placeholder={isAr ? 'اسم التجربة للحفظ...' : 'Experiment name...'}
            />
            <button type="button" className="btn btn--sm btn--primary" onClick={handleSave}>
              <Save size={14} />
              <span>{isAr ? 'حفظ الحالية' : 'Save Current'}</span>
            </button>
          </div>
          {savedList.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {savedList.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 8px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-subtle)',
                    fontSize: '0.78rem',
                  }}
                >
                  <span>{item.name}</span>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--ghost"
                    aria-label={isAr ? `تحميل التجربة: ${item.name}` : `Load experiment: ${item.name}`}
                    title={isAr ? 'تحميل التجربة' : 'Load experiment'}
                    onClick={() => handleLoad(item)}
                  >
                    <FolderOpen size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--ghost"
                    style={{ color: 'var(--state-error)' }}
                    aria-label={isAr ? `حذف التجربة: ${item.name}` : `Delete experiment: ${item.name}`}
                    title={isAr ? 'حذف التجربة' : 'Delete experiment'}
                    onClick={() => handleDeleteSaved(item.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Organized 2-Column Workbench Layout */}
      <div className="ws-two-col">
        {/* Main Live Visual + Memory Canvas */}
        <section
          className={`card ws-canvas-card ${
            viewMode === 'visual' ? 'ws-canvas-card--visual' : viewMode === 'memory' ? 'ws-canvas-card--memory' : ''
          }`}
          data-simo-target="viz-stage"
        >
          {showVisual && placedType === 'stack' && (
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
              <StepExplanation currentEvent={activeStackEvent} hasExecuted={true} lang={lang} componentType="stack" />
            </>
          )}

          {showVisual && placedType === 'queue' && (
            <>
              <SceneRenderer
                componentType="queue"
                currentStepData={activeQueueEvent}
                currentStep={queueCursor}
                totalSteps={queueHistory.length}
                hasExecuted={true}
                lang={lang}
                animSpeed={freeSpeed}
                fallbackState={{ queue: displayedQueue, headOffset: queueHeadOffset }}
              />
              <StepExplanation currentEvent={activeQueueEvent} hasExecuted={true} lang={lang} componentType="queue" />
            </>
          )}

          {showVisual && isCompareMode && (
            <WorkspaceCompareCanvas
              mode={placedType}
              lang={lang}
              freeSpeed={freeSpeed}
              onSpeedSelect={handleSpeedSelect}
              linearSim={linearSim}
              binarySim={binarySim}
              compareTimeline={timeline}
              wasSorted={isParsedSorted}
              searchTarget={numericTarget}
              onSortArray={handleArraySort}
              stackValues={displayedStack}
              stackEvent={activeStackEvent}
              stackStep={stackCursor}
              stackTotal={stackHistory.length}
              queueValues={displayedQueue}
              queueEvent={activeQueueEvent}
              queueStep={queueCursor}
              queueTotal={queueHistory.length}
              queueHeadOffset={queueHeadOffset}
              compareDsLog={compareDsLog}
              fcfsSim={fcfsSim}
              rrSim={rrSim}
              cpuQuantum={cpuQuantum}
              cpuProcesses={cpuProcesses}
            />
          )}

          {showVisual && !isCompareMode && (placedType === 'linear-search' || placedType === 'binary-search' || placedType === 'cpu') && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>
                  {isAr ? activeMeta?.fullAr : activeMeta?.fullEn}
                </strong>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {timelineSim.totalSteps > 24 && (
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      onClick={timeline.jumpToEnd}
                    >
                      <FastForward size={13} />
                      <span>{isAr ? 'النتيجة النهائية' : 'Jump to End'}</span>
                    </button>
                  )}
                  {timeline.currentStep > 0 && !timeline.isPlaying && (
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      disabled={timelineSim.totalSteps === 0}
                      onClick={() => timeline.startPlaybackFromBeginning(timelineSim.totalSteps)}
                    >
                      <RotateCcw size={13} />
                      <span>{isAr ? 'إعادة من البداية' : 'Replay'}</span>
                    </button>
                  )}
                </div>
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
                componentType={timelineSim.rendererType}
              />
            </>
          )}

          {/* Synchronized Live Memory Inspector (RAM / Heap / PCB) */}
          {showMemory && (
            <WorkspaceMemoryPanel
              placedType={placedType}
              lang={lang}
              stackValues={displayedStack}
              stackMemory={displayedStackMemory}
              onChangeStackBacking={(backing) =>
                setStackMemory((m) => createStackMemory(liveStack, { ...m, backing }))
              }
              onChangeStackBase={(baseAddr) =>
                setStackMemory((m) => ({ ...m, baseAddr }))
              }
              onChangeStackStride={(elemBytes) =>
                setStackMemory((m) => ({ ...m, elemBytes }))
              }
              onChangeFixedCap={(fixedCapacity) =>
                setStackMemory((m) =>
                  createStackMemory(liveStack, { ...m, backing: 'fixed', fixedCapacity })
                )
              }
              onClearStackLoitering={handleStackClearLoitering}
              queueMemory={displayedQueueMemory}
              onChangeQueueBacking={(backing) =>
                setQueueMemory((m) => createQueueMemory(liveQueue, { ...m, backing }))
              }
              onChangeQueueBase={(baseAddr) =>
                setQueueMemory((m) => ({ ...m, baseAddr }))
              }
              onChangeQueueStride={(elemBytes) =>
                setQueueMemory((m) => ({ ...m, elemBytes }))
              }
              onClearQueueLoitering={handleQueueClearLoitering}
              arrayValues={parsed.ok ? parsed.values : []}
              arrayEvent={timeline.currentEvent}
              compareArrayInfo={compareArrayInfo}
              arrayBaseAddr={arrayBaseAddr}
              arrayStride={arrayStride}
              onChangeArrayBase={setArrayBaseAddr}
              onChangeArrayStride={setArrayStride}
              cpuProcesses={cpuProcesses}
              cpuEvent={timeline.currentEvent}
            />
          )}

          {/* Single-Line Scrollable Rewindable History Strip */}
          {placedType === 'stack' && stackHistory.length > 0 && (
            <div className="history-trail">
              <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', fontWeight: 700, flexShrink: 0 }}>
                {isAr ? 'السجل:' : 'History:'}
              </span>
              {stackHistory.slice(-14).map((h, i) => {
                const realIdx = Math.max(0, stackHistory.length - 14) + i;
                return (
                  <button
                    key={h.step}
                    type="button"
                    className={`chip-btn font-mono ${stackCursor === realIdx + 1 ? 'is-active' : ''}`}
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={() => {
                      setStackCursor(realIdx + 1);
                      setLiveStack([...h.stack]);
                      if (h.memSnapshot) setStackMemory(h.memSnapshot);
                    }}
                  >
                    {h.op}({h.value ?? ''})
                  </button>
                );
              })}
            </div>
          )}

          {placedType === 'queue' && queueHistory.length > 0 && (
            <div className="history-trail">
              <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', fontWeight: 700, flexShrink: 0 }}>
                {isAr ? 'السجل:' : 'History:'}
              </span>
              {queueHistory.slice(-14).map((h, i) => {
                const realIdx = Math.max(0, queueHistory.length - 14) + i;
                return (
                  <button
                    key={h.step}
                    type="button"
                    className={`chip-btn font-mono ${queueCursor === realIdx + 1 ? 'is-active' : ''}`}
                    style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                    onClick={() => {
                      setQueueCursor(realIdx + 1);
                      setLiveQueue([...h.queue]);
                      setQueueHeadOffset(h.headOffset ?? 0);
                      if (h.memSnapshot) setQueueMemory(h.memSnapshot);
                    }}
                  >
                    {h.op}({h.value ?? ''})
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Sticky Structured Controls Inspector */}
        <aside className="card ws-controls-card" data-simo-target="ws-controls">
          <div className="ws-controls-header">
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? 'أدوات التحكم' : 'Controls'}
            </strong>
            {!isCpuMode && !isCompareMode && (
              <div style={{ display: 'inline-flex', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  style={{ padding: '3px 7px' }}
                  disabled={
                    placedType === 'stack'
                      ? stackUndo.length === 0
                      : placedType === 'queue'
                      ? queueUndo.length === 0
                      : arrayUndo.length === 0
                  }
                  title={isAr ? 'تراجع (Undo)' : 'Undo'}
                  onClick={() => {
                    if (placedType === 'stack') handleStackUndo();
                    else if (placedType === 'queue') handleQueueUndo();
                    else handleArrayUndo();
                  }}
                >
                  <Undo2 size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  style={{ padding: '3px 7px' }}
                  disabled={
                    placedType === 'stack'
                      ? stackRedo.length === 0
                      : placedType === 'queue'
                      ? queueRedo.length === 0
                      : arrayRedo.length === 0
                  }
                  title={isAr ? 'إعادة (Redo)' : 'Redo'}
                  onClick={() => {
                    if (placedType === 'stack') handleStackRedo();
                    else if (placedType === 'queue') handleQueueRedo();
                    else handleArrayRedo();
                  }}
                >
                  <Redo2 size={14} />
                </button>
              </div>
            )}
          </div>

          {placedType === 'stack' && (
            <>
              <div className="ws-ctrl-section ws-ctrl-section--first">
                <span className="ws-ctrl-label">{isAr ? 'إضافة عناصر' : 'Add Values'}</span>
                <div style={{ display: 'flex', gap: 7 }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={stackInput}
                    onChange={(e) => setStackInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleStackPush();
                    }}
                    placeholder={isAr ? '35 أو 10, 20, 30' : '35 or 10, 20, 30'}
                  />
                  <button type="button" className="btn btn--sm btn--push" style={{ whiteSpace: 'nowrap' }} onClick={() => handleStackPush()}>
                    <ArrowDown size={14} />
                    <bdi dir="ltr" className="font-mono">push</bdi>
                  </button>
                </div>
                <span className="ws-ctrl-hint">
                  {isAr ? 'قيمة واحدة أو قائمة مفصولة بفاصلة.' : 'Single value or comma-separated batch.'}
                </span>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'العمليات الأساسية' : 'Core Operations'}</span>
                <div className="ws-btn-grid-3">
                  <button type="button" className="btn btn--sm btn--pop" onClick={handleStackPop}>
                    <ArrowUp size={13} />
                    <bdi dir="ltr" className="font-mono">pop</bdi>
                  </button>
                  <button type="button" className="btn btn--sm btn--peek" onClick={handleStackPeek}>
                    <Eye size={13} />
                    <bdi dir="ltr" className="font-mono">peek</bdi>
                  </button>
                  <button type="button" className="btn btn--sm btn--check" onClick={handleStackIsEmpty}>
                    <CheckCircle2 size={13} />
                    <bdi dir="ltr" className="font-mono">empty?</bdi>
                  </button>
                </div>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'تحويل وأدوات' : 'Transform & Tools'}</span>
                <div className="ws-btn-grid-2">
                  <button type="button" className="btn btn--sm btn--subtle" disabled={liveStack.length < 2} onClick={handleStackSwapTop}>
                    <ArrowLeftRight size={13} />
                    <span>{isAr ? 'تبديل القمتين' : 'Swap Top 2'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" disabled={liveStack.length < 2} onClick={handleStackReverse}>
                    <RotateCcw size={13} />
                    <span>{isAr ? 'عكس الكل' : 'Reverse'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    onClick={() => handleStackPush(Math.floor(Math.random() * 90) + 10)}
                  >
                    <Dices size={13} />
                    <span>{isAr ? 'عشوائي' : 'Random'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleStackClear}>
                    <Trash2 size={13} />
                    <span>{isAr ? 'تفريغ' : 'Clear'}</span>
                  </button>
                </div>
              </div>

              <div className="ws-ctrl-section">
                <WorkspaceCommandBar
                  placedType="stack"
                  lang={lang}
                  isRunning={isScriptRunning}
                  onRunCommands={handleRunCommands}
                  collapsible={true}
                  defaultOpen={false}
                />
              </div>
            </>
          )}

          {placedType === 'queue' && (
            <>
              <div className="ws-ctrl-section ws-ctrl-section--first">
                <span className="ws-ctrl-label">{isAr ? 'إضافة عناصر' : 'Add Values'}</span>
                <div style={{ display: 'flex', gap: 7 }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={queueInput}
                    onChange={(e) => setQueueInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleQueueEnqueue();
                    }}
                    placeholder={isAr ? '36 أو 40, 50, 60' : '36 or 40, 50, 60'}
                  />
                  <button type="button" className="btn btn--sm btn--push" style={{ whiteSpace: 'nowrap' }} onClick={() => handleQueueEnqueue()}>
                    <Plus size={14} />
                    <bdi dir="ltr" className="font-mono">enqueue</bdi>
                  </button>
                </div>
                <span className="ws-ctrl-hint">
                  {isAr ? 'راقب الالتفاف الدائري في RAM عند الامتلاء.' : 'Watch circular wrap-around in RAM.'}
                </span>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'العمليات الأساسية' : 'Core Operations'}</span>
                <div className="ws-btn-grid-2">
                  <button type="button" className="btn btn--sm btn--pop" onClick={handleQueueDequeue}>
                    <bdi dir="ltr" className="font-mono">dequeue()</bdi>
                  </button>
                  <button type="button" className="btn btn--sm btn--peek" onClick={handleQueueFront}>
                    <bdi dir="ltr" className="font-mono">front()</bdi>
                  </button>
                  <button type="button" className="btn btn--sm btn--peek" onClick={handleQueueRear}>
                    <bdi dir="ltr" className="font-mono">rear()</bdi>
                  </button>
                  <button type="button" className="btn btn--sm btn--check" onClick={handleQueueIsEmpty}>
                    <bdi dir="ltr" className="font-mono">is_empty()</bdi>
                  </button>
                </div>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'تحويل وأدوات' : 'Transform & Tools'}</span>
                <div className="ws-btn-grid-3">
                  <button type="button" className="btn btn--sm btn--subtle" disabled={liveQueue.length < 2} onClick={handleQueueReverse}>
                    <RotateCcw size={13} />
                    <span>{isAr ? 'عكس' : 'Reverse'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    onClick={() => handleQueueEnqueue(Math.floor(Math.random() * 90) + 10)}
                  >
                    <Dices size={13} />
                    <span>{isAr ? 'عشوائي' : 'Random'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleQueueClear}>
                    <Trash2 size={13} />
                    <span>{isAr ? 'تفريغ' : 'Clear'}</span>
                  </button>
                </div>
              </div>

              <div className="ws-ctrl-section">
                <WorkspaceCommandBar
                  placedType="queue"
                  lang={lang}
                  isRunning={isScriptRunning}
                  onRunCommands={handleRunCommands}
                  collapsible={true}
                  defaultOpen={false}
                />
              </div>
            </>
          )}

          {placedType === 'compare-ds' && (
            <>
              <div className="ws-ctrl-section ws-ctrl-section--first">
                <span className="ws-ctrl-label">{isAr ? 'إدخال مشترك للاثنين' : 'Shared Input (Both)'}</span>
                <div style={{ display: 'flex', gap: 7 }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={compareDsInput}
                    onChange={(e) => setCompareDsInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCompareInsertBoth();
                    }}
                    placeholder={isAr ? '15 أو 10, 20, 30' : '15 or 10, 20, 30'}
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--push"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={() => handleCompareInsertBoth()}
                  >
                    <Plus size={14} />
                    <span>{isAr ? 'إضافة' : 'Insert'}</span>
                  </button>
                </div>
                <span className="ws-ctrl-hint">
                  {isAr ? 'ينفّذ push على Stack و enqueue على Queue معاً.' : 'Runs push() on Stack and enqueue() on Queue together.'}
                </span>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'عمليات متزامنة' : 'Synced Operations'}</span>
                <div className="ws-btn-grid-2">
                  <button type="button" className="btn btn--sm btn--pop" onClick={handleCompareRemoveBoth}>
                    <span>{isAr ? 'إخراج (pop/deq)' : 'Remove Both'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--peek" onClick={handleCompareInspectBoth}>
                    <span>{isAr ? 'معاينة (peek/front)' : 'Inspect Both'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    onClick={() => handleCompareInsertBoth(generateRandomIntArray(4, { sorted: false }))}
                  >
                    <Dices size={13} />
                    <span>{isAr ? '4 قيم عشوائية' : 'Random 4'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleCompareClearBoth}>
                    <Trash2 size={13} />
                    <span>{isAr ? 'تفريغ الكل' : 'Clear Both'}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {isSearchMode && (
            <>
              <div className="ws-ctrl-section ws-ctrl-section--first">
                <span className="ws-ctrl-label">
                  {isAr ? 'عناصر المصفوفة' : 'Array Values'}
                  <span className="font-mono" style={{ fontWeight: 600 }}>
                    n = {parsed.ok ? parsed.values.length.toLocaleString() : 0}
                  </span>
                </span>
                {largeArrayOverride ? (
                  <div className="ws-large-array-pill">
                    <code dir="ltr">
                      [{largeArrayOverride.slice(0, 6).join(', ')}, …, {largeArrayOverride.slice(-3).join(', ')}]
                    </code>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.73rem', color: 'var(--ink-secondary)' }}>
                        {isAr
                          ? 'مصفوفة كبيرة معروضة بتقنية الشريط الافتراضي السريع.'
                          : 'Large array rendered via fast virtualized strip.'}
                      </span>
                      <button
                        type="button"
                        className="chip-btn is-active"
                        onClick={() => {
                          setLargeArrayOverride(null);
                          setRandomLen(10);
                          setElementsInput('5, 9, 13, 17, 24, 31, 38, 45, 52, 60');
                          setSearchTarget('45');
                          timeline.reset();
                        }}
                      >
                        {isAr ? 'تعديل مصفوفة صغيرة' : 'Manual Input'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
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
                      <div className="alert-box alert-box--error" style={{ padding: '7px 9px', fontSize: '0.76rem' }}>
                        <AlertTriangle size={14} />
                        <span>{isAr ? parsed.errorAr : parsed.errorEn}</span>
                      </div>
                    )}
                  </>
                )}

                <div className="ws-btn-grid-4 fs-quick-array-row">
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleArraySort}>
                    {isAr ? 'ترتيب' : 'Sort'}
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleArrayReverse}>
                    {isAr ? 'عكس' : 'Rev'}
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleArrayShuffle} title={isAr ? 'خلط' : 'Shuffle'}>
                    <Shuffle size={12} />
                    <span>{isAr ? 'خلط' : 'Mix'}</span>
                  </button>
                  <button type="button" className="btn btn--sm btn--subtle" onClick={handleGenerateRandomArray} title={isAr ? 'توليد مصفوفة عشوائية' : 'Generate random array'}>
                    <Dices size={12} />
                    <span>{isAr ? 'عشوائي' : 'Rand'}</span>
                  </button>
                </div>
              </div>

              <div className="ws-ctrl-section">
                <span className="ws-ctrl-label">{isAr ? 'هدف البحث (Target)' : 'Search Target'}</span>
                <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                  <input
                    type="text"
                    className="input-field input-field--mono"
                    value={searchTarget}
                    onChange={(e) => {
                      setSearchTarget(e.target.value);
                      timeline.reset();
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={handleSetMissingTarget}
                  >
                    {isAr ? 'مفقود (-1)' : 'Missing (-1)'}
                  </button>
                </div>
                {placedType === 'binary-search' && parsed.ok && !isParsedSorted && (
                  <div className="alert-box alert-box--info" style={{ padding: '6px 9px', fontSize: '0.74rem', justifyContent: 'space-between', gap: 6 }}>
                    <span>{isAr ? 'تم ترتيب نسخة للبحث الثنائي.' : 'Using a sorted copy for Binary Search.'}</span>
                    <button type="button" className="chip-btn is-active" onClick={handleArraySort}>
                      {isAr ? 'رتّب' : 'Sort'}
                    </button>
                  </div>
                )}
              </div>

              <div className="ws-ctrl-section fs-disclosure-stack">
                <WsDisclosure
                  title={isAr ? 'مولّد مصفوفة عشوائية' : 'Random Generator'}
                  badge={`n=${Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(randomLen) || 10))).toLocaleString()}`}
                  defaultOpen={false}
                >
                  <div className="ws-rand-row">
                    <label className="ws-labeled-input" style={{ width: 108 }}>
                      <span>n (≥ 2)</span>
                      <input
                        type="number"
                        min={2}
                        max={MAX_WORKSTATION_ARRAY_LEN}
                        className="input-field input-field--mono"
                        value={randomLen}
                        onChange={(e) => setRandomLen(e.target.value)}
                      />
                    </label>
                    <label className="ws-sorted-toggle">
                      <input
                        type="checkbox"
                        checked={randomSorted}
                        onChange={(e) => setRandomSorted(e.target.checked)}
                      />
                      <span>{isAr ? 'مرتّبة' : 'Sorted'}</span>
                    </label>
                  </div>
                  <div className="ws-rand-presets">
                    {[
                      { n: 10, label: 'n=10' },
                      { n: 50, label: 'n=50' },
                      { n: 200, label: 'n=200' },
                      { n: 1000, label: 'n=1K' },
                      { n: 10000, label: 'n=10K' },
                    ].map((preset) => (
                      <button
                        key={preset.n}
                        type="button"
                        className={`chip-btn font-mono ${Number(randomLen) === preset.n ? 'is-active' : ''}`}
                        style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                        onClick={() => setRandomLen(preset.n)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle fs-action-outline"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={handleGenerateRandomArray}
                  >
                    <Dices size={14} />
                    <span>
                      {isAr
                        ? `توليد عشوائي (${Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(randomLen) || 10))).toLocaleString()})`
                        : `Generate Random (${Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(randomLen) || 10))).toLocaleString()})`}
                    </span>
                  </button>
                </WsDisclosure>

                <WsDisclosure
                  title={isAr ? 'تعديل مباشر للعناصر' : 'Direct Index Edit'}
                  defaultOpen={false}
                >
                  <div className="ws-array-mutate-grid" dir="ltr">
                    <label className="ws-labeled-input">
                      <span>index (i)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, parsed.ok ? parsed.values.length - 1 : 0)}
                        className="input-field input-field--mono"
                        value={arrMutIdx}
                        onChange={(e) => setArrMutIdx(e.target.value)}
                        placeholder="0"
                      />
                    </label>
                    <label className="ws-labeled-input">
                      <span>value</span>
                      <input
                        type="number"
                        className="input-field input-field--mono"
                        value={arrMutVal}
                        onChange={(e) => setArrMutVal(e.target.value)}
                        placeholder="42"
                      />
                    </label>
                    <label className="ws-labeled-input">
                      <span>swap (j)</span>
                      <input
                        type="number"
                        min={0}
                        max={Math.max(0, parsed.ok ? parsed.values.length - 1 : 0)}
                        className="input-field input-field--mono"
                        value={arrSwapJ}
                        onChange={(e) => setArrSwapJ(e.target.value)}
                        placeholder="1"
                      />
                    </label>
                  </div>

                  <div className="ws-btn-grid-2">
                    <button type="button" className="btn btn--sm btn--subtle" onClick={() => handleArraySet()}>
                      Set [i]
                    </button>
                    <button type="button" className="btn btn--sm btn--subtle" onClick={() => handleArrayInsert()}>
                      Insert [i]
                    </button>
                    <button type="button" className="btn btn--sm btn--subtle" onClick={() => handleArrayDelete()}>
                      Delete [i]
                    </button>
                    <button type="button" className="btn btn--sm btn--subtle" onClick={() => handleArraySwap()}>
                      Swap(i, j)
                    </button>
                  </div>
                </WsDisclosure>

                <WorkspaceCommandBar
                  placedType={placedType}
                  lang={lang}
                  isRunning={isScriptRunning}
                  onRunCommands={handleRunCommands}
                  collapsible={true}
                  defaultOpen={false}
                />
              </div>
            </>
          )}

          {isCpuMode && (
            <>
              <div className="ws-ctrl-section ws-ctrl-section--first">
                {placedType === 'cpu' && (
                  <>
                    <span className="ws-ctrl-label">{isAr ? 'خوارزمية الجدولة' : 'Scheduling Algorithm'}</span>
                    <div className="segmented-control" style={{ width: '100%' }}>
                      <button
                        type="button"
                        style={{ flex: 1, justifyContent: 'center' }}
                        className={`segmented-btn ${cpuAlgo === 'fcfs' ? 'is-active' : ''}`}
                        onClick={() => {
                          setCpuAlgo('fcfs');
                          timeline.reset();
                        }}
                      >
                        FCFS
                      </button>
                      <button
                        type="button"
                        style={{ flex: 1, justifyContent: 'center' }}
                        className={`segmented-btn ${cpuAlgo === 'rr' ? 'is-active' : ''}`}
                        onClick={() => {
                          setCpuAlgo('rr');
                          timeline.reset();
                        }}
                      >
                        Round Robin
                      </button>
                    </div>
                  </>
                )}

                {(cpuAlgo === 'rr' || placedType === 'compare-cpu') && (
                  <label className="ws-labeled-input">
                    <span>{isAr ? 'شريحة الوقت (Time Quantum 1–25)' : 'Time Quantum (1–25)'}</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      className="input-field input-field--mono"
                      value={cpuQuantum}
                      onChange={(e) => {
                        setCpuQuantum(Math.max(1, Math.min(25, Number(e.target.value) || 2)));
                        timeline.reset();
                      }}
                    />
                  </label>
                )}
              </div>

              <div className="ws-ctrl-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="ws-ctrl-label">
                    {isAr ? 'العمليات (Burst 1–50)' : 'Processes (Burst 1–50)'}
                  </span>
                  <div style={{ display: 'inline-flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      title={isAr ? 'عمليات عشوائية' : 'Random'}
                      onClick={() => {
                        const count = Math.floor(Math.random() * 3) + 3;
                        setCpuProcesses(
                          Array.from({ length: count }, (_, i) => ({
                            id: `P${i + 1}`,
                            burst: Math.floor(Math.random() * 8) + 2,
                          }))
                        );
                        timeline.reset();
                      }}
                    >
                      <Dices size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      title={isAr ? 'إعادة الضبط' : 'Reset'}
                      onClick={() => {
                        setCpuProcesses(DEFAULT_CPU_PROCESSES);
                        setCpuQuantum(2);
                        timeline.reset();
                      }}
                    >
                      <RotateCcw size={12} />
                    </button>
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
                        <span>{isAr ? 'إضافة' : 'Add'}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 230, overflowY: 'auto' }}>
                  {cpuProcesses.map((proc, idx) => (
                    <div key={proc.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CodeToken tone="brand">{proc.id}</CodeToken>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        className="input-field input-field--mono"
                        value={proc.burst}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                          setCpuProcesses((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, burst: val } : p))
                          );
                          timeline.reset();
                        }}
                      />
                      {cpuProcesses.length > 2 && (
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          style={{ color: 'var(--state-error)' }}
                          onClick={() => {
                            setCpuProcesses((prev) => prev.filter((_, i) => i !== idx));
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

          <div className="ws-controls-footer">
            <CodeToken tone="brand">Time: {activeMeta?.time}</CodeToken>
            <CodeToken>Space: {activeMeta?.space}</CodeToken>
          </div>
        </aside>
      </div>
    </div>
  );
}
