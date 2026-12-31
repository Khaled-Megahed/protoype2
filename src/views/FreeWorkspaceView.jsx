import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { Scene3DRenderer } from '../components/viz3d/Scene3DRenderer';
import { WorkspaceCompareCanvas } from '../components/workspace/WorkspaceCompareCanvas';
import { WorkspaceComparePicker } from '../components/workspace/WorkspaceComparePicker';
import { WorkspaceControlDock } from '../components/workspace/WorkspaceControlDock';
import {
  getComparisonContext,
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
import { useSimoVizController } from '../hooks/useSimoVizController';
import { clampPlaybackSpeed, useTimeline } from '../hooks/useTimeline';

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

function formatOpValue(val) {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  return String(val);
}

function hasVisibleOperationResult(event, componentType) {
  if (!event) return false;
  if (event.error) return true;
  if (componentType === 'stack' || componentType === 'queue') {
    return ['pop', 'peek', 'dequeue', 'front', 'rear', 'is_empty'].includes(event.op);
  }
  return (
    (componentType === 'linear-search' || componentType === 'binary-search') &&
    event.foundIndex !== null &&
    event.foundIndex !== undefined
  );
}

function OperationResultPill({ event, componentType, reducedMotion = false }) {
  if (!event) return null;

  const pillAnim = reducedMotion
    ? { initial: false, animate: { opacity: 1 }, transition: { duration: 0.01 } }
    : {
        initial: { opacity: 0, scale: 0.94, y: 2 },
        animate: { opacity: 1, scale: 1, y: 0 },
        transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
      };

  if (event.error) {
    const label = /overflow/i.test(event.error)
      ? 'Stack Overflow'
      : /queue/i.test(event.error)
      ? 'Queue Underflow'
      : 'Stack Underflow';
    return (
      <motion.div
        key={`err-${event.seq ?? event.step ?? label}`}
        role="status"
        aria-live="polite"
        className="ws-op-result is-error"
        dir="ltr"
        {...pillAnim}
      >
        {label}
      </motion.div>
    );
  }

  if (componentType === 'stack' || componentType === 'queue') {
    if (['pop', 'peek', 'dequeue', 'front', 'rear', 'is_empty'].includes(event.op)) {
      return (
        <motion.div
          key={`op-${event.seq ?? event.step ?? event.op}-${String(event.result)}`}
          role="status"
          aria-live="polite"
          className="ws-op-result is-value"
          dir="ltr"
          {...pillAnim}
        >
          {event.op}() → {formatOpValue(event.result)}
        </motion.div>
      );
    }
    return null;
  }

  if (
    (componentType === 'linear-search' || componentType === 'binary-search') &&
    event.foundIndex !== null &&
    event.foundIndex !== undefined
  ) {
    const found = event.foundIndex >= 0;
    return (
      <motion.div
        key={`hit-${event.foundIndex}`}
        role="status"
        aria-live="polite"
        className={`ws-op-result ${found ? 'is-success' : 'is-muted'}`}
        dir="ltr"
        {...pillAnim}
      >
        {found ? `Found [${event.foundIndex}]` : 'Not Found (-1)'}
      </motion.div>
    );
  }

  return null;
}

export function FreeWorkspaceView({
  lang = 'ar',
  initialComponent = 'stack',
  onTopicChange = null,
  onSavedCountChange,
  onUpdateSimoContext = null,
}) {
  const isAr = lang === 'ar';
  const reducedMotion = Boolean(useReducedMotion());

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
  // Live Interactive Stack State
  const [liveStack, setLiveStack] = useState([10, 20]);
  const [stackInput, setStackInput] = useState('35');
  const [stackLastEvent, setStackLastEvent] = useState(null);
  const [stackUndo, setStackUndo] = useState([]);
  const [stackRedo, setStackRedo] = useState([]);
  const [stackOpSeq, setStackOpSeq] = useState(0);
  const [stackLastAction, setStackLastAction] = useState(null);

  // Live Interactive Queue State
  const [liveQueue, setLiveQueue] = useState([12, 24]);
  const [queueInput, setQueueInput] = useState('36');
  const [queueLastEvent, setQueueLastEvent] = useState(null);
  const [queueHeadOffset, setQueueHeadOffset] = useState(0);
  const [queueUndo, setQueueUndo] = useState([]);
  const [queueRedo, setQueueRedo] = useState([]);
  const [queueOpSeq, setQueueOpSeq] = useState(0);
  const [queueLastAction, setQueueLastAction] = useState(null);

  // Compare mode origin tracking & Stack vs Queue shared/independent input
  const [compareOrigin, setCompareOrigin] = useState(null);
  const [comparePrimary, setComparePrimary] = useState(null);
  const [compareDsScope, setCompareDsScope] = useState('both');
  const [compareDsInput, setCompareDsInput] = useState('15');

  // Search Array State (Linear Search, Binary Search & Compare Search)
  const [elementsInput, setElementsInput] = useState('5, 9, 13, 17, 24, 31, 38, 45');
  const [largeArrayOverride, setLargeArrayOverride] = useState(null);
  const [searchTarget, setSearchTarget] = useState('31');
  const [randomLen, setRandomLen] = useState(10);
  const [arrayUndo, setArrayUndo] = useState([]);
  const [arrayRedo, setArrayRedo] = useState([]);

  // CPU State
  const [cpuProcesses, setCpuProcesses] = useState(DEFAULT_CPU_PROCESSES);
  const [cpuAlgo, setCpuAlgo] = useState('rr');
  const [cpuQuantum, setCpuQuantum] = useState(2);

  const [expName, setExpName] = useState('');
  const [savedList, setSavedList] = useState(() => loadSaved());
  const [stageNotice, setStageNotice] = useState(null);

  const showBinarySortedNotice = useCallback(() => {
    setStageNotice({
      id: Date.now(),
      ar: 'Binary Search يعمل على مصفوفة مرتّبة فقط',
      en: 'Binary Search works only on a sorted array',
    });
  }, []);

  useEffect(() => {
    if (!stageNotice) return undefined;
    const timer = setTimeout(() => setStageNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [stageNotice]);

  // Snapshot helpers for Undo / Redo
  const pushStackUndoSnap = () => {
    setStackUndo((prev) => [...prev.slice(-19), { values: [...liveStack] }]);
    setStackRedo([]);
  };

  const pushQueueUndoSnap = () => {
    setQueueUndo((prev) => [
      ...prev.slice(-19),
      { values: [...liveQueue], headOffset: queueHeadOffset },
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

  // Apply Stack operation without storing textual history logs
  const commitStackState = (op, value, nextStack, result, error = null) => {
    const nextSeq = stackOpSeq + 1;
    setLiveStack(nextStack);
    setStackLastEvent({ seq: nextSeq, kind: 'stack', op, value, result, error });
    setStackLastAction(op);
    setStackOpSeq(nextSeq);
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
    const runningStack = [...liveStack, ...vals];
    const nextSeq = stackOpSeq + 1;
    setLiveStack(runningStack);
    setStackLastEvent({
      seq: nextSeq,
      kind: 'stack',
      op: 'push',
      value: vals.length > 1 ? `+${vals.length}` : vals[0],
      result: null,
      error: null,
    });
    setStackLastAction('push');
    setStackOpSeq(nextSeq);

    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setStackInput(String(vals[0] + 5));
    }
  };

  const handleStackPop = () => {
    pushStackUndoSnap();
    if (liveStack.length === 0) {
      commitStackState('pop', null, [], null, 'Stack Underflow: empty stack.');
      return;
    }
    const popped = liveStack[liveStack.length - 1];
    commitStackState('pop', popped, liveStack.slice(0, -1), popped);
  };

  const handleStackPeek = () => {
    if (liveStack.length === 0) {
      commitStackState('peek', null, [], null, 'Stack Underflow: empty stack.');
      return;
    }
    const top = liveStack[liveStack.length - 1];
    commitStackState('peek', top, [...liveStack], top);
  };

  const handleStackIsEmpty = () => {
    commitStackState('is_empty', null, [...liveStack], liveStack.length === 0);
  };

  const handleStackClear = () => {
    pushStackUndoSnap();
    setLiveStack([]);
    setStackLastEvent(null);
    setStackLastAction('clear');
    setStackOpSeq((n) => n + 1);
  };

  const handleStackUndo = () => {
    if (stackUndo.length === 0) return;
    const prev = stackUndo[stackUndo.length - 1];
    setStackRedo((r) => [...r, { values: [...liveStack] }]);
    setStackUndo((u) => u.slice(0, -1));
    setLiveStack(prev.values);
    setStackLastEvent(null);
  };

  const handleStackRedo = () => {
    if (stackRedo.length === 0) return;
    const next = stackRedo[stackRedo.length - 1];
    setStackUndo((u) => [...u, { values: [...liveStack] }]);
    setStackRedo((r) => r.slice(0, -1));
    setLiveStack(next.values);
    setStackLastEvent(null);
  };

  // Queue operations without storing textual history logs
  const commitQueueState = (op, value, nextQueue, result, error = null) => {
    const nextSeq = queueOpSeq + 1;
    setLiveQueue(nextQueue);
    setQueueLastEvent({ seq: nextSeq, kind: 'queue', op, value, result, error });
    setQueueLastAction(op);
    setQueueOpSeq(nextSeq);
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
    const runningQueue = [...liveQueue, ...vals];
    const nextSeq = queueOpSeq + 1;
    setLiveQueue(runningQueue);
    setQueueLastEvent({
      seq: nextSeq,
      kind: 'queue',
      op: 'enqueue',
      value: vals.length > 1 ? `+${vals.length}` : vals[0],
      result: null,
      error: null,
    });
    setQueueLastAction('enqueue');
    setQueueOpSeq(nextSeq);

    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setQueueInput(String(vals[0] + 6));
    }
  };

  const handleQueueDequeue = () => {
    pushQueueUndoSnap();
    if (liveQueue.length === 0) {
      commitQueueState('dequeue', null, [], null, 'Queue Underflow: empty queue.');
      return;
    }
    const front = liveQueue[0];
    setQueueHeadOffset((prev) => prev + 1);
    commitQueueState('dequeue', front, liveQueue.slice(1), front);
  };

  const handleQueueFront = () => {
    if (liveQueue.length === 0) {
      commitQueueState('front', null, [], null, 'Queue Underflow: empty queue.');
      return;
    }
    commitQueueState('front', liveQueue[0], [...liveQueue], liveQueue[0]);
  };

  const handleQueueRear = () => {
    if (liveQueue.length === 0) {
      commitQueueState('rear', null, [], null, 'Queue Underflow: empty queue.');
      return;
    }
    const rearVal = liveQueue[liveQueue.length - 1];
    commitQueueState('rear', rearVal, [...liveQueue], rearVal);
  };

  const handleQueueIsEmpty = () => {
    commitQueueState('is_empty', null, [...liveQueue], liveQueue.length === 0);
  };

  const handleQueueClear = () => {
    pushQueueUndoSnap();
    setLiveQueue([]);
    setQueueLastEvent(null);
    setQueueHeadOffset(0);
    setQueueLastAction('clear');
    setQueueOpSeq((n) => n + 1);
  };

  const handleQueueUndo = () => {
    if (queueUndo.length === 0) return;
    const prev = queueUndo[queueUndo.length - 1];
    setQueueRedo((r) => [...r, { values: [...liveQueue], headOffset: queueHeadOffset }]);
    setQueueUndo((u) => u.slice(0, -1));
    setLiveQueue(prev.values);
    setQueueHeadOffset(prev.headOffset);
    setQueueLastEvent(null);
  };

  const handleQueueRedo = () => {
    if (queueRedo.length === 0) return;
    const next = queueRedo[queueRedo.length - 1];
    setQueueUndo((u) => [...u, { values: [...liveQueue], headOffset: queueHeadOffset }]);
    setQueueRedo((r) => r.slice(0, -1));
    setLiveQueue(next.values);
    setQueueHeadOffset(next.headOffset);
    setQueueLastEvent(null);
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
      const normalized = normalizeTopicId(nextId);
      setPlacedType(normalized);
      setStageNotice(null);
      if (normalized === 'binary-search' && parsed.ok && !isParsedSorted) {
        const sorted = [...parsed.values].sort((a, b) => a - b);
        if (sorted.length > 200) {
          setLargeArrayOverride(sorted);
        } else {
          setLargeArrayOverride(null);
          setElementsInput(sorted.join(', '));
        }
      }
      if (!normalized.startsWith('compare-')) {
        setCompareOrigin(null);
        setComparePrimary(null);
        setCompareDsScope('both');
      }
      timeline.reset();
    },
    [timeline, setPlacedType, parsed, isParsedSorted]
  );

  const handleStartCompare = useCallback(
    (candidate) => {
      if (!candidate?.compareMode) return;
      if (!placedType.startsWith('compare-')) {
        setCompareOrigin({ topic: placedType, cpuAlgo });
        setComparePrimary(placedType === 'cpu' ? cpuAlgo : placedType);
        setCompareDsScope('both');
      }
      setPlacedType(candidate.compareMode);
      setStageNotice(null);
      timeline.reset();
    },
    [placedType, cpuAlgo, setPlacedType, timeline]
  );

  const handleExitCompare = useCallback(() => {
    const targetTopic = compareOrigin?.topic || getDefaultSingleForCompare(placedType);
    if (targetTopic === 'cpu' && compareOrigin?.cpuAlgo) {
      setCpuAlgo(compareOrigin.cpuAlgo);
    }
    setCompareOrigin(null);
    setComparePrimary(null);
    setCompareDsScope('both');
    setPlacedType(targetTopic);
    setStageNotice(null);
    timeline.reset();
  }, [compareOrigin, placedType, setPlacedType, timeline]);

  // Shared & independent Compare Stack vs Queue handlers
  const handleCompareInsertBoth = (customVal) => {
    const raw = customVal !== undefined ? customVal : compareDsInput;
    const vals = Array.isArray(raw) ? raw : parseBatchValues(raw);
    if (vals.length === 0) return;
    if (compareDsScope === 'both' || compareDsScope === 'stack') handleStackPush(vals);
    if (compareDsScope === 'both' || compareDsScope === 'queue') handleQueueEnqueue(vals);
    if (customVal === undefined && vals.length === 1 && typeof vals[0] === 'number') {
      setCompareDsInput(String(vals[0] + 10));
    }
  };

  const handleCompareRemoveBoth = () => {
    if (compareDsScope === 'both' || compareDsScope === 'stack') handleStackPop();
    if (compareDsScope === 'both' || compareDsScope === 'queue') handleQueueDequeue();
  };

  const handleCompareInspectBoth = () => {
    if (compareDsScope === 'both' || compareDsScope === 'stack') handleStackPeek();
    if (compareDsScope === 'both' || compareDsScope === 'queue') handleQueueFront();
  };

  const handleCompareClearBoth = () => {
    if (compareDsScope === 'both' || compareDsScope === 'stack') handleStackClear();
    if (compareDsScope === 'both' || compareDsScope === 'queue') handleQueueClear();
  };

  const handleGenerateRandomArray = () => {
    const n = Math.max(2, Math.min(MAX_WORKSTATION_ARRAY_LEN, Math.round(Number(randomLen) || 10)));
    setRandomLen(n);
    const shouldSort = placedType === 'binary-search' || placedType === 'compare-search';
    const arr = generateRandomIntArray(n, { sorted: shouldSort });
    applyArrayUpdate(arr);
    // Pick a value near 72% depth so Linear vs Binary comparison is striking
    const pickIdx = Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * 0.72)));
    setSearchTarget(String(arr[pickIdx]));
    if (placedType === 'binary-search') {
      showBinarySortedNotice();
    }
  };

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

  const handleArrayClear = () => {
    if (!largeArrayOverride && !elementsInput.trim()) return;
    pushArrayUndoSnap();
    setLargeArrayOverride(null);
    setElementsInput('');
    timeline.reset();
  };

  const handleArraySort = () => {
    if (!parsed.ok) return;
    setStageNotice(null);
    applyArrayUpdate([...parsed.values].sort((a, b) => a - b));
  };

  const handleArrayShuffle = () => {
    if (placedType === 'binary-search') {
      showBinarySortedNotice();
      return;
    }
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
      'timeline_step',
      'reset',
      'clear',
    ],
    (action) => {
      if (action.type === 'switch_component') {
        handleSelectTopic(action.value);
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
    timeline.setSpeed(clampPlaybackSpeed(val));
  };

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
      elementsInput: largeArrayOverride ? largeArrayOverride.slice(0, 200).join(', ') : elementsInput,
      searchTarget,
      randomLen,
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
    setLiveQueue(loadedQueue);
    if (item.elementsInput) {
      setLargeArrayOverride(null);
      setElementsInput(item.elementsInput);
    }
    if (item.searchTarget) setSearchTarget(item.searchTarget);
    if (typeof item.randomLen === 'number') setRandomLen(item.randomLen);
    if (item.cpuProcesses) setCpuProcesses(item.cpuProcesses);
    if (item.cpuAlgo) setCpuAlgo(item.cpuAlgo);
    if (item.cpuQuantum) setCpuQuantum(item.cpuQuantum);
    setStackLastEvent(null);
    setQueueLastEvent(null);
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

    return {
      activeView: 'workspace',
      pageTitle: isAr
        ? `محطة العمل • ${labelMap[placedType] || placedType}`
        : `Workstation • ${labelMap[placedType] || placedType}`,
      workspaceComponent: placedType,
      lessonId: isCpuMode ? 'cpu-scheduling' : placedType === 'compare-search' ? 'binary-search' : placedType,
      currentEvent:
        placedType === 'stack'
          ? stackLastEvent
          : placedType === 'queue'
          ? queueLastEvent
          : timeline.currentEvent,
      pageState: {
        view: 'free-workspace',
        component: placedType,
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
    stackLastEvent,
    queueLastEvent,
    timeline.currentEvent,
    liveStack,
    liveQueue,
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

  const usesTimelineBar =
    (!isCompareMode &&
      (placedType === 'linear-search' || placedType === 'binary-search' || placedType === 'cpu')) ||
    placedType === 'compare-search' ||
    placedType === 'compare-cpu';

  const activeCanvasEvent =
    placedType === 'stack'
      ? stackLastEvent
      : placedType === 'queue'
      ? queueLastEvent
      : timeline.currentEvent;

  const statusComponentType =
    placedType === 'stack' || placedType === 'queue'
      ? placedType
      : timelineSim.rendererType;
  const showStatusPill =
    !isCompareMode && hasVisibleOperationResult(activeCanvasEvent, statusComponentType);

  const compareDisplayLabel = useMemo(() => {
    if (!isCompareMode) return null;
    const ctx = getComparisonContext(placedType, { cpuAlgo, primarySide: comparePrimary });
    const opponent = ctx.candidates.find((c) => c.id === ctx.activeCandidateId);
    if (!ctx.primary || !opponent) return null;
    return `${ctx.primary.label} vs ${opponent.label}`;
  }, [isCompareMode, placedType, cpuAlgo, comparePrimary]);

  return (
    <div className="ws-root">
      {/* Minimal Workspace Header: Topic & Compare */}
      <div className="ws-topbar fs-topbar">
        <div className="ws-topbar-group fs-topbar-start">
          <WorkspaceTopicPicker
            activeId={placedType}
            displayLabelOverride={compareDisplayLabel}
            onSelect={handleSelectTopic}
            lang={lang}
          />
          <WorkspaceComparePicker
            activeTopicId={placedType}
            cpuAlgo={cpuAlgo}
            isCompareMode={isCompareMode}
            primarySide={comparePrimary}
            onStartCompare={handleStartCompare}
            onExitCompare={handleExitCompare}
            lang={lang}
          />
        </div>
      </div>

      {/* Full-Viewport Focused Stage */}
      <div className="ws-stage-layout">
        <section
          className="card ws-canvas-card ws-canvas-card--focused"
          data-simo-target="viz-stage"
        >
          {/* Priority 1 — Main 3D Interactive Visualization */}
          <div className="ws-viz-region">
            {placedType === 'stack' && (
              <Scene3DRenderer
                componentType="stack"
                currentStepData={stackLastEvent}
                currentStep={0}
                totalSteps={0}
                lang={lang}
                animSpeed={1}
                opSeq={stackOpSeq}
                lastAction={stackLastAction}
                fallbackState={{ stack: liveStack }}
              />
            )}

            {placedType === 'queue' && (
              <Scene3DRenderer
                componentType="queue"
                currentStepData={queueLastEvent}
                currentStep={0}
                totalSteps={0}
                lang={lang}
                animSpeed={1}
                opSeq={queueOpSeq}
                lastAction={queueLastAction}
                fallbackState={{ queue: liveQueue, headOffset: queueHeadOffset }}
              />
            )}

            {isCompareMode && (
              <WorkspaceCompareCanvas
                mode={placedType}
                primarySide={comparePrimary}
                lang={lang}
                freeSpeed={usesTimelineBar ? timeline.speed : 1}
                linearSim={linearSim}
                binarySim={binarySim}
                compareTimeline={timeline}
                searchTarget={numericTarget}
                onSelectTarget={(val) => {
                  setSearchTarget(val);
                  timeline.reset();
                }}
                stackValues={liveStack}
                stackEvent={stackLastEvent}
                stackOpSeq={stackOpSeq}
                stackLastAction={stackLastAction}
                queueValues={liveQueue}
                queueEvent={queueLastEvent}
                queueOpSeq={queueOpSeq}
                queueLastAction={queueLastAction}
                queueHeadOffset={queueHeadOffset}
                fcfsSim={fcfsSim}
                rrSim={rrSim}
                cpuQuantum={cpuQuantum}
                cpuProcesses={cpuProcesses}
              />
            )}

            {!isCompareMode &&
              (placedType === 'linear-search' || placedType === 'binary-search' || placedType === 'cpu') && (
                <Scene3DRenderer
                  componentType={timelineSim.rendererType}
                  currentStepData={timeline.currentEvent}
                  currentStep={timeline.currentStep}
                  totalSteps={timeline.totalSteps}
                  lang={lang}
                  animSpeed={timeline.speed}
                  fallbackState={timelineSim.fallback}
                  onSelectTarget={
                    isSearchMode
                      ? (val) => {
                          setSearchTarget(val);
                          timeline.reset();
                        }
                      : null
                  }
                  onGoToStep={placedType === 'cpu' ? timeline.goToStep : null}
                />
              )}

            {stageNotice && (
              <div className="ws-stage-notice-anchor">
                <motion.div
                  key={stageNotice.id}
                  role="status"
                  aria-live="polite"
                  className="ws-stage-notice"
                  initial={reducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: reducedMotion ? 0.01 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  <AlertTriangle size={15} className="ws-stage-notice-icon" aria-hidden="true" />
                  <span>{isAr ? stageNotice.ar : stageNotice.en}</span>
                  <button
                    type="button"
                    className="ws-stage-notice-close"
                    aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss notice'}
                    onClick={() => setStageNotice(null)}
                  >
                    <X size={13} />
                  </button>
                </motion.div>
              </div>
            )}
          </div>

          {/* Priority 2 — Unified Context-Aware Control Dock */}
          <WorkspaceControlDock
            placedType={placedType}
            lang={lang}
            speed={timeline.speed}
            onChangeSpeed={handleSpeedSelect}
            statusSlot={
              showStatusPill ? (
                <OperationResultPill
                  event={activeCanvasEvent}
                  componentType={statusComponentType}
                  reducedMotion={reducedMotion}
                />
              ) : null
            }
            stackInput={stackInput}
            onStackInputChange={setStackInput}
            onStackPush={handleStackPush}
            onStackPop={handleStackPop}
            onStackPeek={handleStackPeek}
            onStackIsEmpty={handleStackIsEmpty}
            onStackRandom={() => handleStackPush(Math.floor(Math.random() * 90) + 10)}
            onStackPushBatch={(count) => {
              const n = Math.max(1, Math.min(1000, Math.round(Number(count) || 1)));
              handleStackPush(Array.from({ length: n }, (_, i) => liveStack.length + i + 1));
            }}
            onStackClear={handleStackClear}
            stackCount={liveStack.length}
            stackCanUndo={stackUndo.length > 0}
            stackCanRedo={stackRedo.length > 0}
            onStackUndo={handleStackUndo}
            onStackRedo={handleStackRedo}
            queueInput={queueInput}
            onQueueInputChange={setQueueInput}
            onQueueEnqueue={handleQueueEnqueue}
            onQueueDequeue={handleQueueDequeue}
            onQueueFront={handleQueueFront}
            onQueueRear={handleQueueRear}
            onQueueIsEmpty={handleQueueIsEmpty}
            onQueueRandom={() => handleQueueEnqueue(Math.floor(Math.random() * 90) + 10)}
            onQueueEnqueueBatch={(count) => {
              const n = Math.max(1, Math.min(1000, Math.round(Number(count) || 1)));
              handleQueueEnqueue(Array.from({ length: n }, (_, i) => liveQueue.length + i + 1));
            }}
            onQueueClear={handleQueueClear}
            queueCount={liveQueue.length}
            queueCanUndo={queueUndo.length > 0}
            queueCanRedo={queueRedo.length > 0}
            onQueueUndo={handleQueueUndo}
            onQueueRedo={handleQueueRedo}
            compareDsInput={compareDsInput}
            onCompareDsInputChange={setCompareDsInput}
            compareDsScope={compareDsScope}
            onCompareDsScopeChange={setCompareDsScope}
            onCompareInsertBoth={handleCompareInsertBoth}
            onCompareRemoveBoth={handleCompareRemoveBoth}
            onCompareInspectBoth={handleCompareInspectBoth}
            onCompareRandom4={() =>
              handleCompareInsertBoth(generateRandomIntArray(4, { sorted: false }))
            }
            onCompareClearBoth={handleCompareClearBoth}
            elementsInput={elementsInput}
            onElementsInputChange={(val) => {
              setLargeArrayOverride(null);
              setElementsInput(val);
              timeline.reset();
            }}
            largeArrayCount={largeArrayOverride ? largeArrayOverride.length : null}
            onResetLargeArray={() => {
              setLargeArrayOverride(null);
              setRandomLen(10);
              setElementsInput('5, 9, 13, 17, 24, 31, 38, 45, 52, 60');
              setSearchTarget('45');
              timeline.reset();
            }}
            parsedOk={parsed.ok}
            searchError={isAr ? parsed.errorAr : parsed.errorEn}
            searchTarget={searchTarget}
            onSearchTargetChange={(val) => {
              setSearchTarget(val);
              timeline.reset();
            }}
            isParsedSorted={isParsedSorted}
            onSortArray={handleArraySort}
            onShuffleArray={handleArrayShuffle}
            randomLen={randomLen}
            maxRandomLen={MAX_WORKSTATION_ARRAY_LEN}
            onRandomLenChange={setRandomLen}
            onRandomArray={handleGenerateRandomArray}
            onClearArray={handleArrayClear}
            arrayCanUndo={arrayUndo.length > 0}
            arrayCanRedo={arrayRedo.length > 0}
            onArrayUndo={handleArrayUndo}
            onArrayRedo={handleArrayRedo}
            cpuAlgo={cpuAlgo}
            onCpuAlgoChange={(algo) => {
              setCpuAlgo(algo);
              timeline.reset();
            }}
            cpuQuantum={cpuQuantum}
            onCpuQuantumChange={(q) => {
              setCpuQuantum(q);
              timeline.reset();
            }}
            cpuProcesses={cpuProcesses}
            onCpuBurstChange={(idx, val) => {
              setCpuProcesses((prev) =>
                prev.map((p, i) => (i === idx ? { ...p, burst: val } : p))
              );
              timeline.reset();
            }}
            onCpuAddProcess={() => {
              setCpuProcesses((prev) =>
                prev.length < 15 ? [...prev, { id: `P${prev.length + 1}`, burst: 4 }] : prev
              );
              timeline.reset();
            }}
            onCpuRemoveProcess={(idx) => {
              setCpuProcesses((prev) =>
                prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev
              );
              timeline.reset();
            }}
            onCpuRandomProcesses={() => {
              const count = Math.floor(Math.random() * 3) + 3;
              setCpuProcesses(
                Array.from({ length: count }, (_, i) => ({
                  id: `P${i + 1}`,
                  burst: Math.floor(Math.random() * 8) + 2,
                }))
              );
              timeline.reset();
            }}
            onCpuResetProcesses={() => {
              setCpuProcesses(DEFAULT_CPU_PROCESSES);
              setCpuQuantum(2);
              timeline.reset();
            }}
            onCpuClearProcesses={() => {
              setCpuProcesses([]);
              timeline.reset();
            }}
            savedList={savedList}
            expName={expName}
            onExpNameChange={setExpName}
            onSaveExperiment={handleSave}
            onLoadExperiment={handleLoad}
            onDeleteExperiment={handleDeleteSaved}
            usesTimeline={usesTimelineBar}
            currentStep={timeline.currentStep}
            totalSteps={timeline.totalSteps}
            isPlaying={timeline.isPlaying}
            onTogglePlay={timeline.togglePlay}
            onNext={timeline.nextStep}
            onPrev={timeline.prevStep}
            onResetTimeline={timeline.reset}
            onJumpToEnd={timeline.jumpToEnd}
            onGoToStep={timeline.goToStep}
          />
        </section>
      </div>

    </div>
  );
}
