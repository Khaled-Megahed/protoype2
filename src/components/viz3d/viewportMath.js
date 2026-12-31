/**
 * Pure deterministic viewport, LOD, adaptive windowing, algorithm tracking,
 * and overview sampling utilities for SIMULAR's scalable visualization system.
 * Zero framework or external dependencies.
 */

export const ZOOM_MIN = 0.55;
export const ZOOM_MAX = 2.4;
export const ZOOM_STEP = 0.25;

function clampVal(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Clamps zoom to [ZOOM_MIN, maxZoom] and keeps (panX, panY) inside safe
 * scene bounds so the user can never lose the visualization offscreen.
 */
export function clampViewportTransform({
  panX = 0,
  panY = 0,
  zoom = 1,
  maxZoom = ZOOM_MAX,
  width = 760,
  height = 370,
} = {}) {
  const safeW = Math.max(100, Number.isFinite(width) ? width : 760);
  const safeH = Math.max(100, Number.isFinite(height) ? height : 370);
  const safeMaxZoom = Math.max(ZOOM_MIN, Number.isFinite(maxZoom) ? maxZoom : ZOOM_MAX);
  const safeZoom = round2(clampVal(Number.isFinite(zoom) ? zoom : 1, ZOOM_MIN, safeMaxZoom));
  const extra = Math.max(0, safeZoom - 1) * 0.48;
  const maxPanX = safeW * (0.42 + extra);
  const maxPanY = safeH * (0.42 + extra);

  return {
    zoom: safeZoom,
    panX: round2(clampVal(Number.isFinite(panX) ? panX : 0, -maxPanX, maxPanX)),
    panY: round2(clampVal(Number.isFinite(panY) ? panY : 0, -maxPanY, maxPanY)),
  };
}

/**
 * Adjusts pan offsets so zooming pivots around normalized cursor/pinch coordinates
 * (`cursorNormX`, `cursorNormY` in [-0.5, 0.5]), then clamps to safe bounds.
 */
export function zoomAroundPoint({
  panX = 0,
  panY = 0,
  zoom = 1,
  nextZoom = 1,
  maxZoom = ZOOM_MAX,
  cursorNormX = 0,
  cursorNormY = 0,
  width = 760,
  height = 370,
} = {}) {
  const safeMaxZoom = Math.max(ZOOM_MIN, Number.isFinite(maxZoom) ? maxZoom : ZOOM_MAX);
  const curZ = clampVal(Number.isFinite(zoom) ? zoom : 1, ZOOM_MIN, safeMaxZoom);
  const targetZ = clampVal(Number.isFinite(nextZoom) ? nextZoom : curZ, ZOOM_MIN, safeMaxZoom);
  const nx = clampVal(Number.isFinite(cursorNormX) ? cursorNormX : 0, -0.5, 0.5);
  const ny = clampVal(Number.isFinite(cursorNormY) ? cursorNormY : 0, -0.5, 0.5);

  const curViewW = width / curZ;
  const curViewH = height / curZ;
  const nextViewW = width / targetZ;
  const nextViewH = height / targetZ;

  // Keep world point under cursor stationary while scaling viewBox
  const nextPanX = panX + nx * (curViewW - nextViewW);
  const nextPanY = panY + ny * (curViewH - nextViewH);

  return clampViewportTransform({
    panX: nextPanX,
    panY: nextPanY,
    zoom: targetZ,
    maxZoom: safeMaxZoom,
    width,
    height,
  });
}

/**
 * Dynamically expands maximum zoom based on total element count so users can
 * inspect individual values even when 500–10,000+ elements are all visible at once.
 */
export function computeDynamicMaxZoom(count = 0) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 16) return 2.8;
  if (n <= 60) return 5;
  if (n <= 200) return 9;
  if (n <= 1200) return 18;
  return 36;
}

/**
 * Maps current zoom factor to Level-of-Detail tier.
 */
