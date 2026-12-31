import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Scale, X } from 'lucide-react';
import { getComparisonContext } from './workstationTopics';

/**
 * Single button-driven entry point for Free Space Compare Mode.
 * Closed by default; clicking Compare opens a compact context-aware selection
 * popover populated strictly from the supported comparison matrix.
 */
export function WorkspaceComparePicker({
  activeTopicId = 'stack',
  cpuAlgo = 'rr',
  isCompareMode = false,
  primarySide = null,
  onStartCompare,
  onExitCompare,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [popoverTop, setPopoverTop] = useState(112);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  const ctx = useMemo(
    () => getComparisonContext(activeTopicId, { cpuAlgo, primarySide }),
    [activeTopicId, cpuAlgo, primarySide]
  );

  const closePopover = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        closePopover(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopover(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, closePopover]);

  if (!ctx.primary || ctx.candidates.length === 0) {
    return null;
  }

  const PrimaryIcon = ctx.primary.icon;

  const handleToggle = () => {
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const safeTop = Math.max(12, Math.min(window.innerHeight - 160, Math.round(rect.bottom + 6)));
      setPopoverTop(safeTop);
    }
    setOpen((v) => !v);
  };

  const handleSelectCandidate = (candidate) => {
    closePopover(false);
    onStartCompare?.(candidate);
  };

  const handleExit = () => {
    closePopover(false);
    onExitCompare?.();
  };

  return (
    <div ref={rootRef} className="ws-compare-picker">
      <div className="ws-compare-trigger-group">
        <button
          ref={triggerRef}
          type="button"
          className={`btn btn--sm ${isCompareMode ? 'btn--signal' : 'btn--subtle'} ws-compare-trigger`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={
            isCompareMode
              ? isAr
                ? 'خيارات المقارنة'
                : 'Comparison options'
              : isAr
              ? 'قارن جنباً إلى جنب'
              : 'Compare side by side'
          }
          title={isAr ? 'مقارنة جنباً إلى جنب' : 'Side-by-side comparison'}
          onClick={handleToggle}
        >
          <Scale size={13} />
          <span>{isCompareMode ? (isAr ? 'مقارنة' : 'Comparing') : isAr ? 'قارن' : 'Compare'}</span>
          <ChevronDown size={13} className={`ws-topic-chevron ${open ? 'is-open' : ''}`} />
        </button>

        {isCompareMode && (
          <button
            type="button"
            className="btn btn--sm btn--subtle ws-compare-exit-btn"
            onClick={handleExit}
            aria-label={isAr ? 'خروج من المقارنة' : 'Exit comparison'}
            title={isAr ? 'العودة للوضع المفرد' : 'Return to single view'}
          >
            <X size={13} />
            <span>{isAr ? 'خروج' : 'Exit'}</span>
          </button>
        )}
      </div>

      {open && (
        <div
          className="ws-compare-popover"
          style={{ '--ws-compare-top': `${popoverTop}px` }}
          role="dialog"
          aria-label={isAr ? 'اختيار عنصر للمقارنة' : 'Choose item to compare'}
        >
          <div className="ws-compare-popover-head">
            <span className="ws-compare-popover-label">
              {isAr ? 'قارن مع' : 'Compare with'}
            </span>
            <span className="ws-compare-primary-pill" dir="ltr">
              <PrimaryIcon size={13} />
              <strong>{ctx.primary.label}</strong>
            </span>
          </div>

          <div className="ws-compare-candidates" role="list">
            {ctx.candidates.map((cand) => {
              const Icon = cand.icon;
              const isSelected = isCompareMode && ctx.activeCandidateId === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  role="listitem"
                  className={`ws-compare-option ${isSelected ? 'is-selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectCandidate(cand)}
                >
                  <span className="ws-compare-option-icon">
                    <Icon size={15} />
                  </span>
                  <span className="ws-compare-option-meta" dir="ltr">
                    <strong>{cand.label}</strong>
                    <span className="badge badge--mono ws-compare-option-tag">{cand.tag}</span>
                  </span>
                  {isSelected && <Check size={14} className="ws-compare-option-check" />}
                </button>
              );
            })}
          </div>

          <div className="ws-compare-popover-foot">
            {isCompareMode ? (
              <button
                type="button"
                className="btn btn--sm btn--subtle ws-compare-foot-btn"
                onClick={handleExit}
              >
                <X size={13} />
                <span>{isAr ? 'إنهاء المقارنة' : 'Exit Compare'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--sm btn--ghost ws-compare-foot-btn"
                onClick={() => closePopover(true)}
              >
                <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
