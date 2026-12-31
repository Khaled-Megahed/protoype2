import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Layers,
} from 'lucide-react';

import { formatPythonValue } from '../utils/formatters';

function getOperationMeta(event, lang, stackLen = 0) {
  const isAr = lang === 'ar';
  if (!event) {
    if (stackLen > 0) {
      return {
        label: isAr ? 'جاهز للتجربة' : 'Ready',
        badge: isAr ? 'جاهز' : 'READY',
        tone: 'brand',
        detail: isAr
          ? `${stackLen} عناصر جاهزة في المكدس`
          : `${stackLen} items ready in Stack`,
      };
    }
    return {
      label: 'Initial State',
      badge: 'EMPTY',
      tone: 'default',
      detail: isAr ? 'المكدس فارغ قبل بدء التنفيذ' : 'Stack is empty before execution',
    };
  }
  if (event.error) {
    const isOverflow = /overflow/i.test(event.error);
    return {
      label: `${event.op}()`,
      badge: isOverflow ? 'OVERFLOW' : 'UNDERFLOW',
      tone: 'error',
      detail: event.error,
    };
  }
  switch (event.op) {
    case 'push':
      return {
        label: `push(${formatPythonValue(event.value)})`,
        badge: 'PUSH',
        tone: 'push',
        detail: isAr
          ? `إضافة ${formatPythonValue(event.value)} فوق القمة`
          : `Pushed ${formatPythonValue(event.value)} onto Top`,
      };
    case 'pop':
      return {
        label: `pop() -> ${formatPythonValue(event.result)}`,
        badge: 'POP',
        tone: 'pop',
        detail: isAr
          ? `حذف وإرجاع ${formatPythonValue(event.result)} من القمة`
          : `Popped ${formatPythonValue(event.result)} from Top`,
      };
    case 'peek':
      return {
        label: `peek() -> ${formatPythonValue(event.result)}`,
        badge: 'PEEK',
        tone: 'peek',
        detail: isAr
          ? `قراءة ${formatPythonValue(event.result)} دون حذف`
          : `Inspected ${formatPythonValue(event.result)} without removing`,
      };
    case 'is_empty':
      return {
        label: `is_empty() -> ${formatPythonValue(event.result)}`,
        badge: 'IS_EMPTY',
        tone: 'check',
        detail: event.result
          ? isAr
            ? 'المكدس فارغ (True)'
            : 'Stack is empty (True)'
          : isAr
          ? 'المكدس غير فارغ (False)'
          : 'Stack is not empty (False)',
      };
    default:
      return {
        label: event.op,
        badge: 'OP',
        tone: 'default',
        detail: '',
      };
  }
}