export function getLodLevel(zoom = 1) {
  const z = Number.isFinite(zoom) ? zoom : 1;
  if (z < 0.78) return 'overview';
  if (z >= 1.25) return 'detail';
  return 'normal';
}

/**
 * Chooses how many full-size readable 3D items fit comfortably inside the
 * measured container width without shrinking elements into unreadable specks.
 */
export function computeAdaptiveWindowSize(
  containerWidth = 760,
  { compact = false, mode = 'array' } = {}
) {
  const w = Math.max(240, Number.isFinite(containerWidth) ? containerWidth : 760);

  if (mode === 'stack') {
    if (w <= 380) return 5;
    if (compact) return 6;
    return 7;
  }

  if (mode === 'queue') {
    if (w <= 380) return 4;
    if (w <= 540) return 5;
    if (compact) return 6;
    return 7;
  }

  // Default: array / search
  if (compact) {
    return w <= 480 ? 5 : 9;
  }
  if (w <= 380) return 5;
  if (w <= 540) return 7;
  if (w <= 780) return 9;
  return 11;
}

/**
 * Computes the tracked window start index with:
 * - Zero fighting when `followEnabled` is false.
 * - Full-range framing when a Binary Search `[rangeStart..rangeEnd]` fits inside `windowSize`.
 * - Dead-zone hysteresis so consecutive steps in the same region don't jitter the viewport.
 * - Structure-aware anchor modes (`center`, `lead`, `top`, `rear`, `front`).
 */
export function computeTrackedWindowStart({
  totalCount = 0,
  windowSize = 11,
  currentStart = 0,
  focusIndex = 0,
  rangeStart = null,
  rangeEnd = null,
  followEnabled = true,
  anchorMode = 'center',
} = {}) {
  const n = Math.max(0, Math.floor(Number(totalCount) || 0));
  const win = Math.max(1, Math.floor(Number(windowSize) || 1));
  if (n <= win) return 0;

  const maxStart = n - win;
  const clampedStart = clampVal(Math.floor(Number(currentStart) || 0), 0, maxStart);

  if (!followEnabled) {
    return clampedStart;
  }

  const safeFocus = clampVal(
    Number.isFinite(focusIndex) ? Math.floor(focusIndex) : 0,
    0,
    n - 1
  );

  // Frame active search range together whenever it fits inside one readable window
  if (
    typeof rangeStart === 'number' &&
    typeof rangeEnd === 'number' &&
    rangeEnd >= rangeStart &&
    rangeEnd - rangeStart + 1 <= win
  ) {
    const midRange = (rangeStart + rangeEnd) / 2;
    return clampVal(Math.round(midRange - (win - 1) / 2), 0, maxStart);
  }

  // Dead-zone hysteresis prevents unnecessary camera jumping when active item is comfortable
  const margin = win >= 7 ? 1 : 0;
  if (safeFocus >= clampedStart + margin && safeFocus <= clampedStart + win - 1 - margin) {
    return clampedStart;
  }

  if (anchorMode === 'top' || anchorMode === 'rear') {
    return clampVal(safeFocus - win + 1, 0, maxStart);
  }
  if (anchorMode === 'front') {
    return clampVal(safeFocus, 0, maxStart);
  }
  if (anchorMode === 'lead') {
    return clampVal(safeFocus - Math.floor(win * 0.3), 0, maxStart);
  }

  return clampVal(safeFocus - Math.floor(win / 2), 0, maxStart);
}

/**
 * Samples any dataset (from 8 up to 100,000+ items) into `<= maxBuckets` compact
 * overview bars for the OverviewMinimap while guaranteeing exact marking of
 * `focusIndex`, `foundIndex`, and `[low..high]` active range bounds.
 */
