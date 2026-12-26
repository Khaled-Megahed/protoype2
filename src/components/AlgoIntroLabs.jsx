import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';

function AlgoNotice({ type = 'info', text }) {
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
   1. Lesson 01 — AlgoPipelineLab (Input -> Clear Finite Steps -> Output)
   ============================================================================ */
export function AlgoPipelineLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const PRESETS = [
    { id: 'p1', label: '[14, 7, 29, 3]', arr: [14, 7, 29, 3] },
    { id: 'p2', label: '[8, 42, 15, 6]', arr: [8, 42, 15, 6] },
  ];

  const [presetId, setPresetId] = useState('p1');
  const [stepIdx, setStepIdx] = useState(0); // 0 = start, 1..arr.length = checking, arr.length+1 = output
  const goalRef = useRef(false);

  const active = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  const arr = active.arr;
  const maxSteps = arr.length + 1;

  let currentMax = arr[0];
  const checkedLimit = Math.min(stepIdx, arr.length);
  for (let i = 1; i < checkedLimit; i += 1) {
    if (arr[i] > currentMax) currentMax = arr[i];
  }
  const done = stepIdx >= maxSteps;

  const stepNext = ({ silentGoal = false } = {}) => {
    const next = Math.min(maxSteps, stepIdx + 1);
    setStepIdx(next);
    if (!silentGoal && next >= maxSteps && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const reset = (nextPresetId = presetId) => {
    setPresetId(nextPresetId);
    setStepIdx(0);
  };

  useSimoVizController('algo-pipeline', ['step_next', 'reset'], (action) => {
    if (action.type === 'step_next') stepNext({ silentGoal: true });
    else if (action.type === 'reset') reset();
  });

  const stageText =
    stepIdx === 0
      ? isAr
        ? '1) المدخل (Input): جاهز! اضغط «الخطوة التالية» لتبدأ الخوارزمية.'
        : '1) Input ready! Click Next Step to begin execution.'
      : done
      ? isAr
        ? `3) المخرج النهائي (Output): أكبر قيمة مضمونة هي ${currentMax}!`
        : `3) Final Output: guaranteed maximum is ${currentMax}!`
      : isAr
      ? `2) خطوة ${stepIdx}/${arr.length}: نقارن arr[${stepIdx - 1}] = ${arr[stepIdx - 1]} مع أفضل قيمة حتى الآن (${currentMax}).`
      : `2) Step ${stepIdx}/${arr.length}: compare arr[${stepIdx - 1}] = ${arr[stepIdx - 1]} with current best (${currentMax}).`;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip-btn font-mono ${presetId === p.id ? 'is-active' : ''}`}
              style={{ padding: '2px 8px', fontSize: '0.72rem' }}
              onClick={() => reset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="badge badge--mono badge--push">max = {stepIdx > 0 ? currentMax : '?'}</span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }} dir="ltr">
          <span className={`badge badge--mono ${stepIdx === 0 ? 'badge--predict' : ''}`}>INPUT</span>
          <ArrowRight size={14} style={{ color: 'var(--ink-muted)' }} />
          <span className={`badge badge--mono ${stepIdx > 0 && !done ? 'badge--brand' : ''}`}>STEPS</span>
          <ArrowRight size={14} style={{ color: 'var(--ink-muted)' }} />
          <span className={`badge badge--mono ${done ? 'badge--push' : ''}`}>OUTPUT: {done ? currentMax : '?'}</span>
        </div>

        <div className="array-cells-row" dir="ltr">
          {arr.map((val, i) => {
            const isCur = stepIdx === i + 1;
            const isMax = done && val === currentMax;
            return (
              <div key={`ap-${i}`} className="array-cell-col">
                <div className={`array-cell-box ${isMax ? 'is-found' : isCur ? 'is-compare' : stepIdx > i + 1 ? 'is-dimmed' : ''}`}>
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <AlgoNotice type={done ? 'success' : 'info'} text={stageText} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" disabled={done} onClick={() => stepNext()}>
            <Play size={13} />
            <span>{isAr ? 'الخطوة التالية' : 'Next Step'}</span>
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => reset()}>
            <RotateCcw size={13} />
            <span>{isAr ? 'إعادة' : 'Reset'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 02 — AlgoStepCounterLab (Hardware ms vs Exact Step Count)
   ============================================================================ */
export function AlgoStepCounterLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const SIZES = [10, 100, 1000];
  const [cpu, setCpu] = useState('fast');
  const [n, setN] = useState(100);
  const [changedCpu, setChangedCpu] = useState(false);
  const [changedN, setChangedN] = useState(false);
  const goalRef = useRef(false);

  const checkDone = (didCpu, didN) => {
    if (!goalRef.current && didCpu && didN) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const switchCpu = (nextCpu, { silentGoal = false } = {}) => {
    setCpu(nextCpu);
    if (!silentGoal) {
      setChangedCpu(true);
      checkDone(true, changedN);
    }
  };

  const chooseN = (nextN, { silentGoal = false } = {}) => {
    setN(nextN);
    if (!silentGoal) {
      setChangedN(true);
      checkDone(changedCpu, true);
    }
  };

  useSimoVizController('algo-step-counter', ['switch_cpu', 'set_n'], (action) => {
    if (action.type === 'switch_cpu' && (action.value === 'fast' || action.value === 'slow')) {
      switchCpu(action.value, { silentGoal: true });
    } else if (action.type === 'set_n' && SIZES.includes(Number(action.value))) {
      chooseN(Number(action.value), { silentGoal: true });
    }
  });

  const ms = cpu === 'fast' ? (n * 0.002).toFixed(3) : (n * 0.025).toFixed(3);

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Cpu size={14} style={{ color: 'var(--brand-primary)' }} />
          <span className="badge badge--mono badge--brand">STEP COUNTING</span>
        </div>
        <span className="badge badge--mono">n = {n}</span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
          <div className="segmented-control">
            <button type="button" className={`segmented-btn ${cpu === 'fast' ? 'is-active' : ''}`} onClick={() => switchCpu('fast')}>
              {isAr ? 'حاسوب سريع' : 'Fast PC'}
            </button>
            <button type="button" className={`segmented-btn ${cpu === 'slow' ? 'is-active' : ''}`} onClick={() => switchCpu('slow')}>
              {isAr ? 'حاسوب بطيء' : 'Slow PC'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            {SIZES.map((sz) => (
              <button key={sz} type="button" className={`chip-btn font-mono ${n === sz ? 'is-active' : ''}`} onClick={() => chooseN(sz)}>
                n={sz}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, width: '100%', maxWidth: 460 }}>
          <div style={{ padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)', textAlign: 'center' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'الزمن (يتأثر بالجهاز)' : 'Wall Time (CPU-dependent)'}
            </div>
            <div className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--state-error)' }}>
              {ms} ms
            </div>
          </div>
          <div style={{ padding: 14, borderRadius: 'var(--radius-md)', border: '1px solid var(--brand-primary)', background: 'var(--bg-subtle)', textAlign: 'center' }}>
            <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'عدد الخطوات (ثابت دائماً!)' : 'Exact Steps (Invariant!)'}
            </div>
            <div className="font-mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--state-push)' }}>
              {n} {isAr ? 'خطوة' : 'steps'}
            </div>
          </div>
        </div>

        <AlgoNotice
          type={changedCpu && changedN ? 'success' : 'info'}
          text={
            isAr
              ? 'لاحظ: بتغيير الجهاز تغيّرت المللي ثانية 12×، لكن عدد خطوات الخوارزمية بقي تماماً نفس الرقم!'
              : 'Switching CPUs changed milliseconds by 12×, yet the algorithm’s step count stayed identical!'
          }
        />
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — AlgoBigOLab (O(1) vs O(log n) vs O(n) vs O(n²))
   ============================================================================ */
export function AlgoBigOLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const SIZES = [8, 32, 128, 1024];
  const [n, setN] = useState(32);
  const [seen, setSeen] = useState(() => new Set([32]));
  const goalRef = useRef(false);

  const chooseN = (nextN, { silentGoal = false } = {}) => {
    setN(nextN);
    if (!silentGoal) {
      const nextSet = new Set(seen);
      nextSet.add(nextN);
      setSeen(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('algo-big-o', ['set_n'], (action) => {
    if (action.type === 'set_n' && SIZES.includes(Number(action.value))) {
      chooseN(Number(action.value), { silentGoal: true });
    }
  });

  const rows = [
    { label: 'O(1)', ops: 1, color: 'var(--state-push)' },
    { label: 'O(log n)', ops: Math.ceil(Math.log2(n)), color: 'var(--brand-primary)' },
    { label: 'O(n)', ops: n, color: 'var(--accent-signal)' },
    { label: 'O(n²)', ops: n * n, color: 'var(--state-error)' },
  ];
  const maxLog = Math.log10(n * n + 1);

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">BIG-O GROWTH</span>
        <span className="badge badge--mono badge--predict">n = {n.toLocaleString()}</span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {SIZES.map((sz) => (
            <button key={sz} type="button" className={`chip-btn font-mono ${n === sz ? 'is-active' : ''}`} onClick={() => chooseN(sz)}>
              n = {sz.toLocaleString()}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, width: '100%', maxWidth: 480 }}>
          {rows.map((r) => {
            const pct = Math.max(4, Math.round((Math.log10(r.ops + 1) / maxLog) * 100));
            return (
              <div key={r.label} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700 }}>
                  <span className="font-mono">{r.label}</span>
                  <span className="font-mono">{r.ops.toLocaleString()} {isAr ? 'عملية' : 'ops'}</span>
                </div>
                <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: r.color, transition: 'width 260ms ease' }} />
                </div>
              </div>
            );
          })}
        </div>

        <AlgoNotice
          type={n >= 128 ? 'warning' : 'info'}
          text={
            n >= 128
              ? isAr
                ? `عند n = ${n.toLocaleString()}: O(log n) تحتاج ${Math.ceil(Math.log2(n))} فقط، بينما تقفز O(n²) إلى ${(n * n).toLocaleString()} عملية!`
                : `At n = ${n.toLocaleString()}: O(log n) needs just ${Math.ceil(Math.log2(n))} ops while O(n²) hits ${(n * n).toLocaleString()}!`
              : isAr
              ? 'ارفع n إلى 128 أو 1,024 لمشاهدة كيف يتباعد O(log n) و O(n²) جذرياً!'
              : 'Raise n to 128 or 1,024 to watch O(log n) and O(n²) diverge dramatically!'
          }
        />
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 04 — AlgoCasesLab (Best / Average / Worst Case)
   ============================================================================ */
export function AlgoCasesLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [11, 24, 37, 45, 58, 63, 79, 88];
  const CASES = [
    { id: 'best', target: 11, ar: 'أفضل حالة (11)', en: 'Best (11)' },
    { id: 'avg', target: 45, ar: 'متوسط الحالة (45)', en: 'Average (45)' },
    { id: 'worst', target: 99, ar: 'أسوأ حالة (مفقود)', en: 'Worst (Missing)' },
  ];

  const [caseId, setCaseId] = useState('best');
  const [curIdx, setCurIdx] = useState(-1);
  const [foundIdx, setFoundIdx] = useState(-1);
  const [notFound, setNotFound] = useState(false);
  const [checks, setChecks] = useState(0);
  const [seen, setSeen] = useState(() => new Set());
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const active = CASES.find((c) => c.id === caseId) || CASES[0];

  const selectCase = (id) => {
    clearTimer('algo-cases');
    setCaseId(id);
    setCurIdx(-1);
    setFoundIdx(-1);
    setNotFound(false);
    setChecks(0);
  };

  const runScan = ({ silentGoal = false } = {}) => {
    clearTimer('algo-cases');
    setCurIdx(-1);
    setFoundIdx(-1);
    setNotFound(false);
    setChecks(0);

    let i = 0;
    const doneCb = () => {
      if (silentGoal) return;
      const nextSet = new Set(seen);
      nextSet.add(caseId);
      setSeen(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    };

    const tick = () => {
      setCurIdx(i);
      setChecks(i + 1);
      if (ARRAY[i] === active.target) {
        setFoundIdx(i);
        doneCb();
        return;
      }
      i += 1;
      if (i < ARRAY.length) schedule(tick, 260, 'algo-cases');
      else {
        setNotFound(true);
        doneCb();
      }
    };
    schedule(tick, 120, 'algo-cases');
  };

  useSimoVizController('algo-cases', ['select_case', 'run_scan'], (action) => {
    if (action.type === 'select_case' && CASES.some((c) => c.id === action.value)) {
      selectCase(action.value);
    } else if (action.type === 'run_scan') runScan({ silentGoal: true });
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--predict">
          {isAr ? `مقارنات: ${checks}` : `Checks: ${checks}`}
        </span>
        <span className="badge badge--mono">
          {isAr ? `حالات مجرّبة: ${seen.size}/2` : `Tried: ${seen.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {CASES.map((c) => (
            <button key={c.id} type="button" className={`chip-btn ${caseId === c.id ? 'is-active' : ''}`} onClick={() => selectCase(c.id)}>
              {isAr ? c.ar : c.en}
            </button>
          ))}
        </div>

        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => (
            <div key={`ac-${i}`} className="array-cell-col">
              <div
                className={`array-cell-box ${
                  foundIdx === i ? 'is-found' : curIdx === i && !notFound ? 'is-compare' : (curIdx > i || notFound) ? 'is-dimmed' : ''
                }`}
              >
                {val}
              </div>
              <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
            </div>
          ))}
        </div>

        <AlgoNotice
          type={foundIdx >= 0 ? 'success' : notFound ? 'warning' : 'info'}
          text={
            foundIdx >= 0
              ? isAr
                ? `وصلنا للهدف ${active.target} عند [${foundIdx}] بعد ${checks} ${checks === 1 ? 'مقارنة فقط (أفضل حالة)!' : 'مقارنات.'}`
                : `Found ${active.target} at [${foundIdx}] in ${checks} check(s)!`
              : notFound
              ? isAr
                ? `أسوأ حالة: فحصنا كل العناصر (${ARRAY.length}) ولم نجد الهدف.`
                : `Worst case: scanned all ${ARRAY.length} items with no match.`
              : isAr
              ? 'اختر حالة واضغط «شغّل الفحص» لملاحظة اختلاف عدد الخطوات.'
              : 'Pick a case and click Run Scan to compare steps.'
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runScan()}>
            <Play size={13} />
            <span>{isAr ? 'شغّل الفحص' : 'Run Scan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 05 — AlgoTimeSpaceLab (Nested Loops vs Seen Set)
   ============================================================================ */
export function AlgoTimeSpaceLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [4, 9, 2, 7, 9, 5];

  const [strategy, setStrategy] = useState('nested');
  const [ran, setRan] = useState(false);
  const [seenStrategies, setSeenStrategies] = useState(() => new Set());
  const goalRef = useRef(false);

  const runCheck = ({ silentGoal = false } = {}) => {
    setRan(true);
    if (!silentGoal) {
      const nextSet = new Set(seenStrategies);
      nextSet.add(strategy);
      setSeenStrategies(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('algo-time-space', ['switch_strategy', 'run_check'], (action) => {
    if (action.type === 'switch_strategy' && (action.value === 'nested' || action.value === 'set')) {
      setStrategy(action.value);
      setRan(false);
    } else if (action.type === 'run_check') runCheck({ silentGoal: true });
  });

  const steps = strategy === 'nested' ? 14 : 5;
  const extraMem = strategy === 'nested' ? 0 : 4;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${strategy === 'nested' ? 'is-active' : ''}`}
            onClick={() => {
              setStrategy('nested');
              setRan(false);
            }}
          >
            {isAr ? 'حلقات متداخلة O(n²)' : 'Nested Loops O(n²)'}
          </button>
          <button
            type="button"
            className={`segmented-btn ${strategy === 'set' ? 'is-active' : ''}`}
            onClick={() => {
              setStrategy('set');
              setRan(false);
            }}
          >
            {isAr ? 'ذاكرة مساعدة O(n)' : 'Seen Set O(n)'}
          </button>
        </div>
        <span className="badge badge--mono">
          {isAr ? `أساليب مجرّبة: ${seenStrategies.size}/2` : `Tried: ${seenStrategies.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((val, i) => (
            <div key={`ts-${i}`} className="array-cell-col">
              <div className={`array-cell-box ${ran && val === 9 ? 'is-found' : ''}`}>{val}</div>
              <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{i}]</span>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, width: '100%', maxWidth: 460 }}>
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)', textAlign: 'center' }}>
            <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{isAr ? 'المقارنات (Time)' : 'Comparisons (Time)'}</div>
            <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: strategy === 'nested' ? 'var(--state-error)' : 'var(--state-push)' }}>
              {ran ? steps : '—'}
            </div>
          </div>
          <div style={{ padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)', textAlign: 'center' }}>
            <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{isAr ? 'ذاكرة إضافية (Space)' : 'Extra RAM (Space)'}</div>
            <div className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: strategy === 'nested' ? 'var(--state-push)' : 'var(--brand-primary)' }}>
              {ran ? `${extraMem} slots` : '—'}
            </div>
          </div>
        </div>

        <AlgoNotice
          type={ran ? 'success' : 'info'}
          text={
            ran
              ? strategy === 'nested'
                ? isAr
                  ? 'حلقات متداخلة: صفر ذاكرة إضافية، لكن 14 مقارنة لاكتشاف الرقم المكرّر 9!'
                  : 'Nested loops: 0 extra RAM, yet 14 comparisons to spot duplicate 9!'
                : isAr
                ? 'ذاكرة مساعدة (Seen Set): خزّنا 4 قيم مؤقتة فقط فاكتشفنا التكرار 9 في 5 خطوات!'
                : 'Seen Set: stored 4 items in RAM and caught duplicate 9 in just 5 steps!'
              : isAr
              ? 'اضغط «اكتشف التكرار» وقارن بين الأسلوبين.'
              : 'Click Find Duplicate and compare both strategies.'
          }
        />

        <div data-simo-target="controls" style={{ display: 'flex', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runCheck()}>
            <Play size={13} />
            <span>{isAr ? 'اكتشف التكرار (9)' : 'Find Duplicate (9)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   6. Lesson 06 — AlgoEdgeTesterLab (Preconditions & Edge Cases)
   ============================================================================ */
export function AlgoEdgeTesterLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CASES = [
    {
      id: 'empty',
      label: '[] (Empty)',
      naiveAr: 'ينهار! خطأ IndexError عند محاولة قراءة arr[0].',
      naiveEn: 'Crashes with IndexError when reading arr[0]!',
      guardedAr: 'يعيد -1 فوراً بأمان لأن len(arr) == 0.',
      guardedEn: 'Safely returns -1 right away because len(arr) == 0.',
    },
    {
      id: 'single',
      label: '[42] (Single)',
      naiveAr: 'يفشل إذا كتبنا while low < high وتجاهلنا الخانة الوحيدة!',
      naiveEn: 'Misses 42 if condition uses < instead of <=!',
      guardedAr: 'يفحص الخانة [0] ويُعيد 0 بدقة تامة.',
      guardedEn: 'Checks slot [0] and returns 0 cleanly.',
    },
    {
      id: 'dups',
      label: '[5, 5, 5] (Dups)',
      naiveAr: 'يعيد فهرساً عشوائياً في المنتصف بدل أول ظهور [0].',
      naiveEn: 'Returns an arbitrary duplicate instead of first index [0].',
      guardedAr: 'يحدّد بوضوح: يعيد أول فهرس مطابق [0].',
      guardedEn: 'Clear contract: reliably returns the first index [0].',
    },
    {
      id: 'unsorted',
      label: '[9, 2, 7] (Unsorted)',
      naiveAr: 'البحث الثنائي يرمي النصف الصحيح ويضيع الرقم 9!',
      naiveEn: 'Binary Search throws away the right half and misses 9!',
      guardedAr: 'نستخدم البحث الخطي أو نرتّب البيانات أولاً!',
      guardedEn: 'Switch to Linear Search or sort the input first!',
    },
  ];

  const [caseId, setCaseId] = useState('empty');
  const [tested, setTested] = useState(() => new Set(['empty']));
  const goalRef = useRef(false);

  const testCase = (id, { silentGoal = false } = {}) => {
    setCaseId(id);
    if (!silentGoal) {
      const nextSet = new Set(tested);
      nextSet.add(id);
      setTested(nextSet);
      if (nextSet.size >= 3 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('algo-edge-tester', ['test_case'], (action) => {
    if (action.type === 'test_case' && CASES.some((c) => c.id === action.value)) {
      testCase(action.value, { silentGoal: true });
    }
  });

  const active = CASES.find((c) => c.id === caseId) || CASES[0];

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">EDGE CASE TESTER</span>
        <span className="badge badge--mono">
          {isAr ? `حالات مختبَرة: ${tested.size}/3` : `Tested: ${tested.size}/3`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {CASES.map((c) => (
            <button key={c.id} type="button" className={`chip-btn font-mono ${caseId === c.id ? 'is-active' : ''}`} onClick={() => testCase(c.id)}>
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, width: '100%' }}>
          <div className="alert-box alert-box--error" style={{ flexDirection: 'column', gap: 4 }}>
            <strong>{isAr ? 'خوارزمية غير محمية (Naive)' : 'Naive Implementation'}</strong>
            <span style={{ fontSize: '0.8rem' }}>{isAr ? active.naiveAr : active.naiveEn}</span>
          </div>
          <div className="alert-box alert-box--success" style={{ flexDirection: 'column', gap: 4 }}>
            <strong>{isAr ? 'خوارزمية محمية (Guarded)' : 'Guarded Implementation'}</strong>
            <span style={{ fontSize: '0.8rem' }}>{isAr ? active.guardedAr : active.guardedEn}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
