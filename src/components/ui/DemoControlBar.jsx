import { Pause, Play } from 'lucide-react';

/**
 * Slim animated progress rail rendered along the bottom edge of a demo stage header.
 */
export function DemoProgressRail({ isPlaying, currentStep = 0, totalSteps = 0 }) {
  if (!isPlaying || !totalSteps) return null;
  const pct = Math.min(100, Math.round((currentStep / totalSteps) * 100));
  return (
    <div className="demo-progress-track" aria-hidden="true">
      <div className="demo-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * Shared Demo Header Bar with Watch/Stop Demo toggle and animated progress rail.
 * Accepts either a single `badge` string (concept labs) or custom `leftContent` badges (memory labs).
 */
export function DemoControlBar({
  badge,
  leftContent,
  leftTarget,
  isPlaying,
  currentStep = 0,
  totalSteps = 0,
  showStepBadge = true,
  onToggleDemo,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';

  return (
    <div className="viz-stage-header" style={{ position: 'relative', overflow: 'hidden' }}>
      <div
        className={leftTarget ? undefined : 'demo-control-bar'}
        data-simo-target={leftTarget || undefined}
        style={leftTarget ? { display: 'flex', gap: 6, flexWrap: 'wrap' } : undefined}
      >
        {leftContent || (
          <span className="badge badge--mono badge--brand">{badge}</span>
        )}
        {showStepBadge && isPlaying && totalSteps > 0 && (
          <span className="badge badge--mono badge--predict">
            {isAr ? `عرض ${currentStep}/${totalSteps}` : `Demo ${currentStep}/${totalSteps}`}
          </span>
        )}
      </div>
      <button
        type="button"
        data-simo-target="demo-btn"
        className={`btn btn--sm ${isPlaying ? 'btn--signal' : 'btn--primary'}`}
        onClick={onToggleDemo}
      >
        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
        <span>
          {isPlaying
            ? isAr
              ? 'إيقاف العرض'
              : 'Stop Demo'
            : isAr
            ? 'شاهد كيف تعمل'
            : 'Watch Demo'}
        </span>
      </button>
      <DemoProgressRail isPlaying={isPlaying} currentStep={currentStep} totalSteps={totalSteps} />
    </div>
  );
}
