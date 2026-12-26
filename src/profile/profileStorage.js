export const VALID_AVATAR_IDS = new Set([
  'simo-owl',
  'nile-compass',
  'brass-node',
  'stack-tower',
  'binary-tree',
  'circuit-crest',
]);

const PROFILE_KEY_PREFIX = 'simular:profile:v1:';
const PROFILE_EVENT = 'simular:profile-updated';

export function getProfileStorageKey(principalId) {
  return `${PROFILE_KEY_PREFIX}${String(principalId || 'simular-development-user')}`;
}

function getStorage(customStorage) {
  if (customStorage) return customStorage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function stripControlChars(str) {
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      out += str[i];
    } else if (code === 10 || code === 13) {
      out += ' ';
    }
  }
  return out.trim();
}

export function validateProfileCustomization(patch = {}) {
  const clean = {};
  const errors = {};

  if ('displayName' in patch) {
    if (typeof patch.displayName !== 'string') {
      errors.displayName = 'Display name must be text.';
    } else {
      const val = stripControlChars(patch.displayName);
      if (val.length < 2 || val.length > 60) {
        errors.displayName = 'Display name must be 2–60 characters.';
      } else {
        clean.displayName = val;
      }
    }
  }

  if ('avatarId' in patch) {
    const val = String(patch.avatarId || '').trim();
    if (!VALID_AVATAR_IDS.has(val)) {
      errors.avatarId = 'Invalid avatar preset.';
    } else {
      clean.avatarId = val;
    }
  }

  if ('bio' in patch) {
    if (typeof patch.bio !== 'string') {
      errors.bio = 'Biography must be text.';
    } else {
      const val = stripControlChars(patch.bio);
      if (val.length > 220) {
        errors.bio = 'Biography must be 220 characters or fewer.';
      } else {
        clean.bio = val;
      }
    }
  }

  const ok = Object.keys(errors).length === 0;
  return { ok, clean, errors };
}

export function createDefaultProfile(principalId, fallbackDisplayName = 'Development User') {
  return {
    principalId: String(principalId || 'simular-development-user'),
    displayName: String(fallbackDisplayName || 'Development User').slice(0, 60),
    avatarId: 'simo-owl',
    bio: '',
    fieldTimestamps: { displayName: 0, avatarId: 0, bio: 0 },
    revision: 0,
    createdAt: null,
    updatedAt: null,
  };
}

export function loadLocalProfile(
  principalId,
  { storage = null, fallbackDisplayName = 'Development User' } = {}
) {
  const fallback = createDefaultProfile(principalId, fallbackDisplayName);
  const store = getStorage(storage);
  if (!store) return fallback;

  try {
    const raw = store.getItem(getProfileStorageKey(principalId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;

    const cleanName =
      typeof parsed.displayName === 'string' && stripControlChars(parsed.displayName).length >= 2
        ? stripControlChars(parsed.displayName).slice(0, 60)
        : fallback.displayName;
    const cleanAvatar = VALID_AVATAR_IDS.has(parsed.avatarId) ? parsed.avatarId : 'simo-owl';
    const cleanBio =
      typeof parsed.bio === 'string' ? stripControlChars(parsed.bio).slice(0, 220) : '';
    const ft = parsed.fieldTimestamps && typeof parsed.fieldTimestamps === 'object'
      ? parsed.fieldTimestamps
      : {};

    return {
      // Never allow stored data to override the active principalId.
      principalId: String(principalId || 'simular-development-user'),
      displayName: cleanName,
      avatarId: cleanAvatar,
      bio: cleanBio,
      fieldTimestamps: {
        displayName: Number.isFinite(Number(ft.displayName)) ? Number(ft.displayName) : 0,
        avatarId: Number.isFinite(Number(ft.avatarId)) ? Number(ft.avatarId) : 0,
        bio: Number.isFinite(Number(ft.bio)) ? Number(ft.bio) : 0,
      },
      revision: Number.isFinite(Number(parsed.revision)) ? Math.max(0, Number(parsed.revision)) : 0,
      createdAt: typeof parsed.createdAt === 'string' && parsed.createdAt ? parsed.createdAt : null,
      updatedAt: typeof parsed.updatedAt === 'string' && parsed.updatedAt ? parsed.updatedAt : null,
    };
  } catch {
    return fallback;
  }
}

/**
 * Multi-tab conflict-safe profile update using field-level Last-Write-Wins timestamps.
 * Tab A editing `bio` will NOT overwrite Tab B's newer `displayName` or `avatarId`.
 */
export function saveLocalProfilePatch(
  principalId,
  patch,
  { storage = null, nowMs = Date.now(), fallbackDisplayName = 'Development User' } = {}
) {
  const check = validateProfileCustomization(patch);
  if (!check.ok) {
    return { ok: false, errors: check.errors, profile: null };
  }

  const store = getStorage(storage);
  const latest = loadLocalProfile(principalId, { storage: store, fallbackDisplayName });
  const nextFieldTimestamps = { ...latest.fieldTimestamps };
  const merged = { ...latest };

  for (const field of ['displayName', 'avatarId', 'bio']) {
    if (field in check.clean) {
      const prevTs = Number(latest.fieldTimestamps[field] || 0);
      if (nowMs >= prevTs) {
        merged[field] = check.clean[field];
        nextFieldTimestamps[field] = nowMs;
      }
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const saved = {
    principalId: String(principalId || 'simular-development-user'),
    displayName: merged.displayName,
    avatarId: merged.avatarId,
    bio: merged.bio,
    fieldTimestamps: nextFieldTimestamps,
    revision: latest.revision + 1,
    createdAt: latest.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (store) {
    try {
      store.setItem(getProfileStorageKey(principalId), JSON.stringify(saved));
    } catch {
      return { ok: false, errors: { storage: 'Storage quota exceeded or unavailable.' }, profile: null };
    }
  }

  // Mirror asynchronously into IndexedDB without blocking UI or leaking API keys.
  if (typeof window !== 'undefined') {
    import('../utils/localDb.js')
      .then((m) =>
        m.idbPut('learning_records', {
          id: `profile:${saved.principalId}`,
          principalId: saved.principalId,
          data: saved,
          trustTier: 'unverified_historical',
          updatedAt: nowIso,
        })
      )
      .catch(() => {});
    try {
      window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: saved }));
    } catch {
      // Ignore event errors in non-DOM envs
    }
  }

  return { ok: true, profile: saved, errors: {} };
}

export function subscribeProfileStorage(principalId, onChange) {
  if (typeof window === 'undefined' || typeof onChange !== 'function') return () => {};
  const key = getProfileStorageKey(principalId);

  const onStorage = (e) => {
    if (e.key === key) {
      onChange(loadLocalProfile(principalId));
    }
  };
  const onLocal = (e) => {
    if (!e?.detail || e.detail.principalId === principalId) {
      onChange(loadLocalProfile(principalId));
    }
  };

  window.addEventListener('storage', onStorage);
  window.addEventListener(PROFILE_EVENT, onLocal);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(PROFILE_EVENT, onLocal);
  };
}
