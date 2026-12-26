import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Target,
} from 'lucide-react';
import { DemoControlBar } from './ui/DemoControlBar';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';

function LsNotice({ type = 'info', text }) {
  const mod =
    type === 'error'
      ? 'alert-box--error'
      : type === 'warning'
      ? 'alert-box--warning'
      : type === 'success'
      ? 'alert-box--success'
      : 'alert-box--info';

  return (
    <div className={`alert-box ${mod}`} style={{ alignItems: 'center', fontWeight: 600 }}>
      {type === 'error' || type === 'warning' ? (
        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
      ) : (
        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
      )}
      <span>{text}</span>
    </div>
  );
}

/* ============================================================================
   1. Lesson 01 — LinearScanIntroLab (Sequential scan one slot at a time)
   ============================================================================ */
export function LinearScanIntroLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [14, 7, 29, 3, 18, 25];
  const TARGET = 18;

  const [curIdx, setCurIdx] = useState(-1);
  const [foundIdx, setFoundIdx] = useState(-1);
  const [comparisons, setComparisons] = useState(0);
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const finishGoal = () => {
    if (!goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const reset = () => {
    clearTimer('ls-intro');
    setCurIdx(-1);
    setFoundIdx(-1);
    setComparisons(0);
  };

  const stepNext = ({ silentGoal = false } = {}) => {
    if (foundIdx >= 0 || curIdx >= ARRAY.length - 1) return;
    const next = curIdx + 1;
    setCurIdx(next);
    setComparisons((c) => c + 1);
    if (ARRAY[next] === TARGET) {
      setFoundIdx(next);
      if (!silentGoal) finishGoal();
    }
  };

  const runDemo = () => {
    reset();
    let idx = 0;
    const tick = () => {
      setCurIdx(idx);
      setComparisons(idx + 1);
      if (ARRAY[idx] === TARGET) {
        setFoundIdx(idx);
        return;
      }
      idx += 1;
      if (idx < ARRAY.length) {
        schedule(tick, 420, 'ls-intro');
      }
    };
    schedule(tick, 180, 'ls-intro');
  };

  const demo = useDemoScript(1, runDemo, 2600);

  useSimoVizController('ls-intro', ['step_next', 'reset', 'demo'], (action) => {
    if (action.type === 'step_next') stepNext({ silentGoal: true });
    else if (action.type === 'reset') reset();
    else if (action.type === 'demo') demo.toggle(reset);
  });

  const statusText =
    foundIdx >= 0
      ? isAr
        ? `وجدنا الهدف ${TARGET} عند الفهرس [${foundIdx}] بعد ${comparisons} مقارنات!`
        : `Found target ${TARGET} at index [${foundIdx}] in ${comparisons} comparisons!`
      : curIdx < 0
      ? isAr
        ? `الهدف هو ${TARGET}. اضغط «افحص التالي» لتبدأ من الفهرس [0]!`
        : `Target is ${TARGET}. Click Check Next to start at index [0]!`
      : isAr
      ? `arr[${curIdx}] = ${ARRAY[curIdx]} ≠ ${TARGET} — نستمر نحو الخانة [${curIdx + 1}]`
      : `arr[${curIdx}] = ${ARRAY[curIdx]} != ${TARGET} — moving to slot [${curIdx + 1}]`;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">
              <Target size={12} /> target = {TARGET}
            </span>
            <span className="badge badge--mono badge--push">
              {isAr ? `مقارنات: ${comparisons}` : `Checks: ${comparisons}`}
            </span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={1}
        onToggleDemo={() => demo.toggle(reset)}
        lang={lang}
      />

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => {
            const isFound = foundIdx === i;
            const isActive = curIdx === i && foundIdx < 0;
            const isChecked = curIdx >= 0 && i < curIdx;
            return (
              <div key={`lsi-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isFound ? 'var(--state-push)' : isActive ? 'var(--brand-primary)' : 'var(--ink-muted)' }}>
                  {isFound ? 'FOUND' : isActive ? 'i' : ''}
                </div>
                <div
                  className={`array-cell-box ${isFound ? 'is-found' : isActive ? 'is-compare' : isChecked ? 'is-dimmed' : ''}`}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <LsNotice type={foundIdx >= 0 ? 'success' : 'info'} text={statusText} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={foundIdx >= 0 || curIdx >= ARRAY.length - 1}
            onClick={() => stepNext()}
          >
            <Search size={13} />
            {isAr ? 'افحص التالي (Check Next)' : 'Check Next'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 02 — UnsortedStrengthLab (Works on shuffled arrays every time)
   ============================================================================ */
export function UnsortedStrengthLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const BASE = [31, 8, 54, 19, 42, 3, 27];
  const TARGET = 42;

  const [arr, setArr] = useState(BASE);
  const [curIdx, setCurIdx] = useState(-1);
  const [foundIdx, setFoundIdx] = useState(-1);
  const [comparisons, setComparisons] = useState(0);
  const [hasShuffled, setHasShuffled] = useState(false);
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const finishGoal = () => {
    if (!goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const shuffleArray = () => {
    clearTimer('ls-unsorted');
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setArr(copy);
    setCurIdx(-1);
    setFoundIdx(-1);
    setComparisons(0);
    setHasShuffled(true);
  };

  const runScan = ({ silentGoal = false, checkShuffle = false } = {}) => {
    clearTimer('ls-unsorted');
    setCurIdx(-1);
    setFoundIdx(-1);
    setComparisons(0);
    let idx = 0;

    const tick = () => {
      setCurIdx(idx);
      setComparisons(idx + 1);
      if (arr[idx] === TARGET) {
        setFoundIdx(idx);
        if (!silentGoal && (checkShuffle ? hasShuffled : true)) {
          finishGoal();
        }
        return;
      }
      idx += 1;
      if (idx < arr.length) {
        schedule(tick, 320, 'ls-unsorted');
      }
    };
    schedule(tick, 140, 'ls-unsorted');
  };

  const demo = useDemoScript(1, () => runScan({ silentGoal: true }), 2500);

  useSimoVizController('ls-unsorted', ['shuffle', 'run_scan', 'demo'], (action) => {
    if (action.type === 'shuffle') shuffleArray();
    else if (action.type === 'run_scan') runScan({ silentGoal: true });
    else if (action.type === 'demo') demo.toggle();
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">
              {isAr ? 'مصفوفة غير مرتّبة' : 'Unsorted Array'}
            </span>
            <span className="badge badge--mono badge--push">target = {TARGET}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={1}
        onToggleDemo={() => demo.toggle()}
        lang={lang}
      />

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {arr.map((val, i) => {
            const isFound = foundIdx === i;
            const isActive = curIdx === i && foundIdx < 0;
            const isChecked = curIdx >= 0 && i < curIdx;
            return (
              <div key={`lsu-${i}-${val}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isFound ? 'var(--state-push)' : 'var(--brand-primary)' }}>
                  {isFound ? 'FOUND' : isActive ? 'i' : ''}
                </div>
                <div
                  className={`array-cell-box ${isFound ? 'is-found' : isActive ? 'is-compare' : isChecked ? 'is-dimmed' : ''}`}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <LsNotice
          type={foundIdx >= 0 ? 'success' : 'info'}
          text={
            foundIdx >= 0
              ? isAr
                ? `نجح البحث بدون ترتيب! عثرنا على ${TARGET} عند [${foundIdx}] بعد ${comparisons} مقارنات.`
                : `Succeeded without sorting! Found ${TARGET} at [${foundIdx}] in ${comparisons} checks.`
              : isAr
              ? `اخلط المصفوفة كما تريد ثم شغّل البحث الخطي لترى أنه يعثر على ${TARGET} دائماً.`
              : `Shuffle the array freely, then run Linear Search to prove it always finds ${TARGET}.`
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm" onClick={shuffleArray}>
            <Shuffle size={13} />
            {isAr ? 'خلط المصفوفة' : 'Shuffle Array'}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => runScan({ checkShuffle: true })}
          >
            <Play size={13} />
            {isAr ? 'شغّل البحث الخطي' : 'Run Linear Search'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — EarlyExitLab (Best O(1) vs Average vs Worst O(n))
   ============================================================================ */
export function EarlyExitLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [14, 7, 29, 3, 18, 25];
  const CASES = [
    { id: 'first', target: 14, labelAr: 'أول خانة (14 — O(1))', labelEn: 'First (14 — O(1))' },
    { id: 'middle', target: 29, labelAr: 'المنتصف (29)', labelEn: 'Middle (29)' },
    { id: 'last', target: 25, labelAr: 'آخر خانة (25 — O(n))', labelEn: 'Last (25 — O(n))' },
    { id: 'missing', target: 99, labelAr: 'مفقود (99 — O(n))', labelEn: 'Missing (99 — O(n))' },
  ];

  const [caseId, setCaseId] = useState('first');
  const [curIdx, setCurIdx] = useState(-1);
  const [foundIdx, setFoundIdx] = useState(-1);
  const [notFound, setNotFound] = useState(false);
  const [comparisons, setComparisons] = useState(0);
  const [seenCases, setSeenCases] = useState(() => new Set());
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const activeCase = CASES.find((c) => c.id === caseId) || CASES[0];

  const selectCase = (nextId) => {
    clearTimer('ls-early');
    setCaseId(nextId);
    setCurIdx(-1);
    setFoundIdx(-1);
    setNotFound(false);
    setComparisons(0);
  };

  const runScan = ({ silentGoal = false, targetOverride, caseOverride } = {}) => {
    clearTimer('ls-early');
    const cId = caseOverride || caseId;
    const targetVal =
      targetOverride ?? (CASES.find((c) => c.id === cId)?.target ?? activeCase.target);

    setCurIdx(-1);
    setFoundIdx(-1);
    setNotFound(false);
    setComparisons(0);

    let idx = 0;
    const recordDone = () => {
      if (silentGoal) return;
      const nextSet = new Set(seenCases);
      nextSet.add(cId);
      setSeenCases(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    };

    const tick = () => {
      setCurIdx(idx);
      setComparisons(idx + 1);
      if (ARRAY[idx] === targetVal) {
        setFoundIdx(idx);
        recordDone();
        return;
      }
      idx += 1;
      if (idx < ARRAY.length) {
        schedule(tick, 320, 'ls-early');
      } else {
        setNotFound(true);
        recordDone();
      }
    };

    schedule(tick, 140, 'ls-early');
  };

  useSimoVizController('ls-early-exit', ['select_case', 'run_scan'], (action) => {
    if (action.type === 'select_case' && CASES.some((c) => c.id === action.value)) {
      selectCase(action.value);
    } else if (action.type === 'run_scan') {
      runScan({ silentGoal: true });
    }
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="badge badge--mono badge--predict">target = {activeCase.target}</span>
          <span className="badge badge--mono badge--push">
            {isAr ? `مقارنات: ${comparisons} / ${ARRAY.length}` : `Checks: ${comparisons} / ${ARRAY.length}`}
          </span>
        </div>
        <span className="badge badge--mono">
          {isAr ? `حالات مجرّبة: ${seenCases.size}/2` : `Tried: ${seenCases.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {CASES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip-btn ${caseId === item.id ? 'is-active' : ''}`}
              onClick={() => selectCase(item.id)}
            >
              {isAr ? item.labelAr : item.labelEn}
            </button>
          ))}
        </div>

        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => {
            const isFound = foundIdx === i;
            const isActive = curIdx === i && foundIdx < 0 && !notFound;
            const isChecked = (curIdx >= 0 && i < curIdx) || notFound;
            return (
              <div key={`lse-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isFound ? 'var(--state-push)' : 'var(--brand-primary)' }}>
                  {isFound ? 'EXIT!' : isActive ? 'i' : ''}
                </div>
                <div
                  className={`array-cell-box ${isFound ? 'is-found' : isActive ? 'is-compare' : isChecked ? 'is-dimmed' : ''}`}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <LsNotice
          type={foundIdx >= 0 ? 'success' : notFound ? 'warning' : 'info'}
          text={
            foundIdx >= 0
              ? isAr
                ? `توقف مبكر! وجدنا ${activeCase.target} بعد ${comparisons} ${comparisons === 1 ? 'مقارنة فقط (أفضل حالة O(1))' : 'مقارنات'} ولم نفحص بقية الخانات!`
                : `Early Exit! Found ${activeCase.target} in ${comparisons} check(s) and skipped the rest!`
              : notFound
              ? isAr
                ? `أسوأ حالة O(n): فحصنا كل العناصر (${ARRAY.length}) ولم نجد ${activeCase.target} ← نعيد -1.`
                : `Worst case O(n): scanned all ${ARRAY.length} items without finding ${activeCase.target} -> return -1.`
              : isAr
              ? 'اختر حالة واضغط «شغّل الفحص» لمقارنة عدد المقارنات الفعلي.'
              : 'Pick a case and click Run Scan to compare actual checks.'
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runScan()}>
            <Play size={13} />
            {isAr ? 'شغّل الفحص' : 'Run Scan'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 04 — LinearComplexityLab (O(n) Growth Explorer)
   ============================================================================ */
export function LinearComplexityLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const SIZES = [10, 100, 1000, 10000, 100000, 1000000];
  const [n, setN] = useState(1000);
  const [seen, setSeen] = useState(() => new Set([1000]));
  const goalRef = useRef(false);

  const chooseN = (nextN, { silentGoal = false } = {}) => {
    setN(nextN);
    if (silentGoal) return;
    const nextSet = new Set(seen);
    nextSet.add(nextN);
    setSeen(nextSet);
    if (nextSet.size >= 2 && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  useSimoVizController('ls-complexity', ['set_n'], (action) => {
    if (action.type === 'set_n' && SIZES.includes(Number(action.value))) {
      chooseN(Number(action.value), { silentGoal: true });
    }
  });

  const avg = Math.ceil(n / 2);
  const maxBar = Math.log10(1000000);
  const pct = Math.max(8, Math.round((Math.log10(n) / maxBar) * 100));

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">O(n) LINEAR GROWTH</span>
        <span className="badge badge--mono badge--predict">n = {n.toLocaleString()}</span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              className={`chip-btn ${n === sz ? 'is-active' : ''}`}
              onClick={() => chooseN(sz)}
            >
              {sz.toLocaleString()}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'أفضل حالة (Best)' : 'Best Case'}
            </div>
            <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--state-push)' }}>
              1 {isAr ? 'مقارنة' : 'check'}
            </div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'المتوسط (Average)' : 'Average Case'}
            </div>
            <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
              {avg.toLocaleString()}
            </div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'أسوأ حالة (Worst)' : 'Worst Case'}
            </div>
            <div className="font-mono" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--state-error)' }}>
              {n.toLocaleString()}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            <span>{isAr ? 'مقدار العمل في أسوأ حالة' : 'Worst-case scan load'}</span>
            <span className="font-mono">{n.toLocaleString()} {isAr ? 'خطوة' : 'steps'}</span>
          </div>
          <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-subtle)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: 'var(--state-error)',
                transition: 'width 260ms ease',
              }}
            />
          </div>
        </div>

        <LsNotice
          type={n >= 100000 ? 'warning' : 'info'}
          text={
            n >= 100000
              ? isAr
                ? `عند n = ${n.toLocaleString()} قد يحتاج البحث الخطي إلى ${n.toLocaleString()} مقارنة! في المسار التالي ستتعلّم البحث الثنائي الذي يختصرها إلى حوالي ${Math.ceil(Math.log2(n))} مقارنة فقط.`
                : `At n = ${n.toLocaleString()}, Linear Search may perform ${n.toLocaleString()} checks! Next track (Binary Search) shrinks that to ~${Math.ceil(Math.log2(n))} checks.`
              : isAr
              ? 'اضغط على أحجام أكبر (مثل 100,000 و 1,000,000) لترى كيف يتصاعد O(n).'
              : 'Try larger sizes (like 100,000 and 1,000,000) to watch O(n) climb.'
          }
        />
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 05 — LinearVariantsLab (Find All Matches & Find Max)
   ============================================================================ */
export function LinearVariantsLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [7, 19, 7, 34, 12, 7, 25];
  const TARGET = 7;

  const [mode, setMode] = useState('find-all');
  const [curIdx, setCurIdx] = useState(-1);
  const [matches, setMatches] = useState([]);
  const [maxIdx, setMaxIdx] = useState(-1);
  const [done, setDone] = useState(false);
  const [ranModes, setRanModes] = useState(() => new Set());
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const switchMode = (nextMode) => {
    clearTimer('ls-variants');
    setMode(nextMode);
    setCurIdx(-1);
    setMatches([]);
    setMaxIdx(-1);
    setDone(false);
  };

  const runScan = ({ silentGoal = false } = {}) => {
    clearTimer('ls-variants');
    setCurIdx(-1);
    setMatches([]);
    setMaxIdx(-1);
    setDone(false);

    let idx = 0;
    let bestIdx = 0;
    const foundList = [];

    const tick = () => {
      setCurIdx(idx);
      if (mode === 'find-all') {
        if (ARRAY[idx] === TARGET) {
          foundList.push(idx);
          setMatches([...foundList]);
        }
      } else if (idx === 0 || ARRAY[idx] > ARRAY[bestIdx]) {
        bestIdx = idx;
        setMaxIdx(bestIdx);
      }

      idx += 1;
      if (idx < ARRAY.length) {
        schedule(tick, 320, 'ls-variants');
      } else {
        setDone(true);
        if (!silentGoal) {
          const nextSet = new Set(ranModes);
          nextSet.add(mode);
          setRanModes(nextSet);
          if (nextSet.size >= 2 && !goalRef.current) {
            goalRef.current = true;
            onGoalComplete?.();
          }
        }
      }
    };

    schedule(tick, 140, 'ls-variants');
  };

  useSimoVizController('ls-variants', ['run_scan'], (action) => {
    if (action.type === 'run_scan') runScan({ silentGoal: true });
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`chip-btn ${mode === 'find-all' ? 'is-active' : ''}`}
            onClick={() => switchMode('find-all')}
          >
            {isAr ? 'إيجاد كل الظهورات (7)' : 'Find All (7)'}
          </button>
          <button
            type="button"
            className={`chip-btn ${mode === 'find-max' ? 'is-active' : ''}`}
            onClick={() => switchMode('find-max')}
          >
            {isAr ? 'إيجاد أكبر قيمة' : 'Find Maximum'}
          </button>
        </div>
        <span className="badge badge--mono">
          {isAr ? `أوضاع مجرّبة: ${ranModes.size}/2` : `Modes run: ${ranModes.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => {
            const isMatched = mode === 'find-all' && matches.includes(i);
            const isBest = mode === 'find-max' && maxIdx === i;
            const isActive = curIdx === i && !done;
            return (
              <div key={`lsv-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isMatched || isBest ? 'var(--state-push)' : 'var(--brand-primary)' }}>
                  {isBest ? 'MAX' : isMatched ? 'HIT' : isActive ? 'i' : ''}
                </div>
                <div
                  className={`array-cell-box ${isMatched || isBest ? 'is-found' : isActive ? 'is-compare' : ''}`}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <LsNotice
          type={done ? 'success' : 'info'}
          text={
            done
              ? mode === 'find-all'
                ? isAr
                  ? `اكتمل الفحص الكامل! كل فهارس الرقم ${TARGET}: [${matches.join(', ')}].`
                  : `Full scan complete! All indices of ${TARGET}: [${matches.join(', ')}].`
                : isAr
                ? `اكتمل الفحص الكامل! أكبر قيمة هي ${ARRAY[maxIdx]} عند الفهرس [${maxIdx}].`
                : `Full scan complete! Maximum value is ${ARRAY[maxIdx]} at index [${maxIdx}].`
              : isAr
              ? 'هنا لا نتوقف مبكراً لأن علينا فحص جميع العناصر حتى آخر خانة!'
              : 'No early exit here — we must inspect every single element to the end!'
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runScan()}>
            <Play size={13} />
            {isAr ? 'شغّل المسح الكامل' : 'Run Full Scan'}
          </button>
        </div>
      </div>
    </div>
  );
}
