import { motion } from 'motion/react';
import { buildRoundedPrismFaces, projectIso } from '../isoMath';
import { IsoCpuChip, IsoFlowArrow, IsoPlinth, IsoStanchionRope } from '../IsoPrimitives';
import { IsoStage } from '../IsoStage';

const PROC_MATERIALS = ['brand', 'push', 'signal', 'pop'];

function materialForProc(procId) {
  const num = Number(String(procId).replace(/\D/g, '')) || 1;
  return PROC_MATERIALS[(num - 1) % PROC_MATERIALS.length];
}

/**
 * Renders a multi-layered sliced process stack encoding remaining CPU burst units.
 * Anchored cleanly at local (0, 0) so parent <motion.g> glides across READY -> CPU -> DONE.
 */
function ProcessSlicedStack({
  id,
  remaining = 1,
  done = false,
  active = false,
  scale = 1,
  unit = 38,
  pitchDeg = 30,
  yawDeg = 0,
  idPrefix = 'v3d',
}) {
  const material = materialForProc(id);
  const slices = done ? 1 : Math.max(1, Math.min(scale < 0.8 ? 3 : 5, Math.ceil(remaining / 1.5)));
  const sliceH = 0.14;
  const gap = 0.035;
  const opts = { unit, pitchDeg, yawDeg };

  const baseShadow = buildRoundedPrismFaces({
    x: 0,
    y: 0,
    z: 0,
    w: 1.24,
    d: 1.0,
    h: 0.05,
    r: 0.14,
    ...opts,
    shadowFloorZ: 0,
  });

  const topZ = slices * (sliceH + gap);
  const labelCenter = projectIso(0, 0, topZ - gap + 0.02, opts);

  return (
    <g transform={scale === 1 ? undefined : `scale(${scale})`} pointerEvents="none">
      <path
        d={baseShadow.shadow}
        fill="var(--v3d-shadow-color)"
        opacity={active ? 0.18 : 0.24}
        filter={`url(#${idPrefix}-shadow-tight)`}
      />

      {Array.from({ length: slices }, (_, sIdx) => {
        const z = sIdx * (sliceH + gap);
        const faces = buildRoundedPrismFaces({
          x: 0,
          y: 0,
          z,
          w: 1.24,
          d: 1.0,
          h: sliceH,
          r: 0.13,
          ...opts,
          shadowFloorZ: 0,
        });
        const isTopSlice = sIdx === slices - 1;
        return (
          <g key={`sl-${sIdx}`}>
            <path d={faces.skirt} fill={`url(#${idPrefix}-${material}-left)`} />
            <path d={faces.rightShade} fill="rgba(22, 18, 14, 0.18)" />
            <path d={faces.top} fill={`url(#${idPrefix}-${material}-top)`} />
            {isTopSlice && (
              <path d={faces.bevel} fill="none" stroke="var(--v3d-bevel)" strokeWidth="1.2" strokeLinecap="round" />
            )}
            <path
              d={faces.outline}
              fill="none"
              stroke={active ? 'var(--accent-signal-fill)' : 'var(--v3d-outline-soft)'}
              strokeWidth={active && isTopSlice ? 1.5 : 0.85}
              strokeLinejoin="round"
            />
          </g>
        );
      })}

      <text
        x={labelCenter.sx}
        y={labelCenter.sy + 3.5}
        textAnchor="middle"
        className="v3d-prism-label"
        style={{ fill: `var(--v3d-${material}-ink)`, fontSize: '10.5px' }}
        direction="ltr"
      >
        {done ? `${id} ✓` : `${id} · ${remaining}`}
      </text>
    </g>
  );
}

/**
 * Computes adaptive multi-column / vertical slot coordinates so EVERY process
 * remains visibly rendered in READY and DONE stations with zero omissions.
 */
function stationSlotOffset(idx, total) {
  if (total <= 4) {
    return { dx: 0, dy: 0, dz: idx * 0.56, scale: 1 };
  }
  const cols = total <= 8 ? 2 : 3;
  const col = idx % cols;
  const row = Math.floor(idx / cols);
  const spreadX = cols === 2 ? 0.68 : 0.74;
  const dx = (col - (cols - 1) / 2) * spreadX;
  const dy = 0;
  const stepZ = total <= 8 ? 0.42 : 0.34;
  const dz = row * stepZ;
  const scale = cols === 2 ? 0.66 : 0.52;
  return { dx, dy, dz, scale };
}

