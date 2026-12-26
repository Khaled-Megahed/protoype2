function parsePositiveInt(raw, fallback, max = 100000) {
  const n = Number.parseInt(String(raw ?? ''), 10);
  if (Number.isFinite(n) && n > 0 && n <= max) return n;
  return fallback;
}

/**
 * Centralized Guest-First quota, TTL, and abuse-limit configuration.
 * All values can be tuned via environment variables without code changes.
 */
export function getGuestQuotaConfig(env = process.env) {
  return {
    guestSessionTtlSec: parsePositiveInt(env.GUEST_SESSION_TTL_SEC, 60 * 60 * 24, 60 * 60 * 24 * 30),
    simo: {
      sessionDailyLimit: parsePositiveInt(env.SIMO_GUEST_DAILY_QUOTA, 15, 500),
      ipHourlyLimit: parsePositiveInt(env.SIMO_IP_HOURLY_LIMIT, 30, 1000),
      maxOutputTokens: parsePositiveInt(env.SIMO_MAX_OUTPUT_TOKENS, 1024, 4096),
      maxInputChars: parsePositiveInt(env.SIMO_MAX_INPUT_CHARS, 12000, 64000),
    },
    ide: {
      sessionPerMin: parsePositiveInt(env.IDE_GUEST_PER_MIN, 15, 120),
      ipPerMin: parsePositiveInt(env.IDE_IP_PER_MIN, 30, 300),
      maxConcurrentPerGuest: parsePositiveInt(env.IDE_MAX_CONCURRENT_PER_GUEST, 1, 5),
    },
    arena: {
      sessionPerHour: parsePositiveInt(env.ARENA_GUEST_PER_HOUR, 25, 300),
      ipPerHour: parsePositiveInt(env.ARENA_IP_PER_HOUR, 50, 600),
      maxQueueDepth: parsePositiveInt(env.ARENA_MAX_QUEUE_DEPTH, 20, 200),
    },
    workspaces: {
      maxPerGuest: parsePositiveInt(env.WORKSPACES_MAX_PER_GUEST, 10, 50),
    },
  };
}
