import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, XCircle } from 'lucide-react';
import { BALANCED_BRACKETS_TASK } from '../tasks/balancedBrackets';
import { CodeToken } from './ui/CodeToken';

function formatBool(val) {
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (val === null || val === undefined) return 'None';
  return String(val);
}

export function CodeTask({
  inputValue,
  onChangeInput,
  singleEvaluation,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const [showExamples, setShowExamples] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: '0.98rem' }}>
            {isAr ? 'تحدي توازن الأقواس' : 'Balanced Brackets Challenge'}
          </h3>
          <CodeToken tone="brand">solve(text)</CodeToken>
        </div>

        <button
          type="button"
          className="disclosure-toggle"
          onClick={() => setShowExamples((v) => !v)}
        >
          <span>{isAr ? 'التفاصيل والأمثلة' : 'Brief & Samples'}</span>
          {showExamples ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {showExamples && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '8px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            {isAr
              ? BALANCED_BRACKETS_TASK.descriptionAr
              : 'Write Python solve(text) using push(), pop(), peek(), and is_empty().'}
          </p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} dir="ltr">
            {BALANCED_BRACKETS_TASK.examples.map((ex) => (
              <button
                key={ex.input}
                type="button"
                className={`chip-btn ${inputValue === ex.input ? 'is-active' : ''}`}
                onClick={() => onChangeInput(ex.input)}
              >
                <code style={{ fontWeight: 700 }}>{ex.input || '""'}</code>
                <span>→</span>
                <span
                  style={{
                    fontWeight: 700,
                    color: ex.output === 'True' ? 'var(--state-push)' : 'var(--state-error)',
                  }}
                >
                  {ex.output}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <label htmlFor="challenge-input" style={{ fontSize: '0.8rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
          {isAr ? 'المدخل:' : 'Input:'}
        </label>
        <input
          id="challenge-input"
          type="text"
          className="input-field input-field--mono"
          value={inputValue}
          onChange={(e) => onChangeInput(e.target.value)}
          placeholder="{[()()]}"
        />
      </div>

      {singleEvaluation && (
        <div className={`alert-box ${singleEvaluation.passed ? 'alert-box--success' : 'alert-box--error'}`}>
          {singleEvaluation.passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          <div style={{ flex: 1 }}>
            <strong>
              {singleEvaluation.passed
                ? isAr
                  ? 'نجح الاختبار!'
                  : 'Passed!'
                : isAr
                ? 'لم ينجح الاختبار'
                : 'Failed'}
            </strong>{' '}
            <span dir="ltr" className="font-mono" style={{ fontSize: '0.75rem' }}>
              Expected {formatBool(singleEvaluation.expected)} • Got {formatBool(singleEvaluation.actual)}
            </span>
            {singleEvaluation.passed && !singleEvaluation.demonstratedStack && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, fontSize: '0.77rem', color: 'var(--state-predict)' }}>
                <ShieldAlert size={13} />
                <span>
                  {isAr ? 'النتيجة صحيحة لكن لم تُستخدم عمليات push/pop.' : 'Stack push/pop was not used.'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
