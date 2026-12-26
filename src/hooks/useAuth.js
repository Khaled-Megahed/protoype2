import { useEffect, useMemo, useState } from 'react';
import { getAuthProvider } from '../auth/authProviderFactory.js';

/**
 * Unified application identity hook.
 * Works identically under Development Authentication (`AUTH_ENABLED=false`)
 * and real Supabase Authentication (`AUTH_ENABLED=true`).
 */
export function useAuth() {
  const provider = useMemo(() => getAuthProvider(), []);
  const [state, setState] = useState(() => {
    const currentUser = provider.getCurrentUser();
    const isAuthed = Boolean(currentUser?.isAuthenticated);
    return {
      ready: false,
      authEnabled: true,
      sessionType: isAuthed ? 'authenticated' : 'unauthenticated',
      isAuthenticated: isAuthed,
      isDemoSession: false,
      hasAppAccess: isAuthed,
      isDevelopmentIdentity: Boolean(currentUser?.isDevelopmentIdentity),
      demoEnabled: false,
      authMode: 'unknown',
      user: currentUser,
      session: provider.getSession(),
      quotas: null,
      authConfigured: true,
    };
  });

  useEffect(() => {
    const unsubscribe = provider.subscribe(setState);
    provider.initialize();
    return unsubscribe;
  }, [provider]);

  return {
    ...state,
    refresh: () => provider.initialize(),
    signIn: (creds) => provider.signIn(creds),
    signUp: (creds) => provider.signUp(creds),
    signOut: () => provider.signOut(),
    enterDemo: () => provider.enterDemo?.() ?? Promise.resolve({ ok: false, status: 403 }),
    exitDemo: () => provider.exitDemo?.() ?? provider.signOut(),
    resetPassword: (args) => provider.resetPassword(args),
    updateProfile: (patch) => provider.updateProfile(patch),
  };
}