/**
 * 3D Isometric CPU Scheduling Pipeline (Complete Overview — zero hidden processes):
 * - Every process across READY -> CPU -> DONE is always visible using adaptive
 *   multi-column compact stacking when more than 4 processes occupy a station.
 */
export function CpuScene3D({
  currentStepData = null,
  currentStep = 0,
  fallbackState = null,
  lang = 'ar',
  animSpeed = 1,
  compact = false,
  onGoToStep = null,
}) {
  const processes = fallbackState?.processes || [];
  const readyQueue = currentStepData?.readyQueue || processes;
  const activeProcess = currentStepData?.activeProcess || null;
  const gantt = currentStepData?.gantt || [];
  const totalBurst = currentStepData?.totalBurst || fallbackState?.totalBurst || 10;
  const currentTime = currentStepData?.currentTime ?? 0;
  const isPreempt = currentStepData?.op === 'preempt';

  const executedBurst = {};
  gantt.forEach((seg) => {
    executedBurst[seg.id] = (executedBurst[seg.id] || 0) + (seg.end - seg.start);
  });

  const unit = compact ? 34 : 40;
  const speed = Math.max(0.25, Math.min(4, animSpeed || 1));
  const activeProgress = totalBurst > 0 ? Math.min(1, currentTime / totalBurst) : 0;

  // Build unified location map so each process keeps ONE stable React key across stations
  const readyIndexMap = new Map();
  readyQueue.forEach((p, idx) => readyIndexMap.set(p.id, idx));
  const doneList = processes.filter((p) => (executedBurst[p.id] || 0) >= p.burst);
  const doneIndexMap = new Map();
  doneList.forEach((p, idx) => doneIndexMap.set(p.id, idx));

  const maxStationRows = Math.max(
    Math.ceil(readyQueue.length / (readyQueue.length <= 4 ? 1 : readyQueue.length <= 8 ? 2 : 3)),
    Math.ceil(doneList.length / (doneList.length <= 4 ? 1 : doneList.length <= 8 ? 2 : 3))
  );
  const extraFocusY = maxStationRows > 4 ? -Math.min(40, (maxStationRows - 4) * 10) : 0;

  const footer = (
    <div className="v3d-cpu-footer">
      <div className="v3d-cpu-metrics" dir="ltr">
        <span className="badge badge--mono">
          Switches: {currentStepData?.metrics?.contextSwitches ?? 0}
        </span>
        <span className="badge badge--mono badge--brand">
          Avg Wait: {currentStepData?.metrics?.avgWaiting ?? '—'}
        </span>
      </div>

      {gantt.length > 0 && (
        <div className="v3d-gantt-strip" dir="ltr" role="group" aria-label="Gantt timeline">
          {gantt.map((seg, i) => {
            const pct = Math.max(8, ((seg.end - seg.start) / Math.max(1, totalBurst)) * 100);
            const mat = materialForProc(seg.id);
            const isCurrentSeg = i === currentStep - 1;
            const clickable = typeof onGoToStep === 'function';
            return (
              <button
                key={`${seg.id}-${seg.start}-${i}`}
                type="button"
                className={`v3d-gantt-seg v3d-gantt-seg--${mat} ${isCurrentSeg ? 'is-current' : ''}`}
                style={{ flexBasis: `${pct}%`, flexGrow: seg.end - seg.start }}
                disabled={!clickable}
                title={`${seg.id}: ${seg.start} → ${seg.end}`}
                onClick={() => clickable && onGoToStep(i + 1)}
              >
                <span className="font-mono">{seg.id}</span>
                <span className="v3d-gantt-time font-mono">{seg.start}→{seg.end}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <IsoStage
      width={compact ? 560 : 760}
      height={compact ? 265 : 335}
      focusX={0}
      focusY={-18 + extraFocusY}
      compact={compact}
      lang={lang}
      maxZoom={processes.length > 8 ? 5 : 2.8}
      footer={footer}
      ariaLabel={`CPU Scheduling 3D (${processes.length} processes)`}
    >
      {({ idPrefix, pitchDeg, yawDeg, reducedMotion }) => {
        const opts = { unit, pitchDeg, yawDeg };
        const readyX = -2.9;
        const cpuX = 0;
        const doneX = 2.9;

        const arrow1A = projectIso(readyX + 1.05, 0, 0.35, opts);
        const arrow1B = projectIso(cpuX - 1.12, 0, 0.35, opts);
        const arrow2A = projectIso(cpuX + 1.12, 0, 0.35, opts);
        const arrow2B = projectIso(doneX - 1.05, 0, 0.35, opts);
        const returnA = projectIso(cpuX - 0.15, -0.95, 0.9, opts);
        const returnB = projectIso(readyX + 0.15, -0.95, 0.9, opts);

        const moveCfg = reducedMotion
          ? { duration: 0.01 }
          : {
              type: 'spring',
              stiffness: 230,
              damping: 26,
              mass: 0.85 / Math.max(0.5, Math.min(2, speed)),
            };

        return (
          <g>
            {/* Station 1: Ready Queue Plinth */}
            <IsoPlinth
              x={readyX}
              y={0}
              z={-0.18}
              w={2.26}
              d={1.96}
              h={0.18}
              r={0.22}
              unit={unit}
              pitchDeg={pitchDeg}
              yawDeg={yawDeg}
              idPrefix={idPrefix}
              subtitle={`READY · ${readyQueue.length}`}
            />

            <IsoStanchionRope
              points={[
                { x: readyX - 0.96, y: -0.84, z: 0 },
                { x: readyX + 0.96, y: -0.84, z: 0 },
              ]}
              postHeight={0.58}
              sag={6}
              unit={unit}
              pitchDeg={pitchDeg}
              yawDeg={yawDeg}
              idPrefix={idPrefix}
            />

            {/* Station 3: Finished Plinth */}
            <IsoPlinth
              x={doneX}
              y={0}
              z={-0.18}
              w={2.26}
              d={1.96}
              h={0.18}
              r={0.22}
              unit={unit}
              pitchDeg={pitchDeg}
              yawDeg={yawDeg}
              idPrefix={idPrefix}
              subtitle={`DONE · ${doneList.length}`}
            />

            <IsoFlowArrow from={arrow1A} to={arrow1B} idPrefix={idPrefix} active={Boolean(activeProcess)} />
            <IsoFlowArrow from={arrow2A} to={arrow2B} idPrefix={idPrefix} active={currentStepData?.op === 'complete'} />
            {isPreempt && (
              <IsoFlowArrow
                from={returnA}
                to={returnB}
                arcLift={36}
                idPrefix={idPrefix}
                tone="signal"
                active={true}
              />
            )}

            <IsoCpuChip
              x={cpuX}
              y={0}
              z={0}
              unit={unit}
              pitchDeg={pitchDeg}
              yawDeg={yawDeg}
              idPrefix={idPrefix}
              active={Boolean(activeProcess)}
              quantumRatio={activeProgress}
              label="CPU"
            />

            {/* ALL processes visibly rendered with adaptive multi-column stacking */}
            {processes.map((proc) => {
              const isActive = activeProcess?.id === proc.id;
              const isDone = doneIndexMap.has(proc.id) && !isActive;
              const rIdx = readyIndexMap.get(proc.id);
              const dIdx = doneIndexMap.get(proc.id);

              const rem = isActive
                ? activeProcess.remaining
                : isDone
                ? 0
                : Math.max(0, proc.burst - (executedBurst[proc.id] || 0));

              let targetX = readyX;
              let targetY = 0;
              let targetZ = 0;
              let scale = 1;

              if (isActive) {
                targetX = cpuX;
                targetZ = 0.88;
                scale = 1;
              } else if (isDone) {
                const slot = stationSlotOffset(dIdx ?? 0, doneList.length);
                targetX = doneX + slot.dx;
                targetY = slot.dy;
                targetZ = slot.dz;
                scale = slot.scale;
              } else {
                const slot = stationSlotOffset(rIdx ?? 0, readyQueue.length);
                targetX = readyX + slot.dx;
                targetY = slot.dy;
                targetZ = slot.dz;
                scale = slot.scale;
              }

              const pt = projectIso(targetX, targetY, targetZ, opts);

              return (
                <motion.g
                  key={proc.id}
                  initial={false}
                  animate={{ x: pt.sx, y: pt.sy, opacity: isDone ? 0.86 : 1 }}
                  transition={moveCfg}
                >
                  <ProcessSlicedStack
                    id={proc.id}
                    remaining={rem}
                    done={isDone}
                    active={isActive}
                    scale={scale}
                    unit={unit}
                    pitchDeg={pitchDeg}
                    yawDeg={yawDeg}
                    idPrefix={idPrefix}
                  />
                </motion.g>
              );
            })}
          </g>
        );
      }}
    </IsoStage>
  );
}
