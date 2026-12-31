import { formatPythonValue } from '../../../utils/formatters';

/**
 * Physical 3D Artisan Ceramic Plate centered at (0, 0) (rim center) so parent
 * <motion.g> wrappers can animate x, y, rotate, scale, and opacity smoothly
 * without any SVG path morphing or transform-origin drift.
 */
export function CeramicPlate3D({
  value,
  index = 0,
  isTop = false,
  isSelected = false,
  isPeeking = false,
  paletteIdx = 0,
  rx = 88,
  ry = 30,
  idPrefix = 'v3d',
  onClick = null,
}) {
  const k = ((paletteIdx % 5) + 5) % 5;
  const valStr = formatPythonValue(value);
  const footRx = rx * 0.56;
  const footRy = ry * 0.52;
  const depth = Math.round(ry * 0.62);
  const footY = Math.round(ry * 0.68 + 8);
  const wellRx = rx * 0.64;
  const wellRy = ry * 0.61;
  const accentRx = rx * 0.85;
  const accentRy = ry * 0.84;

  // Tapered curved porcelain lower bowl belly connecting outer rim (-rx/rx, 0) down to foot ring
  const bellyPath =
    `M ${-rx},0 ` +
    `C ${-rx},${ry * 0.68} ${-rx * 0.72},${ry * 0.94 + depth * 0.48} ${-footRx},${footY} ` +
    `A ${footRx} ${footRy} 0 0 0 ${footRx},${footY} ` +
    `C ${rx * 0.72},${ry * 0.94 + depth * 0.48} ${rx},${ry * 0.68} ${rx},0 ` +
    `A ${rx} ${ry} 0 0 1 ${-rx},0 Z`;

  // Specular porcelain glaze crescent on upper-left outer rim
  const rimHighlight =
    `M ${-rx * 0.78},${-ry * 0.44} ` +
    `A ${rx * 0.88} ${ry * 0.86} 0 0 1 ${rx * 0.24},${-ry * 0.86}`;

  // Soft opposite bounce sheen inside lower-right inner well wall
  const wellBounce =
    `M ${wellRx * 0.12},${wellRy * 0.9} ` +
    `A ${wellRx * 0.92} ${wellRy * 0.88} 0 0 0 ${wellRx * 0.82},${wellRy * 0.14}`;

  // Subtle top-left inner recess shadow arc (makes the well look genuinely concave)
  const wellInnerShadow =
    `M ${-wellRx * 0.95},${-wellRy * 0.08} ` +
    `A ${wellRx * 0.96} ${wellRy * 0.92} 0 0 1 ${wellRx * 0.76},${-wellRy * 0.56}`;

  const strokeColor = isSelected
    ? 'var(--accent-signal-fill)'
    : isPeeking
    ? 'var(--accent-signal-fill)'
    : 'var(--v3d-plate-outline)';
  const strokeW = isSelected || isPeeking ? 2 : 0.95;

  const valLen = valStr.length;
  const wellFontSize = valLen >= 6 ? 11.5 : valLen >= 4 ? 13.5 : 16;
  const stampW = Math.max(26, Math.min(62, valLen * 7.2 + 12));
  const stampY = Math.round(ry + depth * 0.28);

  const handleKeyDown = (e) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e);
    }
  };

  return (
    <g
      className={`v3d-interactive v3d-plate ${isTop ? 'is-top' : ''} ${isSelected ? 'is-selected' : ''}`}
      data-idx={index}
      role="button"
      tabIndex={0}
      aria-label={`stack[${index}] = ${valStr}${isTop ? ' TOP' : ''}`}
      aria-pressed={isSelected}
      onClick={onClick}
      onKeyDown={handleKeyDown}
    >
      {/* Layer 1: Inter-plate ambient occlusion contact shadow */}
      <ellipse
        cx={0}
        cy={isPeeking ? footY + 11 : footY + 3}
        rx={isPeeking ? rx * 0.74 : rx * 0.64}
        ry={isPeeking ? ry * 0.56 : ry * 0.44}
        fill="var(--v3d-shadow-color)"
        opacity={isPeeking ? 0.17 : 0.28}
        filter={`url(#${idPrefix}-shadow-tight)`}
        pointerEvents="none"
      />

      {/* Layer 2: Unglazed porcelain foot ring at base */}
      <ellipse
        cx={0}
        cy={footY + 2}
        rx={footRx * 0.97}
        ry={footRy * 0.92}
        fill="var(--v3d-plate-foot)"
        stroke="var(--v3d-plate-outline)"
        strokeWidth="0.65"
        pointerEvents="none"
      />

      {/* Layer 3: Tapered curved lower bowl belly */}
      <path
        d={bellyPath}
        fill={`url(#${idPrefix}-plate-${k}-belly)`}
        stroke={strokeColor}
        strokeWidth={strokeW}
        strokeLinejoin="round"
      />

      {/* Subtle warm belly contour highlight along front lip curve */}
      <path
        d={`M ${-rx * 0.88},${ry * 0.48} A ${rx * 0.96} ${ry * 0.98} 0 0 0 ${rx * 0.88},${ry * 0.48}`}
        fill="none"
        stroke="rgba(255,255,255,0.34)"
        strokeWidth="1.2"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Layer 4: Rolled outer ceramic rim ellipse */}
      <ellipse
        cx={0}
        cy={0}
        rx={rx}
        ry={ry}
        fill={`url(#${idPrefix}-plate-${k}-rim)`}
        stroke={strokeColor}
        strokeWidth={strokeW}
      />

      {/* Layer 5: Artisan concentric glaze accent ring */}
      <ellipse
        cx={0}
        cy={0.4}
        rx={accentRx}
        ry={accentRy}
        fill="none"
        stroke={`var(--v3d-plate-${k}-accent)`}
        strokeWidth="2.1"
        opacity={0.78}
        pointerEvents="none"
      />

      {/* Layer 6: Concave recessed inner well (inverted directional gradient) */}
      <ellipse
        cx={0}
        cy={1.6}
        rx={wellRx}
        ry={wellRy}
        fill={`url(#${idPrefix}-plate-${k}-well)`}
        stroke="rgba(35, 30, 24, 0.14)"
        strokeWidth="0.7"
        pointerEvents="none"
      />
      <path
        d={wellInnerShadow}
        fill="none"
        stroke="rgba(35, 25, 16, 0.22)"
        strokeWidth="1.8"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Layer 7: Dual porcelain specular glaze reflection crescents */}
      <path
        d={rimHighlight}
        fill="none"
        stroke="rgba(255, 255, 255, 0.72)"
        strokeWidth="2.1"
        strokeLinecap="round"
        pointerEvents="none"
      />
      <path
        d={wellBounce}
        fill="none"
        stroke="rgba(255, 255, 255, 0.42)"
        strokeWidth="1.4"
        strokeLinecap="round"
        pointerEvents="none"
      />

      {/* Inspect brass halo rim on peek or selection */}
      {(isPeeking || isSelected) && (
        <ellipse
          cx={0}
          cy={0}
          rx={rx + 3.5}
          ry={ry + 3}
          fill="none"
          stroke="var(--accent-signal-fill)"
          strokeWidth="1.6"
          opacity={0.75}
          strokeDasharray={isPeeking ? '6 4' : undefined}
          pointerEvents="none"
        />
      )}

      {/* Layer 8: Crisp Value Display — well center for TOP, porcelain front rim stamp for lower plates */}
      {isTop ? (
        <g pointerEvents="none">
          <text
            x={0}
            y={5.5}
            textAnchor="middle"
            className="v3d-plate-value"
            style={{
              fontSize: `${wellFontSize}px`,
              fill: `var(--v3d-plate-${k}-ink)`,
            }}
            direction="ltr"
          >
            {valStr}
          </text>
        </g>
      ) : (
        <g pointerEvents="none">
          <rect
            x={-stampW / 2}
            y={stampY - 12}
            width={stampW}
            height={14}
            rx={7}
            fill="var(--v3d-plate-stamp-bg)"
            stroke={`var(--v3d-plate-${k}-accent)`}
            strokeWidth="0.9"
          />
          <text
            x={0}
            y={stampY - 1.5}
            textAnchor="middle"
            className="v3d-plate-stamp-text"
            direction="ltr"
          >
            {valStr}
          </text>
        </g>
      )}
    </g>
  );
}
