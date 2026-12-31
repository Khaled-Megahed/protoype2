import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Compass, Crosshair, Hash, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { CAMERA_PRESETS, clamp, computeSceneViewBox } from './isoMath';
import { IsoDefs } from './IsoDefs';
import {
  clampViewportTransform,
  getLodLevel,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  zoomAroundPoint,
} from './viewportMath';

/**
 * Smart Interactive 3D Isometric Viewport Stage:
 * - Measures container width via ResizeObserver so scenes adapt cleanly across viewports.
 * - Supports dynamic Zoom (0.55×–maxZoom, up to 36× on massive datasets), Bounded Pan,
 *   Shift+Drag 3D tilt, 2-finger pinch zoom, Ctrl/⌘+Wheel cursor-centered zoom,
 *   Fit-to-View (100% overview), `# idx` jump, `Focus` active, Camera presets, and Reset.
 * - Optional synchronized HiDPI `<canvas>` layer via `renderCanvas` for 1,200+ item matrices.
 */
export function IsoStage({
  width = 760,
  height = 370,
  focusX = 0,
  focusY = 0,
  compact = false,
  lang = 'ar',
  maxZoom = ZOOM_MAX,
  focusTarget = null,
  totalCount = 0,
  onJumpToIndex = null,
  onFocusActive = null,
  renderCanvas = null,
  onCanvasPointer = null,
  headerStart = null,
  headerEnd = null,
  footer = null,
  overlayContent = null,
  onContainerWidthChange = null,
  onFitToggle = null,
  isCustomModified = false,
  onResetExtra = null,
  ariaLabel = '',
  children,
}) {
  const isAr = lang === 'ar';
  const rawId = useId();
  const idPrefix = `v3d-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const reducedMotion = Boolean(useReducedMotion());
  const effectiveMaxZoom = Math.max(ZOOM_MIN, Number.isFinite(maxZoom) ? maxZoom : ZOOM_MAX);

  const viewportRef = useRef(null);
  const canvasRef = useRef(null);
  const [containerSize, setContainerSize] = useState({ width, height });
  const [presetIdx, setPresetIdx] = useState(0);
  const [yawOffset, setYawOffset] = useState(0);
  const [pitchOffset, setPitchOffset] = useState(0);
  const [viewTransform, setViewTransform] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [jumpDraft, setJumpDraft] = useState('');
  const [themeTick, setThemeTick] = useState(0);
  const lastSeqRef = useRef(null);

  // Repaint synchronized canvas layer immediately when Light/Dark theme toggles
  useEffect(() => {
    if (!renderCanvas || typeof MutationObserver === 'undefined' || !document.documentElement) {
      return undefined;
    }
    const mo = new MutationObserver(() => setThemeTick((t) => t + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [renderCanvas]);

  const pointersRef = useRef(new Map());
  const gestureRef = useRef({
    mode: 'idle', // 'idle' | 'pan' | 'tilt' | 'pinch'
    moved: false,
    startX: 0,
    startY: 0,
    basePanX: 0,
    basePanY: 0,
    baseYaw: 0,
    basePitch: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    suppressNextClick: false,
  });

  const containerWidth = containerSize.width;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const reportSize = () => {
      const nextW = Math.round(el.clientWidth || width);
      const nextH = Math.round(el.clientHeight || height);
      setContainerSize((prev) =>
        Math.abs(prev.width - nextW) < 3 && Math.abs(prev.height - nextH) < 3
          ? prev
          : { width: nextW, height: nextH }
      );
      onContainerWidthChange?.(nextW);
    };
    reportSize();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(reportSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, onContainerWidthChange]);

  // Apply explicit focus requests from scenes (e.g., # idx jump or Focus Active)
  useEffect(() => {
    if (!focusTarget || focusTarget.seq == null) return;
    if (lastSeqRef.current === focusTarget.seq) return;
    lastSeqRef.current = focusTarget.seq;
    setViewTransform(
      clampViewportTransform({
        panX: Number.isFinite(focusTarget.panX) ? focusTarget.panX : 0,
        panY: Number.isFinite(focusTarget.panY) ? focusTarget.panY : 0,
        zoom: Number.isFinite(focusTarget.zoom) ? focusTarget.zoom : 1,
        maxZoom: effectiveMaxZoom,
        width,
        height,
      })
    );
  }, [focusTarget, effectiveMaxZoom, width, height]);

  // Ctrl / Cmd + Wheel zoom centered around pointer without hijacking normal page scroll
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || overlayContent) return undefined;

    const handleWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cursorNormX = rect.width > 0 ? (e.clientX - rect.left) / rect.width - 0.5 : 0;
      const cursorNormY = rect.height > 0 ? (e.clientY - rect.top) / rect.height - 0.5 : 0;
      setViewTransform((prev) => {
        const step = prev.zoom >= 4 ? prev.zoom * 0.28 : prev.zoom >= 2 ? prev.zoom * 0.22 : 0.18;
        const deltaZoom = e.deltaY < 0 ? step : -step;
        return zoomAroundPoint({
          panX: prev.panX,
          panY: prev.panY,
          zoom: prev.zoom,
          nextZoom: prev.zoom + deltaZoom,
          maxZoom: effectiveMaxZoom,
          cursorNormX,
          cursorNormY,
          width,
          height,
        });
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [width, height, effectiveMaxZoom, overlayContent]);

  const activePreset = CAMERA_PRESETS[presetIdx] || CAMERA_PRESETS[0];
  const pitchDeg = clamp(activePreset.pitchDeg + pitchOffset, 14, 52);
  const yawDeg = clamp(activePreset.yawDeg + yawOffset, -14, 14);
  const isTilted = yawOffset !== 0 || pitchOffset !== 0;

  const safeTransform = clampViewportTransform({
    panX: viewTransform.panX,
    panY: viewTransform.panY,
    zoom: viewTransform.zoom,
    maxZoom: effectiveMaxZoom,
    width,
    height,
  });

  const isModified =
    isCustomModified ||
    Math.abs(safeTransform.zoom - 1) > 0.01 ||
    Math.abs(safeTransform.panX) > 1 ||
    Math.abs(safeTransform.panY) > 1 ||
    presetIdx !== 0 ||
    isTilted;

  const lod = getLodLevel(safeTransform.zoom);
  const viewBox = computeSceneViewBox({
    width,
    height,
    focusX: focusX + safeTransform.panX,
    focusY: focusY + safeTransform.panY,
    zoom: safeTransform.zoom,
    minZoom: ZOOM_MIN,
    maxZoom: effectiveMaxZoom,
  });

  // Synchronize optional HiDPI canvas layer with the exact SVG viewBox
  useEffect(() => {
    if (!renderCanvas || !canvasRef.current || overlayContent) return;
    const canvas = canvasRef.current;
    const cssW = Math.max(100, containerSize.width || width);
    const cssH = Math.max(100, containerSize.height || height);
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Match SVG preserveAspectRatio="xMidYMid meet"
    const scale = Math.min(cssW / viewBox.w, cssH / viewBox.h);
    const offsetX = (cssW - viewBox.w * scale) / 2;
    const offsetY = (cssH - viewBox.h * scale) / 2;
    const toScreenX = (wx) => offsetX + (wx - viewBox.x) * scale;
    const toScreenY = (wy) => offsetY + (wy - viewBox.y) * scale;

    renderCanvas({
      ctx,
      canvas,
      width: cssW,
      height: cssH,
      viewBox,
      scale,
      offsetX,
      offsetY,
      toScreenX,
      toScreenY,
      zoom: safeTransform.zoom,
      dpr,
      pitchDeg,
      yawDeg,
      themeTick,
    });
  }, [renderCanvas, containerSize, width, height, viewBox, safeTransform.zoom, overlayContent, pitchDeg, yawDeg, themeTick]);

  const zoomToPoint = useCallback(
    (worldX = 0, worldY = 0, targetZoom = 1) => {
      setViewTransform(
        clampViewportTransform({
          panX: worldX - focusX,
          panY: worldY - focusY,
          zoom: targetZoom,
          maxZoom: effectiveMaxZoom,
          width,
          height,
        })
      );
    },
    [focusX, focusY, effectiveMaxZoom, width, height]
  );

  const handleZoomBy = useCallback(
    (direction) => {
      setViewTransform((prev) => {
        const mag =
          prev.zoom >= 4 ? prev.zoom * 0.42 : prev.zoom >= 2 ? prev.zoom * 0.35 : ZOOM_STEP;
        return zoomAroundPoint({
          panX: prev.panX,
          panY: prev.panY,
          zoom: prev.zoom,
          nextZoom: prev.zoom + direction * mag,
          maxZoom: effectiveMaxZoom,
          width,
          height,
        });
      });
    },
    [effectiveMaxZoom, width, height]
  );

  const handleFit = useCallback(() => {
    if (onFitToggle) {
      onFitToggle();
      return;
    }
    setViewTransform({ zoom: 1, panX: 0, panY: 0 });
  }, [onFitToggle]);

  const handleCyclePreset = () => {
    setPresetIdx((i) => (i + 1) % CAMERA_PRESETS.length);
    setYawOffset(0);
    setPitchOffset(0);
  };

  const handleResetView = useCallback(() => {
    setPresetIdx(0);
    setYawOffset(0);
    setPitchOffset(0);
    setViewTransform({ zoom: 1, panX: 0, panY: 0 });
    onResetExtra?.();
  }, [onResetExtra]);

  const handleJumpSubmit = (e) => {
    e.preventDefault();
    if (!onJumpToIndex || totalCount <= 0) return;
    const parsed = parseInt(jumpDraft, 10);
    if (!Number.isFinite(parsed)) return;
    const clampedIdx = clamp(parsed, 0, totalCount - 1);
    onJumpToIndex(clampedIdx);
    setJumpDraft(String(clampedIdx));
  };

  const mapEventToWorld = (e) => {
    const el = viewportRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scale = Math.min(rect.width / viewBox.w, rect.height / viewBox.h);
    const offsetX = (rect.width - viewBox.w * scale) / 2;
    const offsetY = (rect.height - viewBox.h * scale) / 2;
    return {
      wx: viewBox.x + (e.clientX - rect.left - offsetX) / scale,
      wy: viewBox.y + (e.clientY - rect.top - offsetY) / scale,
    };
  };

  const handlePointerDown = (e) => {
    if (overlayContent) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest?.('.v3d-hud, .v3d-edge-pill')) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      gestureRef.current = {
        ...gestureRef.current,
        mode: 'pinch',
        moved: true,
        pinchStartDist: dist,
        pinchStartZoom: safeTransform.zoom,
      };
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      return;
    }

    gestureRef.current = {
      ...gestureRef.current,
      mode: e.shiftKey ? 'tilt' : 'pan',
      moved: false,
      suppressNextClick: false,
      startX: e.clientX,
      startY: e.clientY,
      basePanX: safeTransform.panX,
      basePanY: safeTransform.panY,
      baseYaw: yawOffset,
      basePitch: pitchOffset,
    };
  };

  const handlePointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const g = gestureRef.current;
    if (g.mode === 'pinch' && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const ratio = dist / Math.max(1, g.pinchStartDist);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = e.currentTarget.getBoundingClientRect();
      const cursorNormX = rect.width > 0 ? (midX - rect.left) / rect.width - 0.5 : 0;
      const cursorNormY = rect.height > 0 ? (midY - rect.top) / rect.height - 0.5 : 0;
      setViewTransform((prev) =>
        zoomAroundPoint({
          panX: prev.panX,
          panY: prev.panY,
          zoom: prev.zoom,
          nextZoom: g.pinchStartZoom * ratio,
          maxZoom: effectiveMaxZoom,
          cursorNormX,
          cursorNormY,
          width,
          height,
        })
      );
      return;
    }

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (!g.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      g.moved = true;
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    if (g.mode === 'tilt') {
      setYawOffset(clamp(Math.round(g.baseYaw + dx * 0.08), -12, 12));
      setPitchOffset(clamp(Math.round(g.basePitch + dy * 0.06), -7, 7));
    } else if (g.mode === 'pan') {
      const rect = e.currentTarget.getBoundingClientRect();
      const scale = Math.min(
        rect.width > 0 ? rect.width / viewBox.w : 1,
        rect.height > 0 ? rect.height / viewBox.h : 1
      );
      setViewTransform((prev) =>
        clampViewportTransform({
          panX: g.basePanX - dx / Math.max(0.05, scale),
          panY: g.basePanY - dy / Math.max(0.05, scale),
          zoom: prev.zoom,
          maxZoom: effectiveMaxZoom,
          width,
          height,
        })
      );
    }
  };

  const handlePointerEnd = (e) => {
    pointersRef.current.delete(e.pointerId);
    if (gestureRef.current.moved) {
      gestureRef.current.suppressNextClick = true;
    }
    if (pointersRef.current.size === 0) {
      gestureRef.current.mode = 'idle';
      gestureRef.current.moved = false;
      setIsDragging(false);
    }
  };

  const handleClickCapture = (e) => {
    if (gestureRef.current.suppressNextClick) {
      gestureRef.current.suppressNextClick = false;
      e.stopPropagation();
      e.preventDefault();
    }
  };

  const handleStageClick = (e) => {
    if (!onCanvasPointer || !renderCanvas || overlayContent) return;
    if (e.target.closest?.('.v3d-hud, .v3d-edge-pill')) return;
    const pt = mapEventToWorld(e);
    if (pt) onCanvasPointer('click', pt.wx, pt.wy, e, { pitchDeg, yawDeg });
  };

  const handleStageDoubleClick = (e) => {
    if (!onCanvasPointer || !renderCanvas || overlayContent) return;
    if (e.target.closest?.('.v3d-hud, .v3d-edge-pill')) return;
    const pt = mapEventToWorld(e);
    if (pt) onCanvasPointer('dblclick', pt.wx, pt.wy, e, { pitchDeg, yawDeg });
  };

  const presetLabel = isAr ? activePreset.labelAr : activePreset.labelEn;
  const isNavActive = safeTransform.zoom !== 1 || isDragging;
  const touchActionClass = isNavActive ? 'is-panning-locked' : '';
  const showJumpHud = !overlayContent && totalCount > 16 && Boolean(onJumpToIndex);

  return (
    <div className={`v3d-stage ${compact ? 'is-compact' : ''} is-lod-${lod}`}>
      <div
        ref={viewportRef}
        className={`v3d-viewport ${isDragging ? 'is-dragging' : ''} ${touchActionClass} ${overlayContent ? 'has-overlay' : ''} ${renderCanvas ? 'has-canvas' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onClickCapture={handleClickCapture}
        onClick={handleStageClick}
        onDoubleClick={handleStageDoubleClick}
      >
        {/* Floating Corner HUD: status left, smart viewport controls right */}
        <div className="v3d-hud">
          {headerStart ? <div className="v3d-hud-group">{headerStart}</div> : <span aria-hidden="true" />}
          <div className="v3d-hud-group v3d-cam-controls" dir="ltr">
            {headerEnd}
            {showJumpHud && (
              <form className="v3d-hud-jump" onSubmit={handleJumpSubmit}>
                <Hash size={10} aria-hidden="true" />
                <input
                  type="number"
                  min={0}
                  max={Math.max(0, totalCount - 1)}
                  value={jumpDraft}
                  onChange={(e) => setJumpDraft(e.target.value)}
                  placeholder={`0..${Math.max(0, totalCount - 1)}`}
                  aria-label="Jump to index"
                  className="font-mono"
                />
              </form>
            )}
            {!overlayContent && onFocusActive && totalCount > 16 && (
              <button
                type="button"
                className="v3d-cam-btn v3d-cam-btn--icon"
                onClick={onFocusActive}
                title="Focus active"
                aria-label="Focus active"
              >
                <Crosshair size={12} />
              </button>
            )}
            {!overlayContent && (
              <div className="v3d-hud-zoom-group" role="group" aria-label="Zoom controls">
                <button
                  type="button"
                  className="v3d-cam-btn v3d-cam-btn--icon"
                  disabled={safeTransform.zoom <= ZOOM_MIN + 0.01}
                  title="Zoom out"
                  aria-label="Zoom out"
                  onClick={() => handleZoomBy(-1)}
                >
                  <Minus size={12} />
                </button>
                <span className="v3d-zoom-val font-mono">
                  {safeTransform.zoom >= 10
                    ? `${Math.round(safeTransform.zoom * 10) / 10}×`
                    : `${Math.round(safeTransform.zoom * 100)}%`}
                </span>
                <button
                  type="button"
                  className="v3d-cam-btn v3d-cam-btn--icon"
                  disabled={safeTransform.zoom >= effectiveMaxZoom - 0.01}
                  title="Zoom in"
                  aria-label="Zoom in"
                  onClick={() => handleZoomBy(1)}
                >
                  <Plus size={12} />
                </button>
              </div>
            )}
            <button
              type="button"
              className={`v3d-cam-btn v3d-cam-btn--icon ${onFitToggle && overlayContent ? 'is-active' : ''}`}
              onClick={handleFit}
              title="Fit view"
              aria-label="Fit view"
            >
              <Maximize2 size={12} />
            </button>
            {!overlayContent && (
              <button
                type="button"
                className="v3d-cam-btn"
                onClick={handleCyclePreset}
                title={isAr ? 'تبديل زاوية العرض' : 'Camera angle'}
                aria-label={isAr ? `زاوية العرض: ${presetLabel}` : `Camera angle: ${presetLabel}`}
              >
                <Compass size={12} />
                <span className="v3d-cam-deg font-mono">{Math.round(pitchDeg)}°</span>
              </button>
            )}
            {isModified && (
              <button
                type="button"
                className="v3d-cam-btn v3d-cam-btn--icon"
                onClick={handleResetView}
                title="Reset view"
                aria-label="Reset view"
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        </div>

        {overlayContent ? (
          <div className="v3d-overlay-host">{overlayContent}</div>
        ) : (
          <div className="v3d-canvas-host">
            {renderCanvas && (
              <canvas
                ref={canvasRef}
                className="v3d-data-canvas"
                aria-hidden="true"
              />
            )}
            <svg
              className="v3d-svg"
              viewBox={viewBox.str}
              preserveAspectRatio="xMidYMid meet"
              role="img"
              aria-label={ariaLabel}
            >
              <IsoDefs idPrefix={idPrefix} />

              {!renderCanvas && (
                <>
                  <rect
                    x={viewBox.x - 1000}
                    y={viewBox.y - 600}
                    width={viewBox.w + 2000}
                    height={viewBox.h + 1200}
                    fill={`url(#${idPrefix}-spotlight)`}
                    pointerEvents="none"
                  />

                  <rect
                    x={viewBox.x - 1000}
                    y={viewBox.y - 600}
                    width={viewBox.w + 2000}
                    height={viewBox.h + 1200}
                    fill={`url(#${idPrefix}-grid-pat)`}
                    mask={`url(#${idPrefix}-grid-mask)`}
                    pointerEvents="none"
                  />
                </>
              )}

              {typeof children === 'function'
                ? children({
                    idPrefix,
                    pitchDeg,
                    yawDeg,
                    reducedMotion,
                    zoom: safeTransform.zoom,
                    lod,
                    containerWidth,
                    viewBox,
                    zoomToPoint,
                    resetViewport: handleResetView,
                  })
                : children}
            </svg>
          </div>
        )}
      </div>

      {footer}
    </div>
  );
}
