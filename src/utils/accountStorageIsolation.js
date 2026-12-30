// ─── Per-UID Local Storage Isolation & One-Time Verified Legacy Migration ────
// Prevents cross-account local data leakage when user A signs out and user B
// signs in on the same browser. Each user owns an isolated namespace under
// `quran_user_v1:<uid>:<key>`. Unowned legacy keys are migrated AT MOST ONCE,
// only when ownership is verified, and archived rather than re-imported.

import {
  CLOUD_SYNC_KEYS,
  UI_PREFERENCE_STORAGE_KEYS,
  PLAYER_PREFERENCE_STORAGE_KEYS,
  QURAN_PREFERENCE_STORAGE_KEYS,
} from "./syncUtils.js";
import { TOMBSTONE_STORAGE_KEY } from "./syncTombstones.js";
import { safeGetItem, safeSetItem, safeRemoveItem } from "./safeStorage.js";

export const ACTIVE_STORAGE_UID_KEY = "quran_active_storage_uid_v1";
export const USER_STORAGE_NAMESPACE_PREFIX = "quran_user_v1:";
export const LEGACY_MIGRATION_STATE_KEY = "quran_legacy_migration_v1";
export const LEGACY_ARCHIVE_KEY = "quran_legacy_archive_v1";

const TRAINING_UNSCOPED_KEYS = Object.freeze([
  "quran_training_engine_v2",
  "quran_training_engine_v1",
]);

// Tombstones are a local offline cache whose contents are included in cloud domain envelopes.
const EXTRA_USER_SCOPED_KEYS = Object.freeze([
  TOMBSTONE_STORAGE_KEY,
]);

export const USER_SCOPED_STORAGE_KEYS = Object.freeze([
  ...new Set([
    ...CLOUD_SYNC_KEYS,
    ...Object.values(UI_PREFERENCE_STORAGE_KEYS),
    ...Object.values(PLAYER_PREFERENCE_STORAGE_KEYS),
    ...Object.values(QURAN_PREFERENCE_STORAGE_KEYS),
    ...EXTRA_USER_SCOPED_KEYS,
  ]),
]);

const getStorage = () => {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage unavailable (private mode / SSR).
  }
  return null;
};

const normalizeUid = (uid) => {
  const value = String(uid || "").trim();
  return value || null;
};

export function getNamespacedKey(uid, key) {
  const safeUid = normalizeUid(uid);
  if (!safeUid || !key) return null;
  return `${USER_STORAGE_NAMESPACE_PREFIX}${encodeURIComponent(safeUid)}:${key}`;
}

export function getActiveStorageUid() {
  const storage = getStorage();
  if (!storage) return null;
  const raw = storage.getItem(ACTIVE_STORAGE_UID_KEY);
  return normalizeUid(raw);
}

export function assertStorageOwnerMatches(uid) {
  const expected = normalizeUid(uid);
  if (!expected) return false;
  const active = getActiveStorageUid();
  return active === expected;
}

export function getLegacyMigrationState() {
  const raw = safeGetItem(LEGACY_MIGRATION_STATE_KEY, null);
  if (!raw || typeof raw !== "object") {
    return {
      completed: false,
      migratedToUid: null,
      migratedAt: null,
      verified: false,
      archived: false,
      lastSignedInUid: null,
    };
  }
  return {
    completed: Boolean(raw.completed),
    migratedToUid: normalizeUid(raw.migratedToUid),
    migratedAt: typeof raw.migratedAt === "string" ? raw.migratedAt : null,
    verified: Boolean(raw.verified),
    archived: Boolean(raw.archived),
    lastSignedInUid: normalizeUid(raw.lastSignedInUid),
  };
}

function saveLegacyMigrationState(patch = {}) {
  const current = getLegacyMigrationState();
  const next = { ...current, ...patch };
  safeSetItem(LEGACY_MIGRATION_STATE_KEY, next); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
  return next;
}

export function readUnownedLegacySnapshot() {
  const storage = getStorage();
  if (!storage) return {};
  const snapshot = {};
  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const raw = storage.getItem(key);
    if (raw !== null) snapshot[key] = raw;
  }
  for (const key of TRAINING_UNSCOPED_KEYS) {
    const raw = storage.getItem(key);
    if (raw !== null) snapshot[key] = raw;
  }
  return snapshot;
}

