import fs from 'node:fs';
import path from 'node:path';

export const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
]);

export const MAX_BODY_BYTES = 128 * 1024;
export const UPSTREAM_TIMEOUT_MS = 15000;
export const OVERLOAD_COOLDOWN_MS = 60000;

const modelCooldowns = new Map();
let warnedLegacyKey = false;

export function clearModelCooldowns() {
  modelCooldowns.clear();
}

function readEnvFileVar(filePath, varName) {
  try {
    if (!fs.existsSync(filePath)) return '';
    const content = fs.readFileSync(filePath, 'utf8');
    const regex = new RegExp(`^${varName}\\s*=\\s*(.+)$`, 'm');
    const match = content.match(regex);
    if (!match) return '';
    return match[1].trim().replace(/^['"]|['"]$/g, '');
  } catch {
    return '';
  }
}

export function resolveServerGeminiKey({
  cwd = process.cwd(),
  env = process.env,
  allowLegacyViteKey = true,
} = {}) {
  const serverEnvKey = (env.GEMINI_API_KEY || '').trim();
  if (serverEnvKey) return serverEnvKey;

  const envLocalServerKey = readEnvFileVar(path.join(cwd, '.env.local'), 'GEMINI_API_KEY');
  if (envLocalServerKey) return envLocalServerKey;

  const envFileServerKey = readEnvFileVar(path.join(cwd, '.env'), 'GEMINI_API_KEY');
  if (envFileServerKey) return envFileServerKey;

  if (!allowLegacyViteKey) return '';

  const legacyKey =
    (env.VITE_GEMINI_API_KEY || '').trim() ||
    readEnvFileVar(path.join(cwd, '.env.local'), 'VITE_GEMINI_API_KEY') ||
    readEnvFileVar(path.join(cwd, '.env'), 'VITE_GEMINI_API_KEY');

  if (legacyKey && !warnedLegacyKey) {
    warnedLegacyKey = true;
    console.warn(
      '[simo-gemini-proxy] Legacy VITE_GEMINI_API_KEY detected in local env. ' +
        'Rename it to GEMINI_API_KEY (server-only) and rotate the key after previous client-side bundling.'
    );
  }

  return legacyKey;
}

export function handleGeminiStatus({ keyResolver = () => resolveServerGeminiKey() } = {}) {
  const configured = Boolean((keyResolver() || '').trim());
  return {
    status: 200,
    body: { configured },
  };
}

function normalizeCandidateModels(parsed) {
  const rawList = Array.isArray(parsed?.models)
    ? parsed.models
    : typeof parsed?.model === 'string'
    ? [parsed.model]
    : [];

  const unique = [];
  const seen = new Set();
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!ALLOWED_GEMINI_MODELS.has(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    unique.push(trimmed);
  }
  return unique;
}

function orderByCooldown(models, nowMs) {
  const healthy = [];
  const cooled = [];
  for (const m of models) {
    const failedAt = modelCooldowns.get(m);
    if (typeof failedAt === 'number' && nowMs - failedAt < OVERLOAD_COOLDOWN_MS) {
      cooled.push(m);
    } else {
      if (failedAt !== undefined) modelCooldowns.delete(m);
      healthy.push(m);
    }
  }
  return [...healthy, ...cooled];
}

export async function handleGeminiGenerate({
  rawBody = '',
  fetchImpl = fetch,
  keyResolver = () => resolveServerGeminiKey(),
  nowFn = Date.now,
  allowByokOverride = false,
  quotaCheck = null,
  maxOutputTokens = null,
  maxInputChars = null,
} = {}) {
  const bodyStr = typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody ?? {});
  if (Buffer.byteLength(bodyStr, 'utf8') > MAX_BODY_BYTES) {
    return {
      status: 413,
      body: { error: { message: 'Request payload exceeds maximum allowed size.' } },
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(bodyStr || '{}');
  } catch {
    return {
      status: 400,
      body: { error: { message: 'Invalid JSON request body.' } },
    };
  }

  const candidateModels = normalizeCandidateModels(parsed);
  if (candidateModels.length === 0) {
    return {
      status: 400,
      body: { error: { message: 'Unsupported Gemini model requested.' } },
    };
  }

  const payload = parsed?.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Array.isArray(payload.contents)) {
    return {
      status: 400,
      body: { error: { message: 'Invalid Gemini payload: contents array is required.' } },
    };
  }

  if (Number.isFinite(maxInputChars) && maxInputChars > 0) {
    let totalChars = 0;
    for (const turn of payload.contents) {
      if (Array.isArray(turn?.parts)) {
        for (const p of turn.parts) {
          if (typeof p?.text === 'string') totalChars += p.text.length;
        }
      }
    }
    if (totalChars > maxInputChars) {
      return {
        status: 413,
        body: { error: { code: 'INPUT_TOO_LARGE', message: 'Prompt exceeds maximum allowed length.' } },
      };
    }
  }

  const safePayload =
    Number.isFinite(maxOutputTokens) && maxOutputTokens > 0
      ? {
          ...payload,
          generationConfig: {
            ...(payload.generationConfig && typeof payload.generationConfig === 'object'
              ? payload.generationConfig
              : {}),
            maxOutputTokens: Math.min(
              maxOutputTokens,
              Number(payload.generationConfig?.maxOutputTokens) || maxOutputTokens
            ),
          },
        }
      : payload;

  let activeQuota = null;
  if (typeof quotaCheck === 'function') {
    const quota = await quotaCheck();
    activeQuota = quota?.quota || quota || null;
    if (quota && quota.allowed === false) {
      return {
        status: 429,
        headers: { 'Retry-After': String(quota.retryAfterSec || 3600) },
        body: {
          error: {
            code: quota.reason || 'SIMO_QUOTA_EXCEEDED',
            message: 'Simo AI usage quota reached. Switching to local knowledge base fallback.',
          },
          quota: activeQuota,
        },
      };
    }
  }

  const overrideKey =
    allowByokOverride && typeof parsed?.overrideKey === 'string' ? parsed.overrideKey.trim() : '';
  const apiKey = overrideKey || (keyResolver() || '').trim();
  if (!apiKey) {
    return {
      status: 401,
      body: { error: { message: 'Missing Gemini API key.' }, quota: activeQuota },
    };
  }

  const nowMs = nowFn();
  const orderedModels = orderByCooldown(candidateModels, nowMs);
  const attempts = [];
  let lastStatus = 502;
  let lastMessage = 'All Gemini models failed.';

  for (const model of orderedModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    try {
      const upstream = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(safePayload),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      const text = await upstream.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = null;
      }

      if (upstream.ok) {
        const meta = {
          model,
          fallbackFrom: attempts.map((a) => a.model),
          ...(activeQuota ? { quota: activeQuota } : {}),
        };
        const body =
          data && typeof data === 'object' && !Array.isArray(data)
            ? { ...data, _simoMeta: meta }
            : { _simoMeta: meta };
        return { status: 200, body };
      }

      lastStatus = upstream.status || 502;
      lastMessage = data?.error?.message || `Gemini HTTP ${lastStatus} (${model})`;
      attempts.push({ model, status: lastStatus });

      // Invalid/revoked API key: fail immediately instead of hammering all fallback models.
      if (lastStatus === 401 || lastStatus === 403) {
        return {
          status: lastStatus,
          body: data || { error: { message: lastMessage } },
        };
      }

      if (lastStatus === 503 || lastStatus === 429) {
        modelCooldowns.set(model, nowFn());
      }
    } catch (err) {
      lastStatus = err?.name === 'TimeoutError' ? 504 : 502;
      lastMessage = err?.message || `Proxy error calling ${model}.`;
      attempts.push({ model, status: lastStatus });
    }
  }

  return {
    status: lastStatus,
    body: {
      error: {
        message: lastMessage,
        attempts,
      },
    },
  };
}
