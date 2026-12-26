/**
 * @typedef {Object} AuthUser
 * @property {string} id
 * @property {string} displayName
 * @property {string} email
 * @property {boolean} isAuthenticated
 * @property {boolean} isDevelopmentIdentity
 * @property {'development'|'supabase'} authProvider
 */

/**
 * @typedef {Object} AuthSession
 * @property {'development'|'supabase'} mode
 * @property {'development'|'supabase'} provider
 * @property {boolean} isDevelopmentSession
 * @property {string} userId
 * @property {string|null} expiresAt
 */

/**
 * @typedef {Object} AuthState
 * @property {boolean} ready
 * @property {boolean} authEnabled
 * @property {boolean} isAuthenticated
 * @property {boolean} isDevelopmentIdentity
 * @property {AuthUser|null} user
 * @property {AuthSession|null} session
 * @property {Object|null} quotas
 * @property {boolean} authConfigured
 */

/**
 * @typedef {Object} AuthProvider
 * @property {() => Promise<AuthState>} initialize
 * @property {() => AuthUser|null} getCurrentUser
 * @property {() => AuthSession|null} getSession
 * @property {(listener: (state: AuthState) => void) => () => void} subscribe
 * @property {(creds: { email: string, password: string }) => Promise<Object>} signIn
 * @property {(creds: { email: string, password: string, displayName: string, lang?: string }) => Promise<Object>} signUp
 * @property {() => Promise<Object>} signOut
 * @property {(args: { email: string }) => Promise<Object>} resetPassword
 * @property {(patch: { displayName?: string, lang?: string, theme?: string }) => Promise<Object>} updateProfile
 */

/**
 * Stable development identity used ONLY when AUTH_ENABLED=false in non-production.
 * Never creates a Supabase Auth user or fake Supabase JWT.
 */
export const DEVELOPMENT_USER = Object.freeze({
  id: 'simular-development-user',
  displayName: 'Development User',
  email: 'dev@simular.local',
  isAuthenticated: true,
  isDevelopmentIdentity: true,
  authProvider: 'development',
});

export const DEVELOPMENT_SESSION = Object.freeze({
  mode: 'development',
  provider: 'development',
  isDevelopmentSession: true,
  userId: DEVELOPMENT_USER.id,
  expiresAt: null,
});
