import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eraser,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { DemoControlBar } from './ui/DemoControlBar';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { formatHexAddress } from '../utils/formatters';

function MemNotice({ type = 'info', text }) {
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
   1. Lesson 07 — LinearQueueDriftLab (False Overflow in Naive Linear Array)
   ============================================================================ */
export function LinearQueueDriftLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAP = 5;
  const BASE_OPTIONS = [0x1000, 0x2000, 0x4000];
  const [baseAddr, setBaseAddr] = useState(0x1000);
  const [slots, setSlots] = useState([10, 20, 30, 40, null]);
  const [front, setFront] = useState(0);
  const [rear, setRear] = useState(4);
  const [nextVal, setNextVal] = useState(50);
  const [notice, setNotice] = useState({
    type: 'info',
    text: isAr
      ? 'جرّب dequeue مرتين ثم enqueue مرتين لتشاهد مشكلة False Overflow في الطابور الخطي!'
      : 'Dequeue twice, then enqueue twice to witness False Overflow in a naive linear array!',
  });
  const actRef = useRef(0);
  const goalRef = useRef(false);

  const countAction = () => {
    actRef.current += 1;
    if (actRef.current >= 2 && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    const val = customVal !== undefined ? Number(customVal) || customVal : nextVal;
    if (rear >= CAP) {
      const stranded = front;
      setNotice({
        type: 'error',
        text: isAr
          ? `False Overflow! وصل rear لنهاية المصفوفة (${CAP}) رغم وجود ${stranded} خانة فارغة في البداية!`
          : `False Overflow! rear hit ${CAP} even though ${stranded} slot(s) are free at the front!`,
      });
      if (!silentGoal) countAction();
      return;
    }
    setSlots((prev) => {
      const copy = [...prev];
      copy[rear] = val;
      return copy;
    });
    setRear((r) => r + 1);
    if (customVal === undefined) setNextVal((v) => v + 10);
    setNotice({
      type: 'success',
      text: isAr
        ? `كُتبت القيمة ${val} في العنوان ${formatHexAddress(baseAddr + rear * 4)} وتقدّم rear إلى ${rear + 1}.`
        : `Wrote ${val} at ${formatHexAddress(baseAddr + rear * 4)}, rear -> ${rear + 1}.`,
    });
    if (!silentGoal) countAction();
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    if (front >= rear) {
      setNotice({
        type: 'warning',
        text: isAr ? 'الطابور فارغ حالياً.' : 'Queue is currently empty.',
      });
      return;
    }
    const val = slots[front];
    setSlots((prev) => {
      const copy = [...prev];
      copy[front] = null;
      return copy;
    });
    setFront((f) => f + 1);
    setNotice({
      type: 'info',
      text: isAr
        ? `أُخرج ${val} وتحرّك front إلى ${front + 1} — أصبحت الخانة [${front}] مهجورة خلف المؤشر!`
        : `Dequeued ${val}, front -> ${front + 1}. Slot [${front}] is now stranded!`,
    });
    if (!silentGoal) countAction();
  };

  const handleReset = () => {
    setSlots([10, 20, 30, 40, null]);
    setFront(0);
    setRear(4);
    setNextVal(50);
    setNotice({
      type: 'info',
      text: isAr ? 'تمت إعادة الطابور الخطي إلى البداية.' : 'Reset linear queue.',
    });
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setSlots([null, 20, 30, 40, null]); setFront(1); setRear(4); }
      else if (step === 2) { setSlots([null, null, 30, 40, 50]); setFront(2); setRear(5); }
      else if (step === 3) {
        setNotice({
          type: 'error',
          text: isAr
            ? 'False Overflow! الخانتان [0] و [1] فارغتان لكن rear وصل إلى 5!'
            : 'False Overflow! Slots [0] & [1] are free yet rear hit 5!',
        });
      }
    },
    1400
  );

  useSimoVizController(
    'queue-memory-linear',
    ['enqueue', 'dequeue', 'set_base', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value, { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'set_base' && BASE_OPTIONS.includes(Number(action.value))) {
        setBaseAddr(Number(action.value));
      } else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">front = {front}</span>
            <span className="badge badge--mono badge--push">rear = {rear}/{CAP}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          data-simo-target="ram-strip"
          className="ram-strip"
          dir="ltr"
          style={{ gridTemplateColumns: `repeat(${CAP}, minmax(0, 1fr))` }}
        >
          {slots.map((val, idx) => {
            const stranded = idx < front;
            const active = idx >= front && idx < rear;
            return (
              <div
                key={`lin-${idx}`}
                className={`ram-cell ${active ? 'is-active' : ''} ${idx === front && front < rear ? 'is-top' : ''} ${stranded ? 'is-stale' : ''}`}
              >
                <span className="ram-addr">{formatHexAddress(baseAddr + idx * 4)}</span>
                <span className="ram-val">{val === null ? (stranded ? 'FREE*' : '—') : String(val)}</span>
                <span className="ram-meta">
                  [{idx}] {idx === front && front < rear ? 'F' : ''} {idx === rear ? 'R' : ''} {stranded ? 'WASTED' : ''}
                </span>
              </div>
            );
          })}
        </div>
        <MemNotice type={notice.type} text={notice.text} />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({nextVal})
          </button>
          <button type="button" className="btn btn--sm" onClick={() => handleDequeue()}>
            dequeue()
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setBaseAddr((cur) => BASE_OPTIONS[(BASE_OPTIONS.indexOf(cur) + 1) % BASE_OPTIONS.length])}
          >
            Base: {formatHexAddress(baseAddr)}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 08 — CircularWrapMemoryLab (Modulo Wrap-Around)
   ============================================================================ */
export function CircularWrapMemoryLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAP = 5;
  const [slots, setSlots] = useState([10, 20, 30, 40, 50]);
  const [front, setFront] = useState(0);
  const [size, setSize] = useState(5);
  const [nextVal, setNextVal] = useState(60);
  const [lastFormula, setLastFormula] = useState('(front + size) % 5');
  const [wrappedIdx, setWrappedIdx] = useState(null);
  const actRef = useRef(0);
  const goalRef = useRef(false);

  const countAction = () => {
    actRef.current += 1;
    if (actRef.current >= 2 && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    if (size === 0) return;
    const removed = slots[front];
    const nextFront = (front + 1) % CAP;
    setSlots((prev) => {
      const copy = [...prev];
      copy[front] = null;
      return copy;
    });
    setFront(nextFront);
    setSize((s) => s - 1);
    setLastFormula(`front = (${front} + 1) % ${CAP} = ${nextFront} (out: ${removed})`);
    setWrappedIdx(nextFront);
    if (!silentGoal) countAction();
  };

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    if (size === CAP) {
      setLastFormula(`FULL (${size}/${CAP}) — dequeue() first to free a slot!`);
      return;
    }
    const val = customVal !== undefined ? customVal : nextVal;
    const avail = (front + size) % CAP;
    setSlots((prev) => {
      const copy = [...prev];
      copy[avail] = val;
      return copy;
    });
    setSize((s) => s + 1);
    setWrappedIdx(avail);
    setLastFormula(`avail = (${front} + ${size}) % ${CAP} = ${avail} (in: ${val})`);
    if (customVal === undefined) setNextVal((v) => v + 10);
    if (!silentGoal) countAction();
  };

  const handleReset = () => {
    setSlots([10, 20, 30, 40, 50]);
    setFront(0);
    setSize(5);
    setNextVal(60);
    setWrappedIdx(null);
    setLastFormula('(front + size) % 5');
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setSlots([null, 20, 30, 40, 50]);
        setFront(1);
        setSize(4);
        setWrappedIdx(0);
        setLastFormula('dequeue() freed slot [0]; front -> (0 + 1) % 5 = 1');
      } else if (step === 2) {
        setSlots([60, 20, 30, 40, 50]);
        setFront(1);
        setSize(5);
        setWrappedIdx(0);
        setLastFormula('enqueue(60): avail = (1 + 4) % 5 = 0 — WRAPPED!');
      } else if (step === 3) {
        setSlots([60, null, 30, 40, 50]);
        setFront(2);
        setSize(4);
        setWrappedIdx(2);
        setLastFormula('dequeue(): front -> (1 + 1) % 5 = 2');
      }
    },
    1500
  );

  useSimoVizController(
    'queue-memory-circular',
    ['enqueue', 'dequeue', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value, { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">front = {front}</span>
            <span className="badge badge--mono badge--push">size = {size}/{CAP}</span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          data-simo-target="ram-strip"
          className="ram-strip"
          dir="ltr"
          style={{ gridTemplateColumns: `repeat(${CAP}, minmax(0, 1fr))` }}
        >
          {slots.map((val, idx) => {
            const isFront = size > 0 && idx === front;
            const isWrapped = wrappedIdx === idx;
            return (
              <div
                key={`circ-${idx}`}
                className={`ram-cell ${val !== null ? 'is-active' : ''} ${isFront ? 'is-top' : ''} ${isWrapped ? 'is-selected' : ''}`}
              >
                <span className="ram-addr">{formatHexAddress(0x1000 + idx * 4)}</span>
                <span className="ram-val">{val === null ? 'None' : String(val)}</span>
                <span className="ram-meta">
                  [{idx}] {isFront ? '▲ FRONT' : ''}
                </span>
              </div>
            );
          })}
        </div>
        <div
          dir="ltr"
          style={{
            textAlign: 'center',
            padding: '8px 12px',
            borderRadius: 10,
            background: 'var(--bg-subtle)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.8rem',
            fontWeight: 700,
            color: 'var(--brand-primary)',
          }}
        >
          {lastFormula}
        </div>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm" onClick={() => handleDequeue()}>
            dequeue()
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({nextVal})
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 09 — QueueLazyMemoryLab (Lazy Deletion & Object Loitering)
   ============================================================================ */
export function QueueLazyMemoryLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAP = 4;
  const [mem, setMem] = useState(['IMG-1', 'IMG-2', 'IMG-3', null]);
  const [front, setFront] = useState(0);
  const [size, setSize] = useState(3);
  const [loiterSlots, setLoiterSlots] = useState([]);
  const clearedRef = useRef(false);
  const goalRef = useRef(false);

  const handleDequeue = () => {
    if (size === 0) return;
    const oldFront = front;
    const nextFront = (front + 1) % CAP;
    setFront(nextFront);
    setSize((s) => s - 1);
    setLoiterSlots((prev) => (prev.includes(oldFront) ? prev : [...prev, oldFront]));
  };

  const handleClearLoitering = ({ silentGoal = false } = {}) => {
    if (loiterSlots.length === 0) return;
    setMem((prev) => prev.map((v, i) => (loiterSlots.includes(i) ? null : v)));
    setLoiterSlots([]);
    if (!silentGoal && !goalRef.current) {
      clearedRef.current = true;
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleEnqueue = (val) => {
    if (size === CAP) return;
    const avail = (front + size) % CAP;
    setMem((prev) => {
      const copy = [...prev];
      copy[avail] = val ?? `IMG-${Math.floor(Math.random() * 90 + 10)}`;
      return copy;
    });
    setLoiterSlots((prev) => prev.filter((i) => i !== avail));
    setSize((s) => s + 1);
  };

  const handleReset = () => {
    setMem(['IMG-1', 'IMG-2', 'IMG-3', null]);
    setFront(0);
    setSize(3);
    setLoiterSlots([]);
  };

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) {
        setFront(1);
        setSize(2);
        setLoiterSlots([0]);
      } else if (step === 2) {
        setMem([null, 'IMG-2', 'IMG-3', null]);
        setLoiterSlots([]);
      }
    },
    1500
  );

  useSimoVizController(
    'queue-memory-lazy',
    ['enqueue', 'dequeue', 'clear_loitering', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value);
      else if (action.type === 'dequeue') handleDequeue();
      else if (action.type === 'clear_loitering') handleClearLoitering({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">front = {front}</span>
            <span className={`badge badge--mono ${loiterSlots.length > 0 ? 'badge--error' : 'badge--push'}`}>
              {isAr ? `أشباح عالقة: ${loiterSlots.length}` : `Loitering: ${loiterSlots.length}`}
            </span>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={2}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          data-simo-target="ram-strip"
          className="ram-strip ram-grid-4"
          dir="ltr"
        >
          {mem.map((val, idx) => {
            const isLoiter = loiterSlots.includes(idx);
            const isFront = size > 0 && idx === front;
            return (
              <div
                key={`lazy-${idx}`}
                className={`ram-cell ${val && !isLoiter ? 'is-active' : ''} ${isFront ? 'is-top' : ''} ${isLoiter ? 'is-stale' : ''}`}
              >
                <span className="ram-addr">{formatHexAddress(0x3000 + idx * 8)}</span>
                <span className="ram-val">{val === null ? 'None' : val}</span>
                <span className="ram-meta">
                  [{idx}] {isLoiter ? 'LAZY GHOST' : isFront ? '▲ FRONT' : ''}
                </span>
              </div>
            );
          })}
        </div>
        <MemNotice
          type={loiterSlots.length > 0 ? 'warning' : 'success'}
          text={
            loiterSlots.length > 0
              ? isAr
                ? 'تنبيه! توجد مراجع عالقة (LAZY) لم تُمسح إلى None بعد. اضغط «تنظيف Loitering».'
                : 'Stale references linger in vacated slots! Click Clear Loitering to assign None.'
              : isAr
              ? 'الذاكرة نظيفة! لا توجد كائنات عالقة.'
              : 'RAM is clean! No loitering references.'
          }
        />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm" onClick={handleDequeue}>
            dequeue()
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => handleClearLoitering()}
            disabled={loiterSlots.length === 0}
          >
            <Eraser size={13} />
            {isAr ? 'تنظيف Loitering' : 'Clear Loitering'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 10 — FrontVsDequeueLab (RAM Reads vs Writes Counters)
   ============================================================================ */
export function FrontVsDequeueLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [slots, setSlots] = useState(['P1', 'P2', 'P3', null]);
  const [front, setFront] = useState(0);
  const [size, setSize] = useState(3);
  const [reads, setReads] = useState(0);
  const [writes, setWrites] = useState(0);
  const [pulse, setPulse] = useState(null);
  const { schedule } = useTimeoutManager();
  const usedFrontRef = useRef(false);
  const usedDeqRef = useRef(false);
  const goalRef = useRef(false);

  const checkGoal = () => {
    if (usedFrontRef.current && usedDeqRef.current && !goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleFront = ({ silentGoal = false } = {}) => {
    if (size === 0) return;
    setReads((r) => r + 1);
    setPulse({ idx: front, kind: 'read' });
    schedule(() => setPulse(null), 650, 'q-read-pulse');
    if (!silentGoal) {
      usedFrontRef.current = true;
      checkGoal();
    }
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    if (size === 0) return;
    const oldFront = front;
    setReads((r) => r + 1);
    setWrites((w) => w + 1);
    setPulse({ idx: oldFront, kind: 'write' });
    schedule(() => setPulse(null), 650, 'q-write-pulse');
    setSlots((prev) => {
      const copy = [...prev];
      copy[oldFront] = null;
      return copy;
    });
    setFront((f) => (f + 1) % 4);
    setSize((s) => s - 1);
    if (!silentGoal) {
      usedDeqRef.current = true;
      checkGoal();
    }
  };

  const handleEnqueue = (val) => {
    if (size === 4) return;
    const avail = (front + size) % 4;
    setWrites((w) => w + 1);
    setSlots((prev) => {
      const copy = [...prev];
      copy[avail] = val ?? `P${size + 1}`;
      return copy;
    });
    setSize((s) => s + 1);
  };

  const handleReset = () => {
    setSlots(['P1', 'P2', 'P3', null]);
    setFront(0);
    setSize(3);
    setReads(0);
    setWrites(0);
    setPulse(null);
  };

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) handleFront({ silentGoal: true });
      else if (step === 2) handleDequeue({ silentGoal: true });
    },
    1400
  );

  useSimoVizController(
    'queue-memory-front',
    ['enqueue', 'dequeue', 'front', 'demo', 'reset'],
    (action) => {
      if (action.type === 'front') handleFront({ silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'enqueue') handleEnqueue(action.value);
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftTarget="ram-counters"
        leftContent={
          <>
            <span className="badge badge--mono badge--brand">RAM Reads: {reads}</span>
            <span className="badge badge--mono badge--predict">RAM Writes: {writes}</span>
          </>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={2}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="ram-strip ram-grid-4" dir="ltr">
          {slots.map((val, idx) => (
            <div
              key={`fvd-${idx}`}
              className={`ram-cell ${val !== null ? 'is-active' : ''} ${size > 0 && idx === front ? 'is-top' : ''} ${pulse?.idx === idx ? (pulse.kind === 'read' ? 'is-read-pulse' : 'is-write-pulse') : ''}`}
            >
              <span className="ram-addr">{formatHexAddress(0x5000 + idx * 4)}</span>
              <span className="ram-val">{val === null ? 'None' : val}</span>
              <span className="ram-meta">[{idx}] {size > 0 && idx === front ? '▲ FRONT' : ''}</span>
            </div>
          ))}
        </div>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleFront()}>
            <Eye size={13} />
            front() (Reads +1)
          </button>
          <button type="button" className="btn btn--signal btn--sm" onClick={() => handleDequeue()}>
            dequeue() (R+1 / W+1)
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 11 — QueueGrowthMemoryLab (2x Unrolling Resize vs Linked Queue)
   ============================================================================ */
export function QueueGrowthMemoryLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [impl, setImpl] = useState('circular');
  const [items, setItems] = useState([10, 20, 30]);
  const [cap, setCap] = useState(4);
  const [nextVal, setNextVal] = useState(40);
  const [note, setNote] = useState({
    type: 'info',
    text: isAr
      ? 'اضغط enqueue لتوسيع الحلقة 2×، أو بدّل إلى Linked Queue لمشاهدة عُقد الـ Heap!'
      : 'Enqueue until the ring doubles 2x, or switch to Linked Queue to inspect Heap nodes!',
  });
  const switchedRef = useRef(false);
  const goalRef = useRef(false);

  const markGoal = () => {
    if (!goalRef.current) {
      goalRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    const val = customVal !== undefined ? customVal : nextVal;
    if (impl === 'circular' && items.length >= cap) {
      const nextCap = cap * 2;
      setCap(nextCap);
      setItems((prev) => [...prev, val]);
      setNote({
        type: 'warning',
        text: isAr
          ? `تم فكّ الحلقة وتوسيع السعة 2×: ${cap} ← ${nextCap} (طفرة نسخ O(n) لحظية).`
          : `Unrolled ring & doubled capacity: ${cap} -> ${nextCap} (temporary O(n) copy).`,
      });
    } else {
      setItems((prev) => [...prev, val]);
      setNote({
        type: 'success',
        text:
          impl === 'linked'
            ? isAr
              ? `حُجزت عقدة Heap جديدة للقيمة ${val} ورُبطت بمؤشر tail في O(1) بلا أي نسخ!`
              : `Allocated a Heap node for ${val} and linked via tail in strict O(1)!`
            : isAr
            ? `أُضيف ${val} في الحلقة الدائرية.`
            : `Inserted ${val} into circular buffer.`,
      });
    }
    if (customVal === undefined) setNextVal((v) => v + 10);
    if (!silentGoal && switchedRef.current) markGoal();
  };

  const handleDequeue = () => {
    if (items.length === 0) return;
    setItems((prev) => prev.slice(1));
  };

  const switchImpl = (nextImpl, { silentGoal = false } = {}) => {
    setImpl(nextImpl);
    if (!silentGoal) {
      switchedRef.current = true;
      markGoal();
    }
    setNote({
      type: 'info',
      text:
        nextImpl === 'linked'
          ? isAr
            ? 'Linked Queue: عُقد متفرقة في Heap بمؤشري head و tail — O(1) مضمون دائماً!'
            : 'Linked Queue: scattered Heap nodes with head & tail — strict worst-case O(1)!'
          : isAr
          ? 'Circular Array: ذاكرة متجاورة سريعة للـ Cache مع توسيع 2× عند الامتلاء.'
          : 'Circular Array: contiguous cache-friendly memory with 2x unroll resizing.',
    });
  };

  const handleReset = () => {
    setImpl('circular');
    setItems([10, 20, 30]);
    setCap(4);
    setNextVal(40);
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setItems([10, 20, 30, 40]); setCap(4); }
      else if (step === 2) { setItems([10, 20, 30, 40, 50]); setCap(8); }
      else if (step === 3) switchImpl('linked', { silentGoal: true });
    },
    1400
  );

  useSimoVizController(
    'queue-memory-growth',
    ['enqueue', 'dequeue', 'switch_impl', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value, { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue();
      else if (action.type === 'switch_impl') switchImpl(action.value === 'linked' ? 'linked' : 'circular', { silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  const heapAddrs = ['0x9A10', '0x7C40', '0xB208', '0x4E80', '0xF110', '0x8D30', '0x6A20', '0xC590'];

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div data-simo-target="impl-switch" style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn--sm ${impl === 'circular' ? 'btn--primary' : 'btn--ghost'}`}
              onClick={() => switchImpl('circular')}
            >
              Circular Array ({items.length}/{cap})
            </button>
            <button
              type="button"
              className={`btn btn--sm ${impl === 'linked' ? 'btn--primary' : 'btn--ghost'}`}
              onClick={() => switchImpl('linked')}
            >
              Linked Queue
            </button>
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {impl === 'circular' ? (
          <div
            data-simo-target="ram-strip"
            className="ram-strip"
            dir="ltr"
            style={{ gridTemplateColumns: `repeat(${Math.min(cap, 8)}, minmax(0, 1fr))`, overflowX: 'auto' }}
          >
            {Array.from({ length: cap }).map((_, i) => (
              <div key={`g-${i}`} className={`ram-cell ${i < items.length ? 'is-active' : ''} ${i === 0 && items.length > 0 ? 'is-top' : ''}`}>
                <span className="ram-addr">{formatHexAddress(0x6000 + i * 4)}</span>
                <span className="ram-val">{i < items.length ? String(items[i]) : '—'}</span>
                <span className="ram-meta">[{i}] {i === 0 && items.length > 0 ? 'F' : ''}</span>
              </div>
            ))}
          </div>
        ) : (
          <div data-simo-target="ram-strip" className="ll-chain" dir="ltr" style={{ overflowX: 'auto' }}>
            {items.length === 0 ? (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                head = None · tail = None
              </span>
            ) : (
              items.map((val, idx) => (
                <div key={`ln-${idx}`} className={`ll-node ${idx === 0 ? 'is-head' : ''}`}>
                  <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
                    {heapAddrs[idx % heapAddrs.length]} {idx === 0 ? '· HEAD' : ''} {idx === items.length - 1 ? '· TAIL' : ''}
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 800 }}>{val}</div>
                  <div className="ll-ptr">
                    next → {idx < items.length - 1 ? heapAddrs[(idx + 1) % heapAddrs.length] : 'None'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        <MemNotice type={note.type} text={note.text} />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({nextVal})
          </button>
          <button type="button" className="btn btn--sm" onClick={handleDequeue}>
            dequeue()
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}
