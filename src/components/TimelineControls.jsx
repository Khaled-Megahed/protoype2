import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2];

export function TimelineControls({
  currentStep,
  totalSteps,
  isPlaying,
  speed,
  onTogglePlay,
  onNext,
  onPrev,
  onReset,
  onChangeSpeed,
  onGoToStep,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const disabled = totalSteps === 0;
  const progressPercent =
    totalSteps > 0 ? Math.round((currentStep / totalSteps) * 100) : 0;

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(speed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onChangeSpeed(next);
  };

  return (
    <div
      className="playback-bar"
      tabIndex={0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === ' ') {
          e.preventDefault();
          onTogglePlay();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (isAr) onPrev();
          else onNext();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (isAr) onNext();
          else onPrev();
        }
      }}
    >
      <div className="playback-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={onTogglePlay}
            disabled={disabled}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>
              {isPlaying
                ? isAr
                  ? 'إيقاف'
                  : 'Pause'
                : isAr
                ? 'تشغيل'
                : 'Play'}
            </span>
          </button>

          <button
            type="button"
            className="btn btn--sm"
            onClick={onPrev}
            disabled={disabled || currentStep <= 0}
            aria-label="Previous step"
          >
            {isAr ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            <span>{isAr ? 'السابق' : 'Prev'}</span>
          </button>

          <button
            type="button"
            className="btn btn--sm"
            onClick={onNext}
            disabled={disabled || currentStep >= totalSteps}
            aria-label="Next step"
          >
            <span>{isAr ? 'التالي' : 'Next'}</span>
            {isAr ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>

          <button
            type="button"
            className="btn btn--sm btn--icon btn--subtle"
            onClick={onReset}
            disabled={disabled || currentStep === 0}
            aria-label="Reset timeline"
            title={isAr ? 'إعادة إلى البداية' : 'Reset'}
          >
            <RotateCcw size={13} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="btn btn--sm btn--subtle font-mono"
            onClick={cycleSpeed}
            dir="ltr"
            title={isAr ? 'تبديل السرعة (بطيء جداً ← سريع)' : 'Cycle playback speed'}
          >
            {speed}x
          </button>

          <span className="badge badge--mono badge--brand">
            {currentStep} / {totalSteps}
          </span>
        </div>
      </div>

      <div
        className="scrubber-track"
        role="slider"
        aria-label="Execution timeline"
        aria-valuemin={0}
        aria-valuemax={totalSteps}
        aria-valuenow={currentStep}
        tabIndex={disabled ? -1 : 0}
        onClick={(e) => {
          if (disabled) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(
            0,
            Math.min(1, (e.clientX - rect.left) / rect.width)
          );
          onGoToStep(Math.round(ratio * totalSteps));
        }}
      >
        <div className="scrubber-fill" style={{ width: `${progressPercent}%` }} />
        {totalSteps > 0 &&
          totalSteps <= 32 &&
          Array.from({ length: totalSteps + 1 }, (_, stepIdx) => {
            const leftPct = (stepIdx / totalSteps) * 100;
            return (
              <button
                key={stepIdx}
                type="button"
                className={`scrubber-tick ${
                  stepIdx === currentStep ? 'is-current' : ''
                } ${stepIdx < currentStep ? 'is-visited' : ''}`}
                style={{ left: `${leftPct}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  onGoToStep(stepIdx);
                }}
                aria-label={`Go to step ${stepIdx}`}
              />
            );
          })}
      </div>
    </div>
  );
}
