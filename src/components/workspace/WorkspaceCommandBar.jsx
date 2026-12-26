import { useState } from 'react';
import { ChevronDown, ChevronUp, Play, StepForward, Terminal } from 'lucide-react';
import { parseWorkspaceCommands } from '../../engine/workspaceMemory';

const PRESETS = {
  stack: [
    {
      id: 'grow',
      ar: 'توسيع 2× في الرام',
      en: 'Trigger 2× Resize',
      script: 'push 30; push 40; push 50',
    },
    {
      id: 'gc',
      ar: 'حذف كسول + GC',
      en: 'Lazy Pop + GC',
      script: 'push 77; pop; clear_loitering',
    },
    {
      id: 'reorder',
      ar: 'تبديل وعكس',
      en: 'Swap & Reverse',
      script: 'push 35; swap; reverse',
    },
  ],
  queue: [
    {
      id: 'wrap',
      ar: 'التفاف دائري',
      en: 'Circular Wrap',
      script: 'enqueue 36; dequeue; enqueue 48; enqueue 60',
    },
    {
      id: 'inspect',
      ar: 'قراءة وحذف + GC',
      en: 'Front + Dequeue + GC',
      script: 'front; dequeue; clear_loitering',
    },
  ],
  array: [
    {
      id: 'mutate',
      ar: 'تعديل وتبديل',
      en: 'Set, Swap, Reverse',
      script: 'set 0 50; swap 0 2; reverse',
    },
    {
      id: 'shift',
      ar: 'إدراج وحذف',
      en: 'Insert & Delete',
      script: 'insert 1 99; delete 3',
    },
  ],
};

/**
 * Compact command script runner allowing flexible multi-step experiments
 * in Stack, Queue, and Array workstation modes.
 */
export function WorkspaceCommandBar({
  placedType = 'stack',
  lang = 'ar',
  isRunning = false,
  onRunCommands,
  collapsible = false,
  defaultOpen = true,
}) {
  const isAr = lang === 'ar';
  const [script, setScript] = useState('');
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(collapsible ? defaultOpen : true);

  const cmdMode = ['linear-search', 'binary-search', 'compare-search'].includes(placedType)
    ? 'array'
    : placedType;
  const presets = PRESETS[cmdMode];
  if (!presets) return null;

  const placeholder =
    cmdMode === 'stack'
      ? 'push 30; push 40; pop; gc'
      : cmdMode === 'queue'
      ? 'enqueue 36; front; dequeue; gc'
      : 'set 0 50; swap 0 2; reverse';

  const handleRun = (animated) => {
    const parsed = parseWorkspaceCommands(script, cmdMode);
    if (!parsed.ok) {
      setError(isAr ? parsed.errorAr : parsed.errorEn);
      return;
    }
    setError(null);
    onRunCommands?.(parsed.commands, { animated });
  };

  return (
    <div className={`ws-cmd-box ${collapsible ? 'is-collapsible' : ''} ${isOpen ? 'is-open' : 'is-collapsed'}`}>
      {collapsible ? (
        <button
          type="button"
          className="ws-cmd-toggle"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((v) => !v)}
        >
          <span className="ws-cmd-toggle-label">
            <Terminal size={13} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <strong>{isAr ? 'تسلسل الأوامر الحر' : 'Command Script'}</strong>
            <span className="badge badge--mono ws-disclosure-badge">{presets.length}</span>
          </span>
          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Terminal size={13} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.8rem' }}>
              {isAr ? 'تسلسل الأوامر الحر' : 'Command Script'}
            </strong>
          </div>
          <span style={{ fontSize: '0.69rem', color: 'var(--ink-muted)' }}>
            {isAr ? 'افصل الأوامر بـ ; أو سطر جديد' : 'Separate with ; or newline'}
          </span>
        </div>
      )}

      {isOpen && (
        <div className={collapsible ? 'ws-cmd-body' : 'ws-cmd-body--inline'}>
          {collapsible && (
            <span className="ws-ctrl-hint">
              {isAr ? 'افصل الأوامر بـ ; أو سطر جديد' : 'Separate with ; or newline'}
            </span>
          )}

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                className="chip-btn"
                style={{ padding: '2px 8px', fontSize: '0.7rem' }}
                onClick={() => {
                  setScript(p.script);
                  setError(null);
                }}
              >
                {isAr ? p.ar : p.en}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            dir="ltr"
            className="input-field input-field--mono ws-cmd-input"
            value={script}
            onChange={(e) => {
              setScript(e.target.value);
              if (error) setError(null);
            }}
            placeholder={placeholder}
          />

          {error && (
            <div className="alert-box alert-box--error" style={{ padding: '6px 9px', fontSize: '0.74rem' }}>
              <span>{error}</span>
            </div>
          )}

          <div className="ws-btn-grid-2">
            <button
              type="button"
              className="btn btn--sm btn--primary"
              disabled={isRunning || !script.trim()}
              onClick={() => handleRun(true)}
            >
              <StepForward size={13} />
              <span>{isAr ? 'خطوة بخطوة' : 'Step Run'}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              disabled={isRunning || !script.trim()}
              onClick={() => handleRun(false)}
            >
              <Play size={12} />
              <span>{isAr ? 'تنفيذ الكل' : 'Run All'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
