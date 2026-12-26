import { ArrowUpDown, CheckCircle2, FastForward, Play, Scale, Sparkles } from 'lucide-react';
import { SceneRenderer } from '../SceneRenderer';
import { StepExplanation } from '../StepExplanation';
import { TimelineControls } from '../TimelineControls';

function formatStatusLabel(stepData, isAr) {
  if (!stepData) return isAr ? 'جاهز' : 'Ready';
  if (stepData.foundIndex !== null && stepData.foundIndex !== undefined) {
    if (stepData.foundIndex >= 0) {
      return isAr ? (
        <>
          وُجد <bdi dir="ltr">[{stepData.foundIndex}]</bdi>
        </>
      ) : (
        `Found [${stepData.foundIndex}]`
      );
    }
    return isAr ? (
      <>
        غير موجود <bdi dir="ltr">(-1)</bdi>
      </>
    ) : (
      'Not Found (-1)'
    );
  }
  return isAr ? 'جارٍ الفحص' : 'Scanning';
}

/**
 * Synchronized side-by-side comparison canvases for the Workstation:
 * - compare-search: Linear Search vs Binary Search on the exact same array & target
 * - compare-ds:     Stack (LIFO) vs Queue (FIFO) on the exact same sequence
 * - compare-cpu:    FCFS vs Round Robin on the exact same process queue
 */
