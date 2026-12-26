import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { extractClientIp, hashClientIp } from '../guest/guestSessionStore.js';
import {
  buildClearSessionCookie,
  isRequestSecure,
  parseCookies,
  validateCsrfOrigin,
} from './cookieUtils.js';
import { generateOpaqueSessionId, isProductionEnv } from './cryptoVault.js';
import { DEVELOPMENT_USER } from './authModeConfig.js';

export const DEMO_SESSION_COOKIE_NAME = 'simular_demo_sid';
export const DEMO_SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours
const DEMO_TOKEN_PREFIX = 'd1';
const DEMO_ENTER_IP_LIMIT_PER_HOUR = 20;
const DEMO_ENTER_WINDOW_MS = 60 * 60 * 1000;
const DEFAULT_DEMO_STATE_PATH = path.resolve(
  process.cwd(),
  '.simular-dev-data/auth/demo-sessions.json'
);

let ephemeralDevSigningKey = null;

/**
 * Isolated temporary Demo Account identity.
 * Explicitly marked as `demo` and NOT authenticated (`isAuthenticated: false`).
 *
 * Removal guide: disable via `ENABLE_DEMO_ACCOUNT=false` (server) +
 * `VITE_ENABLE_DEMO_ACCOUNT=false` (client), or remove this file and its hooks.
 */
export const DEMO_USER = Object.freeze({
  id: DEVELOPMENT_USER.id,
  displayName: 'Demo Account',
  email: '',
  isAuthenticated: false,
  isDemoAccount: true,
  isDevelopmentIdentity: true,
  authProvider: 'demo',
});

/**
 * Resolves the 32-byte HMAC-SHA256 signing key for stateless demo session cookies.
 * - Production fails closed (returns `null`) unless `DEMO_SESSION_SECRET` or
 *   `SESSION_ENCRYPTION_KEY` (>= 16 chars) is explicitly configured.
 * - Non-production falls back to an ephemeral in-process CSPRNG key.
 */
export function resolveDemoSigningKey(env = process.env) {
  const rawDemo = String(env.DEMO_SESSION_SECRET || '').trim();
  const rawSession = String(env.SESSION_ENCRYPTION_KEY || '').trim();
  const raw = rawDemo.length >= 16 ? rawDemo : rawSession.length >= 16 ? rawSession : '';
  if (raw) {
    return crypto
      .createHash('sha256')
      .update(`simular-demo-session-hmac-v1:${raw}`, 'utf8')
      .digest();
  }
  if (isProductionEnv(env)) return null;
  if (!ephemeralDevSigningKey) {
    ephemeralDevSigningKey = crypto.randomBytes(32);
  }
  return ephemeralDevSigningKey;
}

/**
 * Mints a stateless HMAC-SHA256 signed demo session token (`d1.<payload>.<sig>`).
 * Works seamlessly across stateless Vercel Serverless Function instances without
 * relying on shared memory, local disk, or fake JWTs/Supabase tokens.
 */