export function hasUnownedLegacyUserData() {
  const snapshot = readUnownedLegacySnapshot();
  return Object.keys(snapshot).length > 0;
}

const isQuotaError = (error) => {
  if (!error) return false;
  const name = String(error.name || "");
  const msg = String(error.message || "");
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22 ||
    error.code === 1014 ||
    /quota/i.test(msg)
  );
};

function reclaimStorageSpace(storage) {
  if (!storage) return false;
  let freed = false;
  try {
    const mig = getLegacyMigrationState();
    if (mig.completed && storage.getItem(LEGACY_ARCHIVE_KEY) !== null) {
      storage.removeItem(LEGACY_ARCHIVE_KEY);
      freed = true;
    }
    const trainMig = safeGetItem("quran_training_legacy_migration_v1", null);
    if (trainMig?.completed && storage.getItem("quran_training_legacy_archive_v1") !== null) {
      storage.removeItem("quran_training_legacy_archive_v1");
      freed = true;
    }
  } catch {
    // Ignore storage inspection failures while reclaiming space.
  }
  return freed;
}

function setActiveUidSafely(storage, targetUid) {
  try {
    storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
  } catch (error) {
    if (!isQuotaError(error)) throw error;
    reclaimStorageSpace(storage);
    try {
      storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
    } catch (retryError) {
      console.warn("[QuranAI] Could not persist active storage UID:", retryError);
    }
  }
}

function archiveLegacySnapshot(snapshot, reason = "isolated", { maxEntryChars = Infinity } = {}) {
  if (!snapshot || Object.keys(snapshot).length === 0) return false;
  const existing = safeGetItem(LEGACY_ARCHIVE_KEY, null);
  if (existing && typeof existing === "object" && existing.entries && Object.keys(existing.entries).length > 0) {
    // Keep the original archive untouched unless replacing an incomplete migration archive for the same target.
    if (existing.reason !== reason) {
      return false;
    }
  }
  const entries = {};
  const omittedKeys = [];
  for (const [k, v] of Object.entries(snapshot)) {
    if (typeof v === "string" && v.length > maxEntryChars) {
      omittedKeys.push(k);
    } else {
      entries[k] = v;
    }
  }
  safeSetItem(LEGACY_ARCHIVE_KEY, { // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
    archivedAt: new Date().toISOString(),
    reason,
    entries,
    ...(omittedKeys.length > 0 ? { omittedKeys } : {}),
  });
  return true;
}

/**
 * Copies (or moves when `move: true`) every current top-level user-scoped key
 * into `uid`'s namespace. Keys missing from the active working set are removed
 * from the namespace so deletions remain reflected on future logins.
 */
