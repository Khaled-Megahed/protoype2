import { Languages, Moon, ShieldCheck, Sun } from 'lucide-react';
import { SimoOwl } from './brand/SimoOwl';
import { SimularLogo } from './brand/SimularLogo';

export function AppFooter({
  lang = 'ar',
  theme = 'light',
  onNavigate,
  logoDestination = 'landing',
  onLogoClick = null,
  onOpenLesson,
  onToggleLang,
  onToggleTheme,
}) {
  const isAr = lang === 'ar';
  const logoLabel =
    logoDestination === 'home'
      ? isAr
        ? 'SIMULAR — الرئيسية'
        : 'SIMULAR — Home'
      : isAr
      ? 'SIMULAR — الصفحة التعريفية'
      : 'SIMULAR — Landing Page';

  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        {/* Column 1: Brand + Simo + Mission */}
        <div className="footer-col">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="nav-brand-btn"
              onClick={onLogoClick || (() => onNavigate(logoDestination))}
              title={logoLabel}
              aria-label={logoLabel}
            >
              <SimularLogo variant="full" size={34} lang={lang} />
            </button>
            <SimoOwl mood="idle" size={34} />
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '0.83rem', color: 'var(--ink-secondary)', maxWidth: '34ch' }}>
            {isAr
              ? 'منصة عربية تفاعلية لفهم علوم الحاسب بالتجربة والرسم خطوة بخطوة.'
              : 'An Arabic-first interactive CS learning platform combining step-by-step visualization, hands-on coding, and guided checks.'}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            <ShieldCheck size={14} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span>
              {isAr
                ? 'جرّب أفكارك، وشاهد نتائج تشغيل الكود، وتابع تقييم حلولك في تجربة تعليمية واحدة.'
                : 'Test your ideas, see live code results, and track feedback on your solutions in one learning experience.'}
            </span>
          </div>
        </div>

        {/* Column 2: Platform Links */}
        <div className="footer-col">
          <h4 className="footer-col-title">
            <span className="diamond-bullet" />
            <span>{isAr ? 'أقسام المنصة' : 'Platform'}</span>
          </h4>
          <ul className="footer-link-list">
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('home')}>
                {isAr ? 'الرئيسية' : 'Student Home'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('explore')}>
                {isAr ? 'استكشف الدروس' : 'Explore Lessons'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('workspace')}>
                {isAr ? 'المساحة الحرة' : 'Free Space'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('ide')}>
                {isAr ? 'محرر بايثون' : 'Python IDE'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('arena')}>
                {isAr ? 'ساحة التحديات (Arena)' : 'SIMULAR Arena'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('profile')}>
                {isAr ? 'ملفي الشخصي' : 'My Profile'}
              </button>
            </li>
          </ul>
        </div>

        {/* Column 3: Study Tracks */}
        <div className="footer-col">
          <h4 className="footer-col-title">
            <span className="diamond-bullet" />
            <span>{isAr ? 'دروس متاحة' : 'Interactive Lessons'}</span>
          </h4>
          <ul className="footer-link-list">
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('ds-intro')}>
                {isAr ? 'مقدمة في هياكل البيانات' : 'Data Structures Intro'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('stack')}>
                {isAr ? 'المكدس (Stack — LIFO)' : 'Stack (LIFO)'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('queue')}>
                {isAr ? 'الطابور (Queue — FIFO)' : 'Queue (FIFO)'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('algo-intro')}>
                {isAr ? 'مقدمة في الخوارزميات' : 'Algorithms Intro'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('linear-search')}>
                {isAr ? 'البحث الخطي (Linear Search)' : 'Linear Search'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('binary-search')}>
                {isAr ? 'البحث الثنائي (Binary Search)' : 'Binary Search'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onOpenLesson('cpu-scheduling')}>
                {isAr ? 'جدولة المعالج (CPU Scheduling)' : 'CPU Scheduling'}
              </button>
            </li>
            <li>
              <button type="button" className="footer-link-btn" onClick={() => onNavigate('progress')}>
                {isAr ? 'تقرير التقدّم والأخطاء' : 'Progress & Diagnosis'}
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="site-footer-bottom">
        <div className="site-footer-bottom-inner">
          <span>
            {isAr
              ? '© 2026 SIMULAR (سيميولار) — جميع الحقوق محفوظة'
              : '© 2026 SIMULAR — All rights reserved'}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="btn btn--sm btn--ghost" onClick={onToggleLang}>
              <Languages size={13} />
              <span>{isAr ? 'English' : 'العربية'}</span>
            </button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={onToggleTheme}>
              {theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
              <span>{theme === 'light' ? (isAr ? 'ليلي' : 'Dark') : isAr ? 'نهاري' : 'Light'}</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
