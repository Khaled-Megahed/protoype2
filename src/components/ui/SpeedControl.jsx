import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Gauge, Minus, Plus, Zap } from 'lucide-react';
import {
  clampPlaybackSpeed,
  formatPlaybackSpeed,
  getPlaybackTickConfig,
  MAX_PLAYBACK_SPEED,
  MIN_PLAYBACK_SPEED,
  sliderPercentToSpeed,
  SPEED_PRESETS,
  SPEED_STEPPER_STOPS,
  speedToSliderPercent,
} from '../../hooks/useTimeline';

/**
 * Compact stepper + popover speed control supporting 0.25x up to 500x
 * with logarithmic slider, quick presets, and custom numeric input.
 */
export function SpeedControl({
  speed = 1,
  onChange,
  lang = 'ar',
  maxSpeed = MAX_PLAYBACK_SPEED,
  ariaLabel,
}) {
  const isAr = lang === 'ar';
  const safeSpeed = clampPlaybackSpeed(speed, maxSpeed);
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState(() => String(safeSpeed));
  const [popoverStyle, setPopoverStyle] = useState({ top: 12, left: 12, width: 304 });
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const sliderRef = useRef(null);
  const popoverRef = useRef(null);

  const stops = SPEED_STEPPER_STOPS.filter((v) => v <= maxSpeed);
  const presets = SPEED_PRESETS.filter((v) => v <= maxSpeed);
  const prevStop = [...stops].reverse().find((v) => v < safeSpeed - 1e-6);
  const nextStop = stops.find((v) => v > safeSpeed + 1e-6);
  const tick = getPlaybackTickConfig(safeSpeed);
  const sliderPct = speedToSliderPercent(safeSpeed, maxSpeed);
  const isTurbo = safeSpeed > 2;

  const applySpeed = (val) => {
    const clamped = clampPlaybackSpeed(val, maxSpeed);
    setCustomInput(String(clamped));
    onChange?.(clamped);
  };

  const togglePopover = () => {
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const width = Math.min(304, window.innerWidth - 24);
      const estH = 252;
      const preferredLeft = isAr ? rect.left : rect.right - width;
      const left = Math.max(12, Math.min(window.innerWidth - width - 12, Math.round(preferredLeft)));
      let top = Math.round(rect.bottom + 6);
      if (top + estH > window.innerHeight - 12 && rect.top - estH - 6 >= 12) {
        top = Math.round(rect.top - estH - 6);
      } else {
        top = Math.max(12, Math.min(window.innerHeight - estH - 12, top));
      }
      setPopoverStyle({ top, left, width });
      setCustomInput(String(safeSpeed));
    }
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return undefined;
    const focusRaf = requestAnimationFrame(() => {
      sliderRef.current?.focus();
    });
    const onPointerDown = (e) => {
      if (
        rootRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    const onResize = () => {
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(focusRaf);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    applySpeed(customInput);
  };

  const scaleMarks = [0.25, 1, 10, 100, 500].filter((v) => v <= maxSpeed);

  return (
    <div
      ref={rootRef}
      className="speed-ctrl"
      dir="ltr"
      aria-label={ariaLabel || (isAr ? 'سرعة التشغيل' : 'Playback speed')}
    >
      <button
        type="button"
        className="speed-ctrl-step"
        disabled={safeSpeed <= MIN_PLAYBACK_SPEED}
        aria-label={isAr ? 'إبطاء' : 'Decrease speed'}
        title={
          prevStop !== undefined
            ? `${isAr ? 'إبطاء إلى' : 'Slow down to'} ${formatPlaybackSpeed(prevStop)}`
            : isAr
            ? 'أدنى سرعة'
            : 'Minimum speed'
        }
        onClick={() => prevStop !== undefined && applySpeed(prevStop)}
      >
        <Minus size={12} />
      </button>

      <button
        ref={triggerRef}
        type="button"
        className={`speed-ctrl-trigger font-mono ${open ? 'is-open' : ''} ${
          isTurbo ? 'is-turbo' : ''
        }`}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={isAr ? 'فتح التحكم المرن بالسرعة' : 'Open flexible speed controls'}
        onClick={togglePopover}
      >
        {isTurbo ? <Zap size={12} /> : <Gauge size={12} />}
        <span>{formatPlaybackSpeed(safeSpeed)}</span>
        <ChevronDown size={11} />
      </button>

      <button
        type="button"
        className="speed-ctrl-step"
        disabled={safeSpeed >= maxSpeed}
        aria-label={isAr ? 'تسريع' : 'Increase speed'}
        title={
          nextStop !== undefined
            ? `${isAr ? 'تسريع إلى' : 'Speed up to'} ${formatPlaybackSpeed(nextStop)}`
            : isAr
            ? 'أقصى سرعة'
            : 'Maximum speed'
        }
        onClick={() => nextStop !== undefined && applySpeed(nextStop)}
      >
        <Plus size={12} />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="speed-ctrl-popover"
          dir={isAr ? 'rtl' : 'ltr'}
          style={{
            top: `${popoverStyle.top}px`,
            left: `${popoverStyle.left}px`,
            width: `${popoverStyle.width}px`,
          }}
          role="dialog"
          aria-label={isAr ? 'ضبط سرعة التشغيل' : 'Adjust playback speed'}
        >
          <div className="speed-ctrl-head">
            <span className="speed-ctrl-label">
              {isAr ? 'سرعة التشغيل' : 'Playback Speed'}
            </span>
            <div className="speed-ctrl-rate">
              <span className={`font-mono speed-ctrl-rate-val ${isTurbo ? 'is-turbo' : ''}`}>
                <bdi dir="ltr">{formatPlaybackSpeed(safeSpeed)}</bdi> ·{' '}
                <bdi dir="ltr">~{tick.stepsPerSec.toLocaleString()}</bdi>{' '}
                {isAr ? 'خطوة/ث' : 'steps/s'}
              </span>
              {tick.stepStride > 1 && (
                <span
                  className="speed-ctrl-stride font-mono"
                  dir="ltr"
                  title={
                    isAr
                      ? 'الوضع الفائق: يقفز بعدة خطوات في كل تحديث للحفاظ على سلاسة الواجهة'
                      : 'Turbo mode: batches multiple steps per frame for smooth rendering'
                  }
                >
                  ×{tick.stepStride}
                </span>
              )}
            </div>
          </div>

          <input
            ref={sliderRef}
            type="range"
            className="speed-ctrl-slider"
            dir="ltr"
            min={0}
            max={100}
            step={0.5}
            value={sliderPct}
            aria-label={isAr ? 'شريط السرعة اللوغاريتمي' : 'Logarithmic speed slider'}
            onChange={(e) => applySpeed(sliderPercentToSpeed(e.target.value, maxSpeed))}
          />

          <div className="speed-ctrl-scale font-mono" dir="ltr">
            {scaleMarks.map((mark) => (
              <span key={mark}>{formatPlaybackSpeed(mark)}</span>
            ))}
          </div>

          <div className="speed-ctrl-presets" dir="ltr">
            {presets.map((val) => {
              const isActive = Math.abs(safeSpeed - val) < 1e-4;
              return (
                <button
                  key={val}
                  type="button"
                  className={`speed-ctrl-preset font-mono ${isActive ? 'is-active' : ''} ${
                    val > 2 ? 'is-fast' : ''
                  }`}
                  onClick={() => applySpeed(val)}
                >
                  {formatPlaybackSpeed(val)}
                </button>
              );
            })}
          </div>

          <form className="speed-ctrl-custom" onSubmit={handleCustomSubmit}>
            <label className="speed-ctrl-custom-label" htmlFor="simular-custom-speed">
              {isAr ? 'سرعة مخصصة' : 'Custom'}
            </label>
            <input
              id="simular-custom-speed"
              type="number"
              className="input-field font-mono speed-ctrl-custom-input"
              dir="ltr"
              min={MIN_PLAYBACK_SPEED}
              max={maxSpeed}
              step="any"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
            />
            <button type="submit" className="btn btn--sm btn--primary">
              {isAr ? 'تطبيق' : 'Set'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
