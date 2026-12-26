import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { DemoControlBar } from './ui/DemoControlBar';

/**
 * Shared Queue notice strip matching StackConceptLabs feedback aesthetics.
 */
function QueueNotice({ notice, lang }) {
  const isAr = lang === 'ar';
  const mod =
    notice.type === 'error'
      ? 'alert-box--error'
      : notice.type === 'warning'
      ? 'alert-box--warning'
      : notice.type === 'success'
      ? 'alert-box--success'
      : 'alert-box--info';

  return (
    <div className={`alert-box ${mod}`} style={{ alignItems: 'center', fontWeight: 600 }}>
      {notice.type === 'error' || notice.type === 'warning' ? (
        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
      ) : (
        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
      )}
      <span>{isAr ? notice.ar : notice.en}</span>
    </div>
  );
}

/**
 * Shared horizontal scrollable Queue track with Front/Rear badges.
 */
function HorizontalQueueTrack({
  queue,
  blockedIdx = null,
  highlightFront = false,
  highlightRear = false,
  showLockOnMiddle = false,
  onSlotClick,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        width: '100%',
        alignItems: 'center',
      }}
    >
      <div
        dir="ltr"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: 620,
          fontSize: '0.72rem',
          fontFamily: 'var(--font-mono)',
          color: 'var(--ink-muted)',
          paddingInline: 6,
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--brand-primary)', fontWeight: 700 }}>
          <ArrowLeft size={13} />
          {isAr ? 'FRONT (خروج dequeue)' : 'FRONT (dequeue exit)'}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--state-push)', fontWeight: 700 }}>
          {isAr ? 'REAR (دخول enqueue)' : 'REAR (enqueue entry)'}
          <ArrowRight size={13} />
        </span>
      </div>

      <div
        className="queue-track"
        dir="ltr"
        style={{
          width: '100%',
          maxWidth: 620,
          overflowX: 'auto',
          minHeight: 82,
          justifyContent: queue.length === 0 ? 'center' : 'flex-start',
        }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {queue.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                fontSize: '0.84rem',
                color: 'var(--ink-muted)',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {isAr ? '[] — الطابور فارغ (Empty Queue)' : '[] — Empty Queue'}
            </motion.div>
          ) : (
            queue.map((item, idx) => {
              const isFront = idx === 0;
              const isRear = idx === queue.length - 1;
              const isMiddle = !isFront && !isRear;
              const isBlocked = blockedIdx === idx;
              const cls = [
                'queue-node',
                isFront ? 'is-front' : '',
                isRear ? 'is-rear' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <motion.button
                  key={`${String(item)}-${idx}`}
                  type="button"
                  layout
                  initial={{ opacity: 0, x: 26, scale: 0.9 }}
                  animate={
                    isBlocked
                      ? { opacity: 1, x: [0, -6, 6, -4, 0], scale: 1 }
                      : { opacity: 1, x: 0, scale: 1 }
                  }
                  exit={{ opacity: 0, x: -28, scale: 0.85 }}
                  transition={{ duration: 0.24 }}
                  className={cls}
                  onClick={() => onSlotClick?.(idx, isFront, isRear)}
                  style={{
                    cursor: onSlotClick ? 'pointer' : 'default',
                    minWidth: 72,
                    borderColor: isBlocked
                      ? 'var(--state-error)'
                      : (highlightFront && isFront) || (highlightRear && isRear)
                      ? 'var(--brand-primary)'
                      : undefined,
                    boxShadow:
                      (highlightFront && isFront) || (highlightRear && isRear)
                        ? '0 0 0 3px var(--brand-primary-soft)'
                        : undefined,
                  }}
                >
                  <span style={{ fontSize: '0.68rem', opacity: 0.72, fontFamily: 'var(--font-mono)' }}>
                    {isFront && isRear
                      ? 'F/R'
                      : isFront
                      ? 'FRONT'
                      : isRear
                      ? 'REAR'
                      : `[${idx}]`}
                  </span>
                  <span style={{ fontSize: '1rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {showLockOnMiddle && isMiddle && <Lock size={11} style={{ opacity: 0.6 }} />}
                    {String(item)}
                  </span>
                </motion.button>
              );
            })
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ============================================================================
   1. Lesson 01 — QueueIntroLab (Two-Ended Constrained Access)
   ============================================================================ */
export function QueueIntroLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [queue, setQueue] = useState(['A', 'B', 'C']);
  const [inputVal, setInputVal] = useState('D');
  const [blockedIdx, setBlockedIdx] = useState(null);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'انقر على العنصر الأوسط "B" لترى حظر التخطّي، ثم استخدم enqueue أو dequeue.',
    en: 'Click middle item "B" to see cutting blocked, then try enqueue or dequeue.',
  });

  const blockedRef = useRef(false);
  const opRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = (blocked, opDone) => {
    if (blocked && opDone && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setQueue(['A', 'B', 'C', 'D']);
        setBlockedIdx(null);
        setNotice({
          type: 'success',
          ar: 'عرض (1/3): أضفنا "D" في النهاية (Rear) دون تحريك المقدمة.',
          en: 'Demo (1/3): Enqueued "D" at Rear without moving Front.',
        });
      } else if (step === 2) {
        setBlockedIdx(1);
        setNotice({
          type: 'warning',
          ar: 'عرض (2/3): حاولنا سحب "B" من منتصف الطابور — ممنوع! لا تخطّي للصف.',
          en: 'Demo (2/3): Tried grabbing middle item "B" — blocked! No cutting in line.',
        });
      } else if (step === 3) {
        setBlockedIdx(null);
        setQueue(['B', 'C', 'D']);
        setNotice({
          type: 'info',
          ar: 'عرض (3/3): خرج "A" من المقدمة (Front) وأصبح "B" هو Front الجديد!',
          en: 'Demo (3/3): "A" exited from Front; "B" is now the new Front!',
        });
      }
    },
    1600
  );

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const raw = (customVal !== undefined ? String(customVal) : inputVal).trim() || 'Item';
    setQueue((prev) => [...prev, raw]);
    setBlockedIdx(null);
    if (!silentGoal) {
      opRef.current = true;
      checkGoal(blockedRef.current, opRef.current);
    }
    setNotice({
      type: 'success',
      ar: `تمت إضافة "${raw}" في نهاية الطابور (Rear).`,
      en: `Enqueued "${raw}" at the Rear.`,
    });
    if (customVal === undefined && raw.length === 1 && raw >= 'A' && raw < 'Z') {
      setInputVal(String.fromCharCode(raw.charCodeAt(0) + 1));
    }
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (queue.length === 0) {
      setNotice({
        type: 'error',
        ar: 'الطابور فارغ حالياً (Queue Underflow).',
        en: 'Queue is empty (Queue Underflow).',
      });
      return;
    }
    const removed = queue[0];
    setQueue((prev) => prev.slice(1));
    setBlockedIdx(null);
    if (!silentGoal) {
      opRef.current = true;
      checkGoal(blockedRef.current, opRef.current);
    }
    setNotice({
      type: 'info',
      ar: `خرج "${removed}" من مقدمة الطابور (Front).`,
      en: `Dequeued "${removed}" from the Front.`,
    });
  };

  const handleSlotClick = (idx, isFront, isRear, { silentGoal = false } = {}) => {
    demo.stop();
    if (isFront) {
      setNotice({
        type: 'success',
        ar: `هذا هو "${queue[idx]}" في Front — متاح للخروج بـ dequeue().`,
        en: `"${queue[idx]}" is at Front — ready for dequeue().`,
      });
      return;
    }
    if (isRear) {
      setNotice({
        type: 'info',
        ar: `هذا هو "${queue[idx]}" في Rear — العناصر الجديدة تقف خلفه.`,
        en: `"${queue[idx]}" is at Rear — new items join behind it.`,
      });
      return;
    }
    setBlockedIdx(idx);
    if (!silentGoal) {
      blockedRef.current = true;
      checkGoal(blockedRef.current, opRef.current);
    }
    setNotice({
      type: 'warning',
      ar: `ممنوع سحب "${queue[idx]}" من الوسط! في الطابور الخروج يكون من Front فقط.`,
      en: `Blocked! Cannot remove "${queue[idx]}" from the middle — only Front can exit.`,
    });
    schedule(() => setBlockedIdx((cur) => (cur === idx ? null : cur)), 650, 'q-blocked');
  };

  const handleReset = () => {
    demo.stop();
    setQueue(['A', 'B', 'C']);
    setInputVal('D');
    setBlockedIdx(null);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة الضبط إلى ["A", "B", "C"].',
      en: 'Reset to ["A", "B", "C"].',
    });
  };

  useSimoVizController(
    'queue-intro',
    ['enqueue', 'dequeue', 'click_locked', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value ?? 'D', { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'click_locked') {
        if (queue.length >= 3) handleSlotClick(1, false, false, { silentGoal: true });
      } else if (action.type === 'demo') demo.toggle(() => setQueue(['A', 'B', 'C']));
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={isAr ? `size = ${queue.length}` : `size = ${queue.length}`}
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(() => { setQueue(['A', 'B', 'C']); setBlockedIdx(null); })}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack
          queue={queue}
          blockedIdx={blockedIdx}
          showLockOnMiddle
          onSlotClick={(idx, f, r) => handleSlotClick(idx, f, r)}
          lang={lang}
        />
        <QueueNotice notice={notice} lang={lang} />
        <div
          data-simo-target="controls"
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}
        >
          <input
            type="text"
            className="input-field input-field--mono"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleEnqueue();
            }}
            maxLength={8}
            style={{ width: 96, textAlign: 'center' }}
            aria-label={isAr ? 'قيمة العنصر' : 'Item value'}
          />
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({inputVal || 'x'})
          </button>
          <button type="button" className="btn btn--sm" onClick={() => handleDequeue()}>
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

