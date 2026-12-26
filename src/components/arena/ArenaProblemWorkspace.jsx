import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Lightbulb,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CodeEditor } from '../CodeEditor';
import { DifficultySignal } from '../ui/DifficultySignal';
import { runPython } from '../../ide/pythonRunner';
import { getArenaLessonLabel, getArenaTopicLabel } from './arenaTopics';

function verdictBadgeClass(verdict) {
  if (verdict === 'AC') return 'badge--push';
  if (verdict === 'WA' || verdict === 'RE' || verdict === 'MLE') return 'badge--error';
  if (verdict === 'TLE' || verdict === 'IE') return 'badge--predict';
  return 'badge--neutral';
}

function verdictLabel(verdict, isAr) {
  switch (verdict) {
    case 'AC':
      return isAr ? 'مقبول (AC)' : 'Accepted (AC)';
    case 'WA':
      return isAr ? 'إجابة خاطئة (WA)' : 'Wrong Answer (WA)';
    case 'RE':
      return isAr ? 'خطأ تشغيل (RE)' : 'Runtime Error (RE)';
    case 'TLE':
      return isAr ? 'تجاوز الوقت (TLE)' : 'Time Limit Exceeded (TLE)';
    case 'MLE':
      return isAr ? 'تجاوز الذاكرة (MLE)' : 'Memory Limit Exceeded (MLE)';
    case 'IE':
      return isAr ? 'خطأ داخلي غير محسوب (IE)' : 'Internal Error — Non-Penalizing (IE)';
    default:
      return String(verdict || 'UNKNOWN');
  }
}

const LANGUAGE_LABELS = {
  python: 'Python 3',
};

function isCompactWorkspace() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(max-width: 1023px)').matches);
}

