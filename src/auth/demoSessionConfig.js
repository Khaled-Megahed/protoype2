import { FEATURE_FLAGS } from '../utils/featureFlags.js';

/**
 * Centralized client configuration for the temporary Demo Account option.
 *
 * Production opt-in model:
 * - Local development defaults to enabled unless `VITE_ENABLE_DEMO_ACCOUNT=false`.
 * - Production builds default to disabled unless BOTH `VITE_ENABLE_DEMO_ACCOUNT=true`
 *   (build-time visibility) AND server `ENABLE_DEMO_ACCOUNT=true` + signing secret are set.
 * - Explicit `VITE_ENABLE_DEMO_ACCOUNT=false` always hides the client option.
 */
export function isDemoAccountClientAllowed({
  demoEnabledFromServer = null,
  flagEnabled = FEATURE_FLAGS.demoAccountEnabled,
  flagExplicitlyDisabled = FEATURE_FLAGS.demoAccountExplicitlyDisabled,
} = {}) {
  if (flagExplicitlyDisabled) return false;
  if (typeof demoEnabledFromServer === 'boolean') return demoEnabledFromServer;
  return Boolean(flagEnabled);
}

export const DEMO_UI_COPY = Object.freeze({
  dividerAr: 'أو',
  dividerEn: 'OR',
  headingAr: 'تخطّي الآن — تجربة سريعة',
  headingEn: 'Skip for now — Quick demo',
  descriptionAr: 'استكشف SIMULAR وجرّب أدواته التعليمية دون إنشاء حساب.',
  descriptionEn: 'Explore SIMULAR and try its learning tools without creating an account.',
  buttonAr: 'الدخول بحساب تجريبي',
  buttonEn: 'Continue with Demo Account',
  badgeAr: 'حساب تجريبي',
  badgeEn: 'Demo',
  exitAr: 'خروج التجريبي',
  exitEn: 'Exit Demo',
});