export function snapshotActiveKeysToNamespace(uid, { move = false } = {}) {
  const safeUid = normalizeUid(uid);
  const storage = getStorage();
  if (!safeUid || !storage) return false;

  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const nsKey = getNamespacedKey(safeUid, key);
    if (!nsKey) continue;
    const raw = storage.getItem(key);
    if (raw === null) {
      storage.removeItem(nsKey);
      continue;
    }
    try {
      if (move) {
        storage.removeItem(key);
      }
      storage.setItem(nsKey, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      reclaimStorageSpace(storage);
      if (!move) storage.removeItem(key);
      try {
        storage.setItem(nsKey, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
      } catch (retryError) {
        console.warn(`[QuranAI] Could not snapshot ${key} for ${safeUid}:`, retryError);
        try {
          storage.setItem(key, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
        } catch {
          // Quota exhausted even for restoring working key.
        }
      }
    }
  }
  return true;
}

/**
 * Clears all top-level user-scoped working keys (without touching UID namespaces,
 * device id, offline caches, or pending sync queues).
 */
export function clearActiveWorkingKeys() {
  const storage = getStorage();
  if (!storage) return false;
  for (const key of USER_SCOPED_STORAGE_KEYS) {
    storage.removeItem(key);
  }
  return true;
}

/**
 * Clears active working keys and restores `uid`'s isolated snapshot.
 * Moves entries out of the namespace by default so live sessions do not keep
 * duplicate multi-megabyte copies in localStorage.
 */
export function restoreNamespaceToActiveKeys(uid, { move = true } = {}) {
  const safeUid = normalizeUid(uid);
  const storage = getStorage();
  if (!storage) return false;

  clearActiveWorkingKeys();
  if (!safeUid) return true;

  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const nsKey = getNamespacedKey(safeUid, key);
    if (!nsKey) continue;
    const raw = storage.getItem(nsKey);
    if (raw === null) continue;
    try {
      if (move) {
        storage.removeItem(nsKey);
      }
      storage.setItem(key, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
    } catch (error) {
      if (!isQuotaError(error)) throw error;
      reclaimStorageSpace(storage);
      if (!move) storage.removeItem(nsKey);
      try {
        storage.setItem(key, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
      } catch (retryError) {
        console.warn(`[QuranAI] Could not restore ${key} for ${safeUid}:`, retryError);
        try {
          storage.setItem(nsKey, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
        } catch {
          // Quota exhausted even for keeping namespaced key.
        }
      }
    }
  }
  return true;
}

export function getNamespacedUserItem(uid, key, fallback = null) {
  const safeUid = normalizeUid(uid);
  const nsKey = getNamespacedKey(safeUid, key);
  if (!nsKey) return fallback;
  const storage = getStorage();
  if (storage && storage.getItem(nsKey) !== null) {
    return safeGetItem(nsKey, fallback);
  }
  if (safeUid && getActiveStorageUid() === safeUid && storage && storage.getItem(key) !== null) {
    return safeGetItem(key, fallback);
  }
  return fallback;
}

/**
 * Switches local working storage cleanly to `nextUid`.
 * - If another user `prevUid` was active, moves `prevUid`'s data to its own
 *   namespace, wipes the working cache, and loads ONLY `nextUid`'s namespace.
 * - If no user was active (fresh browser or pre-isolation legacy upgrade):
 *   unowned legacy data is migrated AT MOST ONCE and only when BOTH
 *   `allowLegacyMigration` and `legacyVerified` are true (and no different user
 *   previously used this browser). Otherwise it is safely archived and NOT
 *   leaked into `nextUid`.
 */
export function activateAccountStorageScope(
  nextUid,
  { allowLegacyMigration = false, legacyVerified = false } = {}
) {
  const storage = getStorage();
  const targetUid = normalizeUid(nextUid);
  if (!storage) {
    return { switched: false, previousUid: null, activeUid: targetUid, migratedLegacy: false, archivedLegacy: false };
  }

  const prevUid = getActiveStorageUid();
  if (prevUid && prevUid === targetUid) {
    return { switched: false, previousUid: prevUid, activeUid: targetUid, migratedLegacy: false, archivedLegacy: false };
  }

  // Case 1: Switching away from an active authenticated user A (to null or to B).
  if (prevUid) {
    snapshotActiveKeysToNamespace(prevUid, { move: true });
    clearActiveWorkingKeys();
    if (targetUid) {
      restoreNamespaceToActiveKeys(targetUid, { move: true });
      setActiveUidSafely(storage, targetUid);
      saveLegacyMigrationState({ lastSignedInUid: targetUid });
    } else {
      storage.removeItem(ACTIVE_STORAGE_UID_KEY);
    }
    return {
      switched: true,
      previousUid: prevUid,
      activeUid: targetUid,
      migratedLegacy: false,
      archivedLegacy: false,
    };
  }

  // Case 2: No active user currently set; signing out / guest mode.
  if (!targetUid) {
    return {
      switched: false,
      previousUid: null,
      activeUid: null,
      migratedLegacy: false,
      archivedLegacy: false,
    };
  }

  // Case 3: No active user currently set; activating `targetUid`.
  const migrationState = getLegacyMigrationState();
  const legacySnapshot = readUnownedLegacySnapshot();
  const hasLegacyData = Object.keys(legacySnapshot).length > 0;
  const noOtherPreviousAccount =
    !migrationState.lastSignedInUid || migrationState.lastSignedInUid === targetUid;
  const canMigrateLegacy =
    hasLegacyData &&
    !migrationState.completed &&
    allowLegacyMigration &&
    legacyVerified &&
    noOtherPreviousAccount;

  if (canMigrateLegacy) {
    const migrationReason = `migrated-to:${targetUid}`;
    // Clean up any leftover archive from an earlier quota-interrupted migration attempt.
    const existingArchive = safeGetItem(LEGACY_ARCHIVE_KEY, null);
    if (existingArchive?.reason === migrationReason) {
      storage.removeItem(LEGACY_ARCHIVE_KEY);
    }

    // Preserve any existing namespaced entries for targetUid; otherwise keep legacy
    // working keys directly in place under targetUid so we never duplicate
    // multi-megabyte entries like `quran_learnData` in localStorage.
    for (const key of USER_SCOPED_STORAGE_KEYS) {
      const nsKey = getNamespacedKey(targetUid, key);
      const existingRaw = nsKey ? storage.getItem(nsKey) : null;
      if (nsKey && existingRaw !== null) {
        storage.removeItem(nsKey);
        try {
          storage.removeItem(key);
          storage.setItem(key, existingRaw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
        } catch (error) {
          if (!isQuotaError(error)) throw error;
          reclaimStorageSpace(storage);
          try {
            storage.setItem(key, existingRaw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
          } catch (retryError) {
            console.warn(`[QuranAI] Could not restore ${key} during migration:`, retryError);
          }
        }
      }
    }

    setActiveUidSafely(storage, targetUid);
    const archivedLegacy = archiveLegacySnapshot(legacySnapshot, migrationReason, {
      maxEntryChars: 512_000,
    });
    saveLegacyMigrationState({
      completed: true,
      migratedToUid: targetUid,
      migratedAt: new Date().toISOString(),
      verified: true,
      archived: archivedLegacy,
      lastSignedInUid: targetUid,
    });
    return {
      switched: true,
      previousUid: null,
      activeUid: targetUid,
      migratedLegacy: true,
      archivedLegacy,
    };
  }

  let archivedLegacy = false;
  if (hasLegacyData) {
    // Clear raw working keys first because `legacySnapshot` is already in memory;
    // this prevents Copy 1 + Copy 2 from colliding in localStorage.
    clearActiveWorkingKeys();
    for (const key of TRAINING_UNSCOPED_KEYS) {
      storage.removeItem(key);
    }
    archivedLegacy = archiveLegacySnapshot(
      legacySnapshot,
      migrationState.completed
        ? `post-migration-unowned:${targetUid}`
        : `unverified-isolated:${targetUid}`
    );
    if (archivedLegacy && !migrationState.archived) {
      saveLegacyMigrationState({ archived: true });
    }
  }

  restoreNamespaceToActiveKeys(targetUid, { move: true });
  setActiveUidSafely(storage, targetUid);
  saveLegacyMigrationState({ lastSignedInUid: targetUid });

  return {
    switched: true,
    previousUid: null,
    activeUid: targetUid,
    migratedLegacy: false,
    archivedLegacy,
  };
}

/**
 * Safely deactivates `uid` on sign-out:
 * moves `uid`'s active working keys into `uid`'s namespace, clears active working
 * keys, and unsets `ACTIVE_STORAGE_UID_KEY`.
 */
export function deactivateAccountStorageScope(uid = null) {
  const storage = getStorage();
  if (!storage) return false;
  const currentUid = getActiveStorageUid();
  const targetUid = normalizeUid(uid) || currentUid;
  if (currentUid && (!targetUid || currentUid === targetUid)) {
    snapshotActiveKeysToNamespace(currentUid, { move: true });
    clearActiveWorkingKeys();
    storage.removeItem(ACTIVE_STORAGE_UID_KEY);
    saveLegacyMigrationState({ lastSignedInUid: currentUid });
    return true;
  }
  return false;
}

/**
 * Utility for explicit recovery/admin: retrieves archived legacy backup.
 */
export function getArchivedLegacyData() {
  return safeGetItem(LEGACY_ARCHIVE_KEY, null);
}

export function clearAccountStorageForTests() {
  const storage = getStorage();
  if (!storage) return;
  safeRemoveItem(ACTIVE_STORAGE_UID_KEY);
  safeRemoveItem(LEGACY_MIGRATION_STATE_KEY);
  safeRemoveItem(LEGACY_ARCHIVE_KEY);
}
