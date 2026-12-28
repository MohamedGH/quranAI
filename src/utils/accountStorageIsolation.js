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

const EXTRA_USER_SCOPED_KEYS = Object.freeze([
  TOMBSTONE_STORAGE_KEY,
  "quran_quiz_saved_mistakes_v1",
  "quran_quiz_answerMode",
  "quran_quiz_haptic",
  "quran_quiz_arabicFontSize",
  "quran_quiz_showTajweed",
  "quran_glossary_category",
  "quran_glossary_recent",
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

function archiveLegacySnapshot(snapshot, reason = "isolated") {
  if (!snapshot || Object.keys(snapshot).length === 0) return false;
  const existing = safeGetItem(LEGACY_ARCHIVE_KEY, null);
  if (existing && typeof existing === "object" && existing.entries && Object.keys(existing.entries).length > 0) {
    // Keep the original archive untouched; never overwrite an earlier backup.
    return false;
  }
  safeSetItem(LEGACY_ARCHIVE_KEY, { // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
    archivedAt: new Date().toISOString(),
    reason,
    entries: snapshot,
  });
  return true;
}

/**
 * Copies every current top-level user-scoped key into `uid`'s namespace.
 * Keys missing from the active working set are removed from the namespace so
 * deletions remain reflected on future logins.
 */
export function snapshotActiveKeysToNamespace(uid) {
  const safeUid = normalizeUid(uid);
  const storage = getStorage();
  if (!safeUid || !storage) return false;

  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const nsKey = getNamespacedKey(safeUid, key);
    if (!nsKey) continue;
    const raw = storage.getItem(key);
    if (raw === null) {
      storage.removeItem(nsKey);
    } else {
      storage.setItem(nsKey, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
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
 */
export function restoreNamespaceToActiveKeys(uid) {
  const safeUid = normalizeUid(uid);
  const storage = getStorage();
  if (!storage) return false;

  clearActiveWorkingKeys();
  if (!safeUid) return true;

  for (const key of USER_SCOPED_STORAGE_KEYS) {
    const nsKey = getNamespacedKey(safeUid, key);
    if (!nsKey) continue;
    const raw = storage.getItem(nsKey);
    if (raw !== null) {
      storage.setItem(key, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
    }
  }
  return true;
}

export function getNamespacedUserItem(uid, key, fallback = null) {
  const nsKey = getNamespacedKey(uid, key);
  if (!nsKey) return fallback;
  return safeGetItem(nsKey, fallback);
}

/**
 * Switches local working storage cleanly to `nextUid`.
 * - If another user `prevUid` was active, snapshots `prevUid`'s data to its own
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
    snapshotActiveKeysToNamespace(prevUid);
    clearActiveWorkingKeys();
    if (targetUid) {
      restoreNamespaceToActiveKeys(targetUid);
      storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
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
    archiveLegacySnapshot(legacySnapshot, `migrated-to:${targetUid}`);
    // Preserve any existing namespaced entries for targetUid; copy legacy keys only if absent.
    for (const key of USER_SCOPED_STORAGE_KEYS) {
      const nsKey = getNamespacedKey(targetUid, key);
      const existingRaw = nsKey ? storage.getItem(nsKey) : null;
      const legacyRaw = storage.getItem(key);
      if (nsKey && existingRaw === null && legacyRaw !== null) {
        storage.setItem(nsKey, legacyRaw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE
      }
    }
    // Load the unified namespace into active working keys so no legacy key leaks raw.
    restoreNamespaceToActiveKeys(targetUid);
    storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
    saveLegacyMigrationState({
      completed: true,
      migratedToUid: targetUid,
      migratedAt: new Date().toISOString(),
      verified: true,
      archived: true,
      lastSignedInUid: targetUid,
    });
    return {
      switched: true,
      previousUid: null,
      activeUid: targetUid,
      migratedLegacy: true,
      archivedLegacy: true,
    };
  }

  let archivedLegacy = false;
  if (hasLegacyData) {
    archivedLegacy = archiveLegacySnapshot(
      legacySnapshot,
      migrationState.completed
        ? `post-migration-unowned:${targetUid}`
        : `unverified-isolated:${targetUid}`
    );
    clearActiveWorkingKeys();
    for (const key of TRAINING_UNSCOPED_KEYS) {
      storage.removeItem(key);
    }
    if (archivedLegacy && !migrationState.archived) {
      saveLegacyMigrationState({ archived: true });
    }
  }

  restoreNamespaceToActiveKeys(targetUid);
  storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA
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
 * saves `uid`'s active working keys into `uid`'s namespace, clears active working
 * keys, and unsets `ACTIVE_STORAGE_UID_KEY`.
 */
export function deactivateAccountStorageScope(uid = null) {
  const storage = getStorage();
  if (!storage) return false;
  const currentUid = getActiveStorageUid();
  const targetUid = normalizeUid(uid) || currentUid;
  if (currentUid && (!targetUid || currentUid === targetUid)) {
    snapshotActiveKeysToNamespace(currentUid);
    clearActiveWorkingKeys();
    storage.removeItem(ACTIVE_STORAGE_UID_KEY);
    saveLegacyMigrationState({ lastSignedInUid: currentUid });
    return true;
  }
  return false;
}

/**
 * Utility for explicit recovery/admin: restores archived legacy backup to a chosen UID namespace.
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
