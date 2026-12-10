import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  XCircle,
} from "lucide-react";
import { SimoOwl } from "../components/brand/SimoOwl";

export function StudentHomeView({
  lang = "ar",
  activeLessonId = "stack",
  completedStagesCount = 1,
  predictionsCorrect = 0,
  predictionsTotal = 0,
  savedLabsCount = 0,
  onOpenLesson,
  onNavigate,
  onRecordDailyChallenge,
}) {
  const isAr = lang === "ar";
  const [dailyPick, setDailyPick] = useState(null);
  const [dailyChecked, setDailyChecked] = useState(false);

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const accuracyPct =
    predictionsTotal > 0
      ? Math.round((predictionsCorrect / predictionsTotal) * 100)
      : 0;

  const dailyAnswerCorrect = dailyChecked && dailyPick === "mid-19";

  const handleDailyVerify = () => {
    if (!dailyPick) return;
    setDailyChecked(true);
    if (onRecordDailyChallenge) {
      onRecordDailyChallenge(dailyPick === "mid-19");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <span className="section-kicker">
          <span className="diamond-bullet" />
          <span>
            {isAr ? "مرحباً بك في سيميولار" : "Welcome back to SIMULAR"}
          </span>
        </span>
        <h1 style={{ margin: "4px 0 0", fontSize: "1.5rem" }}>
          {isAr
            ? "أكمل رحلتك أو اختبر توقّعك الآن"
            : "Resume your lab or test a quick trace"}
        </h1>
      </div>

      <div className="home-grid">
        {/* Left: Calm Continue Card + Borderless Typographic Metrics */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            className="card card--padded"
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <span className="badge badge--brand">
                {isAr ? "الدرس النشط" : "Active Lesson"}
              </span>
              <span className="badge badge--mono">
                {completedStagesCount} / 7
              </span>
            </div>

            <div>
              <h2 style={{ margin: 0, fontSize: "1.18rem" }}>
                {activeLessonId === "cpu-scheduling"
                  ? isAr
                    ? "جدولة المعالج: FCFS و Round Robin"
                    : "CPU Scheduling: FCFS & Round Robin"
                  : activeLessonId === "binary-search"
                    ? isAr
                      ? "البحث الثنائي (Binary Search)"
                      : "Binary Search (O(log n))"
                    : isAr
                      ? "فهم المكدس (Stack & LIFO) وتحدي الأقواس"
                      : "Understanding the Stack (LIFO) & Balanced Brackets"}
              </h2>
              <p
                style={{
                  margin: "5px 0 0",
                  fontSize: "0.85rem",
                  color: "var(--ink-secondary)",
                }}
              >
                {isAr
                  ? "تابع الشرح التفاعلي، اختبر توقّعاتك، ونفّذ كود بايثون متزامناً مع الذاكرة."
                  : "Continue through theory, predictions, and synchronized Python execution."}
              </p>
            </div>

            <div
              style={{
                height: 5,
                borderRadius: 999,
                background: "var(--bg-subtle)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.min(100, Math.round((completedStagesCount / 7) * 100))}%`,
                  background: "var(--brand-primary)",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onOpenLesson(activeLessonId)}
              >
                <span>{isAr ? "متابعة المختبر" : "Resume Lab"}</span>
                <ArrowIcon size={15} />
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("lab")}
              >
                <span>{isAr ? "اختبار سيمو AI" : "Simo AI Lab"}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("workspace")}
              >
                <FlaskConical size={15} />
                <span>{isAr ? "المساحة الحرة" : "Free Space"}</span>
              </button>
            </div>
          </div>

          <div className="card kpi-strip">
            <div className="kpi-stat">
              <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                {isAr ? "مراحل الدرس" : "Lesson Stages"}
              </span>
              <span className="kpi-value">{completedStagesCount} / 7</span>{" "}
            </div>
            <div className="kpi-stat">
              <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                {isAr ? "دقة التوقّعات" : "Accuracy"}
              </span>
              <span className="kpi-value">
                {predictionsTotal > 0 ? `${accuracyPct}%` : "—"}
              </span>
            </div>
            <div className="kpi-stat">
              <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
                {isAr ? "تجارب محفوظة" : "Saved Labs"}
              </span>
              <span className="kpi-value">{savedLabsCount}</span>
            </div>
          </div>
        </div>

        {/* Right: Quick Trace Check with Simo */}
        <div
          className="card card--padded"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <SimoOwl
              mood={
                !dailyChecked
                  ? "predict"
                  : dailyAnswerCorrect
                    ? "verified"
                    : "diagnose"
              }
              size={40}
            />
            <div>
              <span className="badge badge--predict">
                {isAr ? "تحدي سريع" : "Quick Trace"}
              </span>
              <h3 style={{ margin: "2px 0 0", fontSize: "0.96rem" }}>
                {isAr
                  ? "أوجد 19 في Binary Search"
                  : "Locate 19 in Binary Search"}
              </h3>
            </div>
          </div>

          <div
            className="arabesque-stage"
            style={{
              padding: 12,
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div className="array-cells-row">
              {[3, 7, 11, 15, 19, 22, 30].map((v, i) => (
                <div key={v} className="array-cell-col">
                  <div
                    className={`array-cell-box ${v === 15 ? "is-compare" : ""}`}
                    style={{ width: 36, height: 36, fontSize: "0.82rem" }}
                  >
                    {v}
                  </div>
                  <span
                    className="font-mono"
                    style={{ fontSize: "0.65rem", color: "var(--ink-muted)" }}
                  >
                    [{i}]
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: "0.83rem",
              color: "var(--ink-secondary)",
            }}
          >
            {isAr
              ? "المنتصف الأول arr[3] = 15. إلى أي نصف يتجه البحث للوصول إلى 19؟"
              : "First midpoint arr[3] = 15. Which half does Binary Search explore for 19?"}
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {[
              {
                id: "left-7",
                ar: "النصف الأيسر [0..2]",
                en: "Left half [0..2]",
              },
              {
                id: "mid-19",
                ar: "النصف الأيمن [4..6]",
                en: "Right half [4..6]",
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip-btn ${dailyPick === opt.id ? "is-active" : ""}`}
                style={{ justifyContent: "flex-start", padding: "8px 12px" }}
                onClick={() => {
                  setDailyPick(opt.id);
                  setDailyChecked(false);
                }}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn--signal"
            disabled={!dailyPick}
            onClick={handleDailyVerify}
          >
            {isAr ? "تحقق" : "Verify"}
          </button>

          {dailyChecked && (
            <div
              className={`alert-box ${dailyAnswerCorrect ? "alert-box--success" : "alert-box--error"}`}
            >
              {dailyAnswerCorrect ? (
                <CheckCircle2 size={16} />
              ) : (
                <XCircle size={16} />
              )}
              <span style={{ fontSize: "0.82rem" }}>
                {dailyAnswerCorrect
                  ? isAr
                    ? "دقيق! بما أن 19 > 15 نستبعد النصف الأيسر."
                    : "Correct! Since 19 > 15, we discard the left half."
                  : isAr
                    ? "قارن 19 مع 15: القيمة المطلوبة أكبر من المنتصف."
                    : "Compare 19 with 15: target is greater than midpoint."}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
