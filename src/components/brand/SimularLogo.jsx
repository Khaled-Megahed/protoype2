export function SimularLogo({
  variant = 'full',
  size = 34,
  mono = false,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';

  const markSvg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 32"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {mono ? (
        <>
          <line x1="18" y1="4.8" x2="18" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="18" cy="4" r="1.8" fill="currentColor" />
          <path d="M9 13.5L5.5 7L14 10.2Z" fill="currentColor" />
          <path d="M27 13.5L30.5 7L22 10.2Z" fill="currentColor" />
          <rect x="5.5" y="9" width="25" height="19" rx="9.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3.6" y="15.8" width="2.6" height="5" rx="1.3" fill="currentColor" />
          <rect x="29.8" y="15.8" width="2.6" height="5" rx="1.3" fill="currentColor" />
          <rect x="8" y="13" width="20" height="10.2" rx="5.1" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="13.6" cy="18.1" r="2.2" fill="currentColor" />
          <circle cx="22.4" cy="18.1" r="2.2" fill="currentColor" />
          <polygon points="18,26.8 15.5,23.2 20.5,23.2" fill="currentColor" />
        </>
      ) : (
        <>
          <line x1="18" y1="4.8" x2="18" y2="9" stroke="#6E7A82" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="18" cy="4" r="1.8" fill="#2DD4BF" />
          <path d="M9 13.5L5.5 7L14 10.2Z" fill="#0F5257" stroke="#0B3F43" strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M27 13.5L30.5 7L22 10.2Z" fill="#0F5257" stroke="#0B3F43" strokeWidth="1.1" strokeLinejoin="round" />
          <rect x="5.5" y="9" width="25" height="19" rx="9.5" fill="#136A70" stroke="#0B3F43" strokeWidth="1.4" />
          <rect x="3.6" y="15.8" width="2.6" height="5" rx="1.3" fill="#F5B747" />
          <rect x="29.8" y="15.8" width="2.6" height="5" rx="1.3" fill="#F5B747" />
          <rect x="8" y="13" width="20" height="10.2" rx="5.1" fill="#101726" stroke="#2DD4BF" strokeWidth="1.3" />
          <circle cx="13.6" cy="18.1" r="2.4" fill="#2DD4BF" />
          <circle cx="22.4" cy="18.1" r="2.4" fill="#2DD4BF" />
          <circle cx="14.3" cy="17.3" r="0.75" fill="#FFFFFF" />
          <circle cx="23.1" cy="17.3" r="0.75" fill="#FFFFFF" />
          <polygon points="18,26.8 15.5,23.2 20.5,23.2" fill="#F5B747" stroke="#B5741E" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );

  if (variant === 'mark') {
    return markSvg;
  }

  return (
    <span className="simular-logo-wrap" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      {markSvg}
      <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 3, lineHeight: 1.32 }}>
        <span
          className="simular-logo-title"
          style={{
            fontFamily: isAr ? 'var(--font-ar-display)' : 'var(--font-display)',
            fontWeight: 700,
            fontSize: variant === 'compact' ? '1.02rem' : '1.16rem',
            lineHeight: 1.32,
            color: mono ? 'currentColor' : 'var(--ink-primary)',
          }}
        >
          {isAr ? 'سيميولار' : 'SIMULAR'}
        </span>
        {variant === 'full' && (
          <span
            dir={isAr ? 'ltr' : 'rtl'}
            style={{
              fontFamily: isAr ? 'var(--font-display)' : 'var(--font-ar)',
              fontSize: '0.68rem',
              fontWeight: 600,
              lineHeight: 1.25,
              letterSpacing: isAr ? '0.16em' : '0',
              color: mono ? 'currentColor' : 'var(--ink-muted)',
            }}
          >
            {isAr ? 'SIMULAR' : 'سيميولار'}
          </span>
        )}
      </span>
    </span>
  );
}
