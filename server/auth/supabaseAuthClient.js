/**
 * Pure HTTP adapter for Supabase GoTrue (/auth/v1/*) and PostgREST (/rest/v1/*).
 * Security invariant: uses ONLY SUPABASE_URL + SUPABASE_ANON_KEY + per-user
 * access token. NEVER accepts or uses a service_role key.
 */
export class SupabaseAuthClient {
  constructor({ supabaseUrl, supabaseAnonKey, fetchImpl = fetch, timeoutMs = 10000 }) {
    this.supabaseUrl = String(supabaseUrl || '').replace(/\/+$/, '');
    this.supabaseAnonKey = String(supabaseAnonKey || '');
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  _baseHeaders(accessToken = null, extra = {}) {
    const headers = {
      apikey: this.supabaseAnonKey,
      'Content-Type': 'application/json',
      ...extra,
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (this.supabaseAnonKey) {
      headers.Authorization = `Bearer ${this.supabaseAnonKey}`;
    }
    return headers;
  }

  async _request(path, { method = 'GET', accessToken = null, body = undefined, headers = {} } = {}) {
    const res = await this.fetchImpl(`${this.supabaseUrl}${path}`, {
      method,
      headers: this._baseHeaders(accessToken, headers),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(this.timeoutMs) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { ok: res.ok, status: res.status, data };
  }

  async signUp({ email, password, displayName }) {
    return this._request('/auth/v1/signup', {
      method: 'POST',
      body: {
        email,
        password,
        data: { display_name: displayName },
      },
    });
  }

  async signInWithPassword({ email, password }) {
    return this._request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
    });
  }

  async refreshToken({ refreshToken }) {
    return this._request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
  }

  async getUser({ accessToken }) {
    return this._request('/auth/v1/user', {
      method: 'GET',
      accessToken,
    });
  }

  async signOut({ accessToken }) {
    return this._request('/auth/v1/logout', {
      method: 'POST',
      accessToken,
    });
  }

  async recoverPassword({ email, redirectTo = null }) {
    const body = { email };
    if (redirectTo) body.redirect_to = redirectTo;
    return this._request('/auth/v1/recover', {
      method: 'POST',
      body,
    });
  }

  async selectTable(table, { accessToken, query = '' } = {}) {
    const qs = query ? `?${query}` : '';
    return this._request(`/rest/v1/${encodeURIComponent(table)}${qs}`, {
      method: 'GET',
      accessToken,
    });
  }

  async upsertTable(table, rows, { accessToken, onConflict = '' } = {}) {
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
    return this._request(`/rest/v1/${encodeURIComponent(table)}${qs}`, {
      method: 'POST',
      accessToken,
      headers: {
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: rows,
    });
  }

  async patchTable(table, { accessToken, query = '', body = {} } = {}) {
    const qs = query ? `?${query}` : '';
    return this._request(`/rest/v1/${encodeURIComponent(table)}${qs}`, {
      method: 'PATCH',
      accessToken,
      headers: {
        Prefer: 'return=representation',
      },
      body,
    });
  }

  async deleteTable(table, { accessToken, query = '' } = {}) {
    const qs = query ? `?${query}` : '';
    return this._request(`/rest/v1/${encodeURIComponent(table)}${qs}`, {
      method: 'DELETE',
      accessToken,
      headers: {
        Prefer: 'return=representation',
      },
    });
  }

  async callRpc(fnName, params = {}, { accessToken = null } = {}) {
    return this._request(`/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
      method: 'POST',
      accessToken,
      body: params,
    });
  }
}