export function StackView({
  stack = [],
  currentEvent = null,
  currentStep = 0,
  totalSteps = 0,
  hasExecuted = false,
  lang = 'ar',
  animSpeed = 1,
  showSnapshotStrip = true,
}) {
  const isAr = lang === 'ar';
  const opMeta = getOperationMeta(currentEvent, lang, stack.length);
  const isPeekOp = currentEvent?.op === 'peek' && !currentEvent?.error;
  const isEmptyCheckOp = currentEvent?.op === 'is_empty';
  const isErrorOp = Boolean(currentEvent?.error);

  const transitionDuration = Math.min(1.8, Math.max(0.04, 0.5 / (animSpeed || 1)));
  const isCompactStack = stack.length > 8;
  const [showAllSlots, setShowAllSlots] = useState(false);
  const chamberRef = useRef(null);

  useEffect(() => {
    if (chamberRef.current) {
      chamberRef.current.scrollTop = 0;
    }
  }, [stack.length]);

  const shouldWindow = stack.length > 40 && !showAllSlots;
  const allFromTop = [...stack].map((val, idx) => ({ val, idx })).reverse();
  const itemsFromTop = shouldWindow ? allFromTop.slice(0, 30) : allFromTop;

  return (
    <div className="viz-stage-wrap">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={`badge badge--mono badge--${opMeta.tone}`}>
            {currentEvent?.op === 'push' && <ArrowDown size={13} />}
            {currentEvent?.op === 'pop' && !isErrorOp && <ArrowUp size={13} />}
            {currentEvent?.op === 'peek' && !isErrorOp && <Eye size={13} />}
            {currentEvent?.op === 'is_empty' && <CheckCircle2 size={13} />}
            {isErrorOp && <AlertTriangle size={13} />}
            {!currentEvent && <Layers size={13} />}
            <span>{opMeta.badge}</span>
          </span>
          <bdi dir="ltr" className="font-mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
            {opMeta.label}
          </bdi>
        </div>

        <span className="badge badge--mono">
          {isAr ? 'الخطوة' : 'Step'} {currentStep} / {totalSteps}
        </span>
      </div>

      <div className="viz-stage-canvas arabesque-stage">
        {isEmptyCheckOp && (
          <motion.div
            key={`empty-check-${currentStep}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: transitionDuration }}
            className="alert-box alert-box--info"
            style={{ width: '100%', maxWidth: 340, padding: '6px 10px' }}
          >
            <CheckCircle2 size={15} />
            <span>
              <bdi dir="ltr" className="code-token">
                is_empty()
              </bdi>{' '}
              →{' '}
              <bdi dir="ltr" className="font-mono" style={{ fontWeight: 700 }}>
                {currentEvent.result ? 'True' : 'False'}
              </bdi>
            </span>
          </motion.div>
        )}

        {isErrorOp && (
          <motion.div
            key={`err-banner-${currentStep}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: transitionDuration }}
            className="alert-box alert-box--error"
            style={{ width: '100%', maxWidth: 340, padding: '7px 10px' }}
          >
            <AlertTriangle size={15} />
            <span dir="ltr" className="font-mono" style={{ fontSize: '0.78rem' }}>
              {opMeta.detail}
            </span>
          </motion.div>
        )}

        <div className="stack-airlock">
          {currentEvent?.op === 'push' && !isErrorOp ? (
            <motion.div
              key={`push-air-${currentStep}-${String(currentEvent.value)}`}
              initial={{ opacity: 0, y: -22, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: transitionDuration * 0.8, ease: 'easeOut' }}
              className="badge badge--mono badge--push"
            >
              <ArrowDown size={13} />
              <bdi dir="ltr">push({formatPythonValue(currentEvent.value)})</bdi>
            </motion.div>
          ) : currentEvent?.op === 'pop' && !isErrorOp ? (
            <motion.div
              key={`pop-air-${currentStep}-${String(currentEvent.result)}`}
              initial={{ opacity: 0, y: 26, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: transitionDuration * 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="badge badge--mono badge--pop"
            >
              <ArrowUp size={13} />
              <bdi dir="ltr">pop() ← {formatPythonValue(currentEvent.result)}</bdi>
            </motion.div>
          ) : (
            <div
              style={{
                display: 'flex',
                gap: 16,
                fontSize: '0.74rem',
                color: 'var(--ink-muted)',
                fontWeight: 600,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ArrowDown size={13} style={{ color: 'var(--state-push)' }} />
                <bdi dir="ltr">push</bdi> ({isAr ? 'دخول من القمة' : 'Enter Top'})
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ArrowUp size={13} style={{ color: 'var(--state-pop)' }} />
                <bdi dir="ltr">pop</bdi> ({isAr ? 'خروج من القمة' : 'Exit Top'})
              </span>
            </div>
          )}
        </div>

        <div
          ref={chamberRef}
          data-simo-target="stack-chamber"
          className={`stack-chamber ${stack.length === 0 ? 'is-empty' : ''} ${
            isErrorOp ? 'is-error' : ''
          }`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {itemsFromTop.map(({ val, idx }) => {
              const isTop = idx === stack.length - 1;
              const isNewlyPushed =
                isTop && currentEvent?.op === 'push' && !isErrorOp;
              const isPeeked = isTop && isPeekOp;

              return (
                <motion.div
                  key={`stack-slot-${idx}-${String(val)}`}
                  layout
                  initial={{ opacity: 0, y: -28, scale: 0.92 }}
                  animate={
                    isPeeked
                      ? { opacity: 1, y: 0, scale: [1, 1.03, 1] }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={{ opacity: 0, y: -28, scale: 0.9 }}
                  transition={{ duration: transitionDuration, ease: [0.22, 1, 0.36, 1] }}
                  className={`stack-slot ${isCompactStack ? 'stack-slot--compact' : ''} ${
                    isTop ? 'is-top' : ''
                  } ${isNewlyPushed ? 'is-pushed' : ''} ${isPeeked ? 'is-peeked' : ''}`}
                >
                  <span
                    dir="ltr"
                    className="font-mono"
                    style={{ fontSize: '0.74rem', opacity: 0.78, minWidth: 28 }}
                  >
                    [{idx}]
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono"
                    style={{ fontSize: isCompactStack ? '0.86rem' : '0.96rem', fontWeight: 700 }}
                  >
                    {formatPythonValue(val)}
                  </span>
                  {isTop ? (
                    <span
                      className="badge badge--mono"
                      style={{
                        background: 'var(--accent-signal-fill)',
                        borderColor: 'var(--accent-signal-fill)',
                        color: 'var(--accent-signal-fg)',
                        fontSize: '0.67rem',
                      }}
                    >
                      {isPeeked ? 'TOP • PEEK' : 'TOP'}
                    </span>
                  ) : (
                    <span style={{ minWidth: 44 }} />
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>

          {stack.length > 40 && (
            <button
              type="button"
              className="chip-btn font-mono"
              style={{ marginTop: 4, alignSelf: 'center', fontSize: '0.72rem' }}
              onClick={() => setShowAllSlots((v) => !v)}
            >
              {showAllSlots
                ? isAr
                  ? 'عرض أعلى 30 عنصر'
                  : 'Top 30'
                : isAr
                ? `عرض الكل (${stack.length})`
                : `Show all (${stack.length})`}
            </button>
          )}

          {stack.length === 0 && (
            <div className="empty-state" style={{ padding: '14px' }}>
              <Layers size={28} style={{ color: 'var(--ink-muted)' }} />
              <h4>
                {hasExecuted
                  ? isAr
                    ? 'الـ Stack فارغ حالياً'
                    : 'Stack is currently empty'
                  : isAr
                  ? 'بانتظار تشغيل الكود'
                  : 'Waiting to run code'}
              </h4>
              <p>
                {hasExecuted
                  ? isAr
                    ? 'لا توجد عناصر داخل الـ Stack في هذه الخطوة.'
                    : 'No elements reside on the stack at this step.'
                  : isAr
                  ? 'اضغط تشغيل لتسجيل خطوات الكود ومشاهدتها هنا.'
                  : 'Click Run to trace code execution here.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {showSnapshotStrip && (
        <div className="viz-snapshot-strip">
          <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
            Stack (bottom → top):
          </span>
          <code style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
            [{stack.map(formatPythonValue).join(', ')}]
          </code>
        </div>
      )}
    </div>
  );
}
