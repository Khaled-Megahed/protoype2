import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GitBranch,
} from "lucide-react";
import { SimoOwl } from "../components/brand/SimoOwl";

export function ProgressView({
  lang = "ar",
  completedStagesCount = 1,
  predictionsCorrect = 0,
  predictionsTotal = 0,
  hintCount = 0,
  diagnosedMistakes = [],
  onOpenLesson,
}) {
  const isAr = lang === "ar";
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const accuracy =
    predictionsTotal > 0
      ? Math.round((predictionsCorrect / predictionsTotal) * 100)
      : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <span className="section-kicker">
          <span className="diamond-bullet" />
          <span>
            {isAr ? "تقدّمي وتشخيص الأخطاء" : "Progress & Mistake Diagnosis"}
          </span>
        </span>
        <h1 style={{ margin: "4px 0 0", fontSize: "1.5rem" }}>
          {isAr ? "ملخص الفهم والمراجعة" : "Learning Summary & Review"}
        </h1>
      </div>

      <div className="card kpi-strip">
        <div className="kpi-stat">
          <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
            {isAr ? "مراحل درس المكدس" : "Stack Lesson Stages"}
          </span>
          <span className="kpi-value">{completedStagesCount} / 7</span>{" "}
        </div>
        <div className="kpi-stat">
          <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
            {isAr ? "دقة التوقّعات" : "Prediction Accuracy"}
          </span>
          <span className="kpi-value">
            {predictionsTotal > 0 ? `${accuracy}%` : "—"}
          </span>
        </div>
        <div className="kpi-stat">
          <span style={{ fontSize: "0.78rem", color: "var(--ink-muted)" }}>
            {isAr ? "التلميحات المستخدمة" : "Hints Used"}
          </span>
          <span className="kpi-value">{hintCount}</span>
        </div>
      </div>

      <div className="two-col-grid">
        <div
          className="card card--padded"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <strong style={{ fontSize: "0.96rem" }}>
              {isAr ? "سجل الأخطاء المُصنّفة" : "Diagnosed Mistake Log"}
            </strong>
            <span className="badge badge--mono">
              {diagnosedMistakes.length}
            </span>
          </div>

          {diagnosedMistakes.length === 0 ? (
            <div className="empty-state">
              <SimoOwl mood="verified" size={46} />
              <h4>
                {isAr ? "لا توجد أخطاء مسجلة بعد" : "No mistakes logged yet"}
              </h4>
              <p>
                {isAr
                  ? "ستظهر هنا أي أخطاء توقّع أو برمجة يصنّفها محرك القواعد مع توصية للمراجعة."
                  : "Rule-classified prediction or coding mistakes will appear here."}
              </p>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => onOpenLesson("stack")}
              >
                <span>{isAr ? "افتح درس المكدس" : "Open Stack Lesson"}</span>
                <ArrowIcon size={13} />
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {diagnosedMistakes.map((item, idx) => (
                <div
                  key={`${item.code}-${idx}`}
                  className="alert-box alert-box--warning"
                >
                  <AlertTriangle size={15} />
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      <strong>{item.title || item.code}</strong>
                      <span className="badge badge--mono">{item.code}</span>
                    </div>
                    {item.detail && (
                      <div style={{ fontSize: "0.8rem", marginTop: 2 }}>
                        {item.detail}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="card card--padded"
          style={{ display: "flex", flexDirection: "column", gap: 12 }}
        >
          <strong style={{ fontSize: "0.96rem" }}>
            {isAr ? "المسارات وجسر المعرفة" : "Tracks & Knowledge Bridge"}
          </strong>

          {[
            {
              id: "stack",
              titleAr: "هياكل البيانات: Stack (LIFO)",
              titleEn: "Data Structures: Stack (LIFO)",
              pct: Math.min(100, Math.round((completedStagesCount / 7) * 100)),
              bridgeAr: "يربط مع: تحدي الأقواس المتوازنة",
              bridgeEn: "Bridges to: Balanced Brackets",
            },
            {
              id: "binary-search",
              titleAr: "الخوارزميات: Binary Search",
              titleEn: "Algorithms: Binary Search",
              pct: predictionsTotal > 0 ? 50 : 0,
              bridgeAr: "يربط مع: المصفوفات المرتبة O(log n)",
              bridgeEn: "Bridges to: Sorted Arrays O(log n)",
            },
            {
              id: "cpu-scheduling",
              titleAr: "نظم التشغيل: CPU Scheduling",
              titleEn: "Operating Systems: CPU Scheduling",
              pct: 25,
              bridgeAr: "يربط مع: طابور FIFO (Ready Queue)",
              bridgeEn: "Bridges to: FIFO Ready Queue",
            },
          ].map((track) => (
            <div
              key={track.id}
              style={{
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-subtle)",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <strong style={{ fontSize: "0.86rem" }}>
                  {isAr ? track.titleAr : track.titleEn}
                </strong>
                <span className="badge badge--mono badge--push">
                  <CheckCircle2 size={11} />
                  {track.pct}%
                </span>
              </div>
              <div
                style={{
                  height: 4,
                  borderRadius: 999,
                  background: "var(--bg-inset)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: `${track.pct}%`,
                    background: "var(--brand-primary)",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontSize: "0.76rem",
                    color: "var(--ink-muted)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <GitBranch size={12} />
                  {isAr ? track.bridgeAr : track.bridgeEn}
                </span>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => onOpenLesson(track.id)}
                >
                  {isAr ? "مراجعة" : "Review"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
