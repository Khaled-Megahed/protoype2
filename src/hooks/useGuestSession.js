import { useCallback, useEffect, useState } from 'react';

/**
 * Automatic anonymous guest session hook (HttpOnly cookie only).
 * - Zero login/register interaction required.
 * - Zero tokens stored in localStorage or sessionStorage.
 * - Never claims to be an authenticated user account.
 */
export function useGuestSession({ enabled = true } = {}) {
  const [state, setState] = useState({
    ready: !enabled,
    principalType: 'guest',
    authenticated: false,
    guestId: null,
    quotas: null,
  });

  const refresh = useCallback(async () => {
    if (!enabled) return null;
    try {
      const res = await fetch('/api/guest/session', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setState({
          ready: true,
          principalType: 'guest',
          authenticated: false,
          guestId: data?.guestId || null,
          quotas: data?.quotas || null,
        });
        return data;
      }
    } catch {
      // Static/offline mode continues working purely locally
    }
    setState((prev) => ({ ...prev, ready: true }));
    return null;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    fetch('/api/guest/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setState({
            ready: true,
            principalType: 'guest',
            authenticated: false,
            guestId: data.guestId || null,
            quotas: data.quotas || null,
          });
        } else if (!cancelled) {
          setState((prev) => ({ ...prev, ready: true }));
        }
      })
      .catch(() => {
        if (!cancelled) setState((prev) => ({ ...prev, ready: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { ...state, refresh };
}