/* ============================================================================
   2. Lesson 02 — FifoOrderLab (Insertion Order == Exit Order)
   ============================================================================ */
export function FifoOrderLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [queue, setQueue] = useState(['A', 'B']);
  const [entered, setEntered] = useState(['A', 'B']);
  const [exited, setExited] = useState([]);
  const [inputVal, setInputVal] = useState('C');
  const enqCountRef = useRef(0);
  const deqCountRef = useRef(0);
  const goalFiredRef = useRef(false);

  const checkGoal = () => {
    if (enqCountRef.current >= 1 && deqCountRef.current >= 1 && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    4,
    (step) => {
      if (step === 1) { setQueue(['1', '2']); setEntered(['1', '2']); setExited([]); }
      else if (step === 2) { setQueue(['1', '2', '3']); setEntered(['1', '2', '3']); }
      else if (step === 3) { setQueue(['2', '3']); setExited(['1']); }
      else if (step === 4) { setQueue(['3']); setExited(['1', '2']); }
    },
    1400
  );

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const raw = (customVal !== undefined ? String(customVal) : inputVal).trim() || 'X';
    setQueue((prev) => [...prev, raw]);
    setEntered((prev) => [...prev, raw].slice(-8));
    if (!silentGoal) {
      enqCountRef.current += 1;
      checkGoal();
    }
    if (customVal === undefined && raw.length === 1 && raw >= 'A' && raw < 'Z') {
      setInputVal(String.fromCharCode(raw.charCodeAt(0) + 1));
    }
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (queue.length === 0) return;
    const head = queue[0];
    setQueue((prev) => prev.slice(1));
    setExited((prev) => [...prev, head].slice(-8));
    if (!silentGoal) {
      deqCountRef.current += 1;
      checkGoal();
    }
  };

  const handleReset = () => {
    demo.stop();
    setQueue([]);
    setEntered([]);
    setExited([]);
    setInputVal('A');
  };

  useSimoVizController(
    'queue-fifo',
    ['enqueue', 'dequeue', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value ?? 'X', { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge="FIFO: First-In → First-Out"
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={4}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack queue={queue} highlightFront lang={lang} />
        <div
          dir="ltr"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 10,
          }}
        >
          <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 4 }}>
              {isAr ? 'ترتيب الدخول (Enqueued)' : 'Insertion Order'}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
              [{entered.join(' → ')}]
            </div>
          </div>
          <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--state-push-soft)', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--state-push)', marginBottom: 4 }}>
              {isAr ? 'ترتيب الخروج (Dequeued)' : 'Exit Order'}
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--state-push)' }}>
              [{exited.join(' → ')}]
            </div>
          </div>
        </div>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <input
            type="text"
            className="input-field input-field--mono"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleEnqueue();
            }}
            maxLength={8}
            style={{ width: 90, textAlign: 'center' }}
          />
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({inputVal || 'x'})
          </button>
          <button type="button" className="btn btn--sm" onClick={() => handleDequeue()}>
            dequeue()
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
            <RotateCcw size={13} />
            {isAr ? 'مسح' : 'Clear'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — EnqueueConceptLab (Insert at Rear in O(1))
   ============================================================================ */
export function EnqueueConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [queue, setQueue] = useState([10, 20]);
  const [inputVal, setInputVal] = useState('30');
  const [lastAdded, setLastAdded] = useState(null);
  const countRef = useRef(0);
  const goalFiredRef = useRef(false);

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setQueue([10, 20, 30]); setLastAdded(30); }
      else if (step === 2) { setQueue([10, 20, 30, 40]); setLastAdded(40); }
      else if (step === 3) { setQueue([10, 20, 30, 40, 50]); setLastAdded(50); }
    },
    1300
  );

  const handleEnqueue = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const raw = (customVal !== undefined ? String(customVal) : inputVal).trim() || '99';
    setQueue((prev) => [...prev, raw]);
    setLastAdded(raw);
    if (!silentGoal) {
      countRef.current += 1;
      if (countRef.current >= 2 && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
    }
    const asNum = Number(raw);
    if (customVal === undefined && Number.isFinite(asNum)) {
      setInputVal(String(asNum + 10));
    }
  };

  const handleReset = () => {
    demo.stop();
    setQueue([10, 20]);
    setInputVal('30');
    setLastAdded(null);
  };

  useSimoVizController(
    'queue-enqueue',
    ['enqueue', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value ?? 40, { silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={isAr ? `Rear = ${queue.length - 1} · O(1)` : `Rear = ${queue.length - 1} · O(1)`}
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack queue={queue} highlightRear lang={lang} />
        <QueueNotice
          notice={{
            type: 'success',
            ar:
              lastAdded !== null
                ? `أُضيف ${lastAdded} عند المؤشر Rear = ${queue.length - 1} — لم يتحرّك Front ولا أي عنصر قبله!`
                : 'اضغط enqueue لإضافة عنصر جديد عند الطرف الخلفي (Rear).',
            en:
              lastAdded !== null
                ? `Inserted ${lastAdded} at Rear = ${queue.length - 1} — zero elements shifted!`
                : 'Click enqueue to append a new element at Rear.',
          }}
          lang={lang}
        />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <input
            type="text"
            className="input-field input-field--mono"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleEnqueue();
            }}
            maxLength={8}
            style={{ width: 96, textAlign: 'center' }}
          />
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue({inputVal || 'x'})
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
   4. Lesson 04 — DequeueConceptLab (Remove from Front + Served Tray)
   ============================================================================ */
export function DequeueConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [queue, setQueue] = useState(['T1', 'T2', 'T3', 'T4']);
  const [served, setServed] = useState([]);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'اضغط dequeue() مرتين لإخراج العناصر من المقدمة (Front) إلى سلة المُخرجات.',
    en: 'Click dequeue() twice to serve items from Front into the tray.',
  });
  const deqCountRef = useRef(0);
  const goalFiredRef = useRef(false);

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) { setQueue(['T2', 'T3', 'T4']); setServed(['T1']); }
      else if (step === 2) { setQueue(['T3', 'T4']); setServed(['T1', 'T2']); }
      else if (step === 3) { setQueue(['T4']); setServed(['T1', 'T2', 'T3']); }
    },
    1300
  );

  const handleDequeue = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (queue.length === 0) {
      setNotice({
        type: 'error',
        ar: 'Queue Underflow! الطابور فارغ ولا يوجد عنصر في Front.',
        en: 'Queue Underflow! Empty queue has no Front element.',
      });
      return;
    }
    const frontItem = queue[0];
    setQueue((prev) => prev.slice(1));
    setServed((prev) => [...prev, frontItem]);
    setNotice({
      type: 'success',
      ar: `أخرجنا "${frontItem}" من Front وأعدناه للمستخدم (الحجم الجديد: ${queue.length - 1}).`,
      en: `Returned "${frontItem}" from Front (new size: ${queue.length - 1}).`,
    });
    if (!silentGoal) {
      deqCountRef.current += 1;
      if (deqCountRef.current >= 2 && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
    }
  };

  const handleEnqueue = (val) => {
    demo.stop();
    setQueue((prev) => [...prev, val ?? `T${prev.length + served.length + 1}`]);
  };

  const handleReset = () => {
    demo.stop();
    setQueue(['T1', 'T2', 'T3', 'T4']);
    setServed([]);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة الطابور إلى ["T1", "T2", "T3", "T4"].',
      en: 'Reset to ["T1", "T2", "T3", "T4"].',
    });
  };

  useSimoVizController(
    'queue-dequeue',
    ['enqueue', 'dequeue', 'demo', 'reset'],
    (action) => {
      if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'enqueue') handleEnqueue(action.value);
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={isAr ? `المُخرَجة: ${served.length}` : `Served: ${served.length}`}
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack queue={queue} highlightFront lang={lang} />
        <div
          data-simo-target="returned-tray"
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            border: '1px dashed var(--border-strong)',
            background: 'var(--bg-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            fontSize: '0.8rem',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--ink-muted)' }}>
            {isAr ? 'سلة المُخرجات (Served):' : 'Served Tray:'}
          </span>
          {served.length === 0 ? (
            <span style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>[]</span>
          ) : (
            served.map((item, i) => (
              <span key={`${item}-${i}`} className="badge badge--mono badge--push">
                {item}
              </span>
            ))
          )}
        </div>
        <QueueNotice notice={notice} lang={lang} />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleDequeue()}>
            dequeue()
          </button>
          <button type="button" className="btn btn--sm" onClick={() => handleEnqueue()}>
            + enqueue()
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
   5. Lesson 05 — FrontIsEmptyLab (Read-Only front() & Safety is_empty())
   ============================================================================ */
