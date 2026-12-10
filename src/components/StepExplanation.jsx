import { AlertCircle, BookOpenCheck, Code2 } from "lucide-react";
import { SimoOwl } from "./brand/SimoOwl";

function fmt(val) {
  if (val === null || val === undefined) return "None";
  if (typeof val === "string") return `"${val}"`;
  if (typeof val === "boolean") return val ? "True" : "False";
  if (Array.isArray(val) || typeof val === "object") return JSON.stringify(val);
  return String(val);
}

function buildExplanation(event, hasExecuted, lang, initialStack = []) {
  const isAr = lang === "ar";

  if (!event) {
    return {
      title: !hasExecuted
        ? isAr
          ? "جاهز للتشغيل"
          : "Ready to Execute"
        : initialStack.length
          ? isAr
            ? `البداية: الـ Stack = [${initialStack.join(", ")}]`
            : `Start: Stack = [${initialStack.join(", ")}]`
          : isAr
            ? "البداية: الـ Stack فارغ []"
            : "Start: Empty Stack []",
      body: !hasExecuted
        ? isAr
          ? 'اضغط "تشغيل" لتشاهد حركة الـ Stack خطوة بخطوة.'
          : "Click Run to trace execution step by step."
        : isAr
          ? "استخدم أزرار التحكم لتشاهد كل خطوة وتفهم ماذا تغيّر."
          : "Use the controls to step through each change.",
      tone: "info",
      mood: "idle",
    };
  }

  if (event.explanationAr || event.explanationEn) {
    return {
      title: isAr ? `الخطوة ${event.step}` : `Step ${event.step}`,
      body: isAr ? event.explanationAr : event.explanationEn,
      tone: event.op === "not-found" ? "warning" : "info",
      mood: event.op === "found" || event.op === "sorted" ? "verified" : "idle",
    };
  }

  const stack = Array.isArray(event.stack)
    ? event.stack
    : Array.isArray(event.queue)
      ? event.queue
      : [];
  const stackStr = `[${stack.map(fmt).join(", ")}]`;
  const valStr = fmt(event.value);
  const resStr = fmt(event.result);

  if (event.error) {
    return {
      title: isAr
        ? `خطأ: ${event.op}() والـ Stack فارغ!`
        : `Fault: ${event.op}() on empty structure`,
      body: isAr
        ? `حاولنا تنفيذ ${event.op}() بينما لا يوجد أي عنصر في الأعلى، وهذا يسبب Stack Underflow. افحص is_empty() أولاً.`
        : `${event.op}() triggered Stack Underflow; guard with is_empty() first.`,
      tone: "error",
      mood: "diagnose",
      stackStr,
      resultText: "IndexError",
    };
  }

  switch (event.op) {
    case "push":
      return {
        title: `push(${valStr})`,
        body: isAr
          ? `وضعنا ${valStr} فوق القمة (Top)، فأصبح عدد العناصر ${stack.length}.`
          : `Placed ${valStr} on Top; total items = ${stack.length}.`,
        tone: "success",
        mood: "verified",
        stackStr,
        resultText: "None",
      };
    case "enqueue":
      return {
        title: `enqueue(${valStr})`,
        body: isAr
          ? `أضفنا ${valStr} في نهاية الـ Queue (Rear)، فأصبح عدد العناصر ${stack.length}.`
          : `Added ${valStr} at Rear; total items = ${stack.length}.`,
        tone: "success",
        mood: "verified",
        stackStr,
        resultText: "None",
      };
    case "pop":
      return {
        title: `pop() ← ${resStr}`,
        body: isAr
          ? `أزلنا العنصر العلوي (${resStr}) وأرجعناه؛ بقي ${stack.length} عنصر.`
          : `Removed Top (${resStr}) and returned it; ${stack.length} left.`,
        tone: "warning",
        mood: "idle",
        stackStr,
        resultText: resStr,
      };
    case "dequeue":
      return {
        title: `dequeue() ← ${resStr}`,
        body: isAr
          ? `خرج (${resStr}) من مقدمة الـ Queue (Front) لأنه أول من دخل.`
          : `Removed (${resStr}) from Front (FIFO).`,
        tone: "warning",
        mood: "idle",
        stackStr,
        resultText: resStr,
      };
    case "peek":
    case "front":
      return {
        title: `${event.op}() ← ${resStr}`,
        body: isAr
          ? `قرأنا (${resStr}) فقط لنعرف قيمتها دون حذفها.`
          : `Inspected (${resStr}) without removing it.`,
        tone: "info",
        mood: "idle",
        stackStr,
        resultText: resStr,
      };
    case "is_empty":
      return {
        title: `is_empty() ← ${resStr}`,
        body: isAr
          ? `فحصنا هل الـ Stack فارغ أم لا، فكانت النتيجة ${resStr}.`
          : `Checked if empty → ${resStr}.`,
        tone: "info",
        mood: "idle",
        stackStr,
        resultText: resStr,
      };
    default:
      return {
        title: `${event.op}`,
        body: `${event.op}`,
        tone: "info",
        mood: "idle",
        stackStr,
        resultText: resStr,
      };
  }
}

export function StepExplanation({
  currentEvent = null,
  hasExecuted = false,
  lang = "ar",
  stack = [],
}) {
  const info = buildExplanation(currentEvent, hasExecuted, lang, stack);

  return (
    <div
      className={`alert-box alert-box--${info.tone}`}
      style={{ flexDirection: "column", gap: 6 }}
    >
      <div
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <SimoOwl mood={info.mood} size={28} />
          {info.tone === "error" ? (
            <AlertCircle size={15} style={{ color: "var(--state-error)" }} />
          ) : (
            <BookOpenCheck
              size={15}
              style={{ color: "var(--brand-primary)" }}
            />
          )}
          <strong dir="ltr" style={{ fontSize: "0.86rem" }}>
            {info.title}
          </strong>
        </div>

        {currentEvent && typeof currentEvent.sourceLine === "number" && (
          <span className="badge badge--mono badge--brand">
            <Code2 size={12} />
            line {currentEvent.sourceLine}
          </span>
        )}
      </div>

      <p
        style={{
          margin: 0,
          fontSize: "0.84rem",
          color: "var(--ink-secondary)",
        }}
      >
        {info.body}
      </p>

      {info.tone === "error" && info.stackStr && (
        <div
          dir="ltr"
          className="font-mono"
          style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}
        >
          Return: {info.resultText} • State: {info.stackStr}
        </div>
      )}
    </div>
  );
}