export function buildOverviewBuckets(
  values = [],
  {
    maxBuckets = 96,
    low = null,
    high = null,
    focusIndex = null,
    foundIndex = null,
    isLinear = false,
    curIndex = null,
  } = {}
) {
  const n = Array.isArray(values) ? values.length : 0;
  if (n === 0) return [];

  const bucketCount = Math.max(1, Math.min(n, Math.floor(Number(maxBuckets) || 96)));
  const buckets = new Array(bucketCount);

  // Fast global min/max (strided when n > 4000 for O(1) cost on 100K arrays)
  const stride = n > 4000 ? Math.ceil(n / 2000) : 1;
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (let i = 0; i < n; i += stride) {
    const num = Number(values[i]);
    if (Number.isFinite(num)) {
      if (num < minVal) minVal = num;
      if (num > maxVal) maxVal = num;
    }
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }
  const span = Math.max(1, maxVal - minVal);

  const hasFound = typeof foundIndex === 'number' && foundIndex >= 0 && foundIndex < n;
  const hasFocus = typeof focusIndex === 'number' && focusIndex >= 0 && focusIndex < n;
  const hasRange = typeof low === 'number' && typeof high === 'number' && high >= low;

  for (let b = 0; b < bucketCount; b += 1) {
    const start = Math.floor((b * n) / bucketCount);
    const end = Math.max(start, Math.floor(((b + 1) * n) / bucketCount) - 1);

    // Representative sample inside bucket
    const len = end - start + 1;
    const innerStride = len > 40 ? Math.ceil(len / 20) : 1;
    let sum = 0;
    let cnt = 0;
    for (let i = start; i <= end; i += innerStride) {
      const num = Number(values[i]);
      if (Number.isFinite(num)) {
        sum += num;
        cnt += 1;
      }
    }
    const avg = cnt > 0 ? sum / cnt : minVal;
    const normHeight = round2(clampVal(0.22 + ((avg - minVal) / span) * 0.78, 0.22, 1));

    const containsFound = hasFound && foundIndex >= start && foundIndex <= end;
    const containsFocus = hasFocus && focusIndex >= start && focusIndex <= end;
    const isDiscarded = isLinear
      ? typeof curIndex === 'number' && end < curIndex && !hasFound
      : hasRange && (end < low || start > high);

    const state = containsFound
      ? 'found'
      : containsFocus
      ? 'focus'
      : isDiscarded
      ? 'discarded'
      : 'active';

    buckets[b] = { start, end, normHeight, state };
  }

  return buckets;
}

/**
 * Produces adaptive Overview Grid items:
 * - For `n <= 120`: every element individually (`type: 'cell'`).
 * - For `n > 120`: aggregated range blocks (`type: 'block'`, `<= maxBlocks`).
 */
