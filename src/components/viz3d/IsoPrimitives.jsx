import { motion } from 'motion/react';
import { buildPrismFaces, buildRoundedPrismFaces, isoTopTextTransform, projectIso } from './isoMath';

/**
 * Multi-pass procedural 3D Isometric Prism block (kept for backwards compatibility).
 */
export function IsoPrism({
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  d = 1,
  h = 0.55,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
  material = 'neutral',
  label = '',
  subLabel = '',
  subPlacement = 'below',
  opacity = 1,
  hatched = false,
  selected = false,
  glow = false,
  shadowFloorZ = 0,
  showShadow = true,
  fontSize = 13,
  subFontSize = 9.5,
  duration = 0.34,
  reducedMotion = false,
  interactive = false,
  ariaLabel = '',
  onClick = null,
}) {
  const faces = buildPrismFaces({
    x,
    y,
    z,
    w,
    d,
    h,
    unit,
    pitchDeg,
    yawDeg,
    shadowFloorZ,
  });

  const textColor = `var(--v3d-${material}-ink)`;
  const strokeColor = selected ? 'var(--accent-signal-fill)' : 'var(--v3d-outline-soft)';
  const strokeW = selected ? 2.2 : 1.05;
  const springCfg = reducedMotion
    ? { duration: 0.01 }
    : { type: 'spring', stiffness: 280, damping: 28, mass: 0.8 };
  const fadeCfg = reducedMotion
    ? { duration: 0.01 }
    : { duration: Math.min(0.65, Math.max(0.08, duration)), ease: [0.22, 1, 0.36, 1] };

  const handleKeyDown = (e) => {
    if (!interactive || !onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e);
    }
  };

  const labelStr = label === null || label === undefined ? '' : String(label);
  const labelLen = labelStr.length;
  const computedFontSize =
    labelLen >= 6 ? fontSize * 0.72 : labelLen >= 4 ? fontSize * 0.85 : fontSize;
  const belowAnchor = projectIso(x, y + d * 0.52, shadowFloorZ, { unit, pitchDeg, yawDeg });

  return (
    <motion.g
      className={`v3d-prism ${interactive ? 'is-interactive' : ''} ${selected ? 'is-selected' : ''}`}
      initial={false}
      animate={{ opacity }}
      transition={fadeCfg}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? ariaLabel || labelStr : undefined}
      aria-pressed={interactive ? selected : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      filter={glow ? `url(#${idPrefix}-glow)` : undefined}
    >
      {showShadow && (
        <motion.path
          initial={false}
          animate={{ d: faces.shadow, opacity: faces.shadowOpacity }}
          transition={springCfg}
          fill="var(--v3d-shadow-color)"
          filter={`url(#${idPrefix}-shadow)`}
          pointerEvents="none"
        />
      )}
      <motion.path initial={false} animate={{ d: faces.left }} transition={springCfg} fill={`url(#${idPrefix}-${material}-left)`} />
      {hatched && (
        <motion.path initial={false} animate={{ d: faces.left }} transition={springCfg} fill={`url(#${idPrefix}-hatch)`} opacity={0.35} pointerEvents="none" />
      )}
      <motion.path initial={false} animate={{ d: faces.right }} transition={springCfg} fill={`url(#${idPrefix}-${material}-right)`} />
      {hatched && (
        <motion.path initial={false} animate={{ d: faces.right }} transition={springCfg} fill={`url(#${idPrefix}-hatch-light)`} opacity={0.45} pointerEvents="none" />
      )}
      <motion.path initial={false} animate={{ d: faces.top }} transition={springCfg} fill={`url(#${idPrefix}-${material}-top)`} />
      <motion.path initial={false} animate={{ d: faces.bevel }} transition={springCfg} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
      <motion.path initial={false} animate={{ d: faces.outline }} transition={springCfg} fill="none" stroke={strokeColor} strokeWidth={strokeW} strokeLinejoin="round" pointerEvents="none" />
      {labelStr !== '' && (
        <motion.text initial={false} animate={{ x: faces.topCenter.sx, y: faces.topCenter.sy + 4 }} transition={springCfg} textAnchor="middle" className="v3d-prism-label" style={{ fill: textColor, fontSize: `${computedFontSize}px` }} direction="ltr" pointerEvents="none">
          {labelStr}
        </motion.text>
      )}
      {subLabel !== '' && subPlacement === 'left' && (
        <motion.text initial={false} animate={{ x: faces.leftCenter.sx, y: faces.leftCenter.sy + 3 }} transition={springCfg} textAnchor="middle" className="v3d-prism-sub" style={{ fill: textColor, fontSize: `${subFontSize}px`, opacity: 0.85 }} direction="ltr" pointerEvents="none">
          {subLabel}
        </motion.text>
      )}
      {subLabel !== '' && subPlacement === 'below' && (
        <motion.text initial={false} animate={{ x: belowAnchor.sx, y: belowAnchor.sy + 14 }} transition={springCfg} textAnchor="middle" className="v3d-index-label" style={{ fontSize: `${subFontSize}px` }} direction="ltr" pointerEvents="none">
          {subLabel}
        </motion.text>
      )}
    </motion.g>
  );
}

