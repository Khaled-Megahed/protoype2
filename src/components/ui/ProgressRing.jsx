export function ProgressRing({
  value = 0,
  max = 1,
  size = 112,
  strokeWidth = 9,
  centerValue = null,
  centerLabel = '',
  tone = 'brand',
  ariaLabel = '',
}) {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.max(0, Math.min(1, Number(value || 0) / safeMax));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c * (1 - ratio);
  const strokeColor =
    tone === 'push'
      ? 'var(--state-push)'
      : tone === 'signal'
      ? 'var(--accent-signal)'
      : 'var(--brand-primary)';

  return (
    <div
      className="ref-ring-wrap"
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel || `${Math.round(ratio * 100)}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <div className="ref-ring-center">
        <span className="ref-ring-val">{centerValue !== null ? centerValue : `${Math.round(ratio * 100)}%`}</span>
        {centerLabel && <span className="ref-ring-label">{centerLabel}</span>}
      </div>
    </div>
  );
}
