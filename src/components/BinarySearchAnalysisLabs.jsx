import { useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bug,
  CheckCircle2,
  Play,
  RotateCcw,
} from 'lucide-react';
import { DemoControlBar } from './ui/DemoControlBar';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';

function AnalysisNotice({ type = 'info', text }) {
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
      {type === 'error' ? (
        <AlertOctagon size={15} style={{ flexShrink: 0 }} />
      ) : type === 'warning' ? (
        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
      ) : (
        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
      )}
      <span>{text}</span>
    </div>
  );
}

/* ============================================================================
   1. Lesson 05 — NotFoundCollapseLab (Missing Target: low > high -> -1)
   ============================================================================ */
export function NotFoundCollapseLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [4, 9, 14, 21, 29, 35, 44];
  const FRAMES = [
    { low: 0, mid: 3, high: 6, done: false, ar: 'arr[3] = 21 > 18 ← نحذف [3..6] وننتقل يساراً (high = 2).', en: 'arr[3] = 21 > 18 -> discard [3..6], set high = 2.' },
    { low: 0, mid: 1, high: 2, done: false, ar: 'arr[1] = 9 < 18 ← نحذف [0..1] وننتقل يميناً (low = 2).', en: 'arr[1] = 9 < 18 -> discard [0..1], set low = 2.' },
    { low: 2, mid: 2, high: 2, done: false, ar: 'low == high == 2: فحص آخر عنصر arr[2] = 14 < 18 ← low = 3.', en: 'low == high == 2: check final item arr[2] = 14 < 18 -> low = 3.' },
    { low: 3, mid: -1, high: 2, done: true, ar: 'تقاطع low (3) > high (2)! النافذة فارغة تماماً ← return -1.', en: 'low (3) crossed high (2)! Empty window -> return -1.' },
  ];

  const [idx, setIdx] = useState(0);
  const goalRef = useRef(false);
  const frame = FRAMES[idx];

  const stepNext = ({ silentGoal = false } = {}) => {
    const next = Math.min(FRAMES.length - 1, idx + 1);
    setIdx(next);
    if (next === FRAMES.length - 1 && !silentGoal && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const reset = () => setIdx(0);

  const demo = useDemoScript(
    FRAMES.length,
    (step) => setIdx(Math.min(FRAMES.length - 1, step - 1)),
    1300
  );

  useSimoVizController(
    'bs-not-found',
    ['step_next', 'demo', 'reset'],
    (action) => {
      if (action.type === 'step_next') stepNext({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(reset);
      else if (action.type === 'reset') reset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">target = 18</span>
            <span className={`badge badge--mono ${frame.done ? 'badge--error' : 'badge--brand'}`}>
              L={frame.low} · H={frame.high} {frame.done ? '(low > high → -1)' : ''}
            </span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={FRAMES.length}
        onToggleDemo={() => demo.toggle(reset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((v, i) => {
            const dimmed = frame.done || i < frame.low || i > frame.high;
            const isMid = !frame.done && i === frame.mid;
            return (
              <div key={`nf-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  {isMid ? 'MID' : ''}
                </div>
                <div className={`array-cell-box ${isMid ? 'is-compare' : dimmed ? 'is-dimmed' : ''}`}>
                  {v}
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {i === frame.low && <span style={{ color: 'var(--state-push)' }}>L</span>}{' '}
                  {i === frame.high && <span style={{ color: 'var(--accent-signal)' }}>H</span>}
                </div>
              </div>
            );
          })}
        </div>

        <AnalysisNotice type={frame.done ? 'error' : 'info'} text={isAr ? frame.ar : frame.en} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" disabled={frame.done} onClick={() => stepNext()}>
            {isAr ? 'خطوة تالية' : 'Next Step'}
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
   2. Lesson 06 — BinarySearchBugLab (Infinite Loop & Off-by-One Traps)
   ============================================================================ */
export function BinarySearchBugLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [5, 9];
  const TARGET = 9;

  const MODES = {
    'low-eq-mid': {
      labelAr: 'خطأ: low = mid (حلقة لا نهائية)',
      labelEn: 'Bug: low = mid (Infinite Loop)',
      snippet: 'while low <= high:\n    mid = (low + high) // 2\n    if arr[mid] < target:\n        low = mid  # ❌ BUG!',
      frames: [
        { low: 0, mid: 0, high: 1, alarm: false, ar: 'تكرار 1: mid = (0+1)//2 = 0، arr[0]=5 < 9 ← low = 0!', en: 'Iter 1: mid = (0+1)//2 = 0, arr[0]=5 < 9 -> low = 0!' },
        { low: 0, mid: 0, high: 1, alarm: false, ar: 'تكرار 2: نفس القيم! low=0, mid=0, high=1 لم تتغيّر!', en: 'Iter 2: Identical! low=0, mid=0, high=1 never shrunk!' },
        { low: 0, mid: 0, high: 1, alarm: true, ar: 'إنذار حلقة لا نهائية! البرنامج عالق إلى الأبد في [0..1]!', en: 'INFINITE LOOP DETECTED! Frozen forever at [0..1]!' },
      ],
    },
    'lt-high': {
      labelAr: 'خطأ: low < high (Off-by-One)',
      labelEn: 'Bug: low < high (Off-by-One)',
      snippet: 'while low < high:  # ❌ BUG!\n    mid = (low + high) // 2\n    if arr[mid] < target:\n        low = mid + 1',
      frames: [
        { low: 0, mid: 0, high: 1, alarm: false, ar: 'تكرار 1: mid = 0، arr[0]=5 < 9 ← نرفع low = 1.', en: 'Iter 1: mid = 0, arr[0]=5 < 9 -> low = 1.' },
        { low: 1, mid: -1, high: 1, alarm: true, ar: 'فشل! توقف while low < high عند 1 < 1 (False) وفوّت 9 في [1] ← return -1!', en: 'FAIL! while 1 < 1 exited early and missed 9 at [1] -> returned -1!' },
      ],
    },
    fixed: {
      labelAr: 'الصحيح: low <= high & mid ± 1',
      labelEn: 'Fixed: low <= high & mid ± 1',
      snippet: 'while low <= high:  # ✅\n    mid = (low + high) // 2\n    if arr[mid] < target:\n        low = mid + 1  # ✅',
      frames: [
        { low: 0, mid: 0, high: 1, alarm: false, ar: 'تكرار 1: mid = 0، arr[0]=5 < 9 ← نرفع low = mid + 1 = 1.', en: 'Iter 1: mid = 0, arr[0]=5 < 9 -> low = mid + 1 = 1.' },
        { low: 1, mid: 1, high: 1, found: true, ar: 'نجاح! low <= high دخلت عند [1] ووجدت 9 فوراً (return 1)!', en: 'SUCCESS! low <= high checked [1] and returned 1!' },
      ],
    },
  };

  const [mode, setMode] = useState('low-eq-mid');
  const [stepIdx, setStepIdx] = useState(0);
  const sawBugRef = useRef(false);
  const sawFixedRef = useRef(false);
  const goalRef = useRef(false);

  const curMode = MODES[mode];
  const frame = curMode.frames[Math.min(stepIdx, curMode.frames.length - 1)];

  const checkGoal = () => {
    if (sawBugRef.current && sawFixedRef.current && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const selectMode = (nextMode) => {
    setMode(nextMode);
    setStepIdx(0);
  };

  const runTrace = ({ silentGoal = false } = {}) => {
    const lastIdx = MODES[mode].frames.length - 1;
    setStepIdx(lastIdx);
    if (!silentGoal) {
      if (mode === 'fixed') sawFixedRef.current = true;
      else sawBugRef.current = true;
      checkGoal();
    }
  };

  const stepTrace = ({ silentGoal = false } = {}) => {
    const lastIdx = curMode.frames.length - 1;
    const next = Math.min(lastIdx, stepIdx + 1);
    setStepIdx(next);
    if (next === lastIdx && !silentGoal) {
      if (mode === 'fixed') sawFixedRef.current = true;
      else sawBugRef.current = true;
      checkGoal();
    }
  };

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) { setMode('low-eq-mid'); setStepIdx(2); }
      else if (step === 2) { setMode('fixed'); setStepIdx(1); }
    },
    1800
  );

  useSimoVizController(
    'bs-bugs',
    ['select_bug', 'step_trace', 'run_trace', 'demo', 'reset'],
    (action) => {
      if (action.type === 'select_bug' && MODES[action.value]) selectMode(action.value);
      else if (action.type === 'step_trace') stepTrace({ silentGoal: true });
      else if (action.type === 'run_trace') runTrace({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(() => selectMode('low-eq-mid'));
      else if (action.type === 'reset') selectMode('low-eq-mid');
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">
              <Bug size={11} /> [5, 9] · target = {TARGET}
            </span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={2}
        onToggleDemo={() => demo.toggle(() => selectMode('low-eq-mid'))}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {Object.entries(MODES).map(([key, item]) => (
            <button
              key={key}
              type="button"
              className={`btn btn--sm ${mode === key ? (key === 'fixed' ? 'btn--primary' : 'btn--signal') : 'btn'}`}
              onClick={() => selectMode(key)}
            >
              {isAr ? item.labelAr : item.labelEn}
            </button>
          ))}
        </div>

        <pre
          dir="ltr"
          className="font-mono"
          style={{
            margin: 0,
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--bg-ide)',
            border: `1px solid ${mode === 'fixed' ? 'var(--state-push)' : 'var(--state-error)'}`,
            fontSize: '0.78rem',
            lineHeight: 1.55,
            overflowX: 'auto',
          }}
        >
          {curMode.snippet}
        </pre>

        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((v, i) => (
            <div key={`bug-${i}`} className="array-cell-col">
              <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {i === frame.mid ? 'MID' : ''}
              </div>
              <div className={`array-cell-box ${frame.found && i === frame.mid ? 'is-found' : frame.alarm && mode === 'low-eq-mid' ? 'is-swap' : i === frame.mid ? 'is-compare' : ''}`}>
                {v}
              </div>
              <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                {i === frame.low && <span style={{ color: 'var(--state-push)' }}>L</span>}{' '}
                {i === frame.high && <span style={{ color: 'var(--accent-signal)' }}>H</span>}
              </div>
            </div>
          ))}
        </div>

        <AnalysisNotice
          type={frame.found ? 'success' : frame.alarm ? 'error' : 'warning'}
          text={isAr ? frame.ar : frame.en}
        />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runTrace()}>
            <Play size={13} />
            {isAr ? 'شغّل التتبّع' : 'Run Trace'}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => stepTrace()}>
            {isAr ? 'خطوة تالية' : 'Step'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStepIdx(0)}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 07 — LogScaleExplorerLab (O(log n) Scaling Funnel up to 1,000,000)
   ============================================================================ */
export function LogScaleExplorerLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const PRESETS = [8, 16, 64, 1024, 100000, 1000000];
  const [n, setN] = useState(1024);
  const visitedRef = useRef(new Set([1024]));
  const goalRef = useRef(false);

  const bsWorst = Math.floor(Math.log2(n)) + 1;
  const funnel = [];
  let cur = n;
  while (cur >= 1 && funnel.length < 22) {
    funnel.push(cur);
    if (cur === 1) break;
    cur = Math.floor(cur / 2);
  }

  const pickN = (val, { silentGoal = false } = {}) => {
    const safe = Math.max(8, Math.min(1000000, Number(val) || 1024));
    setN(safe);
    if (!silentGoal) {
      visitedRef.current.add(safe);
      if (visitedRef.current.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) pickN(64, { silentGoal: true });
      else if (step === 2) pickN(1024, { silentGoal: true });
      else if (step === 3) pickN(1000000, { silentGoal: true });
    },
    1400
  );

  useSimoVizController(
    'bs-complexity',
    ['set_n', 'demo', 'reset'],
    (action) => {
      if (action.type === 'set_n') pickN(action.value, { silentGoal: true });
      else if (action.type === 'demo') demo.toggle(() => pickN(1024, { silentGoal: true }));
      else if (action.type === 'reset') pickN(1024, { silentGoal: true });
    }
  );

  const ratioPct = Math.max(2, Math.min(100, (bsWorst / Math.max(1, n)) * 100));

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">n = {n.toLocaleString()}</span>
            <span className="badge badge--mono badge--push">Binary max: {bsWorst}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(() => pickN(1024, { silentGoal: true }))}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={`chip-btn ${n === p ? 'is-active' : ''}`}
              onClick={() => pickN(p)}
            >
              {p.toLocaleString()}
            </button>
          ))}
        </div>

        <div className="two-col-grid">
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-signal)' }}>
              {isAr ? `البحث الخطي O(n): حتى ${n.toLocaleString()} فحص` : `Linear O(n): up to ${n.toLocaleString()} checks`}
            </div>
            <div style={{ height: 14, borderRadius: 999, background: 'var(--accent-signal)', width: '100%' }} />
          </div>
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--state-push)' }}>
              {isAr ? `البحث الثنائي O(log n): فقط ${bsWorst} فحص!` : `Binary O(log n): only ${bsWorst} checks!`}
            </div>
            <div style={{ height: 14, borderRadius: 999, background: 'var(--bg-inset)', overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 999, background: 'var(--state-push)', width: `${ratioPct}%` }} />
            </div>
          </div>
        </div>

        <div
          dir="ltr"
          style={{
            display: 'flex',
            gap: 5,
            flexWrap: 'wrap',
            alignItems: 'center',
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-subtle)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.75rem',
          }}
        >
          {funnel.map((val, i) => (
            <span key={`fn-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span className={`badge badge--mono ${val === 1 ? 'badge--push' : 'badge--brand'}`}>
                {val.toLocaleString()}
              </span>
              {i < funnel.length - 1 && <span style={{ opacity: 0.5 }}>→</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 08 — LowerBoundDuplicatesLab (First Occurrence in Sorted Duplicates)
   ============================================================================ */
export function LowerBoundDuplicatesLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [2, 4, 4, 4, 4, 7, 9, 12];
  const FRAMES = [
    { low: 0, mid: 3, high: 7, ans: 3, done: false, ar: 'arr[3] == 4! نحفظ المرشح ans = 3 لكن لا نتوقف — نبحث يساراً (high = 2).', en: 'arr[3] == 4! Save ans = 3, do not stop — move left (high = 2).' },
    { low: 0, mid: 1, high: 2, ans: 1, done: false, ar: 'arr[1] == 4! نحدّث ans = 1 ونواصل يساراً (high = 0).', en: 'arr[1] == 4! Update ans = 1 and keep moving left (high = 0).' },
    { low: 0, mid: 0, high: 0, ans: 1, done: false, ar: 'arr[0] = 2 < 4 ← نرفع low = 1.', en: 'arr[0] = 2 < 4 -> advance low = 1.' },
    { low: 1, mid: -1, high: 0, ans: 1, done: true, ar: 'انتهت الحلقة (low > high)! أول ظهور للرقم 4 هو الفهرس ans = 1.', en: 'Loop ended (low > high)! First occurrence of 4 is ans = 1.' },
  ];

  const [idx, setIdx] = useState(0);
  const goalRef = useRef(false);
  const frame = FRAMES[idx];

  const stepNext = ({ silentGoal = false } = {}) => {
    const next = Math.min(FRAMES.length - 1, idx + 1);
    setIdx(next);
    if (next === FRAMES.length - 1 && !silentGoal && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const reset = () => setIdx(0);

  const demo = useDemoScript(
    FRAMES.length,
    (step) => setIdx(Math.min(FRAMES.length - 1, step - 1)),
    1400
  );

  useSimoVizController(
    'bs-lower-bound',
    ['step_next', 'demo', 'reset'],
    (action) => {
      if (action.type === 'step_next') stepNext({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(reset);
      else if (action.type === 'reset') reset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--predict">first index of 4</span>
            <span className="badge badge--mono badge--push">ans = {frame.ans}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={FRAMES.length}
        onToggleDemo={() => demo.toggle(reset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="array-cells-row" dir="ltr">
          {ARRAY.map((v, i) => {
            const isAns = i === frame.ans;
            const isMid = !frame.done && i === frame.mid;
            const dimmed = frame.done ? !isAns : (i < frame.low || i > frame.high) && !isAns;
            return (
              <div key={`lb-${i}`} className="array-cell-col">
                <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: isAns ? 'var(--state-push)' : 'var(--brand-primary)' }}>
                  {isAns ? 'ANS' : isMid ? 'MID' : ''}
                </div>
                <div className={`array-cell-box ${isAns ? 'is-found' : isMid ? 'is-compare' : dimmed ? 'is-dimmed' : ''}`}>
                  {v}
                </div>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>[{i}]</span>
              </div>
            );
          })}
        </div>

        <AnalysisNotice type={frame.done ? 'success' : 'info'} text={isAr ? frame.ar : frame.en} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" disabled={frame.done} onClick={() => stepNext()}>
            {isAr ? 'خطوة تالية' : 'Next Step'}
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