export function buildOverviewBlocks(
  arr = [],
  {
    maxBlocks = 36,
    low = null,
    high = null,
    mid = null,
    curIndex = null,
    foundIndex = null,
    isLinear = false,
  } = {}
) {
  const n = Array.isArray(arr) ? arr.length : 0;
  if (n === 0) return [];

  const hasFound = typeof foundIndex === 'number' && foundIndex >= 0 && foundIndex < n;
  const hasRange = typeof low === 'number' && typeof high === 'number' && high >= low;

  if (n <= 120) {
    return arr.map((val, idx) => {
      const isFocus = isLinear ? idx === curIndex : idx === mid;
      const isFound = hasFound && idx === foundIndex;
      const isLow = !isLinear && idx === low;
      const isHigh = !isLinear && idx === high;
      const isDiscarded = isLinear
        ? typeof curIndex === 'number' && idx < curIndex && !isFound
        : hasRange && (idx < low || idx > high);

      return {
        type: 'cell',
        idx,
        start: idx,
        end: idx,
        val,
        isFocus,
        isFound,
        isLow,
        isHigh,
        isDiscarded,
      };
    });
  }

  const blockCount = Math.max(4, Math.min(n, Math.floor(Number(maxBlocks) || 36)));
  const blocks = new Array(blockCount);

  for (let b = 0; b < blockCount; b += 1) {
    const start = Math.floor((b * n) / blockCount);
    const end = Math.max(start, Math.floor(((b + 1) * n) / blockCount) - 1);
    const count = end - start + 1;

    const innerStride = count > 256 ? Math.ceil(count / 128) : 1;
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = start; i <= end; i += innerStride) {
      const v = Number(arr[i]);
      if (Number.isFinite(v)) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
    // Always include endpoints so sorted range boundaries are exact
    const vStart = Number(arr[start]);
    const vEnd = Number(arr[end]);
    if (Number.isFinite(vStart)) {
      minVal = Math.min(minVal, vStart);
      maxVal = Math.max(maxVal, vStart);
    }
    if (Number.isFinite(vEnd)) {
      minVal = Math.min(minVal, vEnd);
      maxVal = Math.max(maxVal, vEnd);
    }
    if (!Number.isFinite(minVal)) minVal = arr[start];
    if (!Number.isFinite(maxVal)) maxVal = arr[end];

    const isFocus = isLinear
      ? typeof curIndex === 'number' && curIndex >= start && curIndex <= end
      : typeof mid === 'number' && mid >= start && mid <= end;
    const isFound = hasFound && foundIndex >= start && foundIndex <= end;
    const isLow = !isLinear && typeof low === 'number' && low >= start && low <= end;
    const isHigh = !isLinear && typeof high === 'number' && high >= start && high <= end;
    const isDiscarded = isLinear
      ? typeof curIndex === 'number' && end < curIndex && !hasFound
      : hasRange && (end < low || start > high);

    blocks[b] = {
      type: 'block',
      start,
      end,
      minVal,
      maxVal,
      count,
      isFocus,
      isFound,
      isLow,
      isHigh,
      isDiscarded,
      isActiveRange: !isDiscarded,
    };
  }

  return blocks;
}

/**
 * Complete-Overview layout for Stack (ZERO hidden elements for any count).
 * - hero (<=16): full sculpted CeramicPlate3D stack
 * - compact (17..120): every plate as lightweight 3D ceramic glaze disc + hero TOP/selected
 * - dense (>120): every plate as individual rimmed <ellipse data-idx> stacked vertically
 */
export function computeStackCompleteLayout(
  count = 0,
  { compact = false, width = 760, height = 390 } = {}
) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const tier = n <= 16 ? 'hero' : n <= 120 ? 'compact' : 'dense';
  const baseY = compact ? 112 : 122;
  const maxSpan = compact ? Math.min(205, height * 0.64) : Math.min(238, height * 0.66);

  if (tier === 'hero') {
    const stepY = n <= 8 ? 22 : n <= 12 ? 17 : 13.5;
    const plateScale = n <= 8 ? 1 : n <= 12 ? 0.88 : 0.78;
    const plateRx = round2(96 * plateScale);
    const plateRy = round2(28 * plateScale);
    const totalH = Math.max(0, n - 1) * stepY;
    return {
      tier,
      count: n,
      stepY: round2(stepY),
      baseY,
      topY: round2(baseY - totalH),
      plateRx,
      plateRy,
      plateScale,
      maxSpan,
    };
  }

  if (tier === 'compact') {
    const rawStep = maxSpan / Math.max(1, n);
    const stepY = round2(clampVal(rawStep, 1.9, 10));
    const plateRx = compact ? 84 : 98;
    const plateRy = round2(clampVal(22 - (n - 16) * 0.08, 12, 22));
    const totalH = Math.max(0, n - 1) * stepY;
    return {
      tier,
      count: n,
      stepY,
      baseY,
      topY: round2(baseY - totalH),
      plateRx,
      plateRy,
      plateScale: 0.76,
      maxSpan,
    };
  }

  // Dense (>120): stack every single plate Base [0] -> TOP [n-1]
  const stepY = round2(maxSpan / Math.max(1, n));
  const plateRx = compact ? 88 : 104;
  const plateRy = round2(clampVal(14 - Math.log10(Math.max(10, n)) * 2.2, 7.5, 13));
  const totalH = Math.max(0, n - 1) * stepY;
  return {
    tier,
    count: n,
    stepY,
    baseY,
    topY: round2(baseY - totalH),
    plateRx,
    plateRy,
    plateScale: 0.68,
    maxSpan,
  };
}

