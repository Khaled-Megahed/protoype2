import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Gamepad2,
  Infinity as InfinityIcon,
  Languages,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sparkles,
  Sun,
  Terminal,
  User,
} from 'lucide-react';
import { DEMO_UI_COPY } from '../auth/demoSessionConfig';
import { SimoOwl } from '../components/brand/SimoOwl';
import { SimularLogo } from '../components/brand/SimularLogo';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const VALUE_HIGHLIGHTS = [
  { id: 'practice', icon: Terminal, ar: 'قائم على الممارسة', en: 'Practice-driven labs' },
  { id: 'visual', icon: InfinityIcon, ar: 'تصوّر تفاعلي حي', en: 'Interactive visualizers' },
  { id: 'arena', icon: Gamepad2, ar: 'تحديات وتصنيف', en: 'Arena & rankings' },
  { id: 'tracks', icon: User, ar: 'مسارات منظّمة', en: 'Structured CS tracks' },
  { id: 'simo', icon: Cpu, ar: 'معزّز بسيمو الذكي', en: 'Powered by Simo AI' },
];

const LESSON_KICKER_MAP = {
  'ds-intro': { ar: 'البداية: مقدمة هياكل البيانات', en: 'Start: Data Structures Intro' },
  stack: { ar: 'البداية: مسار المكدس', en: 'Start: Stack Track' },
  queue: { ar: 'البداية: مسار الطابور', en: 'Start: Queue Track' },
  'algo-intro': { ar: 'البداية: مقدمة الخوارزميات', en: 'Start: Algorithms Intro' },
  'linear-search': { ar: 'البداية: البحث الخطي', en: 'Start: Linear Search' },
  'binary-search': { ar: 'البداية: البحث الثنائي', en: 'Start: Binary Search' },
  'cpu-scheduling': { ar: 'البداية: مختبر جدولة المعالج', en: 'Start: CPU Scheduling Lab' },
};

const VIEW_KICKER_MAP = {
  explore: { ar: 'البداية: استكشاف الدروس', en: 'Start: Explore Lessons' },
  workspace: { ar: 'البداية: المساحة الحرة', en: 'Start: Free Space' },
  ide: { ar: 'البداية: محرر بايثون', en: 'Start: Python IDE' },
  practice: { ar: 'البداية: التدريب والاختبارات', en: 'Start: Practice & Exams' },
  progress: { ar: 'البداية: متابعة التقدّم', en: 'Start: Progress Tracking' },
  profile: { ar: 'البداية: ملف المتعلّم', en: 'Start: Learner Profile' },
};

function resolveInitialMode(initialMode, isProtectedGate) {
  if (initialMode === 'register' || initialMode === 'recover') return initialMode;
  if (isProtectedGate) return 'register';
  return 'login';
}

function resolveInitialLayout(initialMode, isProtectedGate) {
  return isProtectedGate && initialMode !== 'recover' ? 'ready' : 'split';
}

