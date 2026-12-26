import { useMemo } from 'react';
import { SceneRenderer } from '../SceneRenderer';
import { StackView } from '../StackView';
import { TimelineControls } from '../TimelineControls';
import { generateBinarySearchSteps, generateLinearSearchSteps } from '../../engine/simulations';
import { useTimeline } from '../../hooks/useTimeline';
import { formatHexAddress } from '../../utils/formatters';

function TraceVisualProof({ type, initial = [], steps = [], fallbackArray = [], target, lang }) {
  const timeline = useTimeline(steps);
  const currentEvent = timeline.currentEvent;

  if (type === 'stack') {
    const activeStack = currentEvent?.stack ?? initial;
    return (
      <div className="practice-proof-box">
        <StackView
          stack={activeStack}
          currentEvent={currentEvent}
          currentStep={timeline.currentStep}
          totalSteps={timeline.totalSteps}
          hasExecuted={steps.length > 0}
          lang={lang}
          animSpeed={timeline.speed}
        />
        <TimelineControls
          currentStep={timeline.currentStep}
          totalSteps={timeline.totalSteps}
          isPlaying={timeline.isPlaying}
          speed={timeline.speed}
          onTogglePlay={timeline.togglePlay}
          onNext={timeline.nextStep}
          onPrev={timeline.prevStep}
          onReset={timeline.reset}
          onChangeSpeed={timeline.setSpeed}
          onGoToStep={timeline.goToStep}
          lang={lang}
        />
      </div>
    );
  }

  const fallbackState =
    type === 'queue'
      ? { queue: currentEvent?.queue ?? initial, headOffset: currentEvent?.headOffset ?? 0 }
      : { array: currentEvent?.array ?? fallbackArray, target };

  return (
    <div className="practice-proof-box">
      <SceneRenderer
        componentType={type}
        currentStepData={currentEvent}
        currentStep={timeline.currentStep}
        totalSteps={timeline.totalSteps}
        hasExecuted={steps.length > 0}
        fallbackState={fallbackState}
        lang={lang}
        animSpeed={timeline.speed}
      />
      <TimelineControls
        currentStep={timeline.currentStep}
        totalSteps={timeline.totalSteps}
        isPlaying={timeline.isPlaying}
        speed={timeline.speed}
        onTogglePlay={timeline.togglePlay}
        onNext={timeline.nextStep}
        onPrev={timeline.prevStep}
        onReset={timeline.reset}
        onChangeSpeed={timeline.setSpeed}
        onGoToStep={timeline.goToStep}
        lang={lang}
      />
    </div>
  );
}

