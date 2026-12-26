import { AlertCircle, BookOpenCheck, Code2 } from 'lucide-react';
import { buildExplanation } from '../engine/stepExplanation';
import { SimoOwl } from './brand/SimoOwl';

export function StepExplanation({
  currentEvent = null,
  hasExecuted = false,
  lang = 'ar',
  componentType = 'stack',
}) {
  const info = buildExplanation(currentEvent, hasExecuted, lang, componentType);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`alert-box alert-box--${info.tone}`}
      style={{ flexDirection: 'column', gap: 6 }}
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SimoOwl mood={info.mood} size={28} />
          {info.tone === 'error' ? (
            <AlertCircle size={15} style={{ color: 'var(--state-error)' }} />
          ) : (
            <BookOpenCheck size={15} style={{ color: 'var(--brand-primary)' }} />
          )}
          <strong dir="auto" style={{ fontSize: '0.86rem' }}>{info.title}</strong>
        </div>

        {currentEvent && typeof currentEvent.sourceLine === 'number' && (
          <span className="badge badge--mono badge--brand">
            <Code2 size={12} />
            line {currentEvent.sourceLine}
          </span>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
        {info.body}
      </p>

      {info.tone === 'error' && info.stackStr && (
        <div dir="ltr" className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          Return: {info.resultText} • State: {info.stackStr}
        </div>
      )}
    </div>
  );
}
