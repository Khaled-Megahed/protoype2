/**
 * Multi-Model Gemini API Client Adapter for Simo Tutor.
 * - Routes ALL browser requests through the authenticated server-side proxy
 *   (/api/simo-gemini) using HttpOnly session cookies (`credentials: 'include'`).
 * - Private API keys and BYOK keys are NEVER stored in sessionStorage/localStorage
 *   or sent directly from the browser in production.
 */

const DEEP_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

const FAST_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
];

/**
 * Production BYOK removed: browser never stores or forwards Gemini API keys.
 * Kept as a safe compatibility stub returning explicit override only for Node unit tests.
 */
export function getConfiguredGeminiKey(overrideKey = '') {
  if (typeof window === 'undefined' && typeof overrideKey === 'string' && overrideKey.trim()) {
    return overrideKey.trim();
  }
  return '';
}

export function saveSessionGeminiKey() {
  return false;
}

export function clearSessionGeminiKey() {
  // No-op: BYOK session storage has been removed in Account-First mode.
}

export async function checkGeminiAvailability() {
  if (typeof window === 'undefined') return false;
  try {
    const res = await fetch('/api/simo-gemini/status', {
      credentials: 'include',
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.configured);
  } catch {
    return false;
  }
}

function selectModelChain(
  question = '',
  route = 'auto',
  hasCode = false,
  hasPageContext = false
) {
  if (route === 'deep') return DEEP_MODELS;
  if (route === 'fast') return FAST_MODELS;

  const q = String(question || '').toLowerCase();
  const asksAboutPage =
    hasPageContext &&
    /هنا|ده|دي|هذه|هذا|السلايد|الجدول|الشاشه|الشاشة|الصفحه|الصفحة|اللي قدامي|this|here|slide|table|screen|page|above|current/.test(
      q
    );
  const needsDeepReasoning =
    hasCode ||
    asksAboutPage ||
    q.length > 65 ||
    /فرق|مقارن|مقابل|ليش|ليه|لماذا|كود|خطأ|ذاكره|ذاكرة|رام|مؤشر|vs|compare|differ|code|debug|why|error|ram|pylist|call stack|linked|underflow|overflow/.test(
      q
    );

  return needsDeepReasoning ? DEEP_MODELS : FAST_MODELS;
}

async function sendGenerateContent({ models, payload, overrideKey }) {
  const inBrowser = typeof window !== 'undefined';

  if (inBrowser) {
    try {
      const proxyRes = await fetch('/api/simo-gemini', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ models, payload }),
        signal: AbortSignal.timeout(22000),
      });

      const textBody = await proxyRes.text();
      let data = null;
      try {
        data = JSON.parse(textBody);
      } catch {
        data = null;
      }
      return {
        ok: proxyRes.ok,
        status: proxyRes.status,
        data,
        usedModel: data?._simoMeta?.model || models[0],
      };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        data: { error: { message: err?.message || 'Unable to reach Simo server proxy.' } },
        usedModel: null,
      };
    }
  }

  // Non-browser Node calls only (e.g. local scripts/tests with explicit server key)
  const cleanKey = getConfiguredGeminiKey(overrideKey);
  if (!cleanKey) {
    return {
      ok: false,
      status: 401,
      data: { error: { message: 'Missing Gemini API key.' } },
      usedModel: null,
    };
  }

  let lastStatus = 502;
  let lastData = { error: { message: 'Gemini API request failed.' } };

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.ok) {
        return { ok: true, status: res.status, data, usedModel: model };
      }

      lastStatus = res.status;
      lastData = data || { error: { message: `Gemini HTTP ${res.status} (${model})` } };
      if (res.status === 401 || res.status === 403) {
        break;
      }
    } catch (err) {
      lastStatus = err?.name === 'TimeoutError' ? 504 : 502;
      lastData = { error: { message: err?.message || `Network error calling ${model}.` } };
    }
  }

  return { ok: false, status: lastStatus, data: lastData, usedModel: null };
}

