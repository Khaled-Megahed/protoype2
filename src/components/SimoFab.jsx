import { SimoOwl } from "./brand/SimoOwl";

export function SimoFab({ onClick, lang = "ar" }) {
  const label = lang === "ar" ? "اسأل سيمو" : "Ask Simo";
  return (
    <button
      type="button"
      className="simo-fab"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <SimoOwl mood="idle" size={36} />
    </button>
  );
}
