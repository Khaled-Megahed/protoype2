import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DisclosureAccordion } from '../ui/DisclosureAccordion';
import { ProgressRing } from '../ui/ProgressRing';
import { renderBidiText } from '../../utils/bidiText';

function formatCertStatus(status, isAr) {
  if (status === 'valid') return isAr ? 'صالحة' : 'Valid';
  if (status === 'revoked') return isAr ? 'ملغاة' : 'Revoked';
  if (status === 'withdrawn') return isAr ? 'مسحوبة' : 'Withdrawn';
  return String(status || '');
}

function formatProgramCategory(cat, isAr) {
  if (cat === 'course_completion') return isAr ? 'إتمام مسار' : 'Track Completion';
  if (cat === 'skill_certification') return isAr ? 'شهادة مهارة' : 'Skill Certification';
  if (cat === 'achievement') return isAr ? 'شهادة إنجاز' : 'Achievement';
  return String(cat || '');
}

function formatAvailability(avail, isAr) {
  if (avail === 'requirements_incomplete' || avail === 'blocked') return isAr ? 'قريباً' : 'Upcoming';
  if (avail === 'locked') return isAr ? 'مقفل' : 'Locked';
  return isAr ? 'متاح' : 'Available';
}

function formatSlugLabel(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function CertificateCenterPanel({
  lang = 'ar',
  onOpenVerify = null,
  onOpenProfileSettings = null,
}) {
  const isAr = lang === 'ar';
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [displayName, setDisplayName] = useState('');

  // Active Capstone attempt state
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submittingExam, setSubmittingExam] = useState(false);

  const loadOverview = async () => {
    try {
      const res = await fetch('/api/certificates/overview', { credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        setOverview(data);
        setDisplayName((prev) => prev || data.certificateDisplayName || '');
        setError('');
      } else {
        setError(data?.error?.message || (isAr ? 'تعذّر تحميل مركز الشهادات.' : 'Failed to load Certificate Center.'));
      }
    } catch {
      setError(isAr ? 'تعذّر الاتصال بالخادم.' : 'Network error loading certificates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch('/api/certificates/overview', { credentials: 'include' })
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (cancelled) return;
        if (!r.ok || !data || !Array.isArray(data.programs)) {
          setError(data?.error?.message || (isAr ? 'تعذّر تحميل مركز الشهادات.' : 'Failed to load Certificate Center.'));
          return;
        }
        setOverview(data);
        setDisplayName(data.certificateDisplayName || '');
        setError('');
      })
      .catch(() => {
        if (!cancelled) setError(isAr ? 'تعذّر تحميل مركز الشهادات.' : 'Failed to load Certificate Center.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAr]);

  const handleStartCapstone = async (blueprintId) => {
    setActionMsg('');
    const res = await fetch('/api/assessments/start', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blueprintId }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.attempt) {
      setActiveAttempt(data.attempt);
      setAnswers({});
    } else {
      setActionMsg(data?.error?.message || (isAr ? 'تعذّر بدء الاختبار.' : 'Failed to start assessment.'));
    }
  };

  const handleSubmitCapstone = async () => {
    if (!activeAttempt) return;
    setSubmittingExam(true);
    setActionMsg('');
    try {
      const res = await fetch('/api/assessments/submit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId: activeAttempt.id, answers }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.result) {
        setActionMsg(
          isAr
            ? `نتيجة الاختبار: ${data.result.scorePct}% (${data.result.correctCount}/${data.result.totalCount}) — ${data.result.passed ? 'ناجح!' : 'لم يجتز (المطلوب ≥80%)'}`
            : `Assessment Result: ${data.result.scorePct}% (${data.result.correctCount}/${data.result.totalCount}) — ${data.result.passed ? 'Passed!' : 'Not passed (≥80% required)'}`
        );
        setActiveAttempt(null);
        setAnswers({});
        await loadOverview();
      } else {
        setActionMsg(data?.error?.message || (isAr ? 'تعذّر تسليم الاختبار.' : 'Failed to grade assessment.'));
      }
    } finally {
      setSubmittingExam(false);
    }
  };

  const handleIssue = async (program, preview = false) => {
    setActionMsg('');
    const res = await fetch('/api/certificates/issue', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        criteriaId: program.criteriaId,
        recipientDisplayName: displayName.trim(),
        preview,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.certificate) {
      setActionMsg(
        isAr
          ? `تم إصدار الشهادة: ${data.certificate.certificateId}`
          : `Issued certificate: ${data.certificate.certificateId}`
      );
      await loadOverview();
    } else {
      setActionMsg(data?.error?.message || (isAr ? 'تعذّر إصدار الشهادة.' : 'Failed to issue certificate.'));
    }
  };

  const handleRevoke = async (certificateId) => {
    const res = await fetch('/api/certificates/revoke', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ certificateId, reason: 'revoked_by_holder' }),
    });
    if (res.ok) await loadOverview();
  };

  const handleWithdraw = async (certificateId, withdrawn) => {
    const res = await fetch('/api/certificates/withdraw', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ certificateId, withdrawn }),
    });
    if (res.ok) await loadOverview();
  };

  const handleReissue = async (certificateId) => {
    const nextName = displayName.trim();
    const res = await fetch('/api/certificates/reissue', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ certificateId, recipientDisplayName: nextName || undefined }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.certificate) {
      setActionMsg(isAr ? `أُعيد الإصدار: ${data.certificate.certificateId}` : `Reissued: ${data.certificate.certificateId}`);
      await loadOverview();
    } else {
      setActionMsg(data?.error?.message || (isAr ? 'تعذّر إعادة الإصدار.' : 'Failed to reissue.'));
    }
  };

  if (loading) {
    return (
      <div className="panel" style={{ padding: 16, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
        {isAr ? 'جاري تحميل مركز الشهادات...' : 'Loading Certificate Center...'}
      </div>
    );
  }

  if (error || !overview) {
    return <div className="alert-box alert-box--error">{error || 'Unavailable'}</div>;
  }

  const readyPrograms = overview.programs.filter((p) => p.criteriaComplete);
  const lockedPrograms = overview.programs.filter((p) => !p.criteriaComplete);
  const activeCertCount = overview.myCertificates.filter((c) => c.status === 'valid').length;

  return (
    <div className="ref-two-col">
      <div className="ref-main">
        {actionMsg && (
          <div className="alert-box alert-box--success" style={{ fontSize: '0.84rem' }}>
            {actionMsg}
          </div>
        )}

        {/* Active Server Capstone Assessment Runner */}
        {activeAttempt && (
          <section
            className="panel"
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              border: '2px solid var(--brand-primary)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ClipboardCheck size={17} style={{ color: 'var(--brand-primary)' }} />
                <span>{isAr ? activeAttempt.titleAr : activeAttempt.titleEn}</span>
              </strong>
              <span className="badge badge--brand">
                {isAr ? (
                  <>
                    النجاح <bdi dir="ltr">{`≥ ${activeAttempt.passThresholdPct}%`}</bdi>
                  </>
                ) : (
                  `Pass ≥ ${activeAttempt.passThresholdPct}%`
                )}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {activeAttempt.questions.map((q, idx) => (
                <div key={q.id} style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                  <div style={{ fontWeight: 600, fontSize: '0.86rem', marginBottom: 8 }}>
                    {idx + 1}. {isAr ? q.promptAr : q.promptEn}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(isAr ? q.optionsAr : q.optionsEn).map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', cursor: 'pointer', minHeight: 36 }}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === optIdx}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                style={{ minHeight: 42 }}
                disabled={submittingExam}
                onClick={handleSubmitCapstone}
              >
                {submittingExam ? (isAr ? 'جاري التقييم...' : 'Submitting...') : isAr ? 'إرسال الإجابات للتقييم' : 'Submit Assessment'}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ minHeight: 42 }}
                onClick={() => setActiveAttempt(null)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </section>
        )}

        {/* My Issued Certificates (Layered Cards matching Landing Ref) */}
        <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Award size={17} style={{ color: 'var(--brand-primary)' }} />
              <span>{isAr ? 'شهاداتي الصادرة' : 'My Certificates'}</span>
              <span className="badge badge--mono">{overview.myCertificates.length}</span>
            </strong>
          </div>

          {overview.myCertificates.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 'var(--radius-sm)', border: '1px dashed var(--border-default)', textAlign: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              {isAr
                ? 'لم تصدر أي شهادة بعد. أكمل متطلبات أحد المسارات الجاهزة أدناه لإصدار شهادتك.'
                : 'No certificates issued yet. Complete an eligible track below to issue your credential.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {overview.myCertificates.map((c) => (
                <div key={c.certificateId} className="sim-cert-frame">
                  <div
                    className={`sim-cert-card ${
                      c.status === 'revoked' ? 'is-revoked' : c.status === 'withdrawn' ? 'is-withdrawn' : ''
                    }`}
                  >
                    <div className="sim-cert-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="sim-cert-seal">
                          <Award size={20} />
                        </span>
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.98rem' }}>
                            {isAr ? c.titleAr : c.titleEn}
                          </strong>
                          <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                            {isAr ? 'سيميولار • شهادة رقمية موثّقة' : 'SIMULAR • Verified Digital Certificate'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {c.isDevelopmentPreview && (
                          <span className="badge badge--predict">DEVELOPMENT PREVIEW</span>
                        )}
                        <span
                          className={`badge ${
                            c.status === 'valid'
                              ? 'badge--push'
                              : c.status === 'withdrawn'
                              ? 'badge--predict'
                              : 'badge--error'
                          }`}
                        >
                          {formatCertStatus(c.status, isAr)}
                        </span>
                      </div>
                    </div>

                    <div className="sim-cert-recipient">{c.recipientDisplayName}</div>

                    <div className="sim-cert-meta-grid">
                      <div>
                        <span className="sim-cert-meta-label">
                          {isAr ? 'معرّف الشهادة' : 'Certificate ID'}
                        </span>
                        <span className="font-mono" dir="ltr">
                          {c.certificateId}
                        </span>
                      </div>
                      <div>
                        <span className="sim-cert-meta-label">
                          {isAr ? 'تاريخ الإصدار' : 'Issued At'}
                        </span>
                        <span className="font-mono" dir="ltr">
                          {new Date(c.issuedAt).toISOString().slice(0, 10)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
                      <a
                        href={`/api/certificates/pdf?id=${encodeURIComponent(c.certificateId)}`}
                        className="btn btn--sm btn--primary"
                        style={{ minHeight: 40, textDecoration: 'none' }}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download size={13} />
                        <span>{isAr ? 'تحميل PDF' : 'Download PDF'}</span>
                      </a>
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        style={{ minHeight: 40 }}
                        onClick={() => onOpenVerify?.(c.certificateId)}
                      >
                        <ExternalLink size={13} />
                        <span>{isAr ? 'صفحة التحقق' : 'Public Verify'}</span>
                      </button>
                      {c.status !== 'revoked' && (
                        <button
                          type="button"
                          className="btn btn--sm btn--subtle"
                          style={{ minHeight: 40 }}
                          onClick={() => handleWithdraw(c.certificateId, c.status !== 'withdrawn')}
                        >
                          <EyeOff size={13} />
                          <span>
                            {c.status === 'withdrawn'
                              ? isAr
                                ? 'إعادة الإتاحة'
                                : 'Restore'
                              : isAr
                              ? 'سحب العرض'
                              : 'Withdraw'}
                          </span>
                        </button>
                      )}
                      {c.status !== 'revoked' && (
                        <button
                          type="button"
                          className="btn btn--sm btn--subtle"
                          style={{ minHeight: 40 }}
                          onClick={() => handleReissue(c.certificateId)}
                        >
                          <RefreshCw size={13} />
                          <span>{isAr ? 'إعادة إصدار' : 'Reissue'}</span>
                        </button>
                      )}
                      {c.status !== 'revoked' && (
                        <button
                          type="button"
                          className="btn btn--sm btn--subtle"
                          style={{ minHeight: 40 }}
                          onClick={() => handleRevoke(c.certificateId)}
                        >
                          <ShieldAlert size={13} />
                          <span>{isAr ? 'إلغاء الشهادة' : 'Revoke'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Ready Available Programs & Eligibility */}
        <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <strong style={{ fontSize: '0.98rem' }}>
            {isAr
              ? 'برامج الشهادات المتاحة والأهلية'
              : 'Available Certificate Programs & Eligibility'}
          </strong>

          <div className="cert-program-grid">
            {readyPrograms.map((p) => {
              const elig = p.eligibility || {};
              const hasActiveCert = overview.myCertificates.some(
                (c) => c.criteriaId === p.criteriaId && c.status === 'valid'
              );
              return (
                <div key={p.criteriaId} className="cert-program-card is-ready">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.9rem' }}>{isAr ? p.titleAr : p.titleEn}</strong>
                    <span className="badge badge--brand">{formatProgramCategory(p.category, isAr)}</span>
                  </div>

                  <div style={{ color: 'var(--ink-secondary)', fontSize: '0.78rem', lineHeight: 1.55 }}>
                    {isAr ? renderBidiText(p.summaryAr) : p.summaryEn}
                  </div>

                  {p.capstoneId && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CheckCircle2
                          size={13}
                          style={{ color: elig.capstonePassed ? 'var(--state-push)' : 'var(--ink-muted)', flexShrink: 0 }}
                        />
                        <span>
                          {isAr ? (
                            <>
                              اختبار المسار النهائي (<bdi dir="ltr">≥80%</bdi>)
                            </>
                          ) : (
                            'Track Capstone Exam (≥80%)'
                          )}
                          {elig.capstoneResult ? ` — ${elig.capstoneResult.scorePct}%` : ''}
                        </span>
                      </div>
                      {(elig.problemStatus || []).map((ps) => (
                        <div key={ps.slug} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2
                            size={13}
                            style={{
                              color: ps.officialSolved
                                ? 'var(--state-push)'
                                : ps.devPreviewSolved
                                ? 'var(--state-predict, #b4843e)'
                                : 'var(--ink-muted)',
                              flexShrink: 0,
                            }}
                          />
                          <span dir="ltr">
                            {formatSlugLabel(ps.slug)}{' '}
                            {ps.officialSolved
                              ? isAr
                                ? '(مكتمل)'
                                : '(Completed)'
                              : ps.devPreviewSolved
                              ? isAr
                                ? '(معاينة)'
                                : '(Preview)'
                              : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 4 }}>
                    {p.capstoneId && (
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        style={{ minHeight: 40 }}
                        onClick={() => handleStartCapstone(p.capstoneId)}
                      >
                        <ClipboardCheck size={13} />
                        <span>{isAr ? 'ابدأ اختبار المسار' : 'Start Capstone'}</span>
                      </button>
                    )}
                    {elig.officialEligible && !hasActiveCert && (
                      <button
                        type="button"
                        className="btn btn--sm btn--primary"
                        style={{ minHeight: 40 }}
                        onClick={() => handleIssue(p, false)}
                      >
                        {isAr ? 'إصدار الشهادة الرسمية' : 'Issue Official'}
                      </button>
                    )}
                    {!elig.officialEligible &&
                      elig.devPreviewEligible &&
                      overview.isDevelopmentMode &&
                      !hasActiveCert && (
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          style={{ minHeight: 40 }}
                          onClick={() => handleIssue(p, true)}
                        >
                          {isAr ? 'إصدار معاينة شهادة' : 'Issue Preview Certificate'}
                        </button>
                      )}
                  </div>
                </div>
              );
            })}
          </div>

          {lockedPrograms.length > 0 && (
            <DisclosureAccordion
              title={
                isAr
                  ? 'برامج أخرى قيد الإعداد أو غير مكتملة الشروط'
                  : 'Upcoming or Locked Programs'
              }
              badge={<span className="badge badge--mono">{lockedPrograms.length}</span>}
              defaultOpen={false}
            >
              <div className="cert-program-grid">
                {lockedPrograms.map((p) => (
                  <div key={p.criteriaId} className="cert-program-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.86rem' }}>{isAr ? p.titleAr : p.titleEn}</strong>
                      <span className="badge badge--neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Lock size={11} />
                        <span>{formatAvailability(p.availability, isAr)}</span>
                      </span>
                    </div>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.76rem', lineHeight: 1.5 }}>
                      {isAr ? renderBidiText(p.summaryAr) : p.summaryEn}
                    </div>
                    {(p.missingReasonAr || p.missingReasonEn) && (
                      <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                        {isAr ? renderBidiText(p.missingReasonAr) : p.missingReasonEn}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </DisclosureAccordion>
          )}
        </section>

        {/* Assessment History Table */}
        <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: '0.96rem' }}>
            {isAr ? 'سجل اختبارات الشهادات' : 'Assessment History'}
          </strong>
          {overview.assessmentHistory.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'لا توجد محاولات تقييم بعد.' : 'No graded assessments yet.'}
            </p>
          ) : (
            <div className="ref-problem-table-wrap">
              <table className="ref-problem-table">
                <thead>
                  <tr>
                    <th>{isAr ? 'التقييم' : 'Assessment'}</th>
                    <th>{isAr ? 'النتيجة' : 'Score'}</th>
                    <th>{isAr ? 'الحالة' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.assessmentHistory.map((r) => (
                    <tr key={r.id}>
                      <td data-label={isAr ? 'التقييم' : 'Assessment'}>
                        <strong>{isAr ? r.titleAr : r.titleEn}</strong>
                      </td>
                      <td data-label={isAr ? 'النتيجة' : 'Score'}>
                        <span className="font-mono" dir="ltr">
                          {r.scorePct}% ({r.correctCount}/{r.totalCount})
                        </span>
                      </td>
                      <td data-label={isAr ? 'الحالة' : 'Status'}>
                        <span className={`badge ${r.passed ? 'badge--push' : 'badge--error'}`}>
                          {r.passed ? (isAr ? 'ناجح' : 'Pass') : isAr ? 'لم يجتز' : 'Not Passed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Sticky Side Rail */}
      <aside className="ref-rail">
        <div className="panel ref-rail-card">
          <h3 className="ref-rail-card-title">
            <Award size={16} style={{ color: 'var(--brand-primary)' }} />
            <span>{isAr ? 'ملخص الشهادات' : 'Credentials Summary'}</span>
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <ProgressRing
              value={activeCertCount}
              max={Math.max(1, readyPrograms.length)}
              centerValue={`${activeCertCount}/${readyPrograms.length}`}
              centerLabel={isAr ? 'جاهزة' : 'ready'}
              ariaLabel={isAr ? 'الشهادات الصادرة' : 'Issued credentials'}
            />
          </div>
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            style={{ minHeight: 40, width: '100%' }}
            onClick={() => onOpenVerify?.('')}
          >
            <ExternalLink size={13} />
            <span>{isAr ? 'صفحة التحقق العامة' : 'Public Verify Page'}</span>
          </button>
        </div>

        <div className="panel ref-rail-card">
          <label
            htmlFor="cert-recipient-input"
            style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)' }}
          >
            {isAr
              ? 'الاسم المعروض على الشهادة'
              : 'Certificate Display Name'}
          </label>
          <input
            id="cert-recipient-input"
            type="text"
            className="input-field"
            style={{ minHeight: 42, width: '100%' }}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={
              isAr
                ? 'اكتب الاسم كما تريد ظهوره'
                : 'Name to display on certificates'
            }
          />
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
            {isAr
              ? `يظهر هذا الاسم على الشهادات الصادرة باسمك (شهادة إتمام منصة تعليمية وليست وثيقة حكومية). الاسم الحالي: ${overview.learnerDisplayName || displayName || 'متعلّم'}`
              : `This name appears on your issued certificates (platform credential, not a government-verified ID). Current name: ${overview.learnerDisplayName || displayName || 'Learner'}`}
          </div>
          {onOpenProfileSettings && (
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              style={{ minHeight: 36, alignSelf: 'flex-start', paddingInline: 8, fontSize: '0.74rem' }}
              onClick={onOpenProfileSettings}
            >
              {isAr ? 'إدارة الإعدادات والاسم الافتراضي' : 'Manage Identity & Defaults'}
            </button>
          )}
        </div>

        <div className="panel ref-rail-card ref-rail-card--dashed">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.84rem', fontWeight: 700 }}>
            <ShieldCheck size={16} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span>{isAr ? 'معايير إصدار الشهادات' : 'Certification Standards'}</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.77rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
            {isAr ? overview.disclaimers?.ar : overview.disclaimers?.en}
          </p>
          <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            {isAr
              ? 'تُصدر الشهادات الرسمية بناءً على اجتياز اختبارات المسار والتحديات البرمجية المعتمدة فقط، وليس بمجرد تصفّح الدروس.'
              : 'Official certificates are awarded strictly upon passing track capstone assessments and required coding challenges — not by browsing lessons alone.'}
          </p>
        </div>
      </aside>
    </div>
  );
}