function MemoryVisualProof({ proof, lang }) {
  const isAr = lang === 'ar';
  const slots = Array.isArray(proof.slots) ? proof.slots : [];
  const baseAddr = proof.baseAddr ?? 0x1000;
  const elemBytes = proof.elemBytes ?? 4;

  const heading =
    proof.subtype === 'circular-queue'
      ? isAr
        ? 'تمثيل الطابور الدائري في الذاكرة (Circular Buffer)'
        : 'Circular Buffer Memory Layout'
      : proof.subtype === 'stack-resize'
      ? isAr
        ? `توسيع المكدس الديناميكي: ${proof.oldCap} → ${proof.newCap} (نُسخ ${proof.copies} عناصر)`
        : `Dynamic Stack Resize: ${proof.oldCap} → ${proof.newCap} (${proof.copies} copied)`
      : isAr
      ? `حساب الإزاحة في RAM (Base ${formatHexAddress(baseAddr)}, ${elemBytes}B/item)`
      : `RAM Offset Layout (Base ${formatHexAddress(baseAddr)}, ${elemBytes}B/item)`;

  return (
    <div className="practice-proof-box">
      <div className="practice-proof-head">
        <strong>{heading}</strong>
        {proof.subtype === 'circular-queue' && (
          <span className="badge badge--mono" dir="ltr">
            front={proof.frontIdx} · count={proof.count} · cap={proof.capacity}
          </span>
        )}
      </div>

      <div className="practice-ram-strip" dir="ltr">
        {slots.map((slot, idx) => {
          const isTarget = idx === proof.highlightIdx;
          const isFront = proof.subtype === 'circular-queue' && idx === proof.frontIdx;
          const slotAddr =
            slot && typeof slot === 'object' && slot.addr !== undefined
              ? slot.addr
              : baseAddr + idx * elemBytes;
          const slotVal =
            slot && typeof slot === 'object'
              ? slot.value ?? slot.val ?? null
              : slot;
          const isOccupied = slotVal !== null && slotVal !== undefined;
          return (
            <div
              key={`${idx}-${slotAddr}`}
              className={`ram-cell ${isTarget ? 'is-target' : ''} ${isFront ? 'is-front' : ''} ${
                isOccupied ? 'is-occupied' : 'is-empty'
              }`}
              style={{
                minWidth: 74,
                padding: '8px 6px',
                borderRadius: 'var(--radius-sm)',
                border: isTarget
                  ? '2px solid var(--accent-signal)'
                  : isFront
                  ? '2px solid var(--brand-primary)'
                  : '1px solid var(--border-subtle)',
                background: isTarget
                  ? 'var(--accent-signal-soft)'
                  : isOccupied
                  ? 'var(--bg-surface)'
                  : 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                textAlign: 'center',
              }}
            >
              <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>
                {formatHexAddress(slotAddr)}
              </span>
              <strong className="font-mono" style={{ fontSize: '0.88rem' }}>
                {isOccupied ? String(slotVal) : '—'}
              </strong>
              <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-secondary)' }}>
                [{idx}]{isTarget ? ' ★' : isFront ? ' F' : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ComplexityVisualProof({ proof, lang }) {
  const isAr = lang === 'ar';
  const n = Math.max(1, Number(proof.n) || 1);
  const lin = Math.max(1, Number(proof.linearWorst) || n);
  const bin = Math.max(1, Number(proof.binaryWorst) || 1);
  const binPct = Math.max(3, Math.round((bin / lin) * 100));

  return (
    <div className="practice-proof-box">
      <div className="practice-proof-head">
        <strong>
          {isAr
            ? `مقارنة أسوأ حالة عند n = ${n}`
            : `Worst-Case Comparison at n = ${n}`}
        </strong>
        <span className="badge badge--mono" dir="ltr">
          {Math.round(lin / bin)}× {isAr ? 'أقل خطوات' : 'fewer steps'}
        </span>
      </div>

      <div className="practice-complexity-bars">
        <div className="practice-complexity-row">
          <div className="practice-complexity-meta">
            <span>{isAr ? 'البحث الخطي' : 'Linear Search'}</span>
            <span className="font-mono" dir="ltr">
              O(n) → {lin} {isAr ? 'مقارنة' : 'checks'}
            </span>
          </div>
          <div className="track-progress-bar" style={{ height: 10 }}>
            <div
              className="track-progress-fill"
              style={{ width: '100%', background: 'var(--state-pop)' }}
            />
          </div>
        </div>

        <div className="practice-complexity-row">
          <div className="practice-complexity-meta">
            <span>{isAr ? 'البحث الثنائي' : 'Binary Search'}</span>
            <span className="font-mono" dir="ltr">
              O(log n) → {bin} {isAr ? 'مقارنة' : 'checks'}
            </span>
          </div>
          <div className="track-progress-bar" style={{ height: 10 }}>
            <div
              className="track-progress-fill is-done"
              style={{ width: `${binPct}%` }}
            />
          </div>
        </div>
      </div>

      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
        {isAr
          ? `أفضل حالة لكلتا الخوارزميتين = ${proof.linearBest ?? 1} مقارنة فقط (عند إيجاد العنصر من أول فحص).`
          : `Best case for both algorithms is ${proof.linearBest ?? 1} comparison (found on the first check).`}
      </div>
    </div>
  );
}

/**
 * Deterministic post-answer visual proof renderer reusing SIMULAR's
 * existing simulation visualizers (StackView, SceneRenderer, TimelineControls).
 */
export function PracticeVisualProof({ visualProof, lang = 'ar' }) {
  const linearSim = useMemo(() => {
    if (visualProof?.type !== 'linear-search') return null;
    return generateLinearSearchSteps(visualProof.array || [], visualProof.target);
  }, [visualProof]);

  const binarySim = useMemo(() => {
    if (visualProof?.type !== 'binary-search') return null;
    return generateBinarySearchSteps(visualProof.array || [], visualProof.target);
  }, [visualProof]);

  if (!visualProof || !visualProof.type) return null;

  if (visualProof.type === 'stack' || visualProof.type === 'queue') {
    return (
      <TraceVisualProof
        type={visualProof.type}
        initial={visualProof.initial || []}
        steps={visualProof.steps || []}
        lang={lang}
      />
    );
  }

  if (visualProof.type === 'linear-search') {
    return (
      <TraceVisualProof
        type="linear-search"
        fallbackArray={visualProof.array || []}
        target={visualProof.target}
        steps={linearSim?.steps || []}
        lang={lang}
      />
    );
  }

  if (visualProof.type === 'binary-search') {
    return (
      <TraceVisualProof
        type="binary-search"
        fallbackArray={visualProof.array || []}
        target={visualProof.target}
        steps={binarySim?.steps || []}
        lang={lang}
      />
    );
  }

  if (visualProof.type === 'memory') {
    return <MemoryVisualProof proof={visualProof} lang={lang} />;
  }

  if (visualProof.type === 'complexity') {
    return <ComplexityVisualProof proof={visualProof} lang={lang} />;
  }

  return null;
}
