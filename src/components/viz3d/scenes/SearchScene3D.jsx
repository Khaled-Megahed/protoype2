import { useCallback, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Crosshair, X } from 'lucide-react';
import {
  buildPrismFaces,
  buildRoundedPrismFaces,
  isoFrontApronTransform,
  projectIso,
  unprojectIso,
} from '../isoMath';
import { IsoCalloutPin, IsoRoundedBlock } from '../IsoPrimitives';
import { IsoStage } from '../IsoStage';
import {
  computeArrayCompleteLayout,
  computeDynamicMaxZoom,
  getArrayIsoCellWorld,
} from '../viewportMath';

const EMPTY_ARRAY = [];

function resolveCssColor(varName, fallback) {
  if (typeof window === 'undefined' || !document.documentElement) return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return val || fallback;
}

function drawIsoQuad(ctx, p0, p1, p2, p3, ox, oy) {
  ctx.beginPath();
  ctx.moveTo(ox + p0.sx, oy + p0.sy);
  ctx.lineTo(ox + p1.sx, oy + p1.sy);
  ctx.lineTo(ox + p2.sx, oy + p2.sy);
  ctx.lineTo(ox + p3.sx, oy + p3.sy);
  ctx.closePath();
}

function drawIsoOutline(ctx, c, ox, oy) {
  ctx.beginPath();
  ctx.moveTo(ox + c.tBack.sx, oy + c.tBack.sy);
  ctx.lineTo(ox + c.tRight.sx, oy + c.tRight.sy);
  ctx.lineTo(ox + c.bRight.sx, oy + c.bRight.sy);
  ctx.lineTo(ox + c.bFront.sx, oy + c.bFront.sy);
  ctx.lineTo(ox + c.bLeft.sx, oy + c.bLeft.sy);
  ctx.lineTo(ox + c.tLeft.sx, oy + c.tLeft.sy);
  ctx.closePath();
}

function drawBlock3DCanvas(ctx, cx, cy, corners, palette, outlineCol, strokeW) {
  // Left visible side face
  ctx.fillStyle = palette.left;
  drawIsoQuad(ctx, corners.tLeft, corners.tFront, corners.bFront, corners.bLeft, cx, cy);
  ctx.fill();

  // Right shaded side face
  ctx.fillStyle = palette.right;
  drawIsoQuad(ctx, corners.tFront, corners.tRight, corners.bRight, corners.bFront, cx, cy);
  ctx.fill();

  // Lit top diamond face
  ctx.fillStyle = palette.top;
  drawIsoQuad(ctx, corners.tBack, corners.tRight, corners.tFront, corners.tLeft, cx, cy);
  ctx.fill();

  if (strokeW > 0) {
    ctx.strokeStyle = outlineCol;
    ctx.lineWidth = strokeW;
    drawIsoOutline(ctx, corners, cx, cy);
    ctx.stroke();
  }
}

/**
 * Unified 3D Isometric Array & Search Scene (Linear Search & Binary Search):
 * - Preserves the exact original 3D isometric rounded Array tray & 3-face shaded
 *   blocks at ALL dataset sizes (n = 8 -> 50 -> 100 -> 500 -> 1,000 -> 10,000+).
 * - Zero hidden, truncated, or aggregated elements; never degrades into a flat white square.
 * - tier 'hero' (<=12): single-row 3D rounded isometric tray with <IsoRoundedBlock>.
 * - tier 'isoSvg' (13..360): multi-row 3D isometric tray with SVG rounded isometric blocks.
 * - tier 'isoCanvas' (>360): multi-row 3D isometric tray with HiDPI Canvas 3-face 3D blocks.
 */
