import { requireAuthenticatedSession } from '../auth/authBffCore.js';
import { ensureGuestSession, requireExistingGuestSession } from './guestSessionStore.js';

/**
 * Resolves the caller identity for BFF endpoints under either:
 * - Guest-First mode (current default): automatic HttpOnly anonymous guest session.
 * - Account-First mode (deferred future release): authenticated Supabase BFF session.
 *
 * Security invariants:
 * - Never labels an anonymous guest session as an authenticated account.
 * - Never grants guests access when `allowGuest: false` (e.g. account-only routes).
 */
export async function resolveRequestPrincipal(
  req,
  bff,
  { allowGuest = true, autoCreateGuest = true } = {}
) {
  // Check if an explicit account-only route forbids guests
  if (!allowGuest) {
    const auth = await requireAuthenticatedSession(req, bff);
    if (!auth.ok) return auth;
    return {
      ok: true,
      principalType: 'account',
      authenticated: true,
      principalId: auth.user.id,
      user: auth.user,
      accessToken: auth.accessToken,
      isProd: auth.isProd,
      setCookie: null,
      clientIp: null,
      ipHash: null,
    };
  }

  // Prefer active authenticated account session if one is already present
  if (bff?.configured && bff?.accountFirst === true) {
    const auth = await requireAuthenticatedSession(req, bff);
    if (auth.ok) {
      return {
        ok: true,
        principalType: 'account',
        authenticated: true,
        principalId: auth.user.id,
        user: auth.user,
        accessToken: auth.accessToken,
        isProd: auth.isProd,
        setCookie: null,
        clientIp: null,
        ipHash: null,
      };
    }
    return auth;
  }

  // Guest-First mode: anonymous server-issued HttpOnly guest session
  if (!bff?.guestStore) {
    return {
      ok: false,
      status: 503,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { code: 'GUEST_STORE_UNAVAILABLE', message: 'Guest session store unavailable.' } },
    };
  }

  const guest = autoCreateGuest
    ? ensureGuestSession(req, bff)
    : requireExistingGuestSession(req, bff);

  if (!guest.ok) {
    return {
      ok: false,
      status: guest.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { code: guest.code, message: guest.message } },
    };
  }

  return {
    ok: true,
    principalType: 'guest',
    authenticated: false,
    principalId: guest.guestId,
    guestId: guest.guestId,
    user: null,
    accessToken: null,
    isProd: guest.isProd,
    setCookie: guest.setCookie,
    clientIp: guest.clientIp,
    ipHash: guest.ipHash,
  };
}
