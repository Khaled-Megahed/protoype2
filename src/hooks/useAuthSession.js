import { useCallback, useEffect, useState } from 'react';

async function authFetch(path, { method = 'GET', body = null } = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: {},
  };
  if (body !== null) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

/**
 * Cookie-only BFF session hook.
 * ZERO tokens are ever stored in localStorage or sessionStorage.
 */
export function useAuthSession() {
  const [state, setState] = useState({
    status: 'loading', // 'loading' | 'ready'
    authenticated: false,
    user: null,
    authConfigured: true,
    authMode: null,
    quota: null,
  });

  const refresh = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/session');
      if (res.ok && res.data) {
        setState({
          status: 'ready',
          authenticated: Boolean(res.data.authenticated),
          user: res.data.user || null,
          authConfigured: res.data.authConfigured !== false,
          authMode: res.data.authMode || null,
          quota: res.data.quota || null,
        });
        return res.data;
      }
    } catch {
      // Network or static mode: fail closed as unauthenticated
    }
    setState((prev) => ({
      ...prev,
      status: 'ready',
      authenticated: false,
      user: null,
    }));
    return null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    authFetch('/api/auth/session')
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.data) {
          setState({
            status: 'ready',
            authenticated: Boolean(res.data.authenticated),
            user: res.data.user || null,
            authConfigured: res.data.authConfigured !== false,
            authMode: res.data.authMode || null,
            quota: res.data.quota || null,
          });
        } else {
          setState((prev) => ({ ...prev, status: 'ready', authenticated: false, user: null }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState((prev) => ({ ...prev, status: 'ready', authenticated: false, user: null }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const res = await authFetch('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    if (res.ok && res.data?.authenticated) {
      setState({
        status: 'ready',
        authenticated: true,
        user: res.data.user || null,
        authConfigured: true,
        authMode: res.data.authMode || null,
        quota: res.data.quota || null,
      });
    }
    return res;
  }, []);

  const register = useCallback(async ({ email, password, displayName, lang, theme }) => {
    const res = await authFetch('/api/auth/register', {
      method: 'POST',
      body: { email, password, displayName, lang, theme },
    });
    if (res.ok && res.data?.authenticated) {
      setState({
        status: 'ready',
        authenticated: true,
        user: res.data.user || null,
        authConfigured: true,
        authMode: res.data.authMode || null,
        quota: res.data.quota || null,
      });
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    await authFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setState((prev) => ({
      ...prev,
      status: 'ready',
      authenticated: false,
      user: null,
      quota: null,
    }));
  }, []);

  const recover = useCallback(async ({ email }) => {
    return authFetch('/api/auth/recover', {
      method: 'POST',
      body: { email },
    });
  }, []);

  return { ...state, refresh, login, register, logout, recover };
}
