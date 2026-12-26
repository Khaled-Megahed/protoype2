import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { formatHexAddress } from '../utils/formatters';

function IntroNotice({ type = 'info', text }) {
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
   1. Lesson 01 — DsOrganizeLab (Unorganized vs Array vs Stack vs Queue)
   ============================================================================ */
export function DsOrganizeLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ITEMS = [24, 9, 42, 15, 31];
  const VIEWS = [
    { id: 'pile', ar: 'بيانات مبعثرة', en: 'Unorganized Pile' },
    { id: 'array', ar: 'مصفوفة [Array]', en: 'Array [i]' },
    { id: 'stack', ar: 'مكدس (Stack)', en: 'Stack (LIFO)' },
    { id: 'queue', ar: 'طابور (Queue)', en: 'Queue (FIFO)' },
  ];

  const [view, setView] = useState('pile');
  const [seenViews, setSeenViews] = useState(() => new Set(['pile']));
  const [lookupResult, setLookupResult] = useState(null);
  const goalRef = useRef(false);

  const checkDone = (nextSet, didLookup) => {
    if (!goalRef.current && nextSet.size >= 2 && didLookup) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const selectView = (nextId, { silentGoal = false } = {}) => {
    setView(nextId);
    setLookupResult(null);
    if (!silentGoal) {
      const nextSet = new Set(seenViews);
      nextSet.add(nextId);
      setSeenViews(nextSet);
      checkDone(nextSet, Boolean(lookupResult));
    }
  };

  const runLookup = ({ silentGoal = false } = {}) => {
    const info =
      view === 'pile'
        ? {
            type: 'warning',
            text: isAr
              ? 'بدون تنظيم: اضطررنا لفحص كل العناصر عشوائياً (حتى 5 خطوات)!'
              : 'Unorganized: had to dig through items randomly (up to 5 checks)!',
          }
        : view === 'array'
        ? {
            type: 'success',
            text: isAr
              ? 'في المصفوفة: قفزنا مباشرة إلى الفهرس [2] = 42 في خطوة واحدة فقط O(1)!'
              : 'Array: jumped directly to index [2] = 42 in just 1 step O(1)!',
          }
        : view === 'stack'
        ? {
            type: 'info',
            text: isAr
              ? 'في المكدس (LIFO): نصل فقط لآخر عنصر دخل (القمة = 31) في خطوة واحدة!'
              : 'Stack (LIFO): instant access strictly to the newest item (Top = 31)!',
          }
        : {
            type: 'info',
            text: isAr
              ? 'في الطابور (FIFO): نصل فقط لأقدم عنصر دخل (المقدمة = 24) بالترتيب العادل!'
              : 'Queue (FIFO): instant access strictly to the oldest item (Front = 24)!',
          };
    setLookupResult(info);
    if (!silentGoal) {
      checkDone(seenViews, true);
    }
  };

  useSimoVizController('ds-organize', ['select_view', 'run_lookup'], (action) => {
    if (action.type === 'select_view' && VIEWS.some((v) => v.id === action.value)) {
      selectView(action.value, { silentGoal: true });
    } else if (action.type === 'run_lookup') {
      runLookup({ silentGoal: true });
    }
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">DATA ORGANIZATION</span>
        <span className="badge badge--mono">
          {isAr ? `أوضاع مجرّبة: ${seenViews.size}/2` : `Views tried: ${seenViews.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`chip-btn ${view === v.id ? 'is-active' : ''}`}
              onClick={() => selectView(v.id)}
            >
              {isAr ? v.ar : v.en}
            </button>
          ))}
        </div>

        <div
          style={{
            minHeight: 112,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
          }}
        >
          {view === 'pile' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, maxWidth: 280, justifyContent: 'center' }}>
              {ITEMS.map((val, i) => (
                <div
                  key={`pile-${val}`}
                  className="array-cell-box"
                  style={{
                    transform: `rotate(${[-11, 7, -6, 10, -8][i]}deg)`,
                    borderStyle: 'dashed',
                  }}
                >
                  {val}
                </div>
              ))}
            </div>
          )}

          {view === 'array' && (
            <div className="array-cells-row" dir="ltr">
              {ITEMS.map((val, i) => (
                <div key={`arr-${val}`} className="array-cell-col">
                  <div className={`array-cell-box ${lookupResult && i === 2 ? 'is-found' : ''}`}>{val}</div>
                  <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                    [{i}]
                  </span>
                </div>
              ))}
            </div>
          )}

          {view === 'stack' && (
            <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: 4, width: 150, padding: 8, border: '2px solid var(--border-strong)', borderTop: 'none', borderRadius: '0 0 var(--radius-md) var(--radius-md)' }}>
              {ITEMS.slice(0, 4).map((val, i, list) => {
                const isTop = i === list.length - 1;
                return (
                  <div
                    key={`stk-${val}`}
                    className={`stack-slot ${isTop ? 'is-top' : ''}`}
                    style={{ padding: '4px 10px', justifyContent: 'space-between', fontSize: '0.82rem' }}
                  >
                    <strong className="font-mono">{val}</strong>
                    {isTop && <span className="badge badge--mono badge--push">TOP</span>}
                  </div>
                );
              })}
            </div>
          )}

          {view === 'queue' && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }} dir="ltr">
              <span className="badge badge--mono badge--predict">FRONT</span>
              {ITEMS.map((val, i) => (
                <div
                  key={`que-${val}`}
                  className={`array-cell-box ${lookupResult && i === 0 ? 'is-found' : i === 0 ? 'is-compare' : ''}`}
                >
                  {val}
                </div>
              ))}
              <span className="badge badge--mono badge--push">REAR</span>
            </div>
          )}
        </div>

        <IntroNotice
          type={lookupResult?.type || 'info'}
          text={
            lookupResult?.text ||
            (isAr
              ? 'اختر طريقة تنظيم واضغط «اختبر الوصول للعنصر» لتقارن سرعة كل بنية.'
              : 'Pick a layout and click Test Access to compare how each structure behaves.')
          }
        />

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runLookup()}>
            <Search size={13} />
            <span>{isAr ? 'اختبر الوصول للعنصر' : 'Test Access'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 02 — DsRamGridLab (Base + i × stride hex address formula)
   ============================================================================ */
export function DsRamGridLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const VALUES = [14, 28, 35, 50, 63, 72];
  const BASE = 0x1000;

  const [stride, setStride] = useState(4);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [seenSlots, setSeenSlots] = useState(() => new Set([0]));
  const goalRef = useRef(false);

  const selectSlot = (idx, { silentGoal = false } = {}) => {
    setSelectedIdx(idx);
    if (!silentGoal) {
      const nextSet = new Set(seenSlots);
      nextSet.add(idx);
      setSeenSlots(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('ds-ram-grid', ['select_slot', 'set_stride'], (action) => {
    if (action.type === 'select_slot' && Number.isInteger(Number(action.value))) {
      const i = Math.max(0, Math.min(VALUES.length - 1, Number(action.value)));
      selectSlot(i, { silentGoal: true });
    } else if (action.type === 'set_stride' && [4, 8].includes(Number(action.value))) {
      setStride(Number(action.value));
    }
  });

  const addr = BASE + selectedIdx * stride;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Database size={14} style={{ color: 'var(--brand-primary)' }} />
          <span className="badge badge--mono badge--brand">RAM ADDRESSING</span>
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          {[4, 8].map((b) => (
            <button
              key={b}
              type="button"
              className={`chip-btn font-mono ${stride === b ? 'is-active' : ''}`}
              style={{ padding: '2px 8px', fontSize: '0.72rem' }}
              onClick={() => setStride(b)}
            >
              {b} Bytes
            </button>
          ))}
        </div>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ws-mem-scroll" dir="ltr" data-simo-target="controls">
          <div className="ram-strip" style={{ justifyContent: 'center', flexWrap: 'nowrap' }}>
            {VALUES.map((val, idx) => {
              const slotAddr = formatHexAddress(BASE + idx * stride);
              const isSel = idx === selectedIdx;
              return (
                <button
                  key={`dsr-${idx}`}
                  type="button"
                  className={`ram-cell ${isSel ? 'is-top is-selected' : 'is-active'}`}
                  style={{ cursor: 'pointer', flexShrink: 0 }}
                  onClick={() => selectSlot(idx)}
                >
                  <span className="ram-addr">{slotAddr}</span>
                  <strong className="ram-val">{val}</strong>
                  <span className="ram-meta">[{idx}]</span>
                </button>
              );
            })}
          </div>
        </div>

        <code
          dir="ltr"
          className="font-mono"
          style={{
            padding: '8px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-subtle)',
            fontSize: '0.86rem',
            fontWeight: 700,
            color: 'var(--brand-primary)',
          }}
        >
          {formatHexAddress(BASE)} + ({selectedIdx} × {stride}) = {formatHexAddress(addr)}
        </code>

        <IntroNotice
          type="info"
          text={
            isAr
              ? `انقر على أي خانة: يقفز المعالج مباشرةً للعنوان ${formatHexAddress(addr)} دون البحث في الخانات السابقة!`
              : `Click any cell: the CPU jumps straight to ${formatHexAddress(addr)} with zero scanning!`
          }
        />
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — DsStorageCompareLab (Contiguous Array vs Linked Nodes)
   ============================================================================ */
export function DsStorageCompareLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const ARRAY = [10, 20, 30, 40, 50];
  const ADDRS = ['0x5010', '0x5094', '0x5120', '0x5288', '0x5340'];

  const [mode, setMode] = useState('array');
  const [op, setOp] = useState(null);
  const [testedModes, setTestedModes] = useState(() => new Set());
  const goalRef = useRef(false);

  const runOp = (nextOp, { silentGoal = false, modeOverride } = {}) => {
    const curMode = modeOverride || mode;
    setOp(nextOp);
    if (!silentGoal) {
      const nextSet = new Set(testedModes);
      nextSet.add(curMode);
      setTestedModes(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('ds-storage-compare', ['switch_mode', 'run_op'], (action) => {
    if (action.type === 'switch_mode' && (action.value === 'array' || action.value === 'linked')) {
      setMode(action.value);
      setOp(null);
    } else if (action.type === 'run_op' && (action.value === 'read' || action.value === 'insert')) {
      runOp(action.value, { silentGoal: true });
    }
  });

  const infoText =
    op === 'read'
      ? mode === 'array'
        ? isAr
          ? 'قراءة [3]: المصفوفة تحسب العنوان فوراً (خطوة واحدة O(1))!'
          : 'Read [3]: Array computes address instantly (1 step O(1))!'
        : isAr
        ? 'قراءة [3]: العُقد المترابطة تمشي عبر 4 مؤشرات من الرأس (4 خطوات O(n))!'
        : 'Read [3]: Linked Nodes follow 4 pointers from head (4 hops O(n))!'
      : op === 'insert'
      ? mode === 'array'
        ? isAr
          ? 'إدراج في المنتصف [2]: يجب إزاحة العناصر [30, 40, 50] لليمين لإخلاء الخانة!'
          : 'Insert at [2]: Array must shift [30, 40, 50] right to open space!'
        : isAr
        ? 'إدراج بعد [1]: نغيّر مؤشرَي next* فقط دون تحريك أي عقدة أخرى في الذاكرة!'
        : 'Insert after [1]: just rewire 2 next* pointers — zero shifting in RAM!'
      : isAr
      ? 'اختر نمط التخزين واضغط «قراءة [3]» أو «إدراج بالمنتصف» لمقارنة الخطوات.'
      : 'Pick a layout and click Read [3] or Insert Middle to compare work.';

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <div className="segmented-control">
          <button
            type="button"
            className={`segmented-btn ${mode === 'array' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('array');
              setOp(null);
            }}
          >
            {isAr ? 'مصفوفة متصلة' : 'Contiguous Array'}
          </button>
          <button
            type="button"
            className={`segmented-btn ${mode === 'linked' ? 'is-active' : ''}`}
            onClick={() => {
              setMode('linked');
              setOp(null);
            }}
          >
            {isAr ? 'عُقد مترابطة' : 'Linked Nodes'}
          </button>
        </div>
        <span className="badge badge--mono">
          {isAr ? `أنماط مجرّبة: ${testedModes.size}/2` : `Tried: ${testedModes.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {mode === 'array' ? (
          <div className="array-cells-row" dir="ltr">
            {ARRAY.map((val, i) => (
              <div key={`dsc-a-${i}`} className="array-cell-col">
                <div
                  className={`array-cell-box ${
                    op === 'read' && i === 3 ? 'is-found' : op === 'insert' && i >= 2 ? 'is-compare' : ''
                  }`}
                >
                  {val}
                </div>
                <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>
                  [{i}] {op === 'insert' && i >= 2 ? '→' : ''}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }} dir="ltr">
            {ARRAY.map((val, i) => (
              <div key={`dsc-l-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <div
                  className={`ll-node ${
                    op === 'read' && i === 3 ? 'is-head' : ''
                  }`}
                  style={{
                    borderColor:
                      op === 'read' && i <= 3
                        ? 'var(--brand-primary)'
                        : op === 'insert' && i === 1
                        ? 'var(--state-push)'
                        : undefined,
                  }}
                >
                  <span className="ram-addr">{ADDRS[i]}</span>
                  <strong className="font-mono">{val} | next*</strong>
                </div>
                {i < ARRAY.length - 1 && <ArrowRight size={14} style={{ color: 'var(--ink-muted)' }} />}
              </div>
            ))}
          </div>
        )}

        <IntroNotice type={op ? 'success' : 'info'} text={infoText} />

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => runOp('read')}>
            {isAr ? 'قراءة العنصر [3]' : 'Read Index [3]'}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => runOp('insert')}>
            {isAr ? 'إدراج في المنتصف' : 'Insert Middle'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 04 — DsAdtMachineLab (Same ADT Interface, Swappable Engines)
   ============================================================================ */
export function DsAdtMachineLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [engine, setEngine] = useState('array');
  const [items, setItems] = useState([12, 24]);
  const [lastMsg, setLastMsg] = useState(null);
  const [usedEngines, setUsedEngines] = useState(() => new Set());
  const goalRef = useRef(false);

  const recordUse = (eng, silentGoal) => {
    if (silentGoal) return;
    const nextSet = new Set(usedEngines);
    nextSet.add(eng);
    setUsedEngines(nextSet);
    if (nextSet.size >= 2 && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const doInsert = ({ silentGoal = false } = {}) => {
    const nextVal = Math.floor(Math.random() * 80) + 10;
    setItems((prev) => (prev.length >= 6 ? prev : [...prev, nextVal]));
    setLastMsg(
      isAr
        ? `نُفّذت insert(${nextVal}) بنجاح عبر محرك ${engine === 'array' ? 'Dynamic Array' : 'Linked Nodes'}!`
        : `insert(${nextVal}) executed cleanly on ${engine === 'array' ? 'Dynamic Array' : 'Linked Nodes'}!`
    );
    recordUse(engine, silentGoal);
  };

  const doRemove = ({ silentGoal = false } = {}) => {
    if (items.length === 0) return;
    const removed = items[items.length - 1];
    setItems((prev) => prev.slice(0, -1));
    setLastMsg(
      isAr
        ? `نُفّذت remove() → ${removed} بنفس الواجهة تماماً دون تغيير كود المستخدم!`
        : `remove() -> ${removed} using the exact same ADT contract!`
    );
    recordUse(engine, silentGoal);
  };

  useSimoVizController('ds-adt-machine', ['switch_engine', 'run_insert', 'run_remove'], (action) => {
    if (action.type === 'switch_engine' && (action.value === 'array' || action.value === 'linked')) {
      setEngine(action.value);
    } else if (action.type === 'run_insert') doInsert({ silentGoal: true });
    else if (action.type === 'run_remove') doRemove({ silentGoal: true });
  });

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">ADT CONTRACT</span>
        <span className="badge badge--mono">
          {isAr ? `محرّكات مجرّبة: ${usedEngines.size}/2` : `Engines used: ${usedEngines.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          data-simo-target="controls"
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-default)',
            background: 'var(--bg-surface)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            alignItems: 'center',
            width: '100%',
            maxWidth: 480,
          }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            {isAr ? 'الواجهة العامة (ADT — ثابتة دائماً)' : 'Public ADT Interface (Always Identical)'}
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn--sm btn--push" onClick={() => doInsert()}>
              insert()
            </button>
            <button type="button" className="btn btn--sm btn--pop" disabled={items.length === 0} onClick={() => doRemove()}>
              remove()
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            {isAr ? 'المحرك الداخلي:' : 'Backing Engine:'}
          </span>
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${engine === 'array' ? 'is-active' : ''}`}
              onClick={() => setEngine('array')}
            >
              Dynamic Array
            </button>
            <button
              type="button"
              className={`segmented-btn ${engine === 'linked' ? 'is-active' : ''}`}
              onClick={() => setEngine('linked')}
            >
              Linked Nodes
            </button>
          </div>
        </div>

        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '1px dashed var(--brand-primary)',
            background: 'var(--bg-subtle)',
            width: '100%',
            maxWidth: 480,
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: 6,
          }}
          dir="ltr"
        >
          {items.length === 0 ? (
            <span className="badge badge--mono">Empty</span>
          ) : engine === 'array' ? (
            items.map((v, i) => (
              <div key={`adt-a-${i}`} className="array-cell-box" style={{ width: 42, height: 38, fontSize: '0.84rem' }}>
                {v}
              </div>
            ))
          ) : (
            items.map((v, i) => (
              <div key={`adt-l-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="badge badge--mono badge--brand">{v} | *</span>
                {i < items.length - 1 && <span style={{ color: 'var(--ink-muted)' }}>→</span>}
              </div>
            ))
          )}
        </div>

        <IntroNotice
          type={lastMsg ? 'success' : 'info'}
          text={
            lastMsg ||
            (isAr
              ? 'نفّذ insert أو remove، ثم بدّل المحرك الداخلي ونفّذ مجدداً لترى استقرار الواجهة!'
              : 'Run insert or remove, swap the backing engine, and run again!')
          }
        />
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 05 — DsOpsBenchLab (Access, Search, Insert End, Insert Middle)
   ============================================================================ */
export function DsOpsBenchLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const OPS = [
    {
      id: 'access',
      ar: 'قراءة [i]',
      en: 'Access [i]',
      arrSteps: 1,
      listSteps: 100,
      arrLabel: 'O(1)',
      listLabel: 'O(n)',
      noteAr: 'المصفوفة تقفز مباشرةً بالعنوان، بينما تمشي القائمة المترابطة على 100 عقدة!',
      noteEn: 'Arrays jump by address in 1 step; Linked Lists walk 100 nodes!',
    },
    {
      id: 'search',
      ar: 'بحث عن قيمة',
      en: 'Search Value',
      arrSteps: 100,
      listSteps: 100,
      arrLabel: 'O(n)',
      listLabel: 'O(n)',
      noteAr: 'في البيانات غير المرتّبة كلاهما يمرّ على العناصر حتى يجد الهدف.',
      noteEn: 'On unsorted data, both must scan linearly until finding the value.',
    },
    {
      id: 'insert-end',
      ar: 'إدراج في النهاية',
      en: 'Insert End',
      arrSteps: 1,
      listSteps: 1,
      arrLabel: 'O(1)*',
      listLabel: 'O(1)',
      noteAr: 'سريع جداً في كليهما عند توفر سعة أو مؤشر tail!',
      noteEn: 'Blazing fast in both when capacity or a tail pointer is available!',
    },
    {
      id: 'insert-mid',
      ar: 'إدراج بالمنتصف',
      en: 'Insert Middle',
      arrSteps: 50,
      listSteps: 2,
      arrLabel: 'O(n)',
      listLabel: 'O(1)*',
      noteAr: 'المصفوفة تزحزح 50 عنصراً لليمين؛ أما القائمة المترابطة فتعدّل مؤشرين فقط!',
      noteEn: 'Arrays shift 50 neighbors; Linked Lists rewire 2 pointers at the node!',
    },
  ];

  const [opId, setOpId] = useState('access');
  const [seen, setSeen] = useState(() => new Set(['access']));
  const goalRef = useRef(false);

  const chooseOp = (id, { silentGoal = false } = {}) => {
    setOpId(id);
    if (!silentGoal) {
      const nextSet = new Set(seen);
      nextSet.add(id);
      setSeen(nextSet);
      if (nextSet.size >= 2 && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  useSimoVizController('ds-ops-bench', ['run_op'], (action) => {
    if (action.type === 'run_op' && OPS.some((o) => o.id === action.value)) {
      chooseOp(action.value, { silentGoal: true });
    }
  });

  const active = OPS.find((o) => o.id === opId) || OPS[0];

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">n = 100 ITEMS</span>
        <span className="badge badge--mono">
          {isAr ? `عمليات مجرّبة: ${seen.size}/2` : `Tested: ${seen.size}/2`}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {OPS.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`chip-btn ${opId === o.id ? 'is-active' : ''}`}
              onClick={() => chooseOp(o.id)}
            >
              {isAr ? o.ar : o.en}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 480 }}>
          {[
            { label: isAr ? 'المصفوفة (Array)' : 'Array', steps: active.arrSteps, bigO: active.arrLabel, color: 'var(--brand-primary)' },
            { label: isAr ? 'القائمة المترابطة (Linked List)' : 'Linked List', steps: active.listSteps, bigO: active.listLabel, color: 'var(--state-push)' },
          ].map((row) => (
            <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700 }}>
                <span>{row.label}</span>
                <span className="font-mono">{row.steps} {isAr ? 'خطوة' : 'steps'} · {row.bigO}</span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(4, row.steps)}%`,
                    height: '100%',
                    background: row.color,
                    transition: 'width 260ms ease',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <IntroNotice type="info" text={isAr ? active.noteAr : active.noteEn} />
      </div>
    </div>
  );
}

/* ============================================================================
   6. Lesson 06 — DsChooserLab (Match 4 Scenarios to Right Structure)
   ============================================================================ */
export function DsChooserLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const SCENARIOS = [
    { id: 'undo', ar: 'زر التراجع (Undo / Redo) في المحرر', en: 'Editor Undo / Redo history', answer: 'stack' },
    { id: 'print', ar: 'طابور طباعة الملفات بالترتيب العادل', en: 'Fair first-come print spooler', answer: 'queue' },
    { id: 'index', ar: 'الوصول الفوري للعنصر رقم 500 بالفهرس', en: 'Instant lookup at index [500]', answer: 'array' },
    { id: 'mid', ar: 'إدراج وحذف متكرر جداً في منتصف السلسلة', en: 'Frequent mid-list inserts/deletes', answer: 'linked' },
  ];
  const CHOICES = [
    { id: 'stack', label: 'Stack (LIFO)' },
    { id: 'queue', label: 'Queue (FIFO)' },
    { id: 'array', label: 'Array [i]' },
    { id: 'linked', label: 'Linked List' },
  ];

  const [matched, setMatched] = useState({});
  const [feedback, setFeedback] = useState(null);
  const goalRef = useRef(false);
  const { schedule, clearTimer } = useTimeoutManager();

  const pick = (scenarioId, choiceId) => {
    const sc = SCENARIOS.find((s) => s.id === scenarioId);
    if (!sc) return;
    if (choiceId === sc.answer) {
      const next = { ...matched, [scenarioId]: choiceId };
      setMatched(next);
      setFeedback({
        type: 'success',
        text: isAr ? `إجابة صحيحة! ${sc.ar} ← ${CHOICES.find((c) => c.id === choiceId)?.label}` : `Correct match!`,
      });
      clearTimer('ds-fb');
      if (Object.keys(next).length === SCENARIOS.length && !goalRef.current) {
        goalRef.current = true;
        onGoalComplete?.();
      }
    } else {
      setFeedback({
        type: 'warning',
        text: isAr ? 'ليست الأنسب — فكّر في القاعدة الأهم (LIFO / FIFO / قفز بالفهرس / مؤشرات).' : 'Not the best fit — think about the core rule (LIFO / FIFO / indexing / pointers).',
      });
      schedule(() => setFeedback(null), 2600, 'ds-fb');
    }
  };

  const reset = () => {
    clearTimer('ds-fb');
    setMatched({});
    setFeedback(null);
  };

  useSimoVizController('ds-chooser', ['pick_choice', 'reset'], (action) => {
    if (action.type === 'reset') reset();
    else if (action.type === 'pick_choice' && action.value?.scenarioId && action.value?.choiceId) {
      pick(action.value.scenarioId, action.value.choiceId);
    }
  });

  const doneCount = Object.keys(matched).length;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <div className="viz-stage-header">
        <span className="badge badge--mono badge--brand">STRUCTURE MATCHING</span>
        <span className="badge badge--mono badge--push">
          {doneCount} / {SCENARIOS.length}
        </span>
      </div>

      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div data-simo-target="controls" style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
          {SCENARIOS.map((sc) => {
            const solved = Boolean(matched[sc.id]);
            return (
              <div
                key={sc.id}
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${solved ? 'var(--state-push)' : 'var(--border-subtle)'}`,
                  background: solved ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  {solved && <CheckCircle2 size={13} style={{ color: 'var(--state-push)', marginInlineEnd: 6, verticalAlign: 'middle' }} />}
                  {isAr ? sc.ar : sc.en}
                </span>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {CHOICES.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={solved}
                      className={`chip-btn font-mono ${matched[sc.id] === ch.id ? 'is-active' : ''}`}
                      style={{ padding: '3px 7px', fontSize: '0.7rem' }}
                      onClick={() => pick(sc.id, ch.id)}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <IntroNotice
          type={doneCount === SCENARIOS.length ? 'success' : feedback?.type || 'info'}
          text={
            doneCount === SCENARIOS.length
              ? isAr
                ? 'رائع! طابقت المواقف الأربعة بنجاح — أنت جاهز تماماً لمسار المكدس (Stack)!'
                : 'Awesome! All 4 matched — you are ready for the Stack track!'
              : feedback?.text ||
                (isAr ? 'اختر الهيكل الأنسب لكل موقف من المواقف الأربعة أعلاه.' : 'Pick the best data structure for each of the 4 scenarios above.')
          }
        />

        {doneCount > 0 && doneCount < SCENARIOS.length && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button type="button" className="btn btn--ghost btn--sm" onClick={reset}>
              <RotateCcw size={13} />
              <span>{isAr ? 'إعادة' : 'Reset'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
