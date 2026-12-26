export const DEFAULT_SIMO_DAILY_QUOTA = 40;

function getUtcDateKey(nowMs = Date.now()) {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function getNextUtcMidnightIso(nowMs = Date.now()) {
  const d = new Date(nowMs);
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

export function resolveDailyQuotaLimit(env = process.env) {
  const raw = Number.parseInt(String(env.SIMO_DAILY_QUOTA ?? ''), 10);
  if (Number.isFinite(raw) && raw > 0 && raw <= 1000) return raw;
  return DEFAULT_SIMO_DAILY_QUOTA;
}

export class MemorySimoQuotaStore {
  constructor({ limit = DEFAULT_SIMO_DAILY_QUOTA, nowFn = Date.now } = {}) {
    this.limit = limit;
    this.nowFn = nowFn;
    this.counts = new Map();
  }

  _key(userId, dateKey) {
    return `${userId}:${dateKey}`;
  }

  async getStatus(userId) {
    const nowMs = this.nowFn();
    const dateKey = getUtcDateKey(nowMs);
    const used = this.counts.get(this._key(userId, dateKey)) || 0;
    return {
      allowed: used < this.limit,
      limit: this.limit,
      used,
      remaining: Math.max(0, this.limit - used),
      resetAt: getNextUtcMidnightIso(nowMs),
      date: dateKey,
    };
  }

  async consume(userId, amount = 1) {
    const nowMs = this.nowFn();
    const dateKey = getUtcDateKey(nowMs);
    const key = this._key(userId, dateKey);
    const used = this.counts.get(key) || 0;
    if (used + amount > this.limit) {
      return {
        allowed: false,
        limit: this.limit,
        used,
        remaining: Math.max(0, this.limit - used),
        resetAt: getNextUtcMidnightIso(nowMs),
        date: dateKey,
      };
    }
    const next = used + amount;
    this.counts.set(key, next);
    return {
      allowed: true,
      limit: this.limit,
      used: next,
      remaining: Math.max(0, this.limit - next),
      resetAt: getNextUtcMidnightIso(nowMs),
      date: dateKey,
    };
  }
}

export class SupabaseSimoQuotaStore {
  constructor({ supabaseClient, limit = DEFAULT_SIMO_DAILY_QUOTA, nowFn = Date.now }) {
    this.supabaseClient = supabaseClient;
    this.limit = limit;
    this.nowFn = nowFn;
  }

  async getStatus(userId, accessToken) {
    const nowMs = this.nowFn();
    const dateKey = getUtcDateKey(nowMs);
    const res = await this.supabaseClient.selectTable('simo_daily_quotas', {
      accessToken,
      query: `user_id=eq.${encodeURIComponent(userId)}&quota_date=eq.${encodeURIComponent(dateKey)}`,
    });
    const row = res.ok && Array.isArray(res.data) ? res.data[0] : null;
    const used = Number.isFinite(row?.used_count) ? row.used_count : 0;
    return {
      allowed: used < this.limit,
      limit: this.limit,
      used,
      remaining: Math.max(0, this.limit - used),
      resetAt: getNextUtcMidnightIso(nowMs),
      date: dateKey,
    };
  }

  async consume(userId, accessToken, amount = 1) {
    const nowMs = this.nowFn();
    const dateKey = getUtcDateKey(nowMs);
    const resetAt = getNextUtcMidnightIso(nowMs);
    if (!Number.isInteger(amount) || amount < 1 || amount > 5) {
      return {
        allowed: false,
        limit: this.limit,
        used: this.limit,
        remaining: 0,
        resetAt,
        date: dateKey,
      };
    }

    const res = await this.supabaseClient.callRpc(
      'consume_simo_daily_quota',
      {
        p_amount: amount,
        p_limit: this.limit,
      },
      { accessToken }
    );
    const row = Array.isArray(res.data) ? res.data[0] : res.data;
    if (!res.ok || !row || typeof row !== 'object') {
      return {
        allowed: false,
        limit: this.limit,
        used: this.limit,
        remaining: 0,
        resetAt,
        date: dateKey,
      };
    }

    const used = Number.isFinite(row.used_count) ? row.used_count : this.limit;
    const allowed = Boolean(row.allowed) && used <= this.limit;
    return {
      allowed,
      limit: this.limit,
      used,
      remaining: Math.max(0, this.limit - used),
      resetAt,
      date: row.quota_date || dateKey,
    };
  }
}
