import { useState } from 'react';
import { CheckCircle2, HelpCircle, Lightbulb, XCircle } from 'lucide-react';
import { SimoOwl } from './brand/SimoOwl';

export function PredictionCheckpointCard({
  checkpoint,
  lang = 'ar',
  onRecordResult,
}) {
  const isAr = lang === 'ar';
  const [selectedId, setSelectedId] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);

  if (!checkpoint) return null;

  const isCorrect = submitted && selectedId === checkpoint.correctId;
  const isWrong = submitted && selectedId !== checkpoint.correctId;
  const hints = isAr ? checkpoint.hintsAr : checkpoint.hintsEn;
  const mood = !submitted ? 'predict' : isCorrect ? 'verified' : 'diagnose';

  const handleVerify = () => {
    if (!selectedId) return;
    setSubmitted(true);
    const passed = selectedId === checkpoint.correctId;
    if (onRecordResult) {
      onRecordResult({
        checkpointId: checkpoint.id,
        passed,
        mistakeTag: passed ? null : checkpoint.mistakeTag,
        hintLevelUsed: hintLevel,
      });
    }
  };

  const handleRetry = () => {
    setSubmitted(false);
    setSelectedId(null);
  };

  return (
    <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SimoOwl mood={mood} size={42} />
          <div>
            <span className="badge badge--predict">
              {isAr ? 'سؤال توقّع مع سيمو' : 'Simo Predict Checkpoint'}
            </span>
            <h4 style={{ margin: '4px 0 0', fontSize: '0.95rem' }}>
              {isAr ? checkpoint.questionAr : checkpoint.questionEn}
            </h4>
          </div>
        </div>
        {checkpoint.codeSnippet && (
          <bdi dir="ltr" className="code-token code-token--brand">
            {checkpoint.codeSnippet}
          </bdi>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {checkpoint.options.map((opt) => {
          const active = selectedId === opt.id;
          const showPass = submitted && opt.id === checkpoint.correctId;
          const showFail = submitted && active && opt.id !== checkpoint.correctId;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={submitted && isCorrect}
              onClick={() => {
                setSelectedId(opt.id);
                if (submitted) setSubmitted(false);
              }}
              className="btn"
              style={{
                justifyContent: 'space-between',
                width: '100%',
                textAlign: 'start',
                background: showPass
                  ? 'var(--state-push-soft)'
                  : showFail
                  ? 'var(--state-error-soft)'
                  : active
                  ? 'var(--brand-primary-soft)'
                  : 'var(--bg-surface)',
                borderColor: showPass
                  ? 'var(--state-push)'
                  : showFail
                  ? 'var(--state-error)'
                  : active
                  ? 'var(--brand-primary)'
                  : 'var(--border-default)',
                color: 'var(--ink-primary)',
                boxShadow: 'none',
              }}
            >
              <span>{isAr ? opt.labelAr : opt.labelEn}</span>
              {showPass && <CheckCircle2 size={16} style={{ color: 'var(--state-push)' }} />}
              {showFail && <XCircle size={16} style={{ color: 'var(--state-error)' }} />}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn--sm btn--signal"
            disabled={!selectedId || (submitted && isCorrect)}
            onClick={handleVerify}
          >
            {isAr ? 'تحقق من إجابتي' : 'Verify Answer'}
          </button>
          {isWrong && (
            <button type="button" className="btn btn--sm" onClick={handleRetry}>
              {isAr ? 'أعد المحاولة' : 'Try Again'}
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn--sm btn--subtle"
          disabled={hintLevel >= hints.length}
          onClick={() => setHintLevel((prev) => Math.min(hints.length, prev + 1))}
        >
          <Lightbulb size={14} style={{ color: 'var(--state-predict)' }} />
          <span>
            {hintLevel === 0
              ? isAr
                ? 'تلميح من سيمو (1/3)'
                : 'Simo Hint (1/3)'
              : hintLevel < hints.length
              ? isAr
                ? `تلميح إضافي (${hintLevel}/${hints.length})`
                : `Next hint (${hintLevel}/${hints.length})`
              : isAr
              ? 'تم عرض كل التلميحات'
              : 'All hints shown'}
          </span>
        </button>
      </div>

      {hintLevel > 0 && (
        <div className="alert-box alert-box--warning" style={{ flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.8rem' }}>
            <HelpCircle size={14} />
            <span>
              {isAr ? `تلميح ${hintLevel} من 3` : `Hint ${hintLevel} of 3`}
            </span>
          </div>
          {hints.slice(0, hintLevel).map((h, i) => (
            <div key={i} style={{ fontSize: '0.82rem' }}>
              {i + 1}. {h}
            </div>
          ))}
        </div>
      )}

      {submitted && (
        <div className={`alert-box ${isCorrect ? 'alert-box--success' : 'alert-box--error'}`}>
          {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          <div>
            <strong>
              {isCorrect
                ? isAr
                  ? 'ممتاز! توقّع صحيح'
                  : 'Spot-on!'
                : isAr
                ? 'ليست هذه النتيجة — راجع السبب:'
                : 'Not quite — inspect the rule:'}
            </strong>
            <div style={{ fontSize: '0.83rem', marginTop: 2 }}>
              {isCorrect
                ? isAr
                  ? checkpoint.explainAr
                  : checkpoint.explainEn
                : isAr
                ? `تصنيف المحرك: ${checkpoint.mistakeTag}. استخدم تلميح سيمو ثم أعد المحاولة.`
                : `Engine diagnosis: ${checkpoint.mistakeTag}. Use a hint and retry.`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
