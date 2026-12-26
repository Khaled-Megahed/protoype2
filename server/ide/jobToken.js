import crypto from 'node:crypto';
import { isProductionEnv } from '../auth/cryptoVault.js';

let devGatewaySecret = null;

export function resolveExecutionGatewaySecret(env = process.env, explicitSecret = null) {
  if (typeof explicitSecret === 'string' && explicitSecret.trim().length >= 16) {
    return explicitSecret.trim();
  }
  const fromEnv = String(env.EXECUTION_GATEWAY_SECRET || '').trim();
  if (fromEnv.length >= 16) return fromEnv;
  if (isProductionEnv(env)) {
    throw new Error('EXECUTION_GATEWAY_SECRET (min 16 chars) is required in production.');
  }
  if (!devGatewaySecret) {
    devGatewaySecret = crypto.randomBytes(32).toString('base64url');
  }
  return devGatewaySecret;
}

export function signJobToken(claims, { secret, ttlSec = 60, nowMs = Date.now() } = {}) {
  const key = resolveExecutionGatewaySecret(process.env, secret);
  const iat = Math.floor(nowMs / 1000);
  const exp = iat + Math.max(5, Math.min(300, ttlSec));
  const payload = {
    jobId: claims.jobId,
    userId: claims.userId,
    workspaceId: claims.workspaceId,
    entrypoint: claims.entrypoint,
    iat,
    exp,
  };
  const bodyB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(bodyB64, 'utf8').digest('base64url');
  return {
    token: `${bodyB64}.${sig}`,
    payload,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyJobToken(token, { secret, nowMs = Date.now() } = {}) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'Malformed job token.' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, error: 'Malformed job token.' };
  const [bodyB64, sigB64] = parts;

  let key;
  try {
    key = resolveExecutionGatewaySecret(process.env, secret);
  } catch (err) {
    return { ok: false, error: err.message };
  }

  const expectedSig = crypto.createHmac('sha256', key).update(bodyB64, 'utf8').digest();
  let actualSig;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return { ok: false, error: 'Invalid token signature encoding.' };
  }
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return { ok: false, error: 'Invalid job token signature.' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, error: 'Invalid job token payload.' };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (!Number.isFinite(payload?.exp) || payload.exp <= nowSec) {
    return { ok: false, error: 'Job token expired.' };
  }
  if (!payload?.jobId || !payload?.userId || !payload?.workspaceId) {
    return { ok: false, error: 'Incomplete job token claims.' };
  }
  return { ok: true, payload };
}