export function AuthView({
  lang = 'ar',
  theme = 'light',
  initialMode = 'login',
  auth,
  nextView = null,
  isProtectedGate = false,
  nextLessonId = null,
  onToggleLang = null,
  onToggleTheme = null,
  onLogoClick = null,
  onModeChange = null,
  onAuthenticated,
  onCancel,
}) {
  const isAr = lang === 'ar';
  const BackChevron = isAr ? ChevronRight : ChevronLeft;
  const ReadyBackArrow = isAr ? ArrowRight : ArrowLeft;
  const [layout, setLayout] = useState(() => resolveInitialLayout(initialMode, isProtectedGate));
  const [mode, setMode] = useState(() => resolveInitialMode(initialMode, isProtectedGate));
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [importPrompt, setImportPrompt] = useState(false);
  const [importDone, setImportDone] = useState('');

  useEffect(() => {
    setLayout(resolveInitialLayout(initialMode, isProtectedGate));
    setMode(resolveInitialMode(initialMode, isProtectedGate));
    setError('');
    setInfo('');
  }, [initialMode, isProtectedGate]);

  if (auth && !auth.authEnabled) {
    return (
      <section className="auth-shell">
        <div className="auth-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <SimoOwl mood="verified" size={44} />
            <div>
              <h1 style={{ margin: 0, fontSize: '1.15rem' }}>
                {isAr ? 'وضع التطوير — مسجّل الدخول تلقائياً' : 'Development Auth Mode Active'}
              </h1>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                AUTH_ENABLED=false
              </p>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
            {isAr
              ? 'تم تعطيل المصادقة الحقيقية مؤقتاً (AUTH_ENABLED=false). تعمل المنصة تلقائياً بالهوية الثابتة التالية:'
              : 'Real authentication is currently disabled (AUTH_ENABLED=false). The platform automatically operates as the stable development identity:'}
          </p>
          <div className="alert-box alert-box--info" dir="ltr" style={{ fontSize: '0.82rem' }}>
            <span className="font-mono">
              {auth.user?.displayName || 'Development User'} ({auth.user?.id || 'simular-development-user'})
            </span>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            style={{ minHeight: 42 }}
            onClick={() => onAuthenticated?.('home')}
          >
            {isAr ? 'متابعة إلى الرئيسية' : 'Continue to Home'}
          </button>
        </div>
      </section>
    );
  }

  const switchMode = (nextMode, nextLayout = null) => {
    setMode(nextMode);
    if (nextLayout) setLayout(nextLayout);
    setError('');
    setInfo('');
    onModeChange?.(nextMode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError(isAr ? 'يرجى إدخال بريد إلكتروني صحيح.' : 'Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (!displayName.trim()) {
        setError(isAr ? 'يرجى إدخال الاسم المعروض.' : 'Please enter your display name.');
        return;
      }
      if (password.length < 8) {
        setError(
          isAr
            ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
            : 'Password must be at least 8 characters long.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
        return;
      }
    } else if (mode === 'login' && !password) {
      setError(isAr ? 'يرجى إدخال كلمة المرور.' : 'Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'recover') {
        const res = await auth.resetPassword({ email: cleanEmail });
        if (res.ok) {
          setInfo(
            isAr
              ? 'إذا كان هناك حساب مرتبط بهذا البريد الإلكتروني، فسيتم إرسال رابط استعادة كلمة المرور.'
              : 'If an account matches this email, a password recovery link has been sent.'
          );
        } else {
          setError(
            res.data?.error?.message ||
              (isAr ? 'تعذّر إرسال الطلب حالياً.' : 'Could not send recovery request right now.')
          );
        }
        return;
      }

      const res =
        mode === 'register'
          ? await auth.signUp({ email: cleanEmail, password, displayName: displayName.trim(), lang })
          : await auth.signIn({ email: cleanEmail, password });

      if (!res.ok) {
        setError(
          res.data?.error?.message ||
            (isAr ? 'تحقق من البيانات وحاول مرة أخرى.' : 'Please check your credentials and try again.')
        );
        return;
      }

      if (res.data?.emailConfirmationRequired) {
        setInfo(
          isAr
            ? 'تم إنشاء الحساب بنجاح. يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.'
            : 'Account created successfully. Please confirm your email before signing in.'
        );
        return;
      }

      const { collectPrototypeSnapshot } = await import('../utils/prototypeMigrationClient');
      if (collectPrototypeSnapshot()) {
        setImportPrompt(true);
      } else {
        onAuthenticated?.(nextView && nextView !== 'auth' ? nextView : 'home');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEnterDemo = async () => {
    setError('');
    setInfo('');
    setDemoBusy(true);
    try {
      const res = await auth.enterDemo();
      if (!res?.ok) {
        setError(
          res?.data?.error?.message ||
            (isAr ? 'الدخول التجريبي غير متاح حالياً.' : 'Demo account access is currently unavailable.')
        );
        return;
      }
      onAuthenticated?.(nextView && nextView !== 'auth' ? nextView : 'home');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleImportPrototype = async () => {
    setBusy(true);
    try {
      const { importPrototypeDataToAccount } = await import('../utils/prototypeMigrationClient');
      const result = await importPrototypeDataToAccount();
      if (result.ok) {
        setImportDone(
          isAr
            ? 'تم استيراد تقدّمك المحفوظ على هذا الجهاز بنجاح.'
            : 'Your previously saved progress from this device has been imported.'
        );
      } else {
        setError(isAr ? 'تعذّر استيراد السجل المحلي حالياً.' : 'Failed to import local records.');
      }
    } finally {
      setBusy(false);
    }
  };

  const showDemoOption = Boolean(auth?.demoEnabled && typeof auth?.enterDemo === 'function');
  const isReadyLayout = layout === 'ready' || importPrompt;

  const readyKicker = importPrompt
    ? isAr
      ? 'الخطوة الأخيرة'
      : 'Final step'
    : (nextLessonId && LESSON_KICKER_MAP[nextLessonId]
        ? isAr
          ? LESSON_KICKER_MAP[nextLessonId].ar
          : LESSON_KICKER_MAP[nextLessonId].en
        : nextView && VIEW_KICKER_MAP[nextView]
        ? isAr
          ? VIEW_KICKER_MAP[nextView].ar
          : VIEW_KICKER_MAP[nextView].en
        : isAr
        ? 'البداية: مسارات سيميولار'
        : 'Start: SIMULAR Tracks');

  const readyTitle = importPrompt
    ? isAr
      ? 'حسابك جاهز للانطلاق!'
      : 'Your Account Is Ready!'
    : isAr
    ? 'مسارك التفاعلي في سيميولار جاهز!'
    : 'Your SIMULAR Path Is Ready!';

  const readySubtitle = importPrompt
    ? isAr
      ? 'وجدنا تقدّماً محفوظاً على هذا الجهاز يمكنك إضافته إلى حسابك الآن.'
      : 'We found saved progress on this device that you can add to your account.'
    : isAr
    ? 'أنشئ حساباً مجانياً لحفظ مسارك وتقدّمك.'
    : 'Create a free account to save your track and progress.';

  const renderUtilityControls = (variant = 'split') => (
    <div className={`auth-top-utils auth-top-utils--${variant}`}>
      {variant === 'split' && (
        <button
          type="button"
          className="auth-logo-chip"
          onClick={onLogoClick || onCancel}
          aria-label={isAr ? 'SIMULAR — الصفحة التعريفية' : 'SIMULAR — Landing Page'}
          title={isAr ? 'SIMULAR — الصفحة التعريفية' : 'SIMULAR — Landing Page'}
        >
          <SimularLogo variant="compact" size={26} lang={lang} />
        </button>
      )}
      {onToggleLang && (
        <button
          type="button"
          className={`auth-util-btn auth-util-btn--${variant}`}
          onClick={onToggleLang}
          aria-label={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
          title={isAr ? 'Switch to English' : 'التبديل إلى العربية'}
        >
          <Languages size={14} />
          <span>{isAr ? 'EN' : 'عربي'}</span>
        </button>
      )}
      {onToggleTheme && (
        <button
          type="button"
          className={`auth-util-btn auth-util-btn--icon auth-util-btn--${variant}`}
          onClick={onToggleTheme}
          aria-label={isAr ? 'تبديل المظهر' : 'Toggle color theme'}
          title={
            theme === 'light'
              ? isAr
                ? 'الوضع الليلي'
                : 'Dark mode'
              : isAr
              ? 'الوضع النهاري'
              : 'Light mode'
          }
        >
          {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
        </button>
      )}
    </div>
  );

  const renderDemoActionBlock = () =>
    showDemoOption ? (
      <div className="auth-demo-action-group">
        <button
          type="button"
          className="auth-outline-action-btn"
          disabled={busy || demoBusy}
          onClick={handleEnterDemo}
        >
          <span className="auth-outline-action-icon" aria-hidden="true">
            {demoBusy ? <Loader2 size={16} className="spin-icon" /> : <Sparkles size={16} />}
          </span>
          <span className="auth-outline-action-label">
            {isAr ? DEMO_UI_COPY.buttonAr : DEMO_UI_COPY.buttonEn}
          </span>
        </button>
        <p className="auth-demo-note">
          {isAr ? DEMO_UI_COPY.descriptionAr : DEMO_UI_COPY.descriptionEn}
        </p>
      </div>
    ) : null;

  const renderDivider = () => (
    <div className="auth-divider" aria-hidden="true">
      <span>{isAr ? DEMO_UI_COPY.dividerAr : DEMO_UI_COPY.dividerEn}</span>
    </div>
  );

  const renderAuthFields = ({ isReady = false } = {}) => (
    <form onSubmit={handleSubmit} noValidate className="auth-form">
      {!auth?.authConfigured && (
        <div
          className={`alert-box ${showDemoOption ? 'alert-box--info' : 'alert-box--error'}`}
          style={{ fontSize: '0.8rem' }}
        >
          <span>
            {showDemoOption
              ? mode === 'register'
                ? isAr
                  ? 'إنشاء الحسابات الجديدة غير متاح مؤقتاً حالياً. يمكنك الدخول فوراً عبر الحساب التجريبي أعلاه.'
                  : 'Creating new accounts is temporarily unavailable right now. You can enter immediately using the Demo Account above.'
                : mode === 'recover'
                ? isAr
                  ? 'استعادة كلمة المرور غير متاحة مؤقتاً حالياً. يمكنك الدخول فوراً عبر الحساب التجريبي.'
                  : 'Password recovery is temporarily unavailable right now. You can enter immediately using the Demo Account.'
                : isAr
                ? 'تسجيل الدخول بحساب حقيقي غير متاح مؤقتاً حالياً. يمكنك الدخول فوراً عبر الحساب التجريبي أعلاه.'
                : 'Real account sign-in is temporarily unavailable right now. You can enter immediately using the Demo Account above.'
              : isAr
              ? 'تسجيل الدخول غير متاح مؤقتاً في الوقت الحالي. يرجى المحاولة لاحقاً.'
              : 'Account sign-in is temporarily unavailable right now. Please try again later.'}
          </span>
        </div>
      )}

      {mode === 'register' && (
        <label className="auth-field-label">
          <span>{isAr ? 'الاسم الكامل أو المعروض' : 'Display Name'}</span>
          <div className="auth-field-wrap">
            <User size={16} className="auth-field-icon" aria-hidden="true" />
            <input
              type="text"
              required
              maxLength={80}
              autoComplete="name"
              className="input-field auth-icon-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={isAr ? 'مثال: سارة أحمد' : 'Your name'}
            />
          </div>
        </label>
      )}

      <label className="auth-field-label">
        <span>{isAr ? 'عنوان البريد الإلكتروني' : 'Email Address'}</span>
        <div className="auth-field-wrap">
          <Mail size={16} className="auth-field-icon" aria-hidden="true" />
          <input
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            className="input-field auth-icon-input auth-icon-input--email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={isAr ? 'student@simular.edu' : 'student@simular.edu'}
          />
        </div>
      </label>

      {mode !== 'recover' && (
        <label className="auth-field-label">
          <span className="auth-field-label-row">
            <span>{isAr ? 'كلمة المرور' : 'Password'}</span>
            {mode === 'login' && (
              <button
                type="button"
                className="auth-inline-link"
                onClick={() => switchMode('recover', 'split')}
              >
                {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
              </button>
            )}
          </span>
          <div className="auth-password-wrap" dir="ltr">
            <Lock size={15} className="auth-password-lead-icon" aria-hidden="true" />
            <input
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              required
              minLength={mode === 'register' ? 8 : 1}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="input-field auth-password-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'register'
                  ? isAr
                    ? '8 أحرف على الأقل'
                    : 'At least 8 characters'
                  : '••••••••'
              }
            />
            <button
              type="button"
              className="auth-password-toggle"
              aria-label={
                showPassword
                  ? isAr
                    ? 'إخفاء كلمة المرور'
                    : 'Hide password'
                  : isAr
                  ? 'إظهار كلمة المرور'
                  : 'Show password'
              }
              aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
      )}

      {mode === 'register' && (
        <label className="auth-field-label">
          <span>{isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}</span>
          <div className="auth-password-wrap" dir="ltr">
            <Lock size={15} className="auth-password-lead-icon" aria-hidden="true" />
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              dir="ltr"
              required
              minLength={8}
              autoComplete="new-password"
              className="input-field auth-password-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={isAr ? 'أعد كتابة كلمة المرور' : 'Re-enter your password'}
            />
            <button
              type="button"
              className="auth-password-toggle"
              aria-label={
                showConfirmPassword
                  ? isAr
                    ? 'إخفاء تأكيد كلمة المرور'
                    : 'Hide confirm password'
                  : isAr
                  ? 'إظهار تأكيد كلمة المرور'
                  : 'Show confirm password'
              }
              aria-pressed={showConfirmPassword}
              onClick={() => setShowConfirmPassword((v) => !v)}
            >
              {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>
      )}

      {error && (
        <div className="alert-box alert-box--error" role="alert" style={{ fontSize: '0.82rem' }}>
          {error}
        </div>
      )}
      {info && (
        <div className="alert-box alert-box--success" role="status" style={{ fontSize: '0.82rem' }}>
          {info}
        </div>
      )}

      <button
        type="submit"
        className="btn btn--primary auth-primary-btn"
        disabled={busy || demoBusy || !auth?.authConfigured}
      >
        {busy && <Loader2 size={15} className="spin-icon" />}
        <span>
          {mode === 'login'
            ? isAr
              ? 'تسجيل الدخول'
              : 'Sign In'
            : mode === 'register'
            ? isReady
              ? isAr
                ? 'إنشاء الحساب والمتابعة'
                : 'Create Account & Continue'
              : isAr
              ? 'إنشاء الحساب'
              : 'Create Account'
            : isAr
            ? 'إرسال رابط الاستعادة'
            : 'Send Recovery Link'}
        </span>
      </button>
    </form>
  );

  // =========================================================================
  // Layout B — Open-Canvas Track-Ready Screen (Reference 1)
  // =========================================================================
  if (isReadyLayout) {
    return (
      <section className="auth-shell auth-shell--ready">
        <div className="auth-ready-topbar">
          {onCancel ? (
            <button
              type="button"
              className="auth-ready-back"
              onClick={onCancel}
              aria-label={isAr ? 'رجوع' : 'Back'}
              title={isAr ? 'رجوع' : 'Back'}
            >
              <ReadyBackArrow size={19} />
            </button>
          ) : (
            <span className="auth-ready-back-spacer" aria-hidden="true" />
          )}

          <div
            className="auth-ready-progress-track"
            role="progressbar"
            aria-valuenow={importPrompt ? 100 : 88}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={isAr ? 'تقدّم إعداد المسار' : 'Path setup progress'}
          >
            <div
              className="auth-ready-progress-fill"
              style={{ width: importPrompt ? '100%' : '88%' }}
            />
          </div>

          {renderUtilityControls('ready')}
        </div>

        <div className="auth-ready-content">
          <div className="auth-ready-hero">
            <div className="auth-ready-copy">
              <span className="auth-ready-kicker">{readyKicker}</span>
              <h1 className="auth-ready-title">{readyTitle}</h1>
              <p className="auth-ready-subtitle">{readySubtitle}</p>
            </div>
            <div className="auth-ready-mascot" aria-hidden="true">
              <SimoOwl mood="verified" size={68} />
            </div>
          </div>

          <div className="auth-card auth-card--open">
            {importPrompt ? (
              <div className="auth-import-stack">
                <div className="alert-box alert-box--info" style={{ fontSize: '0.84rem' }}>
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <span>
                    {isAr
                      ? 'تم تسجيل دخولك بنجاح! وجدنا تقدّماً محفوظاً على هذا الجهاز. هل ترغب في إضافته إلى حسابك؟'
                      : 'Signed in! We found saved progress on this device. Would you like to add it to your account?'}
                  </span>
                </div>
                {importDone && (
                  <div className="alert-box alert-box--success" style={{ fontSize: '0.82rem' }}>
                    {importDone}
                  </div>
                )}
                {error && (
                  <div className="alert-box alert-box--error" role="alert" style={{ fontSize: '0.82rem' }}>
                    {error}
                  </div>
                )}
                {!importDone && (
                  <button
                    type="button"
                    className="auth-outline-action-btn"
                    disabled={busy}
                    onClick={handleImportPrototype}
                  >
                    {busy ? <Loader2 size={16} className="spin-icon" /> : null}
                    <span className="auth-outline-action-label">
                      {isAr ? 'استيراد التقدّم المحفوظ' : 'Import Saved Progress'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--primary auth-primary-btn"
                  onClick={() => onAuthenticated?.(nextView && nextView !== 'auth' ? nextView : 'home')}
                >
                  {isAr ? 'متابعة إلى المنصة' : 'Continue to Platform'}
                </button>
              </div>
            ) : (
              <>
                {showDemoOption && (
                  <>
                    {renderDemoActionBlock()}
                    {renderDivider()}
                  </>
                )}

                {renderAuthFields({ isReady: true })}

                <p className="auth-card-foot auth-card-foot--ready">
                  <span>{isAr ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}</span>
                  <button
                    type="button"
                    className="auth-inline-link"
                    onClick={() => switchMode('login', 'split')}
                  >
                    {isAr ? 'تسجيل الدخول' : 'Sign in'}
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // Layout A — Full-Bleed Split Auth Canvas (References 2 & 3)
  // =========================================================================
  return (
    <section className="auth-shell auth-shell--split">
      <div className="auth-split-topbar">
        {onCancel ? (
          <button
            type="button"
            className="auth-split-back"
            onClick={onCancel}
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <BackChevron size={18} />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>
        ) : (
          <span />
        )}

        {renderUtilityControls('split')}
      </div>

      <div className="auth-split-grid">
        <div className="auth-card auth-card--floating">
          {mode === 'recover' ? (
            <div className="auth-recover-head">
              <h1 className="auth-recover-title">
                {isAr ? 'استعادة كلمة المرور' : 'Reset Your Password'}
              </h1>
              <p className="auth-recover-subtitle">
                {isAr
                  ? 'أدخل بريدك الإلكتروني لإرسال رابط إعادة تعيين كلمة المرور.'
                  : 'Enter your email address to receive a password reset link.'}
              </p>
              <button
                type="button"
                className="auth-inline-link"
                onClick={() => switchMode('login', 'split')}
              >
                {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
              </button>
            </div>
          ) : (
            <div className="auth-underline-tabs" role="tablist" aria-label={isAr ? 'خيارات الحساب' : 'Account options'}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-underline-tab ${mode === 'login' ? 'is-active' : ''}`}
                onClick={() => switchMode('login', 'split')}
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-underline-tab ${mode === 'register' ? 'is-active' : ''}`}
                onClick={() => switchMode('register', 'split')}
              >
                {isAr ? 'إنشاء حساب' : 'Sign Up'}
              </button>
            </div>
          )}

          {showDemoOption && mode !== 'recover' && (
            <>
              {renderDemoActionBlock()}
              {renderDivider()}
            </>
          )}

          {renderAuthFields({ isReady: false })}

          <p className="auth-card-foot">
            {mode === 'register' ? (
              <>
                <span>{isAr ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}</span>
                <button
                  type="button"
                  className="auth-inline-link"
                  onClick={() => switchMode('login', 'split')}
                >
                  {isAr ? 'تسجيل الدخول' : 'Sign in'}
                </button>
              </>
            ) : (
              <>
                <span>{isAr ? 'ليس لديك حساب؟ ' : "Don't have an account? "}</span>
                <button
                  type="button"
                  className="auth-inline-link"
                  onClick={() => switchMode('register', 'split')}
                >
                  {isAr ? 'إنشاء حساب' : 'Sign up'}
                </button>
              </>
            )}
          </p>
        </div>

        <aside className="auth-split-hero" aria-label={isAr ? 'مزايا سيميولار' : 'SIMULAR highlights'}>
          <div className="auth-hero-owl" aria-hidden="true">
            <SimoOwl mood="idle" size={56} />
          </div>
          <h1 className="auth-split-title">
            {isAr ? 'افتح رحلتك في علوم الحاسب' : 'Unlock Your CS Journey'}
          </h1>
          <ul className="auth-value-list">
            {VALUE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id} className="auth-value-item">
                  <span className="auth-value-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <span>{isAr ? item.ar : item.en}</span>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </section>
  );
}
