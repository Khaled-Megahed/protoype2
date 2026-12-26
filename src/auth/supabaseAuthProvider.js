import { isDemoAccountClientAllowed } from './demoSessionConfig.js';
import { FEATURE_FLAGS } from '../utils/featureFlags.js';

async function authFetch(fetchImpl, path, { method = 'GET', body = null } = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: {},
  };
  if (body !== null) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetchImpl(path, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

/**
 * SupabaseAuthProvider (`AUTH_ENABLED=true`).
 * Communicates strictly with SIMULAR's HttpOnly-cookie BFF endpoints (/api/auth/*).
 * ZERO JWTs are ever stored in localStorage or sessionStorage.
 */
export function createSupabaseAuthProvider({ fetchImpl = typeof fetch !== 'undefined' ? fetch : null } = {}) {
  let state = {
    ready: false,
    authEnabled: true,
    sessionType: 'unauthenticated',
    isAuthenticated: false,
    isDemoSession: false,
    hasAppAccess: false,
    isDevelopmentIdentity: false,
    demoEnabled: FEATURE_FLAGS.demoAccountEnabled,
    authMode: 'unknown',
    user: null,
    session: null,
    quotas: null,
    authConfigured: true,
  };
  const listeners = new Set();

  const emit = () => {
    for (const listener of listeners) {
      try {
        listener(state);
      } catch {
        // Ignore subscriber error
      }
    }
  };

  const applyServerSession = (data) => {
    const demoEnabled = isDemoAccountClientAllowed({
      demoEnabledFromServer: typeof data?.demoEnabled === 'boolean' ? data.demoEnabled : null,
    });
    const isDemo =
      data?.sessionType === 'demo' &&
      data?.isDemoSession === true &&
      demoEnabled &&
      Boolean(data?.user?.id);

    if (isDemo) {
      const user = {
        id: data.user.id,
        displayName: data.user.displayName || 'Demo Account',
        avatarId: data.user.avatarId || 'simo-owl',
        email: '',
        isAuthenticated: false,
        isDemoAccount: true,
        isDevelopmentIdentity: true,
        authProvider: 'demo',
      };
      state = {
        ready: true,
        authEnabled: true,
        sessionType: 'demo',
        isAuthenticated: false,
        isDemoSession: true,
        hasAppAccess: true,
        isDevelopmentIdentity: true,
        demoEnabled,
        authMode: data?.authMode || 'local-dev-mock',
        user,
        session: {
          mode: 'demo',
          provider: 'demo',
          sessionType: 'demo',
          isDemoSession: true,
          isDevelopmentSession: true,
          userId: user.id,
          expiresAt: data?.session?.expiresAt || null,
        },
        quotas: data?.quotas || null,
        authConfigured: data?.authConfigured !== false,
      };
      emit();
      return state;
    }

    const user = data?.authenticated && data?.user
      ? {
          id: data.user.id,
          displayName: data.user.displayName || data.user.email?.split('@')[0] || 'User',
          avatarId: data.user.avatarId || 'simo-owl',
          email: data.user.email || '',
          isAuthenticated: true,
          isDemoAccount: false,
          isDevelopmentIdentity: false,
          authProvider: 'supabase',
        }
      : null;

    const isAuthed = Boolean(data?.authenticated && user);
    state = {
      ready: true,
      authEnabled: true,
      sessionType: isAuthed ? 'authenticated' : 'unauthenticated',
      isAuthenticated: isAuthed,
      isDemoSession: false,
      hasAppAccess: isAuthed,
      isDevelopmentIdentity: false,
      demoEnabled,
      authMode: data?.authMode || state.authMode,
      user,
      session: user
        ? {
            mode: 'supabase',
            provider: 'supabase',
            sessionType: 'authenticated',
            isDemoSession: false,
            isDevelopmentSession: false,
            userId: user.id,
            expiresAt: data?.session?.expiresAt || null,
          }
        : null,
      quotas: data?.quotas || (data?.quota ? { simo: data.quota } : null),
      authConfigured: data?.authConfigured !== false,
    };
    emit();
    return state;
  };

  return {
    async initialize() {
      if (!fetchImpl) {
        state = {
          ...state,
          ready: true,
          sessionType: 'unauthenticated',
          isAuthenticated: false,
          isDemoSession: false,
          hasAppAccess: false,
        };
        emit();
        return state;
      }
      try {
        const res = await authFetch(fetchImpl, '/api/auth/session');
        if (res.ok && res.data) {
          return applyServerSession(res.data);
        }
      } catch {
        // Fail closed
      }
      state = {
        ...state,
        ready: true,
        sessionType: 'unauthenticated',
        isAuthenticated: false,
        isDemoSession: false,
        hasAppAccess: false,
        user: null,
        session: null,
      };
      emit();
      return state;
    },

    getCurrentUser() {
      return state.user;
    },

    getSession() {
      return state.session;
    },

    subscribe(listener) {
      listeners.add(listener);
      listener(state);
      return () => {
        listeners.delete(listener);
      };
    },

    async signIn({ email, password }) {
      const res = await authFetch(fetchImpl, '/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      if (res.ok && res.data?.authenticated) {
        applyServerSession(res.data);
      }
      return res;
    },

    async signUp({ email, password, displayName, lang, theme }) {
      const res = await authFetch(fetchImpl, '/api/auth/register', {
        method: 'POST',
        body: { email, password, displayName, lang, theme },
      });
      if (res.ok && res.data?.authenticated) {
        applyServerSession(res.data);
      }
      return res;
    },

    async enterDemo() {
      if (!isDemoAccountClientAllowed({ demoEnabledFromServer: state.demoEnabled })) {
        return {
          ok: false,
          status: 403,
          data: {
            error: {
              code: 'DEMO_ACCOUNT_DISABLED',
              message: 'Temporary demo account access is disabled in this environment.',
            },
          },
        };
      }
      const res = await authFetch(fetchImpl, '/api/auth/demo', { method: 'POST' });
      if (res.ok && res.data?.sessionType === 'demo') {
        applyServerSession(res.data);
      }
      return res;
    },

    async signOut() {
      const res = await authFetch(fetchImpl, '/api/auth/logout', { method: 'POST' });
      state = {
        ...state,
        ready: true,
        sessionType: 'unauthenticated',
        isAuthenticated: false,
        isDemoSession: false,
        hasAppAccess: false,
        isDevelopmentIdentity: false,
        user: null,
        session: null,
        quotas: null,
      };
      emit();
      return res;
    },

    async exitDemo() {
      const res = await authFetch(fetchImpl, '/api/auth/logout', { method: 'POST' });
      state = {
        ...state,
        ready: true,
        sessionType: 'unauthenticated',
        isAuthenticated: false,
        isDemoSession: false,
        hasAppAccess: false,
        isDevelopmentIdentity: false,
        user: null,
        session: null,
        quotas: null,
      };
      emit();
      return res;
    },

    async resetPassword({ email }) {
      return authFetch(fetchImpl, '/api/auth/recover', {
        method: 'POST',
        body: { email },
      });
    },

    async updateProfile(patch = {}) {
      if (state.isDemoSession) {
        if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
          state = {
            ...state,
            user: { ...state.user, displayName: String(patch.displayName).trim().slice(0, 80) },
          };
          emit();
        }
        return { ok: true, user: state.user, localOnly: true };
      }
      if (!state.isAuthenticated) {
        return { ok: false, status: 401, data: { error: { message: 'Authentication required.' } } };
      }
      const res = await authFetch(fetchImpl, '/api/learning/sync', {
        method: 'POST',
        body: { prefs: patch },
      });
      if (res.ok && patch.displayName) {
        state = {
          ...state,
          user: { ...state.user, displayName: String(patch.displayName).slice(0, 80) },
        };
        emit();
      }
      return res;
    },
  };
}