/**
 * Studio-grade rounded isometric tile centered locally at (0, 0) with a decoupled
 * floor shadow so GPU-accelerated translate/lift creates crisp vertical separation.
 */
export function IsoRoundedBlock({
  x = 0,
  y = 0,
  z = 0,
  w = 0.86,
  d = 0.96,
  h = 0.46,
  r = 0.14,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
  material = 'neutral',
  label = '',
  opacity = 1,
  selected = false,
  glow = false,
  showShadow = true,
  fontSize = 13,
  reducedMotion = false,
  interactive = false,
  ariaLabel = '',
  onClick = null,
}) {
  const opts = { unit, pitchDeg, yawDeg };
  const floorPt = projectIso(x, y, 0, opts);
  const liftedPt = projectIso(x, y, z, opts);
  const liftPx = floorPt.sy - liftedPt.sy;
  const localFaces = buildRoundedPrismFaces({
    x: 0,
    y: 0,
    z: 0,
    w,
    d,
    h,
    r,
    unit,
    pitchDeg,
    yawDeg,
    shadowFloorZ: 0,
  });

  const textColor = `var(--v3d-${material}-ink)`;
  const strokeColor = selected ? 'var(--accent-signal-fill)' : 'var(--v3d-outline-soft)';
  const strokeW = selected ? 2.2 : 0.95;
  const springCfg = reducedMotion
    ? { duration: 0.01 }
    : { type: 'spring', stiffness: 310, damping: 28, mass: 0.72 };

  const labelStr = label === null || label === undefined ? '' : String(label);
  const computedFontSize =
    labelStr.length >= 5 ? fontSize * 0.74 : labelStr.length >= 4 ? fontSize * 0.86 : fontSize;
  const shadowScale = 1 + Math.min(0.22, Math.max(0, liftPx) * 0.004);
  const shadowOp = Math.max(0.08, 0.25 - Math.max(0, liftPx) * 0.003);

  const handleKeyDown = (e) => {
    if (!interactive || !onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick(e);
    }
  };

  return (
    <motion.g
      className={`v3d-prism ${interactive ? 'is-interactive' : ''} ${selected ? 'is-selected' : ''}`}
      initial={false}
      animate={{ x: floorPt.sx, y: floorPt.sy, opacity }}
      transition={springCfg}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? ariaLabel || labelStr : undefined}
      aria-pressed={interactive ? selected : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
    >
      {/* Decoupled shadow stays anchored on the tray floor while block lifts */}
      {showShadow && (
        <motion.path
          d={localFaces.shadow}
          fill="var(--v3d-shadow-color)"
          filter={`url(#${idPrefix}-shadow-tight)`}
          style={{ transformOrigin: '0px 0px' }}
          initial={false}
          animate={{ scale: shadowScale, opacity: shadowOp }}
          transition={springCfg}
          pointerEvents="none"
        />
      )}

      {/* Lifting tile group moved strictly via GPU transform */}
      <motion.g
        initial={false}
        animate={{ y: -liftPx }}
        transition={springCfg}
        filter={glow ? `url(#${idPrefix}-glow)` : undefined}
      >
        <path d={localFaces.skirt} fill={`url(#${idPrefix}-${material}-left)`} />
        <path d={localFaces.rightShade} fill="rgba(22, 18, 14, 0.14)" pointerEvents="none" />
        <path d={localFaces.top} fill={`url(#${idPrefix}-${material}-top)`} />
        <path d={localFaces.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.45" strokeLinecap="round" pointerEvents="none" />
        <path d={localFaces.crease} fill="none" stroke="var(--v3d-crease)" strokeWidth="0.9" pointerEvents="none" />
        <path d={localFaces.outline} fill="none" stroke={strokeColor} strokeWidth={strokeW} strokeLinejoin="round" pointerEvents="none" />

        {labelStr !== '' && (
          <text
            x={localFaces.topCenter.sx}
            y={localFaces.topCenter.sy + 4.5}
            textAnchor="middle"
            className="v3d-prism-label"
            style={{ fill: textColor, fontSize: `${computedFontSize}px` }}
            direction="ltr"
            pointerEvents="none"
          >
            {labelStr}
          </text>
        )}
      </motion.g>
    </motion.g>
  );
}

/**
 * Low-profile rounded 3D architectural station platform / floor deck.
 */
export function IsoPlinth({
  x = 0,
  y = 0,
  z = -0.18,
  w = 2,
  d = 2,
  h = 0.18,
  r = 0.22,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
  material = 'plinth',
  error = false,
  title = '',
  subtitle = '',
  titleOnPlane = false,
}) {
  const faces = buildRoundedPrismFaces({
    x,
    y,
    z,
    w,
    d,
    h,
    r,
    unit,
    pitchDeg,
    yawDeg,
    shadowFloorZ: z - 0.01,
  });
  const titlePt = projectIso(x, y - d * 0.62, z + h + 0.06, { unit, pitchDeg, yawDeg });
  const subPt = projectIso(x, y + d * 0.68, z + h + 0.02, { unit, pitchDeg, yawDeg });

  return (
    <g className="v3d-plinth" pointerEvents="none">
      <path
        d={faces.shadow}
        fill="var(--v3d-shadow-color)"
        opacity={0.18}
        filter={`url(#${idPrefix}-shadow-soft)`}
      />
      <path d={faces.skirt} fill={`url(#${idPrefix}-${material}-left)`} />
      <path d={faces.rightShade} fill="rgba(22, 18, 14, 0.12)" />
      <path
        d={faces.top}
        fill={error ? 'var(--state-error-soft)' : `url(#${idPrefix}-${material}-top)`}
      />
      <path
        d={faces.bevel}
        fill="none"
        stroke="var(--v3d-bevel)"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d={faces.outline}
        fill="none"
        stroke={error ? 'var(--state-error)' : 'var(--v3d-plinth-outline)'}
        strokeWidth={error ? 1.9 : 1}
        strokeLinejoin="round"
      />
      {title && (
        <text
          x={titleOnPlane ? 0 : titlePt.sx}
          y={titleOnPlane ? 0 : titlePt.sy}
          transform={titleOnPlane ? isoTopTextTransform(titlePt.sx, titlePt.sy, pitchDeg, yawDeg) : undefined}
          textAnchor="middle"
          className="v3d-station-title"
          direction="ltr"
        >
          {title}
        </text>
      )}
      {subtitle && (
        <text
          x={subPt.sx}
          y={subPt.sy + 12}
          textAnchor="middle"
          className="v3d-station-sub"
          direction="ltr"
        >
          {subtitle}
        </text>
      )}
    </g>
  );
}

/**
 * Miniature brushed-brass stanchion posts connected by draped velvet guide ropes.
 */
export function IsoStanchionRope({
  points = [],
  postHeight = 0.72,
  sag = 9,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
  ropeColor = 'var(--v3d-rope-color)',
}) {
  if (!points.length) return null;
  const opts = { unit, pitchDeg, yawDeg };
  const projected = points.map((pt) => {
    const base = projectIso(pt.x, pt.y, pt.z ?? 0, opts);
    const top = projectIso(pt.x, pt.y, (pt.z ?? 0) + postHeight, opts);
    const hook = projectIso(pt.x, pt.y, (pt.z ?? 0) + postHeight * 0.84, opts);
    return { base, top, hook };
  });

  return (
    <g className="v3d-stanchions" pointerEvents="none">
      {/* Velvet catenary ropes between consecutive stanchions */}
      {projected.slice(0, -1).map((a, idx) => {
        const b = projected[idx + 1];
        const midX = (a.hook.sx + b.hook.sx) / 2;
        const midY = (a.hook.sy + b.hook.sy) / 2 + sag;
        const pathD = `M${a.hook.sx},${a.hook.sy} Q${midX},${midY} ${b.hook.sx},${b.hook.sy}`;
        return (
          <g key={`rope-${idx}`}>
            <path d={pathD} fill="none" stroke="rgba(0,0,0,0.16)" strokeWidth="2.8" strokeLinecap="round" transform="translate(0, 1.5)" />
            <path d={pathD} fill="none" stroke={ropeColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d={pathD} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="0.8" strokeLinecap="round" transform="translate(0, -0.6)" />
          </g>
        );
      })}

      {/* Brushed brass posts with weighted bases & spherical finials */}
      {projected.map((p, idx) => (
        <g key={`post-${idx}`}>
          <ellipse cx={p.base.sx + 2} cy={p.base.sy + 1.5} rx={6.5} ry={3.3} fill="var(--v3d-shadow-color)" opacity={0.2} />
          <ellipse cx={p.base.sx} cy={p.base.sy} rx={5.8} ry={3} fill={`url(#${idPrefix}-brass-post)`} stroke="var(--v3d-brass-lo)" strokeWidth="0.7" />
          <rect
            x={p.top.sx - 1.9}
            y={p.top.sy}
            width={3.8}
            height={Math.max(2, p.base.sy - p.top.sy)}
            rx={1.2}
            fill={`url(#${idPrefix}-brass-post)`}
            stroke="var(--v3d-brass-lo)"
            strokeWidth="0.55"
          />
          <circle cx={p.top.sx} cy={p.top.sy - 1.4} r={3.1} fill="var(--v3d-brass-hi)" stroke="var(--v3d-brass-lo)" strokeWidth="0.6" />
          <circle cx={p.top.sx - 1} cy={p.top.sy - 2.3} r={0.95} fill="#fff" opacity={0.65} />
        </g>
      ))}
    </g>
  );
}

/**
 * Floating callout pin-tag pointing cleanly down at a hero element.
 */
export function IsoCalloutPin({
  x = 0,
  y = 0,
  z = 1,
  screenX = null,
  screenY = null,
  stemHeight = 26,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  label = '',
  tone = 'brand',
  reducedMotion = false,
}) {
  const base =
    screenX !== null && screenY !== null
      ? { sx: screenX, sy: screenY }
      : projectIso(x, y, z, { unit, pitchDeg, yawDeg });
  const stemPx = stemHeight > 5 ? stemHeight : projectIso(x, y, z, { unit, pitchDeg, yawDeg }).sy - projectIso(x, y, z + stemHeight, { unit, pitchDeg, yawDeg }).sy;
  const textLen = String(label).length;
  const pillW = Math.max(32, textLen * 7.2 + 14);
  const pillH = 18;
  const springCfg = reducedMotion
    ? { duration: 0.01 }
    : { type: 'spring', stiffness: 300, damping: 27, mass: 0.72 };

  return (
    <motion.g
      className={`v3d-pin v3d-pin--${tone}`}
      initial={false}
      animate={{ x: base.sx, y: base.sy }}
      transition={springCfg}
      pointerEvents="none"
    >
      <line
        x1={0}
        y1={0}
        x2={0}
        y2={-stemPx}
        stroke={`var(--v3d-pin-${tone}-stroke)`}
        strokeWidth="1.4"
        strokeDasharray="2.8 2.2"
      />
      <circle cx={0} cy={0} r="2.6" fill={`var(--v3d-pin-${tone}-bg)`} />
      <rect
        x={-pillW / 2}
        y={-stemPx - pillH}
        width={pillW}
        height={pillH}
        rx="9"
        fill={`var(--v3d-pin-${tone}-bg)`}
        stroke={`var(--v3d-pin-${tone}-stroke)`}
        strokeWidth="1.05"
      />
      <text
        x={0}
        y={-stemPx - pillH / 2 + 3.4}
        textAnchor="middle"
        className="v3d-pin-text"
        style={{ fill: `var(--v3d-pin-${tone}-fg)` }}
        direction="ltr"
      >
        {label}
      </text>
    </motion.g>
  );
}

/**
 * Animated dashed 3D connector arrow between two projected world coordinates.
 */
export function IsoFlowArrow({
  from,
  to,
  arcLift = 0,
  idPrefix = 'v3d',
  tone = 'default',
  active = false,
}) {
  const midX = (from.sx + to.sx) / 2;
  const midY = (from.sy + to.sy) / 2 - arcLift;
  const pathD = `M${from.sx},${from.sy} Q${midX},${midY} ${to.sx},${to.sy}`;
  const markerId = tone === 'signal' ? `${idPrefix}-arrow-signal` : `${idPrefix}-arrow`;

  return (
    <path
      d={pathD}
      fill="none"
      className={`v3d-flow-arrow ${active ? 'is-active' : ''} ${tone === 'signal' ? 'is-signal' : ''}`}
      strokeDasharray="5 4"
      markerEnd={`url(#${markerId})`}
      pointerEvents="none"
    />
  );
}

/**
 * Tactile rounded 3D CPU chip package with dual brushed gull-wing pins and quantum arc.
 */
export function IsoCpuChip({
  x = 0,
  y = 0,
  z = 0,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
  active = false,
  quantumRatio = 0,
  label = 'CPU',
}) {
  const opts = { unit, pitchDeg, yawDeg };
  const body = buildRoundedPrismFaces({ x, y, z, w: 1.72, d: 1.72, h: 0.34, r: 0.16, ...opts, shadowFloorZ: 0 });
  const cap = buildRoundedPrismFaces({ x, y, z: z + 0.34, w: 1.18, d: 1.18, h: 0.14, r: 0.12, ...opts, shadowFloorZ: z + 0.34 });

  const pinOffsets = [-0.58, -0.35, -0.12, 0.12, 0.35, 0.58];
  const leftPins = pinOffsets.map((off) => ({
    a: projectIso(x + off, y + 0.85, z + 0.11, opts),
    b: projectIso(x + off, y + 1.07, z + 0.01, opts),
  }));
  const rightPins = pinOffsets.map((off) => ({
    a: projectIso(x + 0.85, y + off, z + 0.11, opts),
    b: projectIso(x + 1.07, y + off, z + 0.01, opts),
  }));

  const dieCenter = cap.topCenter;
  const ringR = 23;
  const circ = 2 * Math.PI * ringR;
  const dashOffset = circ * (1 - Math.max(0, Math.min(1, quantumRatio)));

  return (
    <g className={`v3d-cpu-chip ${active ? 'is-active' : ''}`} pointerEvents="none">
      <path d={body.shadow} fill="var(--v3d-shadow-color)" opacity={0.26} filter={`url(#${idPrefix}-shadow-soft)`} />

      {leftPins.map((p, i) => (
        <line key={`lp-${i}`} x1={p.a.sx} y1={p.a.sy} x2={p.b.sx} y2={p.b.sy} stroke="var(--v3d-pin-metal)" strokeWidth="2.9" strokeLinecap="round" />
      ))}
      {rightPins.map((p, i) => (
        <line key={`rp-${i}`} x1={p.a.sx} y1={p.a.sy} x2={p.b.sx} y2={p.b.sy} stroke="var(--v3d-pin-metal-dark)" strokeWidth="2.9" strokeLinecap="round" />
      ))}

      <path d={body.skirt} fill={`url(#${idPrefix}-plinth-left)`} />
      <path d={body.rightShade} fill="rgba(22, 18, 14, 0.14)" />
      <path d={body.top} fill={`url(#${idPrefix}-plinth-top)`} />
      <path d={body.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.4" strokeLinecap="round" />
      <path d={body.outline} fill="none" stroke="var(--v3d-plinth-outline)" strokeWidth="1.15" strokeLinejoin="round" />

      <path d={cap.skirt} fill={`url(#${idPrefix}-chip-left)`} />
      <path d={cap.rightShade} fill="rgba(0,0,0,0.22)" />
      <path d={cap.top} fill={`url(#${idPrefix}-chip-top)`} />
      <path d={cap.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.15" opacity={0.55} strokeLinecap="round" />
      <path d={cap.outline} fill="none" stroke={active ? 'var(--brand-primary)' : 'var(--v3d-outline-soft)'} strokeWidth={active ? 1.8 : 1.05} strokeLinejoin="round" />

      {/* Quantum / Progress luminous ring */}
      <g transform={`translate(${dieCenter.sx}, ${dieCenter.sy}) scale(1, 0.56)`}>
        <circle cx={0} cy={0} r={ringR} fill="none" stroke="var(--v3d-grid-line)" strokeWidth="3.8" />
        {active && quantumRatio > 0 && (
          <circle
            cx={0}
            cy={0}
            r={ringR}
            fill="none"
            stroke="var(--accent-signal-fill)"
            strokeWidth="3.8"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform="rotate(-90)"
          />
        )}
      </g>

      <text x={dieCenter.sx} y={dieCenter.sy + 4} textAnchor="middle" className="v3d-cpu-label" direction="ltr">
        {label}
      </text>
    </g>
  );
}
