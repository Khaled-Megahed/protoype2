function readFlag(val, fallback = false) {
  if (val === '0' || val === 'false') return false;
  if (val === '1' || val === 'true') return true;
  return fallback;
}

const isProdBuild = Boolean(import.meta.env?.PROD && !import.meta.env?.DEV);

// Always access individual Vite env properties statically so Vite never inlines
// unrelated .env.local keys into browser bundles.
// Central toggles for UI auth mode (authoritative enforcement lives on server via AUTH_ENABLED & ENABLE_DEMO_ACCOUNT).
export const FEATURE_FLAGS = Object.freeze({
  authEnabled: readFlag(import.meta.env?.VITE_AUTH_ENABLED, true),
  demoAccountEnabled: !isProdBuild && readFlag(import.meta.env?.VITE_ENABLE_DEMO_ACCOUNT, true),
  containerIde: readFlag(import.meta.env?.VITE_FF_CONTAINER_IDE, true),
  arena: readFlag(import.meta.env?.VITE_FF_ARENA, true),
});
