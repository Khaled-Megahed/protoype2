import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Terminal,
} from 'lucide-react';
import { SimoLoader } from './ui/SimoLoader';
import { formatPythonValue } from '../utils/formatters';

export function ConsoleOutput({
  executionResult,
  singleEvaluation,
  submissionReport,
  activeInputLabel,
  onInspectTestResult,
  isRunning,
  isSubmitting,
  activeMode = 'walkthrough',
  track = 'stack',
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const isQueue = track === 'queue' || submissionReport?.usedQueueInSuite !== undefined;
  const isLs = track === 'linear-search' || submissionReport?.usedLinearSearchInSuite !== undefined;
  const isBs = track === 'binary-search' || submissionReport?.usedBinarySearchInSuite !== undefined;
  const [userTab, setUserTab] = useState('console');
  const [prevReport, setPrevReport] = useState(null);

  if (submissionReport !== prevReport) {
    setPrevReport(submissionReport);
    if (submissionReport) {
      setUserTab('tests');
    }
  }

  const diagnostics =
    submissionReport?.summaryDiagnostics?.length > 0
      ? submissionReport.summaryDiagnostics
      : singleEvaluation?.diagnostics || [];

  const activeTab =
    userTab === 'tests' && !submissionReport
      ? 'console'
      : userTab === 'diagnostics' && diagnostics.length === 0
      ? 'console'
      : userTab;

  const hasOutput =
    Boolean(executionResult?.stdout) ||
    Boolean(executionResult?.stderr) ||
    Boolean(executionResult?.error) ||
    executionResult?.ok;

  return (
    <div className="ide-dock">
      <div className="ide-dock-tabs">
        <div className="ide-dock-tab-list" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'console'}
            className={`ide-dock-tab ${activeTab === 'console' ? 'is-active' : ''}`}
            onClick={() => setUserTab('console')}
          >
            <Terminal size={13} />
            <span>{isAr ? 'المخرجات (Console)' : 'Console'}</span>
          </button>

          {activeMode === 'challenge' && submissionReport && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tests'}
              className={`ide-dock-tab ${activeTab === 'tests' ? 'is-active' : ''}`}
              onClick={() => setUserTab('tests')}
            >
              <span>
                {isAr ? 'الاختبارات' : 'Test Suite'} ({submissionReport.passedCount}/
                {submissionReport.totalCount})
              </span>
            </button>
          )}

          {diagnostics.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'diagnostics'}
              className={`ide-dock-tab ${activeTab === 'diagnostics' ? 'is-active' : ''}`}
              onClick={() => setUserTab('diagnostics')}
            >
              <AlertTriangle size={13} style={{ color: 'var(--accent-signal)' }} />
              <span>
                {isAr ? 'تشخيص القواعد' : 'Rule Diagnostics'} ({diagnostics.length})
              </span>
            </button>
          )}
        </div>

        {executionResult && !isRunning && !isSubmitting && (
          <div>
            {executionResult.ok ? (
              <span className="badge badge--mono badge--push">
                <CheckCircle2 size={12} />
                Return: {formatPythonValue(executionResult.result)}
              </span>
            ) : (
              <span className="badge badge--mono badge--error">
                <AlertOctagon size={12} />
                {executionResult.timedOut ? 'Timeout' : executionResult.errorType || 'Error'}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="ide-dock-content">
        {activeTab === 'console' && (
          <div dir="ltr" className="font-mono" style={{ fontSize: '0.79rem' }}>
            {(isRunning || isSubmitting) && (
              <SimoLoader
                variant="inline"
                lang={lang}
                label={
                  isSubmitting
                    ? isAr
                      ? 'جاري تشغيل الاختبارات...'
                      : 'Running automated test cases...'
                    : isAr
                    ? 'جاري تشغيل كود Python...'
                    : 'Running Python code...'
                }
              />
            )}

            {!isRunning && !isSubmitting && !hasOutput && (
              <span style={{ color: 'var(--ink-muted)' }}>
                {isAr
                  ? isLs
                    ? 'اضغط "تشغيل" لعرض المخرجات وتتبع حركة المؤشر i خطوة بخطوة.'
                    : isBs
                    ? 'اضغط "تشغيل" لعرض المخرجات وتتبع حركة low / mid / high.'
                    : isQueue
                    ? 'اضغط "تشغيل" لعرض المخرجات وتتبع عمليات الطابور.'
                    : 'اضغط "تشغيل" لعرض المخرجات وتتبع عمليات المكدس.'
                  : 'Click "Run" to execute Python and inspect print output here.'}
              </span>
            )}

            {!isRunning && !isSubmitting && executionResult?.stdout && (
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                {executionResult.stdout}
              </pre>
            )}

            {!isRunning &&
              !isSubmitting &&
              executionResult?.ok &&
              !executionResult?.stdout &&
              !executionResult?.stderr && (
                <span style={{ color: 'var(--ink-muted)' }} dir={isAr ? 'rtl' : 'ltr'}>
                  {isAr
                    ? 'تم التنفيذ بنجاح دون مخرجات طباعة. القيمة المُعادة: '
                    : 'Execution succeeded (no stdout). Returned: '}
                  <bdi dir="ltr">{formatPythonValue(executionResult.result)}</bdi>
                </span>
              )}

            {!isRunning && !isSubmitting && executionResult?.stderr && (
              <pre style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', color: 'var(--state-error)' }}>
                {executionResult.stderr}
              </pre>
            )}

            {!isRunning && !isSubmitting && executionResult?.error && (
              <div className="alert-box alert-box--error" style={{ marginTop: 6, flexDirection: 'column', gap: 4 }}>
                <strong>{executionResult.error}</strong>
                {executionResult.traceback && (
                  <pre style={{ margin: 0, fontSize: '0.72rem', whiteSpace: 'pre-wrap' }}>
                    {executionResult.traceback}
                  </pre>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'tests' && submissionReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                {submissionReport.methodMessageAr}
              </span>
              <span className={`badge ${submissionReport.usedStackInSuite ? 'badge--push' : 'badge--predict'}`}>
                {submissionReport.usedStackInSuite
                  ? isAr
                    ? isLs
                      ? 'استخدم البحث الخطي O(n)'
                      : isBs
                      ? 'استخدم البحث الثنائي O(log n)'
                      : isQueue
                      ? 'استخدم الطابور'
                      : 'استخدم المكدس'
                    : isLs
                    ? 'Linear Scan Verified'
                    : isBs
                    ? 'O(log n) Verified'
                    : isQueue
                    ? 'Queue Used'
                    : 'Stack Used'
                  : isAr
                  ? isLs
                    ? 'لم يُستخدم البحث الخطي'
                    : isBs
                    ? 'لم يُستخدم البحث الثنائي'
                    : isQueue
                    ? 'لم يُستخدم الطابور'
                    : 'لم يُستخدم المكدس'
                  : isLs
                  ? 'No Sequential Scan'
                  : isBs
                  ? 'No O(log n) Halving'
                  : isQueue
                  ? 'No Queue Ops'
                  : 'No Stack Ops'}
              </span>
            </div>

            <div className="test-grid">
              {submissionReport.results.map((res, index) => {
                const isInspected = activeInputLabel === res.input;
                return (
                  <div
                    key={res.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      padding: '6px 9px',
                      borderRadius: 'var(--radius-xs)',
                      border: `1px solid ${
                        isInspected ? 'var(--brand-primary)' : 'var(--border-subtle)'
                      }`,
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <div dir="ltr" className="font-mono" style={{ fontSize: '0.74rem' }}>
                      <strong>#{index + 1}</strong> {res.input === '' ? '""' : res.input} →{' '}
                      {res.error ? 'Err' : formatPythonValue(res.actual)}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span className={`badge ${res.passed ? 'badge--push' : 'badge--error'}`}>
                        {res.passed ? 'Pass' : 'Fail'}
                      </span>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                        onClick={() => onInspectTestResult(res)}
                      >
                        <Eye size={12} />
                        <span>{isAr ? 'تتبع' : 'Trace'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'diagnostics' && diagnostics.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {diagnostics.map((d) => (
              <div key={d.code} className="alert-box alert-box--warning">
                <AlertTriangle size={15} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{d.titleAr}</strong>
                    <span className="badge badge--mono">{d.code}</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', marginTop: 2 }}>{d.detailAr}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
