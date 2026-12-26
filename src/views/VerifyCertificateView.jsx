import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  EyeOff,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
} from 'lucide-react';

export function VerifyCertificateView({
  lang = 'ar',
  initialCertId = null,
  onCertIdChange = null,
  onNavigate = null,
  onOpenCertificates = null,
}) {
  const isAr = lang === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const [certInput, setCertInput] = useState(initialCertId || '');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(Boolean(initialCertId));

  const runLookup = async (rawId) => {
    const clean = String(rawId || '').trim();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/certificates/verify?id=${encodeURIComponent(clean)}`);
      const data = await res.json().catch(() => null);
      setResult(data || { status: 'not_found', valid: false });
      onCertIdChange?.(clean);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialCertId) return undefined;
    let cancelled = false;
    fetch(`/api/certificates/verify?id=${encodeURIComponent(initialCertId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setResult(data || { status: 'not_found', valid: false });
      })
      .catch(() => {
        if (!cancelled) setResult({ status: 'not_found', valid: false });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialCertId]);

  const handleSubmit = (e) => {
    e.preventDefault();
    runLookup(certInput);
  };

  const renderStatusBadge = () => {
    if (!result) return null;
    switch (result.status) {
      case 'valid':
        return (
          <div className="alert-box alert-box--success" style={{ fontSize: '0.92rem' }}>
            <CheckCircle2 size={18} />
            <strong>
              {isAr
                ? 'شهادة موثّقة وصالحة'
                : 'Valid & Verified Certificate'}
            </strong>
          </div>
        );
      case 'development_preview':
        return (
          <div className="alert-box alert-box--warning" style={{ fontSize: '0.92rem' }}>
            <ShieldAlert size={18} />
            <strong>{result.watermark || 'DEVELOPMENT PREVIEW — NOT A VALID CREDENTIAL'}</strong>
          </div>
        );
      case 'revoked':
        return (
          <div className="alert-box alert-box--error" style={{ fontSize: '0.92rem' }}>
            <ShieldX size={18} />
            <strong>{isAr ? 'شهادة ملغاة (Revoked)' : 'Revoked Certificate'}</strong>
          </div>
        );
      case 'withdrawn':
        return (
          <div className="alert-box alert-box--warning" style={{ fontSize: '0.92rem' }}>
            <EyeOff size={18} />
            <strong>
              {isAr
                ? 'سُحبت من العرض العام (Withdrawn)'
                : 'Withdrawn from Public Verification'}
            </strong>
          </div>
        );
      case 'invalid_signature':
        return (
          <div className="alert-box alert-box--error" style={{ fontSize: '0.92rem' }}>
            <ShieldX size={18} />
            <strong>
              {isAr
                ? 'توقيع رقمي غير صالح (Invalid Signature)'
                : 'Invalid Cryptographic Signature'}
            </strong>
          </div>
        );
      default:
        return (
          <div className="alert-box alert-box--error" style={{ fontSize: '0.92rem' }}>
            <ShieldX size={18} />
            <strong>{isAr ? 'لم يُعثر على الشهادة (Not Found)' : 'Certificate Not Found'}</strong>
          </div>
        );
    }
  };

  return (
    <div className="verify-shell">
      {(onNavigate || onOpenCertificates) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          {onNavigate && (
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={() => onNavigate('landing')}
            >
              <BackIcon size={14} />
              <span>{isAr ? 'الصفحة الرئيسية' : 'Home'}</span>
            </button>
          )}
          {onOpenCertificates && (
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={onOpenCertificates}
            >
              <Award size={14} />
              <span>{isAr ? 'مركز الشهادات' : 'Certificate Center'}</span>
            </button>
          )}
        </div>
      )}

      <section className="verify-hero">
        <span className="sim-cert-seal" style={{ width: 54, height: 54, borderRadius: 16 }}>
          <ShieldCheck size={26} />
        </span>
        <h1 style={{ margin: 0, fontSize: '1.38rem' }}>
          {isAr ? 'التحقق العام من الشهادات — SIMULAR' : 'Public Certificate Verification — SIMULAR'}
        </h1>
        <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', maxWidth: '52ch', lineHeight: 1.6 }}>
          {isAr
            ? 'أدخل معرّف الشهادة (SIM-CERT-...) للتحقق من صحتها وحالة إصدارها وتوقيعها الرقمي.'
            : 'Enter the certificate ID (SIM-CERT-...) to verify its authenticity, digital signature, and issuance status.'}
        </p>

        <form onSubmit={handleSubmit} className="verify-search-bar">
          <input
            type="text"
            className="input-field font-mono"
            dir="ltr"
            style={{ minHeight: 44, flex: '1 1 240px' }}
            value={certInput}
            onChange={(e) => setCertInput(e.target.value)}
            placeholder="SIM-CERT-..."
            aria-label={isAr ? 'معرّف الشهادة' : 'Certificate ID'}
          />
          <button type="submit" className="btn btn--primary" style={{ minHeight: 44 }} disabled={loading}>
            <Search size={15} />
            <span>{loading ? (isAr ? 'جاري التحقق...' : 'Verifying...') : isAr ? 'تحقّق الآن' : 'Verify Now'}</span>
          </button>
        </form>
      </section>

      {renderStatusBadge()}

      {result && result.certificateId && result.status !== 'withdrawn' && result.status !== 'invalid_signature' && (
        <div className="sim-cert-frame">
          <div className={`sim-cert-card ${result.status === 'revoked' ? 'is-revoked' : ''}`}>
            <div className="sim-cert-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="sim-cert-seal">
                  <Award size={20} />
                </span>
                <div>
                  <strong style={{ display: 'block', fontSize: '1.04rem' }}>
                    {isAr ? result.titleAr : result.titleEn}
                  </strong>
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'توقيع رقمي موثّق' : 'Verified Digital Signature'}
                  </span>
                </div>
              </div>
              <span className="badge badge--neutral">
                {result.category === 'course_completion'
                  ? isAr
                    ? 'إتمام مسار'
                    : 'Track Completion'
                  : result.category === 'skill_certification'
                  ? isAr
                    ? 'شهادة مهارة'
                    : 'Skill Certification'
                  : result.category === 'achievement'
                  ? isAr
                    ? 'شهادة إنجاز'
                    : 'Achievement'
                  : result.category}
              </span>
            </div>

            {result.recipientDisplayName && (
              <div className="sim-cert-recipient">{result.recipientDisplayName}</div>
            )}

            <div className="sim-cert-meta-grid">
              <div>
                <span className="sim-cert-meta-label">
                  {isAr ? 'معرّف الشهادة' : 'Certificate ID'}
                </span>
                <span className="font-mono" dir="ltr">
                  {result.certificateId}
                </span>
              </div>
              <div>
                <span className="sim-cert-meta-label">
                  {isAr ? 'تاريخ الإصدار' : 'Issued At'}
                </span>
                <span className="font-mono" dir="ltr">
                  {new Date(result.issuedAt).toISOString().slice(0, 10)}
                </span>
              </div>
              {result.revocationReason && (
                <div>
                  <span className="sim-cert-meta-label">
                    {isAr ? 'سبب الإلغاء' : 'Revocation Reason'}
                  </span>
                  <span>{result.revocationReason}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {result?.disclaimers && (
        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', lineHeight: 1.55, textAlign: 'center' }}>
          <div>{result.disclaimers.ar}</div>
          <div dir="ltr">{result.disclaimers.en}</div>
        </div>
      )}
    </div>
  );
}