export function WorkspaceCompareCanvas({
  mode,
  lang = 'ar',
  freeSpeed = 1,
  onSpeedSelect,
  // compare-search props
  linearSim = null,
  binarySim = null,
  compareTimeline = null,
  wasSorted = true,
  searchTarget = null,
  onSortArray,
  // compare-ds props
  stackValues = [],
  stackEvent = null,
  stackStep = 0,
  stackTotal = 0,
  queueValues = [],
  queueEvent = null,
  queueStep = 0,
  queueTotal = 0,
  queueHeadOffset = 0,
  compareDsLog = { inOrder: [], stackOut: [], queueOut: [] },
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
    const maxLen = Math.max(linTotal, binTotal);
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

    let winnerBadge = isAr ? 'تعادل في عدد المقارنات' : 'Tie in comparisons';
    if (binCmpFinal > 0 && linCmpFinal > binCmpFinal) {
      const ratio = (linCmpFinal / binCmpFinal).toFixed(1);
      const saved = linCmpFinal - binCmpFinal;
      winnerBadge = isAr
        ? `Binary أسرع بـ ${ratio}× (وفّر ${saved.toLocaleString()} مقارنة)`
        : `Binary ${ratio}× faster (saved ${saved.toLocaleString()})`;
    } else if (linCmpFinal > 0 && binCmpFinal > linCmpFinal) {
      winnerBadge = isAr
        ? `Linear فاز بالتوقف المبكر (${linCmpFinal.toLocaleString()} مقابل ${binCmpFinal.toLocaleString()})`
        : `Linear won via early exit (${linCmpFinal.toLocaleString()} vs ${binCmpFinal.toLocaleString()})`;
    }

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Scale size={15} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? 'مقارنة: البحث الخطي ضد البحث الثنائي' : 'Linear vs Binary Search'}
            </strong>
            <span className="badge badge--mono badge--predict">target = {searchTarget}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {maxLen > 24 && (
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                onClick={() => compareTimeline.jumpToEnd?.()}
              >
                <FastForward size={13} />
                <span>{isAr ? 'النتيجة النهائية' : 'Jump to End'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn--sm btn--signal"
              disabled={maxLen === 0}
              onClick={() => compareTimeline.startPlaybackFromBeginning(maxLen)}
            >
              <Play size={14} />
              <span>{isAr ? 'تشغيل السباق' : 'Run Race'}</span>
            </button>
          </div>
        </div>

        {/* Live Scoreboard */}
        <div className="ws-compare-scoreboard">
          <div className="ws-compare-stat">
            <div className="ws-compare-stat-head">
              <strong>Linear Search</strong>
              <span className="badge badge--mono">O(n)</span>
            </div>
            <div className="ws-compare-stat-val font-mono">
              <bdi dir="ltr">
                {linCmpNow.toLocaleString()} / {linCmpFinal.toLocaleString()}
              </bdi>{' '}
              <span className="ws-compare-stat-dim">{isAr ? 'مقارنة' : 'cmp'}</span>
            </div>
            <span className={`badge ${linEvt?.foundIndex >= 0 ? 'badge--push' : ''}`}>
              {formatStatusLabel(linEvt, isAr)}
            </span>
          </div>

          <div className="ws-compare-stat is-highlight">
            <div className="ws-compare-stat-head">
              <strong>Binary Search</strong>
              <span className="badge badge--mono badge--brand">O(log n)</span>
            </div>
            <div className="ws-compare-stat-val font-mono">
              <bdi dir="ltr">
                {binCmpNow.toLocaleString()} / {binCmpFinal.toLocaleString()}
              </bdi>{' '}
              <span className="ws-compare-stat-dim">{isAr ? 'مقارنة' : 'cmp'}</span>
            </div>
            <span className={`badge ${binEvt?.foundIndex >= 0 ? 'badge--push' : ''}`}>
              {formatStatusLabel(binEvt, isAr)}
            </span>
          </div>

          <div className="ws-compare-stat ws-compare-stat--winner">
            <div className="ws-compare-stat-head">
              <Sparkles size={13} style={{ color: 'var(--accent-signal)' }} />
              <strong>{isAr ? 'خلاصة السباق' : 'Race Summary'}</strong>
            </div>
            <div className="ws-compare-winner-text">{winnerBadge}</div>
            <span className="ws-compare-stat-dim" style={{ fontSize: '0.73rem' }}>
              {isAr
                ? `طول المصفوفة n = ${(linearSim.array || []).length.toLocaleString()}`
                : `Array length n = ${(linearSim.array || []).length.toLocaleString()}`}
            </span>
          </div>
        </div>

        {!wasSorted && (
          <div className="alert-box alert-box--info" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: '0.8rem' }}>
              {isAr
                ? 'المصفوفة غير مرتّبة: يفحص البحث الخطي الترتيب الأصلي بينما يعمل الثنائي على نسخة مرتّبة.'
                : 'Array is unsorted: Linear scans the original order while Binary uses a sorted copy.'}
            </span>
            <button type="button" className="btn btn--sm btn--primary" onClick={onSortArray}>
              <ArrowUpDown size={13} />
              <span>{isAr ? 'رتّب المصفوفة للمقارنة العادلة' : 'Sort for Fair Race'}</span>
            </button>
          </div>
        )}

        {/* Dual Synchronized Lanes */}
        <div className="ws-compare-lane">
          <div className="ws-compare-lane-head">
            <span className="ws-compare-lane-title" dir="ltr">1. Linear Search (O(n))</span>
            {linStepNum > 0 && linStepNum === linTotal && curTick > linTotal && (
              <span className="badge badge--push">
                <CheckCircle2 size={11} />
                <span>{isAr ? 'اكتمل' : 'Done'}</span>
              </span>
            )}
          </div>
          <SceneRenderer
            componentType="linear-search"
            currentStepData={linEvt}
            currentStep={linStepNum}
            totalSteps={linTotal}
            hasExecuted={true}
            lang={lang}
            animSpeed={freeSpeed}
            fallbackState={{ array: linearSim.array || [], target: searchTarget }}
          />
          <StepExplanation
            currentEvent={linEvt}
            hasExecuted={true}
            lang={lang}
            componentType="linear-search"
          />
        </div>

        <div className="ws-compare-lane">
          <div className="ws-compare-lane-head">
            <span className="ws-compare-lane-title" dir="ltr">2. Binary Search (O(log n))</span>
            {binStepNum > 0 && binStepNum === binTotal && curTick > binTotal && (
              <span className="badge badge--push">
                <CheckCircle2 size={11} />
                <span>{isAr ? 'اكتمل' : 'Done'}</span>
              </span>
            )}
          </div>
          <SceneRenderer
            componentType="binary-search"
            currentStepData={binEvt}
            currentStep={binStepNum}
            totalSteps={binTotal}
            hasExecuted={true}
            lang={lang}
            animSpeed={freeSpeed}
            fallbackState={{ array: binarySim.sortedArray || [], target: searchTarget }}
          />
          <StepExplanation
            currentEvent={binEvt}
            hasExecuted={true}
            lang={lang}
            componentType="binary-search"
          />
        </div>

        <TimelineControls
          currentStep={compareTimeline.currentStep}
          totalSteps={compareTimeline.totalSteps}
          isPlaying={compareTimeline.isPlaying}
          speed={compareTimeline.speed}
          onTogglePlay={compareTimeline.togglePlay}
          onNext={compareTimeline.nextStep}
          onPrev={compareTimeline.prevStep}
          onReset={compareTimeline.reset}
          onChangeSpeed={onSpeedSelect}
          onGoToStep={compareTimeline.goToStep}
          lang={lang}
        />
      </div>
    );
  }

  if (mode === 'compare-ds') {
    const inOrder = compareDsLog?.inOrder || [];
    const stackOut = compareDsLog?.stackOut || [];
    const queueOut = compareDsLog?.queueOut || [];

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Scale size={15} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? 'مقارنة: المكدس (LIFO) ضد الطابور (FIFO)' : 'Stack (LIFO) vs Queue (FIFO)'}
            </strong>
          </div>
        </div>

        <div className="ws-compare-scoreboard">
          <div className="ws-compare-stat">
            <div className="ws-compare-stat-head">
              <strong>{isAr ? 'ترتيب الدخول' : 'In Order'}</strong>
            </div>
            <code className="ws-compare-order" dir="ltr">
              [{inOrder.length ? inOrder.join(', ') : '—'}]
            </code>
          </div>
          <div className="ws-compare-stat">
            <div className="ws-compare-stat-head">
              <strong>{isAr ? 'خروج Stack (LIFO)' : 'Stack Out (LIFO)'}</strong>
              <span className="badge badge--pop">{isAr ? 'معكوس' : 'Reversed'}</span>
            </div>
            <code className="ws-compare-order" dir="ltr">
              [{stackOut.length ? stackOut.join(', ') : '—'}]
            </code>
          </div>
          <div className="ws-compare-stat is-highlight">
            <div className="ws-compare-stat-head">
              <strong>{isAr ? 'خروج Queue (FIFO)' : 'Queue Out (FIFO)'}</strong>
              <span className="badge badge--push">{isAr ? 'نفس الترتيب' : 'Preserved'}</span>
            </div>
            <code className="ws-compare-order" dir="ltr">
              [{queueOut.length ? queueOut.join(', ') : '—'}]
            </code>
          </div>
        </div>

        <div className="ws-compare-cols">
          <div className="ws-compare-lane">
            <SceneRenderer
              componentType="stack"
              currentStepData={stackEvent}
              currentStep={stackStep}
              totalSteps={stackTotal}
              hasExecuted={true}
              lang={lang}
              animSpeed={freeSpeed}
              fallbackState={{ stack: stackValues }}
            />
          </div>
          <div className="ws-compare-lane">
            <SceneRenderer
              componentType="queue"
              currentStepData={queueEvent}
              currentStep={queueStep}
              totalSteps={queueTotal}
              hasExecuted={true}
              lang={lang}
              animSpeed={freeSpeed}
              fallbackState={{ queue: queueValues, headOffset: queueHeadOffset }}
            />
          </div>
        </div>
      </div>
    );
  }

  // compare-cpu
  if (mode === 'compare-cpu' && fcfsSim && rrSim && compareTimeline) {
    const fcfsSteps = fcfsSim.steps || [];
    const rrSteps = rrSim.steps || [];
    const maxLen = Math.max(fcfsSteps.length, rrSteps.length);
    const curTick = compareTimeline.currentStep;

    const fcfsNum = Math.min(curTick, fcfsSteps.length);
    const rrNum = Math.min(curTick, rrSteps.length);
    const fcfsEvt = fcfsNum > 0 ? fcfsSteps[fcfsNum - 1] : null;
    const rrEvt = rrNum > 0 ? rrSteps[rrNum - 1] : null;

    const fcfsFinal = fcfsSteps[fcfsSteps.length - 1]?.metrics || {};
    const rrFinal = rrSteps[rrSteps.length - 1]?.metrics || {};

    return (
      <div className="ws-compare-root">
        <div className="ws-compare-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Scale size={15} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? `مقارنة: FCFS ضد Round Robin (q=${cpuQuantum})` : `FCFS vs Round Robin (q=${cpuQuantum})`}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn--sm btn--signal"
            disabled={maxLen === 0}
            onClick={() => compareTimeline.startPlaybackFromBeginning(maxLen)}
          >
            <Play size={14} />
            <span>{isAr ? 'تشغيل المقارنة' : 'Run Comparison'}</span>
          </button>
        </div>

        <div className="ws-compare-scoreboard">
          <div className="ws-compare-stat">
            <div className="ws-compare-stat-head">
              <strong>FCFS</strong>
              <span className="badge">{isAr ? 'غير استباقي' : 'Non-preemptive'}</span>
            </div>
            <div className="ws-compare-stat-val font-mono">
              <bdi dir="ltr">{fcfsEvt?.metrics?.avgWaiting ?? fcfsFinal.avgWaiting ?? 0}</bdi>
              <span className="ws-compare-stat-dim"> {isAr ? 'متوسط انتظار' : 'avg wait'}</span>
            </div>
            <span className="badge">
              {isAr ? (
                <>
                  تبديلات: <bdi dir="ltr">{fcfsFinal.contextSwitches ?? 0}</bdi>
                </>
              ) : (
                `Switches: ${fcfsFinal.contextSwitches ?? 0}`
              )}
            </span>
          </div>

          <div className="ws-compare-stat is-highlight">
            <div className="ws-compare-stat-head">
              <strong>Round Robin (<bdi dir="ltr">q={cpuQuantum}</bdi>)</strong>
              <span className="badge badge--brand">{isAr ? 'استباقي' : 'Preemptive'}</span>
            </div>
            <div className="ws-compare-stat-val font-mono">
              <bdi dir="ltr">{rrEvt?.metrics?.avgWaiting ?? rrFinal.avgWaiting ?? 0}</bdi>
              <span className="ws-compare-stat-dim"> {isAr ? 'متوسط انتظار' : 'avg wait'}</span>
            </div>
            <span className="badge">
              {isAr ? (
                <>
                  تبديلات: <bdi dir="ltr">{rrFinal.contextSwitches ?? 0}</bdi>
                </>
              ) : (
                `Switches: ${rrFinal.contextSwitches ?? 0}`
              )}
            </span>
          </div>
        </div>

        <div className="ws-compare-lane">
          <SceneRenderer
            componentType="cpu"
            currentStepData={fcfsEvt}
            currentStep={fcfsNum}
            totalSteps={fcfsSteps.length}
            hasExecuted={true}
            lang={lang}
            animSpeed={freeSpeed}
            fallbackState={{ processes: cpuProcesses, totalBurst: fcfsSim.totalBurst, algorithmLabel: 'FCFS' }}
          />
          <StepExplanation
            currentEvent={fcfsEvt}
            hasExecuted={true}
            lang={lang}
            componentType="cpu"
          />
        </div>

        <div className="ws-compare-lane">
          <SceneRenderer
            componentType="cpu"
            currentStepData={rrEvt}
            currentStep={rrNum}
            totalSteps={rrSteps.length}
            hasExecuted={true}
            lang={lang}
            animSpeed={freeSpeed}
            fallbackState={{ processes: cpuProcesses, totalBurst: rrSim.totalBurst, algorithmLabel: `Round Robin (q=${cpuQuantum})` }}
          />
          <StepExplanation
            currentEvent={rrEvt}
            hasExecuted={true}
            lang={lang}
            componentType="cpu"
          />
        </div>

        <TimelineControls
          currentStep={compareTimeline.currentStep}
          totalSteps={compareTimeline.totalSteps}
          isPlaying={compareTimeline.isPlaying}
          speed={compareTimeline.speed}
          onTogglePlay={compareTimeline.togglePlay}
          onNext={compareTimeline.nextStep}
          onPrev={compareTimeline.prevStep}
          onReset={compareTimeline.reset}
          onChangeSpeed={onSpeedSelect}
          onGoToStep={compareTimeline.goToStep}
          lang={lang}
        />
      </div>
    );
  }

  return null;
}