export function FrontIsEmptyLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [queue, setQueue] = useState(['Job-1', 'Job-2', 'Job-3']);
  const [highlightFront, setHighlightFront] = useState(false);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'نفّذ is_empty() ثم front() ولاحظ أن حجم الطابور لا يتغيّر!',
    en: 'Run is_empty(), then front(), and verify Queue size stays unchanged!',
  });

  const usedFrontRef = useRef(false);
  const usedEmptyRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = () => {
    if (usedFrontRef.current && usedEmptyRef.current && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleIsEmpty = ({ silentGoal = false } = {}) => {
    const empty = queue.length === 0;
    if (!silentGoal) {
      usedEmptyRef.current = true;
      checkGoal();
    }
    setNotice({
      type: empty ? 'warning' : 'success',
      ar: `is_empty() ← ${empty ? 'True (الطابور فارغ)' : `False (يحتوي ${queue.length} عناصر)`}`,
      en: `is_empty() -> ${empty ? 'True (empty)' : `False (${queue.length} items)`}`,
    });
  };

  const handleFront = ({ silentGoal = false } = {}) => {
    if (queue.length === 0) {
      setNotice({
        type: 'error',
        ar: 'Queue Underflow! لا يمكن استدعاء front() على طابور فارغ.',
        en: 'Queue Underflow! Cannot call front() on an empty queue.',
      });
      return;
    }
    setHighlightFront(true);
    schedule(() => setHighlightFront(false), 900, 'q-front-glow');
    if (!silentGoal) {
      usedFrontRef.current = true;
      checkGoal();
    }
    setNotice({
      type: 'info',
      ar: `front() ← "${queue[0]}" (قراءة فقط! بقي الحجم = ${queue.length})`,
      en: `front() -> "${queue[0]}" (read-only! size stays ${queue.length})`,
    });
  };

  const handleDequeue = () => {
    if (queue.length === 0) {
      handleFront();
      return;
    }
    const removed = queue[0];
    setQueue((prev) => prev.slice(1));
    setNotice({
      type: 'warning',
      ar: `dequeue() ← "${removed}" (تم الحذف! انخفض الحجم إلى ${queue.length - 1})`,
      en: `dequeue() -> "${removed}" (removed! size dropped to ${queue.length - 1})`,
    });
  };

  const handleEnqueue = (val) => {
    setQueue((prev) => [...prev, val ?? `Job-${prev.length + 1}`]);
  };

  const handleReset = () => {
    setQueue(['Job-1', 'Job-2', 'Job-3']);
    setHighlightFront(false);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة الضبط.',
      en: 'Reset complete.',
    });
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) handleIsEmpty({ silentGoal: true });
      else if (step === 2) handleFront({ silentGoal: true });
      else if (step === 3) handleDequeue();
    },
    1400
  );

  useSimoVizController(
    'queue-front',
    ['enqueue', 'dequeue', 'front', 'is_empty', 'demo', 'reset'],
    (action) => {
      if (action.type === 'is_empty') handleIsEmpty({ silentGoal: true });
      else if (action.type === 'front') handleFront({ silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue();
      else if (action.type === 'enqueue') handleEnqueue(action.value);
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={isAr ? `size = ${queue.length} · is_empty = ${queue.length === 0}` : `size = ${queue.length} · empty = ${queue.length === 0}`}
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={3}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack queue={queue} highlightFront={highlightFront} lang={lang} />
        <QueueNotice notice={notice} lang={lang} />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm" onClick={() => handleIsEmpty()}>
            is_empty()
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleFront()}>
            <Eye size={13} />
            front()
          </button>
          <button type="button" className="btn btn--signal btn--sm" onClick={handleDequeue}>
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

/* ============================================================================
   6. Lesson 06 — QueueEdgeCasesConceptLab (Underflow & Bounded Overflow)
   ============================================================================ */
export function QueueEdgeCasesConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const MAX_CAP = 3;
  const [queue, setQueue] = useState([1, 2]);
  const [fault, setFault] = useState(null);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: `السعة القصوى لهذا الطابور الثابت = ${MAX_CAP}. اختبر Queue Overflow و Queue Underflow!`,
    en: `Fixed capacity = ${MAX_CAP}. Trigger both Queue Overflow and Queue Underflow!`,
  });

  const overflowRef = useRef(false);
  const underflowRef = useRef(false);
  const goalFiredRef = useRef(false);

  const checkGoal = () => {
    if ((overflowRef.current || underflowRef.current) && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const handleEnqueue = (val, { silentGoal = false } = {}) => {
    if (queue.length >= MAX_CAP) {
      setFault('OVERFLOW');
      setNotice({
        type: 'error',
        ar: `Queue Overflow! وصل الطابور للسعة القصوى (${MAX_CAP}/${MAX_CAP}).`,
        en: `Queue Overflow! Buffer is full (${MAX_CAP}/${MAX_CAP}).`,
      });
      if (!silentGoal) {
        overflowRef.current = true;
        checkGoal();
      }
      return;
    }
    setFault(null);
    const next = val ?? queue.length + 1;
    setQueue((prev) => [...prev, next]);
    setNotice({
      type: 'success',
      ar: `أُضيف ${next} (${queue.length + 1}/${MAX_CAP}).`,
      en: `Enqueued ${next} (${queue.length + 1}/${MAX_CAP}).`,
    });
  };

  const handleDequeue = ({ silentGoal = false } = {}) => {
    if (queue.length === 0) {
      setFault('UNDERFLOW');
      setNotice({
        type: 'error',
        ar: 'Queue Underflow! لا يمكن استدعاء dequeue() على طابور فارغ.',
        en: 'Queue Underflow! Cannot call dequeue() on an empty queue.',
      });
      if (!silentGoal) {
        underflowRef.current = true;
        checkGoal();
      }
      return;
    }
    setFault(null);
    const removed = queue[0];
    setQueue((prev) => prev.slice(1));
    setNotice({
      type: 'info',
      ar: `أُخرج ${removed} (${queue.length - 1}/${MAX_CAP}).`,
      en: `Dequeued ${removed} (${queue.length - 1}/${MAX_CAP}).`,
    });
  };

  const triggerOverflow = ({ silentGoal = false } = {}) => {
    setQueue([1, 2, 3]);
    setFault('OVERFLOW');
    setNotice({
      type: 'error',
      ar: `تم حظر enqueue(4) → Queue Overflow (${MAX_CAP}/${MAX_CAP})!`,
      en: `Blocked enqueue(4) -> Queue Overflow (${MAX_CAP}/${MAX_CAP})!`,
    });
    if (!silentGoal) {
      overflowRef.current = true;
      checkGoal();
    }
  };

  const triggerUnderflow = ({ silentGoal = false } = {}) => {
    setQueue([]);
    setFault('UNDERFLOW');
    setNotice({
      type: 'error',
      ar: 'تم حظر dequeue() → Queue Underflow (0/3)! افحص is_empty() أولاً.',
      en: 'Blocked dequeue() -> Queue Underflow (0/3)! Guard with is_empty() first.',
    });
    if (!silentGoal) {
      underflowRef.current = true;
      checkGoal();
    }
  };

  const handleReset = () => {
    setQueue([1, 2]);
    setFault(null);
    setNotice({
      type: 'info',
      ar: `تمت إعادة الضبط (2/${MAX_CAP}).`,
      en: `Reset (2/${MAX_CAP}).`,
    });
  };

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) triggerOverflow({ silentGoal: true });
      else if (step === 2) triggerUnderflow({ silentGoal: true });
    },
    1600
  );

  useSimoVizController(
    'queue-edge',
    ['enqueue', 'dequeue', 'trigger_overflow', 'trigger_underflow', 'demo', 'reset'],
    (action) => {
      if (action.type === 'enqueue') handleEnqueue(action.value, { silentGoal: true });
      else if (action.type === 'dequeue') handleDequeue({ silentGoal: true });
      else if (action.type === 'trigger_overflow') triggerOverflow({ silentGoal: true });
      else if (action.type === 'trigger_underflow') triggerUnderflow({ silentGoal: true });
      else if (action.type === 'demo') demo.toggle(handleReset);
      else if (action.type === 'reset') handleReset();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        leftContent={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--brand">
              cap = {queue.length}/{MAX_CAP}
            </span>
            {fault && (
              <span className="badge badge--mono badge--error">
                {fault}
              </span>
            )}
          </div>
        }
        isPlaying={demo.isPlaying}
        currentStep={demo.step}
        totalSteps={2}
        onToggleDemo={() => demo.toggle(handleReset)}
        lang={lang}
      />
      <div className="viz-stage-canvas" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <HorizontalQueueTrack queue={queue} lang={lang} />
        <QueueNotice notice={notice} lang={lang} />
        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => handleEnqueue()}>
            enqueue()
          </button>
          <button type="button" className="btn btn--sm" onClick={() => handleDequeue()}>
            dequeue()
          </button>
          <button type="button" className="btn btn--signal btn--sm" onClick={() => triggerOverflow()}>
            {isAr ? 'اختبار Overflow' : 'Test Overflow'}
          </button>
          <button type="button" className="btn btn--signal btn--sm" onClick={() => triggerUnderflow()}>
            {isAr ? 'اختبار Underflow' : 'Test Underflow'}
          </button>
        </div>
      </div>
    </div>
  );
}
