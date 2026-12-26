import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Layers,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { useDemoScript } from '../hooks/useDemoScript';
import { useSimoVizController } from '../hooks/useSimoVizController';
import { useTimeoutManager } from '../hooks/useTimeoutManager';
import { DemoControlBar } from './ui/DemoControlBar';

/* ============================================================================
   1. Lesson 01 — StackIntroLab (Constrained Access at Top Only)
   ============================================================================ */
export function StackIntroLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [stack, setStack] = useState(['A', 'B']);
  const [inputVal, setInputVal] = useState('C');
  const [blockedIdx, setBlockedIdx] = useState(null);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'اضغط على أي عنصر أسفل القمة لتلاحظ الحظر، أو استخدم أزرار push و pop عند القمة.',
    en: 'Click an item below the Top to see constrained access, or push/pop at the Top.',
  });

  const blockedRef = useRef(false);
  const topOpRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = (blocked, topOp) => {
    if (blocked && topOp && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setStack(['A', 'B', 'C']);
        setBlockedIdx(null);
        setNotice({
          type: 'success',
          ar: 'عرض توضيحي (1/3): أضفنا "C" مباشرة فوق القمة (Top) فقط.',
          en: 'Demo (1/3): Added "C" strictly onto the Top.',
        });
      } else if (step === 2) {
        setBlockedIdx(0);
        setNotice({
          type: 'warning',
          ar: 'عرض توضيحي (2/3): حاولنا لمس العنصر "A" في القاع — ممنوع! الوصول محصور عند القمة.',
          en: 'Demo (2/3): Trying to touch bottom item "A" — blocked! Access is restricted to Top.',
        });
      } else if (step === 3) {
        setBlockedIdx(null);
        setStack(['A', 'B']);
        setNotice({
          type: 'info',
          ar: 'عرض توضيحي (3/3): أزلنا "C" من القمة بنجاح فعاد "B" ليكون Top. الآن جرّب بنفسك!',
          en: 'Demo (3/3): Removed "C" from Top; "B" is now Top. Your turn!',
        });
      }
    },
    1700
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack(['A', 'B']);
      setBlockedIdx(null);
    });
  };

  const handlePush = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const raw = (customVal !== undefined ? String(customVal) : inputVal).trim() || 'Item';
    setStack((prev) => [...prev, raw]);
    setBlockedIdx(null);
    if (!silentGoal) {
      topOpRef.current = true;
      checkGoal(blockedRef.current, topOpRef.current);
    }
    setNotice({
      type: 'success',
      ar: `أُضيف "${raw}" فوق القمة! أصبح الآن العنصر الوحيد القابل للوصول.`,
      en: `Pushed "${raw}" onto Top! It is now the only directly accessible item.`,
    });
    if (customVal === undefined && raw.length === 1 && raw >= 'A' && raw < 'Z') {
      setInputVal(String.fromCharCode(raw.charCodeAt(0) + 1));
    }
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length === 0) {
      setNotice({
        type: 'error',
        ar: 'المكدس فارغ حالياً — لا يوجد عنصر في القمة.',
        en: 'Stack is empty — nothing at Top to remove.',
      });
      return;
    }
    const popped = stack[stack.length - 1];
    setStack((prev) => prev.slice(0, -1));
    setBlockedIdx(null);
    if (!silentGoal) {
      topOpRef.current = true;
      checkGoal(blockedRef.current, topOpRef.current);
    }
    setNotice({
      type: 'info',
      ar: `أُزيل العنصر العلوي "${popped}" من القمة (Top).`,
      en: `Popped Top element "${popped}".`,
    });
  };

  const handleSlotClick = (idx, isTop, { silentGoal = false } = {}) => {
    demo.stop();
    if (isTop) {
      setBlockedIdx(null);
      setNotice({
        type: 'success',
        ar: `هذا هو العنصر العلوي "${stack[idx]}" (Top) — الوحيد المتاح للوصول المباشر!`,
        en: `This is "${stack[idx]}" at Top — the only directly accessible item!`,
      });
      return;
    }
    setBlockedIdx(idx);
    if (!silentGoal) {
      blockedRef.current = true;
      checkGoal(blockedRef.current, topOpRef.current);
    }
    setNotice({
      type: 'warning',
      ar: `ممنوع الوصول المباشر إلى "${stack[idx]}"! في الـ Stack يجب التعامل مع القمة فقط.`,
      en: `Blocked! Cannot access "${stack[idx]}" directly — Stacks only allow access at Top.`,
    });
    schedule(() => setBlockedIdx((cur) => (cur === idx ? null : cur)), 650, 'blocked');
  };

  const handleReset = () => {
    demo.stop();
    setStack(['A', 'B']);
    setInputVal('C');
    setBlockedIdx(null);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة الضبط: ["A", "B"]. جرّب النقر على "A" أو الإضافة عند القمة.',
      en: 'Reset to ["A", "B"]. Click "A" or push/pop at Top.',
    });
  };

  useSimoVizController(
    'concept-intro',
    ['push', 'pop', 'click_locked', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') handlePush(action.value, { silentGoal });
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'click_locked') {
        const lockedIdx = stack.length > 1 ? 0 : -1;
        if (lockedIdx >= 0) handleSlotClick(lockedIdx, false, { silentGoal });
      } else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  const itemsFromTop = [...stack].map((val, idx) => ({ val, idx })).reverse();

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={isAr ? 'وصول مقيد من القمة فقط' : 'TOP-ONLY ACCESS'}
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div
          style={{
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            fontSize: '0.74rem',
            color: 'var(--ink-muted)',
            fontWeight: 600,
          }}
        >
          <span className="badge badge--mono badge--push">
            <ArrowDown size={11} /> {isAr ? 'دخول من القمة' : 'Enter Top'}
          </span>
          <span className="top-gate-pill">
            {isAr ? 'بوابة القمة (TOP GATE)' : 'TOP GATE'}
          </span>
          <span className="badge badge--mono badge--pop">
            <ArrowUp size={11} /> {isAr ? 'خروج من القمة' : 'Exit Top'}
          </span>
        </div>

        <div data-simo-target="stack-chamber" className={`stack-chamber ${stack.length === 0 ? 'is-empty' : ''}`} style={{ minHeight: 165 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {itemsFromTop.map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              const isBlocked = blockedIdx === idx;
              return (
                <motion.button
                  key={`intro-${idx}-${val}`}
                  type="button"
                  layout
                  initial={{ opacity: 0, y: -42, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -46, scale: 0.85 }}
                  transition={{ duration: 0.28 }}
                  onClick={() => handleSlotClick(idx, isTop)}
                  className={`stack-slot ${isTop ? 'is-top' : ''} ${isBlocked ? 'is-blocked-shake' : ''}`}
                  style={{ width: '100%', cursor: 'pointer', opacity: isTop ? 1 : 0.86 }}
                >
                  <span className="font-mono" style={{ fontSize: '0.76rem', opacity: 0.72 }}>
                    {isTop ? 'OPEN' : <Lock size={13} />}
                  </span>
                  <strong className="font-mono" style={{ fontSize: '0.98rem' }}>
                    {val}
                  </strong>
                  {isTop ? (
                    <span className="badge badge--mono badge--predict">TOP</span>
                  ) : (
                    <span className="badge badge--mono" style={{ fontSize: '0.64rem' }}>
                      {isAr ? 'مقفل' : 'LOCKED'}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </AnimatePresence>

          {stack.length === 0 && (
            <div className="empty-state" style={{ padding: 12 }}>
              <Layers size={24} style={{ color: 'var(--ink-muted)' }} />
              <p style={{ margin: 0 }}>{isAr ? 'المكدس فارغ' : 'Stack is empty'}</p>
            </div>
          )}
        </div>

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
          <input
            type="text"
            maxLength={8}
            className="input-field input-field--mono"
            style={{ width: 72, padding: '5px 8px' }}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handlePush();
              }
            }}
            placeholder={isAr ? 'قيمة' : 'val'}
            aria-label={isAr ? 'قيمة للإضافة' : 'Value to push'}
          />
          <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
            <ArrowDown size={13} />
            <bdi dir="ltr" className="font-mono">push</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
            <ArrowUp size={13} />
            <bdi dir="ltr" className="font-mono">pop</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset} aria-label={isAr ? 'إعادة' : 'Reset'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   2. Lesson 02 — LifoReversalLab (In Order vs Out Order + Exact Reverse Proof)
   ============================================================================ */
export function LifoReversalLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [stack, setStack] = useState([]);
  const [inOrder, setInOrder] = useState([]);
  const [outOrder, setOutOrder] = useState([]);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'أضف عناصر مثل A ثم B ثم C، وبعدها اضغط pop() لتشاهد خروجها بالعكس تماماً.',
    en: 'Push items like A, B, C, then press pop() to watch them exit in exact reverse order.',
  });

  const goalFiredRef = useRef(false);

  const checkGoal = (inLen, outLen) => {
    if (inLen >= 2 && outLen >= 2 && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    6,
    (step) => {
      if (step === 1) {
        setStack(['A']);
        setInOrder(['A']);
        setOutOrder([]);
        setNotice({ type: 'info', ar: 'عرض (1/6): دخول A أولاً (في القاع).', en: 'Demo (1/6): Pushed A first (bottom).' });
      } else if (step === 2) {
        setStack(['A', 'B']);
        setInOrder(['A', 'B']);
        setNotice({ type: 'info', ar: 'عرض (2/6): دخول B فوق A.', en: 'Demo (2/6): Pushed B on top of A.' });
      } else if (step === 3) {
        setStack(['A', 'B', 'C']);
        setInOrder(['A', 'B', 'C']);
        setNotice({ type: 'success', ar: 'عرض (3/6): دخول C أخيراً — أصبح هو القمة!', en: 'Demo (3/6): Pushed C last — it sits on Top!' });
      } else if (step === 4) {
        setStack(['A', 'B']);
        setOutOrder(['C']);
        setNotice({ type: 'warning', ar: 'عرض (4/6): أول pop() أخرجت C (آخر من دخل!).', en: 'Demo (4/6): First pop() returned C (Last-In!).' });
      } else if (step === 5) {
        setStack(['A']);
        setOutOrder(['C', 'B']);
        setNotice({ type: 'warning', ar: 'عرض (5/6): ثاني pop() أخرجت B.', en: 'Demo (5/6): Second pop() returned B.' });
      } else if (step === 6) {
        setStack([]);
        setOutOrder(['C', 'B', 'A']);
        setNotice({
          type: 'success',
          ar: 'عرض (6/6): آخر pop() أخرجت A! لاحظ انعكاس الترتيب: [A, B, C] → [C, B, A].',
          en: 'Demo (6/6): Final pop() returned A! Exact reversal: [A, B, C] → [C, B, A].',
        });
      }
    },
    1350
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack([]);
      setInOrder([]);
      setOutOrder([]);
    });
  };

  const pushItem = (item, { silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length >= 6) {
      setNotice({
        type: 'warning',
        ar: 'للحفاظ على وضوح العرض، جرّب pop() لإخراج عنصر قبل إضافة المزيد.',
        en: 'Try popping an item to keep the stack easy to read.',
      });
      return;
    }
    const nextInLen = inOrder.length + 1;
    setStack((prev) => [...prev, item]);
    setInOrder((prev) => [...prev, item]);
    if (!silentGoal) {
      checkGoal(nextInLen, outOrder.length);
    }
    setNotice({
      type: 'success',
      ar: `دخل "${item}" إلى القمة — سيكون هو أول من يخرج عند pop().`,
      en: `Pushed "${item}" onto Top — it will be the next item out.`,
    });
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length === 0) {
      setNotice({
        type: 'error',
        ar: 'المكدس فارغ! أضف عنصراً من الأزرار أعلاه.',
        en: 'Stack is empty! Push an item using the chips above.',
      });
      return;
    }
    const popped = stack[stack.length - 1];
    const nextOutLen = outOrder.length + 1;
    setStack((prev) => prev.slice(0, -1));
    setOutOrder((prev) => [...prev, popped]);
    if (!silentGoal) {
      checkGoal(inOrder.length, nextOutLen);
    }
    setNotice({
      type: 'info',
      ar: `خرج "${popped}" (آخر عنصر كان في القمة وفق قاعدة LIFO).`,
      en: `Popped "${popped}" (most recently pushed item per LIFO).`,
    });
  };

  const handleReset = () => {
    demo.stop();
    setStack([]);
    setInOrder([]);
    setOutOrder([]);
    setNotice({
      type: 'info',
      ar: 'تم التفريغ. ابدأ بدفع A أو B أو C أو D.',
      en: 'Cleared. Start pushing A, B, C, or D.',
    });
  };

  useSimoVizController(
    'concept-lifo',
    ['push', 'pop', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') pushItem(action.value ?? 'A', { silentGoal });
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  const isExactReverse =
    inOrder.length >= 2 &&
    outOrder.length === inOrder.length &&
    outOrder.every((v, i) => v === inOrder[inOrder.length - 1 - i]);

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge="LIFO: LAST-IN, FIRST-OUT"
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div data-simo-target="controls" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {['A', 'B', 'C', 'D'].map((ch) => (
            <button key={ch} type="button" className="btn btn--sm btn--push" onClick={() => pushItem(ch)}>
              <ArrowDown size={12} />
              <bdi dir="ltr" className="font-mono">push({ch})</bdi>
            </button>
          ))}
          <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
            <ArrowUp size={13} />
            <bdi dir="ltr" className="font-mono">pop()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset} aria-label={isAr ? 'إعادة' : 'Reset'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div className={`stack-chamber ${stack.length === 0 ? 'is-empty' : ''}`} style={{ minHeight: 150 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {[...stack].map((val, idx) => ({ val, idx })).reverse().map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              return (
                <motion.div
                  key={`lifo-${idx}-${val}`}
                  layout
                  initial={{ opacity: 0, y: -38 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -42, x: 26 }}
                  transition={{ duration: 0.25 }}
                  className={`stack-slot ${isTop ? 'is-top' : ''}`}
                >
                  <strong className="font-mono">{val}</strong>
                  {isTop && <span className="badge badge--mono badge--predict">TOP</span>}
                </motion.div>
              );
            })}
          </AnimatePresence>
          {stack.length === 0 && (
            <span style={{ color: 'var(--ink-muted)', fontSize: '0.82rem', textAlign: 'center' }}>
              {isAr ? 'المكدس فارغ' : 'Stack is empty'}
            </span>
          )}
        </div>

        <div data-simo-target="lifo-orders" className="lifo-order-strip" dir="ltr" style={{ position: 'relative' }}>
          <div className="lifo-order-box">
            <span className="lifo-order-label">{isAr ? 'ترتيب الدخول (In)' : 'In Order'}</span>
            <div className="lifo-chips">
              {inOrder.length === 0 ? (
                <span className="ram-addr">—</span>
              ) : (
                inOrder.map((v, i) => (
                  <span key={`in-${i}`} className="badge badge--mono badge--push">
                    {v}
                  </span>
                ))
              )}
            </div>
          </div>
          <div className="lifo-order-box">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span className="lifo-order-label">{isAr ? 'ترتيب الخروج (Out)' : 'Out Order'}</span>
              {isExactReverse && (
                <span className="badge badge--mono badge--push" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                  <CheckCircle2 size={10} />
                  <span>{isAr ? 'انعكاس تام ✓' : 'LIFO Reversed!'}</span>
                </span>
              )}
            </div>
            <div className="lifo-chips">
              {outOrder.length === 0 ? (
                <span className="ram-addr">—</span>
              ) : (
                outOrder.map((v, i) => (
                  <span key={`out-${i}`} className="badge badge--mono badge--pop">
                    {v}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   3. Lesson 03 — PushConceptLab (Focused push(x) animation, size & O(1))
   ============================================================================ */
export function PushConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const [stack, setStack] = useState([10]);
  const [nextVal, setNextVal] = useState('20');
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'العنصر 10 مستقر في القاع. اضغط push لإضافة عناصر جديدة فوقه دون تحريكه.',
    en: 'Item 10 sits untouched at the bottom. Press push to stack new items above it.',
  });

  const manualPushesRef = useRef(0);
  const goalFiredRef = useRef(false);

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setStack([10, 20]);
        setNotice({
          type: 'success',
          ar: 'عرض (1/3): push(20) ← أصبح Top = 20 و size = 2. العنصر 10 لم يتحرك!',
          en: 'Demo (1/3): push(20) → Top = 20, size = 2. Item 10 stayed still!',
        });
      } else if (step === 2) {
        setStack([10, 20, 30]);
        setNotice({
          type: 'success',
          ar: 'عرض (2/3): push(30) ← أصبح Top = 30 و size = 3.',
          en: 'Demo (2/3): push(30) → Top = 30, size = 3.',
        });
      } else if (step === 3) {
        setStack([10, 20, 30, 40]);
        setNotice({
          type: 'info',
          ar: 'عرض (3/3): push(40) ← دائماً خطوة واحدة O(1) بغض النظر عن الطول!',
          en: 'Demo (3/3): push(40) → always 1 constant step O(1)!',
        });
      }
    },
    1400
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack([10]);
    });
  };

  const handlePush = (customVal, { silentGoal = false } = {}) => {
    demo.stop();
    const raw = (customVal !== undefined ? String(customVal) : nextVal).trim();
    if (!raw) return;
    const val = /^-?\d+$/.test(raw) ? Number(raw) : raw;
    if (stack.length >= 6) {
      setNotice({
        type: 'warning',
        ar: 'وصل العرض للحد المرئي (6 عناصر) — اضغط إعادة للبدء من جديد.',
        en: 'Visual stack limit reached (6 items) — press Reset to try again.',
      });
      return;
    }
    const nextStack = [...stack, val];
    setStack(nextStack);
    if (!silentGoal) {
      manualPushesRef.current += 1;
      if (manualPushesRef.current >= 2 && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
    }
    if (customVal === undefined && /^-?\d+$/.test(raw)) {
      setNextVal(String(Number(raw) + 10));
    }
    setNotice({
      type: 'success',
      ar: `تم تنفيذ push(${val}): القمة الآن ${val} والحجم size = ${nextStack.length} (العناصر السابقة لم تتحرك).`,
      en: `Executed push(${val}): Top is now ${val}, size = ${nextStack.length} (zero shifting).`,
    });
  };

  const handleReset = () => {
    demo.stop();
    setStack([10]);
    setNextVal('20');
    setNotice({
      type: 'info',
      ar: 'إعادة ضبط: [10]. جرّب إضافة قيم من اختيارك.',
      en: 'Reset to [10]. Try pushing your own values.',
    });
  };

  useSimoVizController(
    'concept-push',
    ['push', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') handlePush(action.value, { silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  const topVal = stack[stack.length - 1];

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge="PUSH(x) • O(1)"
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="badge badge--mono badge--predict">Top = {topVal}</span>
          <span className="badge badge--mono">size = {stack.length}</span>
          <span className="badge badge--mono badge--push">O(1)</span>
        </div>

        <div data-simo-target="stack-chamber" className="stack-chamber" style={{ minHeight: 165 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {[...stack].map((val, idx) => ({ val, idx })).reverse().map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              return (
                <motion.div
                  key={`pushc-${idx}-${String(val)}`}
                  layout
                  initial={{ opacity: 0, y: -56, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className={`stack-slot ${isTop ? 'is-top is-pushed' : ''}`}
                >
                  <span className="ram-addr">#{idx + 1}</span>
                  <strong className="font-mono" style={{ fontSize: '0.96rem' }}>
                    {String(val)}
                  </strong>
                  {isTop ? (
                    <span className="badge badge--mono badge--predict">NEW TOP</span>
                  ) : (
                    <span className="ram-addr">{isAr ? 'ثابت' : 'STILL'}</span>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
          <input
            type="text"
            className="input-field input-field--mono"
            style={{ width: 78, padding: '5px 8px' }}
            value={nextVal}
            onChange={(e) => setNextVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handlePush();
              }
            }}
            aria-label={isAr ? 'قيمة push' : 'Value to push'}
          />
          <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
            <ArrowDown size={14} />
            <bdi dir="ltr" className="font-mono">push({nextVal || 'x'})</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset} aria-label={isAr ? 'إعادة' : 'Reset'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. Lesson 04 — PopConceptLab (Focused pop() + Returned Values Tray)
   ============================================================================ */
export function PopConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const INITIAL = [10, 20, 30, 40];
  const [stack, setStack] = useState(INITIAL);
  const [returned, setReturned] = useState([]);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'اضغط pop() لترى إزالة العنصر العلوي وانتقاله إلى سلة القيم المُعادة.',
    en: 'Press pop() to remove the Top item and collect it in the Returned Values tray.',
  });

  const manualPopsRef = useRef(0);
  const goalFiredRef = useRef(false);

  const demo = useDemoScript(
    2,
    (step) => {
      if (step === 1) {
        setStack([10, 20, 30]);
        setReturned([40]);
        setNotice({
          type: 'info',
          ar: 'عرض (1/2): pop() أخرجت 40 وأرجعتها؛ أصبح 30 هو القمة الجديدة!',
          en: 'Demo (1/2): pop() removed & returned 40; 30 is now Top!',
        });
      } else if (step === 2) {
        setStack([10, 20]);
        setReturned([40, 30]);
        setNotice({
          type: 'success',
          ar: 'عرض (2/2): pop() أخرجت 30؛ بقي [10, 20] و size = 2. جرّب بنفسك!',
          en: 'Demo (2/2): pop() returned 30; [10, 20] remain (size = 2). Your turn!',
        });
      }
    },
    1500
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack(INITIAL);
      setReturned([]);
    });
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length === 0) {
      setNotice({
        type: 'error',
        ar: 'المكدس فارغ! اضغط "إعادة التعبئة" لتجربة pop() مجدداً.',
        en: 'Stack is empty! Click Refill to test pop() again.',
      });
      return;
    }
    const popped = stack[stack.length - 1];
    const nextStack = stack.slice(0, -1);
    setStack(nextStack);
    setReturned((prev) => [...prev, popped]);
    if (!silentGoal) {
      manualPopsRef.current += 1;
      if (manualPopsRef.current >= 2 && !goalFiredRef.current) {
        goalFiredRef.current = true;
        onGoalComplete?.();
      }
    }
    setNotice({
      type: 'info',
      ar:
        nextStack.length > 0
          ? `أُرجعت القيمة ${popped} — القمة الجديدة هي ${nextStack[nextStack.length - 1]} (size = ${nextStack.length}).`
          : `أُرجعت آخر قيمة ${popped} — أصبح المكدس فارغاً الآن!`,
      en:
        nextStack.length > 0
          ? `Returned ${popped} — new Top is ${nextStack[nextStack.length - 1]} (size = ${nextStack.length}).`
          : `Returned final item ${popped} — Stack is now empty!`,
    });
  };

  const handleRefill = () => {
    demo.stop();
    setStack(INITIAL);
    setReturned([]);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة تعبئة المكدس بالقيم [10, 20, 30, 40].',
      en: 'Refilled Stack with [10, 20, 30, 40].',
    });
  };

  useSimoVizController(
    'concept-pop',
    ['pop', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleRefill();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge="POP() • O(1)"
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="badge badge--mono badge--predict">
            Top = {stack.length > 0 ? stack[stack.length - 1] : 'None'}
          </span>
          <span className="badge badge--mono">size = {stack.length}</span>
        </div>

        <div className={`stack-chamber ${stack.length === 0 ? 'is-empty' : ''}`} style={{ minHeight: 160 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {[...stack].map((val, idx) => ({ val, idx })).reverse().map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              return (
                <motion.div
                  key={`popc-${idx}-${val}`}
                  layout
                  initial={{ opacity: 0, y: -28 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -62, x: 40, scale: 0.85 }}
                  transition={{ duration: 0.3 }}
                  className={`stack-slot ${isTop ? 'is-top' : ''}`}
                >
                  <span className="ram-addr">#{idx + 1}</span>
                  <strong className="font-mono" style={{ fontSize: '0.96rem' }}>
                    {val}
                  </strong>
                  {isTop ? (
                    <span className="badge badge--mono badge--pop">TOP</span>
                  ) : (
                    <span style={{ minWidth: 36 }} />
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
          {stack.length === 0 && (
            <span style={{ color: 'var(--ink-muted)', fontSize: '0.82rem', textAlign: 'center' }}>
              {isAr ? 'المكدس فارغ' : 'Stack is empty'}
            </span>
          )}
        </div>

        <div data-simo-target="returned-tray" className="returned-tray" dir="ltr">
          <span className="lifo-order-label">
            {isAr ? 'القيم المُعادة (Returned)' : 'Returned Values'}
          </span>
          <div className="lifo-chips">
            {returned.length === 0 ? (
              <span className="ram-addr">—</span>
            ) : (
              returned.map((v, i) => (
                <span key={`ret-${i}`} className="badge badge--mono badge--pop">
                  {v}
                </span>
              ))
            )}
          </div>
        </div>

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
            <ArrowUp size={14} />
            <bdi dir="ltr" className="font-mono">pop()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleRefill}>
            <RotateCcw size={13} />
            <span>{isAr ? 'إعادة التعبئة' : 'Refill'}</span>
          </button>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   5. Lesson 05 — PeekIsEmptyLab (Read-Only peek() & is_empty() vs pop())
   ============================================================================ */
export function PeekIsEmptyLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const INITIAL = [15, 25, 35];
  const [stack, setStack] = useState(INITIAL);
  const [lastPeek, setLastPeek] = useState('—');
  const [peekPulse, setPeekPulse] = useState(false);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'قارن بين peek() (تقرأ فقط ولا تغير size) وبين pop() (تقرأ وتحذف).',
    en: 'Compare peek() (read-only, size unchanged) against pop() (removes Top).',
  });

  const didPeekRef = useRef(false);
  const didOtherRef = useRef(false);
  const goalFiredRef = useRef(false);
  const { schedule } = useTimeoutManager();

  const checkGoal = () => {
    if (didPeekRef.current && didOtherRef.current && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    3,
    (step) => {
      if (step === 1) {
        setNotice({
          type: 'info',
          ar: 'عرض (1/3): is_empty() → False لأن size = 3 (آمن للقراءة والحذف).',
          en: 'Demo (1/3): is_empty() → False because size = 3.',
        });
      } else if (step === 2) {
        setPeekPulse(true);
        setLastPeek('35');
        setNotice({
          type: 'success',
          ar: 'عرض (2/3): peek() → قرأت 35 وبقي الحجم size = 3 كما هو تماماً!',
          en: 'Demo (2/3): peek() → returned 35 while size stayed 3!',
        });
        schedule(() => setPeekPulse(false), 700, 'peek-pulse');
      } else if (step === 3) {
        setStack([15, 25]);
        setNotice({
          type: 'warning',
          ar: 'عرض (3/3): pop() → أخرجت 35 ونقص الحجم إلى size = 2. هذا هو الفرق!',
          en: 'Demo (3/3): pop() → removed 35 and reduced size to 2!',
        });
      }
    },
    1600
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack(INITIAL);
      setLastPeek('—');
    });
  };

  const handlePeek = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (!silentGoal) {
      didPeekRef.current = true;
      checkGoal();
    }
    if (stack.length === 0) {
      setNotice({
        type: 'error',
        ar: 'المكدس فارغ! is_empty() == True، لا يوجد عنصر لقراءته.',
        en: 'Stack is empty! is_empty() == True, nothing to peek.',
      });
      return;
    }
    const top = stack[stack.length - 1];
    setLastPeek(String(top));
    setPeekPulse(true);
    schedule(() => setPeekPulse(false), 650, 'peek-pulse');
    setNotice({
      type: 'success',
      ar: `peek() → ${top}: قراءة فقط! الحجم بقي size = ${stack.length}.`,
      en: `peek() → ${top}: read-only! size stayed ${stack.length}.`,
    });
  };

  const handleIsEmpty = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (!silentGoal) {
      didOtherRef.current = true;
      checkGoal();
    }
    const empty = stack.length === 0;
    setNotice({
      type: 'info',
      ar: `is_empty() → ${empty ? 'True (المكدس فارغ)' : `False (فيه ${stack.length} عناصر)`}.`,
      en: `is_empty() → ${empty ? 'True (empty)' : `False (${stack.length} items)`}.`,
    });
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (!silentGoal) {
      didOtherRef.current = true;
      checkGoal();
    }
    if (stack.length === 0) {
      setNotice({
        type: 'error',
        ar: 'لا يمكن الحذف — المكدس فارغ! لهذا نفحص is_empty() أولاً.',
        en: 'Cannot pop — Stack is empty! Always check is_empty() first.',
      });
      return;
    }
    const popped = stack[stack.length - 1];
    const next = stack.slice(0, -1);
    setStack(next);
    setNotice({
      type: 'warning',
      ar: `pop() أخرجت ${popped} — تقلّص الحجم من ${stack.length} إلى ${next.length}.`,
      en: `pop() removed ${popped} — size dropped from ${stack.length} to ${next.length}.`,
    });
  };

  const handleRefill = () => {
    demo.stop();
    setStack(INITIAL);
    setLastPeek('—');
    setNotice({
      type: 'info',
      ar: 'تمت إعادة التعبئة: [15, 25, 35].',
      en: 'Refilled Stack to [15, 25, 35].',
    });
  };

  useSimoVizController(
    'concept-peek',
    ['peek', 'is_empty', 'pop', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'peek') handlePeek({ silentGoal });
      else if (action.type === 'is_empty') handleIsEmpty({ silentGoal });
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleRefill();
    }
  );

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge="PEEK() & IS_EMPTY()"
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div data-simo-target="peek-metrics" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="badge badge--mono">size = {stack.length}</span>
          <span className={`badge badge--mono ${stack.length === 0 ? 'badge--error' : 'badge--check'}`}>
            is_empty() = {stack.length === 0 ? 'True' : 'False'}
          </span>
          <span className="badge badge--mono badge--peek">Last peek = {lastPeek}</span>
        </div>

        <div className={`stack-chamber ${stack.length === 0 ? 'is-empty' : ''}`} style={{ minHeight: 150 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {[...stack].map((val, idx) => ({ val, idx })).reverse().map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              return (
                <motion.div
                  key={`peekc-${idx}-${val}`}
                  layout
                  animate={isTop && peekPulse ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                  exit={{ opacity: 0, y: -42, scale: 0.85 }}
                  transition={{ duration: 0.28 }}
                  className={`stack-slot ${isTop ? 'is-top' : ''} ${isTop && peekPulse ? 'is-peeked' : ''}`}
                >
                  <span className="ram-addr">#{idx + 1}</span>
                  <strong className="font-mono" style={{ fontSize: '0.96rem' }}>
                    {val}
                  </strong>
                  {isTop ? (
                    <span className="badge badge--mono badge--peek">
                      {peekPulse ? 'READING' : 'TOP'}
                    </span>
                  ) : (
                    <span style={{ minWidth: 36 }} />
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
          {stack.length === 0 && (
            <span style={{ color: 'var(--ink-muted)', fontSize: '0.82rem', textAlign: 'center' }}>
              {isAr ? 'المكدس فارغ' : 'Stack is empty'}
            </span>
          )}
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
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleRefill} aria-label={isAr ? 'إعادة' : 'Refill'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   6. Lesson 06 — EdgeCasesConceptLab (Pure Conceptual Bounded Stack, NO hex)
   ============================================================================ */
export function EdgeCasesConceptLab({ lang = 'ar', onGoalComplete }) {
  const isAr = lang === 'ar';
  const CAPACITY = 4;
  const [stack, setStack] = useState([10, 20, 30]);
  const [nextNum, setNextNum] = useState(40);
  const [hitOverflow, setHitOverflow] = useState(false);
  const [hitUnderflow, setHitUnderflow] = useState(false);
  const [notice, setNotice] = useState({
    type: 'info',
    ar: 'السعة القصوى 4 خانات (3 ممتلئة). جرّب الوصول إلى Overflow ثم التفريغ للوصول إلى Underflow.',
    en: 'Capacity is 4 slots (3 filled). Try triggering both Overflow and Underflow!',
  });

  const overflowRef = useRef(false);
  const underflowRef = useRef(false);
  const goalFiredRef = useRef(false);

  const checkGoal = () => {
    if (overflowRef.current && underflowRef.current && !goalFiredRef.current) {
      goalFiredRef.current = true;
      onGoalComplete?.();
    }
  };

  const demo = useDemoScript(
    4,
    (step) => {
      if (step === 1) {
        setStack([10, 20, 30, 40]);
        setNotice({ type: 'info', ar: 'عرض (1/4): امتلأت الخانة 4/4.', en: 'Demo (1/4): Filled slot 4 of 4.' });
      } else if (step === 2) {
        setNotice({
          type: 'error',
          ar: 'عرض (2/4): Stack Overflow! حاولنا push(50) والمكدس ممتلئ تماماً.',
          en: 'Demo (2/4): Stack Overflow! Tried push(50) on a full stack.',
        });
      } else if (step === 3) {
        setStack([]);
        setNotice({ type: 'info', ar: 'عرض (3/4): فرّغنا جميع الخانات (0/4).', en: 'Demo (3/4): Emptied all slots (0/4).' });
      } else if (step === 4) {
        setNotice({
          type: 'error',
          ar: 'عرض (4/4): Stack Underflow! حاولنا pop() والمكدس فارغ تماماً. الآن جرّب بنفسك!',
          en: 'Demo (4/4): Stack Underflow! Tried pop() on an empty stack. Your turn!',
        });
      }
    },
    1300
  );

  const toggleDemo = () => {
    demo.toggle(() => {
      setStack([10, 20, 30]);
    });
  };

  const handlePush = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length >= CAPACITY) {
      if (!silentGoal) {
        setHitOverflow(true);
        overflowRef.current = true;
        checkGoal();
      }
      setNotice({
        type: 'error',
        ar: `Stack Overflow! الخانات الأربع ممتلئة (${CAPACITY}/${CAPACITY}) ولا يمكن إضافة ${nextNum}.`,
        en: `Stack Overflow! All ${CAPACITY} slots are full — cannot push ${nextNum}.`,
      });
      return;
    }
    setStack((prev) => [...prev, nextNum]);
    setNextNum((n) => n + 10);
    setNotice({
      type: 'success',
      ar: `تمت إضافة ${nextNum} (${stack.length + 1}/${CAPACITY}).`,
      en: `Pushed ${nextNum} (${stack.length + 1}/${CAPACITY}).`,
    });
  };

  const handlePop = ({ silentGoal = false } = {}) => {
    demo.stop();
    if (stack.length === 0) {
      if (!silentGoal) {
        setHitUnderflow(true);
        underflowRef.current = true;
        checkGoal();
      }
      setNotice({
        type: 'error',
        ar: 'Stack Underflow! المكدس فارغ (0/4) ولا يوجد أي عنصر لحذفه.',
        en: 'Stack Underflow! Stack is empty (0/4) — nothing left to pop.',
      });
      return;
    }
    const popped = stack[stack.length - 1];
    setStack((prev) => prev.slice(0, -1));
    setNotice({
      type: 'info',
      ar: `تم إخراج ${popped} (${stack.length - 1}/${CAPACITY}).`,
      en: `Popped ${popped} (${stack.length - 1}/${CAPACITY}).`,
    });
  };

  const handleReset = () => {
    demo.stop();
    setStack([10, 20, 30]);
    setNextNum(40);
    setNotice({
      type: 'info',
      ar: 'تمت إعادة الضبط: 3 / 4 خانات ممتلئة.',
      en: 'Reset: 3 / 4 slots filled.',
    });
  };

  useSimoVizController(
    'concept-edge',
    ['push', 'pop', 'demo', 'reset'],
    (action) => {
      const silentGoal = Boolean(action.bySimo);
      if (action.type === 'push') handlePush({ silentGoal });
      else if (action.type === 'pop') handlePop({ silentGoal });
      else if (action.type === 'demo') toggleDemo();
      else if (action.type === 'reset') handleReset();
    }
  );

  const visualSlots = [3, 2, 1, 0];

  return (
    <div className="viz-stage-wrap" data-simo-target="viz-stage">
      <DemoControlBar
        badge={`BOUNDED STACK (${stack.length} / ${CAPACITY})`}
        isPlaying={demo.isPlaying}
        currentStep={demo.currentStep}
        totalSteps={demo.totalSteps}
        onToggleDemo={toggleDemo}
        lang={lang}
      />

      <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
        <div data-simo-target="edge-checklist" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className={`badge badge--mono ${hitOverflow ? 'badge--push' : ''}`}>
            {hitOverflow ? '✓' : '○'} Stack Overflow
          </span>
          <span className={`badge badge--mono ${hitUnderflow ? 'badge--push' : ''}`}>
            {hitUnderflow ? '✓' : '○'} Stack Underflow
          </span>
        </div>

        <div className="stack-chamber" style={{ minHeight: 190 }}>
          {visualSlots.map((idx) => {
            const filled = idx < stack.length;
            const isTop = idx === stack.length - 1;
            return (
              <div
                key={`slot-${idx}`}
                className={`stack-slot ${isTop ? 'is-top' : ''}`}
                style={{
                  borderStyle: filled ? 'solid' : 'dashed',
                  opacity: filled ? 1 : 0.6,
                  background: filled ? undefined : 'transparent',
                }}
              >
                <span className="ram-addr">{isAr ? `خانة ${idx + 1}` : `Slot ${idx + 1}`}</span>
                <strong className="font-mono" style={{ fontSize: '0.95rem' }}>
                  {filled ? stack[idx] : '—'}
                </strong>
                {isTop ? (
                  <span className="badge badge--mono badge--predict">TOP</span>
                ) : (
                  <span className="ram-addr">{filled ? (isAr ? 'ممتلئ' : 'USED') : (isAr ? 'فارغ' : 'EMPTY')}</span>
                )}
              </div>
            );
          })}
        </div>

        <div data-simo-target="controls" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn--sm btn--push" onClick={handlePush}>
            <ArrowDown size={14} />
            <bdi dir="ltr" className="font-mono">push({nextNum})</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--pop" onClick={handlePop}>
            <ArrowUp size={14} />
            <bdi dir="ltr" className="font-mono">pop()</bdi>
          </button>
          <button type="button" className="btn btn--sm btn--subtle" onClick={handleReset} aria-label={isAr ? 'إعادة' : 'Reset'}>
            <RotateCcw size={13} />
          </button>
        </div>

        <div className={`alert-box alert-box--${notice.type}`} style={{ width: '100%' }}>
          {notice.type === 'error' && <AlertTriangle size={15} />}
          <span style={{ fontSize: '0.82rem' }}>{isAr ? notice.ar : notice.en}</span>
        </div>
      </div>
    </div>
  );
}
