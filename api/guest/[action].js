import { sendBffReply } from '../../server/bffRuntime.js';

/**
 * Deprecated endpoint: Guest Mode identity has been replaced by the unified
 * Auth Provider architecture (`AUTH_ENABLED=false` Development User in local dev,
 * `AUTH_ENABLED=true` real Supabase Auth in production).
 */
export default function handler(_req, res) {
  return sendBffReply(res, {
    status: 410,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    body: {
      error: {
        code: 'GUEST_MODE_RETIRED',
        message: 'Guest session endpoint has been retired. Use /api/auth/session.',
      },
    },
  });
}