/**
 * Complete-Overview serpentine FIFO layout for Queue (ZERO hidden elements).
 * - hero (<=10): straight isometric velvet-rope aisle
 * - serpentine (11..120): S-curve lane with MiniQueuePerson for every item 0..n-1
 * - dense (>120): S-curve lane with miniature human silhouette for every item 0..n-1
 */
export function computeQueueCompleteLayout(
  count = 0,
  { compact = false, width = 760, height = 370 } = {}
) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const tier = n <= 10 ? 'hero' : n <= 120 ? 'serpentine' : 'dense';

  if (tier === 'hero') {
    return {
      tier,
      count: n,
      rows: 1,
      cols: Math.max(1, n),
      stepX: 0,
      stepY: 0,
      startX: 0,
      startY: 0,
      boardW: compact ? 520 : 640,
      boardH: compact ? 180 : 210,
      personScale: n <= 6 ? 1 : clampVal(1 - (n - 6) * 0.06, 0.72, 1),
      positions: [],
    };
  }

  const usableW = compact ? Math.min(540, width * 0.86) : Math.min(640, width * 0.84);
  const usableH = compact ? Math.min(188, height * 0.56) : Math.min(224, height * 0.62);
  const centerY = compact ? 16 : 20;

  // Choose serpentine rows so lane aspect feels natural and continuous
  const targetRatio = usableW / Math.max(80, usableH);
  const rows = clampVal(Math.round(Math.sqrt(n / Math.max(1.2, targetRatio * 0.92))), 2, 32);
  const cols = Math.max(2, Math.ceil(n / rows));

  const stepX = cols > 1 ? usableW / (cols - 1) : 0;
  const stepY = rows > 1 ? usableH / (rows - 1) : 0;
  const startX = -usableW / 2;
  const startY = centerY - usableH / 2;

  const personScale =
    tier === 'serpentine'
      ? round2(clampVal(Math.min(stepX / 44, stepY / 42), 0.34, 0.92))
      : round2(clampVal(Math.min(stepX / 18, stepY / 18), 0.16, 0.58));

  const positions = new Array(n);
  for (let idx = 0; idx < n; idx += 1) {
    const row = Math.floor(idx / cols);
    const colInRow = idx % cols;
    const isEvenRow = row % 2 === 0;
    const col = isEvenRow ? colInRow : cols - 1 - colInRow;
    const x = round2(startX + col * stepX);
    const y = round2(startY + row * stepY);
    // Direction pointing toward FRONT (towards lower index)
    const facing = isEvenRow ? -1 : 1;
    positions[idx] = { idx, row, col, x, y, facing };
  }

  return {
    tier,
    count: n,
    rows,
    cols,
    stepX: round2(stepX),
    stepY: round2(stepY),
    startX: round2(startX),
    startY: round2(startY),
    boardW: round2(usableW),
    boardH: round2(usableH),
    centerY,
    personScale,
    positions,
  };
}

/**
 * Complete-Overview 3D Isometric layout for Array / Search (ZERO hidden elements).
 * Keeps the exact original 3D isometric rounded Array tray & shaded blocks at every size:
 * - hero (<=12): single horizontal 3D rounded isometric tray
 * - isoSvg (13..360): multi-row 3D isometric tray with SVG rounded isometric blocks
 * - isoCanvas (>360): multi-row 3D isometric tray with HiDPI Canvas 3-face shaded 3D blocks
 */
