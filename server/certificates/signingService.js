import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_DEV_KEY_PATH = path.resolve(process.cwd(), '.simular-dev-data/keys/dev-ed25519.json');

export const DEV_KEY_ID = 'dev-ed25519-v1';

/**
 * Generates a high-entropy, non-enumerable certificate identifier (96 bits entropy).
 */
export function generateCertificateId() {
  return `SIM-CERT-${crypto.randomBytes(12).toString('base64url')}`;
}

/**
 * Builds the canonical sorted-key representation signed by Ed25519.
 * Any alteration to ANY of these fields invalidates the signature.
 */
export function buildCanonicalCertificatePayload(cert) {
  const canonicalObj = {
    category: String(cert.category || ''),
    certificateId: String(cert.certificateId || ''),
    criteriaHash: String(cert.criteriaHash || ''),
    criteriaId: String(cert.criteriaId || ''),
    criteriaVersion: Number(cert.criteriaVersion || 1),
    isDevelopmentPreview: Boolean(cert.isDevelopmentPreview),
    issuedAt: String(cert.issuedAt || ''),
    keyId: String(cert.keyId || ''),
    recipientDisplayName: String(cert.recipientDisplayName || ''),
    titleAr: String(cert.titleAr || ''),
    titleEn: String(cert.titleEn || ''),
  };
  return JSON.stringify(canonicalObj);
}

/**
 * Local development-only Ed25519 key provider.
 * Strictly FORBIDDEN in production environments.
 */
export class DevelopmentKeyProvider {
  constructor({ keyPath = DEFAULT_DEV_KEY_PATH } = {}) {
    this.keyPath = keyPath;
    this.isDevelopmentKey = true;
    this._cached = null;
  }

  _ensureLoaded({ isProd = false } = {}) {
    if (isProd) {
      const err = new Error('Development signing keys are strictly forbidden in production.');
      err.code = 'DEV_KEY_FORBIDDEN_IN_PRODUCTION';
      throw err;
    }
    if (this._cached) return this._cached;
    if (fs.existsSync(this.keyPath)) {
      const parsed = JSON.parse(fs.readFileSync(this.keyPath, 'utf8'));
      if (parsed?.privateKeyPem && parsed?.publicKeyPem && parsed?.keyId) {
        this._cached = parsed;
        return this._cached;
      }
    }
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const record = {
      keyId: DEV_KEY_ID,
      algorithm: 'Ed25519',
      publicKeyPem: publicKey,
      privateKeyPem: privateKey,
      isDevelopmentKey: true,
      createdAt: new Date().toISOString(),
    };
    fs.mkdirSync(path.dirname(this.keyPath), { recursive: true });
    fs.writeFileSync(this.keyPath, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
    this._cached = record;
    return this._cached;
  }

  getSigningKey({ isProd = false } = {}) {
    const rec = this._ensureLoaded({ isProd });
    return {
      keyId: rec.keyId,
      privateKeyPem: rec.privateKeyPem,
      publicKeyPem: rec.publicKeyPem,
      isDevelopmentKey: true,
    };
  }

  getPublicKeyById(keyId, { isProd = false } = {}) {
    if (isProd) return null;
    const rec = this._ensureLoaded({ isProd: false });
    if (keyId === rec.keyId) {
      return { keyId: rec.keyId, publicKeyPem: rec.publicKeyPem, status: 'active', isDevelopmentKey: true };
    }
    return null;
  }
}

/**
 * Production KMS / environment secret-manager Ed25519 key provider.
 * Supports key rotation via CERT_VERIFY_PUBLIC_KEYS_JSON.
 */
export class ProductionKmsKeyProvider {
  constructor(env = process.env) {
    this.env = env;
    this.isDevelopmentKey = false;
  }

  getSigningKey() {
    const privateKeyPem = String(this.env.CERT_SIGNING_PRIVATE_KEY_PEM || '').replace(/\\n/g, '\n').trim();
    const publicKeyPem = String(this.env.CERT_SIGNING_PUBLIC_KEY_PEM || '').replace(/\\n/g, '\n').trim();
    const keyId = String(this.env.CERT_SIGNING_KEY_ID || '').trim();
    if (!privateKeyPem || !publicKeyPem || !keyId) {
      const err = new Error('Production certificate signing key (CERT_SIGNING_PRIVATE_KEY_PEM, CERT_SIGNING_PUBLIC_KEY_PEM, CERT_SIGNING_KEY_ID) is required.');
      err.code = 'PROD_SIGNING_KEY_REQUIRED';
      throw err;
    }
    if (keyId === DEV_KEY_ID || keyId.startsWith('dev-')) {
      const err = new Error('Development key ID is strictly forbidden in production.');
      err.code = 'DEV_KEY_FORBIDDEN_IN_PRODUCTION';
      throw err;
    }
    return { keyId, privateKeyPem, publicKeyPem, isDevelopmentKey: false };
  }