export function ArenaProblemWorkspace({
  problem,
  lang = 'ar',
  theme = 'light',
  onOpenAuth = null,
  onOpenLesson,
  onBack,
  onSubmissionRecorded,
}) {
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const supportedLanguages = problem?.languageSupport?.length ? problem.languageSupport : ['python'];

  const [language, setLanguage] = useState(supportedLanguages[0]);
  const [code, setCode] = useState(problem?.starterCode || '');
  const [tab, setTab] = useState('statement'); // 'statement' | 'hints' | 'editorial' | 'submissions'
  const [sampleResults, setSampleResults] = useState(null);
  const [runningSamples, setRunningSamples] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [verdictResult, setVerdictResult] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [submitAuthRequired, setSubmitAuthRequired] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [editorial, setEditorial] = useState(null);
  const [editorialLocked, setEditorialLocked] = useState(false);
  const [editorialAuthRequired, setEditorialAuthRequired] = useState(false);
  const [hintsRevealed, setHintsRevealed] = useState(false);
  const [mobilePane, setMobilePane] = useState('editor'); // 'problem' | 'editor' | 'results'
  const [layoutTick, setLayoutTick] = useState(0);

  const selectMobilePane = (nextPane) => {
    setMobilePane(nextPane);
    if (nextPane === 'editor') setLayoutTick((n) => n + 1);
  };

  const handlePaneTabKeyDown = (e) => {
    const order = ['problem', 'editor', 'results'];
    const idx = order.indexOf(mobilePane);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = (e.key === 'ArrowRight' ? 1 : -1) * (isAr ? -1 : 1);
      const next = order[(idx + delta + order.length) % order.length];
      selectMobilePane(next);
    }
  };

  const handleResetCode = () => {
    setCode(problem?.starterCode || '');
    setSampleResults(null);
    setVerdictResult(null);
    setSubmitError('');
    setSubmitAuthRequired(false);
  };

  const handleRevealHints = async () => {
    setHintsRevealed(true);
    try {
      await fetch('/api/arena/hint-used', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: problem.slug }),
      });
    } catch {
      // Non-fatal
    }
  };

  useEffect(() => {
    if (tab !== 'submissions' || !problem?.slug) return undefined;
    let cancelled = false;
    fetch(`/api/arena/submissions?slug=${encodeURIComponent(problem.slug)}`, {
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d?.submissions)) setSubmissions(d.submissions);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab, problem?.slug]);

  const fetchEditorial = async (unlock = false) => {
    if (!problem?.slug) return;
    const url = `/api/arena/editorial?slug=${encodeURIComponent(problem.slug)}${unlock ? '&unlock=1' : ''}`;
    try {
      const res = await fetch(url, { credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setEditorial(data);
        setEditorialLocked(false);
        setEditorialAuthRequired(false);
      } else if (res.status === 401) {
        setEditorialAuthRequired(true);
        setEditorialLocked(false);
      } else if (res.status === 403) {
        setEditorialLocked(true);
      }
    } catch {
      // Ignore transient error
    }
  };

  useEffect(() => {
    if (tab !== 'editorial' || !problem?.slug) return undefined;
    let cancelled = false;
    fetch(`/api/arena/editorial?slug=${encodeURIComponent(problem.slug)}`, {
      credentials: 'include',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && data) {
          setEditorial(data);
          setEditorialLocked(false);
          setEditorialAuthRequired(false);
        } else if (res.status === 401) {
          setEditorialAuthRequired(true);
          setEditorialLocked(false);
        } else if (res.status === 403) {
          setEditorialLocked(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab, problem?.slug]);

  const handleRunSamples = async () => {
    setRunningSamples(true);
    setSampleResults(null);
    const out = [];
    for (const tc of problem.publicSampleTests || []) {
      const res = await runPython({
        setup: '',
        code,
        input: tc.input,
        requireSolve: true,
        timeoutMs: Math.min(5000, problem.timeLimitMs || 2000),
      });
      const expectedJson = JSON.stringify(tc.expected);
      const actualJson = res.ok ? JSON.stringify(res.result) : null;
      out.push({
        id: tc.id,
        expected: tc.expected,
        actual: res.ok ? res.result : null,
        error: res.ok ? null : res.error || 'Runtime Error',
        passed: Boolean(res.ok && actualJson === expectedJson),
      });
    }
    setSampleResults(out);
    setRunningSamples(false);
    if (isCompactWorkspace()) setMobilePane('results');
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setVerdictResult(null);
    setSubmitError('');
    setSubmitAuthRequired(false);
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      const res = await fetch('/api/arena/submit', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          slug: problem.slug,
          sourceCode: code,
          language,
          idempotencyKey,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.submission) {
        setVerdictResult({
          submission: data.submission,
          quota: data.quota || null,
        });
        setSubmissions((prev) => [data.submission, ...prev.filter((s) => s.id !== data.submission.id)]);
        setEditorialLocked(false);
        setEditorialAuthRequired(false);
        onSubmissionRecorded?.(data.submission, data.stats || null);
      } else if (res.status === 401) {
        setSubmitAuthRequired(true);
        setSubmitError(
          isAr
            ? 'يرجى تسجيل الدخول لإرسال الحل وتقييمه على الاختبارات المخفية.'
            : 'Please sign in to submit your solution for hidden-test evaluation.'
        );
      } else {
        setSubmitError(data?.error?.message || (isAr ? 'تعذّر إرسال الحل.' : 'Failed to submit solution.'));
      }
      if (isCompactWorkspace()) setMobilePane('results');
    } finally {
      setSubmitting(false);
    }
  };

  const samplePassCount = sampleResults ? sampleResults.filter((r) => r.passed).length : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      {/* Unified Compact Workspace Top Bar (No raw internal enums) */}
      <div className="arena-ws-topbar">
        <div className="arena-ws-topbar-start">
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            style={{ minHeight: 40, flexShrink: 0 }}
            onClick={onBack}
          >
            <BackIcon size={14} />
            <span>{isAr ? 'كل التحديات' : 'Problems'}</span>
          </button>

          <h1 className="arena-ws-title">
            {isAr ? problem.titleAr : problem.titleEn}
          </h1>
        </div>

        <div className="arena-ws-topbar-end">
          <DifficultySignal difficulty={problem.difficulty} lang={lang} />
          {(problem.prerequisiteLessonIds || []).map((lessonId) => (
            <button
              key={lessonId}
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={() => onOpenLesson?.(lessonId)}
            >
              <BookOpen size={14} />
              <span>{getArenaLessonLabel(lessonId, isAr)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tablet / Mobile Adaptive 3-Pane Switcher */}
      <div
        className="workspace-pane-tabs"
        role="tablist"
        aria-label={isAr ? 'أقسام ساحة التحدي' : 'Problem workspace panes'}
        onKeyDown={handlePaneTabKeyDown}
      >
        {[
          { id: 'problem', ar: 'الوصف', en: 'Problem' },
          { id: 'editor', ar: 'المحرر', en: 'Editor' },
          { id: 'results', ar: 'النتائج', en: 'Results' },
        ].map((pane) => {
          const active = mobilePane === pane.id;
          const badge =
            pane.id === 'results' && verdictResult?.submission
              ? verdictResult.submission.verdict
              : pane.id === 'results' && sampleResults
              ? `${samplePassCount}/${sampleResults.length}`
              : null;
          return (
            <button
              key={pane.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`btn btn--sm ${active ? 'btn--primary' : 'btn--subtle'}`}
              style={{ minHeight: 40 }}
              onClick={() => selectMobilePane(pane.id)}
            >
              <span>{isAr ? pane.ar : pane.en}</span>
              {badge && (
                <span className="badge badge--mono" style={{ fontSize: '0.68rem' }}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="arena-split-grid">
        {/* Reading Pane — Starts Cleanly with Inner Tabs */}
        <div
          className={`panel ${mobilePane !== 'problem' ? 'is-pane-hidden' : ''}`}
          style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, minWidth: 0 }}
        >
          <div className="ref-seg-tabs arena-inner-tabs" role="tablist">
            {[
              { id: 'statement', ar: 'الوصف', en: 'Statement' },
              { id: 'hints', ar: 'تلميحات', en: 'Hints' },
              { id: 'editorial', ar: 'الشرح', en: 'Editorial' },
              { id: 'submissions', ar: 'محاولاتي', en: 'Submissions' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`ref-seg-tab ${tab === t.id ? 'is-active' : ''}`}
                style={{ minHeight: 40 }}
                onClick={() => setTab(t.id)}
              >
                <span className="ref-seg-tab-label">{isAr ? t.ar : t.en}</span>
              </button>
            ))}
          </div>

          {tab === 'statement' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="badge badge--mono" dir="ltr">
                  {problem.ioContract}
                </span>
                {(problem.topics || []).map((t) => (
                  <span key={t} className="arena-topic-chip">
                    {getArenaTopicLabel(t, isAr)}
                  </span>
                ))}
              </div>

              <p style={{ margin: 0, lineHeight: 1.75, color: 'var(--ink-primary)' }}>
                {isAr ? problem.statementAr : problem.statementEn}
              </p>

              <div>
                <strong style={{ fontSize: '0.84rem' }}>{isAr ? 'أمثلة:' : 'Examples:'}</strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
                  {(problem.examples || []).map((ex, i) => (
                    <div key={i} className="arena-example-card">
                      <div className="font-mono" dir="ltr">
                        <strong>{isAr ? 'In:' : 'Input:'}</strong> {JSON.stringify(ex.input)}
                      </div>
                      <div className="font-mono" dir="ltr">
                        <strong>{isAr ? 'Out:' : 'Output:'}</strong> {JSON.stringify(ex.output)}
                      </div>
                      {(ex.explanationAr || ex.explanationEn) && (
                        <div style={{ marginTop: 3, color: 'var(--ink-secondary)', fontSize: '0.79rem' }}>
                          {isAr ? ex.explanationAr : ex.explanationEn}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <strong style={{ fontSize: '0.84rem' }}>{isAr ? 'القيود:' : 'Constraints:'}</strong>
                <ul style={{ margin: '5px 0 0', paddingInlineStart: 18, lineHeight: 1.65 }}>
                  {(isAr ? problem.constraintsAr : problem.constraintsEn).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>

              {problem.license?.attributionText && (
                <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
                  {problem.license.attributionText}
                </div>
              )}
            </div>
          )}

          {tab === 'hints' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {!hintsRevealed ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {isAr
                      ? 'إظهار التلميح قبل أول قبول يطبّق معامل نقاط التحدي (α = 0.85) بشفافية دون عقوبة على المحاولات الفاشلة.'
                      : 'Revealing hints before your first AC applies α = 0.85 to Arena Score (failed attempts are never penalized).'}
                  </p>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    style={{ minHeight: 40, alignSelf: 'flex-start' }}
                    onClick={handleRevealHints}
                  >
                    <Lightbulb size={14} />
                    <span>{isAr ? 'إظهار التلميحات' : 'Reveal Hints'}</span>
                  </button>
                </div>
              ) : (
                (isAr ? problem.hintsAr : problem.hintsEn).map((h, i) => (
                  <div key={i} className="alert-box alert-box--info" style={{ fontSize: '0.83rem' }}>
                    <Lightbulb size={15} style={{ flexShrink: 0 }} />
                    <span>{h}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'editorial' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {editorial ? (
                <div className="alert-box alert-box--success" style={{ fontSize: '0.84rem', lineHeight: 1.7 }}>
                  <Sparkles size={15} style={{ flexShrink: 0 }} />
                  <span>{isAr ? editorial.editorialAr : editorial.editorialEn}</span>
                </div>
              ) : editorialAuthRequired ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {isAr
                      ? 'يرجى تسجيل الدخول للاطلاع على شرح الحل.'
                      : 'Please sign in to view the editorial.'}
                  </p>
                  {onOpenAuth && (
                    <button
                      type="button"
                      className="btn btn--sm btn--primary"
                      style={{ minHeight: 40, alignSelf: 'flex-start' }}
                      onClick={() => onOpenAuth('login')}
                    >
                      {isAr ? 'تسجيل الدخول' : 'Sign In'}
                    </button>
                  )}
                </div>
              ) : editorialLocked ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                    {isAr
                      ? 'الشرح مخفي حتى ترسل محاولة أو تطلب فتحه يدوياً.'
                      : 'The editorial unlocks automatically after submitting, or you can reveal it manually.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn--sm btn--subtle"
                    style={{ minHeight: 40, alignSelf: 'flex-start' }}
                    onClick={() => fetchEditorial(true)}
                  >
                    {isAr ? 'إظهار الشرح' : 'Reveal Editorial'}
                  </button>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'جاري تحميل الشرح...' : 'Loading editorial...'}
                </p>
              )}
            </div>
          )}

          {tab === 'submissions' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                {isAr
                  ? 'سجل محاولاتك في هذا التحدي محفوظ ومرتبط بحسابك.'
                  : 'Your submission history for this challenge is saved to your account.'}
              </div>
              {submissions.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'لا توجد محاولات مسجّلة بعد.' : 'No submissions recorded yet.'}
                </p>
              ) : (
                submissions.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      padding: 9,
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span className={`badge badge--mono ${verdictBadgeClass(s.verdict)}`}>
                        {s.verdict}
                      </span>
                      {Number.isFinite(s.totalCount) && s.totalCount > 0 && (
                        <span className="font-mono" dir="ltr">
                          {s.passedCount ?? 0}/{s.totalCount}
                        </span>
                      )}
                      {Number.isFinite(s.runtimeMs) && (
                        <span className="font-mono" dir="ltr" style={{ color: 'var(--ink-muted)' }}>
                          {s.runtimeMs}ms
                        </span>
                      )}
                    </div>
                    <span className="font-mono" style={{ color: 'var(--ink-muted)', fontSize: '0.72rem' }}>
                      <Clock size={11} /> {new Date(s.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Editor, Sample Runner & Hidden-Test Judge Submit */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <div
            className={mobilePane !== 'editor' ? 'is-pane-hidden' : ''}
            style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}
          >
            <div className="workspace-editor-shell">
              <CodeEditor
                code={code}
                onChange={setCode}
                theme={theme}
                lang={lang}
                filename={`${problem.slug}.py`}
                hideLanguageBadge={true}
                layoutSignal={layoutTick}
                headerActions={
                  <>
                    <select
                      className="input-field"
                      style={{ minHeight: 34, width: 'auto', fontSize: '0.76rem', paddingBlock: 4 }}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      aria-label={isAr ? 'لغة البرمجة' : 'Programming language'}
                    >
                      {supportedLanguages.map((langId) => (
                        <option key={langId} value={langId}>
                          {LANGUAGE_LABELS[langId] || langId}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn--sm btn--subtle"
                      style={{ minHeight: 34, fontSize: '0.75rem' }}
                      disabled={code === (problem?.starterCode || '') && !sampleResults && !verdictResult && !submitError}
                      onClick={handleResetCode}
                      title={isAr ? 'إعادة الكود إلى القالب الأولي' : 'Reset code to starter template'}
                    >
                      <RotateCcw size={13} />
                      <span>{isAr ? 'إعادة تعيين' : 'Reset'}</span>
                    </button>
                  </>
                }
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ minHeight: 42, flex: 1 }}
                disabled={runningSamples}
                onClick={handleRunSamples}
              >
                <Play size={14} />
                <span>{runningSamples ? (isAr ? 'جاري التشغيل...' : 'Running...') : isAr ? 'تشغيل الأمثلة' : 'Run Sample Tests'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                style={{ minHeight: 42, flex: 1 }}
                disabled={submitting}
                onClick={handleSubmit}
              >
                <Send size={14} />
                <span>{submitting ? (isAr ? 'جاري التقييم...' : 'Judging...') : isAr ? 'إرسال للتقييم' : 'Submit to Judge'}</span>
              </button>
            </div>
          </div>

          <div
            className={`arena-results-wrap ${mobilePane !== 'results' ? 'is-pane-hidden' : ''}`}
          >
            {mobilePane === 'results' && !submitError && !verdictResult?.submission && !sampleResults && (
              <div className="panel" style={{ padding: 14, fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'لا توجد نتائج تشغيل بعد. انتقل إلى «المحرر» ثم اضغط «تشغيل الأمثلة» أو «إرسال للتقييم».'
                  : 'No execution results yet. Switch to Editor and run samples or submit your solution.'}
              </div>
            )}

            {submitError && (
              <div className="alert-box alert-box--error" style={{ fontSize: '0.8rem', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <span>{submitError}</span>
                {submitAuthRequired && onOpenAuth && (
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    style={{ minHeight: 34 }}
                    onClick={() => onOpenAuth('login')}
                  >
                    {isAr ? 'تسجيل الدخول' : 'Sign In'}
                  </button>
                )}
              </div>
            )}

            {verdictResult?.submission && (
              <div
                className={`alert-box ${
                  verdictResult.submission.verdict === 'AC'
                    ? 'alert-box--success'
                    : verdictResult.submission.verdict === 'IE' || verdictResult.submission.verdict === 'TLE'
                    ? 'alert-box--warning'
                    : 'alert-box--error'
                }`}
                style={{ fontSize: '0.82rem', flexDirection: 'column', alignItems: 'flex-start', gap: 5 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`badge badge--mono ${verdictBadgeClass(verdictResult.submission.verdict)}`}>
                    {verdictLabel(verdictResult.submission.verdict, isAr)}
                  </span>
                  {Number.isFinite(verdictResult.submission.totalCount) && verdictResult.submission.totalCount > 0 && (
                    <strong dir="ltr" className="font-mono">
                      {verdictResult.submission.passedCount ?? 0} / {verdictResult.submission.totalCount}
                    </strong>
                  )}
                  {Number.isFinite(verdictResult.submission.runtimeMs) && (
                    <span dir="ltr" className="badge badge--mono">
                      {verdictResult.submission.runtimeMs}ms
                    </span>
                  )}
                </div>
                <span>{verdictResult.submission.message}</span>
              </div>
            )}

            {sampleResults && (
              <div className="panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.82rem' }}>
                    {isAr ? 'نتائج الأمثلة العامة' : 'Public Sample Results'}
                  </strong>
                  <span className={`badge ${samplePassCount === sampleResults.length ? 'badge--push' : 'badge--error'}`}>
                    <bdi dir="ltr">
                      {samplePassCount}/{sampleResults.length}
                    </bdi>
                  </span>
                </div>
                {sampleResults.map((r) => (
                  <div
                    key={r.id}
                    dir="ltr"
                    className={`alert-box ${r.passed ? 'alert-box--success' : 'alert-box--error'}`}
                    style={{ fontSize: '0.76rem', flexWrap: 'wrap' }}
                  >
                    {r.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    <span className="font-mono">
                      {r.id}: expected={JSON.stringify(r.expected)} • got={r.error || JSON.stringify(r.actual)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
