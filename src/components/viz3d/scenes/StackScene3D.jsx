import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { formatPythonValue } from '../../../utils/formatters';
import { reconcileStableItems } from '../isoMath';
import { CeramicPlate3D } from '../objects/CeramicPlate3D';
import { IsoCalloutPin } from '../IsoPrimitives';
import { IsoStage } from '../IsoStage';
import {
  computeDynamicMaxZoom,
  computeStackCompleteLayout,
} from '../viewportMath';

function initFallbackEntities(values, startId, prefix) {
  const counter = { current: startId };
  const items = reconcileStableItems([], values, counter, prefix);
  return { source: values, items, nextId: counter.current };
}

function advanceFallbackEntities(prevState, values, prefix) {
  const counter = { current: prevState.nextId };
  const items = reconcileStableItems(prevState.items, values, counter, prefix);
  return { source: values, items, nextId: counter.current };
}

function paletteFromId(id, fallbackIdx = 0) {
  const nums = String(id).match(/\d+/g);
  const seed = nums ? Number(nums[nums.length - 1]) : fallbackIdx;
  return ((seed % 5) + 5) % 5;
}

/**
 * Physical 3D Ceramic Plate Stack (LIFO) with Complete Overview:
 * - Zero hidden or sliced plates for ANY stack depth (8 -> 50 -> 100 -> 500 -> 1,000+).
 * - tier 'hero' (<=16): full sculpted CeramicPlate3D stack with spring physics.
 * - tier 'compact' (17..120): EVERY plate rendered as a 3D ceramic glaze disc + full TOP & selected plates.
 * - tier 'dense' (>120): EVERY plate rendered as an individual rimmed <ellipse data-idx> Base[0] -> TOP[n-1].
 */