  getPublicKeyById(keyId) {
    if (!keyId || keyId === DEV_KEY_ID || String(keyId).startsWith('dev-')) return null;

    const currentKeyId = String(this.env.CERT_SIGNING_KEY_ID || '').trim();
    const currentPub = String(this.env.CERT_SIGNING_PUBLIC_KEY_PEM || '').replace(/\\n/g, '\n').trim();
    if (keyId === currentKeyId && currentPub) {
      return { keyId: currentKeyId, publicKeyPem: currentPub, status: 'active', isDevelopmentKey: false };
    }

    const extraJson = String(this.env.CERT_VERIFY_PUBLIC_KEYS_JSON || '').trim();
    if (extraJson) {
      try {
        const ring = JSON.parse(extraJson);
        const entry = ring?.[keyId];
        if (entry?.publicKeyPem) {
          return {
            keyId,
            publicKeyPem: String(entry.publicKeyPem).replace(/\\n/g, '\n'),
            status: entry.status || 'rotated',
            isDevelopmentKey: false,
          };
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function resolveSigningProvider({ isProd = false, env = process.env, devKeyPath = DEFAULT_DEV_KEY_PATH } = {}) {
  if (isProd) {
    return new ProductionKmsKeyProvider(env);
  }
  const hasProdKey = Boolean(env.CERT_SIGNING_PRIVATE_KEY_PEM && env.CERT_SIGNING_PUBLIC_KEY_PEM && env.CERT_SIGNING_KEY_ID);
  if (hasProdKey) {
    return new ProductionKmsKeyProvider(env);
  }
  return new DevelopmentKeyProvider({ keyPath: devKeyPath });
}

/**
 * Signs a certificate record using Ed25519 over its canonical payload.
 */
export function signCertificate(cert, { keyProvider = null, isProd = false, env = process.env } = {}) {
  const provider = keyProvider || resolveSigningProvider({ isProd, env });
  if (isProd && provider.isDevelopmentKey) {
    const err = new Error('Development signing keys are strictly forbidden in production.');
    err.code = 'DEV_KEY_FORBIDDEN_IN_PRODUCTION';
    throw err;
  }
  const key = provider.getSigningKey({ isProd });
  if (isProd && key.isDevelopmentKey) {
    const err = new Error('Development signing keys are strictly forbidden in production.');
    err.code = 'DEV_KEY_FORBIDDEN_IN_PRODUCTION';
    throw err;
  }

  const recordWithKey = {
    ...cert,
    keyId: key.keyId,
    isDevelopmentPreview: Boolean(cert.isDevelopmentPreview || key.isDevelopmentKey),
  };
  const payload = buildCanonicalCertificatePayload(recordWithKey);
  const sigBuf = crypto.sign(null, Buffer.from(payload, 'utf8'), key.privateKeyPem);
  return {
    ...recordWithKey,
    signatureB64: sigBuf.toString('base64'),
    algorithm: 'Ed25519',
  };
}

/**
 * Verifies an Ed25519 certificate signature against the trusted public key lookup.
 */
export function verifyCertificateSignature(cert, { keyProvider = null, isProd = false, env = process.env } = {}) {
  if (!cert?.signatureB64 || !cert?.keyId) {
    return { valid: false, reason: 'MISSING_SIGNATURE_OR_KEY_ID' };
  }
  if (isProd && (cert.isDevelopmentPreview || cert.keyId === DEV_KEY_ID || String(cert.keyId).startsWith('dev-'))) {
    return { valid: false, reason: 'DEV_KEY_FORBIDDEN_IN_PRODUCTION' };
  }
  const provider = keyProvider || resolveSigningProvider({ isProd, env });
  const pub = provider.getPublicKeyById(cert.keyId, { isProd });
  if (!pub?.publicKeyPem) {
    return { valid: false, reason: 'UNKNOWN_SIGNING_KEY' };
  }
  if (pub.status === 'revoked') {
    return { valid: false, reason: 'SIGNING_KEY_REVOKED' };
  }
  if (isProd && pub.isDevelopmentKey) {
    return { valid: false, reason: 'DEV_KEY_FORBIDDEN_IN_PRODUCTION' };
  }

  try {
    const payload = buildCanonicalCertificatePayload(cert);
    const sigBuf = Buffer.from(cert.signatureB64, 'base64');
    const ok = crypto.verify(null, Buffer.from(payload, 'utf8'), pub.publicKeyPem, sigBuf);
    return {
      valid: Boolean(ok),
      reason: ok ? null : 'SIGNATURE_MISMATCH',
      keyId: pub.keyId,
      isDevelopmentKey: Boolean(pub.isDevelopmentKey),
    };
  } catch {
    return { valid: false, reason: 'SIGNATURE_VERIFY_ERROR' };
  }
}
