import { useEffect, useMemo, useState } from 'react';
import { SceneRenderer } from '../SceneRenderer';
import { StepExplanation } from '../StepExplanation';
import { TimelineControls } from '../TimelineControls';
import { SimoOwl } from '../brand/SimoOwl';
import { CodeToken } from '../ui/CodeToken';
import { TRACK_META } from '../../utils/trackProgress';
import { renderBidiText } from '../../utils/bidiText';
import {
  CPU_DEFAULT_PROCESSES,
  generateCpuSchedulingSteps,
} from '../../engine/simulations';
import { useSimoVizController } from '../../hooks/useSimoVizController';
import { useTimeline } from '../../hooks/useTimeline';

const EMPTY_DIAGNOSTICS = [];
const EMPTY_STACK = [];

/**
 * Interactive CPU Scheduling (FCFS / Round Robin) lesson bench with live Simo context sync.
 */
export function CpuSchedulingStudyPanel({
  lang = 'ar',
  completedStagesCount = 0,
  onUpdateSimoContext = null,
}) {
  const isAr = lang === 'ar';
  const [cpuAlgo, setCpuAlgo] = useState('fcfs');
  const [cpuQuantum, setCpuQuantum] = useState(2);

  const cpuSim = useMemo(
    () =>
      generateCpuSchedulingSteps({
        algorithm: cpuAlgo,
        processes: CPU_DEFAULT_PROCESSES,
        quantum: cpuQuantum,
      }),
    [cpuAlgo, cpuQuantum]
  );
  const cpuTimeline = useTimeline(cpuSim.steps);

  useSimoVizController(
    'cpu-scheduling-lesson',
    ['set_cpu_algo', 'timeline_step', 'reset'],
    (action) => {
      if (action.type === 'set_cpu_algo') {
        const nextAlgo = (action.algo || action.value) === 'fcfs' ? 'fcfs' : 'rr';
        setCpuAlgo(nextAlgo);
        if (typeof action.quantum === 'number' && Number.isFinite(action.quantum)) {
          setCpuQuantum(Math.max(1, Math.min(6, Math.round(action.quantum))));
        }
        cpuTimeline.reset();
      } else if (action.type === 'timeline_step') {
        const mode = action.value;
        if (mode === 'next') cpuTimeline.nextStep();
        else if (mode === 'prev') cpuTimeline.prevStep();
        else if (mode === 'reset') cpuTimeline.reset();
        else if (mode === 'play') cpuTimeline.startPlaybackFromBeginning(cpuSim.steps.length);
        else cpuTimeline.goToStep(Number(action.step ?? mode ?? 0));
      } else if (action.type === 'reset') {
        cpuTimeline.reset();
      }
    }
  );

  const simoContext = useMemo(
    () => ({
      activeView: 'explore',
      pageTitle: isAr ? 'درس جدولة المعالج (CPU Scheduling)' : 'CPU Scheduling Lesson',
      lessonId: 'cpu-scheduling',
      subLessonTitle: null,
      lessonResources: null,
      stage: 0,
      currentEvent: cpuTimeline.currentEvent,
      lastDiagnostics: EMPTY_DIAGNOSTICS,
      studentCode: null,
      pageState: {
        view: 'lesson-study',
        lessonId: 'cpu-scheduling',
        activeSubLessonId: null,
        lessonNum: null,
        tried: false,
        isFinished: false,
        completedStagesCount,
        totalStackLessons: TRACK_META.stack.total,
        stackState: EMPTY_STACK,
        execution: null,
        submission: null,
        binarySearch: null,
        cpu: { algorithm: cpuAlgo, quantum: cpuQuantum },
        challengeMode: null,
      },
    }),
    [isAr, cpuTimeline.currentEvent, completedStagesCount, cpuAlgo, cpuQuantum]
  );

  useEffect(() => {
    onUpdateSimoContext?.(simoContext);
  }, [onUpdateSimoContext, simoContext]);

  useEffect(() => () => {
    onUpdateSimoContext?.(null);
  }, [onUpdateSimoContext]);

  return (
    <section className="unified-lab-bench">
      <div className="lab-pane lab-pane--left">
        <div className="lab-pane-bar">
          <strong style={{ fontSize: '0.86rem' }}>
            {renderBidiText(isAr ? 'جدولة المعالج: FCFS و Round Robin' : 'CPU Scheduling')}
          </strong>
          <CodeToken tone="signal">Ready Queue</CodeToken>
        </div>
        <div className="lab-pane-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <SimoOwl mood="idle" size={40} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ fontSize: '0.92rem' }}>
                {isAr ? 'كيف يقرّر المعالج من يعمل الآن؟' : 'How the CPU Picks the Next Process'}
              </strong>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
                {isAr ? (
                  <>
                    تنتظر العمليات في طابور الجاهزية (<CodeToken tone="signal">Ready Queue — FIFO</CodeToken>) ولكل عملية مدة تنفيذ مطلوبة تُسمى <CodeToken>Burst Time</CodeToken>. تقارن هذه التجربة بين طريقتين لترتيب تنفيذها على معالج واحد:
                  </>
                ) : (
                  <>
                    Waiting processes sit in a <CodeToken tone="signal">Ready Queue (FIFO)</CodeToken>, each needing a certain CPU <CodeToken>Burst Time</CodeToken>. Compare two classic strategies for sharing one CPU core:
                  </>
                )}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: 10,
            }}
          >
            <div
              className="card"
              style={{
                padding: '10px 12px',
                background: cpuAlgo === 'fcfs' ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: '0.84rem' }}>FCFS</strong>
                <span className="badge badge--brand">{isAr ? 'غير استباقي' : 'Non-preemptive'}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                {isAr ? (
                  <>
                    الأول وصولاً يعمل حتى ينتهي تماماً؛ بسيطة، لكن إذا كانت أول عملية طويلة فإنها تؤخّر كل العمليات القصيرة بعدها — وتُعرف بظاهرة{' '}
                    <CodeToken>Convoy Effect</CodeToken>
                    {'\u200F.'}
                  </>
                ) : (
                  'First come, first finished. Simple, but one long job up front stalls every short job behind it (the Convoy Effect)!'
                )}
              </p>
            </div>

            <div
              className="card"
              style={{
                padding: '10px 12px',
                background: cpuAlgo === 'rr' ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: '0.84rem' }}>Round Robin</strong>
                <span className="badge badge--signal">{isAr ? 'استباقي' : 'Preemptive'}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.81rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                {isAr ? (
                  <>
                    تأخذ كل عملية شريحة وقت متساوية تُسمّى <CodeToken>Time Quantum</CodeToken>{'\u200F، '}وإذا لم تنتهِ تعود إلى نهاية الطابور لإعطاء الجميع دوراً عادلاً واستجابة سريعة!
                  </>
                ) : (
                  <>
                    Each process gets one <CodeToken>Time Quantum</CodeToken> slice. If unfinished, it rotates back to the rear of the queue for fair responsiveness!
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="alert-box alert-box--info" style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
            <div>
              <strong>
                {isAr ? (
                  <>
                    موازنة قيمة <bdi dir="ltr">Time Quantum</bdi>
                    {'\u200F:'}
                  </>
                ) : (
                  'Tuning Time Quantum:'
                )}
              </strong>{' '}
              {isAr ? (
                <>
                  شريحة صغيرة جداً تعني تبديلاً متكرراً (<bdi dir="ltr">Context Switching</bdi>) يضيع وقت المعالج؛ وشريحة كبيرة جداً تجعل{' '}
                  <bdi dir="ltr">Round Robin</bdi> يتصرف تماماً مثل <bdi dir="ltr">FCFS</bdi>
                  {'\u200F!'}
                </>
              ) : (
                'Too small wastes CPU time on frequent context switches; too large makes Round Robin behave just like FCFS!'
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${cpuAlgo === 'fcfs' ? 'is-active' : ''}`}
                onClick={() => {
                  setCpuAlgo('fcfs');
                  cpuTimeline.reset();
                }}
              >
                FCFS
              </button>
              <button
                type="button"
                className={`segmented-btn ${cpuAlgo === 'rr' ? 'is-active' : ''}`}
                onClick={() => {
                  setCpuAlgo('rr');
                  cpuTimeline.reset();
                }}
              >
                Round Robin
              </button>
            </div>

            {cpuAlgo === 'rr' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
                <span>
                  {isAr ? (
                    <>
                      الشريحة (<bdi dir="ltr">Quantum</bdi>){'\u200F:'}
                    </>
                  ) : (
                    'Quantum:'
                  )}
                </span>
                <input
                  type="number"
                  min={1}
                  max={6}
                  className="input-field input-field--mono"
                  style={{ width: 64 }}
                  value={cpuQuantum}
                  onChange={(e) => {
                    setCpuQuantum(Number(e.target.value) || 2);
                    cpuTimeline.reset();
                  }}
                />
              </label>
            )}
          </div>

          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            {isAr ? (
              <>
                جرّب الآن: شغّل <CodeToken>FCFS</CodeToken> وراقب كم تنتظر العمليات القصيرة، ثم بدّل إلى <CodeToken tone="signal">Round Robin (q=2)</CodeToken> وقارن مخطط <bdi dir="ltr">Gantt</bdi>{'\u200F!'}
              </>
            ) : (
              <>
                Try this: step through <CodeToken>FCFS</CodeToken> to watch short jobs wait, then switch to <CodeToken tone="signal">Round Robin (q=2)</CodeToken> and compare the Gantt timeline!
              </>
            )}
          </p>
        </div>
      </div>

      <div className="lab-pane lab-pane--right" data-simo-target="viz-stage">
        <div className="lab-pane-bar">
          <strong style={{ fontSize: '0.86rem' }}>
            {renderBidiText(isAr ? 'مراقبة المعالج ومخطط Gantt' : 'CPU & Gantt Timeline')}
          </strong>
          <span className="badge badge--mono">
            {cpuAlgo === 'fcfs' ? 'FCFS' : `RR (q=${cpuQuantum})`}
          </span>
        </div>
        <div className="lab-pane-body">
          <SceneRenderer
            componentType="cpu"
            currentStepData={cpuTimeline.currentEvent}
            currentStep={cpuTimeline.currentStep}
            totalSteps={cpuTimeline.totalSteps}
            lang={lang}
            fallbackState={{
              processes: CPU_DEFAULT_PROCESSES,
              totalBurst: cpuSim.totalBurst,
              algorithmLabel: cpuAlgo === 'fcfs' ? 'FCFS' : `Round Robin (q=${cpuQuantum})`,
            }}
          />
          <TimelineControls
            currentStep={cpuTimeline.currentStep}
            totalSteps={cpuTimeline.totalSteps}
            isPlaying={cpuTimeline.isPlaying}
            speed={cpuTimeline.speed}
            onTogglePlay={cpuTimeline.togglePlay}
            onNext={cpuTimeline.nextStep}
            onPrev={cpuTimeline.prevStep}
            onReset={cpuTimeline.reset}
            onChangeSpeed={cpuTimeline.setSpeed}
            onGoToStep={cpuTimeline.goToStep}
            lang={lang}
          />
          <StepExplanation
            currentEvent={cpuTimeline.currentEvent}
            hasExecuted={true}
            lang={lang}
            componentType="cpu"
          />
        </div>
      </div>
    </section>
  );
}
