import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { dispatchVizAction } from '../engine/simoVizBus';
import { SimoOwl } from './brand/SimoOwl';

const COACH_WIDTH = 248;
const COMPACT_MAX_WIDTH = 680;
const MARGIN = 12;
const GAP = 12;
const NON_STAGE_TARGETS = new Set(['simo-chat-fab', 'roadmap-active', 'roadmap-progress']);
const activeGuideIds = new Set();
let nextGuideInstanceId = 1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function overlapsAny(x, y, w, h, rects, pad = 2) {
  if (!rects || rects.length === 0) return false;
  const rLeft = x - pad;
  const rTop = y - pad;
  const rRight = x + w + pad;
  const rBottom = y + h + pad;
  return rects.some(
    (b) => rLeft < b.right && rRight > b.left && rTop < b.bottom && rBottom > b.top
  );
}

function collectAvoidRects(targetName) {
  if (NON_STAGE_TARGETS.has(targetName)) return [];
  const seen = new Set();
  const out = [];
  const nodes = document.querySelectorAll(
    '.unified-lab-bench, [data-simo-target="viz-stage"], .viz-stage-wrap, .lab-pane--right, [data-simo-target="code-editor"]'
  );
  nodes.forEach((node) => {
    if (seen.has(node)) return;
    seen.add(node);
    const r = node.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      out.push({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      });
    }
  });
  return out;
}

function computeCoachPlacement(
  targetRect,
  anchorRect,
  coachHeight,
  targetName = '',
  isAr = true,
  { isBenchTarget = false, avoidRects = [] } = {}
) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const effCoachW = Math.min(COACH_WIDTH, vw - MARGIN * 2);
  const topNavEl =
    typeof document !== 'undefined' ? document.querySelector('.top-nav') : null;
  const navBottom = topNavEl
    ? Math.round(topNavEl.getBoundingClientRect().bottom)
    : 64;
  const minTop = Math.max(70, navBottom + 8);
  const bottomClearance = targetName === 'simo-chat-fab' ? MARGIN : 92;

  if (!targetRect) {
    return {
      coachX: Math.round((vw - effCoachW) / 2),
      coachY: Math.round(Math.max(minTop, vh - coachHeight - bottomClearance)),
      tailSide: 'none',
      compact: false,
      needsTopClearance: false,
    };
  }

  const base = anchorRect || targetRect;
  const maxY = Math.max(minTop, vh - coachHeight - bottomClearance);
  const centerTargetY = targetRect.top + targetRect.height / 2 - coachHeight / 2;
  const clampedY = clamp(centerTargetY, minTop, maxY);

  // Special clean placement when pointing at the sticky bottom Simo chat icon
  if (targetName === 'simo-chat-fab') {
    const spaceRight = vw - base.right - MARGIN;
    const spaceLeft = base.left - MARGIN;
    const fabCenterY = clamp(
      targetRect.top + targetRect.height / 2 - coachHeight / 2,
      minTop,
      Math.max(minTop, vh - coachHeight - MARGIN)
    );
    if (spaceRight >= effCoachW + GAP) {
      return {
        coachX: Math.round(clamp(targetRect.right + GAP, MARGIN, vw - effCoachW - MARGIN)),
        coachY: Math.round(fabCenterY),
        tailSide: 'left',
        compact: false,
        needsTopClearance: false,
      };
    }
    if (spaceLeft >= effCoachW + GAP) {
      return {
        coachX: Math.round(clamp(targetRect.left - effCoachW - GAP, MARGIN, vw - effCoachW - MARGIN)),
        coachY: Math.round(fabCenterY),
        tailSide: 'right',
        compact: false,
        needsTopClearance: false,
      };
    }
    return {
      coachX: Math.round(clamp(targetRect.left + targetRect.width / 2 - effCoachW / 2, MARGIN, vw - effCoachW - MARGIN)),
      coachY: Math.round(clamp(targetRect.top - coachHeight - GAP, minTop, vh - coachHeight - MARGIN)),
      tailSide: 'bottom',
      compact: false,
      needsTopClearance: false,
    };
  }

  // Side preference order:
  // - Code/IDE (.unified-lab-bench): outer lane is inline-start (RIGHT in RTL, LEFT in LTR) beside the editor.
  // - Concept/Memory (.lesson-focus-stage): outer lane is inline-end (LEFT in RTL, RIGHT in LTR).
  const order = isBenchTarget
    ? isAr
      ? ['right', 'left']
      : ['left', 'right']
    : isAr
    ? ['left', 'right']
    : ['right', 'left'];

  for (const side of order) {
    const candidateX = side === 'left' ? base.left - effCoachW - GAP : base.right + GAP;
    if (
      candidateX >= MARGIN &&
      candidateX + effCoachW <= vw - MARGIN &&
      !overlapsAny(candidateX, clampedY, effCoachW, coachHeight, avoidRects)
    ) {
      return {
        coachX: Math.round(candidateX),
        coachY: Math.round(clampedY),
        tailSide: side === 'left' ? 'right' : 'left',
        compact: false,
        needsTopClearance: false,
      };
    }
  }

  // Vertical compact-bar fallback when no collision-free horizontal lane exists
  const compactW = Math.min(COMPACT_MAX_WIDTH, vw - MARGIN * 2);
  const centerX = clamp(base.left + base.width / 2 - compactW / 2, MARGIN, Math.max(MARGIN, vw - compactW - MARGIN));

  const aboveY = base.top - coachHeight - GAP;
  if (aboveY >= minTop && !overlapsAny(centerX, aboveY, compactW, coachHeight, avoidRects)) {
    return {
      coachX: Math.round(centerX),
      coachY: Math.round(aboveY),
      tailSide: 'bottom',
      compact: true,
      needsTopClearance: false,
    };
  }

  const belowY = base.bottom + GAP;
  if (belowY + coachHeight <= vh - bottomClearance && !overlapsAny(centerX, belowY, compactW, coachHeight, avoidRects)) {
    return {
      coachX: Math.round(centerX),
      coachY: Math.round(belowY),
      tailSide: 'top',
      compact: true,
      needsTopClearance: false,
    };
  }

  // Final safe top dock: reserve vertical clearance above the stage so next frame has 0px overlap
  return {
    coachX: Math.round(centerX),
    coachY: minTop,
    tailSide: 'bottom',
    compact: true,
    needsTopClearance: avoidRects.length > 0,
  };
}

