import { DEVELOPMENT_SESSION, DEVELOPMENT_USER } from './authContract.js';

function createInitialState() {
  return {
    ready: true,
    authEnabled: false,
    sessionType: 'demo',
    isAuthenticated: true,
    isDemoSession: false,
    hasAppAccess: true,
    isDevelopmentIdentity: true,
    demoEnabled: false,
    authMode: 'development',
    user: { ...DEVELOPMENT_USER },
    session: { ...DEVELOPMENT_SESSION },
    quotas: null,
    authConfigured: true,
  };
}

function disabledAction(action) {
  return Promise.resolve({
    ok: false,
    status: 403,
    data: {
      error: {
        code: 'AUTH_DISABLED_IN_DEV_MODE',
        message: `${action} is disabled while AUTH_ENABLED=false (Development Authentication mode).`,
      },
    },
  });
}

/**
 * DevelopmentAuthProvider (`AUTH_ENABLED=false`, non-production only).
 * - Immediately provides one stable authenticated Development User.
 * - Never generates fake Supabase JWTs or Supabase Auth users.
 * - Hydrates live server quota snapshot from /api/auth/session without
 *   allowing frontend flags to bypass server-side AUTH_ENABLED=true.
 */
export function createDevelopmentAuthProvider({ fetchImpl = typeof fetch !== 'undefined' ? fetch : null } = {}) {
  let state = createInitialState();
  const listeners = new Set();

  const emit = () => {
    for (const listener of listeners) {
      try {
        listener(state);
      } catch {
        // Never break provider notifications
      }
    }
  };

  return {
    async initialize() {
      emit();
      if (fetchImpl) {
        try {
          const res = await fetchImpl('/api/auth/session', { credentials: 'include' });
          if (res.ok) {
            const data = await res.json();
            if (data?.authEnabled === true) {
              // Server is authoritative — never silently keep dev user if server enforces real auth!
              state = {
                ready: true,
                authEnabled: true,
                isAuthenticated: Boolean(data.authenticated),
                isDevelopmentIdentity: false,
                user: data.user || null,
                session: data.session || null,
                quotas: data.quotas || null,
                authConfigured: data.authConfigured !== false,
              };
            } else {
              state = {
                ...state,
                ready: true,
                quotas: data?.quotas || null,
                user: data?.user ? { ...DEVELOPMENT_USER, ...data.user, id: DEVELOPMENT_USER.id } : state.user,
              };
            }
            emit();
          }
        } catch {
          // Offline/static fallback keeps stable Development User
        }
      }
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

    signIn() {
      return disabledAction('signIn');
    },

    signUp() {
      return disabledAction('signUp');
    },

    signOut() {
      return disabledAction('signOut');
    },

    enterDemo() {
      return disabledAction('enterDemo');
    },

    exitDemo() {
      return disabledAction('exitDemo');
    },

    resetPassword() {
      return disabledAction('resetPassword');
    },

    async updateProfile(patch = {}) {
      if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
        state = {
          ...state,
          user: {
            ...state.user,
            displayName: patch.displayName.trim().slice(0, 80),
          },
        };
        emit();
      }
      return { ok: true, user: state.user, localOnly: true };
    },
  };
}
