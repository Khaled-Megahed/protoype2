import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eraser,
  Eye,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { DemoControlBar, DemoProgressRail } from './ui/DemoControlBar';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { formatHexAddress } from '../utils/formatters';

export { MicroCheckpointCard } from './lesson/MicroCheckpointCard';
export { RealWorldTracesLab } from './lesson/RealWorldTracesLab';

// Uses shared DemoControlBar & DemoProgressRail from ./ui/DemoControlBar

/**
 * Aligned 4-column sliding ▲ top pointer track rendered directly below a 4-cell .ram-strip.
 */
function RamTopPointerTrack({ capacity = 4, topIdx, lang = 'ar' }) {
  const isAr = lang === 'ar';
  return (
    <div className="ram-top-track" dir="ltr" style={{ gridTemplateColumns: `repeat(${capacity}, minmax(0, 1fr))` }}>
      {Array.from({ length: capacity }).map((_, idx) => (
        <div key={`top-ptr-${idx}`} className={`ram-top-cell ${idx === topIdx ? 'is-active' : ''}`}>
          {idx === topIdx ? (
            <span className="ram-top-badge">▲ top = {topIdx}</span>
          ) : (
            <span className="ram-top-ghost">&nbsp;</span>
          )}
        </div>
      ))}
      {topIdx < 0 && (
        <div className="ram-top-empty" style={{ gridColumn: `1 / span ${capacity}` }}>
          {isAr ? 'top = -1 (منطقة تحت الحد — فارغ / Underflow)' : 'top = -1 (Empty / Underflow zone)'}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   1. MicroCheckpointCard re-exported from ./lesson/MicroCheckpointCard
   ============================================================================ */

/* ============================================================================
   2. Lesson 07 — RamLayoutLab (Logical Stack ↔ Physical RAM + Base + i×4)
   ============================================================================ */
export function RamLayoutLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAPACITY = 6;
  const ELEM_BYTES = 4;
  const BASE_OPTIONS = [0x1000, 0x2000, 0x4000];

  const [baseAddr, setBaseAddr] = useState(0x1000);
  const [isEmptyMode, setIsEmptyMode] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const clickedRef = useRef(new Set());
  const changedBaseRef = useRef(false);
  const goalFiredRef = useRef(false);

  const slots = isEmptyMode ? [null, null, null, null, null, null] : [10, 20, 30, null, null, null];
  const topIdx = isEmptyMode ? -1 : 2;

  const checkGoal = () => {
    const done = clickedRef.current.size >= 2 || (changedBaseRef.current && clickedRef.current.size >= 1);
    if (done && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    4,
    (step) => {
      if (step === 1) {
        setIsEmptyMode(true);
        setSelectedIdx(0);
      } else if (step === 2) {
        setIsEmptyMode(false);
        setSelectedIdx(0);
      } else if (step === 3) {
        setSelectedIdx(1);
      } else if (step === 4) {
        setSelectedIdx(2);
      }
    },
    1300
  );

  const selectedAddr = baseAddr + selectedIdx * ELEM_BYTES;

  useSimoVizController(
    'memory-layout',
    ['select_index', 'set_base', 'demo', 'reset'],
    (action) => {
      if (action.type === 'select_index') {
        demo.stop();
        const idx = Math.max(0, Math.min(5, Number(action.value ?? 0)));
        setIsEmptyMode(false);
        setSelectedIdx(idx);
      } else if (action.type === 'set_base') {
        demo.stop();
        const raw = Number(action.value);
        if (BASE_OPTIONS.includes(raw)) {
          setBaseAddr(raw);
          changedBaseRef.current = true;
        }
      } else if (action.type === 'demo') {
        demo.toggle();
      } else if (action.type === 'reset') {
        demo.stop();
        setIsEmptyMode(false);
        setSelectedIdx(2);
      }
    }
  );
  const demoMsg =
    demo.currentStep === 1
      ? isAr
        ? 'عرض (1/4): عندما يكون المكدس فارغاً تكون قيمة المؤشر top = -1.'
        : 'Demo (1/4): When the stack is empty, top = -1.'
      : demo.currentStep === 2
      ? isAr
        ? `عرض (2/4): الخانة [0] تبدأ عند العنوان Base = ${formatHexAddress(baseAddr)}.`
        : `Demo (2/4): Slot [0] starts at Base = ${formatHexAddress(baseAddr)}.`
      : demo.currentStep === 3
      ? isAr
        ? `عرض (3/4): الخانة [1] تبتعد 4 بايت: ${formatHexAddress(baseAddr + 4)}.`
        : `Demo (3/4): Slot [1] sits 4 bytes higher: ${formatHexAddress(baseAddr + 4)}.`
      : demo.currentStep === 4
      ? isAr
        ? `عرض (4/4): الخانة [2] (TOP) عند ${formatHexAddress(baseAddr + 8)}. انقر على أي خلية لتجرّب!`
        : `Demo (4/4): Slot [2] (TOP) is at ${formatHexAddress(baseAddr + 8)}. Click any cell to explore!`
      : isAr
      ? `الخانة [${selectedIdx}]: ${formatHexAddress(baseAddr)} + (${selectedIdx} × 4) = ${formatHexAddress(selectedAddr)}`
      : `Cell [${selectedIdx}]: ${formatHexAddress(baseAddr)} + (${selectedIdx} × 4) = ${formatHexAddress(selectedAddr)}`;

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <>
            <span className={`badge badge--mono ${topIdx < 0 ? 'badge--error' : 'badge--predict'}`}>
              top = {topIdx}
            </span>
            <span className="badge badge--mono badge--brand">4B / int</span>
          </>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={() => demo.toggle()}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        {/* Logical Stack ↔ Physical RAM Bridge */}
        <div className="logical-ram-bridge" dir="ltr">
          <span className="lifo-order-label" style={{ marginInlineEnd: 4 }}>
            {isAr ? 'المكدس المنطقي ↔ عنوان RAM:' : 'Logical ↔ RAM:'}
          </span>
          {isEmptyMode ? (
            <span className="badge badge--mono badge--error">Empty (top = -1)</span>
          ) : (
            [0, 1, 2].map((i) => (
              <span
                key={`bridge-${i}`}
                className={`logical-ram-chip ${i === selectedIdx ? 'is-selected' : ''} ${i === topIdx ? 'is-top' : ''}`}
              >
                [{i}]={slots[i]} → {formatHexAddress(baseAddr + i * ELEM_BYTES)}
                {i === topIdx ? ' ★' : ''}
              </span>
            ))
          )}
        </div>

        {/* Base address & Empty/Populated controls */}
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
          <div className="segmented-control">
            {BASE_OPTIONS.map((addr) => (
              <button
                key={addr}
                type="button"
                className={`segmented-btn font-mono ${baseAddr === addr ? 'is-active' : ''}`}
                onClick={() => {
                  demo.stop();
                  setBaseAddr(addr);
                  changedBaseRef.current = true;
                  checkGoal();
                }}
              >
                {formatHexAddress(addr)}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`btn btn--sm ${isEmptyMode ? 'btn--signal' : 'btn--subtle'}`}
            onClick={() => {
              demo.stop();
              setIsEmptyMode((v) => !v);
            }}
          >
            {isEmptyMode
              ? isAr
                ? 'عرض مكدس فيه [10, 20, 30]'
                : 'Show [10, 20, 30]'
              : isAr
              ? 'عرض مكدس فارغ (top = -1)'
              : 'Show Empty (top = -1)'}
          </button>
        </div>

        {/* Contiguous clickable RAM strip */}
        <div data-simo-target="ram-strip" className="ram-strip" dir="ltr">
          {Array.from({ length: CAPACITY }).map((_, idx) => {
            const addr = baseAddr + idx * ELEM_BYTES;
            const val = slots[idx];
            const isActive = idx <= topIdx;
            const isTop = idx === topIdx;
            const isSelected = idx === selectedIdx;
            return (
              <button
                key={addr}
                type="button"
                className={`ram-cell ${isTop ? 'is-top' : isActive ? 'is-active' : ''} ${isSelected ? 'is-read-pulse' : ''}`}
                style={{
                  minWidth: 74,
                  cursor: 'pointer',
                  outline: isSelected ? '2px solid var(--brand-primary)' : 'none',
                  outlineOffset: 2,
                }}
                onClick={() => {
                  demo.stop();
                  setSelectedIdx(idx);
                  clickedRef.current.add(idx);
                  checkGoal();
                }}
              >
                <span className="ram-addr">{formatHexAddress(addr)}</span>
                <strong className="ram-val">{val === null ? '∅' : val}</strong>
                <span className="ram-meta">
                  [{idx}] {isTop ? '← TOP' : isActive ? 'USED' : 'FREE'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Formula Box */}
        <div data-simo-target="formula-box" className="formula-box" dir="ltr">
          <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
            Address(S[{selectedIdx}]) = Base + (index × 4 bytes)
          </span>
          <strong className="font-mono" style={{ fontSize: '0.9rem' }}>
            {formatHexAddress(baseAddr)} + ({selectedIdx} × 4) = {formatHexAddress(selectedAddr)}
          </strong>
        </div>

        <div className="alert-box alert-box--info" style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{demoMsg}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 08 — PushAddressMemoryLab (2-Phase Push + Sliding ▲ top Track)
   ============================================================================ */
export function PushAddressMemoryLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAPACITY = 4;
  const BASE = 0x1000;
  const ELEM_BYTES = 4;

  const [slots, setSlots] = useState([15, 28, null, null]);
  const [topIdx, setTopIdx] = useState(1);
  const [pushVal, setPushVal] = useState('35');
  const [phase, setPhase] = useState(0); // 0 idle, 1 increment top, 2 write RAM
  const [formulaInfo, setFormulaInfo] = useState({
    expr: '0x1000 + (1 × 4) = 0x1004',
    diffAr: 'الحالة الابتدائية: top = 1 | العنصر 28 في العنوان 0x1004.',
    diffEn: 'Initial: top = 1 | Element 28 resides at 0x1004.',
    overflow: false,
  });

  const manualCountRef = useRef(0);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const demo = useDemoScript(
    4,
    (step) => {
      if (step === 1) {
        setTopIdx(2);
        setPhase(1);
        setFormulaInfo({
          expr: 'Phase 1: top = 1 + 1 → 2',
          diffAr: 'عرض (1/4): نرفع المؤشر top أولاً من 1 إلى 2 قبل الكتابة.',
          diffEn: 'Demo (1/4): Increment top first (1 → 2) before writing.',
          overflow: false,
        });
      } else if (step === 2) {
        setSlots([15, 28, 35, null]);
        setPhase(2);
        setFormulaInfo({
          expr: 'Phase 2: 0x1000 + (2 × 4) = 0x1008 ← 35',
          diffAr: 'عرض (2/4): نحسب العنوان 0x1008 ونكتب 35 مباشرة.',
          diffEn: 'Demo (2/4): Compute 0x1008 and write 35 directly.',
          overflow: false,
        });
      } else if (step === 3) {
        setSlots([15, 28, 35, 45]);
        setTopIdx(3);
        setPhase(2);
        setFormulaInfo({
          expr: '0x1000 + (3 × 4) = 0x100C ← 45 (FULL)',
          diffAr: 'عرض (3/4): كتبنا 45 في آخر خانة 0x100C (المصفوفة ممتلئة الآن!).',
          diffEn: 'Demo (3/4): Wrote 45 into final slot 0x100C (buffer full!).',
          overflow: false,
        });
      } else if (step === 4) {
        setPhase(0);
        setFormulaInfo({
          expr: 'Overflow: top + 1 (4) == capacity (4)',
          diffAr: 'عرض (4/4): Stack Overflow — لا توجد خانة متاحة بعد 0x100C.',
          diffEn: 'Demo (4/4): Stack Overflow — no free slot after 0x100C.',
          overflow: true,
        });
      }
    },
    1350
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setSlots([15, 28, null, null]);
      setTopIdx(1);
      setPhase(0);
    });
  };

  const handlePush = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const rawStr = (customVal !== undefined ? String(customVal) : pushVal).trim();
    const val = /^-?\d+$/.test(rawStr) ? Number(rawStr) : rawStr || 0;
    if (topIdx + 1 >= CAPACITY) {
      setPhase(0);
      if (!silentGoal && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
      setFormulaInfo({
        expr: `Overflow: top + 1 (${topIdx + 1}) == capacity (${CAPACITY})`,
        diffAr: 'توقّف! المصفوفة ممتلئة (top = 3). لا توجد خانة تالية للكتابة (Stack Overflow).',
        diffEn: 'Blocked! Buffer is full (top = 3). No contiguous slot left (Stack Overflow).',
        overflow: true,
      });
      return;
    }

    const nextTop = topIdx + 1;
    const addrHex = formatHexAddress(BASE + nextTop * ELEM_BYTES);
    const nextSlots = [...slots];
    nextSlots[nextTop] = val;

    setTopIdx(nextTop);
    setPhase(1);
    setSlots(nextSlots);
    schedule(() => setPhase(2), 260, 'phase');
    if (!silentGoal) {
      manualCountRef.current += 1;
      if (manualCountRef.current >= 2 && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
    }
    if (customVal === undefined && /^-?\d+$/.test(pushVal.trim())) {
      setPushVal(String(Number(pushVal.trim()) + 10));
    }
    setFormulaInfo({
      expr: `0x1000 + (${nextTop} × 4) = ${addrHex}`,
      diffAr: `1) top: ${topIdx} → ${nextTop}  |  2) RAM[${addrHex}]: ∅ → ${val}`,
      diffEn: `1) top: ${topIdx} → ${nextTop}  |  2) RAM[${addrHex}]: empty → ${val}`,
      overflow: false,
    });
  };

  const handleReset = () => {
    demo.stop();
    setSlots([15, 28, null, null]);
    setTopIdx(1);
    setPushVal('35');
    setPhase(0);
    setFormulaInfo({
      expr: '0x1000 + (1 × 4) = 0x1004',
      diffAr: 'إعادة ضبط: top = 1 | القيمة 28 في العنوان 0x1004.',
      diffEn: 'Reset: top = 1 | Element 28 at 0x1004.',
      overflow: false,
    });
  };

  useSimoVizController(
    'memory-push',
    ['push', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') handlePush(action.value, { silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="viz-stage-wrap" data-simo-target="viz-stage">
        <DemoControlBar
          leftContent={
            <>
              <span className="badge badge--mono badge--brand">BASE = 0x1000</span>
              <span className={`badge badge--mono ${phase === 1 ? 'badge--push' : 'badge--predict'}`}>
                top = {topIdx}
              </span>
            </>
          }
          isPlaying={demo.isPlaying}
          currentStep={demo.currentStep}
          totalSteps={demo.totalSteps}
          onToggleDemo={toggleDemo}
          lang={lang}
        />

        <div className="viz-stage-canvas arabesque-stage" style={{ gap: 10 }}>
          <div style={{ width: '100%', maxWidth: 420 }}>
            <div data-simo-target="ram-strip" className="ram-grid-4" dir="ltr">
              {slots.map((val, idx) => {
                const addr = formatHexAddress(BASE + idx * ELEM_BYTES);
                const isActive = idx <= topIdx;
                const isTop = idx === topIdx;
                return (
                  <div
                    key={addr}
                    className={`ram-cell ${isTop ? 'is-top' : isActive ? 'is-active' : ''} ${isTop && phase === 2 ? 'is-write-pulse' : ''}`}
                    style={{ minWidth: 0 }}
                  >
                    <span className="ram-addr">{addr}</span>
                    <strong className="ram-val">{val === null ? '∅' : val}</strong>
                    <span className="ram-meta">[{idx}] {isTop ? 'TOP' : isActive ? 'USED' : 'FREE'}</span>
                  </div>
                );
              })}
            </div>
            <RamTopPointerTrack capacity={CAPACITY} topIdx={topIdx} lang={lang} />
          </div>

          <div data-simo-target="formula-box" className={`formula-box ${formulaInfo.overflow ? 'is-error' : ''}`} dir="ltr">
            <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>RAM Address = Base + (top × 4)</span>
            <strong className="font-mono" style={{ fontSize: '0.88rem' }}>{formulaInfo.expr}</strong>
          </div>

          <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
            <input
              type="text"
              className="input-field input-field--mono"
              style={{ width: 68, padding: '5px 8px' }}
              value={pushVal}
              onChange={(e) => setPushVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handlePush();
                }
              }}
              aria-label={isAr ? 'قيمة للإضافة' : 'Value to push'}
            />
            <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
              <ArrowDown size={14} />
              <bdi dir="ltr" className="font-mono">push({pushVal || 'x'})</bdi>
            </button>
            <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset}>
              <RotateCcw size={13} />
              <span>{isAr ? 'إعادة' : 'Reset'}</span>
            </button>
          </div>
        </div>

        <div className="memory-diff-bar">
          <span className="font-mono">{isAr ? formulaInfo.diffAr : formulaInfo.diffEn}</span>
        </div>
      </div>

      {/* Pure Hardware Micro-Operations */}
      <div data-simo-target="hw-micro-ops" className="hw-micro-ops" dir="ltr">
        <div className={`hw-step-pill ${phase === 1 ? 'is-active' : ''}`}>
          <span>1) top ← top + 1</span>
          <span className="ram-addr">(now {topIdx})</span>
        </div>
        <div className={`hw-step-pill ${phase === 2 ? 'is-active' : ''}`}>
          <span>2) RAM[Base + top × 4] ← x</span>
          <span className="ram-addr">O(1) write</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 09 — EdgeCasesMemoryLab (Lazy Deletion + Sliding ▲ top Track)
   ============================================================================ */
export function EdgeCasesMemoryLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAPACITY = 4;
  const ADDRESSES = ['0x1000', '0x1004', '0x1008', '0x100C'];

  const [slots, setSlots] = useState([15, 28, 36, null]);
  const [topIdx, setTopIdx] = useState(2);
  const [pushVal, setPushVal] = useState(50);
  const [pulseIdx, setPulseIdx] = useState(null);
  const [alertState, setAlertState] = useState(null);
  const [diffText, setDiffText] = useState(() =>
    isAr
      ? 'الذاكرة تحتوي [15, 28, 36] عند top = 2. اضغط pop() لتشاهد الحذف الكسول!'
      : 'RAM holds [15, 28, 36] with top = 2. Press pop() to watch Lazy Deletion!'
  );

  const didPopGhostRef = useRef(false);
  const didCleanRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = () => {
    if (didPopGhostRef.current && didCleanRef.current && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setTopIdx(1);
        setPulseIdx(2);
        setAlertState({
          type: 'info',
          badge: 'LAZY POP',
          msgAr: 'عرض (1/3): pop() أنزلت top إلى 1 فقط — القيمة 36 بقيت شبحاً (LAZY) في 0x1008!',
          msgEn: 'Demo (1/3): pop() decremented top to 1 — 36 stays as a LAZY ghost at 0x1008!',
        });
        setDiffText('Memory Diff: top: 2 → 1 | 0x1008 remains 36 (LAZY)');
      } else if (step === 2) {
        setSlots([15, 28, null, null]);
        setPulseIdx(2);
        setAlertState({
          type: 'success',
          badge: 'NO LOITERING',
          msgAr: 'عرض (2/3): مسحنا 0x1008 إلى None لمنع بقاء كائن عالق (Loitering).',
          msgEn: 'Demo (2/3): Cleared 0x1008 to None so Garbage Collection can reclaim it.',
        });
        setDiffText('Memory Cleanup: RAM[0x1008] → null');
      } else if (step === 3) {
        setSlots([15, 28, 50, null]);
        setTopIdx(2);
        setPulseIdx(2);
        setAlertState({
          type: 'success',
          badge: 'OVERWRITE',
          msgAr: 'عرض (3/3): push(50) أعادت استخدام الخانة 0x1008 مباشرة! الآن جرّب بنفسك.',
          msgEn: 'Demo (3/3): push(50) cleanly reused 0x1008! Your turn.',
        });
        setDiffText('Memory Diff: top: 1 → 2 | 0x1008 = 50');
      }
    },
    1650
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setSlots([15, 28, 36, null]);
      setTopIdx(2);
      setPulseIdx(null);
    });
  };

  const hasStaleGhost = slots.some((val, idx) => idx > topIdx && val !== null);

  const handlePush = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    if (topIdx + 1 >= CAPACITY) {
      setAlertState({
        type: 'error',
        badge: 'STACK OVERFLOW',
        msgAr: `خطأ Stack Overflow! السعة القصوى (${CAPACITY}) ممتلئة.`,
        msgEn: `Stack Overflow! Fixed buffer (capacity ${CAPACITY}) is full.`,
      });
      return;
    }
    const val = customVal !== undefined && /^-?\d+$/.test(String(customVal)) ? Number(customVal) : pushVal;
    const nextTop = topIdx + 1;
    const hadGhostAtSlot = slots[nextTop] !== null;
    const nextSlots = [...slots];
    nextSlots[nextTop] = val;
    setSlots(nextSlots);
    setTopIdx(nextTop);
    setPulseIdx(nextTop);
    schedule(() => setPulseIdx(null), 500, 'pulse');
    if (customVal === undefined) {
      setPushVal((v) => v + 11);
    }
    if (hadGhostAtSlot && !silentGoal) {
      didCleanRef.current = true;
      checkGoal();
    }
    setAlertState({
      type: 'success',
      badge: hadGhostAtSlot ? 'GHOST OVERWRITTEN' : 'PUSH OK',
      msgAr: hadGhostAtSlot
        ? `الكتابة الجديدة ${val} فوقت الخانة القديمة في ${ADDRESSES[nextTop]} وحرّرت الشبح السابق!`
        : `تحرّك top من ${topIdx} إلى ${nextTop} وكُتبت ${val} في ${ADDRESSES[nextTop]}.`,
      msgEn: hadGhostAtSlot
        ? `Wrote ${val} over the stale ghost value at ${ADDRESSES[nextTop]}!`
        : `top: ${topIdx} → ${nextTop}, stored ${val} at ${ADDRESSES[nextTop]}.`,
    });
    setDiffText(`Memory Diff: top: ${topIdx} → ${nextTop} | ${ADDRESSES[nextTop]} = ${val}`);
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (topIdx < 0) {
      setAlertState({
        type: 'error',
        badge: 'STACK UNDERFLOW',
        msgAr: 'خطأ Stack Underflow! المؤشر top = -1 (فارغ).',
        msgEn: 'Stack Underflow! top = -1 (empty).',
      });
      return;
    }
    const removedVal = slots[topIdx];
    const nextTop = topIdx - 1;
    setTopIdx(nextTop);
    setPulseIdx(topIdx);
    schedule(() => setPulseIdx(null), 500, 'pulse');
    if (!silentGoal) {
      didPopGhostRef.current = true;
      checkGoal();
    }
    setAlertState({
      type: 'info',
      badge: 'LAZY POP',
      msgAr: `نزل top من ${topIdx} إلى ${nextTop} وأُرجعت ${removedVal}. لاحظ أن ${removedVal} بقيت عالقة كـ (LAZY Ghost) في ${ADDRESSES[topIdx]}!`,
      msgEn: `top: ${topIdx} → ${nextTop} (returned ${removedVal}). Notice ${removedVal} lingers as LAZY in ${ADDRESSES[topIdx]}!`,
    });
    setDiffText(`Memory Diff: top: ${topIdx} → ${nextTop} | ${ADDRESSES[topIdx]}: Active → LAZY (${removedVal})`);
  };

  const handleClearLoitering = ({ silentGoal = false } = {}) => {
    demo.stop();
    const nextSlots = slots.map((val, i) => (i > topIdx ? null : val));
    setSlots(nextSlots);
    if (!silentGoal) {
      didCleanRef.current = true;
      checkGoal();
    }
    setAlertState({
      type: 'success',
      badge: 'NO LOITERING',
      msgAr: 'تم تفريغ المراجع فوق top (None) لمنع بقاء كائنات عالقة (Memory Leak / Loitering).',
      msgEn: 'Cleared stale slots above top (None) so Garbage Collection can reclaim them.',
    });
    setDiffText(`Memory Cleanup: cleared indices > ${topIdx} to null.`);
  };

  const handleReset = () => {
    demo.stop();
    setSlots([15, 28, 36, null]);
    setTopIdx(2);
    setPushVal(50);
    setPulseIdx(null);
    setAlertState(null);
    setDiffText(isAr ? 'إعادة ضبط: top = 2 | السعة = 4 خانات.' : 'Reset: top = 2 | Fixed capacity = 4.');
  };

  useSimoVizController(
    'memory-pop',
    ['push', 'pop', 'clear_loitering', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') handlePush(action.value, { silentGoal });
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'clear_loitering') handleClearLoitering({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="viz-stage-wrap" data-simo-target="viz-stage">
        <DemoControlBar
          leftContent={
            <>
              <span className="badge badge--mono badge--brand">RAM CAP = {CAPACITY}</span>
              <span className={`badge badge--mono ${topIdx < 0 ? 'badge--error' : 'badge--predict'}`}>
                top = {topIdx}
              </span>
            </>
          }
          isPlaying={demo.isPlaying}
          currentStep={demo.currentStep}
          totalSteps={demo.totalSteps}
          onToggleDemo={toggleDemo}
          lang={lang}
        />

        <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
          <div style={{ width: '100%', maxWidth: 420 }}>
            <div data-simo-target="ram-strip" className="ram-grid-4" dir="ltr">
              {slots.map((val, idx) => {
                const isActive = idx <= topIdx;
                const isTop = idx === topIdx;
                const isStale = idx > topIdx && val !== null;
                return (
                  <div
                    key={ADDRESSES[idx]}
                    className={`ram-cell ${isTop ? 'is-top' : isActive ? 'is-active' : isStale ? 'is-stale' : ''} ${pulseIdx === idx ? 'is-write-pulse' : ''}`}
                    style={{ minWidth: 0 }}
                  >
                    <span className="ram-addr">{ADDRESSES[idx]}</span>
                    <strong className="ram-val">{val === null ? '∅' : val}</strong>
                    <span className="ram-meta">
                      [{idx}] {isTop ? 'TOP' : isStale ? 'LAZY' : isActive ? 'ACTIVE' : 'FREE'}
                    </span>
                  </div>
                );
              })}
            </div>
            <RamTopPointerTrack capacity={CAPACITY} topIdx={topIdx} lang={lang} />
          </div>

          <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
              <ArrowDown size={14} />
              <bdi dir="ltr" className="font-mono">push({pushVal})</bdi>
            </button>
            <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
              <ArrowUp size={14} />
              <bdi dir="ltr" className="font-mono">pop()</bdi>
            </button>
            <button type="button" className="btn btn--sm btn--check" disabled={!hasStaleGhost} onClick={handleClearLoitering}>
              <Eraser size={14} />
              <span>{isAr ? 'مسح Loitering (None)' : 'Clear Loitering'}</span>
            </button>
            <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset}>
              <RotateCcw size={13} />
              <span>{isAr ? 'إعادة' : 'Reset'}</span>
            </button>
          </div>

          {alertState && (
            <div
              className={`alert-box ${
                alertState.type === 'error'
                  ? 'alert-box--error'
                  : alertState.type === 'success'
                  ? 'alert-box--success'
                  : 'alert-box--info'
              }`}
              style={{ width: '100%' }}
            >
              <AlertTriangle size={16} />
              <div>
                <strong className="font-mono" style={{ fontSize: '0.76rem' }}>{alertState.badge}</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 2 }}>
                  {isAr ? alertState.msgAr : alertState.msgEn}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="memory-diff-bar">
          <span className="font-mono">{diffText}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 10 — PeekVsPopLab (Fixed Hex Addresses + Read vs Write Pulse)
   ============================================================================ */
export function PeekVsPopLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAPACITY = 4;
  const BASE = 0x1000;

  const [stack, setStack] = useState([12, 24, 36]);
  const [nextNum, setNextNum] = useState(48);
  const [reads, setReads] = useState(0);
  const [writes, setWrites] = useState(0);
  const [pulseState, setPulseState] = useState({ idx: -1, type: '' });
  const [statusMsg, setStatusMsg] = useState({
    type: 'info',
    ar: 'اضغط peek() أو is_empty() أو pop() وقارن عدّاد القراءة مقابل الكتابة في RAM.',
    en: 'Click peek(), is_empty(), or pop() and compare RAM Reads vs. RAM Writes.',
  });

  const didReadRef = useRef(false);
  const didPopRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = () => {
    if (didReadRef.current && didPopRef.current && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const triggerPulse = (idx, type) => {
    setPulseState({ idx, type });
    schedule(() => setPulseState({ idx: -1, type: '' }), 550, 'pulse');
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setReads((r) => r + 1);
        setStatusMsg({
          type: 'info',
          ar: 'عرض (1/3): is_empty() قرأت المسجّل top فقط → False (RAM Writes = 0).',
          en: 'Demo (1/3): is_empty() checked register top only → False (RAM Writes = 0).',
        });
      } else if (step === 2) {
        setReads((r) => r + 1);
        triggerPulse(2, 'read');
        setStatusMsg({
          type: 'success',
          ar: 'عرض (2/3): peek() قرأت 0x1008 → 36. لاحظ أن RAM Writes ما زال 0!',
          en: 'Demo (2/3): peek() read 0x1008 → 36. RAM Writes is STILL 0!',
        });
      } else if (step === 3) {
        setStack([12, 24]);
        setReads((r) => r + 1);
        setWrites((w) => w + 1);
        triggerPulse(2, 'write');
        setStatusMsg({
          type: 'warning',
          ar: 'عرض (3/3): pop() عدّلت المؤشر top (RAM Writes +1). الآن جرّب بنفسك!',
          en: 'Demo (3/3): pop() updated top (RAM Writes +1). Your turn!',
        });
      }
    },
    1500
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack([12, 24, 36]);
      setReads(0);
      setWrites(0);
    });
  };

  const handlePeek = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (!silentGoal) {
      didReadRef.current = true;
      checkGoal();
    }
    setReads((r) => r + 1);
    if (stack.length === 0) {
      setStatusMsg({
        type: 'error',
        ar: 'is_empty() == True → لا يوجد عنصر عند Top لقراءته.',
        en: 'is_empty() == True → nothing to peek.',
      });
      return;
    }
    const topIdx = stack.length - 1;
    triggerPulse(topIdx, 'read');
    setStatusMsg({
      type: 'success',
      ar: `peek() قرأت ${stack[topIdx]} من ${formatHexAddress(BASE + topIdx * 4)}: RAM Reads +1 بينما RAM Writes = ${writes}!`,
      en: `peek() read ${stack[topIdx]} from ${formatHexAddress(BASE + topIdx * 4)}: RAM Reads +1, RAM Writes stayed ${writes}!`,
    });
  };

  const handleIsEmpty = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (!silentGoal) {
      didReadRef.current = true;
      checkGoal();
    }
    setReads((r) => r + 1);
    const empty = stack.length === 0;
    setStatusMsg({
      type: 'info',
      ar: `is_empty() → ${empty ? 'True (top == -1)' : `False (top == ${stack.length - 1})`} — صفر كتابة في الذاكرة.`,
      en: `is_empty() → ${empty ? 'True (top == -1)' : `False (top == ${stack.length - 1})`} — zero RAM writes.`,
    });
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length === 0) {
      setStatusMsg({
        type: 'error',
        ar: 'Stack Underflow! لهذا نفحص is_empty() قبل pop().',
        en: 'Stack Underflow! Always guard pop() with is_empty().',
      });
      return;
    }
    if (!silentGoal) {
      didPopRef.current = true;
      checkGoal();
    }
    const topIdx = stack.length - 1;
    const removed = stack[topIdx];
    const next = stack.slice(0, -1);
    setStack(next);
    setReads((r) => r + 1);
    setWrites((w) => w + 1);
    triggerPulse(topIdx, 'write');
    setStatusMsg({
      type: 'warning',
      ar: `pop() أخرجت ${removed} وعدّلت top: ${topIdx} → ${next.length - 1} (RAM Writes +1)!`,
      en: `pop() removed ${removed} and decremented top: ${topIdx} → ${next.length - 1} (RAM Writes +1)!`,
    });
  };

  const handlePush = (customVal) => {
    demo.stop();
    if (stack.length >= CAPACITY) {
      setStatusMsg({
        type: 'error',
        ar: `الذاكرة ممتلئة (${CAPACITY}/${CAPACITY}). جرّب pop() أو peek().`,
        en: `Buffer full (${CAPACITY}/${CAPACITY}). Try peek() or pop().`,
      });
      return;
    }
    const val = customVal !== undefined && /^-?\d+$/.test(String(customVal)) ? Number(customVal) : nextNum;
    const nextIdx = stack.length;
    setStack((prev) => [...prev, val]);
    setWrites((w) => w + 1);
    triggerPulse(nextIdx, 'write');
    setStatusMsg({
      type: 'info',
      ar: `push(${val}) كتبت في ${formatHexAddress(BASE + nextIdx * 4)} (RAM Writes +1).`,
      en: `push(${val}) wrote at ${formatHexAddress(BASE + nextIdx * 4)} (RAM Writes +1).`,
    });
    if (customVal === undefined) {
      setNextNum((n) => n + 12);
    }
  };

  const handleReset = () => {
    demo.stop();
    setStack([12, 24, 36]);
    setNextNum(48);
    setReads(0);
    setWrites(0);
    setStatusMsg({
      type: 'info',
      ar: 'تمت إعادة الضبط: جاهز لمقارنة القراءة مقابل الكتابة.',
      en: 'Reset complete: compare read-only vs. mutating operations.',
    });
  };

  useSimoVizController(
    'memory-peek',
    ['peek', 'is_empty', 'push', 'pop', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'peek') handlePeek({ silentGoal });
      else if (action.type === 'is_empty') handleIsEmpty({ silentGoal });
      else if (action.type === 'push') handlePush(action.value);
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftTarget="ram-counters"
        leftContent={
          <>
            <span className="badge badge--mono badge--peek">Reads: {reads}</span>
            <span className="badge badge--mono badge--pop">Writes: {writes}</span>
            <span className="badge badge--mono">top = {stack.length - 1}</span>
          </>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        showStepBadge={false}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div data-simo-target="ram-strip" className="ram-strip" dir="ltr">
          {Array.from({ length: CAPACITY }).map((_, idx) => {
            const val = idx < stack.length ? stack[idx] : null;
            const isTop = idx === stack.length - 1;
            const addr = formatHexAddress(BASE + idx * 4);
            const pulseCls =
              pulseState.idx === idx
                ? pulseState.type === 'read'
                  ? 'is-read-pulse'
                  : 'is-write-pulse'
                : '';
            return (
              <div key={addr} className={`ram-cell ${isTop ? 'is-top' : val !== null ? 'is-active' : ''} ${pulseCls}`}>
                <span className="ram-addr">{addr}</span>
                <strong className="ram-val">{val === null ? '∅' : val}</strong>
                <span className="ram-meta">[{idx}] {isTop ? '← TOP' : val !== null ? 'ACTIVE' : 'FREE'}</span>
              </div>
            );
          })}
        </div>

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm btn--peek" onClick={handlePeek}>
            <Eye size={14} />
            <bdi dir="ltr" className="font-mono">peek()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--check" onClick={handleIsEmpty}>
            <CheckCircle2 size={14} />
            <bdi dir="ltr" className="font-mono">is_empty()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
            <ArrowUp size={14} />
            <bdi dir="ltr" className="font-mono">pop()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
            <ArrowDown size={14} />
            <bdi dir="ltr" className="font-mono">push({nextNum})</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset} aria-label={isAr ? 'إعادة' : 'Reset'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div
          className={`alert-box ${
            statusMsg.type === 'error'
              ? 'alert-box--error'
              : statusMsg.type === 'warning'
              ? 'alert-box--warning'
              : statusMsg.type === 'success'
              ? 'alert-box--success'
              : 'alert-box--info'
          }`}
          style={{ width: '100%' }}
        >
          <span style={{ fontSize: '0.8rem' }}>{isAr ? statusMsg.ar : statusMsg.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   6. Lesson 11 — UnderTheHoodMemoryLab (Dynamic Array 2×/25% vs Linked List)
   ============================================================================ */
export function UnderTheHoodMemoryLab({ lang = 'ar', lockedImpl = null, onGoalComplete }) {
  const isAr = lang === 'ar';
  const [implState, setImplState] = useState(lockedImpl || 'array');
  const impl = lockedImpl || implState;

  const [arrData, setArrData] = useState([10, 20]);
  const [arrCap, setArrCap] = useState(2);
  const [arrBaseAddr, setArrBaseAddr] = useState(0x2000);
  const [copyCount, setCopyCount] = useState(0);
  const [nextNum, setNextNum] = useState(30);
  const [arrNotice, setArrNotice] = useState(null);

  const [llNodes, setLlNodes] = useState([
    { id: 'n2', val: 20, addr: '0x7A10' },
    { id: 'n1', val: 10, addr: '0x3C84' },
  ]);
  const [llCounter, setLlCounter] = useState(3);
  const [llNotice, setLlNotice] = useState(null);

  const visitedArrayRef = useRef(true);
  const visitedLinkedRef = useRef(false);
  const didResizeRef = useRef(false);
  const goalFiredRef = useRef(false);

  const checkGoal = () => {
    if (((visitedArrayRef.current && visitedLinkedRef.current) || didResizeRef.current) && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setImplState('array');
        setArrData([10, 20, 30]);
        setArrCap(4);
        setArrBaseAddr(0x4000);
        setCopyCount(2);
        setArrNotice({
          type: 'warning',
          ar: 'عرض (1/3): المصفوفة امتلأت (2/2)! تضاعفت 2× إلى cap=4 عند 0x4000 ونُسخ عنصران (O(n)).',
          en: 'Demo (1/3): Array full (2/2)! Doubled 2× to cap=4 at 0x4000 and copied 2 items (O(n)).',
        });
      } else if (step === 2) {
        setArrData([10, 20, 30, 40]);
        setArrNotice({
          type: 'success',
          ar: 'عرض (2/3): push(40) الآن استُقبلت مباشرة في الخانة الفارغة بتكلفة O(1)!',
          en: 'Demo (2/3): push(40) lands directly in spare slot in O(1)!',
        });
      } else if (step === 3) {
        setImplState('linked');
        setLlNodes([
          { id: 'demo-n3', val: 30, addr: '0x91B2' },
          { id: 'n2', val: 20, addr: '0x7A10' },
          { id: 'n1', val: 10, addr: '0x3C84' },
        ]);
        setLlNotice({
          type: 'success',
          ar: 'عرض (3/3): في Linked List حُجزت عقدة جديدة 0x91B2 في الـ Heap دون أي نسخ (0 copies)!',
          en: 'Demo (3/3): Linked List allocated node 0x91B2 on the Heap with ZERO copies!',
        });
      }
    },
    1650
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setArrData([10, 20]);
      setArrCap(2);
      setArrBaseAddr(0x2000);
      setCopyCount(0);
      setLlNodes([
        { id: 'n2', val: 20, addr: '0x7A10' },
        { id: 'n1', val: 10, addr: '0x3C84' },
      ]);
    });
  };

  const handleArrPush = ({ silentGoal = false } = {}) => {
    demo.stop();
    const val = nextNum;
    setNextNum((v) => v + 10);

    if (arrData.length >= arrCap) {
      const oldCap = arrCap;
      const newCap = oldCap * 2;
      const copies = arrData.length;
      const nextBase = arrBaseAddr + 0x2000;
      setArrCap(newCap);
      setArrBaseAddr(nextBase);
      setArrData([...arrData, val]);
      setCopyCount((c) => c + copies);
      if (!silentGoal) {
        didResizeRef.current = true;
        checkGoal();
      }
      setArrNotice({
        type: 'warning',
        ar: `الذاكرة امتلأت (${copies} == ${oldCap})! حدث توسيع 2× عند ${formatHexAddress(nextBase)} بسعة ${newCap}، ونُسخ ${copies} عناصر (O(n)) ثم أُضيف ${val}.`,
        en: `Buffer full (${copies} == ${oldCap})! Doubled 2× to cap=${newCap} at ${formatHexAddress(nextBase)}, copied ${copies} items (O(n)), then pushed ${val}.`,
      });
      return;
    }

    const nextData = [...arrData, val];
    setArrData(nextData);
    setArrNotice({
      type: 'success',
      ar: `أُضيف ${val} في الخانة المجاورة [${nextData.length - 1}] بتكلفة O(1) فورية دون نسخ.`,
      en: `Stored ${val} directly in contiguous slot [${nextData.length - 1}] in O(1) with zero resize.`,
    });
  };

  const handleArrPop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (arrData.length === 0) {
      setArrNotice({ type: 'error', ar: 'Stack Underflow: المصفوفة فارغة.', en: 'Stack Underflow: array is empty.' });
      return;
    }
    const popped = arrData[arrData.length - 1];
    const nextData = arrData.slice(0, -1);

    if (arrCap >= 4 && nextData.length > 0 && nextData.length <= Math.floor(arrCap / 4)) {
      const nextCap = arrCap / 2;
      const copies = nextData.length;
      const nextBase = arrBaseAddr + 0x1000;
      setArrData(nextData);
      setArrCap(nextCap);
      setArrBaseAddr(nextBase);
      setCopyCount((c) => c + copies);
      if (!silentGoal) {
        didResizeRef.current = true;
        checkGoal();
      }
      setArrNotice({
        type: 'warning',
        ar: `وصلنا لعتبة 25% (${nextData.length} ≤ ${arrCap}/4)! قلّصت المصفوفة للنصف (${arrCap} → ${nextCap}) لمنع الاهتزاز (Thrashing).`,
        en: `Hit 25% threshold (${nextData.length} ≤ ${arrCap}/4)! Halved capacity (${arrCap} → ${nextCap}) to prevent thrashing.`,
      });
      return;
    }

    setArrData(nextData);
    setArrNotice({
      type: 'info',
      ar: `تم حذف ${popped} وإنزال top في O(1). السعة ما زالت ${arrCap}.`,
      en: `Popped ${popped} in O(1). Capacity remains ${arrCap}.`,
    });
  };

  const handleLlPush = () => {
    demo.stop();
    const val = nextNum;
    setNextNum((v) => v + 10);
    const fakeAddr = formatHexAddress((0x4a00 + llCounter * 0x1731) & 0xffff);
    const prevHead = llNodes[0]?.addr || 'null';
    const nextNode = { id: `n-${llCounter}`, val, addr: fakeAddr };
    setLlCounter((c) => c + 1);
    setLlNodes([nextNode, ...llNodes]);
    setLlNotice({
      type: 'success',
      ar: `حُجز Node جديد عند ${fakeAddr} بالـ Heap: next = ${prevHead}، وتحرّك head إلى ${fakeAddr} في O(1) مضمون دائماً!`,
      en: `Allocated Heap node at ${fakeAddr}: node.next = ${prevHead}, head = ${fakeAddr} in strict worst-case O(1)!`,
    });
  };

  const handleLlPop = () => {
    demo.stop();
    if (llNodes.length === 0) {
      setLlNotice({ type: 'error', ar: 'Stack Underflow: head == None (القائمة فارغة).', en: 'Stack Underflow: head == None.' });
      return;
    }
    const popped = llNodes[0];
    const nextNodes = llNodes.slice(1);
    const nextHeadAddr = nextNodes[0]?.addr || 'null';
    setLlNodes(nextNodes);
    setLlNotice({
      type: 'info',
      ar: `أُرجعت ${popped.val} وتحرّك head من ${popped.addr} إلى ${nextHeadAddr} في O(1) فوري.`,
      en: `Popped ${popped.val} and moved head ${popped.addr} → ${nextHeadAddr} in strict O(1).`,
    });
  };

  const activeNotice = impl === 'array' ? arrNotice : llNotice;

  useSimoVizController(
    'memory-growth',
    ['push', 'pop', 'switch_impl', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'switch_impl' && !lockedImpl) {
        demo.stop();
        const nextImpl = action.value === 'linked' ? 'linked' : 'array';
        setImpl(nextImpl);
        if (!silentGoal) {
          didSwitchRef.current = true;
          checkGoal();
        }
      } else if (action.type === 'push') {
        if (impl === 'array') handleArrPush({ silentGoal });
        else handleLlPush();
      } else if (action.type === 'pop') {
        if (impl === 'array') handleArrPop({ silentGoal });
        else handleLlPop();
      } else if (action.type === 'demo') {
        toggleDemo();
      } else if (action.type === 'reset') {
        demo.stop();
        setArrData([10, 20]);
        setArrCap(2);
        setArrBaseAddr(0x2000);
        setCopyCount(0);
        setLlNodes([
          { id: 'n2', val: 20, addr: '0x7A10' },
          { id: 'n1', val: 10, addr: '0x3C84' },
        ]);
      }
    }
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        {!lockedImpl ? (
          <div data-simo-target="impl-switch" className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${impl === 'array' ? 'is-active' : ''}`}
              onClick={() => {
                demo.stop();
                setImplState('array');
                visitedArrayRef.current = true;
                checkGoal();
              }}
            >
              {isAr ? 'مصفوفة ديناميكية (2×)' : 'Dynamic Array (2×)'}
            </button>
            <button
              type="button"
              className={`segmented-btn ${impl === 'linked' ? 'is-active' : ''}`}
              onClick={() => {
                demo.stop();
                setImplState('linked');
                visitedLinkedRef.current = true;
                checkGoal();
              }}
            >
              {isAr ? 'قائمة مترابطة (Heap)' : 'Linked List (Heap)'}
            </button>
          </div>
        ) : (
          <span className="badge badge--brand">
            {impl === 'array' ? 'Dynamic Array (2×)' : 'Linked List (Heap)'}
          </span>
        )}

        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            data-simo-target="demo-btn"
            className={`btn btn--sm ${demo.isPlaying ? 'btn--signal' : 'btn--primary'}`}
            onClick={toggleDemo}
          >
            {demo.isPlaying ? <Pause size={13} /> : <Play size={13} />}
            <span>{demo.isPlaying ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'شاهد كيف تعمل' : 'Watch Demo'}</span>
          </button>
          <button type="button" className="btn btn--sm btn--push" onClick={impl === 'array' ? handleArrPush : handleLlPush}>
            <ArrowDown size={14} />
            <bdi dir="ltr" className="font-mono">push({nextNum})</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--pop" onClick={impl === 'array' ? handleArrPop : handleLlPop}>
            <ArrowUp size={14} />
            <bdi dir="ltr" className="font-mono">pop()</bdi>
          </button>
        </div>
      </div>

      <div className="viz-stage-wrap" data-simo-target="viz-stage">
        <div className="viz-stage-header" style={{ position: 'relative', overflow: 'hidden' }}>
          {impl === 'array' ? (
            <>
              <span className="badge badge--mono badge--brand">BASE: {formatHexAddress(arrBaseAddr)}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <span className="badge badge--mono">cap = {arrCap}</span>
                <span className="badge badge--mono badge--predict">copies = {copyCount}</span>
              </div>
            </>
          ) : (
            <>
              <span className="badge badge--mono badge--brand">head → {llNodes[0]?.addr || 'None'}</span>
              <span className="badge badge--mono badge--push">worst-case O(1)</span>
            </>
          )}
          <DemoProgressRail isPlaying={demo.isPlaying} currentStep={demo.currentStep} totalSteps={demo.totalSteps} />
        </div>

        <div data-simo-target="ram-strip" className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
          {impl === 'array' ? (
            <div className="ram-strip" dir="ltr">
              {Array.from({ length: arrCap }).map((_, idx) => {
                const hasVal = idx < arrData.length;
                const isTop = idx === arrData.length - 1;
                const addr = formatHexAddress(arrBaseAddr + idx * 4);
                return (
                  <div key={addr} className={`ram-cell ${isTop ? 'is-top' : hasVal ? 'is-active' : ''}`} style={{ minWidth: 68 }}>
                    <span className="ram-addr">{addr}</span>
                    <strong className="ram-val">{hasVal ? arrData[idx] : '∅'}</strong>
                    <span className="ram-meta">[{idx}] {isTop ? 'TOP' : hasVal ? 'USED' : 'SPARE'}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ll-chain" dir="ltr">
              <span className="badge badge--mono badge--predict">head</span>
              <span style={{ color: 'var(--ink-muted)' }}>→</span>
              {llNodes.length === 0 ? (
                <span className="badge badge--mono">None (Empty)</span>
              ) : (
                llNodes.map((node, idx) => (
                  <div key={node.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <div className={`ll-node ${idx === 0 ? 'is-head' : ''}`}>
                      <span className="ram-addr">{node.addr}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: '0.94rem' }}>{node.val}</strong>
                        <span className="ll-ptr">next: {llNodes[idx + 1]?.addr || 'None'}</span>
                      </div>
                    </div>
                    <span style={{ color: 'var(--ink-muted)' }}>→</span>
                    {idx === llNodes.length - 1 && <span className="badge badge--mono">None</span>}
                  </div>
                ))
              )}
            </div>
          )}

          {activeNotice && (
            <div
              className={`alert-box ${
                activeNotice.type === 'warning'
                  ? 'alert-box--warning'
                  : activeNotice.type === 'error'
                  ? 'alert-box--error'
                  : activeNotice.type === 'success'
                  ? 'alert-box--success'
                  : 'alert-box--info'
              }`}
              style={{ width: '100%' }}
            >
              <span style={{ fontSize: '0.8rem' }}>{isAr ? activeNotice.ar : activeNotice.en}</span>
            </div>
          )}
        </div>

        <div className="memory-diff-bar" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
          <span style={{ fontSize: '0.75rem' }}>
            {impl === 'array'
              ? isAr
                ? 'قاعدة العتاد: توسيع 2× عند الامتلاء / تقليص عند 25% لمنع Thrashing • توسّع Python PyListObject الفعلي ~1.125×.'
                : 'Hardware Rule: 2× growth on full / 25% anti-thrashing shrink • CPython PyListObject grows by ~1.125×.'
              : isAr
              ? 'قاعدة العتاد: كل عقدة [val | next*] تُحجز متفرقة في الـ Heap — صفر عمليات نسخ (Strict O(1)).'
              : 'Hardware Rule: Each [val | next*] node allocates scattered on the Heap — zero resize copies (Strict O(1)).'}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   7. RealWorldTracesLab re-exported from ./lesson/RealWorldTracesLab
   ============================================================================ */

/* ============================================================================
   8. Annotated Code Explainer Card (Line-by-Line Guide for Code Lessons)
   ============================================================================ */
export function AnnotatedCodeCard({ snippet, lang = 'ar' }) {
  const isAr = lang === 'ar';
  if (!snippet) return null;

  return (
    <div className="code-snippet-box">
      <div className="code-snippet-head">
        <strong style={{ fontSize: '0.84rem' }}>{isAr ? snippet.titleAr : snippet.titleEn}</strong>
      </div>
      <div className="annotated-code-list">
        {snippet.rows.map((row, idx) => (
          <div key={idx} className="annotated-code-row">
            <div className="annotated-code-line" dir="ltr">
              <span className="ram-addr" style={{ minWidth: 16 }}>{idx + 1}</span>
              <code className="font-mono">{row.code}</code>
            </div>
            <div className="annotated-code-note">{isAr ? row.ar : row.en}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
