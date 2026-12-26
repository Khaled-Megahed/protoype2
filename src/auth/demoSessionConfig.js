import { FEATURE_FLAGS } from '../utils/featureFlags.js';

/**
 * Centralized client configuration for the temporary Demo Account option.
 *
 * Removal guide:
 * 1. Set `VITE_ENABLE_DEMO_ACCOUNT=false` (client) and `ENABLE_DEMO_ACCOUNT=false` (server), OR
 * 2. Delete this file and `server/auth/demoSession.js` and remove their imports.
 *
 * Production invariant: even if `VITE_ENABLE_DEMO_ACCOUNT=true` is misconfigured in a
 * production build, `isProdBuild` unconditionally disables demo access.
 */
export function isDemoAccountClientAllowed({
  demoEnabledFromServer = null,
  isProdBuild = Boolean(import.meta.env?.PROD && !import.meta.env?.DEV),
  flagEnabled = FEATURE_FLAGS.demoAccountEnabled,
} = {}) {
  if (isProdBuild) return false;
  if (!flagEnabled) return false;
  if (typeof demoEnabledFromServer === 'boolean') return demoEnabledFromServer;
  return true;
}

export const DEMO_UI_COPY = Object.freeze({
  dividerAr: 'أو',
  dividerEn: 'OR',
  headingAr: 'تخطّي الآن — تجربة سريعة',
  headingEn: 'Skip for now — Quick demo',
  descriptionAr: 'استكشف المنصة مؤقتاً دون إنشاء حساب، ويمكنك التسجيل في أي وقت لحفظ تقدّمك.',
  descriptionEn: 'Explore SIMULAR right away without creating an account. Sign up anytime to save your progress.',
  buttonAr: 'الدخول بحساب تجريبي',
  buttonEn: 'Continue with Demo Account',
  badgeAr: 'حساب تجريبي',
  badgeEn: 'Demo',
  exitAr: 'خروج التجريبي',
  exitEn: 'Exit Demo',
});