export function StackScene3D({
  stack = [],
  stackItems = null,
  currentEvent = null,
  opSeq = 0,
  lastAction = null,
  lang = 'ar',
  animSpeed = 1,
  compact = false,
}) {
  const isAr = lang === 'ar';
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const seqRef = useRef(0);
  const [fallbackState, setFallbackState] = useState(() =>
    initFallbackEntities(stack, 100, 'plate')
  );

  let items;
  if (Array.isArray(stackItems) && stackItems.length === stack.length) {
    items = stackItems;
  } else if (fallbackState.source !== stack) {
    const nextState = advanceFallbackEntities(fallbackState, stack, 'plate');
    setFallbackState(nextState);
    items = nextState.items;
  } else {
    items = fallbackState.items;
  }

  const isError = Boolean(currentEvent?.error);
  const isPush = (currentEvent?.op === 'push' || lastAction === 'push') && !isError;
  const rawIsPeek = (currentEvent?.op === 'peek' || lastAction === 'peek') && !isError;
  const peekTriggerKey = rawIsPeek
    ? `${opSeq}-${currentEvent?.seq ?? currentEvent?.step ?? ''}`
    : null;
  const [settledPeekKey, setSettledPeekKey] = useState(null);
  const isPeek = Boolean(peekTriggerKey) && settledPeekKey !== peekTriggerKey;
  const isClear = lastAction === 'clear';

  const stageW = compact ? 380 : 560;
  const stageH = compact ? 320 : 410;
  const layout = computeStackCompleteLayout(items.length, {
    compact,
    width: stageW,
    height: stageH,
  });
  const maxZoom = computeDynamicMaxZoom(items.length);
  const topIndex = Math.max(0, items.length - 1);

  const speed = Math.max(0.25, Math.min(4, animSpeed || 1));

  useEffect(() => {
    if (!peekTriggerKey) return undefined;
    const holdMs = Math.round(Math.max(450, Math.min(1800, 950 / speed)));
    const timer = setTimeout(() => {
      setSettledPeekKey(peekTriggerKey);
    }, holdMs);
    return () => clearTimeout(timer);
  }, [peekTriggerKey, speed]);

  const rx = layout.plateRx;
  const ry = layout.plateRy;
  const stepPx = layout.stepY;
  const coasterY = layout.baseY;

  const safeSelected =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < items.length
      ? selectedIdx
      : null;

  const restingTopPlateY =
    items.length > 0
      ? coasterY - (layout.tier === 'hero' ? 16 : 6) - topIndex * stepPx
      : coasterY - 14;
  const topPlateY = items.length > 0 ? restingTopPlateY - (isPeek ? 22 : 0) : restingTopPlateY;

  // Frame the entire stack vertically from Base[0] to TOP[n-1] without shifting camera on peek
  const stackMidY = items.length > 0 ? (coasterY + restingTopPlateY) / 2 - 8 : coasterY - 40;
  const focusY = stackMidY;

  const requestFocus = useCallback((panY, zoom) => {
    seqRef.current += 1;
    setFocusTarget({ panX: 0, panY: panY - focusY, zoom, seq: seqRef.current });
  }, [focusY]);

  const handleJumpToIndex = useCallback(
    (idx) => {
      if (items.length === 0) return;
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      setSelectedIdx(clamped);
      const y = coasterY - (layout.tier === 'hero' ? 16 : 6) - clamped * stepPx;
      const targetZoom =
        layout.tier === 'hero' ? 1.2 : layout.tier === 'compact' ? Math.min(maxZoom, 2.8) : Math.min(maxZoom, 6);
      requestFocus(y, targetZoom);
    },
    [items.length, coasterY, layout.tier, stepPx, maxZoom, requestFocus]
  );

  const handleFocusActive = useCallback(() => {
    if (items.length === 0) return;
    handleJumpToIndex(topIndex);
  }, [items.length, handleJumpToIndex, topIndex]);

  const footer =
    safeSelected !== null ? (
      <div className="v3d-inspect-pill" role="region" aria-label={isAr ? 'العنصر المحدد' : 'Selected element'}>
        <span className="font-mono" dir="ltr">
          stack[{safeSelected.toLocaleString()}] ={' '}
          <strong>{formatPythonValue(items[safeSelected].value)}</strong>
        </span>
        {safeSelected === topIndex && (
          <span className="badge badge--mono badge--predict">TOP</span>
        )}
        {safeSelected === 0 && (
          <span className="badge badge--mono">BASE</span>
        )}
        <button
          type="button"
          className="chip-btn is-active"
          onClick={() => handleJumpToIndex(safeSelected)}
        >
          <span dir="ltr">Focus</span>
        </button>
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

  const coasterRx = rx + 20;
  const coasterRy = Math.max(12, ry + 10);
  const coasterH = 14;
  const coasterSidePath =
    `M ${-coasterRx},0 ` +
    `A ${coasterRx} ${coasterRy} 0 0 0 ${coasterRx},0 ` +
    `L ${coasterRx},${coasterH} ` +
    `A ${coasterRx} ${coasterRy} 0 0 1 ${-coasterRx},${coasterH} Z`;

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

  return (
    <IsoStage
      width={stageW}
      height={stageH}
      focusX={0}
      focusY={focusY}
      compact={compact}
      lang={lang}
      maxZoom={maxZoom}
      focusTarget={focusTarget}
      totalCount={items.length}
      onJumpToIndex={handleJumpToIndex}
      onFocusActive={handleFocusActive}
      footer={footer}
      onResetExtra={() => setSelectedIdx(null)}
      ariaLabel={`Stack 3D (${items.length} elements)`}
    >
      {({ idPrefix, pitchDeg, yawDeg, reducedMotion, zoom, viewBox, lod }) => {
        const tiltShiftX = yawDeg * 0.9;
        const tiltScaleY = Math.max(0.76, Math.min(1.24, pitchDeg / 30));
        const effRy = ry * tiltScaleY;
        const exitMeta = { isClear, speed, reducedMotion, totalCount: items.length };

        const labelStride =
          layout.tier === 'compact'
            ? zoom >= 4
              ? 1
              : zoom >= 2.2
              ? Math.max(1, Math.ceil(14 / Math.max(1, stepPx * zoom)))
              : Infinity
            : zoom >= 3.5
            ? Math.max(1, Math.ceil(16 / Math.max(0.15, stepPx * zoom)))
            : Infinity;

        return (
          <motion.g
            key={isError ? `err-${opSeq}` : 'stack-rig'}
            initial={false}
            animate={
              reducedMotion
                ? { x: 0, y: 0 }
                : isError
                ? { x: [0, -7, 7, -4.5, 4.5, 0], y: 0 }
                : isPush && opSeq > 0
                ? { x: 0, y: [0, 3, -0.6, 0] }
                : { x: 0, y: 0 }
            }
            transition={{
              duration: reducedMotion ? 0.01 : isError ? 0.36 : 0.3,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={layout.tier !== 'hero' ? handleDelegatedClick : undefined}
            onDoubleClick={layout.tier !== 'hero' ? handleDelegatedDoubleClick : undefined}
          >
            {/* Turned walnut/ceramic coaster pedestal */}
            <g transform={`translate(${tiltShiftX}, ${coasterY})`}>
              {lod !== 'overview' && (
                <ellipse
                  cx={4}
                  cy={coasterH + 8}
                  rx={coasterRx + 10}
                  ry={Math.max(12, coasterRy * tiltScaleY + 8)}
                  fill="var(--v3d-shadow-color)"
                  opacity={0.22}
                  filter={`url(#${idPrefix}-shadow-soft)`}
                />
              )}
              <path
                d={coasterSidePath}
                fill={`url(#${idPrefix}-wood-side)`}
                stroke={isError ? 'var(--state-error)' : 'var(--v3d-wood-outline)'}
                strokeWidth={isError ? 1.8 : 1}
              />
              <ellipse
                cx={0}
                cy={0}
                rx={coasterRx}
                ry={Math.max(10, coasterRy * tiltScaleY)}
                fill={`url(#${idPrefix}-wood-top)`}
                stroke={isError ? 'var(--state-error)' : 'var(--v3d-wood-outline)'}
                strokeWidth={isError ? 1.8 : 1}
              />
              <ellipse
                cx={0}
                cy={0}
                rx={coasterRx - 10}
                ry={Math.max(7, (coasterRy - 4) * tiltScaleY)}
                fill="none"
                stroke="var(--accent-signal-fill)"
                strokeWidth="1.15"
                opacity={0.5}
              />
              <text
                x={0}
                y={Math.max(10, coasterRy * tiltScaleY) + coasterH + 15}
                textAnchor="middle"
                className="v3d-station-sub"
                direction="ltr"
              >
                {items.length > 0 ? `STACK · BASE [0]` : 'STACK'}
              </text>
            </g>

            {items.length === 0 && (
              <text
                x={tiltShiftX}
                y={coasterY - 12}
                textAnchor="middle"
                className="v3d-empty-label"
                direction="ltr"
              >
                {isAr ? 'فارغ' : 'EMPTY'}
              </text>
            )}

            {/* TIER 1: HERO (<= 16 plates) — every plate sculpted CeramicPlate3D */}
            {layout.tier === 'hero' && (
              <>
                {isPush && opSeq > 0 && !reducedMotion && items.length > 0 && (
                  <motion.ellipse
                    key={`ripple-${opSeq}`}
                    cx={tiltShiftX}
                    cy={coasterY - 14 - Math.max(0, topIndex - 1) * stepPx}
                    rx={rx * 0.72}
                    ry={effRy * 0.68}
                    fill="none"
                    stroke="var(--state-push)"
                    strokeWidth="2.2"
                    initial={{ opacity: 0.75, scale: 0.82 }}
                    animate={{ opacity: 0, scale: 1.24 }}
                    transition={{ duration: 0.42 / speed, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      transformOrigin: `${tiltShiftX}px ${coasterY - 14 - Math.max(0, topIndex - 1) * stepPx}px`,
                    }}
                    pointerEvents="none"
                  />
                )}
                <AnimatePresence custom={exitMeta} initial={false}>
                  {items.map(({ id, value }, idx) => {
                    const isTop = idx === topIndex;
                    const isSel = safeSelected === idx;
                    const platePeeking = isTop && isPeek;
                    const targetY = coasterY - 16 - idx * stepPx - (platePeeking ? 22 : 0);
                    const settleRotate = platePeeking ? -1.4 : isSel ? 0.6 : 0;
                    const moveDuration = Math.min(0.8, Math.max(0.14, 0.42 / speed));

                    return (
                      <motion.g
                        key={id}
                        custom={{ isClear, speed, reducedMotion, distFromTop: topIndex - idx }}
                        initial={
                          reducedMotion
                            ? { x: tiltShiftX, y: targetY, opacity: 1 }
                            : isPush && opSeq > 0 && isTop
                            ? { x: tiltShiftX + 110, y: targetY - 105, opacity: 0 }
                            : false
                        }
                        animate={{ x: tiltShiftX, y: targetY, opacity: 1 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0, transition: { duration: 0.05 } }
                            : (custom) => {
                                const dur = Math.min(0.75, Math.max(0.14, 0.4 / (custom?.speed || 1)));
                                if (custom?.isClear) {
                                  const dir = (custom.distFromTop % 2 === 0 ? -1 : 1) * 90;
                                  return {
                                    x: tiltShiftX + dir,
                                    y: targetY - 105,
                                    opacity: 0,
                                    transition: {
                                      duration: dur * 0.85,
                                      delay: (custom.distFromTop || 0) * 0.035,
                                      ease: [0.32, 0, 0.67, 0],
                                    },
                                  };
                                }
                                return {
                                  x: [tiltShiftX, tiltShiftX - 18, tiltShiftX - 125],
                                  y: [targetY, targetY - 40, targetY - 108],
                                  opacity: [1, 1, 0],
                                  transition: {
                                    duration: dur,
                                    times: [0, 0.36, 1],
                                    ease: [0.32, 0, 0.67, 0],
                                  },
                                };
                              }
                        }
                        transition={
                          reducedMotion
                            ? { duration: 0.01 }
                            : { duration: moveDuration, ease: [0.16, 1, 0.3, 1] }
                        }
                      >
                        <motion.g
                          style={{ transformOrigin: '0px 0px' }}
                          initial={reducedMotion ? false : { rotate: -7, scale: 0.94 }}
                          animate={{ rotate: settleRotate, scale: 1 }}
                          transition={
                            reducedMotion
                              ? { duration: 0.01 }
                              : { type: 'spring', stiffness: 260, damping: 24, mass: 0.8 }
                          }
                        >
                          <CeramicPlate3D
                            value={value}
                            index={idx}
                            isTop={isTop}
                            isSelected={isSel}
                            isPeeking={platePeeking}
                            paletteIdx={paletteFromId(id, idx)}
                            rx={rx}
                            ry={effRy}
                            idPrefix={idPrefix}
                            onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                          />
                        </motion.g>
                      </motion.g>
                    );
                  })}
                </AnimatePresence>
              </>
            )}

            {/* TIER 2: COMPACT (17..120 plates) — EVERY plate 0..n-1 as 3D ceramic glaze disc */}
            {layout.tier === 'compact' && (
              <g>
                {items.map((item, idx) => {
                  const isTop = idx === topIndex;
                  const isSel = safeSelected === idx;
                  if (isTop || isSel) return null;
                  const k = paletteFromId(item.id, idx);
                  const cy = coasterY - 6 - idx * stepPx;
                  const rimH = Math.max(2.2, Math.min(7, stepPx * 0.9));
                  return (
                    <g key={item.id} className="v3d-plate-mini" data-idx={idx}>
                      <path
                        d={`M ${tiltShiftX - rx},${cy} A ${rx} ${effRy} 0 0 0 ${tiltShiftX + rx},${cy} L ${tiltShiftX + rx},${cy + rimH} A ${rx} ${effRy} 0 0 1 ${tiltShiftX - rx},${cy + rimH} Z`}
                        fill={`var(--v3d-plate-${k}-deep)`}
                        stroke="var(--v3d-plate-outline)"
                        strokeWidth="0.45"
                        data-idx={idx}
                      />
                      <ellipse
                        cx={tiltShiftX}
                        cy={cy}
                        rx={rx}
                        ry={effRy}
                        fill={`var(--v3d-plate-${k}-rim-a)`}
                        stroke={`var(--v3d-plate-${k}-accent)`}
                        strokeWidth="0.5"
                        strokeOpacity={0.5}
                        data-idx={idx}
                      />
                    </g>
                  );
                })}

                {/* Highlighted deep selected plate shifted sideways as full sculpted CeramicPlate3D */}
                {safeSelected !== null && safeSelected !== topIndex && (
                  <g
                    transform={`translate(${tiltShiftX + 42}, ${coasterY - 6 - safeSelected * stepPx})`}
                  >
                    <line
                      x1={-42}
                      y1={0}
                      x2={0}
                      y2={0}
                      stroke="var(--accent-signal-fill)"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                      pointerEvents="none"
                    />
                    <CeramicPlate3D
                      value={items[safeSelected].value}
                      index={safeSelected}
                      isTop={false}
                      isSelected={true}
                      isPeeking={false}
                      paletteIdx={paletteFromId(items[safeSelected].id, safeSelected)}
                      rx={rx * 0.82}
                      ry={effRy * 0.85}
                      idPrefix={idPrefix}
                      onClick={() => setSelectedIdx(null)}
                    />
                  </g>
                )}

                {/* Full sculpted CeramicPlate3D on TOP */}
                {items.length > 0 && (
                  <motion.g
                    initial={false}
                    animate={{ x: tiltShiftX, y: topPlateY }}
                    transition={
                      reducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
                    }
                  >
                    <CeramicPlate3D
                      value={items[topIndex].value}
                      index={topIndex}
                      isTop={true}
                      isSelected={safeSelected === topIndex}
                      isPeeking={isPeek}
                      paletteIdx={paletteFromId(items[topIndex].id, topIndex)}
                      rx={rx}
                      ry={effRy}
                      idPrefix={idPrefix}
                      onClick={() => setSelectedIdx((prev) => (prev === topIndex ? null : topIndex))}
                    />
                  </motion.g>
                )}

                {/* Viewport-aware zoomed value stamps */}
                {Number.isFinite(labelStride) &&
                  items.map((item, idx) => {
                    if (idx === topIndex || idx === safeSelected || idx % labelStride !== 0) return null;
                    const cy = coasterY - 6 - idx * stepPx;
                    if (cy < viewBox.y - 12 || cy > viewBox.y + viewBox.h + 12) return null;
                    return (
                      <text
                        key={`lbl-${idx}`}
                        x={tiltShiftX + rx + 8}
                        y={cy + 3}
                        className="v3d-dense-label font-mono"
                        direction="ltr"
                        pointerEvents="none"
                      >
                        [{idx}] {formatPythonValue(item.value)}
                      </text>
                    );
                  })}
              </g>
            )}

            {/* TIER 3: DENSE (> 120 plates) — EVERY plate 0..n-1 as individual <ellipse data-idx> */}
            {layout.tier === 'dense' && (
              <g>
                {items.map((item, idx) => {
                  const k = paletteFromId(item.id, idx);
                  const cy = coasterY - 6 - idx * stepPx;
                  const isSel = safeSelected === idx;
                  const isTop = idx === topIndex;
                  if (isTop) return null;
                  return (
                    <ellipse
                      key={item.id}
                      data-idx={idx}
                      cx={tiltShiftX + (isSel ? 28 : 0)}
                      cy={cy}
                      rx={rx}
                      ry={effRy}
                      fill={isSel ? 'var(--accent-signal-fill)' : `var(--v3d-plate-${k}-mid)`}
                      stroke={isSel ? 'var(--v3d-pin-signal-stroke)' : `var(--v3d-plate-${k}-accent)`}
                      strokeWidth={isSel ? 0.9 : 0.28}
                      strokeOpacity={isSel ? 1 : 0.55}
                      className="v3d-plate-mini"
                    />
                  );
                })}

                {/* Side popped hero plate when inspecting a deep item in a 500–1,000+ plate stack */}
                {safeSelected !== null && safeSelected !== topIndex && (
                  <g
                    transform={`translate(${tiltShiftX + rx * 0.92}, ${coasterY - 6 - safeSelected * stepPx})`}
                    pointerEvents="none"
                  >
                    <line
                      x1={-rx * 0.45}
                      y1={0}
                      x2={0}
                      y2={0}
                      stroke="var(--accent-signal-fill)"
                      strokeWidth="1.2"
                    />
                    <rect
                      x={4}
                      y={-12}
                      width={Math.max(76, (formatPythonValue(items[safeSelected].value).length + String(safeSelected).length) * 6.8 + 26)}
                      height={22}
                      rx={11}
                      fill="var(--accent-signal-fill)"
                      stroke="var(--v3d-pin-signal-stroke)"
                      strokeWidth="1"
                    />
                    <text
                      x={12}
                      y={3}
                      className="v3d-edge-pill-text"
                      style={{ fill: '#fff', textAnchor: 'start' }}
                      direction="ltr"
                    >
                      [{safeSelected}] = {formatPythonValue(items[safeSelected].value)}
                    </text>
                  </g>
                )}

                {/* Sculpted TOP CeramicPlate3D */}
                {items.length > 0 && (
                  <motion.g
                    initial={false}
                    animate={{ x: tiltShiftX, y: topPlateY }}
                    transition={
                      reducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
                    }
                  >
                    <CeramicPlate3D
                      value={items[topIndex].value}
                      index={topIndex}
                      isTop={true}
                      isSelected={safeSelected === topIndex}
                      isPeeking={isPeek}
                      paletteIdx={paletteFromId(items[topIndex].id, topIndex)}
                      rx={rx}
                      ry={effRy * 1.4}
                      idPrefix={idPrefix}
                      onClick={() => setSelectedIdx((prev) => (prev === topIndex ? null : topIndex))}
                    />
                  </motion.g>
                )}

                {/* Viewport-aware zoomed labels showing individual plates */}
                {Number.isFinite(labelStride) &&
                  items.map((item, idx) => {
                    if (idx === topIndex || idx % labelStride !== 0) return null;
                    const cy = coasterY - 6 - idx * stepPx;
                    if (cy < viewBox.y - 8 || cy > viewBox.y + viewBox.h + 8) return null;
                    return (
                      <text
                        key={`dl-${idx}`}
                        x={tiltShiftX - rx - 6}
                        y={cy + 2}
                        textAnchor="end"
                        className="v3d-dense-label font-mono"
                        style={{ fontSize: `${Math.max(1.8, Math.min(8, 10 / Math.max(1, zoom * 0.5)))}px` }}
                        direction="ltr"
                        pointerEvents="none"
                      >
                        [{idx}]: {formatPythonValue(item.value)}
                      </text>
                    );
                  })}
              </g>
            )}

            {/* Always-visible TOP callout pin */}
            {items.length > 0 && (
              <IsoCalloutPin
                screenX={tiltShiftX}
                screenY={topPlateY - effRy - (layout.tier === 'hero' ? 6 : 12)}
                stemHeight={layout.tier === 'dense' ? 14 : 20}
                label={isPeek ? `TOP [${topIndex}] · PEEK` : `TOP [${topIndex}]`}
                tone={isError ? 'error' : isPeek ? 'signal' : isPush ? 'push' : 'brand'}
                reducedMotion={reducedMotion}
              />
            )}
          </motion.g>
        );
      }}
    </IsoStage>
  );
}
