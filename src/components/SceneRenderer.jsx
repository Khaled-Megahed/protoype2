import { AnimatePresence, motion } from 'motion/react';
import { Cpu, ListOrdered, Search } from 'lucide-react';
import { StackView } from './StackView';
import { VirtualizedCellStrip } from './ui/VirtualizedCellStrip';

export function SceneRenderer({
  componentType = 'stack',
  currentStepData = null,
  currentStep = 0,
  totalSteps = 0,
  hasExecuted = true,
  lang = 'ar',
  fallbackState = null,
  animSpeed = 1,
  showSnapshotStrip = true,
}) {
  const isAr = lang === 'ar';

  if (componentType === 'stack') {
    const stack = currentStepData?.stack || fallbackState?.stack || [];
    return (
      <StackView
        stack={stack}
        currentEvent={currentStepData}
        currentStep={currentStep}
        totalSteps={totalSteps}
        hasExecuted={hasExecuted}
        lang={lang}
        animSpeed={animSpeed}
        showSnapshotStrip={showSnapshotStrip}
      />
    );
  }

  if (componentType === 'queue') {
    const queue = currentStepData?.queue || fallbackState?.queue || [];
    const headOffset = currentStepData?.headOffset ?? fallbackState?.headOffset ?? 0;
    const transitionDuration = Math.min(1.6, Math.max(0.04, 0.44 / (animSpeed || 1)));
    const isDequeueOp = currentStepData?.op === 'dequeue' && !currentStepData?.error;

    return (
      <div className="viz-stage-wrap">
        <div className="viz-stage-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge--mono badge--brand">
              <ListOrdered size={13} />
              <span>FIFO QUEUE</span>
            </span>
            {currentStepData?.op && (
              <bdi dir="ltr" className="font-mono" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {currentStepData.op}(
                {currentStepData.value !== null && currentStepData.value !== undefined
                  ? currentStepData.value
                  : ''}
                )
              </bdi>
            )}
          </div>
          <span className="badge badge--mono">
            {isAr ? 'الخطوة' : 'Step'} {currentStep} / {totalSteps}
          </span>
        </div>

        <div className="viz-stage-canvas arabesque-stage">
          <div
            dir="ltr"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              maxWidth: 520,
              fontSize: '0.74rem',
              fontWeight: 700,
              color: 'var(--ink-muted)',
              minHeight: 26,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: 'var(--accent-signal)' }}>
                ← Front (<bdi dir="ltr">dequeue</bdi>)
              </span>
              {isDequeueOp && (
                <motion.span
                  key={`deq-air-${currentStep}-${String(currentStepData.result)}`}
                  initial={{ opacity: 0, x: 24, scale: 0.9 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  transition={{ duration: transitionDuration * 0.85 }}
                  className="badge badge--mono badge--pop"
                >
                  ← {currentStepData.result}
                </motion.span>
              )}
            </div>
            <span style={{ color: 'var(--state-push)' }}>
              Rear (<bdi dir="ltr">enqueue</bdi>) ←
            </span>
          </div>

          {queue.length > 20 ? (
            <VirtualizedCellStrip
              count={queue.length}
              itemWidth={76}
              height={84}
              focusIndex={currentStepData?.op === 'enqueue' ? queue.length - 1 : 0}
              lang={lang}
              renderItem={(idx) => {
                const val = queue[idx];
                const isFront = idx === 0;
                const isRear = idx === queue.length - 1;
                return (
                  <div
                    className={`queue-node ${isFront ? 'is-front' : ''} ${isRear ? 'is-rear' : ''}`}
                    style={{ width: 68 }}
                  >
                    <span style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{idx}]</span>
                    <strong style={{ fontSize: '0.92rem' }}>{val}</strong>
                    <span style={{ fontSize: '0.6rem', fontWeight: 700 }}>
                      {isFront ? 'FRONT' : isRear ? 'REAR' : '•'}
                    </span>
                  </div>
                );
              }}
            />
          ) : (
            <div className="queue-track">
              <AnimatePresence mode="popLayout" initial={false}>
                {queue.map((val, idx) => {
                  const isFront = idx === 0;
                  const isRear = idx === queue.length - 1;
                  return (
                    <motion.div
                      key={`q-${headOffset + idx}-${String(val)}`}
                      layout
                      initial={{ opacity: 0, x: 72, scale: 0.85 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: -80, scale: 0.82 }}
                      transition={{ duration: transitionDuration, ease: [0.22, 1, 0.36, 1] }}
                      className={`queue-node ${isFront ? 'is-front' : ''} ${
                        isRear ? 'is-rear' : ''
                      }`}
                    >
                      <span style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>[{idx}]</span>
                      <strong style={{ fontSize: '0.96rem' }}>{val}</strong>
                      <span style={{ fontSize: '0.62rem', fontWeight: 700 }}>
                        {isFront && isRear
                          ? 'FRONT/REAR'
                          : isFront
                          ? 'FRONT'
                          : isRear
                          ? 'REAR'
                          : '•'}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {queue.length === 0 && (
                <div style={{ marginInline: 'auto', color: 'var(--ink-muted)', fontSize: '0.85rem' }}>
                  {isAr ? 'الطابور (Queue) فارغ []' : 'Queue is empty []'}
                </div>
              )}
            </div>
          )}
        </div>

        {showSnapshotStrip && (
          <div className="viz-snapshot-strip">
            <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
              Queue (front → rear):
            </span>
            <code style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              [{queue.join(', ')}]
            </code>
          </div>
        )}
      </div>
    );
  }

  if (
    componentType === 'linear-search' ||
    componentType === 'binary-search' ||
    componentType === 'bubble-sort'
  ) {
    const isLs = componentType === 'linear-search';
    const isBs = componentType === 'binary-search';
    const arr = currentStepData?.array || fallbackState?.array || [];
    const curIndex = currentStepData?.index;
    const low = currentStepData?.low;
    const mid = currentStepData?.mid;
    const high = currentStepData?.high;
    const foundIdx = currentStepData?.foundIndex;
    const compareIndices = currentStepData?.compareIndices || [];
    const swapIndices = currentStepData?.swapIndices || [];
    const sortedFrom = currentStepData?.sortedFrom;
    const displayTarget = currentStepData?.target ?? fallbackState?.target;
    const isVirtualized = arr.length > 24;

    const renderCell = (val, idx) => {
      const isLsActive = isLs && idx === curIndex;
      const isMid = isBs && idx === mid;
      const isFound =
        (isLs || isBs) &&
        foundIdx !== null &&
        foundIdx !== undefined &&
        foundIdx >= 0 &&
        idx === foundIdx;
      const isDimmed = isLs
        ? typeof curIndex === 'number' && idx < curIndex
        : isBs &&
          typeof low === 'number' &&
          typeof high === 'number' &&
          (idx < low || idx > high);
      const isCompare =
        componentType === 'bubble-sort' && compareIndices.includes(idx);
      const isSwap =
        componentType === 'bubble-sort' && swapIndices.includes(idx);
      const isSorted =
        componentType === 'bubble-sort' &&
        typeof sortedFrom === 'number' &&
        idx >= sortedFrom;

      return (
        <div key={`${idx}-${val}`} className="array-cell-col">
          <div style={{ minHeight: 18, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
            {isFound && isLs ? (
              <span style={{ color: 'var(--state-push)' }}>HIT</span>
            ) : isLsActive ? (
              <span style={{ color: 'var(--brand-primary)' }}>i</span>
            ) : isMid ? (
              <span style={{ color: 'var(--brand-primary)' }}>MID</span>
            ) : isSwap ? (
              <span style={{ color: 'var(--accent-signal)' }}>SWAP</span>
            ) : isCompare ? (
              <span style={{ color: 'var(--brand-primary)' }}>CMP</span>
            ) : null}
          </div>
          <div
            className={`array-cell-box ${isDimmed ? 'is-dimmed' : ''} ${
              isLsActive || isMid || isCompare ? 'is-compare' : ''
            } ${isFound || isSorted ? 'is-found' : ''} ${isSwap ? 'is-swap' : ''}`}
          >
            {val}
          </div>
          <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>
            [{idx}]
          </span>
          <div style={{ minHeight: 16, fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
            {isBs && idx === low && (
              <span style={{ color: 'var(--state-push)' }}>L</span>
            )}{' '}
            {isBs && idx === high && (
              <span style={{ color: 'var(--accent-signal)' }}>H</span>
            )}
          </div>
        </div>
      );
    };

    const focusIndex = isLs
      ? foundIdx !== null && foundIdx !== undefined && foundIdx >= 0
        ? foundIdx
        : typeof curIndex === 'number' && curIndex < arr.length
        ? curIndex
        : null
      : isBs
      ? foundIdx !== null && foundIdx !== undefined && foundIdx >= 0
        ? foundIdx
        : typeof mid === 'number' && mid >= 0
        ? mid
        : typeof low === 'number' && low < arr.length
        ? low
        : null
      : compareIndices[0] ?? null;

    const snapshotText =
      arr.length > 20
        ? `[${arr.slice(0, 7).join(', ')}, …, ${arr.slice(-3).join(', ')}] (n = ${arr.length.toLocaleString()})`
        : `[${arr.join(', ')}]`;

    return (
      <div className="viz-stage-wrap">
        <div className="viz-stage-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge--mono badge--brand">
              <Search size={13} />
              <span>
                {isLs ? 'LINEAR SEARCH' : isBs ? 'BINARY SEARCH' : 'BUBBLE SORT'}
              </span>
            </span>
            {(isLs || isBs) && displayTarget !== undefined && displayTarget !== null && (
              <span className="badge badge--mono badge--predict">
                target = {displayTarget}
              </span>
            )}
          </div>
          <span className="badge badge--mono">
            {isAr ? 'الخطوة' : 'Step'} {currentStep.toLocaleString()} / {totalSteps.toLocaleString()}
          </span>
        </div>

        <div className="viz-stage-canvas arabesque-stage">
          {isVirtualized ? (
            <VirtualizedCellStrip
              count={arr.length}
              itemWidth={54}
              height={106}
              focusIndex={focusIndex}
              lang={lang}
              renderItem={(idx) => renderCell(arr[idx], idx)}
            />
          ) : (
            <div className="array-cells-row">
              {arr.map((val, idx) => renderCell(val, idx))}
            </div>
          )}
        </div>

        {showSnapshotStrip && (
          <div className="viz-snapshot-strip">
            <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Array:</span>
            <code style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              {snapshotText}
            </code>
          </div>
        )}
      </div>
    );
  }

  const readyQueue = currentStepData?.readyQueue || fallbackState?.processes || [];
  const activeProcess = currentStepData?.activeProcess || null;
  const gantt = currentStepData?.gantt || [];
  const totalBurst = currentStepData?.totalBurst || fallbackState?.totalBurst || 10;
  const currentTime = currentStepData?.currentTime ?? 0;

  return (
    <div className="viz-stage-wrap">
      <div className="viz-stage-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge--mono badge--brand">
            <Cpu size={13} />
            <span>{currentStepData?.algorithm || fallbackState?.algorithmLabel || 'CPU SCHEDULER'}</span>
          </span>
          <span className="badge badge--mono badge--predict">t = {currentTime}</span>
        </div>
        <span className="badge badge--mono">
          {isAr ? 'الخطوة' : 'Step'} {currentStep} / {totalSteps}
        </span>
      </div>

      <div className="viz-stage-canvas arabesque-stage" style={{ alignItems: 'stretch' }}>
        <div className="cpu-lab-grid">
          <div className="cpu-top-row">
            <div className="cpu-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, gap: 6 }}>
                <span>
                  {isAr ? (
                    <>
                      طابور الجاهزية (<bdi dir="ltr">Ready Queue</bdi>)
                    </>
                  ) : (
                    'Ready Queue'
                  )}
                </span>
                <span style={{ color: 'var(--ink-muted)' }}>
                  {isAr ? (
                    <>
                      <bdi dir="ltr">{readyQueue.length}</bdi> في الانتظار
                    </>
                  ) : (
                    `${readyQueue.length} waiting`
                  )}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', minHeight: 36, alignItems: 'center' }}>
                {readyQueue.length === 0 ? (
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'فارغ' : 'Empty'}
                  </span>
                ) : (
                  readyQueue.map((p) => (
                    <span
                      key={p.id}
                      className={isAr ? 'badge badge--neutral' : 'badge badge--mono'}
                      dir={isAr ? 'rtl' : 'ltr'}
                    >
                      {isAr ? (
                        <>
                          <bdi dir="ltr" className="font-mono">{p.id}</bdi> (متبقي:{' '}
                          <bdi dir="ltr" className="font-mono">{p.remaining ?? p.burst}</bdi>)
                        </>
                      ) : (
                        `${p.id} (rem: ${p.remaining ?? p.burst})`
                      )}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="cpu-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, gap: 6 }}>
                <span>
                  {isAr ? (
                    <>
                      نواة المعالج (<bdi dir="ltr">CPU Core</bdi>)
                    </>
                  ) : (
                    'CPU Core'
                  )}
                </span>
                <span style={{ color: 'var(--ink-muted)', whiteSpace: 'nowrap' }}>
                  {isAr ? 'نواة واحدة' : '1 Core'}
                </span>
              </div>
              {activeProcess ? (
                <div
                  className={isAr ? 'badge badge--pop' : 'badge badge--mono badge--pop'}
                  dir={isAr ? 'rtl' : 'ltr'}
                  style={{ padding: '7px 10px', justifyContent: 'center', fontSize: '0.84rem' }}
                >
                  {isAr ? (
                    <>
                      <bdi dir="ltr" className="font-mono">{activeProcess.id}</bdi> (المتبقي:{' '}
                      <bdi dir="ltr" className="font-mono">{activeProcess.remaining}</bdi>)
                    </>
                  ) : (
                    `${activeProcess.id} (left: ${activeProcess.remaining})`
                  )}
                </div>
              ) : (
                <div
                  className={isAr ? 'badge badge--neutral' : 'badge badge--mono'}
                  style={{ padding: '7px 10px', justifyContent: 'center' }}
                >
                  {isAr ? 'خامل (جاهز)' : 'Idle (Ready)'}
                </div>
              )}
            </div>
          </div>

          <div className="cpu-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, gap: 6 }}>
              <span>
                {isAr ? (
                  <>
                    مخطط جانت الزمني (<bdi dir="ltr">Gantt</bdi>)
                  </>
                ) : (
                  'Gantt Timeline'
                )}
              </span>
              <span dir="ltr" style={{ color: 'var(--ink-muted)' }}>0 → {totalBurst}</span>
            </div>
            <div className="gantt-bar">
              {gantt.length === 0 ? (
                <div
                  style={{
                    flex: 1,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '0.75rem',
                    color: 'var(--ink-muted)',
                    fontFamily: isAr ? 'var(--font-ar)' : 'var(--font-mono)',
                    paddingInline: 8,
                    textAlign: 'center',
                  }}
                >
                  {isAr
                    ? 'يمتلئ المخطط الزمني مع تنفيذ العمليات'
                    : 'Timeline fills as processes execute'}
                </div>
              ) : (
                gantt.map((seg, i) => {
                  const pct = ((seg.end - seg.start) / totalBurst) * 100;
                  const bg =
                    seg.id === 'P1'
                      ? 'var(--brand-primary-soft)'
                      : seg.id === 'P2'
                      ? 'var(--state-push-soft)'
                      : 'var(--accent-signal-soft)';
                  const fg =
                    seg.id === 'P1'
                      ? 'var(--brand-primary)'
                      : seg.id === 'P2'
                      ? 'var(--state-push)'
                      : 'var(--accent-signal)';
                  return (
                    <div
                      key={`${seg.id}-${seg.start}-${i}`}
                      className="gantt-seg"
                      style={{ width: `${pct}%`, background: bg, color: fg }}
                    >
                      <span>{seg.id}</span>
                      <span style={{ fontSize: '0.62rem', opacity: 0.85 }}>
                        {seg.start}→{seg.end}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="viz-snapshot-strip">
        <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>
          {isAr ? 'تبديلات السياق:' : 'Context Switches:'}{' '}
          <bdi dir="ltr">{currentStepData?.metrics?.contextSwitches ?? 0}</bdi>
        </span>
        <code style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
          {isAr ? 'متوسط الانتظار:' : 'Avg Wait:'}{' '}
          <bdi dir="ltr">{currentStepData?.metrics?.avgWaiting ?? '—'}</bdi>
        </code>
      </div>
    </div>
  );
}
