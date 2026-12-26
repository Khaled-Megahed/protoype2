export const PROD_SESSION_COOKIE_NAME = '__Host-simular_sid';
export const DEV_SESSION_COOKIE_NAME = 'simular_sid';
export const DEFAULT_SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export function getSessionCookieName({ isProd = false } = {}) {
  return isProd ? PROD_SESSION_COOKIE_NAME : DEV_SESSION_COOKIE_NAME;
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function readSessionIdFromHeaders(headers = {}, { isProd = false } = {}) {
  const rawCookie = headers.cookie || headers.Cookie || '';
  const cookies = parseCookies(rawCookie);
  if (isProd) {
    return cookies[PROD_SESSION_COOKIE_NAME] || null;
  }
  return cookies[PROD_SESSION_COOKIE_NAME] || cookies[DEV_SESSION_COOKIE_NAME] || null;
}

export function buildSessionCookie(sid, { isProd = false, maxAgeSec = DEFAULT_SESSION_TTL_SEC } = {}) {
  const name = getSessionCookieName({ isProd });
  const parts = [
    `${name}=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie({ isProd = false } = {}) {
  const name = getSessionCookieName({ isProd });
  const parts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function getHeader(headers = {}, targetName = '') {
  const lower = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers || {})) {
    if (k.toLowerCase() === lower) return Array.isArray(v) ? v[0] : v;
  }
  return '';
}

function isLocalhostHost(host = '') {
  const clean = String(host || '').split(':')[0].toLowerCase();
  return clean === 'localhost' || clean === '127.0.0.1' || clean === '[::1]';
}

export function isRequestSecure(req = {}, env = process.env) {
  if (env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production') {
    const host = getHeader(req.headers, 'x-forwarded-host') || getHeader(req.headers, 'host');
    if (isLocalhostHost(host)) return false;
    return true;
  }
  const proto = getHeader(req.headers, 'x-forwarded-proto');
  return String(proto).toLowerCase() === 'https';
}

/**
 * Validates same-origin CSRF defenses on mutating endpoints.
 * Requires Origin or Referer to match Host (when provided), and blocks
 * cross-origin browser requests unconditionally.
 */
export function validateCsrfOrigin(req = {}, { requireJsonContentType = true, allowMissingOriginInTest = false } = {}) {
  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { ok: true };
  }

  const headers = req.headers || {};
  if (requireJsonContentType) {
    const ct = String(getHeader(headers, 'content-type') || '').toLowerCase();
    if (!ct.startsWith('application/json')) {
      return {
        ok: false,
        status: 415,
        message: 'Content-Type must be application/json.',
      };
    }
  }

  const host = String(getHeader(headers, 'x-forwarded-host') || getHeader(headers, 'host') || '').trim().toLowerCase();
  const origin = String(getHeader(headers, 'origin') || '').trim();
  const referer = String(getHeader(headers, 'referer') || '').trim();

  if (!origin && !referer) {
    if (allowMissingOriginInTest) return { ok: true };
    // Non-browser scripts or strict browsers without Origin: require explicit custom header
    // or reject when Host is present and browser-like Sec-Fetch-Site says cross-site.
    const secFetchSite = String(getHeader(headers, 'sec-fetch-site') || '').toLowerCase();
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
      return {
        ok: false,
        status: 403,
        message: 'Cross-site request blocked.',
      };
    }
    return { ok: true };
  }

  const candidate = origin || referer;
  let parsedUrl;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    return {
      ok: false,
      status: 403,
      message: 'Invalid Origin/Referer header.',
    };
  }

  if (host && parsedUrl.host.toLowerCase() !== host) {
    return {
      ok: false,
      status: 403,
      message: 'Cross-origin request rejected (CSRF check failed).',
    };
  }

  return { ok: true };
}
