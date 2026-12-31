import { CheckCircle2, Scale } from 'lucide-react';
import { Scene3DRenderer } from '../viz3d/Scene3DRenderer';

function formatStatusLabel(stepData, isAr) {
  if (!stepData) return isAr ? 'جاهز' : 'Ready';
  if (stepData.foundIndex !== null && stepData.foundIndex !== undefined) {
    if (stepData.foundIndex >= 0) {
      return isAr ? (
        <bdi dir="ltr">Found [{stepData.foundIndex}]</bdi>
      ) : (
        `Found [${stepData.foundIndex}]`
      );
    }
    return isAr ? (
      <bdi dir="ltr">Not Found (-1)</bdi>
    ) : (
      'Not Found (-1)'
    );
  }
  return isAr ? 'جارٍ' : 'Running';
}

/**
 * Synchronized side-by-side comparison canvases for Free Space.
 * All execution, speed, target, sort, and scrubber controls live in the
 * Unified Control Dock so comparison modes fit cleanly inside one viewport.
 */
export function WorkspaceCompareCanvas({
  mode,
  primarySide = null,
  lang = 'ar',
  freeSpeed = 1,
  // compare-search props
  linearSim = null,
  binarySim = null,
  compareTimeline = null,
  searchTarget = null,
  onSelectTarget = null,
  // compare-ds props
  stackValues = [],
  stackItems = null,
  stackEvent = null,
  stackOpSeq = 0,
  stackLastAction = null,
  queueValues = [],
  queueItems = null,
  queueEvent = null,
  queueOpSeq = 0,
  queueLastAction = null,
  queueHeadOffset = 0,
  // compare-cpu props
  fcfsSim = null,
  rrSim = null,
  cpuQuantum = 2,
  cpuProcesses = [],
}) {
  const isAr = lang === 'ar';

  if (mode === 'compare-search' && linearSim && binarySim && compareTimeline) {
    const linTotal = linearSim.totalSteps ?? linearSim.steps?.length ?? 0;
    const binTotal = binarySim.totalSteps ?? binarySim.steps?.length ?? 0;
    const curTick = compareTimeline.currentStep;

    const linStepNum = Math.min(curTick, linTotal);
    const binStepNum = Math.min(curTick, binTotal);
    const linEvt =
      linStepNum > 0
        ? linearSim.getStep
          ? linearSim.getStep(linStepNum)
          : linearSim.steps[linStepNum - 1]
        : null;
    const binEvt =
      binStepNum > 0
        ? binarySim.getStep
          ? binarySim.getStep(binStepNum)
          : binarySim.steps[binStepNum - 1]
        : null;

    const linCmpFinal =
      linearSim.totalComparisons ??
      (linearSim.steps?.length ? linearSim.steps[linearSim.steps.length - 1]?.metrics?.comparisons ?? 0 : 0);
    const binCmpFinal =
      binarySim.totalComparisons ??
      (binarySim.steps?.length ? binarySim.steps[binarySim.steps.length - 1]?.metrics?.comparisons ?? 0 : 0);
    const linCmpNow = linEvt?.metrics?.comparisons ?? 0;
    const binCmpNow = binEvt?.metrics?.comparisons ?? 0;

    const linearLane = (
      <div key="lane-linear" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <Scale size={13} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span className="ws-compare-lane-title" dir="ltr">Linear Search</span>
            <span className="badge badge--mono" dir="ltr">
              {linCmpNow.toLocaleString()}/{linCmpFinal.toLocaleString()} cmp
            </span>
          </div>
          <div className="ws-compare-lane-meta">
            <span className={`badge ${linEvt?.foundIndex >= 0 ? 'badge--push' : ''}`}>
              {formatStatusLabel(linEvt, isAr)}
            </span>
            {linStepNum > 0 && linStepNum === linTotal && curTick > linTotal && (
              <span className="badge badge--push">
                <CheckCircle2 size={11} />
                <span>{isAr ? 'اكتمل' : 'Done'}</span>
              </span>
            )}
          </div>
        </div>
        <Scene3DRenderer
          componentType="linear-search"
          currentStepData={linEvt}
          currentStep={linStepNum}
          totalSteps={linTotal}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          onSelectTarget={onSelectTarget}
          fallbackState={{ array: linearSim.array || [], target: searchTarget }}
        />
      </div>
    );

    const binaryLane = (
      <div key="lane-binary" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <span className="ws-compare-lane-title" dir="ltr">Binary Search</span>
            <span className="badge badge--mono badge--brand" dir="ltr">
              {binCmpNow.toLocaleString()}/{binCmpFinal.toLocaleString()} cmp
            </span>
          </div>
          <div className="ws-compare-lane-meta">
            <span className={`badge ${binEvt?.foundIndex >= 0 ? 'badge--push' : ''}`}>
              {formatStatusLabel(binEvt, isAr)}
            </span>
            {binStepNum > 0 && binStepNum === binTotal && curTick > binTotal && (
              <span className="badge badge--push">
                <CheckCircle2 size={11} />
                <span>{isAr ? 'اكتمل' : 'Done'}</span>
              </span>
            )}
          </div>
        </div>
        <Scene3DRenderer
          componentType="binary-search"
          currentStepData={binEvt}
          currentStep={binStepNum}
          totalSteps={binTotal}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          onSelectTarget={onSelectTarget}
          fallbackState={{ array: binarySim.sortedArray || [], target: searchTarget }}
        />
      </div>
    );

    const lanes = primarySide === 'binary-search' ? [binaryLane, linearLane] : [linearLane, binaryLane];

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-cols">{lanes}</div>
      </div>
    );
  }

  if (mode === 'compare-ds') {
    const stackLane = (
      <div key="lane-stack" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <Scale size={13} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span className="ws-compare-lane-title" dir="ltr">Stack</span>
            <span className="badge badge--mono badge--brand" dir="ltr">LIFO</span>
          </div>
          <span className="badge badge--mono" dir="ltr">n = {stackValues.length}</span>
        </div>
        <Scene3DRenderer
          componentType="stack"
          currentStepData={stackEvent}
          currentStep={0}
          totalSteps={0}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          stackItems={stackItems}
          opSeq={stackOpSeq}
          lastAction={stackLastAction}
          fallbackState={{ stack: stackValues }}
        />
      </div>
    );

    const queueLane = (
      <div key="lane-queue" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <span className="ws-compare-lane-title" dir="ltr">Queue</span>
            <span className="badge badge--mono badge--push" dir="ltr">FIFO</span>
          </div>
          <span className="badge badge--mono" dir="ltr">n = {queueValues.length}</span>
        </div>
        <Scene3DRenderer
          componentType="queue"
          currentStepData={queueEvent}
          currentStep={0}
          totalSteps={0}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          queueItems={queueItems}
          opSeq={queueOpSeq}
          lastAction={queueLastAction}
          fallbackState={{ queue: queueValues, headOffset: queueHeadOffset }}
        />
      </div>
    );

    const lanes = primarySide === 'queue' ? [queueLane, stackLane] : [stackLane, queueLane];

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-cols">{lanes}</div>
      </div>
    );
  }

  // compare-cpu
  if (mode === 'compare-cpu' && fcfsSim && rrSim && compareTimeline) {
    const fcfsSteps = fcfsSim.steps || [];
    const rrSteps = rrSim.steps || [];
    const curTick = compareTimeline.currentStep;

    const fcfsNum = Math.min(curTick, fcfsSteps.length);
    const rrNum = Math.min(curTick, rrSteps.length);
    const fcfsEvt = fcfsNum > 0 ? fcfsSteps[fcfsNum - 1] : null;
    const rrEvt = rrNum > 0 ? rrSteps[rrNum - 1] : null;

    const fcfsFinal = fcfsSteps[fcfsSteps.length - 1]?.metrics || {};
    const rrFinal = rrSteps[rrSteps.length - 1]?.metrics || {};

    const fcfsLane = (
      <div key="lane-fcfs" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <Scale size={13} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span className="ws-compare-lane-title" dir="ltr">FCFS</span>
          </div>
          <div className="ws-compare-lane-meta" dir="ltr">
            <span className="badge badge--mono">
              Avg Wait: {fcfsEvt?.metrics?.avgWaiting ?? fcfsFinal.avgWaiting ?? 0}
            </span>
            <span className="badge badge--mono">
              Switches: {fcfsFinal.contextSwitches ?? 0}
            </span>
          </div>
        </div>
        <Scene3DRenderer
          componentType="cpu"
          currentStepData={fcfsEvt}
          currentStep={fcfsNum}
          totalSteps={fcfsSteps.length}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          onGoToStep={compareTimeline.goToStep}
          fallbackState={{ processes: cpuProcesses, totalBurst: fcfsSim.totalBurst, algorithmLabel: 'FCFS' }}
        />
      </div>
    );

    const rrLane = (
      <div key="lane-rr" className="ws-compare-lane">
        <div className="ws-compare-lane-head">
          <div className="ws-compare-lane-meta">
            <span className="ws-compare-lane-title" dir="ltr">
              Round Robin (q={cpuQuantum})
            </span>
          </div>
          <div className="ws-compare-lane-meta" dir="ltr">
            <span className="badge badge--mono badge--brand">
              Avg Wait: {rrEvt?.metrics?.avgWaiting ?? rrFinal.avgWaiting ?? 0}
            </span>
            <span className="badge badge--mono">
              Switches: {rrFinal.contextSwitches ?? 0}
            </span>
          </div>
        </div>
        <Scene3DRenderer
          componentType="cpu"
          currentStepData={rrEvt}
          currentStep={rrNum}
          totalSteps={rrSteps.length}
          lang={lang}
          animSpeed={freeSpeed}
          compact={true}
          onGoToStep={compareTimeline.goToStep}
          fallbackState={{ processes: cpuProcesses, totalBurst: rrSim.totalBurst, algorithmLabel: `Round Robin (q=${cpuQuantum})` }}
        />
      </div>
    );

    const lanes = primarySide === 'rr' ? [rrLane, fcfsLane] : [fcfsLane, rrLane];

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-cols">{lanes}</div>
      </div>
    );
  }

  return null;
}