export function createSignedDemoToken({
  env = process.env,
  nowFn = Date.now,
  ttlSec = DEMO_SESSION_TTL_SEC,
} = {}) {
  const key = resolveDemoSigningKey(env);
  if (!key) return null;
  const nowMs = nowFn();
  const sid = crypto.randomBytes(16).toString('base64url');
  const iat = Math.floor(nowMs / 1000);
  const exp = Math.floor((nowMs + Math.max(1, ttlSec) * 1000) / 1000);
  const payload = { v: 1, t: 'demo', sid, uid: DEMO_USER.id, iat, exp };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', key)
    .update(`${DEMO_TOKEN_PREFIX}.${payloadB64}`, 'utf8')
    .digest('base64url');
  return {
    token: `${DEMO_TOKEN_PREFIX}.${payloadB64}.${sigB64}`,
    sid,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

/**
 * Verifies a stateless HMAC-SHA256 signed demo session token using constant-time comparison.
 */
export function verifySignedDemoToken(token, { env = process.env, nowFn = Date.now } = {}) {
  if (typeof token !== 'string' || !token.startsWith(`${DEMO_TOKEN_PREFIX}.`)) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== DEMO_TOKEN_PREFIX || !parts[1] || !parts[2]) return null;
  const key = resolveDemoSigningKey(env);
  if (!key) return null;

  const expectedSigBuf = crypto
    .createHmac('sha256', key)
    .update(`${parts[0]}.${parts[1]}`, 'utf8')
    .digest();
  let providedSigBuf;
  try {
    providedSigBuf = Buffer.from(parts[2], 'base64url');
  } catch {
    return null;
  }
  if (
    providedSigBuf.length !== expectedSigBuf.length ||
    !crypto.timingSafeEqual(providedSigBuf, expectedSigBuf)
  ) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (
    !payload ||
    payload.v !== 1 ||
    payload.t !== 'demo' ||
    payload.uid !== DEMO_USER.id ||
    typeof payload.sid !== 'string' ||
    payload.sid.length < 12 ||
    !Number.isFinite(payload.exp)
  ) {
    return null;
  }
  if (payload.exp * 1000 <= nowFn()) return null;

  return {
    sid: payload.sid,
    userId: payload.uid,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

/**
 * Single authoritative server-side check for whether temporary demo access is allowed.
 * - Non-production: defaults to `true` unless `ENABLE_DEMO_ACCOUNT` is `'false'`/`'0'`.
 * - Production: defaults to `false`; requires BOTH explicit
 *   `ENABLE_DEMO_ACCOUNT=true` (or `'1'`) AND a valid signing secret
 *   (`DEMO_SESSION_SECRET` or `SESSION_ENCRYPTION_KEY`).
 */
export function isDemoAccountAllowed(env = process.env) {
  const raw = env.ENABLE_DEMO_ACCOUNT;
  if (isProductionEnv(env)) {
    const explicitlyOn = raw === 'true' || raw === '1';
    if (!explicitlyOn) return false;
    return Boolean(resolveDemoSigningKey(env));
  }
  if (raw === 'false' || raw === '0') return false;
  return true;
}

export function readDemoSessionIdFromHeaders(headers = {}) {
  const rawCookie = headers?.cookie || headers?.Cookie || '';
  const cookies = parseCookies(rawCookie);
  return cookies[DEMO_SESSION_COOKIE_NAME] || null;
}

export function buildDemoSessionCookie(
  sid,
  { isSecure = false, maxAgeSec = DEMO_SESSION_TTL_SEC } = {}
) {
  const parts = [
    `${DEMO_SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearDemoSessionCookie({ isSecure = false } = {}) {
  const parts = [
    `${DEMO_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

function hashDemoSid(sid) {
  return crypto.createHash('sha256').update(String(sid || '')).digest('hex');
}

function resolveCookieSecure(req, deps) {
  const env = deps?.env || process.env;
  if (isRequestSecure(req, env)) return true;
  if (deps?.isProd) {
    const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').split(':')[0].toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]';
  }
  return false;
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Demo session store supporting:
 * - Stateless HMAC-SHA256 tokens across Vercel Serverless instances
 * - Optional local disk persistence for legacy unsigned dev sessions
 * - Best-effort in-process revocation tracking
 */
export class DemoSessionStore {
  constructor({ filePath = DEFAULT_DEMO_STATE_PATH, persist = true, nowFn = Date.now } = {}) {
    this.filePath = filePath;
    this.persist = persist;
    this.nowFn = nowFn;
    this.sessions = new Map();
    this.revokedHashes = new Set();
    if (this.persist) {
      this._load();
    }
  }

  _load() {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && parsed.sessions && typeof parsed.sessions === 'object') {
        const nowMs = this.nowFn();
        for (const [sidHash, entry] of Object.entries(parsed.sessions)) {
          if (entry && !entry.revokedAt && Number.isFinite(Date.parse(entry.expiresAt)) && Date.parse(entry.expiresAt) > nowMs) {
            this.sessions.set(sidHash, entry);
          }
        }
      }
    } catch {
      this.sessions = new Map();
    }
  }

  _save() {
    if (!this.persist) return;
    try {
      atomicWriteJson(this.filePath, {
        version: 1,
        sessions: Object.fromEntries(this.sessions.entries()),
      });
    } catch {
      // Ignore non-fatal local dev / read-only filesystem write contention
    }
  }

  createSession({ ttlSec = DEMO_SESSION_TTL_SEC } = {}) {
    const sid = generateOpaqueSessionId();
    const sidHash = hashDemoSid(sid);
    const nowMs = this.nowFn();
    const expiresAt = new Date(nowMs + ttlSec * 1000).toISOString();
    this.sessions.set(sidHash, {
      userId: DEMO_USER.id,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt,
      revokedAt: null,
    });
    this._save();
    return { sid, expiresAt };
  }

  getSession(sid) {
    if (!sid || typeof sid !== 'string') return null;
    const sidHash = hashDemoSid(sid);
    if (this.revokedHashes.has(sidHash)) return null;
    const entry = this.sessions.get(sidHash);
    if (!entry || entry.revokedAt) return null;
    const expMs = Date.parse(entry.expiresAt);
    if (!Number.isFinite(expMs) || expMs <= this.nowFn()) {
      this.sessions.delete(sidHash);
      this._save();
      return null;
    }
    return { ...entry, sidHash };
  }

  isRevoked(sid) {
    if (!sid || typeof sid !== 'string') return false;
    const sidHash = hashDemoSid(sid);
    if (this.revokedHashes.has(sidHash)) return true;
    const entry = this.sessions.get(sidHash);
    return Boolean(entry?.revokedAt);
  }

  revokeSession(sid) {
    if (!sid || typeof sid !== 'string') return false;
    const sidHash = hashDemoSid(sid);
    this.revokedHashes.add(sidHash);
    const entry = this.sessions.get(sidHash);
    if (entry && !entry.revokedAt) {
      entry.revokedAt = new Date(this.nowFn()).toISOString();
      this._save();
    }
    return true;
  }

  resetForTests() {
    this.sessions.clear();
    this.revokedHashes.clear();
  }
}

export const defaultDemoSessionStore = new DemoSessionStore({
  persist: !isProductionEnv(process.env) && process.env.VERCEL !== '1',
});

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
    body,
  };
}

function getDemoStore(deps) {
  return deps?.demoSessionStore || defaultDemoSessionStore;
}

function resolveDemoEnabled(deps) {
  const env = deps?.env || process.env;
  if (typeof deps?.demoEnabled === 'boolean') return deps.demoEnabled;
  return isDemoAccountAllowed(env);
}

/**
 * Validates the incoming temporary demo session cookie.
 * - Accepts HMAC-signed stateless `d1.*` tokens across all environments when demo is enabled.
 * - Allows legacy unsigned local dev cookies strictly in non-production.
 */
export function resolveActiveDemoSession(req, deps = {}) {
  const env = deps?.env || process.env;
  const isProd = Boolean(deps?.isProd ?? isProductionEnv(env));
  if (!resolveDemoEnabled(deps)) return null;

  const sid = readDemoSessionIdFromHeaders(req?.headers || {});
  if (!sid) return null;

  const store = getDemoStore(deps);
  if (store.isRevoked(sid)) return null;

  let expiresAt = null;
  if (sid.startsWith(`${DEMO_TOKEN_PREFIX}.`)) {
    const verified = verifySignedDemoToken(sid, { env, nowFn: deps?.nowFn || Date.now });
    if (!verified) return null;
    expiresAt = verified.expiresAt;
  } else {
    if (isProd) return null;
    const record = store.getSession(sid);
    if (!record) return null;
    expiresAt = record.expiresAt;
  }

  return {
    sid,
    user: { ...DEMO_USER, isDevelopmentIdentity: true },
    session: {
      mode: 'demo',
      provider: 'demo',
      sessionType: 'demo',
      isDemoSession: true,
      isDevelopmentSession: !isProd,
      userId: DEMO_USER.id,
      expiresAt,
    },
  };
}

/**
 * Revokes any active demo cookie and returns the clearing `Set-Cookie` header value.
 */
export function revokeActiveDemoSession(req, deps = {}) {
  const sid = readDemoSessionIdFromHeaders(req?.headers || {});
  if (sid) {
    getDemoStore(deps).revokeSession(sid);
  }
  const isSecure = resolveCookieSecure(req, deps);
  return buildClearDemoSessionCookie({ isSecure });
}

/**
 * `POST /api/auth/demo` — Starts an isolated temporary demo session.
 * Allowed in production ONLY when explicitly enabled via `ENABLE_DEMO_ACCOUNT=true`
 * and backed by a server signing secret (`DEMO_SESSION_SECRET` or `SESSION_ENCRYPTION_KEY`).
 */
export async function handleAuthEnterDemo(req, deps = {}) {
  const env = deps?.env || process.env;
  const isProd = Boolean(deps?.isProd ?? isProductionEnv(env));

  if (!resolveDemoEnabled(deps)) {
    return jsonReply(403, {
      error: {
        code: 'DEMO_ACCOUNT_DISABLED',
        message: 'Temporary demo account mode is disabled.',
      },
    });
  }

  const csrf = validateCsrfOrigin(req, { requireJsonContentType: false });
  if (!csrf.ok) {
    return jsonReply(csrf.status, { error: { message: csrf.message } });
  }

  // Rate limit demo session minting per IP when limiter is wired.
  if (deps?.rateLimiter && typeof deps.rateLimiter.consume === 'function') {
    const ipHash = hashClientIp(extractClientIp(req));
    const limitResult = deps.rateLimiter.consume(`demo-enter:ip:${ipHash}`, {
      limit: DEMO_ENTER_IP_LIMIT_PER_HOUR,
      windowMs: DEMO_ENTER_WINDOW_MS,
    });
    if (!limitResult.allowed) {
      return jsonReply(
        429,
        {
          error: {
            code: 'DEMO_RATE_LIMIT',
            message: 'Too many demo session requests. Please try again later.',
          },
        },
        { 'Retry-After': String(Math.max(1, Math.ceil((limitResult.retryAfterMs || 60000) / 1000))) }
      );
    }
  }

  // Ensure any existing real session cookie is revoked so real & demo sessions never overlap.
  const rawCookie = req?.headers?.cookie || req?.headers?.Cookie || '';
  const cookies = parseCookies(rawCookie);
  const priorRealSid = cookies['__Host-simular_sid'] || cookies['simular_sid'] || null;
  if (priorRealSid && deps?.sessionStore && typeof deps.sessionStore.revokeSession === 'function') {
    await deps.sessionStore.revokeSession(priorRealSid).catch(() => {});
  }

  const priorDemoSid = cookies[DEMO_SESSION_COOKIE_NAME] || null;
  if (priorDemoSid) {
    getDemoStore(deps).revokeSession(priorDemoSid);
  }

  const signed = createSignedDemoToken({ env, nowFn: deps?.nowFn || Date.now, ttlSec: DEMO_SESSION_TTL_SEC });
  if (!signed) {
    return jsonReply(403, {
      error: {
        code: 'DEMO_ACCOUNT_DISABLED',
        message: 'Temporary demo account signing key is not configured.',
      },
    });
  }

  const isSecure = resolveCookieSecure(req, deps);
  const baseUser = { ...DEMO_USER, isDevelopmentIdentity: true };
  const effective =
    deps?.rankingStore && typeof deps.rankingStore.resolveEffectiveProfile === 'function'
      ? deps.rankingStore.resolveEffectiveProfile(baseUser.id, baseUser.displayName)
      : null;
  const user = effective
    ? {
        ...baseUser,
        displayName: effective.displayName,
        avatarId: effective.avatarId,
      }
    : baseUser;

  const session = {
    mode: 'demo',
    provider: 'demo',
    sessionType: 'demo',
    isDemoSession: true,
    isDevelopmentSession: !isProd,
    userId: DEMO_USER.id,
    expiresAt: signed.expiresAt,
  };

  return jsonReply(
    200,
    {
      authenticated: false,
      isAuthenticated: false,
      sessionType: 'demo',
      isDemoSession: true,
      isDevelopmentIdentity: true,
      authEnabled: true,
      authConfigured: Boolean(deps?.configured),
      authMode: deps?.authMode || (deps?.configured ? 'supabase' : 'unconfigured'),
      demoEnabled: true,
      user,
      session,
    },
    {
      'Set-Cookie': [
        buildClearSessionCookie({ isProd: isSecure }),
        buildDemoSessionCookie(signed.token, { isSecure }),
      ],
    }
  );
}