export async function callGeminiWithRag({
  apiKey = '',
  question,
  history = [],
  ragContext = '',
  lang = 'ar',
  route = 'auto',
  hasCode = false,
  hasPageContext = false,
}) {
  const cleanKey = getConfiguredGeminiKey(apiKey);
  const isBrowser = typeof window !== 'undefined';

  if (!cleanKey && !isBrowser) {
    return { ok: false, error: 'Missing Gemini API key.' };
  }

  const languageRule =
    lang === 'ar'
      ? 'Respond naturally in warm, conversational, easy-to-understand Arabic mixed with accurate English technical identifiers (`Stack`, `push()`, `pop()`, `O(1)`, `PyListObject`).'
      : 'Respond naturally in warm, conversational, clear English with accurate CS and memory-level terminology.';

  const systemPrompt = [
    'You are Simo, the always-available smart Computer Science assistant owl across all SIMULAR pages (Home, Explore Lessons, interactive Lessons, Free Workspace, Container IDE, Arena, and Progress & Diagnosis).',
    languageRule,
    'Conversation & Page Awareness rules:',
    '- You CAN directly see the student’s current screen via `Current Lesson & Page Resources`, `Visible Page Content Currently On Screen`, `Live Page State (Structured)`, `Live Execution Snapshot`, and `Student Python Code Currently in IDE`.',
    '- Whenever the student uses references like "this", "here", "this lesson", "this page", "this table", "this error", "this question", "ده/دي/هنا/الدرس ده/الصفحة دي/الجدول", resolve them directly from those context sections without ever asking the student to copy-paste what is on their screen.',
    '- NEVER repeat robotic self-introductions like "أهلاً بك! أنا سيمو" or "Hello, I am Simo" after the first turn or on follow-ups; jump straight into answering cleanly.',
    '- Continue multi-turn conversations naturally, building directly on prior turns.',
    '- Ground technical accuracy in the provided Knowledge Base Excerpts internally, without citing textbook names, authors, or section numbers in your reply.',
    '- Interactive Guided Visualization Lessons: Whenever `Available Live Visualizer Actions On Screen` is listed AND the student asks you to explain an algorithm/concept, give more explanation, show another example, walk through step-by-step, or demonstrate/manipulate the visualizer, generate a 3–6 step interactive mini-lesson (Setup -> Live Step-by-Step Manipulations -> Key Takeaway) in ONE fenced ```simo-demo JSON block at the very end using ONLY listed action types. `simoAction` may be a single action object, an array of action objects (use `delayMs` e.g. 0, 40, 220 after switching component/input), or `null` for pure intro/summary narration steps. Cross-component switching rule: if the student asks to demonstrate a specific structure/algorithm different from the currently open one (e.g., `push 99` / Stack while on CPU Scheduler, Queue while on Stack, or Bubble Sort while on CPU), ALWAYS switch first with `{"type":"switch_component","value":"stack"|"queue"|"array"|"cpu","delayMs":0}` before running the action — never substitute an analogy on the wrong visualizer! Example:\n```simo-demo\n{"titleAr":"...","titleEn":"...","steps":[{"target":"viz-stage","mood":"idle","titleAr":"...","titleEn":"...","textAr":"...","textEn":"...","simoAction":[{"type":"switch_component","value":"array","delayMs":0},{"type":"set_array_algo","value":"binary-search","delayMs":30},{"type":"set_array_input","array":"4, 10, 18, 25","target":18,"delayMs":60},{"type":"timeline_step","step":0,"delayMs":220}]},{"target":"viz-stage","mood":"predict","titleAr":"...","titleEn":"...","textAr":"...","textEn":"...","simoAction":{"type":"timeline_step","step":1,"delayMs":240}}]}\n```.',
    '- Pedagogical guard: if stage is 4, `challengeMode` is `balanced-brackets`, `hot-potato-queue`, `linear-search-challenge`, or `binary-search-challenge`, or an active Quick Check question is shown, NEVER spoil the complete solution or correct choice; guide with invariants, hints, or small pseudo-steps.',
  ].join('\n');

  const trimmedHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((h) => h && typeof h.text === 'string' && h.text.trim())
        .map((h) => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.text.trim() }],
        }))
    : [];

  const currentUserTurn = {
    role: 'user',
    parts: [
      {
        text: `${ragContext}\n\nStudent Question:\n${question}`,
      },
    ],
  };

  const payload = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [...trimmedHistory, currentUserTurn],
    generationConfig: {
      temperature: 0.65,
      maxOutputTokens: 2048,
    },
  };

  const models = selectModelChain(question, route, hasCode, hasPageContext);

  try {
    const res = await sendGenerateContent({
      models,
      payload,
      overrideKey: cleanKey,
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        quotaExhausted: res.status === 429,
        quota: res.data?.quota || null,
        error: res.data?.error?.message || `Gemini HTTP ${res.status}`,
      };
    }

    const text =
      res.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || '';

    if (!text) {
      return {
        ok: false,
        quotaExhausted: false,
        quota: res.data?._simoMeta?.quota || null,
        error: `Empty response from ${res.usedModel || models[0]}.`,
      };
    }

    return {
      ok: true,
      text,
      model: res.usedModel || models[0],
      quota: res.data?._simoMeta?.quota || null,
    };
  } catch (err) {
    return { ok: false, error: err?.message || 'Gemini API request failed.' };
  }
}