export function computeArrayCompleteLayout(
  count = 0,
  { compact = false, width = 760, height = 370 } = {}
) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  const tier =
    n <= 12
      ? 'hero'
      : n <= 360
      ? 'isoSvg'
      : 'isoCanvas';

  const centerX = 0;
  const centerY = compact ? 16 : 18;
  const usableW = compact ? Math.min(560, width * 0.88) : Math.min(680, width * 0.89);
  const usableH = compact ? Math.min(198, height * 0.6) : Math.min(248, height * 0.67);

  if (tier === 'hero') {
    return {
      tier,
      count: n,
      rows: 1,
      cols: Math.max(1, n),
      spacing: n > 10 ? 0.94 : n > 8 ? 1.02 : 1.1,
      tileW: 0.82,
      tileD: 0.9,
      deckW: Math.max(4, n) * (n > 10 ? 0.94 : n > 8 ? 1.02 : 1.1) + 0.85,
      deckD: 1.56,
      isoUnit: compact ? 32 : 39,
      cellW: 0,
      cellH: 0,
      gapX: 0,
      gapY: 0,
      startX: 0,
      startY: 0,
      boardW: usableW,
      boardH: usableH,
      centerX,
      centerY,
    };
  }

  const cols = Math.min(n, Math.max(4, Math.ceil(Math.sqrt(n * 1.25))));
  const rows = Math.max(1, Math.ceil(n / cols));
  const spacing = 1.08;
  const tileW = 0.82;
  const tileD = 0.82;
  const deckW = cols * spacing + 0.9;
  const deckD = rows * spacing + 0.9;

  const spanIsoX = (deckW + deckD) * 0.8660254;
  const spanIsoY = (deckW + deckD) * 0.5 + 1.45;
  const isoUnit = Math.min((width * 0.86) / spanIsoX, (height * 0.74) / spanIsoY);

  // Backward-compatible orthogonal metrics kept populated for shared helpers/tests
  const cellW = Math.max(0.8, tileW * isoUnit);
  const cellH = Math.max(0.8, tileD * isoUnit * 0.65);
  const gapX = Math.max(0, (spacing - tileW) * isoUnit);
  const gapY = Math.max(0, (spacing - tileD) * isoUnit * 0.65);
  const boardW = cols * spacing * isoUnit;
  const boardH = rows * spacing * isoUnit * 0.65;
  const startX = centerX - boardW / 2;
  const startY = centerY - boardH / 2;

  return {
    tier,
    count: n,
    rows,
    cols,
    spacing,
    tileW,
    tileD,
    deckW: round2(deckW),
    deckD: round2(deckD),
    isoUnit: Math.round(isoUnit * 1000) / 1000,
    cellW: round2(cellW),
    cellH: round2(cellH),
    gapX: round2(gapX),
    gapY: round2(gapY),
    startX: round2(startX),
    startY: round2(startY),
    boardW: round2(boardW),
    boardH: round2(boardH),
    centerX,
    centerY,
  };
}

/**
 * World-space (x, y) center of element `idx` on the multi-row 3D isometric Array tray.
 */
export function getArrayIsoCellWorld(layout, idx) {
  const row = Math.floor(idx / layout.cols);
  const col = idx % layout.cols;
  const spacing = layout.spacing || 1.08;
  const x = (col - (layout.cols - 1) / 2) * spacing;
  const y = (row - (layout.rows - 1) / 2) * spacing;
  return { x, y, row, col };
}

/**
 * Pure cell geometry helper for `computeArrayCompleteLayout`.
 */
export function getGridCellRect(layout, idx) {
  const row = Math.floor(idx / layout.cols);
  const col = idx % layout.cols;
  const x = layout.startX + col * (layout.cellW + layout.gapX);
  const y = layout.startY + row * (layout.cellH + layout.gapY);
  return {
    x: round2(x),
    y: round2(y),
    w: layout.cellW,
    h: layout.cellH,
    cx: round2(x + layout.cellW / 2),
    cy: round2(y + layout.cellH / 2),
    row,
    col,
  };
}
