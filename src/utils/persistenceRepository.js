// ─── Unified Persistence & Repository Manager ────────────────────────────────
// Encapsulates local state, IndexedDB audio cache, and Cloud Sync operations.

import { safeGetItem, safeSetItem, safeRemoveItem } from "./safeStorage.js";
import {
  DATA_KEYS,
  CLOUD_SYNC_KEYS,
  GOAL_STORAGE_TO_STATE,
  mergeLearnData,
  mergeActivity,
  mergeCollections,
} from "./syncUtils.js";
import { cacheAudioBuffer, getCachedAudioBuffer, clearAudioCache } from "./audioCache.js";

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asRecord = (value) => isRecord(value) ? value : {};

const mergeRevisionMastery = (local, remote) => {
  const merged = { ...asRecord(local) };
  for (const [key, remoteValue] of Object.entries(asRecord(remote))) {
    const localValue = merged[key];
    if (!isRecord(localValue) || !isRecord(remoteValue)) {
      merged[key] = remoteValue;
      continue;
    }
    merged[key] = {
      ...localValue,
      ...remoteValue,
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
  // Map data is unioned; remote preferences/goal values override this device's defaults.
  mergeCloudData(cloudData) {
    if (!cloudData || typeof cloudData !== "object" || Array.isArray(cloudData)) return null;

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
      } else if (
        key === DATA_KEYS.LOOP_BY_SURAH ||
        key === DATA_KEYS.LAST_AYAT_BY_SURAH ||
        key === DATA_KEYS.OPTIONS
      ) {
        if (!isRecord(incoming)) continue;
        merged = { ...asRecord(local), ...incoming };
        if (key === DATA_KEYS.LOOP_BY_SURAH) mergedState.loopBySurah = merged;
        if (key === DATA_KEYS.LAST_AYAT_BY_SURAH) mergedState.lastAyatBySurah = merged;
        if (key === DATA_KEYS.OPTIONS) mergedState.options = merged;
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
