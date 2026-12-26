/**
 * Single centralized resolver for the SIMULAR brand logo navigation target.
 *
 * Uses strictly the canonical `AuthState` from `useAuth()`.
 * Never inspects profile objects, hardcoded user IDs, or duplicated flags.
 */

/**
 * Resolves the destination route (`'landing'` or `'home'`) for the main brand logo.
 *
 * Rules:
 * - While auth state is still hydrating (`ready !== true`), fail safe to `'landing'`.
 * - When real auth is enabled (`authEnabled === true`), require a verified,
 *   non-development authenticated session before routing to `'home'`.
 * - When Development Auth is active (`authEnabled === false`), respect the active
 *   canonical dev provider session (`isAuthenticated && session`).
 *
 * @param {Object|null|undefined} authState
 * @returns {{ ready: boolean, view: 'landing'|'home', isAuthenticatedSession: boolean }}
 */
export function resolveBrandLogoDestination(authState) {
  if (!authState || authState.ready !== true) {
    return { ready: false, view: 'landing', isAuthenticatedSession: false };
  }

  const hasSession = Boolean(authState.isAuthenticated && authState.session);

  if (authState.authEnabled === true) {
    const isRealSession =
      hasSession &&
      authState.isDemoSession !== true &&
      authState.session?.isDemoSession !== true &&
      authState.isDevelopmentIdentity !== true &&
      authState.session?.isDevelopmentSession !== true;
    if (isRealSession) {
      return {
        ready: true,
        view: 'home',
        isAuthenticatedSession: true,
      };
    }

    const isExplicitDemoSession =
      authState.sessionType === 'demo' &&
      authState.isDemoSession === true &&
      authState.session?.isDemoSession === true &&
      authState.demoEnabled !== false &&
      Boolean(authState.session);
    return {
      ready: true,
      view: isExplicitDemoSession ? 'home' : 'landing',
      isAuthenticatedSession: false,
    };
  }

  return {
    ready: true,
    view: hasSession ? 'home' : 'landing',
    isAuthenticatedSession: hasSession,
  };
}

/**
 * Safe async logo-click resolver that waits for session hydration when clicked
 * before `authState.ready` becomes true.
 *
 * @param {Object|null|undefined} authState
 * @param {(() => Promise<Object>)|null|undefined} refreshFn
 * @returns {Promise<{ ready: boolean, view: 'landing'|'home', isAuthenticatedSession: boolean }>}
 */
export async function resolveBrandLogoClickDestination(authState, refreshFn = null) {
  let effective = authState;
  if (!authState?.ready && typeof refreshFn === 'function') {
    try {
      const hydrated = await refreshFn();
      if (hydrated && typeof hydrated === 'object') {
        effective = hydrated;
      }
    } catch {
      // Fail safe to current authState (resolves to 'landing' when unready/unauthenticated)
    }
  }
  return resolveBrandLogoDestination(effective);
}

/**
 * Single centralized resolver for authentication-aware Navbar visibility.
 * Uses strictly the canonical `AuthState` from `useAuth()`.
 * Never infers auth from profile objects, hardcoded user IDs, or localStorage.
 */
export function resolveNavbarState(authState) {
  if (!authState) {
    return {
      sessionType: 'unauthenticated',
      isAuthHydrating: false,
      showInternalNav: false,
      showUserControls: false,
      showAccountControls: true,
      showAuthActions: true,
      showDemoIndicator: false,
    };
  }

  const hasSession = Boolean(authState.isAuthenticated && authState.session);

  if (authState.authEnabled === false) {
    return {
      sessionType: hasSession ? 'authenticated' : 'unauthenticated',
      isAuthHydrating: false,
      showInternalNav: hasSession,
      showUserControls: hasSession,
      showAccountControls: false,
      showAuthActions: false,
      showDemoIndicator: false,
    };
  }

  if (authState.ready !== true) {
    return {
      sessionType: 'unauthenticated',
      isAuthHydrating: true,
      showInternalNav: false,
      showUserControls: false,
      showAccountControls: true,
      showAuthActions: false,
      showDemoIndicator: false,
    };
  }

  const isRealSession =
    hasSession &&
    authState.isDemoSession !== true &&
    authState.session?.isDemoSession !== true &&
    authState.isDevelopmentIdentity !== true &&
    authState.session?.isDevelopmentSession !== true;

  if (isRealSession) {
    return {
      sessionType: 'authenticated',
      isAuthHydrating: false,
      showInternalNav: true,
      showUserControls: true,
      showAccountControls: true,
      showAuthActions: false,
      showDemoIndicator: false,
    };
  }

  const isExplicitDemoSession =
    authState.sessionType === 'demo' &&
    authState.isDemoSession === true &&
    authState.session?.isDemoSession === true &&
    authState.demoEnabled !== false &&
    Boolean(authState.session);

  if (isExplicitDemoSession) {
    return {
      sessionType: 'demo',
      isAuthHydrating: false,
      showInternalNav: true,
      showUserControls: true,
      showAccountControls: true,
      showAuthActions: false,
      showDemoIndicator: true,
    };
  }

  return {
    sessionType: 'unauthenticated',
    isAuthHydrating: false,
    showInternalNav: false,
    showUserControls: false,
    showAccountControls: true,
    showAuthActions: true,
    showDemoIndicator: false,
  };
}
