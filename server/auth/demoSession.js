import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildClearSessionCookie,
  parseCookies,
  validateCsrfOrigin,
} from './cookieUtils.js';
import { generateOpaqueSessionId, isProductionEnv } from './cryptoVault.js';
import { DEVELOPMENT_USER } from './authModeConfig.js';

export const DEMO_SESSION_COOKIE_NAME = 'simular_demo_sid';
export const DEMO_SESSION_TTL_SEC = 60 * 60 * 24; // 24 hours
const DEFAULT_DEMO_STATE_PATH = path.resolve(
  process.cwd(),
  '.simular-dev-data/auth/demo-sessions.json'
);

/**
 * Isolated temporary Demo Account identity for local development & testing ONLY.
 * Reuses the existing stable development principal ID so local dev workspaces/labs
 * stay consistent, while remaining explicitly marked as `demo` and NOT authenticated.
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
 * Single authoritative server-side check for whether temporary demo access is allowed.
 * Production is ALWAYS blocked even if `ENABLE_DEMO_ACCOUNT=true` is misconfigured.
 */
export function isDemoAccountAllowed(env = process.env) {
  if (isProductionEnv(env)) return false;
  const raw = env.ENABLE_DEMO_ACCOUNT;
  if (raw === 'false' || raw === '0') return false;
  return true;
}

export function readDemoSessionIdFromHeaders(headers = {}) {
  const rawCookie = headers?.cookie || headers?.Cookie || '';
  const cookies = parseCookies(rawCookie);
  return cookies[DEMO_SESSION_COOKIE_NAME] || null;
}

export function buildDemoSessionCookie(sid, { maxAgeSec = DEMO_SESSION_TTL_SEC } = {}) {
  return [
    `${DEMO_SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`,
  ].join('; ');
}

export function buildClearDemoSessionCookie() {
  return [
    `${DEMO_SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ].join('; ');
}

function hashDemoSid(sid) {
  return crypto.createHash('sha256').update(String(sid || '')).digest('hex');
}

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Isolated non-production demo session store (hashed session IDs only, zero tokens/passwords).
 * Supports optional disk persistence so demo sessions survive page refreshes and dev restarts.
 */
export class DemoSessionStore {
  constructor({ filePath = DEFAULT_DEMO_STATE_PATH, persist = true, nowFn = Date.now } = {}) {
    this.filePath = filePath;
    this.persist = persist;
    this.nowFn = nowFn;
    this.sessions = new Map();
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
      // Ignore non-fatal local dev persistence write contention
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

  revokeSession(sid) {
    if (!sid || typeof sid !== 'string') return false;
    const sidHash = hashDemoSid(sid);
    const entry = this.sessions.get(sidHash);
    if (!entry || entry.revokedAt) return false;
    entry.revokedAt = new Date(this.nowFn()).toISOString();
    this._save();
    return true;
  }

  resetForTests() {
    this.sessions.clear();
  }
}

export const defaultDemoSessionStore = new DemoSessionStore({ persist: true });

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
  const isProd = Boolean(deps?.isProd || isProductionEnv(deps?.env || process.env));
  if (isProd) return false;
  return typeof deps?.demoEnabled === 'boolean'
    ? deps.demoEnabled
    : isDemoAccountAllowed(deps?.env || process.env);
}

/**
 * Validates the incoming temporary demo session cookie.
 * Always returns `null` in production or when demo mode is disabled.
 */
export function resolveActiveDemoSession(req, deps = {}) {
  if (!resolveDemoEnabled(deps)) return null;
  const sid = readDemoSessionIdFromHeaders(req?.headers || {});
  if (!sid) return null;
  const record = getDemoStore(deps).getSession(sid);
  if (!record) return null;

  return {
    sid,
    user: { ...DEMO_USER },
    session: {
      mode: 'demo',
      provider: 'demo',
      sessionType: 'demo',
      isDemoSession: true,
      isDevelopmentSession: true,
      userId: DEMO_USER.id,
      expiresAt: record.expiresAt,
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
  return buildClearDemoSessionCookie();
}

/**
 * `POST /api/auth/demo` — Starts an isolated temporary local-dev demo session.
 * Rejects unconditionally in production and when `ENABLE_DEMO_ACCOUNT=false`.
 */
export async function handleAuthEnterDemo(req, deps = {}) {
  const isProd = Boolean(deps?.isProd || isProductionEnv(deps?.env || process.env));
  if (isProd) {
    return jsonReply(403, {
      error: {
        code: 'DEMO_AUTH_FORBIDDEN_IN_PRODUCTION',
        message: 'Temporary demo account access is strictly forbidden in production.',
      },
    });
  }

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

  const created = getDemoStore(deps).createSession();
  const baseUser = { ...DEMO_USER };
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
    isDevelopmentSession: true,
    userId: DEMO_USER.id,
    expiresAt: created.expiresAt,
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
      authMode: deps?.authMode || 'local-dev-mock',
      demoEnabled: true,
      user,
      session,
    },
    {
      'Set-Cookie': [
        buildClearSessionCookie({ isProd: false }),
        buildDemoSessionCookie(created.sid),
      ],
    }
  );
}
