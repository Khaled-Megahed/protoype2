import {
  handleGeminiGenerate,
  MAX_BODY_BYTES,
  resolveServerGeminiKey,
} from '../server/geminiProxyCore.js';
import { validateCsrfOrigin } from '../server/auth/cookieUtils.js';
import { resolveServerPrincipal } from '../server/auth/serverPrincipalResolver.js';
import { getBffRuntime, readRequestBody } from '../server/bffRuntime.js';
import { enforceGuestAndIpLimit } from '../server/guest/rateLimiter.js';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: { message: 'Method not allowed.' } }));
    return;
  }

  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) {
    res.statusCode = csrf.status;
    res.end(JSON.stringify({ error: { message: csrf.message } }));
    return;
  }

  let rawBody = '';
  try {
    rawBody = await readRequestBody(req, MAX_BODY_BYTES);
  } catch (err) {
    if (err?.code === 'PAYLOAD_TOO_LARGE') {
      res.statusCode = 413;
      res.end(JSON.stringify({ error: { message: 'Request payload exceeds maximum allowed size.' } }));
      return;
    }
    res.statusCode = 400;
    res.end(JSON.stringify({ error: { message: 'Failed to read request body.' } }));
    return;
  }

  let parsedBody = null;
  try {
    parsedBody = JSON.parse(rawBody || '{}');
  } catch {
    parsedBody = null;
  }

  const runtime = getBffRuntime();
  const principal = await resolveServerPrincipal(req, runtime, { parsedBody });
  if (!principal.ok) {
    res.statusCode = principal.status;
    res.end(JSON.stringify(principal.body));
    return;
  }

  const cfg = runtime.quotaConfig?.simo;
  const result = await handleGeminiGenerate({
    rawBody,
    keyResolver: () => resolveServerGeminiKey({ allowLegacyViteKey: false }),
    allowByokOverride: false,
    maxOutputTokens: cfg?.maxOutputTokens || 1024,
    maxInputChars: cfg?.maxInputChars || 12000,
    quotaCheck: runtime.rateLimiter
      ? () =>
          enforceGuestAndIpLimit({
            limiter: runtime.rateLimiter,
            scope: 'simo',
            principalId: principal.principalId,
            ipHash: principal.ipHash,
            sessionLimit: cfg?.sessionDailyLimit || 15,
            sessionWindowMs: 24 * 60 * 60 * 1000,
            ipLimit: cfg?.ipHourlyLimit || 30,
            ipWindowMs: 60 * 60 * 1000,
          })
      : null,
  });

  res.statusCode = result.status;
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  res.end(JSON.stringify(result.body));
}
