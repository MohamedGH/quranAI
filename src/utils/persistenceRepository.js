// ─── Unified Persistence & Repository Manager ────────────────────────────────
// Encapsulates local state, IndexedDB audio cache, and Cloud Sync operations.

import { safeGetItem, safeSetItem, safeRemoveItem } from "./safeStorage.js";
import {
  DATA_KEYS,
  CLOUD_SYNC_KEYS,
  GOAL_STORAGE_TO_STATE,
  UI_PREFERENCE_STORAGE_KEYS,
  PLAYER_PREFERENCE_STORAGE_KEYS,
  QURAN_PREFERENCE_STORAGE_KEYS,
  normalizeQuranPreferenceValue,
  mergeLearnData,
  mergeActivity,
  mergeCollections,
} from "./syncUtils.js";
import { cacheAudioBuffer, getCachedAudioBuffer, clearAudioCache } from "./audioCache.js";

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asRecord = (value) => isRecord(value) ? value : {};

const mergeUiElementPositions = (local, remote) => {
  const merged = { ...asRecord(local) };
  for (const [key, remotePosition] of Object.entries(asRecord(remote))) {
    if (!isRecord(remotePosition) || typeof remotePosition.selector !== "string") continue;
    const localPosition = merged[key];
    const remoteTime = String(remotePosition.updatedAt || "");
    const localTime = String(localPosition?.updatedAt || "");
    if (!localPosition || remoteTime >= localTime) merged[key] = remotePosition;
  }
  return Object.fromEntries(
    Object.entries(merged)
      .sort((a, b) => String(b[1]?.updatedAt || "").localeCompare(String(a[1]?.updatedAt || "")))
      .slice(0, 300)
  );
};

const mergeRevisionMastery = (local, remote) => {
  const merged = { ...asRecord(local) };
  for (const [key, remoteValue] of Object.entries(asRecord(remote))) {
    const localValue = merged[key];
    if (!isRecord(localValue) || !isRecord(remoteValue)) {
      merged[key] = remoteValue;
      continue;
    }
    const localTime = String(localValue.updatedAt || "");
    const remoteTime = String(remoteValue.updatedAt || "");
    const remoteNewer = remoteTime >= localTime;
    const winner = remoteNewer ? remoteValue : localValue;
    const loser = remoteNewer ? localValue : remoteValue;
    merged[key] = {
      ...loser,
      ...winner,
      correct: Math.max(Number(localValue.correct) || 0, Number(remoteValue.correct) || 0),
      total: Math.max(Number(localValue.total) || 0, Number(remoteValue.total) || 0),
    };
  }
  return merged;
};

