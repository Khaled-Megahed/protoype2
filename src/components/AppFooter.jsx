import { Languages, Moon, ShieldCheck, Sun } from "lucide-react";
import { SimularLogo } from "./brand/SimularLogo";

export function AppFooter({
  lang = "ar",
  theme = "light",
  onNavigate,
  onOpenLesson,
  onToggleLang,
  onToggleTheme,
}) {
  const isAr = lang === "ar";

  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        {/* Column 1: Brand + Simo + Mission */}
        <div className="footer-col">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <SimularLogo variant="full" size={34} lang={lang} />
          </div>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "0.83rem",
              color: "var(--ink-secondary)",
              maxWidth: "34ch",
            }}
          >
            {isAr
              ? "منصة عربية تفاعلية لفهم علوم الحاسب بالتجربة والرسم خطوة بخطوة، مع الحفاظ على المصطلحات التقنية بالإنجليزية."
              : "An Arabic-first interactive CS learning platform combining step-by-step visualization, hands-on code, and AI testing."}
          </p>
        </div>

        {/* Column 2: Platform Links */}
        <div className="footer-col">
          <h4 className="footer-col-title">
            <span className="diamond-bullet" />
            <span>{isAr ? "أقسام المنصة" : "Platform"}</span>
          </h4>
          <ul className="footer-link-list">
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("home")}
              >
                {isAr ? "الرئيسية" : "Student Home"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("explore")}
              >
                {isAr ? "استكشف الدروس" : "Explore Lessons"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("lab")}
              >
                {isAr ? "المختبر الذكي (اختبار سيمو)" : "AI Testing Lab"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("workspace")}
              >
                {isAr ? "المساحة الحرة" : "Free Space"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("design-system")}
              >
                {isAr ? "دليل الهوية ونظام التصميم" : "Brand & Design System"}
              </button>
            </li>
          </ul>
        </div>

        {/* Column 3: Study Tracks */}
        <div className="footer-col">
          <h4 className="footer-col-title">
            <span className="diamond-bullet" />
            <span>{isAr ? "دروس متاحة" : "Interactive Lessons"}</span>
          </h4>
          <ul className="footer-link-list">
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onOpenLesson("stack")}
              >
                {isAr ? "المكدس (Stack — LIFO)" : "Stack (LIFO)"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onOpenLesson("binary-search")}
              >
                {isAr ? "البحث الثنائي (Binary Search)" : "Binary Search"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onOpenLesson("cpu-scheduling")}
              >
                {isAr ? "جدولة المعالج (CPU Scheduling)" : "CPU Scheduling"}
              </button>
            </li>
            <li>
              <button
                type="button"
                className="footer-link-btn"
                onClick={() => onNavigate("progress")}
              >
                {isAr ? "تقرير التقدّم والأخطاء" : "Progress & Diagnosis"}
              </button>
            </li>
          </ul>
        </div>

        {/* Column 4: University Credits & Runtime Notice */}
        <div className="footer-col">
          <h4 className="footer-col-title">
            <span className="diamond-bullet" />
            <span>{isAr ? "عن المشروع" : "Graduation Project"}</span>
          </h4>
          <div
            style={{
              fontSize: "0.82rem",
              color: "var(--ink-secondary)",
              lineHeight: 1.55,
            }}
          >
            <div>
              {isAr
                ? "كلية الحاسبات والمعلومات — جامعة المنصورة"
                : "Faculty of Computers & Information — Mansoura University"}
            </div>
            <div
              style={{
                marginTop: 4,
                color: "var(--ink-muted)",
                fontSize: "0.78rem",
              }}
            >
              {isAr
                ? "إشراف: أ.د/ رشا صقر • م/ سيف هشام"
                : "Supervised by Prof. Rasha Sakr & TA. Seif Hisham"}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                marginTop: 8,
                fontSize: "0.75rem",
                color: "var(--ink-muted)",
              }}
            >
              <ShieldCheck
                size={14}
                style={{ color: "var(--brand-primary)", flexShrink: 0 }}
              />
              <span>
                {isAr
                  ? "يعمل Python محلياً عبر Pyodide Web Worker."
                  : "Python runs locally in a Pyodide Web Worker."}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="site-footer-bottom">
        <div className="site-footer-bottom-inner">
          <span>
            © 2026 SIMULAR (سيميولار) —{" "}
            {isAr
              ? "جميع الحقوق محفوظة لمشروع التخرج"
              : "Graduation Project Prototype"}
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={onToggleLang}
            >
              <Languages size={13} />
              <span>{isAr ? "English" : "العربية"}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              onClick={onToggleTheme}
            >
              {theme === "light" ? <Moon size={13} /> : <Sun size={13} />}
              <span>
                {theme === "light"
                  ? isAr
                    ? "ليلي"
                    : "Dark"
                  : isAr
                    ? "نهاري"
                    : "Light"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
