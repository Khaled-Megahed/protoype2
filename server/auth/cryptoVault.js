import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const KEY_BYTES = 32;

let ephemeralDevKey = null;

export function isProductionEnv(env = process.env) {
  return env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
}

function parseKeyMaterial(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  try {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === KEY_BYTES) return buf;
  } catch {
    // Fall through
  }
  if (trimmed.length >= 32) {
    return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
  }
  return null;
}

export function resolveSessionEncryptionKey({ env = process.env, explicitKey = null } = {}) {
  if (explicitKey) {
    const parsed = Buffer.isBuffer(explicitKey) ? explicitKey : parseKeyMaterial(explicitKey);
    if (!parsed || parsed.length !== KEY_BYTES) {
      throw new Error('Explicit session encryption key must be 32 bytes.');
    }
    return parsed;
  }

  const fromEnv = parseKeyMaterial(env.SESSION_ENCRYPTION_KEY);
  if (fromEnv) return fromEnv;

  if (isProductionEnv(env)) {
    throw new Error('SESSION_ENCRYPTION_KEY is required in production.');
  }

  if (!ephemeralDevKey) {
    ephemeralDevKey = crypto.randomBytes(KEY_BYTES);
  }
  return ephemeralDevKey;
}

export function generateOpaqueSessionId() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionId(sid) {
  if (typeof sid !== 'string' || !sid) {
    throw new Error('Session ID must be a non-empty string.');
  }
  return crypto.createHash('sha256').update(sid, 'utf8').digest('hex');
}

export function encryptJson(payload, keyBuffer) {
  const key = resolveSessionEncryptionKey({ explicitKey: keyBuffer });
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptJson(envelope, keyBuffer) {
  if (typeof envelope !== 'string') {
    throw new Error('Invalid encrypted session envelope.');
  }
  const parts = envelope.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted session envelope.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = resolveSessionEncryptionKey({ explicitKey: keyBuffer });
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const data = Buffer.from(dataB64, 'base64url');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}
