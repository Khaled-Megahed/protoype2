/**
 * Pure Procedural 3D Isometric Math & Camera Framing Utilities for SIMULAR viz3d.
 * Zero framework or GPU dependencies — produces deterministic SVG coordinates/paths.
 */

export const CAMERA_PRESETS = [
  { id: 'iso', labelAr: 'منظور ثلاثي', labelEn: 'Isometric', pitchDeg: 30, yawDeg: 0 },
  { id: 'elevated', labelAr: 'علوي', labelEn: 'Elevated', pitchDeg: 42, yawDeg: 0 },
  { id: 'front', labelAr: 'أمامي', labelEn: 'Front Tilt', pitchDeg: 19, yawDeg: 0 },
];

const DEG_TO_RAD = Math.PI / 180;
const ISO_SPREAD_X = Math.cos(30 * DEG_TO_RAD); // ~0.8660

export function round2(n) {
  return Math.round(n * 100) / 100;
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function getCameraPreset(id) {
  return CAMERA_PRESETS.find((p) => p.id === id) || CAMERA_PRESETS[0];
}

/**
 * Projects a 3D world point (x, y, z) into 2D SVG screen coordinates (sx, sy).
 * World axes:
 *   +x → right-down isometric axis
 *   +y → left-down isometric axis (front-left)
 *   +z → straight up (elevation)
 */
export function projectIso(
  x,
  y,
  z = 0,
  { unit = 1, pitchDeg = 30, yawDeg = 0, originX = 0, originY = 0 } = {}
) {
  const safePitch = clamp(Number.isFinite(pitchDeg) ? pitchDeg : 30, 14, 54);
  const safeYaw = clamp(Number.isFinite(yawDeg) ? yawDeg : 0, -16, 16);

  const yawRad = safeYaw * DEG_TO_RAD;
  const pitchRad = safePitch * DEG_TO_RAD;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  // Apply gentle horizontal orbit around Z
  const rx = x * cosY - y * sinY;
  const ry = x * sinY + y * cosY;

  const sinP = Math.sin(pitchRad);
  const elevScale = Math.cos(pitchRad * 0.55);

  const sx = originX + (rx - ry) * ISO_SPREAD_X * unit;
  const sy = originY + (rx + ry) * sinP * unit - z * elevScale * unit;

  return { sx: round2(sx), sy: round2(sy) };
}

/**
 * Exact inverse of `projectIso(x, y, 0, opts)` mapping a 2D SVG world point
 * (sx, sy) back onto the horizontal z = 0 isometric plane for hit-testing.
 */
export function unprojectIso(
  sx,
  sy,
  { unit = 1, pitchDeg = 30, yawDeg = 0, originX = 0, originY = 0 } = {}
) {
  const safeUnit = Math.max(1e-4, Number.isFinite(unit) ? unit : 1);
  const safePitch = clamp(Number.isFinite(pitchDeg) ? pitchDeg : 30, 14, 54);
  const safeYaw = clamp(Number.isFinite(yawDeg) ? yawDeg : 0, -16, 16);

  const yawRad = safeYaw * DEG_TO_RAD;
  const pitchRad = safePitch * DEG_TO_RAD;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const sinP = Math.max(1e-4, Math.sin(pitchRad));

  const a = (sx - originX) / (ISO_SPREAD_X * safeUnit);
  const b = (sy - originY) / (sinP * safeUnit);
  const rx = (a + b) / 2;
  const ry = (b - a) / 2;

  const x = rx * cosY + ry * sinY;
  const y = -rx * sinY + ry * cosY;
  return { x: round2(x), y: round2(y) };
}

function ptsToPath(pts, closed = true) {
  if (!pts.length) return '';
  const body = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.sx},${p.sy}`).join(' ');
  return closed ? `${body} Z` : body;
}

/**
 * Builds the multi-pass SVG face paths for an axis-aligned 3D rectangular prism
 * centered horizontally at (x, y) spanning [x - w/2, x + w/2] × [y - d/2, y + d/2]
 * and vertically from z to z + h.
 */
export function buildPrismFaces({
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  d = 1,
  h = 0.5,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  originX = 0,
  originY = 0,
  shadowFloorZ = 0,
} = {}) {
  const projOpts = { unit, pitchDeg, yawDeg, originX, originY };
  const hw = w / 2;
  const hd = d / 2;

  const x0 = x - hw;
  const x1 = x + hw;
  const y0 = y - hd;
  const y1 = y + hd;
  const z0 = z;
  const z1 = z + h;

  // Top corners: back (x0,y0), right (x1,y0), front (x1,y1), left (x0,y1)
  const tBack = projectIso(x0, y0, z1, projOpts);
  const tRight = projectIso(x1, y0, z1, projOpts);
  const tFront = projectIso(x1, y1, z1, projOpts);
  const tLeft = projectIso(x0, y1, z1, projOpts);

  // Bottom corners visible from front-top camera
  const bRight = projectIso(x1, y0, z0, projOpts);
  const bFront = projectIso(x1, y1, z0, projOpts);
  const bLeft = projectIso(x0, y1, z0, projOpts);

  // Altitude-aware ground shadow subtly shifts & expands as block lifts
  const altitude = Math.max(0, z - shadowFloorZ);
  const shExpand = 1 + Math.min(0.18, altitude * 0.06);
  const shOffX = 0.07 + altitude * 0.09;
  const shOffY = 0.09 + altitude * 0.07;
  const shW = hw * shExpand;
  const shD = hd * shExpand;
  const sBack = projectIso(x + shOffX - shW, y + shOffY - shD, shadowFloorZ, projOpts);
  const sRight = projectIso(x + shOffX + shW, y + shOffY - shD, shadowFloorZ, projOpts);
  const sFront = projectIso(x + shOffX + shW, y + shOffY + shD, shadowFloorZ, projOpts);
  const sLeft = projectIso(x + shOffX - shW, y + shOffY + shD, shadowFloorZ, projOpts);

  const shadowOpacity = round2(clamp(0.24 - altitude * 0.05, 0.07, 0.24));

  return {
    shadow: ptsToPath([sBack, sRight, sFront, sLeft]),
    shadowOpacity,
    left: ptsToPath([tLeft, tFront, bFront, bLeft]),
    right: ptsToPath([tFront, tRight, bRight, bFront]),
    top: ptsToPath([tBack, tRight, tFront, tLeft]),
    bevel: ptsToPath([tLeft, tFront, tRight], false),
    outline: ptsToPath([tBack, tRight, bRight, bFront, bLeft, tLeft]),
    topCenter: projectIso(x, y, z1, projOpts),
    leftCenter: projectIso(x, y1, z0 + h / 2, projOpts),
    rightCenter: projectIso(x1, y, z0 + h / 2, projOpts),
    pinAnchor: projectIso(x, y, z1 + 0.06, projOpts),
    corners: { tBack, tRight, tFront, tLeft, bRight, bFront, bLeft },
  };
}

/**
 * Computes a bounded visible slice window around `focusIndex` so large arrays
 * (up to 100,000 items) always render at O(1) DOM cost in 3D scenes.
 */
export function computeVisibleWindow(totalLength, focusIndex = 0, maxVisible = 11) {
  const len = Math.max(0, Math.floor(Number(totalLength) || 0));
  const cap = Math.max(1, Math.floor(Number(maxVisible) || 11));

  if (len === 0) {
    return {
      start: 0,
      end: 0,
      hasLeftMore: false,
      hasRightMore: false,
      hiddenLeft: 0,
      hiddenRight: 0,
    };
  }

  if (len <= cap) {
    return {
      start: 0,
      end: len,
      hasLeftMore: false,
      hasRightMore: false,
      hiddenLeft: 0,
      hiddenRight: 0,
    };
  }

  const safeFocus = clamp(
    Number.isFinite(focusIndex) ? Math.floor(focusIndex) : 0,
    0,
    len - 1
  );
  const half = Math.floor(cap / 2);
  let start = safeFocus - half;
  let end = start + cap;

  if (start < 0) {
    start = 0;
    end = cap;
  } else if (end > len) {
    end = len;
    start = len - cap;
  }

  return {
    start,
    end,
    hasLeftMore: start > 0,
    hasRightMore: end < len,
    hiddenLeft: start,
    hiddenRight: len - end,
  };
}

/**
 * Computes a centered SVG viewBox string supporting smooth camera zoom & focus panning.
 */
export function computeSceneViewBox({
  width = 760,
  height = 360,
  focusX = 0,
  focusY = 0,
  zoom = 1,
  minZoom = 1,
  maxZoom = 1.45,
} = {}) {
  const safeZoom = clamp(Number.isFinite(zoom) ? zoom : 1, minZoom, maxZoom);
  const w = round2(width / safeZoom);
  const h = round2(height / safeZoom);
  const x = round2(focusX - w / 2);
  const y = round2(focusY - h / 2);
  return { x, y, w, h, str: `${x} ${y} ${w} ${h}` };
}

/**
 * Builds smooth rounded-corner isometric prism paths using quadratic Bezier corners
 * on the top plane and a continuous front-visible extruded skirt with directional shade.
 */
export function buildRoundedPrismFaces({
  x = 0,
  y = 0,
  z = 0,
  w = 1,
  d = 1,
  h = 0.5,
  r = 0.16,
  unit = 36,
  pitchDeg = 30,
  yawDeg = 0,
  originX = 0,
  originY = 0,
  shadowFloorZ = 0,
} = {}) {
  const opts = { unit, pitchDeg, yawDeg, originX, originY };
  const hw = w / 2;
  const hd = d / 2;
  const cr = Math.max(0.01, Math.min(r, w * 0.42, d * 0.42));

  const x0 = x - hw;
  const x1 = x + hw;
  const y0 = y - hd;
  const y1 = y + hd;
  const z0 = z;
  const z1 = z + h;

  const p = (px, py, pz) => projectIso(px, py, pz, opts);

  // Build rounded rectangle loop at any elevation z:
  // Order: back-left → back → back-right → right → front-right → front → front-left → left
  const topLoop = (elev) => {
    const cBack = p(x0, y0, elev);
    const cRight = p(x1, y0, elev);
    const cFront = p(x1, y1, elev);
    const cLeft = p(x0, y1, elev);

    const b1 = p(x0, y0 + cr, elev);
    const b2 = p(x0 + cr, y0, elev);
    const r1 = p(x1 - cr, y0, elev);
    const r2 = p(x1, y0 + cr, elev);
    const f1 = p(x1, y1 - cr, elev);
    const f2 = p(x1 - cr, y1, elev);
    const l1 = p(x0 + cr, y1, elev);
    const l2 = p(x0, y1 - cr, elev);

    return {
      path:
        `M${b1.sx},${b1.sy} ` +
        `Q${cBack.sx},${cBack.sy} ${b2.sx},${b2.sy} ` +
        `L${r1.sx},${r1.sy} ` +
        `Q${cRight.sx},${cRight.sy} ${r2.sx},${r2.sy} ` +
        `L${f1.sx},${f1.sy} ` +
        `Q${cFront.sx},${cFront.sy} ${f2.sx},${f2.sy} ` +
        `L${l1.sx},${l1.sy} ` +
        `Q${cLeft.sx},${cLeft.sy} ${l2.sx},${l2.sy} Z`,
      pts: { cBack, cRight, cFront, cLeft, b1, b2, r1, r2, f1, f2, l1, l2 },
    };
  };

  const t = topLoop(z1);
  const b = topLoop(z0);

  // Sample extreme side tangents for the visible front-wrapping skirt
  const tLeftMid = p(x0, y1 - cr, z1);
  const bLeftMid = p(x0, y1 - cr, z0);
  const tRightMid = p(x1, y0 + cr, z1);
  const bRightMid = p(x1, y0 + cr, z0);

  const skirt =
    `M${tLeftMid.sx},${tLeftMid.sy} ` +
    `Q${t.pts.cLeft.sx},${t.pts.cLeft.sy} ${t.pts.l1.sx},${t.pts.l1.sy} ` +
    `L${t.pts.f2.sx},${t.pts.f2.sy} ` +
    `Q${t.pts.cFront.sx},${t.pts.cFront.sy} ${t.pts.f1.sx},${t.pts.f1.sy} ` +
    `L${tRightMid.sx},${tRightMid.sy} ` +
    `L${bRightMid.sx},${bRightMid.sy} ` +
    `Q${b.pts.cRight.sx},${b.pts.cRight.sy} ${b.pts.f1.sx},${b.pts.f1.sy} ` +
    `L${b.pts.f1.sx},${b.pts.f1.sy} ` +
    `Q${b.pts.cFront.sx},${b.pts.cFront.sy} ${b.pts.f2.sx},${b.pts.f2.sy} ` +
    `L${b.pts.l1.sx},${b.pts.l1.sy} ` +
    `Q${b.pts.cLeft.sx},${b.pts.cLeft.sy} ${bLeftMid.sx},${bLeftMid.sy} Z`;

  // Right-side shadow overlay splits cleanly at the front-most apex
  const rightShade =
    `M${t.pts.f2.sx},${t.pts.f2.sy} ` +
    `Q${t.pts.cFront.sx},${t.pts.cFront.sy} ${t.pts.f1.sx},${t.pts.f1.sy} ` +
    `L${tRightMid.sx},${tRightMid.sy} ` +
    `L${bRightMid.sx},${bRightMid.sy} ` +
    `Q${b.pts.cRight.sx},${b.pts.cRight.sy} ${b.pts.f1.sx},${b.pts.f1.sy} ` +
    `Q${b.pts.cFront.sx},${b.pts.cFront.sy} ${b.pts.f2.sx},${b.pts.f2.sy} Z`;

  // Inner top-front specular highlight bevel (shifted slightly inward)
  const bevel =
    `M${t.pts.l2.sx},${round2(t.pts.l2.sy + 1.1)} ` +
    `Q${t.pts.cLeft.sx},${round2(t.pts.cLeft.sy + 1.1)} ${t.pts.l1.sx},${round2(t.pts.l1.sy + 1.1)} ` +
    `L${t.pts.f2.sx},${round2(t.pts.f2.sy + 1.1)} ` +
    `Q${t.pts.cFront.sx},${round2(t.pts.cFront.sy + 1.1)} ${t.pts.f1.sx},${round2(t.pts.f1.sy + 1.1)} ` +
    `L${t.pts.r2.sx},${round2(t.pts.r2.sy + 1.1)}`;

  // Soft crease line just beneath the front rim lip
  const crease =
    `M${t.pts.l1.sx},${round2(t.pts.l1.sy + 2.8)} ` +
    `L${t.pts.f2.sx},${round2(t.pts.f2.sy + 2.8)} ` +
    `Q${t.pts.cFront.sx},${round2(t.pts.cFront.sy + 2.8)} ${t.pts.f1.sx},${round2(t.pts.f1.sy + 2.8)} ` +
    `L${t.pts.r2.sx},${round2(t.pts.r2.sy + 2.8)}`;

  // Continuous outer contour
  const outline =
    `M${t.pts.b1.sx},${t.pts.b1.sy} ` +
    `Q${t.pts.cBack.sx},${t.pts.cBack.sy} ${t.pts.b2.sx},${t.pts.b2.sy} ` +
    `L${t.pts.r1.sx},${t.pts.r1.sy} ` +
    `Q${t.pts.cRight.sx},${t.pts.cRight.sy} ${tRightMid.sx},${tRightMid.sy} ` +
    `L${bRightMid.sx},${bRightMid.sy} ` +
    `Q${b.pts.cRight.sx},${b.pts.cRight.sy} ${b.pts.f1.sx},${b.pts.f1.sy} ` +
    `Q${b.pts.cFront.sx},${b.pts.cFront.sy} ${b.pts.f2.sx},${b.pts.f2.sy} ` +
    `L${b.pts.l1.sx},${b.pts.l1.sy} ` +
    `Q${b.pts.cLeft.sx},${b.pts.cLeft.sy} ${bLeftMid.sx},${bLeftMid.sy} ` +
    `L${tLeftMid.sx},${tLeftMid.sy} Z`;

  // Altitude-aware blurred ground shadow directly below footprint
  const altitude = Math.max(0, z - shadowFloorZ);
  const shExpand = 1 + Math.min(0.2, altitude * 0.065);
  const shOffX = 0.05 + altitude * 0.08;
  const shOffY = 0.09 + altitude * 0.07;
  const shW = hw * shExpand;
  const shD = hd * shExpand;
  const shR = Math.min(cr * shExpand, shW * 0.45, shD * 0.45);
  const sCBack = p(x + shOffX - shW, y + shOffY - shD, shadowFloorZ);
  const sCRight = p(x + shOffX + shW, y + shOffY - shD, shadowFloorZ);
  const sCFront = p(x + shOffX + shW, y + shOffY + shD, shadowFloorZ);
  const sCLeft = p(x + shOffX - shW, y + shOffY + shD, shadowFloorZ);
  const sb1 = p(x + shOffX - shW, y + shOffY - shD + shR, shadowFloorZ);
  const sb2 = p(x + shOffX - shW + shR, y + shOffY - shD, shadowFloorZ);
  const sr1 = p(x + shOffX + shW - shR, y + shOffY - shD, shadowFloorZ);
  const sr2 = p(x + shOffX + shW, y + shOffY - shD + shR, shadowFloorZ);
  const sf1 = p(x + shOffX + shW, y + shOffY + shD - shR, shadowFloorZ);
  const sf2 = p(x + shOffX + shW - shR, y + shOffY + shD, shadowFloorZ);
  const sl1 = p(x + shOffX - shW + shR, y + shOffY + shD, shadowFloorZ);
  const sl2 = p(x + shOffX - shW, y + shOffY + shD - shR, shadowFloorZ);

  const shadow =
    `M${sb1.sx},${sb1.sy} ` +
    `Q${sCBack.sx},${sCBack.sy} ${sb2.sx},${sb2.sy} ` +
    `L${sr1.sx},${sr1.sy} ` +
    `Q${sCRight.sx},${sCRight.sy} ${sr2.sx},${sr2.sy} ` +
    `L${sf1.sx},${sf1.sy} ` +
    `Q${sCFront.sx},${sCFront.sy} ${sf2.sx},${sf2.sy} ` +
    `L${sl1.sx},${sl1.sy} ` +
    `Q${sCLeft.sx},${sCLeft.sy} ${sl2.sx},${sl2.sy} Z`;

  const shadowOpacity = round2(clamp(0.24 - altitude * 0.055, 0.07, 0.24));

  return {
    shadow,
    shadowOpacity,
    skirt,
    rightShade,
    top: t.path,
    bevel,
    crease,
    outline,
    topCenter: p(x, y, z1),
    frontCenter: p(x + hw, y + hd, z0 + h * 0.5),
    leftMid: p(x, y1, z0 + h * 0.5),
    rightMid: p(x1, y, z0 + h * 0.5),
  };
}

/**
 * Returns an SVG matrix(...) transform projecting flat text onto the isometric horizontal plane.
 */
export function isoTopTextTransform(cx = 0, cy = 0, pitchDeg = 30, yawDeg = 0) {
  const vx = projectIso(1, 0, 0, { unit: 1, pitchDeg, yawDeg });
  const vy = projectIso(0, 1, 0, { unit: 1, pitchDeg, yawDeg });
  return `matrix(${round2(vx.sx)} ${round2(vx.sy)} ${round2(vy.sx)} ${round2(vy.sy)} ${round2(cx)} ${round2(cy)})`;
}

/**
 * Returns an SVG matrix(...) transform aligning text along the front-left apron of a tray.
 */
export function isoFrontApronTransform(cx = 0, cy = 0, pitchDeg = 30) {
  const safePitch = clamp(Number.isFinite(pitchDeg) ? pitchDeg : 30, 14, 54);
  const sinP = Math.sin(safePitch * DEG_TO_RAD);
  return `matrix(0.87 ${round2(sinP)} 0 1 ${round2(cx)} ${round2(cy)})`;
}

/**
 * Reconciles a plain values array against previous `[{ id, value }]` entities so
 * unchanged items retain stable monotonic IDs even when callers omit explicit IDs.
 */
export function reconcileStableItems(prevItems = [], nextValues = [], nextIdRef = null, prefix = 'item') {
  const prev = Array.isArray(prevItems) ? prevItems : [];
  const next = Array.isArray(nextValues) ? nextValues : [];
  const used = new Set();

  const allocId = () => {
    if (nextIdRef && typeof nextIdRef.current === 'number') {
      nextIdRef.current += 1;
      return `${prefix}-${nextIdRef.current}`;
    }
    return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
  };

  // Preserve exact prefix matches first (handles Stack push/pop effortlessly)
  const result = new Array(next.length).fill(null);
  let i = 0;
  while (i < prev.length && i < next.length && Object.is(prev[i].value, next[i])) {
    result[i] = prev[i];
    used.add(prev[i].id);
    i += 1;
  }

  // Preserve exact suffix matches (handles Queue dequeue shifting effortlessly)
  let pi = prev.length - 1;
  let ni = next.length - 1;
  while (pi >= i && ni >= i && Object.is(prev[pi].value, next[ni]) && !used.has(prev[pi].id)) {
    result[ni] = prev[pi];
    used.add(prev[pi].id);
    pi -= 1;
    ni -= 1;
  }

  // Match any remaining identical values in-order in O(n) via value -> ID queue map
  const availableByValue = new Map();
  for (let pIdx = i; pIdx <= pi; pIdx += 1) {
    const it = prev[pIdx];
    if (used.has(it.id)) continue;
    let bucket = availableByValue.get(it.value);
    if (!bucket) {
      bucket = [];
      availableByValue.set(it.value, bucket);
    }
    bucket.push(it);
  }

  for (let k = i; k <= ni; k += 1) {
    const bucket = availableByValue.get(next[k]);
    if (bucket && bucket.length > 0) {
      const match = bucket.shift();
      result[k] = match;
      used.add(match.id);
    } else {
      result[k] = { id: allocId(), value: next[k] };
    }
  }

  return result;
}