export function SearchScene3D({
  mode = 'binary-search',
  currentStepData = null,
  currentStep = 0,
  fallbackState = null,
  lang = 'ar',
  animSpeed = 1,
  compact = false,
  onSelectTarget = null,
}) {
  const isAr = lang === 'ar';
  const isLinear = mode === 'linear-search';
  const isBinary = !isLinear;
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const seqRef = useRef(0);

  const arr = currentStepData?.array || fallbackState?.array || EMPTY_ARRAY;
  const target = currentStepData?.target ?? fallbackState?.target;
  const curIndex = currentStepData?.index;
  const low = currentStepData?.low;
  const mid = currentStepData?.mid;
  const high = currentStepData?.high;
  const foundIdx = currentStepData?.foundIndex;

  const hasFound = foundIdx !== null && foundIdx !== undefined && foundIdx >= 0;
  const activeIdx = isLinear
    ? hasFound
      ? foundIdx
      : typeof curIndex === 'number' && curIndex >= 0 && curIndex < arr.length
      ? curIndex
      : -1
    : hasFound
    ? foundIdx
    : typeof mid === 'number' && mid >= 0 && mid < arr.length
    ? mid
    : -1;

  const focusIdx =
    activeIdx >= 0
      ? activeIdx
      : isBinary && typeof low === 'number' && low >= 0 && low < arr.length
      ? low
      : 0;

  const cmpRelation = (() => {
    if (activeIdx < 0 || activeIdx >= arr.length || target === undefined || target === null) return null;
    const val = arr[activeIdx];
    if (val === target) return '=';
    return val < target ? '<' : '>';
  })();

  const safeSelected =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < arr.length
      ? selectedIdx
      : null;

  const stageH = compact ? 280 : 350;
  const baseStageW = compact ? 480 : 760;
  const layout = useMemo(
    () => computeArrayCompleteLayout(arr.length, { compact, width: baseStageW, height: stageH }),
    [arr.length, compact, baseStageW, stageH]
  );
  const maxZoom = computeDynamicMaxZoom(arr.length);

  const unit = layout.isoUnit;
  const spacing = layout.spacing;
  const deckW = layout.deckW;
  const heroStageW = compact ? Math.max(460, deckW * 64 + 120) : Math.max(660, deckW * 68 + 140);
  const effectiveW = layout.tier === 'hero' ? heroStageW : baseStageW;
  const effectiveFocusY = layout.tier === 'hero' ? -22 : -6;
  const speed = Math.max(0.25, Math.min(4, animSpeed || 1));

  const requestFocusPoint = useCallback(
    (worldX, worldY, zoom) => {
      seqRef.current += 1;
      setFocusTarget({
        panX: worldX,
        panY: worldY - effectiveFocusY,
        zoom: Math.min(maxZoom, zoom),
        seq: seqRef.current,
      });
    },
    [effectiveFocusY, maxZoom]
  );

  const projectCellCenter = useCallback(
    (idx, z = 0, pitchDeg = 30, yawDeg = 0) => {
      const cell = getArrayIsoCellWorld(layout, idx);
      return projectIso(cell.x, cell.y, z, { unit: layout.isoUnit, pitchDeg, yawDeg });
    },
    [layout]
  );

  const handleJumpToIndex = useCallback(
    (idx) => {
      if (arr.length === 0) return;
      const clamped = Math.max(0, Math.min(arr.length - 1, idx));
      setSelectedIdx(clamped);
      if (layout.tier !== 'hero') {
        const pt = projectCellCenter(clamped, 0.25, 30, 0);
        const tileWorldW = Math.max(1, layout.tileW * layout.isoUnit * 1.45);
        const targetZoom = Math.min(maxZoom, Math.max(2.4, 42 / tileWorldW));
        requestFocusPoint(pt.sx, pt.sy, targetZoom);
      }
    },
    [arr.length, layout, maxZoom, projectCellCenter, requestFocusPoint]
  );

  const handleFocusActive = useCallback(() => {
    if (arr.length === 0 || layout.tier === 'hero') return;
    const targetIdx = activeIdx >= 0 ? activeIdx : focusIdx;
    const pt = projectCellCenter(targetIdx, 0.45, 30, 0);
    const tileWorldW = Math.max(1, layout.tileW * layout.isoUnit * 1.45);
    const targetZoom = Math.min(maxZoom, Math.max(2.6, 46 / tileWorldW));
    requestFocusPoint(pt.sx, pt.sy, targetZoom);
  }, [arr.length, layout, activeIdx, focusIdx, maxZoom, projectCellCenter, requestFocusPoint]);

  const handleDelegatedClick = (e) => {
    const node = e.target.closest?.('[data-idx]');
    if (!node) return;
    const idx = Number(node.getAttribute('data-idx'));
    if (!Number.isFinite(idx)) return;
    setSelectedIdx((prev) => (prev === idx ? null : idx));
  };

  const handleDelegatedDoubleClick = (e) => {
    const node = e.target.closest?.('[data-idx]');
    if (!node) return;
    const idx = Number(node.getAttribute('data-idx'));
    if (!Number.isFinite(idx)) return;
    handleJumpToIndex(idx);
  };

  const hitTestWorldPoint = useCallback(
    (wx, wy, pitchDeg = 30, yawDeg = 0) => {
      if (layout.tier !== 'isoCanvas' || arr.length === 0) return -1;
      const world = unprojectIso(wx, wy, { unit: layout.isoUnit, pitchDeg, yawDeg });
      const col = Math.round(world.x / layout.spacing + (layout.cols - 1) / 2);
      const row = Math.round(world.y / layout.spacing + (layout.rows - 1) / 2);
      if (col < 0 || col >= layout.cols || row < 0 || row >= layout.rows) return -1;
      const idx = row * layout.cols + col;
      return idx >= 0 && idx < arr.length ? idx : -1;
    },
    [layout, arr.length]
  );

  const handleCanvasPointer = useCallback(
    (type, wx, wy, _evt, cam) => {
      const idx = hitTestWorldPoint(wx, wy, cam?.pitchDeg ?? 30, cam?.yawDeg ?? 0);
      if (idx < 0) return;
      if (type === 'dblclick') handleJumpToIndex(idx);
      else setSelectedIdx((prev) => (prev === idx ? null : idx));
    },
    [hitTestWorldPoint, handleJumpToIndex]
  );

  // Synchronized HiDPI Canvas 3D Isometric Renderer for n > 360 (500, 1K, 10K+)
  // Renders the EXACT same 3D rounded isometric Array tray & 3-face shaded blocks!
  const renderCanvas = useMemo(() => {
    if (layout.tier !== 'isoCanvas') return null;
    return ({ ctx, width: cssW, height: cssH, viewBox, scale, toScreenX, toScreenY, pitchDeg, yawDeg }) => {
      const opts = { unit: layout.isoUnit, pitchDeg, yawDeg };
      const cSpotA = resolveCssColor('--v3d-spotlight-a', 'rgba(255,253,248,0.85)');
      const cSpotC = resolveCssColor('--v3d-spotlight-c', 'rgba(242,235,223,0)');
      const cShadow = resolveCssColor('--v3d-shadow-color', '#6b4928');
      const cOutline = resolveCssColor('--v3d-outline-soft', 'rgba(38, 33, 28, 0.28)');
      const cPlinthOutline = resolveCssColor('--v3d-plinth-outline', 'rgba(122, 102, 80, 0.42)');
      const cBevel = resolveCssColor('--v3d-bevel', 'rgba(255, 255, 255, 0.8)');
      const cChipTop = resolveCssColor('--v3d-chip-top-a', '#334047');
      const cChipLeft = resolveCssColor('--v3d-chip-left-a', '#1a2328');

      const palettes = {
        plinth: {
          top: resolveCssColor('--v3d-plinth-top-a', '#fbf8f2'),
          topB: resolveCssColor('--v3d-plinth-top-b', '#eee6d9'),
          left: resolveCssColor('--v3d-plinth-left-a', '#e2d7c6'),
          right: resolveCssColor('--v3d-plinth-right-a', '#cfc1ab'),
        },
        neutral: {
          top: resolveCssColor('--v3d-neutral-top-a', '#ffffff'),
          left: resolveCssColor('--v3d-neutral-left-a', '#d8cbb6'),
          right: resolveCssColor('--v3d-neutral-right-a', '#b9a890'),
          ink: resolveCssColor('--v3d-neutral-ink', '#162127'),
        },
        brand: {
          top: resolveCssColor('--v3d-brand-top-a', '#1f8288'),
          left: resolveCssColor('--v3d-brand-left-a', '#0d4b50'),
          right: resolveCssColor('--v3d-brand-right-a', '#093538'),
          ink: resolveCssColor('--v3d-brand-ink', '#ffffff'),
        },
        push: {
          top: resolveCssColor('--v3d-push-top-a', '#32ab82'),
          left: resolveCssColor('--v3d-push-left-a', '#16795a'),
          right: resolveCssColor('--v3d-push-right-a', '#105a43'),
          ink: resolveCssColor('--v3d-push-ink', '#ffffff'),
        },
        signal: {
          top: resolveCssColor('--v3d-signal-top-a', '#ebb55e'),
          left: resolveCssColor('--v3d-signal-left-a', '#b0711c'),
          right: resolveCssColor('--v3d-signal-right-a', '#845312'),
          ink: resolveCssColor('--v3d-signal-ink', '#1e1608'),
        },
        dim: {
          top: resolveCssColor('--v3d-dim-top-b', '#ded7ca'),
          left: resolveCssColor('--v3d-dim-left-a', '#c3b8a6'),
          right: resolveCssColor('--v3d-dim-right-a', '#a89d8c'),
          ink: resolveCssColor('--v3d-dim-ink', '#5e6b73'),
        },
      };

      const cSignalStroke = resolveCssColor('--accent-signal-fill', '#c24b2c');
      const cPushStroke = resolveCssColor('--state-push', '#1b8b67');

      // Subtle studio radial spotlight (transparent outside so --v3d-stage-bg shows through)
      const spot = ctx.createRadialGradient(cssW / 2, cssH * 0.52, cssW * 0.04, cssW / 2, cssH * 0.52, cssW * 0.56);
      spot.addColorStop(0, cSpotA);
      spot.addColorStop(1, cSpotC);
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, cssW, cssH);

      // 1. Draw the 3D Isometric Studio Array Tray (matching hero tier geometry & shading)
      const trayH = Math.max(0.32, Math.min(1.4, (layout.deckW + layout.deckD) * 0.025));
      const tray = buildPrismFaces({
        x: 0,
        y: 0,
        z: -trayH,
        w: layout.deckW,
        d: layout.deckD,
        h: trayH,
        ...opts,
        shadowFloorZ: -trayH - 0.12,
      });
      const tc = tray.corners;
      const sx = (p) => toScreenX(p.sx);
      const sy = (p) => toScreenY(p.sy);

      // Ground shadow beneath the 3D tray
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = cShadow;
      ctx.beginPath();
      ctx.moveTo(sx({ sx: tc.bLeft.sx }), sy({ sy: tc.bLeft.sy + trayH * layout.isoUnit * 0.25 }));
      ctx.lineTo(sx({ sx: tc.bFront.sx + 4 }), sy({ sy: tc.bFront.sy + 12 }));
      ctx.lineTo(sx({ sx: tc.bRight.sx + 6 }), sy({ sy: tc.bRight.sy + 6 }));
      ctx.lineTo(sx({ sx: tc.tBack.sx + 4 }), sy({ sy: tc.tBack.sy + 12 }));
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Tray left side face
      ctx.fillStyle = palettes.plinth.left;
      ctx.beginPath();
      ctx.moveTo(sx(tc.tLeft), sy(tc.tLeft));
      ctx.lineTo(sx(tc.tFront), sy(tc.tFront));
      ctx.lineTo(sx(tc.bFront), sy(tc.bFront));
      ctx.lineTo(sx(tc.bLeft), sy(tc.bLeft));
      ctx.closePath();
      ctx.fill();

      // Tray right shaded side face
      ctx.fillStyle = palettes.plinth.right;
      ctx.beginPath();
      ctx.moveTo(sx(tc.tFront), sy(tc.tFront));
      ctx.lineTo(sx(tc.tRight), sy(tc.tRight));
      ctx.lineTo(sx(tc.bRight), sy(tc.bRight));
      ctx.lineTo(sx(tc.bFront), sy(tc.bFront));
      ctx.closePath();
      ctx.fill();

      // Tray lit top diamond with gradient
      const topGrad = ctx.createLinearGradient(sx(tc.tBack), sy(tc.tBack), sx(tc.tFront), sy(tc.tFront));
      topGrad.addColorStop(0, palettes.plinth.top);
      topGrad.addColorStop(1, palettes.plinth.topB);
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(sx(tc.tBack), sy(tc.tBack));
      ctx.lineTo(sx(tc.tRight), sy(tc.tRight));
      ctx.lineTo(sx(tc.tFront), sy(tc.tFront));
      ctx.lineTo(sx(tc.tLeft), sy(tc.tLeft));
      ctx.closePath();
      ctx.fill();

      // Dark beveled front apron along the front-left edge (signature SIMULAR Array detail)
      const apInset = Math.min(0.45, layout.deckW * 0.04);
      const aL = projectIso(-layout.deckW / 2 + apInset, layout.deckD / 2, 0, opts);
      const aR = projectIso(layout.deckW / 2 - apInset, layout.deckD / 2, 0, opts);
      const aRB = projectIso(layout.deckW / 2 - apInset, layout.deckD / 2, -trayH * 0.9, opts);
      const aLB = projectIso(-layout.deckW / 2 + apInset, layout.deckD / 2, -trayH * 0.9, opts);
      ctx.fillStyle = cChipTop;
      ctx.strokeStyle = cChipLeft;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(sx(aL), sy(aL));
      ctx.lineTo(sx(aR), sy(aR));
      ctx.lineTo(sx(aRB), sy(aRB));
      ctx.lineTo(sx(aLB), sy(aLB));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tray bevel & outer contour
      ctx.strokeStyle = cBevel;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx(tc.tLeft), sy(tc.tLeft));
      ctx.lineTo(sx(tc.tFront), sy(tc.tFront));
      ctx.lineTo(sx(tc.tRight), sy(tc.tRight));
      ctx.stroke();

      ctx.strokeStyle = cPlinthOutline;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx(tc.tBack), sy(tc.tBack));
      ctx.lineTo(sx(tc.tRight), sy(tc.tRight));
      ctx.lineTo(sx(tc.bRight), sy(tc.bRight));
      ctx.lineTo(sx(tc.bFront), sy(tc.bFront));
      ctx.lineTo(sx(tc.bLeft), sy(tc.bLeft));
      ctx.lineTo(sx(tc.tLeft), sy(tc.tLeft));
      ctx.closePath();
      ctx.stroke();

      // 2. Precompute single local 3D isometric prism offsets ONCE (zero per-element trig!)
      const scaleCorners = (faces) => {
        const out = {};
        for (const k of ['tBack', 'tRight', 'tFront', 'tLeft', 'bRight', 'bFront', 'bLeft']) {
          out[k] = { sx: faces.corners[k].sx * scale, sy: faces.corners[k].sy * scale };
        }
        return out;
      };
      const baseBlockCorners = scaleCorners(
        buildPrismFaces({ x: 0, y: 0, z: 0, w: layout.tileW, d: layout.tileD, h: 0.42, ...opts })
      );
      const heroBlockCorners = scaleCorners(
        buildPrismFaces({ x: 0, y: 0, z: 0, w: layout.tileW, d: layout.tileD, h: 0.56, ...opts })
      );

      // Compute exact step vectors in screen coordinates for O(1) per-cell position
      const p00 = projectIso(0, 0, 0, opts);
      const p10 = projectIso(layout.spacing, 0, 0, opts);
      const p01 = projectIso(0, layout.spacing, 0, opts);
      const liftPt = projectIso(0, 0, 0.78, opts);
      const liftFoundPt = projectIso(0, 0, 0.92, opts);
      const liftSelPt = projectIso(0, 0, 0.36, opts);

      const dColX = (p10.sx - p00.sx) * scale;
      const dColY = (p10.sy - p00.sy) * scale;
      const dRowX = (p01.sx - p00.sx) * scale;
      const dRowY = (p01.sy - p00.sy) * scale;

      const originWorld = projectIso(
        -((layout.cols - 1) / 2) * layout.spacing,
        -((layout.rows - 1) / 2) * layout.spacing,
        0,
        opts
      );
      const originSX = toScreenX(originWorld.sx);
      const originSY = toScreenY(originWorld.sy);

      const tilePxW = Math.abs(baseBlockCorners.tRight.sx - baseBlockCorners.tLeft.sx);
      const strokeW = tilePxW >= 12 ? 0.85 : tilePxW >= 5 ? 0.48 : tilePxW >= 2.2 ? 0.25 : 0.14;
      const showText = tilePxW >= 22;

      const cullMinX = toScreenX(viewBox.x) - tilePxW * 1.5;
      const cullMaxX = toScreenX(viewBox.x + viewBox.w) + tilePxW * 1.5;
      const cullMinY = toScreenY(viewBox.y) - tilePxW * 1.8;
      const cullMaxY = toScreenY(viewBox.y + viewBox.h) + tilePxW * 1.8;

      const liftedQueue = [];
      const textQueue = showText ? [] : null;

      // 3. Draw EVERY element 0..n-1 back-to-front in painter's order as a 3D isometric block
      for (let r = 0; r < layout.rows; r += 1) {
        const rowX = originSX + r * dRowX;
        const rowY = originSY + r * dRowY;
        const baseIdx = r * layout.cols;
        for (let c = 0; c < layout.cols; c += 1) {
          const idx = baseIdx + c;
          if (idx >= arr.length) break;
          const cx = rowX + c * dColX;
          const cy = rowY + c * dColY;
          if (cx < cullMinX || cx > cullMaxX || cy < cullMinY || cy > cullMaxY) continue;

          const isFound = hasFound && idx === foundIdx;
          const isCur = idx === activeIdx && !isFound;
          const isSel = safeSelected === idx;
          const isLow = isBinary && idx === low;
          const isHigh = isBinary && idx === high;
          const isDiscarded = isBinary
            ? typeof low === 'number' && typeof high === 'number' && (idx < low || idx > high)
            : typeof curIndex === 'number' && idx < curIndex && !isFound;

          if (isFound || isCur || isSel) {
            liftedQueue.push({ idx, cx, cy, isFound, isCur, isSel, isLow, isHigh });
            continue;
          }

          const pal = isDiscarded ? palettes.dim : palettes.neutral;
          const oCol = isLow ? cPushStroke : isHigh ? cSignalStroke : cOutline;
          const oW = isLow || isHigh ? Math.max(1.2, strokeW * 2) : strokeW;

          ctx.globalAlpha = isDiscarded ? 0.56 : 1;
          drawBlock3DCanvas(ctx, cx, cy, baseBlockCorners, pal, oCol, oW);

          if (textQueue) {
            textQueue.push({
              val: arr[idx],
              x: cx,
              y: cy + (baseBlockCorners.tBack.sy + baseBlockCorners.tFront.sy) * 0.5,
              color: pal.ink,
            });
          }
        }
      }

      // 4. Draw lifted hero/active/selected blocks on top with crisp ground shadow
      ctx.globalAlpha = 1;
      for (const item of liftedQueue) {
        const pal = item.isFound ? palettes.push : item.isCur ? palettes.brand : palettes.signal;
        const liftDy = (item.isFound ? liftFoundPt.sy : item.isCur ? liftPt.sy : liftSelPt.sy) * scale;

        // Ground contact shadow beneath lifted 3D block
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = cShadow;
        drawIsoQuad(
          ctx,
          baseBlockCorners.tBack,
          baseBlockCorners.tRight,
          baseBlockCorners.tFront,
          baseBlockCorners.tLeft,
          item.cx + 1,
          item.cy + 2
        );
        ctx.fill();
        ctx.restore();

        const strokeCol = item.isSel ? cSignalStroke : item.isFound ? cPushStroke : cOutline;
        drawBlock3DCanvas(
          ctx,
          item.cx,
          item.cy + liftDy,
          heroBlockCorners,
          pal,
          strokeCol,
          Math.max(1.1, strokeW * 1.4)
        );

        if (textQueue) {
          textQueue.push({
            val: arr[item.idx],
            x: item.cx,
            y: item.cy + liftDy + (heroBlockCorners.tBack.sy + heroBlockCorners.tFront.sy) * 0.5,
            color: pal.ink,
          });
        }
      }

      // 5. Crisp value labels centered on top isometric faces when zoomed in
      if (textQueue && textQueue.length > 0) {
        const fontPx = Math.max(7.5, Math.min(13, tilePxW * 0.28));
        ctx.font = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const t of textQueue) {
          ctx.fillStyle = t.color;
          ctx.fillText(String(t.val), t.x, t.y);
        }
      }
    };
  }, [layout, arr, hasFound, foundIdx, activeIdx, isBinary, low, high, curIndex, safeSelected]);

  const footer =
    safeSelected !== null ? (
      <div className="v3d-inspect-pill" role="region" aria-label={isAr ? 'العنصر المحدد' : 'Selected element'}>
        <span className="font-mono" dir="ltr">
          arr[{safeSelected.toLocaleString()}] = <strong>{arr[safeSelected]}</strong>
        </span>
        {isBinary && typeof low === 'number' && safeSelected === low && (
          <span className="badge badge--mono badge--push">LOW</span>
        )}
        {isBinary && typeof high === 'number' && safeSelected === high && (
          <span className="badge badge--mono badge--pop">HIGH</span>
        )}
        {activeIdx === safeSelected && (
          <span className="badge badge--mono badge--brand">{isLinear ? 'i' : 'MID'}</span>
        )}
        {layout.tier !== 'hero' && (
          <button
            type="button"
            className="chip-btn is-active"
            onClick={() => handleJumpToIndex(safeSelected)}
          >
            <span dir="ltr">Focus</span>
          </button>
        )}
        {onSelectTarget && (
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              onSelectTarget(String(arr[safeSelected]));
              setSelectedIdx(null);
            }}
          >
            <Crosshair size={12} />
            <span dir="ltr">Target {arr[safeSelected]}</span>
          </button>
        )}
        <button
          type="button"
          className="v3d-inspect-close"
          aria-label={isAr ? 'إغلاق' : 'Dismiss'}
          onClick={() => setSelectedIdx(null)}
        >
          <X size={13} />
        </button>
      </div>
    ) : null;

  return (
    <IsoStage
      width={effectiveW}
      height={stageH}
      focusX={0}
      focusY={effectiveFocusY}
      compact={compact}
      lang={lang}
      maxZoom={maxZoom}
      focusTarget={focusTarget}
      totalCount={arr.length}
      onJumpToIndex={handleJumpToIndex}
      onFocusActive={handleFocusActive}
      renderCanvas={renderCanvas}
      onCanvasPointer={handleCanvasPointer}
      footer={footer}
      onResetExtra={() => setSelectedIdx(null)}
      ariaLabel={`${isLinear ? 'Linear' : 'Binary'} Search 3D (${arr.length} elements)`}
    >
      {({ idPrefix, pitchDeg, yawDeg, reducedMotion, zoom, viewBox, lod }) => {
        /* ── TIER 1: HERO (<= 12 elements) — single-row rounded 3D isometric tray ── */
        if (layout.tier === 'hero') {
          const opts = { unit, pitchDeg, yawDeg };
          const startX = -((Math.max(1, arr.length) - 1) * spacing) / 2;
          const showDetailedShadows = lod !== 'overview';
          const trayFaces = buildRoundedPrismFaces({
            x: 0,
            y: 0,
            z: -0.28,
            w: deckW,
            d: 1.56,
            h: 0.28,
            r: 0.22,
            ...opts,
            shadowFloorZ: -0.3,
          });

          const apronH = 0.26;
          const aLeft = projectIso(-deckW / 2 + 0.16, 0.79, 0, opts);
          const aRight = projectIso(deckW / 2 - 0.16, 0.79, 0, opts);
          const aRightB = projectIso(deckW / 2 - 0.16, 0.79, -apronH, opts);
          const aLeftB = projectIso(-deckW / 2 + 0.16, 0.79, -apronH, opts);
          const apronPath = `M${aLeft.sx},${aLeft.sy} L${aRight.sx},${aRight.sy} L${aRightB.sx},${aRightB.sy} L${aLeftB.sx},${aLeftB.sy} Z`;

          const activeX = activeIdx >= 0 ? startX + activeIdx * spacing : 0;
          const activeTopPt = projectIso(activeX, 0, hasFound ? 1.38 : 1.28, opts);
          const chipBasePt = projectIso(activeX, 0, 1.85, opts);
          const springCfg = reducedMotion
            ? { duration: 0.01 }
            : { type: 'spring', stiffness: 300, damping: 28, mass: 0.72 / Math.max(0.5, Math.min(2, speed)) };

          return (
            <g>
              {showDetailedShadows && (
                <path
                  d={trayFaces.shadow}
                  fill="var(--v3d-shadow-color)"
                  opacity={0.2}
                  filter={`url(#${idPrefix}-shadow-soft)`}
                  pointerEvents="none"
                />
              )}
              <path d={trayFaces.skirt} fill={`url(#${idPrefix}-plinth-left)`} />
              <path d={trayFaces.rightShade} fill="rgba(22, 18, 14, 0.14)" />
              <path d={trayFaces.top} fill={`url(#${idPrefix}-plinth-top)`} />
              <path d={trayFaces.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.4" strokeLinecap="round" />
              <path d={trayFaces.outline} fill="none" stroke="var(--v3d-plinth-outline)" strokeWidth="1.05" strokeLinejoin="round" />
              <path d={apronPath} fill={`url(#${idPrefix}-chip-top)`} stroke="var(--v3d-outline-soft)" strokeWidth="0.8" />

              {arr.map((_, idx) => {
                const xPos = startX + idx * spacing;
                const slotFaces = buildRoundedPrismFaces({
                  x: xPos,
                  y: 0,
                  z: 0,
                  w: spacing * 0.84,
                  d: 0.98,
                  h: 0.01,
                  r: 0.12,
                  ...opts,
                });
                const idxPt = projectIso(xPos, 0.8, -0.14, opts);
                const isInRange = isBinary
                  ? typeof low === 'number' && typeof high === 'number' && idx >= low && idx <= high
                  : typeof curIndex !== 'number' || idx >= curIndex;

                return (
                  <g key={`slot-${idx}`} pointerEvents="none">
                    <path
                      d={slotFaces.top}
                      fill={isInRange && currentStep > 0 ? 'var(--brand-primary-soft)' : 'none'}
                      stroke={isInRange && currentStep > 0 ? 'var(--brand-primary-border)' : 'var(--border-strong)'}
                      strokeWidth="0.9"
                      opacity={isInRange ? 0.72 : 0.35}
                    />
                    <text
                      x={0}
                      y={0}
                      transform={isoFrontApronTransform(idxPt.sx, idxPt.sy + 3, pitchDeg)}
                      textAnchor="middle"
                      className="v3d-apron-index"
                      direction="ltr"
                    >
                      {idx}
                    </text>
                  </g>
                );
              })}

              {arr.map((val, idx) => {
                const xPos = startX + idx * spacing;
                const isFound = hasFound && idx === foundIdx;
                const isMid = isBinary && idx === mid;
                const isLinearCur = isLinear && idx === curIndex;
                const isDiscarded = isBinary
                  ? typeof low === 'number' && typeof high === 'number' && (idx < low || idx > high)
                  : typeof curIndex === 'number' && idx < curIndex && !isFound;

                return (
                  <IsoRoundedBlock
                    key={`tile-${idx}`}
                    x={xPos}
                    y={0}
                    z={isFound ? 0.88 : isMid || isLinearCur ? 0.78 : isDiscarded ? 0 : 0.04}
                    w={spacing * 0.78}
                    d={0.9}
                    h={isFound || isMid || isLinearCur ? 0.5 : 0.4}
                    r={0.13}
                    unit={unit}
                    pitchDeg={pitchDeg}
                    yawDeg={yawDeg}
                    idPrefix={idPrefix}
                    material={isFound ? 'push' : isMid || isLinearCur ? 'brand' : isDiscarded ? 'dim' : 'neutral'}
                    label={String(val)}
                    selected={safeSelected === idx}
                    glow={isFound}
                    opacity={isDiscarded ? 0.34 : 1}
                    showShadow={!isDiscarded && showDetailedShadows}
                    fontSize={arr.length > 9 ? 11 : 12.5}
                    reducedMotion={reducedMotion}
                    interactive={true}
                    ariaLabel={`arr[${idx}] = ${val}`}
                    onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                  />
                );
              })}

              {activeIdx >= 0 && target !== undefined && target !== null && (
                <motion.g
                  initial={false}
                  animate={{ x: chipBasePt.sx, y: chipBasePt.sy }}
                  transition={springCfg}
                  pointerEvents="none"
                >
                  <line
                    x1={0}
                    y1={0}
                    x2={activeTopPt.sx - chipBasePt.sx}
                    y2={activeTopPt.sy - chipBasePt.sy}
                    className={`v3d-compare-beam ${hasFound ? 'is-found' : ''}`}
                    strokeDasharray="3 2.5"
                  />
                  <rect
                    x={-38}
                    y={-22}
                    width={76}
                    height={22}
                    rx={11}
                    fill={hasFound ? 'var(--state-push)' : 'var(--accent-signal-fill)'}
                    stroke={hasFound ? 'var(--v3d-pin-push-stroke)' : 'var(--v3d-pin-signal-stroke)'}
                    strokeWidth="1.2"
                  />
                  <text x={0} y={-7} textAnchor="middle" className="v3d-compare-pill-text" direction="ltr">
                    {arr[activeIdx]} {cmpRelation || '?'} {target}
                  </text>
                </motion.g>
              )}

              {isBinary && typeof low === 'number' && low >= 0 && low < arr.length && (() => {
                const pPt = projectIso(startX + low * spacing - (low === high ? 0.2 : 0), 0.96, -0.34, opts);
                return (
                  <motion.g key="ptr-low" initial={false} animate={{ x: pPt.sx, y: pPt.sy }} transition={springCfg} pointerEvents="none">
                    <line x1={0} y1={-4} x2={0} y2={6} stroke="var(--state-push)" strokeWidth="1.4" />
                    <rect x={-16} y={6} width={32} height={17} rx={8.5} fill="var(--state-push)" />
                    <text x={0} y={17.8} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff' }} direction="ltr">
                      {low === high ? 'L/H' : 'L'}
                    </text>
                  </motion.g>
                );
              })()}
              {isBinary && typeof high === 'number' && high !== low && high >= 0 && high < arr.length && (() => {
                const pPt = projectIso(startX + high * spacing, 0.96, -0.34, opts);
                return (
                  <motion.g key="ptr-high" initial={false} animate={{ x: pPt.sx, y: pPt.sy }} transition={springCfg} pointerEvents="none">
                    <line x1={0} y1={-4} x2={0} y2={6} stroke="var(--accent-signal-fill)" strokeWidth="1.4" />
                    <rect x={-14} y={6} width={28} height={17} rx={8.5} fill="var(--accent-signal-fill)" />
                    <text x={0} y={17.8} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff' }} direction="ltr">
                      H
                    </text>
                  </motion.g>
                );
              })()}
              {hasFound && activeIdx >= 0 && (
                <IsoCalloutPin
                  screenX={chipBasePt.sx}
                  screenY={chipBasePt.sy - 26}
                  stemHeight={14}
                  label="FOUND"
                  tone="push"
                  reducedMotion={reducedMotion}
                />
              )}

              {arr.length === 0 && (
                <text x={projectIso(0, 0, 0.25, opts).sx} y={projectIso(0, 0, 0.25, opts).sy} textAnchor="middle" className="v3d-empty-label" direction="ltr">
                  {isAr ? 'فارغ' : 'EMPTY'}
                </text>
              )}
            </g>
          );
        }

        /* ── TIERS 2 & 3: MULTI-ROW 3D ISOMETRIC ARRAY (13..10,000+ elements) ── */
        const opts = { unit: layout.isoUnit, pitchDeg, yawDeg };
        const badgeScale = Math.max(0.28, Math.min(1, 1 / Math.max(1, zoom * 0.58)));

        const activeCellPt = activeIdx >= 0 ? projectCellCenter(activeIdx, hasFound ? 1.48 : 1.32, pitchDeg, yawDeg) : null;
        const lowCellPt = isBinary && typeof low === 'number' && low >= 0 && low < arr.length ? projectCellCenter(low, 0.72, pitchDeg, yawDeg) : null;
        const highCellPt = isBinary && typeof high === 'number' && high >= 0 && high < arr.length ? projectCellCenter(high, 0.72, pitchDeg, yawDeg) : null;

        const renderIsoPins = () => (
          <g pointerEvents="none">
            {lowCellPt && (
              <g transform={`translate(${lowCellPt.sx}, ${lowCellPt.sy - 6}) scale(${badgeScale})`}>
                <rect x={-15} y={-16} width={30} height={15} rx={7.5} fill="var(--state-push)" />
                <text x={0} y={-5.5} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff', fontSize: '8.8px' }} direction="ltr">
                  {low === high ? 'L/H' : 'L'}
                </text>
              </g>
            )}
            {highCellPt && high !== low && (
              <g transform={`translate(${highCellPt.sx}, ${highCellPt.sy - 6}) scale(${badgeScale})`}>
                <rect x={-12} y={-16} width={24} height={15} rx={7.5} fill="var(--accent-signal-fill)" />
                <text x={0} y={-5.5} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff', fontSize: '8.8px' }} direction="ltr">
                  H
                </text>
              </g>
            )}
            {activeCellPt && target !== undefined && target !== null && (
              <g transform={`translate(${activeCellPt.sx}, ${activeCellPt.sy - 20}) scale(${badgeScale})`}>
                <rect
                  x={-40}
                  y={-12}
                  width={80}
                  height={19}
                  rx={9.5}
                  fill={hasFound ? 'var(--state-push)' : 'var(--accent-signal-fill)'}
                  stroke={hasFound ? 'var(--v3d-pin-push-stroke)' : 'var(--v3d-pin-signal-stroke)'}
                  strokeWidth="1.1"
                />
                <text x={0} y={1} textAnchor="middle" className="v3d-compare-pill-text" style={{ fontSize: '9.5px' }} direction="ltr">
                  {hasFound ? `HIT [${foundIdx}]` : `${arr[activeIdx]} ${cmpRelation || '?'} ${target}`}
                </text>
              </g>
            )}
          </g>
        );

        // TIER 3: isoCanvas (> 360) — Canvas draws the full 3D isometric tray + all 3D blocks!
        if (layout.tier === 'isoCanvas') {
          return renderIsoPins();
        }

        // TIER 2: isoSvg (13..360) — Exact original SVG rounded 3D studio tray & 3D rounded blocks!
        const trayH = Math.max(0.32, Math.min(0.65, (layout.deckW + layout.deckD) * 0.028));
        const trayFaces = buildRoundedPrismFaces({
          x: 0,
          y: 0,
          z: -trayH,
          w: layout.deckW,
          d: layout.deckD,
          h: trayH,
          r: 0.24,
          ...opts,
          shadowFloorZ: -trayH - 0.06,
        });
        const apInset = Math.min(0.35, layout.deckW * 0.04);
        const aL = projectIso(-layout.deckW / 2 + apInset, layout.deckD / 2 + 0.01, 0, opts);
        const aR = projectIso(layout.deckW / 2 - apInset, layout.deckD / 2 + 0.01, 0, opts);
        const aRB = projectIso(layout.deckW / 2 - apInset, layout.deckD / 2 + 0.01, -trayH * 0.88, opts);
        const aLB = projectIso(-layout.deckW / 2 + apInset, layout.deckD / 2 + 0.01, -trayH * 0.88, opts);
        const apronPath = `M${aL.sx},${aL.sy} L${aR.sx},${aR.sy} L${aRB.sx},${aRB.sy} L${aLB.sx},${aLB.sy} Z`;

        const localNormal = buildRoundedPrismFaces({
          x: 0,
          y: 0,
          z: 0,
          w: layout.tileW,
          d: layout.tileD,
          h: 0.42,
          r: 0.13,
          ...opts,
          shadowFloorZ: 0,
        });
        const localHero = buildRoundedPrismFaces({
          x: 0,
          y: 0,
          z: 0,
          w: layout.tileW,
          d: layout.tileD,
          h: 0.56,
          r: 0.13,
          ...opts,
          shadowFloorZ: 0,
        });
        const liftMidPx = projectIso(0, 0, 0.78, opts).sy;
        const liftFoundPx = projectIso(0, 0, 0.92, opts).sy;
        const liftSelPx = projectIso(0, 0, 0.36, opts).sy;
        const tileScreenW = layout.tileW * layout.isoUnit * 1.45 * zoom;
        const showLabels = tileScreenW >= 18;
        const labelFontSize = Math.max(2.6, Math.min(11, layout.isoUnit * 0.42));
        const liftedTiles = [];

        return (
          <g onClick={handleDelegatedClick} onDoubleClick={handleDelegatedDoubleClick}>
            {/* Original Rounded 3D Studio Array Tray */}
            {lod !== 'overview' && (
              <path
                d={trayFaces.shadow}
                fill="var(--v3d-shadow-color)"
                opacity={0.2}
                filter={`url(#${idPrefix}-shadow-soft)`}
                pointerEvents="none"
              />
            )}
            <path d={trayFaces.skirt} fill={`url(#${idPrefix}-plinth-left)`} />
            <path d={trayFaces.rightShade} fill="rgba(22, 18, 14, 0.14)" />
            <path d={trayFaces.top} fill={`url(#${idPrefix}-plinth-top)`} />
            <path d={trayFaces.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.35" strokeLinecap="round" pointerEvents="none" />
            <path d={trayFaces.outline} fill="none" stroke="var(--v3d-plinth-outline)" strokeWidth="1.05" strokeLinejoin="round" pointerEvents="none" />
            <path d={apronPath} fill={`url(#${idPrefix}-chip-top)`} stroke="var(--v3d-outline-soft)" strokeWidth="0.7" pointerEvents="none" />

            {/* ALL elements 0..n-1 in back-to-front painter's order as true 3D rounded isometric blocks */}
            {arr.map((val, idx) => {
              const cell = getArrayIsoCellWorld(layout, idx);
              const floorPt = projectIso(cell.x, cell.y, 0, opts);
              const isFound = hasFound && idx === foundIdx;
              const isCur = idx === activeIdx && !isFound;
              const isSel = safeSelected === idx;
              const isDiscarded = isBinary
                ? typeof low === 'number' && typeof high === 'number' && (idx < low || idx > high)
                : typeof curIndex === 'number' && idx < curIndex && !isFound;

              if (isFound || isCur || isSel) {
                liftedTiles.push({ val, idx, floorPt, isFound, isCur, isSel });
                return null;
              }

              const mat = isDiscarded ? 'dim' : 'neutral';
              const inView =
                floorPt.sx >= viewBox.x - 24 &&
                floorPt.sx <= viewBox.x + viewBox.w + 24 &&
                floorPt.sy >= viewBox.y - 24 &&
                floorPt.sy <= viewBox.y + viewBox.h + 24;

              return (
                <g
                  key={idx}
                  data-idx={idx}
                  className="v3d-prism is-interactive"
                  transform={`translate(${floorPt.sx}, ${floorPt.sy})`}
                  opacity={isDiscarded ? 0.5 : 1}
                >
                  <path d={localNormal.skirt} fill={`url(#${idPrefix}-${mat}-left)`} data-idx={idx} />
                  <path d={localNormal.rightShade} fill="rgba(22, 18, 14, 0.14)" pointerEvents="none" />
                  <path d={localNormal.top} fill={`url(#${idPrefix}-${mat}-top)`} data-idx={idx} />
                  <path d={localNormal.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="0.9" strokeLinecap="round" pointerEvents="none" />
                  <path
                    d={localNormal.outline}
                    fill="none"
                    stroke={
                      isBinary && (idx === low || idx === high)
                        ? idx === low
                          ? 'var(--state-push)'
                          : 'var(--accent-signal-fill)'
                        : 'var(--v3d-outline-soft)'
                    }
                    strokeWidth={isBinary && (idx === low || idx === high) ? 1.3 : 0.75}
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                  {showLabels && inView && (
                    <text
                      x={localNormal.topCenter.sx}
                      y={localNormal.topCenter.sy + labelFontSize * 0.34}
                      textAnchor="middle"
                      className="v3d-prism-label"
                      style={{ fill: `var(--v3d-${mat}-ink)`, fontSize: `${labelFontSize}px` }}
                      direction="ltr"
                      pointerEvents="none"
                    >
                      {val}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Lifted active / found / selected 3D blocks drawn cleanly above neighbors */}
            {liftedTiles.map(({ val, idx, floorPt, isFound, isCur, isSel }) => {
              const mat = isFound ? 'push' : isCur ? 'brand' : 'signal';
              const liftDy = isFound ? liftFoundPx : isCur ? liftMidPx : liftSelPx;
              return (
                <g
                  key={`hero-${idx}`}
                  data-idx={idx}
                  className="v3d-prism is-interactive"
                  transform={`translate(${floorPt.sx}, ${floorPt.sy})`}
                >
                  <path
                    d={localNormal.shadow}
                    fill="var(--v3d-shadow-color)"
                    opacity={0.22}
                    pointerEvents="none"
                  />
                  <g transform={`translate(0, ${liftDy})`}>
                    <path d={localHero.skirt} fill={`url(#${idPrefix}-${mat}-left)`} data-idx={idx} />
                    <path d={localHero.rightShade} fill="rgba(22, 18, 14, 0.14)" pointerEvents="none" />
                    <path d={localHero.top} fill={`url(#${idPrefix}-${mat}-top)`} data-idx={idx} />
                    <path d={localHero.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.2" strokeLinecap="round" pointerEvents="none" />
                    <path
                      d={localHero.outline}
                      fill="none"
                      stroke={isSel ? 'var(--accent-signal-fill)' : 'var(--v3d-outline-soft)'}
                      strokeWidth={isSel ? 1.8 : 0.95}
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    {showLabels && (
                      <text
                        x={localHero.topCenter.sx}
                        y={localHero.topCenter.sy + labelFontSize * 0.34}
                        textAnchor="middle"
                        className="v3d-prism-label"
                        style={{ fill: `var(--v3d-${mat}-ink)`, fontSize: `${labelFontSize}px` }}
                        direction="ltr"
                        pointerEvents="none"
                      >
                        {val}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}

            {renderIsoPins()}
          </g>
        );
      }}
    </IsoStage>
  );
}
