import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  PanelBottomClose,
  Send,
  Terminal,
  Trash2,
} from 'lucide-react';

function formatTerminalStatus(status, isAr) {
  switch (status) {
    case 'idle':
      return isAr ? 'جاهز' : 'Idle';
    case 'starting':
      return isAr ? 'جاري البدء' : 'Starting';
    case 'running':
      return isAr ? 'قيد التشغيل' : 'Running';
    case 'completed':
      return isAr ? 'مكتمل' : 'Done';
    case 'failed':
      return isAr ? 'خطأ' : 'Failed';
    case 'timed_out':
      return isAr ? 'انتهى الوقت' : 'Timed Out';
    case 'stopped':
      return isAr ? 'متوقف' : 'Stopped';
    case 'error':
      return isAr ? 'خطأ' : 'Error';
    default:
      return String(status || '');
  }
}

export function IdeTerminalPanel({
  lang = 'ar',
  stdout = '',
  stderr = '',
  status = 'idle',
  exitCode = null,
  durationMs = null,
  startupMs = null,
  runtimeMode = 'unavailable',
  isRunning = false,
  supportsLiveStdin = false,
  stdinDraft = '',
  onStdinDraftChange,
  onSendLiveStdin,
  onSendEof,
  onClear = null,
  hasInputCall = false,
  onToggleCollapse = null,
}) {
  const isAr = lang === 'ar';
  const [liveLine, setLiveLine] = useState('');
  const [stdinOpen, setStdinOpen] = useState(() => Boolean(hasInputCall || stdinDraft.trim()));
  const stdinLineCount = stdinDraft.trim() ? stdinDraft.trim().split('\n').length : 0;

  const handleSendLine = (e) => {
    e.preventDefault();
    if (!isRunning || !supportsLiveStdin) return;
    onSendLiveStdin?.(`${liveLine}\n`);
    setLiveLine('');
  };

  const runtimeTitle =
    runtimeMode === 'runsc' || runtimeMode === 'runc-dev-non-production'
      ? isAr
        ? 'بيئة تشغيل سحابية معزولة'
        : 'Isolated Cloud Runtime'
      : runtimeMode === 'pyodide-fallback'
      ? isAr
        ? 'تشغيل بايثون داخل المتصفح'
        : 'In-Browser Python Runtime'
      : isAr
      ? 'غير متصل'
      : 'Offline';

  return (
    <div className="ide-terminal-panel">
      <div className="ide-terminal-header" title={runtimeTitle}>
        <div className="ide-terminal-header-group">
          <Terminal size={14} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
          <span>{isAr ? 'الطرفية' : 'Terminal'}</span>
        </div>

        <div className="ide-terminal-header-group">
          <span
            className={`badge badge--mono ${
              status === 'running'
                ? 'badge--predict'
                : exitCode === 0
                ? 'badge--push'
                : exitCode !== null
                ? 'badge--error'
                : ''
            }`}
          >
            {formatTerminalStatus(status, isAr)}
            {exitCode !== null ? ` • exit ${exitCode}` : ''}
          </span>
          {Number.isFinite(durationMs) && (
            <span className="badge badge--mono">{durationMs}ms</span>
          )}
          {Number.isFinite(startupMs) && (
            <span className="badge badge--mono">start {startupMs}ms</span>
          )}
          {onClear && (
            <button
              type="button"
              className="btn btn--sm btn--icon btn--ghost ide-terminal-icon-btn"
              disabled={!stdout && !stderr}
              onClick={onClear}
              title={isAr ? 'مسح المخرجات' : 'Clear output'}
              aria-label={isAr ? 'مسح المخرجات' : 'Clear output'}
            >
              <Trash2 size={13} />
            </button>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              className="btn btn--sm btn--icon btn--ghost ide-terminal-icon-btn"
              onClick={onToggleCollapse}
              title={isAr ? 'إخفاء الطرفية' : 'Hide Terminal'}
              aria-label={isAr ? 'إخفاء الطرفية' : 'Hide Terminal'}
            >
              <PanelBottomClose size={14} />
            </button>
          )}
        </div>
      </div>

      <pre dir="ltr" className="font-mono ide-terminal-output">
        {!stdout && !stderr ? (
          <span className="ide-terminal-empty" dir={isAr ? 'rtl' : 'ltr'}>
            {isAr ? 'اضغط «تشغيل» لعرض المخرجات هنا...' : 'Click Run to see program output here...'}
          </span>
        ) : (
          <>
            {stdout}
            {stderr && (
              <span style={{ color: 'var(--state-error)' }}>
                {stdout && !stdout.endsWith('\n') ? '\n' : ''}
                {stderr}
              </span>
            )}
          </>
        )}
      </pre>

      {supportsLiveStdin && isRunning ? (
        <form
          onSubmit={handleSendLine}
          style={{
            display: 'flex',
            gap: 6,
            padding: 8,
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
          }}
        >
          <input
            type="text"
            dir="ltr"
            className="input-field input-field--mono"
            style={{ minHeight: 40, flex: 1, minWidth: 0 }}
            value={liveLine}
            onChange={(e) => setLiveLine(e.target.value)}
            placeholder={isAr ? 'أدخل سطراً للبرنامج...' : 'Send line to stdin...'}
          />
          <button type="submit" className="btn btn--sm btn--primary" style={{ minHeight: 40 }}>
            <Send size={14} />
          </button>
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            style={{ minHeight: 40 }}
            onClick={onSendEof}
            title="Send EOF"
          >
            EOF
          </button>
        </form>
      ) : (
        <div className="ide-stdin-section">
          <button
            type="button"
            className="ide-stdin-toggle"
            aria-expanded={stdinOpen}
            onClick={() => setStdinOpen((v) => !v)}
          >
            <span className="ide-stdin-toggle-label">
              <CornerDownLeft size={12} />
              <span>{isAr ? 'مدخلات stdin' : 'stdin input'}</span>
              {stdinLineCount > 0 && (
                <span className="badge badge--mono ws-disclosure-badge" dir="ltr">
                  {stdinLineCount}
                </span>
              )}
            </span>
            {stdinOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {stdinOpen && (
            <div className="ide-stdin-body">
              <label htmlFor="ide-stdin-prefill" className="ws-ctrl-hint">
                {isAr ? (
                  <>
                    أدخل كل قيمة لـ <bdi dir="ltr" className="font-mono">input()</bdi> في سطر منفصل
                  </>
                ) : (
                  'One line per input() call'
                )}
              </label>
              <textarea
                id="ide-stdin-prefill"
                dir="ltr"
                rows={2}
                className="input-field input-field--mono"
                style={{ resize: 'vertical', minHeight: 44, fontSize: '0.78rem' }}
                value={stdinDraft}
                onChange={(e) => onStdinDraftChange?.(e.target.value)}
                placeholder={'Alice\n42'}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
