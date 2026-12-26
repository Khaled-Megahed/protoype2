import { decryptJson, encryptJson, hashSessionId } from './cryptoVault.js';

export class MemorySessionStore {
  constructor({ encryptionKey = null, nowFn = Date.now } = {}) {
    this.encryptionKey = encryptionKey;
    this.nowFn = nowFn;
    this.rows = new Map();
  }

  async upsertSession({ sid, userId, payload, expiresAtMs }) {
    const sidHash = hashSessionId(sid);
    const encryptedPayload = encryptJson(payload, this.encryptionKey);
    const nowIso = new Date(this.nowFn()).toISOString();
    this.rows.set(sidHash, {
      sid_hash: sidHash,
      user_id: userId,
      encrypted_payload: encryptedPayload,
      expires_at: new Date(expiresAtMs).toISOString(),
      revoked_at: null,
      created_at: this.rows.get(sidHash)?.created_at || nowIso,
      last_seen_at: nowIso,
    });
    return { sidHash };
  }

  async getSession(sid) {
    if (!sid || typeof sid !== 'string') return null;
    const sidHash = hashSessionId(sid);
    const row = this.rows.get(sidHash);
    if (!row) return null;
    if (row.revoked_at) return null;
    const expiresAtMs = Date.parse(row.expires_at);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= this.nowFn()) {
      return null;
    }
    const payload = decryptJson(row.encrypted_payload, this.encryptionKey);
    row.last_seen_at = new Date(this.nowFn()).toISOString();
    return {
      sidHash,
      userId: row.user_id,
      payload,
      expiresAtMs,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
    };
  }

  async revokeSession(sid) {
    if (!sid || typeof sid !== 'string') return false;
    const sidHash = hashSessionId(sid);
    const row = this.rows.get(sidHash);
    if (!row || row.revoked_at) return false;
    row.revoked_at = new Date(this.nowFn()).toISOString();
    row.last_seen_at = row.revoked_at;
    return true;
  }

  /** Test inspection helper — exposes only hashed metadata, never plaintext tokens. */
  inspectRaw(sid) {
    const sidHash = hashSessionId(sid);
    return this.rows.get(sidHash) || null;
  }
}

export class SupabaseRpcSessionStore {
  constructor({ supabaseUrl, supabaseAnonKey, encryptionKey = null, fetchImpl = fetch, nowFn = Date.now }) {
    this.supabaseUrl = String(supabaseUrl || '').replace(/\/+$/, '');
    this.supabaseAnonKey = String(supabaseAnonKey || '');
    this.encryptionKey = encryptionKey;
    this.fetchImpl = fetchImpl;
    this.nowFn = nowFn;
  }

  _headers(accessToken = null) {
    const headers = {
      'Content-Type': 'application/json',
      apikey: this.supabaseAnonKey,
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else {
      headers.Authorization = `Bearer ${this.supabaseAnonKey}`;
    }
    return headers;
  }

  async upsertSession({ sid, userId, payload, expiresAtMs }) {
    const sidHash = hashSessionId(sid);
    const encryptedPayload = encryptJson(payload, this.encryptionKey);
    const res = await this.fetchImpl(`${this.supabaseUrl}/rest/v1/rpc/bff_upsert_session`, {
      method: 'POST',
      headers: this._headers(payload?.accessToken || null),
      body: JSON.stringify({
        p_sid_hash: sidHash,
        p_user_id: userId,
        p_encrypted_payload: encryptedPayload,
        p_expires_at: new Date(expiresAtMs).toISOString(),
      }),
    });
    if (!res.ok) {
      throw new Error(`Session store upsert failed (HTTP ${res.status}).`);
    }
    return { sidHash };
  }

  async getSession(sid) {
    if (!sid || typeof sid !== 'string') return null;
    const sidHash = hashSessionId(sid);
    const res = await this.fetchImpl(`${this.supabaseUrl}/rest/v1/rpc/bff_get_session`, {
      method: 'POST',
      headers: this._headers(null),
      body: JSON.stringify({ p_sid_hash: sidHash }),
    });
    if (!res.ok) return null;
    const rows = await res.json().catch(() => []);
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row || row.revoked_at) return null;
    const expiresAtMs = Date.parse(row.expires_at);
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= this.nowFn()) return null;
    const payload = decryptJson(row.encrypted_payload, this.encryptionKey);
    return {
      sidHash,
      userId: row.user_id,
      payload,
      expiresAtMs,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
    };
  }

  async revokeSession(sid) {
    if (!sid || typeof sid !== 'string') return false;
    const sidHash = hashSessionId(sid);
    const res = await this.fetchImpl(`${this.supabaseUrl}/rest/v1/rpc/bff_revoke_session`, {
      method: 'POST',
      headers: this._headers(null),
      body: JSON.stringify({ p_sid_hash: sidHash }),
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => false);
    return Boolean(data);
  }
}