export const PersistenceRepository = {
  getLocal(key, fallback = null) {
    return safeGetItem(key, fallback);
  },

  setLocal(key, value) {
    return safeSetItem(key, value);
  },

  removeLocal(key) {
    return safeRemoveItem(key);
  },

  async cacheAudio(key, buffer) {
    try {
      return await cacheAudioBuffer(key, buffer);
    } catch (error) {
      console.warn("[PersistenceRepository] cacheAudio error:", error);
      return false;
    }
  },

  async getCachedAudio(key) {
    try {
      return await getCachedAudioBuffer(key);
    } catch (error) {
      console.warn("[PersistenceRepository] getCachedAudio error:", error);
      return null;
    }
  },

  async clearAudio() {
    try {
      return await clearAudioCache();
    } catch (error) {
      console.warn("[PersistenceRepository] clearAudio error:", error);
      return false;
    }
  },

  // Merge the Firestore snapshot with this device before Redux hydration.
  // Respects `mergeOptions.pendingDomains` so unsynced local changes are never overwritten.
  mergeCloudData(cloudData, mergeOptions = {}) {
    if (!cloudData || typeof cloudData !== "object" || Array.isArray(cloudData)) return null;

    const pendingDomains = mergeOptions?.pendingDomains instanceof Set
      ? mergeOptions.pendingDomains
      : new Set(Array.isArray(mergeOptions?.pendingDomains) ? mergeOptions.pendingDomains : []);
    const isPending = (domain) => pendingDomains.has(domain);

    const mergedState = {};
    const hasCloudField = (key) => Object.prototype.hasOwnProperty.call(cloudData, key);
    const readLocal = (key, fallback) => safeGetItem(key, fallback);

    if (isRecord(cloudData[DATA_KEYS.LEARN])) {
      const merged = mergeLearnData(asRecord(readLocal(DATA_KEYS.LEARN, {})), cloudData[DATA_KEYS.LEARN]);
      safeSetItem(DATA_KEYS.LEARN, merged);
      mergedState.learnData = merged;
    }

    if (isRecord(cloudData[DATA_KEYS.ACTIVITY])) {
      const merged = mergeActivity(asRecord(readLocal(DATA_KEYS.ACTIVITY, {})), cloudData[DATA_KEYS.ACTIVITY]);
      safeSetItem(DATA_KEYS.ACTIVITY, merged);
      mergedState.activity = merged;
    }

    if (Array.isArray(cloudData[DATA_KEYS.COLLECTIONS])) {
      const localCollections = readLocal(DATA_KEYS.COLLECTIONS, []);
      const merged = mergeCollections(Array.isArray(localCollections) ? localCollections : [], cloudData[DATA_KEYS.COLLECTIONS]);
      safeSetItem(DATA_KEYS.COLLECTIONS, merged);
      mergedState.collections = merged;
    }

    for (const key of CLOUD_SYNC_KEYS) {
      if (
        key === DATA_KEYS.LEARN ||
        key === DATA_KEYS.ACTIVITY ||
        key === DATA_KEYS.COLLECTIONS ||
        !hasCloudField(key)
      ) continue;

      const incoming = cloudData[key];
      const local = readLocal(key, null);
      const goalStateKey = GOAL_STORAGE_TO_STATE[key];
      let merged;

      // Never let a remote snapshot overwrite pending unsynced local goals/preferences.
      if (goalStateKey && isPending("goals")) continue;
      if (
        (key === DATA_KEYS.OPTIONS || key === DATA_KEYS.LOOP_BY_SURAH || key === DATA_KEYS.LAST_AYAT_BY_SURAH) &&
        isPending("preferences")
      ) {
        if (key === DATA_KEYS.OPTIONS && isRecord(incoming) && isRecord(local)) {
          // Still merge non-conflicting remote UI element positions if any.
          const mergedPositions = mergeUiElementPositions(
            mergeUiElementPositions(local.ui?.uiElementPositions, safeGetItem("quran_uiElementPositions", {})),
            incoming.ui?.uiElementPositions
          );
          const preserved = {
            ...local,
            ui: { ...asRecord(local.ui), uiElementPositions: mergedPositions },
          };
          safeSetItem(DATA_KEYS.OPTIONS, preserved);
          safeSetItem("quran_uiElementPositions", mergedPositions);
          mergedState.options = preserved;
        }
        continue;
      }

      // In legacy documents, missing numeric goals may have been serialized as
      // null. Keep the current device defaults rather than turning them into null.
      if (
        goalStateKey &&
        incoming == null &&
        key !== DATA_KEYS.GOAL_TARGET_SURAH &&
        key !== DATA_KEYS.GOAL_TARGET_DATE
      ) continue;

      if (key === DATA_KEYS.REVISION) {
        if (!isRecord(incoming)) continue;
        merged = mergeRevisionMastery(local, incoming);
        mergedState.revision = merged;
      } else if (key === DATA_KEYS.OPTIONS) {
        if (!isRecord(incoming)) continue;
        const localOptions = asRecord(local);
        const mergedQuran = { ...asRecord(localOptions.quran) };
        for (const [field, value] of Object.entries(asRecord(incoming.quran))) {
          if (Object.prototype.hasOwnProperty.call(QURAN_PREFERENCE_STORAGE_KEYS, field)) {
            const normalized = normalizeQuranPreferenceValue(field, value);
            if (normalized !== undefined) mergedQuran[field] = normalized;
          } else {
            mergedQuran[field] = value;
          }
        }
        merged = {
          ...localOptions,
          ...incoming,
          ui: {
            ...asRecord(localOptions.ui),
            ...asRecord(incoming.ui),
            uiElementPositions: mergeUiElementPositions(
              mergeUiElementPositions(
                localOptions.ui?.uiElementPositions,
                safeGetItem("quran_uiElementPositions", {})
              ),
              incoming.ui?.uiElementPositions
            ),
          },
          player: { ...asRecord(localOptions.player), ...asRecord(incoming.player) },
          quran: mergedQuran,
          schemaVersion: Math.max(1, Number(incoming.schemaVersion) || Number(localOptions.schemaVersion) || 1),
        };
        mergedState.options = merged;
        for (const [field, storageKey] of Object.entries(UI_PREFERENCE_STORAGE_KEYS)) {
          if (Object.prototype.hasOwnProperty.call(merged.ui, field)) safeSetItem(storageKey, merged.ui[field]);
        }
        for (const [field, storageKey] of Object.entries(PLAYER_PREFERENCE_STORAGE_KEYS)) {
          if (Object.prototype.hasOwnProperty.call(merged.player, field)) safeSetItem(storageKey, merged.player[field]);
        }
        for (const [field, storageKey] of Object.entries(QURAN_PREFERENCE_STORAGE_KEYS)) {
          if (Object.prototype.hasOwnProperty.call(merged.quran, field)) {
            const normalized = normalizeQuranPreferenceValue(field, merged.quran[field]);
            if (normalized !== undefined) safeSetItem(QURAN_PREFERENCE_STORAGE_KEYS[field], normalized);
          }
        }
      } else if (
        key === DATA_KEYS.LOOP_BY_SURAH ||
        key === DATA_KEYS.LAST_AYAT_BY_SURAH
      ) {
        if (!isRecord(incoming)) continue;
        merged = { ...asRecord(local), ...incoming };
        if (key === DATA_KEYS.LOOP_BY_SURAH) mergedState.loopBySurah = merged;
        if (key === DATA_KEYS.LAST_AYAT_BY_SURAH) mergedState.lastAyatBySurah = merged;
      } else {
        // Null is a valid cloud value for cleared goal targets.
        merged = incoming;
      }

      safeSetItem(key, merged);
      if (goalStateKey) {
        mergedState.goals = { ...(mergedState.goals || {}), [goalStateKey]: merged };
      }
    }

    return mergedState;
  },
};

export { mergeRevisionMastery };
