import { useState } from "react";
import { Languages, Menu, Moon, Sun, X } from "lucide-react";
import { SimularLogo } from "./brand/SimularLogo";

const NAV_ITEMS = [
  { id: "home", ar: "الرئيسية", en: "Home" },
  { id: "explore", ar: "استكشف الدروس", en: "Explore Lessons" },
  { id: "lab", ar: "المختبر الذكي", en: "AI Lab" },
  { id: "workspace", ar: "المساحة الحرة", en: "Free Space" },
  { id: "progress", ar: "تقدّمي", en: "Progress" },
];

export function AppHeader({
  activeView,
  onNavigate,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
}) {
  const isAr = lang === "ar";
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="top-nav">
      <div className="top-nav-inner">
        <button
          type="button"
          className="nav-brand-btn"
          onClick={() => {
            onNavigate(item.id);
            setMenuOpen(false);
          }}
          title="SIMULAR"
        >
          <SimularLogo variant="compact" size={32} lang={lang} />
        </button>

        <nav
          className={`nav-links ${menuOpen ? "is-open" : ""}`}
          aria-label="Main navigation"
        >
          {" "}
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-link ${isActive ? "is-active" : ""}`}
                onClick={() => onNavigate(item.id)}
              >
                {isAr ? item.ar : item.en}
              </button>
            );
          })}
        </nav>

        <div className="nav-utilities">
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            onClick={onToggleLang}
            title={isAr ? "Switch to English" : "التبديل إلى العربية"}
          >
            <Languages size={14} />
            <span>{isAr ? "EN" : "عربي"}</span>
          </button>

          <button
            type="button"
            className="btn btn--sm btn--icon btn--subtle"
            onClick={onToggleTheme}
            title={
              theme === "light"
                ? isAr
                  ? "الوضع الليلي"
                  : "Dark mode"
                : isAr
                  ? "الوضع النهاري"
                  : "Light mode"
            }
            aria-label="Toggle color theme"
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <button
            type="button"
            className="btn btn--sm btn--icon btn--subtle nav-menu-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={isAr ? "القائمة" : "Menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
}
