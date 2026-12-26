import { BarChart3, Languages, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import { DEMO_UI_COPY } from '../auth/demoSessionConfig';
import { SimoChatLauncher } from './SimoChatLauncher';
import { SimularLogo } from './brand/SimularLogo';
import { ProfileAvatar } from './profile/ProfileAvatar';

// Preserve the exact 4 primary navigation items for clean desktop & 320px mobile RTL layouts.
const NAV_ITEMS = [
  { id: 'home', ar: 'الرئيسية', en: 'Home' },
  { id: 'explore', ar: 'استكشف الدروس', en: 'Explore Lessons' },
  { id: 'arena', ar: 'ساحة التحديات', arShort: 'التحديات', en: 'Arena' },
  { id: 'workspace', ar: 'المساحة الحرة', en: 'Free Space' },
];

export function AppHeader({
  activeView,
  onNavigate,
  logoDestination = 'landing',
  onLogoClick = null,
  sessionType = 'unauthenticated',
  onOpenAuth = null,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  showAccountControls = false,
  showInternalNav = null,
  showUserControls = null,
  showAuthActions = null,
  showDemoIndicator = null,
  isAuthHydrating = false,
  auth = null,
  profileIdentity = null,
  showSimoLauncher = false,
  simoOpen = false,
  onToggleSimo = null,
  simoLauncherRef = null,
}) {
  const isAr = lang === 'ar';
  const profileLabel = isAr ? 'ملفي الشخصي' : 'Learner Profile';
  const progressLabel = isAr ? 'تقدّمي' : 'Progress';
  const langLabel = isAr ? 'Switch to English' : 'التبديل إلى العربية';
  const logoLabel =
    logoDestination === 'home'
      ? isAr
        ? 'SIMULAR — الرئيسية'
        : 'SIMULAR — Home'
      : isAr
      ? 'SIMULAR — الصفحة التعريفية'
      : 'SIMULAR — Landing Page';
  const demoBadgeLabel = isAr ? DEMO_UI_COPY.badgeAr : DEMO_UI_COPY.badgeEn;

  const isLanding = activeView === 'landing';
  const hasSession = sessionType === 'authenticated' || sessionType === 'demo';
  const isDemo = sessionType === 'demo';
  const canShowInternalNav =
    typeof showInternalNav === 'boolean'
      ? showInternalNav
      : !showAccountControls || (!isAuthHydrating && hasSession);
  const canShowUserControls =
    typeof showUserControls === 'boolean'
      ? showUserControls
      : !showAccountControls || (!isAuthHydrating && hasSession);
  const canShowAuthActions =
    typeof showAuthActions === 'boolean'
      ? showAuthActions
      : showAccountControls && !isAuthHydrating && !hasSession;
  const canShowDemoIndicator =
    typeof showDemoIndicator === 'boolean'
      ? showDemoIndicator
      : showAccountControls && isDemo;
  const openAuthView = (mode) => (onOpenAuth ? onOpenAuth(mode) : onNavigate('auth'));

  return (
    <header
      className={`top-nav ${isLanding ? 'top-nav--landing' : ''} ${
        !canShowInternalNav ? 'top-nav--public' : ''
      }`}
    >
      <div className="top-nav-inner">
        <div className="nav-start-cluster">
          <button
            type="button"
            className="nav-brand-btn"
            onClick={onLogoClick || (() => onNavigate(logoDestination))}
            title={logoLabel}
            aria-label={logoLabel}
          >
            <SimularLogo variant="compact" size={32} lang={lang} />
          </button>

          {canShowInternalNav && (
            <nav className="nav-links" aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'}>
              {NAV_ITEMS.map((item) => {
                const isActive =
                  activeView === item.id || (item.id === 'workspace' && activeView === 'ide');
                const fullLabel = isAr ? item.ar : item.en;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-link ${isActive ? 'is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={isAr && item.arShort ? fullLabel : undefined}
                    onClick={() => onNavigate(item.id)}
                  >
                    {isAr && item.arShort ? (
                      <>
                        <span className="nav-label-full">{item.ar}</span>
                        <span className="nav-label-short" aria-hidden="true">
                          {item.arShort}
                        </span>
                      </>
                    ) : (
                      fullLabel
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="nav-utilities">
          {isLanding && canShowInternalNav && (
            <button
              type="button"
              className="btn btn--sm btn--primary nav-landing-cta"
              onClick={() => onNavigate('home')}
            >
              <span>{isAr ? 'ابدأ التعلّم' : 'Start Learning'}</span>
            </button>
          )}

          {showSimoLauncher && onToggleSimo && canShowUserControls && (
            <SimoChatLauncher
              variant="header"
              lang={lang}
              open={simoOpen}
              onOpen={onToggleSimo}
              buttonRef={simoLauncherRef}
            />
          )}

          {canShowDemoIndicator && (
            <span
              className="nav-demo-pill"
              title={
                isAr
                  ? 'أنت تتصفح بحساب تجريبي مؤقت'
                  : 'Exploring with a temporary demo account'
              }
            >
              {demoBadgeLabel}
            </span>
          )}

          {canShowUserControls && profileIdentity && (
            <button
              type="button"
              className={`btn btn--sm btn--subtle nav-profile-btn ${activeView === 'profile' ? 'is-active' : ''}`}
              aria-current={activeView === 'profile' ? 'page' : undefined}
              onClick={() => onNavigate('profile')}
              title={profileLabel}
              aria-label={profileLabel}
            >
              <ProfileAvatar
                avatarId={profileIdentity.avatarId || 'simo-owl'}
                size={22}
                title={profileIdentity.displayName || profileLabel}
              />
              <span className="nav-profile-name">
                {profileIdentity.displayName || (isAr ? 'ملفي' : 'Profile')}
              </span>
            </button>
          )}

          {canShowUserControls && (
            <button
              type="button"
              className={`btn btn--sm btn--subtle nav-progress-btn ${activeView === 'progress' ? 'is-active' : ''}`}
              aria-current={activeView === 'progress' ? 'page' : undefined}
              onClick={() => onNavigate('progress')}
              title={progressLabel}
              aria-label={progressLabel}
            >
              <BarChart3 size={14} />
              <span className="nav-util-label">{progressLabel}</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn--sm btn--subtle nav-lang-btn"
            onClick={onToggleLang}
            title={langLabel}
            aria-label={langLabel}
          >
            <Languages size={14} className="nav-lang-icon" />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>

          <button
            type="button"
            className="btn btn--sm btn--icon btn--subtle"
            onClick={onToggleTheme}
            title={
              theme === 'light'
                ? isAr
                  ? 'الوضع الليلي'
                  : 'Dark mode'
                : isAr
                ? 'الوضع النهاري'
                : 'Light mode'
            }
            aria-label={isAr ? 'تبديل المظهر' : 'Toggle color theme'}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          {showAccountControls && auth && canShowAuthActions && (
            <div className="nav-auth-actions">
              <button
                type="button"
                className="btn btn--sm btn--subtle nav-auth-btn"
                onClick={() => openAuthView('login')}
              >
                <LogIn size={14} />
                <span>{isAr ? 'دخول' : 'Sign In'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary nav-auth-btn nav-signup-btn"
                onClick={() => openAuthView('register')}
              >
                <UserPlus size={14} />
                <span>{isAr ? 'حساب جديد' : 'Sign Up'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {canShowDemoIndicator && (
        <div className="nav-demo-mobile-bar" role="status">
          <span>
            {isAr
              ? 'أنت تتصفح حالياً عبر حساب تجريبي مؤقت'
              : 'Exploring with a temporary demo account'}
          </span>
        </div>
      )}
    </header>
  );
}
