import crypto from 'node:crypto';
import { isRequestSecure, parseCookies, validateCsrfOrigin } from '../auth/cookieUtils.js';
import { getGuestQuotaConfig } from './quotaConfig.js';

export const PROD_GUEST_COOKIE_NAME = '__Host-simular_gid';
export const DEV_GUEST_COOKIE_NAME = 'simular_gid';

export function getGuestCookieName({ isProd = false } = {}) {
  return isProd ? PROD_GUEST_COOKIE_NAME : DEV_GUEST_COOKIE_NAME;
}

export function hashGuestToken(gid) {
  return crypto.createHash('sha256').update(String(gid), 'utf8').digest('hex');
}

export function hashClientIp(ip = '127.0.0.1') {
  const clean = String(ip || '127.0.0.1').trim().toLowerCase() || '127.0.0.1';
  return crypto.createHash('sha256').update(`simular-ip:${clean}`, 'utf8').digest('hex').slice(0, 32);
}

export function extractClientIp(req = {}) {
  const headers = req.headers || {};
  const xff = headers['x-forwarded-for'] || headers['X-Forwarded-For'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = headers['x-real-ip'] || headers['X-Real-Ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

export function readGuestTokenFromHeaders(headers = {}, { isProd = false } = {}) {
  const rawCookie = headers.cookie || headers.Cookie || '';
  const cookies = parseCookies(rawCookie);
  if (isProd) {
    return cookies[PROD_GUEST_COOKIE_NAME] || null;
  }
  return cookies[PROD_GUEST_COOKIE_NAME] || cookies[DEV_GUEST_COOKIE_NAME] || null;
}

export function buildGuestCookie(gid, { isProd = false, maxAgeSec = 86400 } = {}) {
  const name = getGuestCookieName({ isProd });
  const parts = [
    `${name}=${encodeURIComponent(gid)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearGuestCookie({ isProd = false } = {}) {
  const name = getGuestCookieName({ isProd });
  const parts = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

/**
 * In-memory anonymous guest session store.
 * Tracks unpredictable opaque session tokens strictly by SHA-256 hash, with
 * server-side expiration and revocation. Never represents an authenticated account.
 */
export class MemoryGuestSessionStore {
  constructor({ ttlSec = 86400, nowFn = Date.now } = {}) {
    this.ttlSec = ttlSec;
    this.nowFn = nowFn;
    this.sessions = new Map(); // gidHash -> session record
  }

  createSession({ ipHash = null } = {}) {
    const nowMs = this.nowFn();
    const gid = crypto.randomBytes(32).toString('base64url');
    const gidHash = hashGuestToken(gid);
    const guestId = `guest_${crypto.randomUUID()}`;
    const expiresAtMs = nowMs + this.ttlSec * 1000;
    const record = {
      gidHash,
      guestId,
      ipHash,
      createdAtMs: nowMs,
      lastSeenAtMs: nowMs,
      expiresAtMs,
      revokedAtMs: null,
    };
    this.sessions.set(gidHash, record);
    return { gid, ...record };
  }

  getSession(gid) {
    if (!gid || typeof gid !== 'string') return null;
    const gidHash = hashGuestToken(gid);
    const rec = this.sessions.get(gidHash);
    if (!rec) return null;
    if (rec.revokedAtMs !== null) return null;
    const nowMs = this.nowFn();
    if (rec.expiresAtMs <= nowMs) return null;
    rec.lastSeenAtMs = nowMs;
    return { ...rec };
  }

  revokeSession(gid) {
    if (!gid || typeof gid !== 'string') return false;
    const gidHash = hashGuestToken(gid);
    const rec = this.sessions.get(gidHash);
    if (!rec || rec.revokedAtMs !== null) return false;
    rec.revokedAtMs = this.nowFn();
    rec.lastSeenAtMs = rec.revokedAtMs;
    return true;
  }

  purgeExpired() {
    const nowMs = this.nowFn();
    let removed = 0;
    for (const [k, rec] of this.sessions.entries()) {
      if (rec.expiresAtMs <= nowMs || rec.revokedAtMs !== null) {
        this.sessions.delete(k);
        removed += 1;
      }
    }
    return removed;
  }
}

export function ensureGuestSession(req, deps) {
  const store = deps.guestStore;
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const ttlSec = deps.quotaConfig?.guestSessionTtlSec || getGuestQuotaConfig().guestSessionTtlSec;
  const clientIp = extractClientIp(req);
  const ipHash = hashClientIp(clientIp);

  const existingToken = readGuestTokenFromHeaders(req.headers, { isProd });
  if (existingToken) {
    const existing = store.getSession(existingToken);
    if (existing) {
      return {
        ok: true,
        principalType: 'guest',
        authenticated: false,
        guestId: existing.guestId,
        gid: existingToken,
        expiresAt: new Date(existing.expiresAtMs).toISOString(),
        isNew: false,
        isProd,
        setCookie: null,
        clientIp,
        ipHash,
      };
    }
  }

  const created = store.createSession({ ipHash });
  return {
    ok: true,
    principalType: 'guest',
    authenticated: false,
    guestId: created.guestId,
    gid: created.gid,
    expiresAt: new Date(created.expiresAtMs).toISOString(),
    isNew: true,
    isProd,
    setCookie: buildGuestCookie(created.gid, { isProd, maxAgeSec: ttlSec }),
    clientIp,
    ipHash,
  };
}

export function requireExistingGuestSession(req, deps) {
  const store = deps.guestStore;
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const token = readGuestTokenFromHeaders(req.headers, { isProd });
  if (!token) {
    return { ok: false, status: 401, code: 'GUEST_SESSION_REQUIRED', message: 'Guest session cookie required.' };
  }
  const existing = store.getSession(token);
  if (!existing) {
    return { ok: false, status: 401, code: 'GUEST_SESSION_INVALID', message: 'Guest session expired or revoked.' };
  }
  const clientIp = extractClientIp(req);
  return {
    ok: true,
    principalType: 'guest',
    authenticated: false,
    guestId: existing.guestId,
    gid: token,
    expiresAt: new Date(existing.expiresAtMs).toISOString(),
    isNew: false,
    isProd,
    setCookie: null,
    clientIp,
    ipHash: hashClientIp(clientIp),
  };
}

function buildGuestQuotaSnapshot(guest, deps) {
  const cfg = deps.quotaConfig || getGuestQuotaConfig();
  const limiter = deps.rateLimiter;
  if (!limiter) return null;

  return {
    simo: limiter.getStatus(`simo:guest:${guest.guestId}`, {
      limit: cfg.simo.sessionDailyLimit,
      windowMs: 24 * 60 * 60 * 1000,
    }),
    ide: limiter.getStatus(`ide:guest:${guest.guestId}`, {
      limit: cfg.ide.sessionPerMin,
      windowMs: 60 * 1000,
    }),
    arena: limiter.getStatus(`arena:guest:${guest.guestId}`, {
      limit: cfg.arena.sessionPerHour,
      windowMs: 60 * 60 * 1000,
    }),
  };
}

export function handleGuestSessionGet(req, deps) {
  const guest = ensureGuestSession(req, deps);
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };
  if (guest.setCookie) headers['Set-Cookie'] = guest.setCookie;

  return {
    status: 200,
    headers,
    body: {
      principalType: 'guest',
      authenticated: false,
      guestId: guest.guestId,
      expiresAt: guest.expiresAt,
      isNew: guest.isNew,
      quotas: buildGuestQuotaSnapshot(guest, deps),
      notice: 'Anonymous guest session only — clearing browser cookies/storage will reset session ownership.',
    },
  };
}

export function handleGuestSessionRevoke(req, deps) {
  const csrf = validateCsrfOrigin(req, { requireJsonContentType: false });
  if (!csrf.ok) {
    return {
      status: csrf.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { message: csrf.message } },
    };
  }
  const isProd = Boolean(deps.isProd ?? isRequestSecure(req));
  const token = readGuestTokenFromHeaders(req.headers, { isProd });
  const revoked = token ? deps.guestStore.revokeSession(token) : false;

  return {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Set-Cookie': buildClearGuestCookie({ isProd }),
    },
    body: {
      revoked,
      principalType: null,
      authenticated: false,
    },
  };
}