export function SimoTutorialGuide({
  steps = [],
  active = false,
  stepIndex = 0,
  onStepChange,
  onClose,
  onReopen,
  onFinish = null,
  finishLabel = null,
  completed = false,
  onNextLesson = null,
  nextLessonLabel = null,
  lang = 'ar',
  paused = false,
  measureKey = '',
  hideDockPill = false,
}) {
  const isAr = lang === 'ar';
  const coachRef = useRef(null);
  const instanceIdRef = useRef(null);
  if (instanceIdRef.current === null) {
    instanceIdRef.current = nextGuideInstanceId++;
  }
  const lastScrolledKeyRef = useRef('');
  const lastClearanceRef = useRef(0);
  const lastCompactRef = useRef(false);
  const actionTimersRef = useRef([]);
  const executedStepKeyRef = useRef('');
  const [layout, setLayout] = useState({
    targetRect: null,
    coachX: 20,
    coachY: 120,
    tailSide: 'none',
    compact: false,
    ready: false,
  });

  // Ref-counted root flag so CSS reserves clean lanes without shifting when Simo is hidden/paused
  useEffect(() => {
    const id = instanceIdRef.current;
    if (!active || paused || steps.length === 0) {
      return undefined;
    }
    activeGuideIds.add(id);
    document.documentElement.dataset.simoGuideActive = 'true';
    return () => {
      activeGuideIds.delete(id);
      if (activeGuideIds.size === 0) {
        delete document.documentElement.dataset.simoGuideActive;
        document.documentElement.style.removeProperty('--simo-top-clearance');
        lastClearanceRef.current = 0;
      }
    };
  }, [active, paused, steps.length]);

  const safeIdx = steps.length > 0 ? Math.max(0, Math.min(steps.length - 1, stepIndex)) : 0;
  const currentStep = steps[safeIdx] || null;
  const isTryStep = Boolean(currentStep?.isTryStep);
  const isCelebration = completed && isTryStep;
  const isLastStep = safeIdx >= steps.length - 1;

  useEffect(() => {
    if (!active || paused || !currentStep) return undefined;

    let rafId = 0;
    let clearanceRafId = 0;
    let resizeSettleTimer = 0;
    let resizeObserver = null;

    const findTargetEl = () => {
      const exact = document.querySelector(`[data-simo-target="${currentStep.target}"]`);
      if (exact) return exact;
      return document.querySelector('[data-simo-target="viz-stage"], .viz-stage-wrap');
    };

    const resolveEnclosing = (el) => {
      if (NON_STAGE_TARGETS.has(currentStep.target)) {
        return { enclosingStage: null, isBenchTarget: false };
      }
      const bench = el.closest('.unified-lab-bench');
      if (bench) {
        return { enclosingStage: bench, isBenchTarget: true };
      }
      const stage = el.closest('[data-simo-target="viz-stage"], .viz-stage-wrap');
      if (stage) {
        return { enclosingStage: stage, isBenchTarget: false };
      }
      return { enclosingStage: null, isBenchTarget: false };
    };

    const applyTopClearance = (needed, coachH) => {
      const nextClearance = needed ? Math.ceil(coachH + 16) : 0;
      if (Math.abs(nextClearance - lastClearanceRef.current) > 2) {
        lastClearanceRef.current = nextClearance;
        if (nextClearance > 0) {
          document.documentElement.style.setProperty('--simo-top-clearance', `${nextClearance}px`);
        } else {
          document.documentElement.style.removeProperty('--simo-top-clearance');
        }
        cancelAnimationFrame(clearanceRafId);
        clearanceRafId = requestAnimationFrame(() => measure(false));
      }
    };

    const measure = (allowScroll = false) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = findTargetEl();
        const coachH = coachRef.current?.offsetHeight || 196;
        if (!el) {
          applyTopClearance(false, coachH);
          const pos = computeCoachPlacement(null, null, coachH, currentStep.target, isAr);
          setLayout({ targetRect: null, ...pos, ready: true });
          return;
        }

        if (allowScroll) {
          const scrollKey = `${currentStep.target}-${safeIdx}`;
          if (lastScrolledKeyRef.current !== scrollKey) {
            lastScrolledKeyRef.current = scrollKey;
            const r = el.getBoundingClientRect();
            const navEl = document.querySelector('.top-nav');
            const minSafeTop = Math.max(72, (navEl ? Math.round(navEl.getBoundingClientRect().bottom) : 64) + 8);
            if (r.top < minSafeTop || r.bottom > window.innerHeight - 54) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }

        const r = el.getBoundingClientRect();
        const targetRect = {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };

        // Keep Simo cleanly outside the full .unified-lab-bench or enclosing viz-stage
        const { enclosingStage, isBenchTarget } = resolveEnclosing(el);
        const anchorRect = enclosingStage
          ? (() => {
              const sr = enclosingStage.getBoundingClientRect();
              return {
                left: sr.left,
                top: sr.top,
                right: sr.right,
                bottom: sr.bottom,
                width: sr.width,
                height: sr.height,
              };
            })()
          : targetRect;

        const avoidRects = collectAvoidRects(currentStep.target);
        const pos = computeCoachPlacement(targetRect, anchorRect, coachH, currentStep.target, isAr, {
          isBenchTarget,
          avoidRects,
        });
        applyTopClearance(pos.needsTopClearance, coachH);
        if (pos.compact !== lastCompactRef.current) {
          lastCompactRef.current = pos.compact;
          cancelAnimationFrame(clearanceRafId);
          clearanceRafId = requestAnimationFrame(() => measure(false));
        }
        setLayout({
          targetRect,
          coachX: pos.coachX,
          coachY: pos.coachY,
          tailSide: pos.tailSide,
          compact: pos.compact,
          ready: true,
        });
      });
    };

    measure(true);
    // Re-measure shortly after smooth scroll settles
    const settleTimer = setTimeout(() => measure(false), 380);

    const onScroll = () => measure(false);
    const onResize = () => {
      measure(false);
      clearTimeout(resizeSettleTimer);
      resizeSettleTimer = setTimeout(() => measure(false), 120);
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('simo-remeasure', onScroll);

    const el = findTargetEl();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => measure(false));
      if (el) {
        resizeObserver.observe(el);
        const { enclosingStage } = resolveEnclosing(el);
        if (enclosingStage && enclosingStage !== el) {
          resizeObserver.observe(enclosingStage);
        }
      }
      if (coachRef.current) {
        resizeObserver.observe(coachRef.current);
      }
    }

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(clearanceRafId);
      clearTimeout(settleTimer);
      clearTimeout(resizeSettleTimer);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('simo-remeasure', onScroll);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [active, paused, currentStep, safeIdx, isAr, completed, measureKey]);

  // Keyboard controls: Escape minimizes Simo, ArrowLeft/ArrowRight step (RTL-aware)
  useEffect(() => {
    if (!active || paused || steps.length === 0) return undefined;

    const handleKey = (e) => {
      const target = e.target;
      if (target && target.nodeType === 1) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable ||
          target.closest?.('.monaco-editor')
        ) {
          return;
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowRight') {
        const nextIdx = isAr ? safeIdx - 1 : safeIdx + 1;
        if (nextIdx >= 0 && nextIdx < steps.length) {
          e.preventDefault();
          onStepChange?.(nextIdx);
        }
      } else if (e.key === 'ArrowLeft') {
        const nextIdx = isAr ? safeIdx + 1 : safeIdx - 1;
        if (nextIdx >= 0 && nextIdx < steps.length) {
          e.preventDefault();
          onStepChange?.(nextIdx);
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active, paused, steps.length, safeIdx, isAr, onClose, onStepChange]);

  // Execute step.simoAction via one shared timer scheduler (used on mount and Replay)
  const scheduleStepActions = (rawAction, { defaultDelay = 260, onFirstFire = null } = {}) => {
    actionTimersRef.current.forEach((id) => clearTimeout(id));
    actionTimersRef.current = [];
    if (!rawAction) return;
    const list = Array.isArray(rawAction) ? rawAction : [rawAction];
    list.forEach((act, idx) => {
      if (!act || !act.type) return;
      const delay = typeof act.delayMs === 'number' ? Math.max(0, act.delayMs) : defaultDelay;
      const timerId = setTimeout(() => {
        if (idx === 0) onFirstFire?.();
        const handled = dispatchVizAction({ ...act, bySimo: true });
        if (handled) {
          window.dispatchEvent(new Event('simo-remeasure'));
        }
      }, delay);
      actionTimersRef.current.push(timerId);
    });
  };

  const runStepActions = (rawAction) => {
    scheduleStepActions(rawAction, { defaultDelay: 260 });
  };

  useEffect(() => {
    actionTimersRef.current.forEach((id) => clearTimeout(id));
    actionTimersRef.current = [];

    if (!active || paused || !currentStep?.simoAction) {
      if (!active) executedStepKeyRef.current = '';
      return undefined;
    }

    const stepKey = `${safeIdx}:${currentStep.target}:${currentStep.titleEn || ''}:${JSON.stringify(currentStep.simoAction)}`;
    if (executedStepKeyRef.current === stepKey) return undefined;

    // Record stepKey inside the first timer callback so StrictMode cleanup cannot skip execution
    scheduleStepActions(currentStep.simoAction, {
      defaultDelay: 320,
      onFirstFire: () => {
        executedStepKeyRef.current = stepKey;
      },
    });

    return () => {
      actionTimersRef.current.forEach((id) => clearTimeout(id));
      actionTimersRef.current = [];
    };
  }, [active, paused, currentStep, safeIdx]);

  if (!steps.length || paused) return null;

  const PrevIcon = isAr ? ArrowRight : ArrowLeft;
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <>
      {/* Minimized Dock Pill when user dismisses Simo */}
      <AnimatePresence>
        {!active && !hideDockPill && (
          <motion.button
            key="simo-dock-pill"
            type="button"
            className="simo-dock-pill"
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            onClick={onReopen}
          >
            <SimoOwl mood={completed ? 'verified' : 'idle'} size={30} />
            <span>{isAr ? 'جولة سيمو' : 'Simo Guide'}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Active Spotlight Ring (pointer-events: none so user clicks directly through!) */}
      <AnimatePresence>
        {active && layout.ready && layout.targetRect && (
          <motion.div
            key="simo-spotlight-ring"
            className={`simo-spotlight-ring ${isCelebration ? 'is-celebrating' : ''}`}
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              x: layout.targetRect.left - 6,
              y: layout.targetRect.top - 6,
              width: layout.targetRect.width + 12,
              height: layout.targetRect.height + 12,
            }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Moving Simo Owl + Game-Tutorial Speech Bubble */}
      <AnimatePresence>
        {active && currentStep && (
          <motion.aside
            ref={coachRef}
            key="simo-coach-float"
            role="dialog"
            aria-live="polite"
            aria-label={isAr ? 'دليل سيمو التفاعلي' : 'Simo Interactive Guide'}
            className={`simo-coach-float ${isAr ? 'is-rtl' : 'is-ltr'} ${layout.compact ? 'is-compact-bar' : ''}`}
            initial={{ opacity: 0, scale: 0.9, x: layout.coachX, y: layout.coachY + 12 }}
            animate={{
              opacity: layout.ready ? 1 : 0,
              scale: 1,
              x: layout.coachX,
              y: layout.coachY,
            }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          >
            <div className={`simo-coach-card ${isCelebration ? 'is-celebrating' : ''}`} dir={isAr ? 'rtl' : 'ltr'}>
              {layout.tailSide !== 'none' && (
                <span className={`simo-coach-tail simo-coach-tail--${layout.tailSide}`} aria-hidden="true" />
              )}

              {/* Header: Bobbing Simo Owl + Step Counter + Close */}
              <div className="simo-coach-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <motion.div
                    className={`simo-coach-avatar ${isCelebration ? 'is-celebrating' : ''}`}
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <SimoOwl
                      mood={isCelebration ? 'verified' : currentStep.mood || 'idle'}
                      size={40}
                    />
                  </motion.div>
                  <div>
                    <div className="simo-coach-name">
                      {isAr ? 'سيمو' : 'Simo'}
                      <span className="badge badge--mono" style={{ fontSize: '0.65rem', padding: '1px 6px' }}>
                        {safeIdx + 1} / {steps.length}
                      </span>
                      {typeof currentStep.line === 'number' && (
                        <span className="badge badge--mono badge--signal" style={{ fontSize: '0.65rem', padding: '1px 6px' }}>
                          {currentStep.lineEnd && currentStep.lineEnd > currentStep.line
                            ? isAr
                              ? `سطر ${currentStep.line}–${currentStep.lineEnd}`
                              : `Lines ${currentStep.line}–${currentStep.lineEnd}`
                            : isAr
                            ? `سطر ${currentStep.line}`
                            : `Line ${currentStep.line}`}
                        </span>
                      )}
                    </div>
                    <strong className="simo-coach-title">
                      {isCelebration
                        ? isAr
                          ? 'أحسنت! أتقنتها!'
                          : 'Awesome! You nailed it!'
                        : isAr
                        ? currentStep.titleAr
                        : currentStep.titleEn}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="simo-coach-close"
                  onClick={onClose}
                  aria-label={isAr ? 'إخفاء سيمو' : 'Minimize Simo'}
                >
                  <X size={14} />
                </button>
              </div>

              {/* Body Copy */}
              <p className="simo-coach-body">
                {isCelebration
                  ? isAr
                    ? 'جرّبت هذا المفهوم بيدك بنجاح! هل أنت مستعد للدرس التالي؟'
                    : 'You tried this hands-on successfully! Ready for the next lesson?'
                  : isAr
                  ? currentStep.textAr
                  : currentStep.textEn}
              </p>

              {/* Live Simo Manipulation Pill + Replay */}
              {currentStep.simoAction && !isCelebration && (
                <div className="simo-coach-action-pill">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Sparkles size={12} />
                    <span>{isAr ? 'سيمو ينفّذ على المحاكي' : 'Simo Live Action'}</span>
                  </span>
                  <button
                    type="button"
                    className="simo-coach-replay-btn"
                    onClick={() => runStepActions(currentStep.simoAction)}
                    title={isAr ? 'إعادة تنفيذ الحركة' : 'Replay action'}
                    aria-label={isAr ? 'إعادة تنفيذ الحركة' : 'Replay action'}
                  >
                    <RotateCcw size={11} />
                    <span>{isAr ? 'إعادة' : 'Replay'}</span>
                  </button>
                </div>
              )}

              {/* Try-step live badge */}
              {isTryStep && !isCelebration && (
                <div className="simo-coach-try-hint">
                  <Sparkles size={12} />
                  <span>{isAr ? 'جرّب الآن في المساحة المظلّلة!' : 'Try it inside the glowing box!'}</span>
                </div>
              )}

              {/* Completed mini badge + XP reward */}
              {isCelebration && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div className="simo-coach-try-hint is-done">
                    <CheckCircle2 size={12} />
                    <span>{isAr ? 'مكتمل!' : 'Completed!'}</span>
                  </div>
                  <span className="simo-xp-badge">+40 XP</span>
                </div>
              )}

              {/* Footer: Progress Dots + Prev / Next */}
              <div className="simo-coach-foot">
                <div className="simo-step-dots" role="tablist" aria-label={isAr ? 'خطوات الشرح' : 'Guide steps'}>
                  {steps.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeIdx}
                      aria-label={`${idx + 1}`}
                      className={`simo-step-dot ${idx === safeIdx ? 'is-active' : idx < safeIdx ? 'is-done' : ''}`}
                      onClick={() => onStepChange?.(idx)}
                    />
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {safeIdx > 0 && (
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      style={{ padding: '4px 8px' }}
                      onClick={() => onStepChange?.(safeIdx - 1)}
                      aria-label={isAr ? 'السابق' : 'Previous'}
                    >
                      <PrevIcon size={13} />
                    </button>
                  )}

                  {isCelebration && onNextLesson ? (
                    <button
                      type="button"
                      className="btn btn--sm btn--push"
                      style={{ padding: '4px 10px' }}
                      onClick={onNextLesson}
                    >
                      <span>{nextLessonLabel || (isAr ? 'التالي' : 'Next')}</span>
                      <NextIcon size={13} />
                    </button>
                  ) : !isLastStep ? (
                    <button
                      type="button"
                      className="btn btn--sm btn--primary"
                      style={{ padding: '4px 10px' }}
                      onClick={() => onStepChange?.(safeIdx + 1)}
                    >
                      <span>{isAr ? 'التالي' : 'Next'}</span>
                      <NextIcon size={13} />
                    </button>
                  ) : onNextLesson && completed ? (
                    <button
                      type="button"
                      className="btn btn--sm btn--push"
                      style={{ padding: '4px 10px' }}
                      onClick={onNextLesson}
                    >
                      <span>{nextLessonLabel || (isAr ? 'الدرس التالي' : 'Next Lesson')}</span>
                      <NextIcon size={13} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--sm btn--signal"
                      style={{ padding: '4px 10px' }}
                      onClick={() => (onFinish ? onFinish() : onClose?.())}
                    >
                      <span>{finishLabel || (isAr ? 'فهمت!' : 'Got it!')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
