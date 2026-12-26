/**
 * Sliding-window in-memory rate limiter for Guest-First abuse protection.
 * Enforces both per-guest-session and per-IP quotas atomically so neither
 * bucket is consumed when the other blocks a request.
 */
export class SlidingWindowRateLimiter {
  constructor({ nowFn = Date.now } = {}) {
    this.nowFn = nowFn;
    this.buckets = new Map(); // key -> number[] timestamps
  }

  _prune(key, windowMs, nowMs) {
    const arr = this.buckets.get(key);
    if (!arr || arr.length === 0) return [];
    const cutoff = nowMs - windowMs;
    const kept = arr.filter((ts) => ts > cutoff);
    if (kept.length === 0) this.buckets.delete(key);
    else this.buckets.set(key, kept);
    return kept;
  }

  getStatus(key, { limit, windowMs }) {
    const nowMs = this.nowFn();
    const arr = this._prune(key, windowMs, nowMs);
    const used = arr.length;
    const oldest = arr[0] ?? nowMs;
    const resetAtMs = arr.length > 0 ? oldest + windowMs : nowMs + windowMs;
    return {
      allowed: used < limit,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      retryAfterSec: used < limit ? 0 : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
      resetAt: new Date(resetAtMs).toISOString(),
    };
  }

  consume(key, { limit, windowMs }) {
    const nowMs = this.nowFn();
    const arr = this._prune(key, windowMs, nowMs);
    if (arr.length >= limit) {
      const resetAtMs = arr[0] + windowMs;
      return {
        allowed: false,
        limit,
        used: arr.length,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
        resetAt: new Date(resetAtMs).toISOString(),
      };
    }
    arr.push(nowMs);
    this.buckets.set(key, arr);
    const resetAtMs = arr[0] + windowMs;
    return {
      allowed: true,
      limit,
      used: arr.length,
      remaining: Math.max(0, limit - arr.length),
      retryAfterSec: 0,
      resetAt: new Date(resetAtMs).toISOString(),
    };
  }

  clear() {
    this.buckets.clear();
  }
}

export function enforceGuestAndIpLimit({
  limiter,
  scope,
  principalId = null,
  guestId = null,
  ipHash,
  sessionLimit,
  sessionWindowMs,
  ipLimit,
  ipWindowMs,
}) {
  if (!limiter) return { allowed: true, quota: null };

  const ownerKey = principalId || guestId || 'unknown';
  const sessionKey = `${scope}:principal:${ownerKey}`;
  const ipKey = `${scope}:ip:${ipHash}`;

  const ipStatus = limiter.getStatus(ipKey, { limit: ipLimit, windowMs: ipWindowMs });
  if (!ipStatus.allowed) {
    return {
      allowed: false,
      reason: 'IP_RATE_LIMIT',
      retryAfterSec: ipStatus.retryAfterSec,
      quota: limiter.getStatus(sessionKey, { limit: sessionLimit, windowMs: sessionWindowMs }),
      ipQuota: ipStatus,
    };
  }

  const sessionStatus = limiter.getStatus(sessionKey, { limit: sessionLimit, windowMs: sessionWindowMs });
  if (!sessionStatus.allowed) {
    return {
      allowed: false,
      reason: 'SESSION_RATE_LIMIT',
      retryAfterSec: sessionStatus.retryAfterSec,
      quota: sessionStatus,
      ipQuota: ipStatus,
    };
  }

  const nextIp = limiter.consume(ipKey, { limit: ipLimit, windowMs: ipWindowMs });
  const nextSession = limiter.consume(sessionKey, { limit: sessionLimit, windowMs: sessionWindowMs });

  return {
    allowed: true,
    retryAfterSec: 0,
    quota: nextSession,
    ipQuota: nextIp,
  };
}
