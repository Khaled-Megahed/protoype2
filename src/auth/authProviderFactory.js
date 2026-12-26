import { FEATURE_FLAGS } from '../utils/featureFlags.js';
import { createDevelopmentAuthProvider } from './developmentAuthProvider.js';
import { createSupabaseAuthProvider } from './supabaseAuthProvider.js';

let singletonProvider = null;

/**
 * Single centralized Auth Provider selector.
 * Components must consume `useAuth()` / `getAuthProvider()` instead of checking
 * AUTH_ENABLED directly.
 */
export function getAuthProvider({ authEnabled = FEATURE_FLAGS.authEnabled } = {}) {
  if (singletonProvider) return singletonProvider;
  singletonProvider = authEnabled
    ? createSupabaseAuthProvider()
    : createDevelopmentAuthProvider();
  return singletonProvider;
}

export function resetAuthProviderForTests() {
  singletonProvider = null;
}
