import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  Shuffle,
  Target,
} from 'lucide-react';
import { DemoControlBar } from './ui/DemoControlBar';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';

function BsNotice({ type = 'info', text }) {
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
   1. Lesson 01 — LinearVsBinaryRaceLab (O(n) vs O(log n) Live Race)
   ============================================================================ */
export function LinearVsBinaryRaceLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [2, 6, 11, 16, 21, 27, 33, 39, 45, 52, 60, 71];
  const TARGET_OPTIONS = [60, 71, 21, 39, 99];

  const [target, setTarget] = useState(60);
  const [linIdx, setLinIdx] = useState(-1);
  const [linSteps, setLinSteps] = useState(0);
  const [linDone, setLinDone] = useState(false);

  const [bsLow, setBsLow] = useState(0);
  const [bsHigh, setBsHigh] = useState(ARRAY.length - 1);
  const [bsMid, setBsMid] = useState(-1);
  const [bsSteps, setBsSteps] = useState(0);
  const [bsDone, setBsDone] = useState(false);
  const [bsFound, setBsFound] = useState(false);

  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const finishGoal = () => {
    if (!goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const resetState = (nextTarget = target) => {
    clearTimer('race');
    setTarget(nextTarget);
    setLinIdx(-1);
    setLinSteps(0);
    setLinDone(false);
    setBsLow(0);
    setBsHigh(ARRAY.length - 1);
    setBsMid(-1);
    setBsSteps(0);
    setBsDone(false);
    setBsFound(false);
  };

  const runInstantRace = (customTarget = target, { silentGoal = false } = {}) => {
    clearTimer('race');
    let lIdx = -1;
    let lDone = false;
    let lSteps = 0;

    let low = 0;
    let high = ARRAY.length - 1;
    let mid = -1;
    let bDone = false;
    let bSteps = 0;

    setTarget(customTarget);
    setLinIdx(-1);
    setLinSteps(0);
    setLinDone(false);
    setBsLow(0);
    setBsHigh(ARRAY.length - 1);
    setBsMid(-1);
    setBsSteps(0);
    setBsDone(false);
    setBsFound(false);

    const tick = () => {
      if (!lDone) {
        lIdx += 1;
        lSteps += 1;
        if (lIdx >= ARRAY.length) {
          lDone = true;
          lIdx = ARRAY.length - 1;
        } else if (ARRAY[lIdx] === customTarget) {
          lDone = true;
        }
        setLinIdx(lIdx);
        setLinSteps(lSteps);
        setLinDone(lDone);
      }

      if (!bDone) {
        if (low > high) {
          bDone = true;
          setBsDone(true);
        } else {
          mid = Math.floor((low + high) / 2);
          bSteps += 1;
          setBsLow(low);
          setBsHigh(high);
          setBsMid(mid);
          setBsSteps(bSteps);
          if (ARRAY[mid] === customTarget) {
            bDone = true;
            setBsDone(true);
            setBsFound(true);
          } else if (ARRAY[mid] < customTarget) {
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
      }

      if (!lDone || !bDone) {
        schedule(tick, 430, 'race');
      } else if (!silentGoal) {
        finishGoal();
      }
    };

    schedule(tick, 180, 'race');
  };

  const stepOnce = () => {
    clearTimer('race');
    let nextLinDone = linDone;
    let nextBsDone = bsDone;

    if (!linDone) {
      const nextIdx = linIdx + 1;
      setLinSteps((s) => s + 1);
      if (nextIdx >= ARRAY.length) {
        nextLinDone = true;
        setLinDone(true);
      } else {
        setLinIdx(nextIdx);
        if (ARRAY[nextIdx] === target) {
          nextLinDone = true;
          setLinDone(true);
        }
      }
    }

    if (!bsDone) {
      if (bsLow > bsHigh) {
        nextBsDone = true;
        setBsDone(true);
      } else {
        const m = Math.floor((bsLow + bsHigh) / 2);
        setBsMid(m);
        setBsSteps((s) => s + 1);
        if (ARRAY[m] === target) {
          nextBsDone = true;
          setBsDone(true);
          setBsFound(true);
        } else if (ARRAY[m] < target) {
          setBsLow(m + 1);
        } else {
          setBsHigh(m - 1);
        }
      }
    }

    if (nextLinDone && nextBsDone) finishGoal();
  };

  const demo = useDemoScript(
    1,
    () => runInstantRace(71, { silentGoal: true }),
    2000
  );

  useSimoVizController(
    'bs-race',
    ['step_race', 'run_race', 'set_target', 'demo', 'reset'],
    (action) => {
      if (action.type === 'step_race') stepOnce();
      else if (action.type === 'run_race') runInstantRace(action.value ?? target, { silentGoal: true });
      else if (action.type === 'set_target' && Number.isFinite(Number(action.value))) {
        resetState(Number(action.value));
      } else if (action.type === 'demo') demo.toggle(() => resetState(71));
      else if (action.type === 'reset') resetState(60);
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">Linear: {linSteps}</span>
            <span className="badge badge--mono badge--push">Binary: {bsSteps}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={1}
        onToggleDemo={() => demo.toggle(() => resetState(71))}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Target size={14} /> {isAr ? 'الهدف:' : 'Target:'}
          </span>
          {TARGET_OPTIONS.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip-btn ${target === t ? 'is-active' : ''}`}
              onClick={() => resetState(t)}
            >
              {t} {t === 99 ? (isAr ? '(غائب)' : '(missing)') : ''}
            </button>
          ))}
        </div>

        {/* Lane 1: Linear */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
            <span>{isAr ? 'البحث الخطي — Linear Search O(n)' : 'Linear Search O(n)'}</span>
            <span className="font-mono" style={{ color: 'var(--accent-signal)' }}>
              {linDone ? (ARRAY[linIdx] === target ? `✓ ${linSteps} steps` : `✗ ${linSteps} steps`) : `${linSteps} steps`}
            </span>
          </div>
          <div className="array-cells-row" dir="ltr">
            {ARRAY.map((v, i) => {
              const checked = i < linIdx || (linDone && i === linIdx);
              const hit = linDone && i === linIdx && v === target;
              return (
                <div key={`lin-${i}`} className="array-cell-col">
                  <div
                    className={`array-cell-box ${hit ? 'is-found' : i === linIdx ? 'is-swap' : checked ? 'is-dimmed' : ''}`}
                    style={{ width: 38, height: 38, fontSize: '0.82rem' }}
                  >
                    {v}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Lane 2: Binary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
            <span>{isAr ? 'البحث الثنائي — Binary Search O(log n)' : 'Binary Search O(log n)'}</span>
            <span className="font-mono" style={{ color: 'var(--state-push)' }}>
              {bsDone ? (bsFound ? `✓ ${bsSteps} steps` : `✗ ${bsSteps} steps`) : `${bsSteps} steps`}
            </span>
          </div>
          <div className="array-cells-row" dir="ltr">
            {ARRAY.map((v, i) => {
              const outside = bsSteps > 0 && (i < bsLow || i > bsHigh) && !(bsFound && i === bsMid);
              const isHit = bsFound && i === bsMid;
              const isMid = !bsDone && i === bsMid;
              return (
                <div key={`bin-${i}`} className="array-cell-col">
                  <div
                    className={`array-cell-box ${isHit ? 'is-found' : isMid ? 'is-compare' : outside ? 'is-dimmed' : ''}`}
                    style={{ width: 38, height: 38, fontSize: '0.82rem' }}
                  >
                    {v}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {bsDone && linDone && (
          <BsNotice
            type="success"
            text={
              isAr
                ? `انتهى السباق! البحث الثنائي احتاج ${bsSteps} خطوة فقط مقابل ${linSteps} للبحث الخطي!`
                : `Race finished! Binary Search used ${bsSteps} step(s) vs. ${linSteps} for Linear Search!`
            }
          />
        )}

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runInstantRace(target)}>
            <Play size={13} />
            {isAr ? 'تشغيل السباق' : 'Run Race'}
          </button>
          <button type="button" className="btn btn--sm" onClick={stepOnce}>
            {isAr ? 'خطوة واحدة' : 'Step'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => resetState(target)}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 02 — SortedInvariantLab (Why Unsorted Arrays Break Binary Search)
   ============================================================================ */
export function SortedInvariantLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const UNSORTED = [19, 3, 27, 8, 14, 2, 22];
  const SORTED = [...UNSORTED].sort((a, b) => a - b);
  const TARGET = 19;

  const [isSorted, setIsSorted] = useState(false);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(UNSORTED.length - 1);
  const [mid, setMid] = useState(-1);
  const [status, setStatus] = useState('idle'); // 'idle' | 'running' | 'missed' | 'found'
  const [msg, setMsg] = useState({
    type: 'warning',
    text: isAr
      ? 'الهدف 19 موجود فعلاً عند الفهرس [0]، لكن المصفوفة غير مرتّبة! شغّل البحث لتشاهد الكارثة.'
      : '19 sits right at index [0], yet the array is unsorted! Run the search to see it fail.',
  });

  const triedUnsortedRef = useRef(false);
  const triedSortedRef = useRef(false);
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const arr = isSorted ? SORTED : UNSORTED;

  const checkGoal = () => {
    if (triedUnsortedRef.current && triedSortedRef.current && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const resetTrace = () => {
    clearTimer('sort-trace');
    setLow(0);
    setHigh(arr.length - 1);
    setMid(-1);
    setStatus('idle');
  };

  const runSearch = (sortedOverride = isSorted, { silentGoal = false } = {}) => {
    clearTimer('sort-trace');
    const data = sortedOverride ? SORTED : UNSORTED;
    let l = 0;
    let h = data.length - 1;
    setStatus('running');
    setLow(l);
    setHigh(h);
    setMid(-1);

    const step = () => {
      if (l > h) {
        setStatus('missed');
        setMsg({
          type: 'error',
          text: isAr
            ? 'فشل ذريع! أرجع البحث -1 رغم أن 19 موجود في [0]! السبب: المصفوفة غير مرتّبة.'
            : 'False Negative! Returned -1 even though 19 is at [0] because the array is unsorted!',
        });
        if (!silentGoal) {
          if (!sortedOverride) triedUnsortedRef.current = true;
          checkGoal();
        }
        return;
      }
      const m = Math.floor((l + h) / 2);
      setLow(l);
      setHigh(h);
      setMid(m);
      if (data[m] === TARGET) {
        setStatus('found');
        setMsg({
          type: 'success',
          text: isAr
            ? `نجح البحث! وُجد 19 عند الفهرس [${m}] لأن المصفوفة مرتّبة وتحقّق الشرط.`
            : `Success! Found 19 at index [${m}] once the sorted invariant held.`,
        });
        if (!silentGoal) {
          if (sortedOverride) triedSortedRef.current = true;
          checkGoal();
        }
        return;
      }
      if (data[m] < TARGET) {
        l = m + 1;
      } else {
        h = m - 1;
      }
      schedule(step, 620, 'sort-trace');
    };

    schedule(step, 200, 'sort-trace');
  };

  const toggleSort = () => {
    clearTimer('sort-trace');
    const next = !isSorted;
    setIsSorted(next);
    setLow(0);
    setHigh(UNSORTED.length - 1);
    setMid(-1);
    setStatus('idle');
    setMsg({
      type: next ? 'success' : 'warning',
      text: next
        ? isAr
          ? 'تم ترتيب المصفوفة تصاعدياً! أعد تشغيل البحث الآن.'
          : 'Array sorted ascending! Run the search now.'
        : isAr
        ? 'عادت المصفوفة غير مرتّبة — جرّب البحث لتشاهد الاستبعاد الخاطئ.'
        : 'Back to unsorted — run search to watch the wrong half get discarded.',
    });
  };

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) {
        setIsSorted(false);
        runSearch(false, { silentGoal: true });
      } else if (step === 2) {
        setIsSorted(true);
        runSearch(true, { silentGoal: true });
      }
    },
    2200
  );

  useSimoVizController(
    'bs-sorted',
    ['toggle_sort', 'run_search', 'demo', 'reset'],
    (action) => {
      if (action.type === 'toggle_sort') toggleSort();
      else if (action.type === 'run_search') runSearch(isSorted, { silentGoal: true });
      else if (action.type === 'demo') demo.toggle(() => { setIsSorted(false); resetTrace(); });
      else if (action.type === 'reset') { setIsSorted(false); resetTrace(); }
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`badge badge--mono ${isSorted ? 'badge--push' : 'badge--error'}`}>
              {isSorted ? (isAr ? 'مرتّبة ✓' : 'SORTED ✓') : (isAr ? 'غير مرتّبة ✗' : 'UNSORTED ✗')}
            </span>
            <span className="badge badge--mono badge--predict">target = {TARGET}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={2}
        onToggleDemo={() => demo.toggle(() => { setIsSorted(false); resetTrace(); })}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {arr.map((v, i) => {
            const isDim = status !== 'idle' && (i < low || i > high) && !(status === 'found' && i === mid);
            const isHit = status === 'found' && i === mid;
            const isMid = status !== 'idle' && status !== 'found' && i === mid;
            return (
              <div key={`si-${isSorted}-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  {isMid || isHit ? 'MID' : ''}
                </div>
                <div className={`array-cell-box ${isHit ? 'is-found' : isMid ? 'is-compare' : isDim ? 'is-dimmed' : ''}`}>
                  {v}
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <BsNotice type={msg.type} text={msg.text} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runSearch(isSorted)}>
            <Play size={13} />
            {isAr ? 'شغّل Binary Search' : 'Run Binary Search'}
          </button>
          <button type="button" className="btn btn--signal btn--sm" onClick={toggleSort}>
            <Shuffle size={13} />
            {isSorted ? (isAr ? 'خلط المصفوفة' : 'Shuffle Unsorted') : (isAr ? 'رتّب المصفوفة' : 'Sort Array')}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={resetTrace}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — SearchWindowPointersLab (Interactive low / mid / high Bounds)
   ============================================================================ */
export function SearchWindowPointersLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [2, 5, 9, 13, 17, 22, 28, 34, 41, 49];
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(ARRAY.length - 1);
  const changesRef = useRef(0);
  const goalRef = useRef(false);

  const mid = Math.floor((low + high) / 2);
  const safeMid = low + Math.floor((high - low) / 2);

  const recordChange = () => {
    changesRef.current += 1;
    if (changesRef.current >= 2 && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setLow(0); setHigh(9); }
      else if (step === 2) { setLow(4); setHigh(9); }
      else if (step === 3) { setLow(7); setHigh(9); }
    },
    1300
  );

  useSimoVizController(
    'bs-window',
    ['set_window', 'compute_mid', 'demo', 'reset'],
    (action) => {
      if (action.type === 'set_window' && action.value) {
        const nextL = Math.max(0, Math.min(ARRAY.length - 1, Number(action.value.low ?? 0)));
        const nextH = Math.max(nextL, Math.min(ARRAY.length - 1, Number(action.value.high ?? ARRAY.length - 1)));
        setLow(nextL);
        setHigh(nextH);
      } else if (action.type === 'demo') demo.toggle(() => { setLow(0); setHigh(9); });
      else if (action.type === 'reset') { setLow(0); setHigh(9); }
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--push">L = {low}</span>
            <span className="badge badge--mono badge--brand">MID = {mid}</span>
            <span className="badge badge--mono badge--predict">H = {high}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(() => { setLow(0); setHigh(9); })}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((v, i) => {
            const dimmed = i < low || i > high;
            return (
              <div key={`win-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  {i === mid ? 'MID' : ''}
                </div>
                <div className={`array-cell-box ${i === mid ? 'is-compare' : dimmed ? 'is-dimmed' : ''}`}>
                  {v}
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {i === low && <span style={{ color: 'var(--state-push)' }}>L</span>}{' '}
                  {i === high && <span style={{ color: 'var(--accent-signal)' }}>H</span>}
                </div>
              </div>
            );
          })}
        </div>

        <div
          dir="ltr"
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.8rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-around',
            gap: 10,
          }}
        >
          <span><strong>mid</strong> = ({low} + {high}) // 2 = <strong>{mid}</strong></span>
          <span><strong>overflow-safe:</strong> {low} + ({high} - {low}) // 2 = <strong>{safeMid}</strong></span>
          <span><strong>window size:</strong> {high - low + 1}</span>
        </div>

        <div data-simo-target="controls" className="two-col-grid" style={{ maxWidth: 520, width: '100%', marginInline: 'auto' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', fontWeight: 600 }}>
            <span>{isAr ? `الحد الأدنى low = ${low}` : `Lower bound low = ${low}`}</span>
            <input
              type="range"
              min={0}
              max={high}
              value={low}
              onChange={(e) => {
                setLow(Number(e.target.value));
                recordChange();
              }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', fontWeight: 600 }}>
            <span>{isAr ? `الحد الأعلى high = ${high}` : `Upper bound high = ${high}`}</span>
            <input
              type="range"
              min={low}
              max={ARRAY.length - 1}
              value={high}
              onChange={(e) => {
                setHigh(Number(e.target.value));
                recordChange();
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 04 — HalvingDecisionGameLab (Play Binary Search Hands-On)
   ============================================================================ */
export function HalvingDecisionGameLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [4, 9, 13, 18, 25, 31, 40, 52, 67];
  const TARGETS = [52, 9, 31, 67];

  const [target, setTarget] = useState(52);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(ARRAY.length - 1);
  const [won, setWon] = useState(false);
  const [steps, setSteps] = useState(0);
  const [feedback, setFeedback] = useState({
    type: 'info',
    text: isAr
      ? 'قارن arr[mid] مع الهدف واختر: اذهب يساراً، اذهب يميناً، أو وجدناه!'
      : 'Compare arr[mid] with target and click Go Left, Go Right, or Found!',
  });
  const goalRef = useRef(false);

  const mid = Math.floor((low + high) / 2);

  const resetGame = (nextTarget = target) => {
    setTarget(nextTarget);
    setLow(0);
    setHigh(ARRAY.length - 1);
    setWon(false);
    setSteps(0);
    setFeedback({
      type: 'info',
      text: isAr
        ? `ابحث عن الهدف ${nextTarget}! قارن arr[mid] واتخذ القرار.`
        : `Find target ${nextTarget}! Compare arr[mid] and choose.`,
    });
  };

  const handleChoice = (choice, { silentGoal = false } = {}) => {
    if (won) return;
    const val = ARRAY[mid];
    if (choice === 'found') {
      if (val === target) {
        setWon(true);
        setSteps((s) => s + 1);
        setFeedback({
          type: 'success',
          text: isAr
            ? `رائع! عثرت على ${target} عند الفهرس [${mid}] خلال ${steps + 1} خطوة فقط!`
            : `Awesome! Found ${target} at index [${mid}] in just ${steps + 1} step(s)!`,
        });
        if (!silentGoal && !goalRef.current) {
          goalRef.current = true;
          onGoalComplete?.();
        }
      } else {
        setFeedback({
          type: 'error',
          text: isAr
            ? `لا! arr[${mid}] = ${val} لا يساوي ${target}.`
            : `Not yet! arr[${mid}] = ${val} != ${target}.`,
        });
      }
      return;
    }

    if (choice === 'right') {
      if (val < target) {
        setLow(mid + 1);
        setSteps((s) => s + 1);
        setFeedback({
          type: 'success',
          text: isAr
            ? `قرار صحيح! بما أن ${val} < ${target} رفعنا low = ${mid + 1}.`
            : `Good move! Since ${val} < ${target}, we set low = ${mid + 1}.`,
        });
      } else {
        setFeedback({
          type: 'warning',
          text: isAr
            ? `انتبه! ${val} ليس أصغر من ${target} — أين يقع الهدف فعلاً؟`
            : `Careful! ${val} is not smaller than ${target} — check the direction!`,
        });
      }
      return;
    }

    if (choice === 'left') {
      if (val > target) {
        setHigh(mid - 1);
        setSteps((s) => s + 1);
        setFeedback({
          type: 'success',
          text: isAr
            ? `قرار صحيح! بما أن ${val} > ${target} خفضنا high = ${mid - 1}.`
            : `Good move! Since ${val} > ${target}, we set high = ${mid - 1}.`,
        });
      } else {
        setFeedback({
          type: 'warning',
          text: isAr
            ? `انتبه! ${val} ليس أكبر من ${target} — أين يقع الهدف فعلاً؟`
            : `Careful! ${val} is not greater than ${target} — check the direction!`,
        });
      }
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setTarget(52); setLow(0); setHigh(8); setWon(false); }
      else if (step === 2) { setLow(5); setHigh(8); }
      else if (step === 3) { setLow(7); setHigh(8); setWon(true); }
    },
    1400
  );

  useSimoVizController(
    'bs-decision',
    ['pick_left', 'pick_right', 'pick_found', 'demo', 'reset'],
    (action) => {
      if (action.type === 'pick_left') handleChoice('left', { silentGoal: true });
      else if (action.type === 'pick_right') handleChoice('right', { silentGoal: true });
      else if (action.type === 'pick_found') handleChoice('found', { silentGoal: true });
      else if (action.type === 'demo') demo.toggle(() => resetGame(52));
      else if (action.type === 'reset') resetGame(52);
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">target = {target}</span>
            <span className="badge badge--mono badge--brand">steps = {steps}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(() => resetGame(52))}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
          {TARGETS.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip-btn ${target === t ? 'is-active' : ''}`}
              onClick={() => resetGame(t)}
            >
              {isAr ? `الهدف: ${t}` : `Target: ${t}`}
            </button>
          ))}
        </div>

        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((v, i) => {
            const dimmed = i < low || i > high;
            const isHit = won && i === mid;
            const isMid = !won && i === mid;
            return (
              <div key={`dec-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  {isMid || isHit ? 'MID' : ''}
                </div>
                <div className={`array-cell-box ${isHit ? 'is-found' : isMid ? 'is-compare' : dimmed ? 'is-dimmed' : ''}`}>
                  {v}
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {i === low && <span style={{ color: 'var(--state-push)' }}>L</span>}{' '}
                  {i === high && <span style={{ color: 'var(--accent-signal)' }}>H</span>}
                </div>
              </div>
            );
          })}
        </div>

        <BsNotice type={feedback.type} text={feedback.text} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm" disabled={won} onClick={() => handleChoice('left')}>
            <ArrowLeft size={13} />
            {isAr ? 'اذهب يساراً (high = mid - 1)' : 'Go Left (high = mid - 1)'}
          </button>
          <button type="button" className="btn btn--signal btn--sm" disabled={won} onClick={() => handleChoice('found')}>
            <CheckCircle2 size={13} />
            {isAr ? 'وجدناه! (return mid)' : 'Found! (return mid)'}
          </button>
          <button type="button" className="btn btn--primary btn--sm" disabled={won} onClick={() => handleChoice('right')}>
            {isAr ? 'اذهب يميناً (low = mid + 1)' : 'Go Right (low = mid + 1)'}
            <ArrowRight size={13} />
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => resetGame(target)}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   0. Lesson 01 — BinarySearchIntroLab (The Midpoint Halving Intuition)
   ============================================================================ */
export function BinarySearchIntroLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [5, 12, 19, 26, 33, 41, 48, 55, 62, 70, 79, 86, 94];
  const TARGET_CHOICES = [70, 19, 86];

  const [target, setTarget] = useState(70);
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(ARRAY.length - 1);
  const [lastMid, setLastMid] = useState(-1);
  const [eliminated, setEliminated] = useState(0);
  const [steps, setSteps] = useState(0);
  const [foundIdx, setFoundIdx] = useState(-1);
  const [note, setNote] = useState(null);

  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const finishGoal = () => {
    if (!goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const reset = (nextTarget = target) => {
    clearTimer('bs-intro');
    setTarget(nextTarget);
    setLow(0);
    setHigh(ARRAY.length - 1);
    setLastMid(-1);
    setEliminated(0);
    setSteps(0);
    setFoundIdx(-1);
    setNote(null);
  };

  const checkMid = ({ silentGoal = false } = {}) => {
    if (foundIdx >= 0 || low > high) return;
    const mid = Math.floor((low + high) / 2);
    const val = ARRAY[mid];
    setLastMid(mid);
    setSteps((s) => s + 1);

    if (val === target) {
      setFoundIdx(mid);
      setNote({
        type: 'success',
        text: isAr
          ? `أصبنا الهدف ${target} مباشرةً عند المنتصف [${mid}] بعد ${steps + 1} خطوات فقط (تخلّصنا من ${eliminated} عنصر)!`
          : `Found ${target} at middle [${mid}] in just ${steps + 1} steps (discarded ${eliminated} items)!`,
      });
      if (!silentGoal) finishGoal();
    } else if (val < target) {
      const dropCount = mid - low + 1;
      setLow(mid + 1);
      setEliminated((e) => e + dropCount);
      setNote({
        type: 'info',
        text: isAr
          ? `فتحنا المنتصف [${mid}] = ${val}. بما أن ${val} < ${target}، نرمي النصف الأيسر كاملاً (${dropCount} عناصر)!`
          : `Opened middle [${mid}] = ${val}. Since ${val} < ${target}, we discard the entire left half (${dropCount} items)!`,
      });
    } else {
      const dropCount = high - mid + 1;
      setHigh(mid - 1);
      setEliminated((e) => e + dropCount);
      setNote({
        type: 'info',
        text: isAr
          ? `فتحنا المنتصف [${mid}] = ${val}. بما أن ${val} > ${target}، نرمي النصف الأيمن كاملاً (${dropCount} عناصر)!`
          : `Opened middle [${mid}] = ${val}. Since ${val} > ${target}, we discard the entire right half (${dropCount} items)!`,
      });
    }
  };

  const runDemo = () => {
    reset(70);
    let curL = 0;
    let curH = ARRAY.length - 1;
    let curStep = 0;
    let curDrop = 0;
    const tgt = 70;

    const tick = () => {
      if (curL > curH) return;
      const mid = Math.floor((curL + curH) / 2);
      const val = ARRAY[mid];
      curStep += 1;
      setLastMid(mid);
      setSteps(curStep);
      if (val === tgt) {
        setFoundIdx(mid);
        setNote({
          type: 'success',
          text: isAr
            ? `أصبنا الهدف ${tgt} عند [${mid}] خلال ${curStep} خطوات فقط!`
            : `Found ${tgt} at [${mid}] in just ${curStep} steps!`,
        });
        return;
      }
      if (val < tgt) {
        const drop = mid - curL + 1;
        curL = mid + 1;
        curDrop += drop;
        setLow(curL);
        setEliminated(curDrop);
        setNote({
          type: 'info',
          text: isAr
            ? `arr[${mid}] = ${val} < ${tgt} ← استبعدنا ${drop} عناصر من اليسار.`
            : `arr[${mid}] = ${val} < ${tgt} -> discarded ${drop} items on the left.`,
        });
      } else {
        const drop = curH - mid + 1;
        curH = mid - 1;
        curDrop += drop;
        setHigh(curH);
        setEliminated(curDrop);
        setNote({
          type: 'info',
          text: isAr
            ? `arr[${mid}] = ${val} > ${tgt} ← استبعدنا ${drop} عناصر من اليمين.`
            : `arr[${mid}] = ${val} > ${tgt} -> discarded ${drop} items on the right.`,
        });
      }
      schedule(tick, 900, 'bs-intro');
    };
    schedule(tick, 200, 'bs-intro');
  };

  const demo = useDemoScript(1, runDemo, 3400);

  useSimoVizController('bs-intro', ['check_mid', 'reset', 'demo'], (action) => {
    if (action.type === 'check_mid') checkMid({ silentGoal: true });
    else if (action.type === 'reset') reset(target);
    else if (action.type === 'demo') demo.toggle(() => reset(70));
  });

  const nextMid = foundIdx < 0 && low <= high ? Math.floor((low + high) / 2) : -1;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">
              <Target size={12} /> target = {target}
            </span>
            <span className="badge badge--mono badge--push">
              {isAr ? `مُستبعَد: ${eliminated}` : `Eliminated: ${eliminated}`}
            </span>
            <span className="badge badge--mono">
              {isAr ? `خطوات: ${steps}` : `Steps: ${steps}`}
            </span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={1}
        onToggleDemo={() => demo.toggle(() => reset(70))}
        lang={lang}
      />

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Target size={14} /> {isAr ? 'اختر هدفاً:' : 'Pick target:'}
          </span>
          {TARGET_CHOICES.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip-btn ${target === t ? 'is-active' : ''}`}
              onClick={() => reset(t)}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => {
            const isDimmed = i < low || i > high;
            const isFound = foundIdx === i;
            const isMidPreview = foundIdx < 0 && i === nextMid;
            const isJustChecked = foundIdx < 0 && i === lastMid && isDimmed;
            return (
              <div key={`bsint-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.64rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isFound ? 'var(--state-push)' : 'var(--brand-primary)' }}>
                  {isFound ? 'FOUND' : isMidPreview ? 'MID?' : ''}
                </div>
                <div
                  className={`array-cell-box ${isFound ? 'is-found' : isMidPreview ? 'is-compare' : isDimmed || isJustChecked ? 'is-dimmed' : ''}`}
                  style={{ width: 38, height: 38, fontSize: '0.82rem' }}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <BsNotice
          type={note?.type || 'info'}
          text={
            note?.text ||
            (isAr
              ? `مصفوفة مرتّبة من ${ARRAY.length} عنصراً. بدلاً من البدء من [0]، اضغط «افتح المنتصف» لنبدأ من [${nextMid}] ونستبعد نصف المصفوفة فوراً!`
              : `Sorted array of ${ARRAY.length} items. Instead of starting at [0], click Check Middle to peek at [${nextMid}] and discard half!`)
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={foundIdx >= 0 || low > high}
            onClick={() => checkMid()}
          >
            <Play size={13} />
            {isAr ? 'افتح المنتصف (Check Middle)' : 'Check Middle'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => reset(target)}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}
