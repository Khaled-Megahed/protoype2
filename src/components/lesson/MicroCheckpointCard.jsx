import { useState } from 'react';
import { CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { SimoOwl } from '../brand/SimoOwl';

/**
 * Interactive Micro-Checkpoint card rendered after a learner finishes a lesson explanation.
 */
export function MicroCheckpointCard({
  checkpoint,
  lang = 'ar',
  passed = false,
  onPass = null,
  onAttempt = null,
}) {
  const isAr = lang === 'ar';
  const [picked, setPicked] = useState(null);
  const [checked, setChecked] = useState(false);

  if (!checkpoint) return null;
  const isCorrect = checked && picked === checkpoint.correctId;
  const showPassed = passed || isCorrect;

  return (
    <div
      className="card card--padded"
      style={{
        padding: 14,
        background: 'var(--bg-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <SimoOwl mood={!checked ? 'predict' : isCorrect ? 'verified' : 'diagnose'} size={36} />
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--predict">
              <Sparkles size={11} />
              <span>{isAr ? 'نقطة تحقق سريعة' : 'Quick Micro-Checkpoint'}</span>
            </span>
            {showPassed && (
              <span className="badge badge--push">
                <CheckCircle2 size={11} />
                <span>{isAr ? 'تم الاجتياز' : 'Passed'}</span>
              </span>
            )}
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, marginTop: 4 }}>
            {isAr ? checkpoint.questionAr : checkpoint.questionEn}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {checkpoint.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`chip-btn ${picked === opt.id ? 'is-active' : ''}`}
            style={{ justifyContent: 'flex-start', padding: '7px 11px', textAlign: 'start' }}
            onClick={() => {
              setPicked(opt.id);
              setChecked(false);
            }}
          >
            {isAr ? opt.ar : opt.en}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          className="btn btn--sm btn--signal"
          disabled={!picked}
          onClick={() => {
            setChecked(true);
            const ok = picked === checkpoint.correctId;
            onAttempt?.(ok);
            if (ok) {
              onPass?.();
            }
          }}
        >
          {isAr ? 'تحقق من إجابتي' : 'Verify Answer'}
        </button>
        {checked && (
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={() => {
              setPicked(null);
              setChecked(false);
            }}
          >
            {isAr ? 'إعادة' : 'Reset'}
          </button>
        )}
      </div>

      {checked && (
        <div
          className={`alert-box ${isCorrect ? 'alert-box--success' : 'alert-box--error'}`}
          style={{ padding: '8px 11px' }}
        >
          {isCorrect ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
          <span style={{ fontSize: '0.8rem' }}>
            {isCorrect
              ? isAr
                ? checkpoint.explainAr
                : checkpoint.explainEn
              : isAr
              ? 'إجابة غير دقيقة — راجع الشرح والمحاكي وجرّب مرة أخرى.'
              : 'Not quite — review the visualizer and try again.'}
          </span>
        </div>
      )}
    </div>
  );
}
