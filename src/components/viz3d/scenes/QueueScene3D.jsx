import { useCallback, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { formatPythonValue } from '../../../utils/formatters';
import { isoTopTextTransform, projectIso, reconcileStableItems } from '../isoMath';
import { QueuePerson3D } from '../objects/QueuePerson3D';
import { IsoPlinth, IsoStanchionRope } from '../IsoPrimitives';
import { IsoStage } from '../IsoStage';
import {
  computeDynamicMaxZoom,
  computeQueueCompleteLayout,
} from '../viewportMath';

function initQueueEntities(values, startId, prefix) {
  const counter = { current: startId };
  const items = reconcileStableItems([], values, counter, prefix);
  return { source: values, items, nextId: counter.current };
}

function advanceQueueEntities(prevState, values, prefix) {
  const counter = { current: prevState.nextId };
  const items = reconcileStableItems(prevState.items, values, counter, prefix);
  return { source: values, items, nextId: counter.current };
}

function seedFromId(id, fallback = 0) {
  const m = String(id).match(/\d+/g);
  return m ? Number(m[m.length - 1]) : fallback;
}

/**
 * Lightweight 3D-shaded mini figurine used in serpentine complete overview (11..120 items)
 * so EVERY person in the queue stays visible in exact FIFO order.
 */
function MiniQueuePerson({
  idx,
  value,
  x,
  y,
  scale = 1,
  outfitIdx = 0,
  skinIdx = 0,
  isFront = false,
  isRear = false,
  isSelected = false,
  isHighlighted = false,
  showValue = false,
}) {
  const valStr = formatPythonValue(value);
  const ringStroke = isSelected || isHighlighted
    ? 'var(--accent-signal-fill)'
    : isFront
    ? 'var(--state-push)'
    : isRear
    ? 'var(--brand-primary)'
    : null;

  return (
    <g
      className="v3d-interactive v3d-person-mini"
      data-idx={idx}
      transform={`translate(${x}, ${y}) scale(${scale})`}
    >
      {/* Contact shadow */}
      <ellipse cx={1} cy={1.5} rx={10} ry={4.2} fill="var(--v3d-shadow-color)" opacity={0.22} pointerEvents="none" />
      {ringStroke && (
        <ellipse
          cx={0}
          cy={1.2}
          rx={14}
          ry={6.5}
          fill={isSelected || isHighlighted ? 'var(--accent-signal-soft)' : isFront ? 'var(--state-push-soft)' : 'var(--brand-primary-soft)'}
          stroke={ringStroke}
          strokeWidth={isSelected || isHighlighted ? 2.2 : 1.5}
          pointerEvents="none"
        />
      )}
      {/* Torso / jacket */}
      <path
        d="M -7,-4 L -6,-18 C -6,-23 6,-23 6,-18 L 7,-4 Z"
        fill={`var(--v3d-outfit-${outfitIdx}-b)`}
        stroke="var(--v3d-person-outline)"
        strokeWidth="0.9"
        data-idx={idx}
      />
      {/* Subtle jacket left highlight */}
      <path
        d="M -6,-17 C -5.5,-21 -1,-22 0,-22 L -1,-4 L -6.5,-4 Z"
        fill={`var(--v3d-outfit-${outfitIdx}-a)`}
        opacity={0.75}
        pointerEvents="none"
      />
      {/* Head */}
      <circle
        cx={0}
        cy={-28}
        r={6.4}
        fill={`var(--v3d-skin-${skinIdx}-mid)`}
        stroke="var(--v3d-person-outline)"
        strokeWidth="0.8"
        data-idx={idx}
      />
      {/* Hair cap */}
      <path
        d="M -6.3,-28.5 C -6.5,-35.5 6.5,-35.5 6.3,-28.5 C 4,-31.5 -3.5,-31.5 -6.3,-28.5 Z"
        fill={`var(--v3d-hair-${outfitIdx % 4}-a)`}
        pointerEvents="none"
      />
      {showValue && (
        <g pointerEvents="none" transform="translate(0, -40)">
          <rect
            x={-Math.max(14, valStr.length * 4 + 6)}
            y={-8}
            width={Math.max(28, valStr.length * 8 + 12)}
            height={14}
            rx={7}
            fill={isFront ? 'var(--state-push)' : isRear ? 'var(--brand-primary)' : 'var(--v3d-pill-bg)'}
            stroke={isSelected ? 'var(--accent-signal-fill)' : 'var(--v3d-pill-border)'}
            strokeWidth={isSelected ? 1.4 : 0.7}
          />
          <text
            x={0}
            y={2}
            textAnchor="middle"
            className="v3d-mini-pill-text font-mono"
            style={{ fill: isFront || isRear ? '#fff' : 'var(--ink-primary)' }}
            direction="ltr"
          >
            {valStr}
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * Adaptive 3D Human Queue (FIFO) with Complete Overview:
 * - Zero hidden or omitted people for ANY Queue size (8 -> 50 -> 100 -> 500 -> 1,000+).
 * - tier 'hero' (<=10): straight isometric velvet-rope aisle with full QueuePerson3D.
 * - tier 'serpentine' (11..120): continuous S-curve FIFO lane with MiniQueuePerson for every item.
 * - tier 'dense' (>120): continuous S-curve FIFO lane with miniature human silhouette for every item.
 */
export function QueueScene3D({
  queue = [],
  queueItems = null,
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
    initQueueEntities(queue, 200, 'person')
  );

  let items;
  if (Array.isArray(queueItems) && queueItems.length === queue.length) {
    items = queueItems;
  } else if (fallbackState.source !== queue) {
    const nextState = advanceQueueEntities(fallbackState, queue, 'person');
    setFallbackState(nextState);
    items = nextState.items;
  } else {
    items = fallbackState.items;
  }

  const itemSig = items.length <= 120 ? items.map((it) => it.id).join('|') : `dense-${items.length}`;
  const [trackState, setTrackState] = useState(() => ({
    sig: itemSig,
    indexMap: new Map(items.map((it, idx) => [it.id, idx])),
    movedIds: new Set(),
  }));

  let movedSet = trackState.movedIds;
  if (trackState.sig !== itemSig) {
    const nextMoved = new Set();
    const nextMap = new Map();
    if (items.length <= 120) {
      items.forEach((item, idx) => {
        nextMap.set(item.id, idx);
        const oldIdx = trackState.indexMap.get(item.id);
        if (oldIdx === undefined || oldIdx !== idx) {
          nextMoved.add(item.id);
        }
      });
    }
    movedSet = nextMoved;
    setTrackState({ sig: itemSig, indexMap: nextMap, movedIds: nextMoved });
  }

  const isError = Boolean(currentEvent?.error);
  const isEnq = (currentEvent?.op === 'enqueue' || lastAction === 'enqueue') && !isError;
  const isDeq = (currentEvent?.op === 'dequeue' || lastAction === 'dequeue') && !isError;
  const isFrontPeek = (currentEvent?.op === 'front' || lastAction === 'front') && !isError;
  const isRearPeek = (currentEvent?.op === 'rear' || lastAction === 'rear') && !isError;
  const isClear = lastAction === 'clear';

  const focusIsRear = isEnq || isRearPeek;
  const focusIndex = focusIsRear ? Math.max(0, items.length - 1) : 0;

  const stageW = compact ? 470 : 720;
  const stageH = compact ? 285 : 350;
  const layout = useMemo(
    () => computeQueueCompleteLayout(items.length, { compact, width: stageW, height: stageH }),
    [items.length, compact, stageW, stageH]
  );
  const maxZoom = computeDynamicMaxZoom(items.length);

  const safeSelected =
    selectedIdx !== null && selectedIdx >= 0 && selectedIdx < items.length
      ? selectedIdx
      : null;

  const speed = Math.max(0.25, Math.min(4, animSpeed || 1));
  const unit = compact ? 32 : 38;
  const heroSpacing = items.length > 7 ? 1.06 : items.length > 5 ? 1.24 : 1.44;
  const heroCount = Math.max(3, items.length);
  const laneLen = heroCount * heroSpacing + 1.4;
  const halfLen = laneLen / 2;
  const startY = -((Math.max(1, items.length) - 1) * heroSpacing) / 2;
  const heroStageW = compact ? 470 : Math.max(580, Math.round(laneLen * 62 + 120));

  const effectiveW = layout.tier === 'hero' ? heroStageW : stageW;
  const effectiveFocusY = layout.tier === 'hero' ? -30 : 0;

  const handleJumpToIndex = useCallback(
    (idx) => {
      if (items.length === 0) return;
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      setSelectedIdx(clamped);
      if (layout.tier !== 'hero' && layout.positions[clamped]) {
        const pt = layout.positions[clamped];
        seqRef.current += 1;
        setFocusTarget({
          panX: pt.x,
          panY: pt.y - effectiveFocusY,
          zoom: layout.tier === 'serpentine' ? Math.min(maxZoom, 2.8) : Math.min(maxZoom, 6.5),
          seq: seqRef.current,
        });
      }
    },
    [items.length, layout, maxZoom, effectiveFocusY]
  );

  const handleFocusActive = useCallback(() => {
    handleJumpToIndex(focusIndex);
  }, [handleJumpToIndex, focusIndex]);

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

  // Precompute serpentine guide polyline connecting row-end turns
  const serpentinePath = useMemo(() => {
    if (layout.tier === 'hero' || layout.positions.length < 2) return '';
    return layout.positions
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
      .join(' ');
  }, [layout]);

  const footer =
    safeSelected !== null ? (
      <div className="v3d-inspect-pill" role="region" aria-label={isAr ? 'العنصر المحدد' : 'Selected element'}>
        <span className="font-mono" dir="ltr">
          queue[{safeSelected.toLocaleString()}] ={' '}
          <strong>{formatPythonValue(items[safeSelected].value)}</strong>
        </span>
        {safeSelected === 0 && <span className="badge badge--mono badge--predict">FRONT</span>}
        {safeSelected === items.length - 1 && items.length > 0 && (
          <span className="badge badge--mono badge--push">REAR</span>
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
      totalCount={items.length}
      onJumpToIndex={handleJumpToIndex}
      onFocusActive={handleFocusActive}
      footer={footer}
      onResetExtra={() => setSelectedIdx(null)}
      ariaLabel={`Queue 3D (${items.length} people)`}
    >
      {({ idPrefix, pitchDeg, yawDeg, reducedMotion, zoom, viewBox }) => {
        /* ── TIER 1: HERO (<=10 people) — velvet-rope aisle with full QueuePerson3D ── */
        if (layout.tier === 'hero') {
          const opts = { unit, pitchDeg, yawDeg };
          const deckW = 2.4;
          const rearEdgePt = projectIso(0, -halfLen - 0.1, 0.02, opts);
          const frontEdgePt = projectIso(0, halfLen + 0.1, 0.02, opts);
          const rearLabelPt = projectIso(0.25, -halfLen - 0.68, 0.02, opts);
          const frontLabelPt = projectIso(-0.15, halfLen + 0.78, 0.02, opts);

          const stanchionCount = Math.max(3, Math.min(7, Math.ceil(laneLen / 1.8) + 1));
          const stanchionPoints = Array.from({ length: stanchionCount }, (_, i) => ({
            x: -1.12,
            y: -halfLen + 0.35 + (i / (stanchionCount - 1)) * (laneLen - 0.7),
            z: 0,
          }));

          const orderedPeople = items
            .map((item, idx) => ({
              ...item,
              idx,
              posY: startY + (items.length - 1 - idx) * heroSpacing,
            }))
            .sort((a, b) => a.posY - b.posY);

          const moveDur = Math.min(0.85, Math.max(0.16, 0.44 / speed));
          const personScale = (compact ? 0.86 : 1.0) * layout.personScale;

          const chevronCount = Math.max(2, Math.floor(laneLen / 2.2));
          const chevrons = Array.from({ length: chevronCount }, (_, i) => {
            const cy = -halfLen + 1.1 + i * ((laneLen - 2.2) / Math.max(1, chevronCount - 1));
            const a = projectIso(-0.36, cy - 0.22, 0.01, opts);
            const b = projectIso(0, cy + 0.18, 0.01, opts);
            const c = projectIso(0.36, cy - 0.22, 0.01, opts);
            return `M${a.sx},${a.sy} L${b.sx},${b.sy} L${c.sx},${c.sy}`;
          });

          return (
            <g>
              <IsoPlinth
                x={0}
                y={0}
                z={-0.18}
                w={deckW}
                d={laneLen}
                h={0.18}
                r={0.28}
                unit={unit}
                pitchDeg={pitchDeg}
                yawDeg={yawDeg}
                idPrefix={idPrefix}
                error={isError}
              />

              {chevrons.map((d, i) => (
                <path
                  key={`chev-${i}`}
                  d={d}
                  fill="none"
                  stroke="var(--v3d-flow-ink)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.24}
                  pointerEvents="none"
                />
              ))}

              <ellipse
                cx={frontEdgePt.sx}
                cy={frontEdgePt.sy - 4}
                rx={28}
                ry={12}
                fill="var(--state-push-soft)"
                stroke="var(--state-push)"
                strokeWidth="1.4"
                opacity={0.85}
                pointerEvents="none"
              />
              <text
                x={0}
                y={0}
                transform={isoTopTextTransform(frontLabelPt.sx, frontLabelPt.sy, pitchDeg, yawDeg)}
                textAnchor="middle"
                className="v3d-queue-end-label is-front"
                direction="ltr"
              >
                FRONT
              </text>

              <ellipse
                cx={rearEdgePt.sx}
                cy={rearEdgePt.sy + 4}
                rx={22}
                ry={9.5}
                fill="var(--brand-primary-soft)"
                stroke="var(--brand-primary)"
                strokeWidth="1.15"
                strokeDasharray="3.5 3"
                opacity={0.78}
                pointerEvents="none"
              />
              <text
                x={0}
                y={0}
                transform={isoTopTextTransform(rearLabelPt.sx, rearLabelPt.sy, pitchDeg, yawDeg)}
                textAnchor="middle"
                className="v3d-queue-end-label is-rear"
                direction="ltr"
              >
                REAR
              </text>

              <IsoStanchionRope
                points={stanchionPoints}
                postHeight={0.68}
                sag={8}
                unit={unit}
                pitchDeg={pitchDeg}
                yawDeg={yawDeg}
                idPrefix={idPrefix}
              />

              {items.length === 0 && (
                <text
                  x={projectIso(0, 0, 0.25, opts).sx}
                  y={projectIso(0, 0, 0.25, opts).sy}
                  textAnchor="middle"
                  className="v3d-empty-label"
                  direction="ltr"
                >
                  {isAr ? 'فارغ' : 'EMPTY'}
                </text>
              )}

              <AnimatePresence custom={{ isClear, speed, reducedMotion }} initial={false}>
                {orderedPeople.map(({ id, value, idx, posY }) => {
                  const footPt = projectIso(0, posY, 0, opts);
                  const isFront = idx === 0;
                  const isRear = idx === items.length - 1;
                  const isSel = safeSelected === idx;
                  const isHighlighted =
                    (isFront && isFrontPeek) || (isRear && isRearPeek) || (isRear && isEnq);
                  const isWalking = movedSet.has(id) || (isEnq && isRear);
                  const staggerDelay = isDeq && !reducedMotion ? idx * 0.042 : 0;

                  return (
                    <motion.g
                      key={id}
                      custom={{ isClear, speed, reducedMotion, idx }}
                      initial={
                        reducedMotion
                          ? { x: footPt.sx, y: footPt.sy, opacity: 1 }
                          : isEnq && isRear && opSeq > 0
                          ? { x: footPt.sx + 115, y: footPt.sy - 64, opacity: 0 }
                          : false
                      }
                      animate={{ x: footPt.sx, y: footPt.sy, opacity: 1 }}
                      exit={
                        reducedMotion
                          ? { opacity: 0, transition: { duration: 0.05 } }
                          : (custom) => {
                              const exitDur = Math.min(0.65, Math.max(0.12, 0.34 / (custom?.speed || 1)));
                              return {
                                x: footPt.sx - 118,
                                y: footPt.sy + 64,
                                opacity: 0,
                                transition: {
                                  duration: exitDur,
                                  delay: custom?.isClear ? (custom.idx || 0) * 0.036 : 0,
                                  ease: [0.32, 0, 0.67, 0],
                                },
                              };
                            }
                      }
                      transition={
                        reducedMotion
                          ? { duration: 0.01 }
                          : { duration: moveDur, delay: staggerDelay, ease: [0.22, 1, 0.36, 1] }
                      }
                    >
                      <QueuePerson3D
                        value={value}
                        index={idx}
                        personId={id}
                        isFront={isFront}
                        isRear={isRear}
                        isSelected={isSel}
                        isHighlighted={isHighlighted}
                        isWalking={isWalking && opSeq > 0}
                        pulseKey={isHighlighted ? opSeq : 0}
                        scale={personScale}
                        idPrefix={idPrefix}
                        reducedMotion={reducedMotion}
                        onClick={() => setSelectedIdx((prev) => (prev === idx ? null : idx))}
                      />
                    </motion.g>
                  );
                })}
              </AnimatePresence>
            </g>
          );
        }

        /* ── TIER 2 & 3: COMPLETE SERPENTINE OVERVIEW (11..1,000+ people) ── */
        const frontPos = layout.positions[0];
        const rearPos = layout.positions[items.length - 1];
        const padX = 28;
        const padTop = 36;
        const padBot = 24;
        const boardX = -layout.boardW / 2 - padX;
        const boardY = layout.startY - padTop;
        const boardW = layout.boardW + padX * 2;
        const boardH = layout.boardH + padTop + padBot;
        const showAllPills = layout.tier === 'serpentine' && (items.length <= 28 || zoom >= 2.0);
        const denseShowLabels = layout.tier === 'dense' && zoom >= 4.0;
        const denseScale = layout.personScale;
        const headR = Math.max(1.25, Math.min(3.8, layout.stepX * 0.22));
        const bodyW = headR * 2.15;
        const bodyH = headR * 2.3;

        return (
          <g onClick={handleDelegatedClick} onDoubleClick={handleDelegatedDoubleClick}>
            {/* Studio floor serpentine deck */}
            <rect
              x={boardX + 4}
              y={boardY + 6}
              width={boardW}
              height={boardH}
              rx={16}
              fill="var(--v3d-shadow-color)"
              opacity={0.14}
              pointerEvents="none"
            />
            <rect
              x={boardX}
              y={boardY}
              width={boardW}
              height={boardH}
              rx={16}
              fill={`url(#${idPrefix}-plinth-top)`}
              stroke={isError ? 'var(--state-error)' : 'var(--v3d-plinth-outline)'}
              strokeWidth={1.2}
              pointerEvents="none"
            />

            {/* Continuous S-curve FIFO lane guide path */}
            <path
              d={serpentinePath}
              fill="none"
              stroke="var(--v3d-wire-rail)"
              strokeWidth={layout.tier === 'dense' ? Math.max(1.5, layout.stepY * 0.34) : Math.max(6, layout.stepY * 0.3)}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={layout.tier === 'dense' ? 0.35 : 0.42}
              pointerEvents="none"
            />

            {layout.tier === 'serpentine' ? (
              items.map((item, idx) => {
                const pos = layout.positions[idx];
                if (!pos) return null;
                const seed = seedFromId(item.id, idx);
                const isFront = idx === 0;
                const isRear = idx === items.length - 1;
                const isSel = safeSelected === idx;
                const isHighlighted =
                  (isFront && isFrontPeek) || (isRear && isRearPeek) || (isRear && isEnq);
                const inView =
                  pos.x >= viewBox.x - 24 &&
                  pos.x <= viewBox.x + viewBox.w + 24 &&
                  pos.y >= viewBox.y - 24 &&
                  pos.y <= viewBox.y + viewBox.h + 24;
                return (
                  <MiniQueuePerson
                    key={item.id}
                    idx={idx}
                    value={item.value}
                    x={pos.x}
                    y={pos.y}
                    scale={layout.personScale}
                    outfitIdx={((seed % 6) + 6) % 6}
                    skinIdx={((seed % 4) + 4) % 4}
                    isFront={isFront}
                    isRear={isRear}
                    isSelected={isSel}
                    isHighlighted={isHighlighted}
                    showValue={isFront || isRear || isSel || (showAllPills && inView)}
                  />
                );
              })
            ) : (
              /* DENSE (>120): EVERY person 0..n-1 as miniature human silhouette */
              <>
                {items.map((item, idx) => {
                  const pos = layout.positions[idx];
                  if (!pos) return null;
                  const seed = seedFromId(item.id, idx);
                  const outfitIdx = ((seed % 6) + 6) % 6;
                  const isFront = idx === 0;
                  const isRear = idx === items.length - 1;
                  const isSel = safeSelected === idx;
                  const bodyColor = isSel
                    ? 'var(--accent-signal-fill)'
                    : isFront
                    ? 'var(--state-push)'
                    : isRear
                    ? 'var(--brand-primary)'
                    : `var(--v3d-outfit-${outfitIdx}-b)`;
                  return (
                    <g key={item.id} className="v3d-person-mini" data-idx={idx}>
                      {isSel && (
                        <circle
                          cx={pos.x}
                          cy={pos.y - bodyH * 0.4}
                          r={Math.max(4, headR * 3.1)}
                          fill="var(--accent-signal-soft)"
                          stroke="var(--accent-signal-fill)"
                          strokeWidth={0.9}
                          pointerEvents="none"
                        />
                      )}
                      <circle
                        cx={pos.x}
                        cy={pos.y - bodyH - headR * 0.5}
                        r={headR}
                        fill={isSel ? 'var(--accent-signal-fill)' : `var(--v3d-skin-${((seed % 4) + 4) % 4}-mid)`}
                        data-idx={idx}
                      />
                      <path
                        d={`M ${pos.x - bodyW / 2},${pos.y} L ${pos.x - bodyW * 0.42},${pos.y - bodyH * 0.72} Q ${pos.x},${pos.y - bodyH * 1.15} ${pos.x + bodyW * 0.42},${pos.y - bodyH * 0.72} L ${pos.x + bodyW / 2},${pos.y} Z`}
                        fill={bodyColor}
                        data-idx={idx}
                      />
                    </g>
                  );
                })}

                {denseShowLabels &&
                  items.map((item, idx) => {
                    const pos = layout.positions[idx];
                    if (!pos) return null;
                    if (
                      pos.x < viewBox.x - 10 ||
                      pos.x > viewBox.x + viewBox.w + 10 ||
                      pos.y < viewBox.y - 10 ||
                      pos.y > viewBox.y + viewBox.h + 10
                    ) {
                      return null;
                    }
                    const fontPx = Math.max(1.8, Math.min(6.5, 11 / Math.max(1, zoom * 0.55)));
                    return (
                      <text
                        key={`qd-${idx}`}
                        x={pos.x}
                        y={pos.y + Math.max(2, fontPx)}
                        textAnchor="middle"
                        className="v3d-dense-label font-mono"
                        style={{ fontSize: `${fontPx}px` }}
                        direction="ltr"
                        pointerEvents="none"
                      >
                        {formatPythonValue(item.value)}
                      </text>
                    );
                  })}
              </>
            )}

            {/* FRONT [0] & REAR [n-1] floating pins */}
            {frontPos && (
              <g
                transform={`translate(${frontPos.x}, ${frontPos.y - (layout.tier === 'dense' ? 14 : 38 * Math.max(0.55, denseScale))})`}
                pointerEvents="none"
              >
                <rect x={-26} y={-16} width={52} height={15} rx={7.5} fill="var(--state-push)" />
                <text x={0} y={-5.5} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff', fontSize: '8.5px' }} direction="ltr">
                  FRONT
                </text>
              </g>
            )}
            {rearPos && (
              <g
                transform={`translate(${rearPos.x}, ${rearPos.y - (layout.tier === 'dense' ? 14 : 38 * Math.max(0.55, denseScale))})`}
                pointerEvents="none"
              >
                <rect x={-24} y={-16} width={48} height={15} rx={7.5} fill="var(--brand-primary)" />
                <text x={0} y={-5.5} textAnchor="middle" className="v3d-pin-text" style={{ fill: '#fff', fontSize: '8.5px' }} direction="ltr">
                  REAR
                </text>
              </g>
            )}
          </g>
        );
      }}
    </IsoStage>
  );
}
