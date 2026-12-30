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
  ROUTE_OWNED_UI_FIELDS,
  normalizeQuranPreferenceValue,
  mergeLearnData,
  mergeActivity,
  mergeCollections,
} from "./syncUtils.js";
import {
  TOMBSTONE_SCOPES,
  mergeDomainTombstones,
  mergeLocalTombstones,
  readLocalTombstones,
  isDeletedByTombstone,
  filterArrayWithTombstones,
  filterMapWithTombstones,
} from "./syncTombstones.js";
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

const mergeRevisionMastery = (local, remote, options = {}) => {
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
  const revTs = options?.tombstones?.[TOMBSTONE_SCOPES.REVISION];
  if (!isRecord(revTs)) return merged;
  const filtered = {};
  for (const [key, value] of Object.entries(merged)) {
    const surahPrefix = String(key).split(":")[0];
    const ts = revTs[key] || revTs[`surah:${surahPrefix}`];
    if (ts && isDeletedByTombstone(value, ts)) continue;
    filtered[key] = value;
  }
  return filtered;
};

const applyPreferenceTombstones = (quranPrefs, tombstones) => {
  if (!isRecord(quranPrefs) || !isRecord(tombstones)) return quranPrefs;
  const next = { ...quranPrefs };
  const idKey = (item) => (isRecord(item) && item.id != null ? String(item.id) : null);
  const linkKey = (item) => (isRecord(item) && item.key != null ? String(item.key) : null);
  if (Array.isArray(next.globalPartGroups) && tombstones[TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS]) {
    next.globalPartGroups = filterArrayWithTombstones(next.globalPartGroups, tombstones[TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS], idKey);
  }
  if (Array.isArray(next.globalWordRules) && tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_RULES]) {
    next.globalWordRules = filterArrayWithTombstones(next.globalWordRules, tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_RULES], idKey);
  }
  if (Array.isArray(next.globalWordTypes) && tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES]) {
    next.globalWordTypes = filterArrayWithTombstones(next.globalWordTypes, tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES], idKey);
  }
  if (Array.isArray(next.globalPhrasePatterns) && tombstones[TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS]) {
    next.globalPhrasePatterns = filterArrayWithTombstones(next.globalPhrasePatterns, tombstones[TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS], idKey);
  }
  if (Array.isArray(next.globalPartTemplates) && tombstones[TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES]) {
    next.globalPartTemplates = filterArrayWithTombstones(next.globalPartTemplates, tombstones[TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES], idKey);
  }
  if (Array.isArray(next.concordanceLinks) && tombstones[TOMBSTONE_SCOPES.CONCORDANCE_LINKS]) {
    next.concordanceLinks = filterArrayWithTombstones(next.concordanceLinks, tombstones[TOMBSTONE_SCOPES.CONCORDANCE_LINKS], linkKey);
  }
  if (Array.isArray(next.scheduledReminders) && tombstones[TOMBSTONE_SCOPES.SCHEDULED_REMINDERS]) {
    next.scheduledReminders = filterArrayWithTombstones(next.scheduledReminders, tombstones[TOMBSTONE_SCOPES.SCHEDULED_REMINDERS], idKey);
  }
  if (isRecord(next.globalWordColors) && tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS]) {
    next.globalWordColors = filterMapWithTombstones(next.globalWordColors, tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS]);
  }
  if (isRecord(next.globalWordStyles) && tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES]) {
    next.globalWordStyles = filterMapWithTombstones(next.globalWordStyles, tombstones[TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES]);
  }
  if (isRecord(next.remindersSnooze) && tombstones[TOMBSTONE_SCOPES.REMINDERS_SNOOZE]) {
    next.remindersSnooze = filterMapWithTombstones(next.remindersSnooze, tombstones[TOMBSTONE_SCOPES.REMINDERS_SNOOZE]);
  }
  return next;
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
  // Respects `mergeOptions.pendingDomains` and versioned tombstones so unsynced
  // local changes are never overwritten and deleted items never resurrect.
  mergeCloudData(cloudData, mergeOptions = {}) {
    if (!cloudData || typeof cloudData !== "object" || Array.isArray(cloudData)) return null;

    const pendingDomains = mergeOptions?.pendingDomains instanceof Set
      ? mergeOptions.pendingDomains
      : new Set(Array.isArray(mergeOptions?.pendingDomains) ? mergeOptions.pendingDomains : []);
    const isPending = (domain) => pendingDomains.has(domain);
    const preserveRouteOwnedUi = Boolean(mergeOptions?.preserveRouteOwnedUi);
    const routeOwnedSet = preserveRouteOwnedUi ? new Set(ROUTE_OWNED_UI_FIELDS) : null;

    const mergedTombstones = mergeDomainTombstones(
      readLocalTombstones(),
      mergeOptions?.tombstones
    );
    if (mergeOptions?.tombstones && Object.keys(mergeOptions.tombstones).length > 0) {
      mergeLocalTombstones(mergeOptions.tombstones);
    }

    const mergedState = {};
    const hasCloudField = (key) => Object.prototype.hasOwnProperty.call(cloudData, key);
    const readLocal = (key, fallback) => safeGetItem(key, fallback);

    if (isRecord(cloudData[DATA_KEYS.LEARN])) {
      const merged = mergeLearnData(
        asRecord(readLocal(DATA_KEYS.LEARN, {})),
        cloudData[DATA_KEYS.LEARN],
        { tombstones: mergedTombstones }
      );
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
      const merged = mergeCollections(
        Array.isArray(localCollections) ? localCollections : [],
        cloudData[DATA_KEYS.COLLECTIONS],
        { tombstones: mergedTombstones }
      );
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
          safeSetItem("quran_options", preserved);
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
        merged = mergeRevisionMastery(local, incoming, { tombstones: mergedTombstones });
        mergedState.revision = merged;
      } else if (key === DATA_KEYS.OPTIONS) {
        if (!isRecord(incoming)) continue;
        const localOptions = asRecord(local);
        let mergedQuran = { ...asRecord(localOptions.quran) };
        const localGlobalWordTypes = normalizeQuranPreferenceValue(
          "globalWordTypes",
          Array.isArray(mergedQuran.globalWordTypes)
            ? mergedQuran.globalWordTypes
            : readLocal(QURAN_PREFERENCE_STORAGE_KEYS.globalWordTypes, undefined)
        );
        const localDismissedInlineHints = normalizeQuranPreferenceValue(
          "dismissedInlineHints",
          {
            ...asRecord(mergedQuran.dismissedInlineHints),
            ...asRecord(readLocal(QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints, {})),
          }
        );
        if (localDismissedInlineHints !== undefined) {
          mergedQuran.dismissedInlineHints = localDismissedInlineHints;
        }
        for (const [field, value] of Object.entries(asRecord(incoming.quran))) {
          if (field === "globalWordTypes") {
            const incomingWordTypes = normalizeQuranPreferenceValue(field, value);
            if (incomingWordTypes !== undefined) {
              const byId = new Map();
              const order = [];
              const ingestWordTypes = (list, preferIncoming) => {
                for (const item of list) {
                  if (!isRecord(item) || item.id == null) continue;
                  const id = String(item.id);
                  if (!byId.has(id)) {
                    byId.set(id, item);
                    order.push(id);
                  } else {
                    const existing = byId.get(id);
                    const incomingNewer = String(item.updatedAt || "") >= String(existing.updatedAt || "");
                    if (incomingNewer && (String(item.updatedAt || "") > String(existing.updatedAt || "") || preferIncoming)) {
                      byId.set(id, { ...existing, ...item });
                    }
                  }
                }
              };
              ingestWordTypes(Array.isArray(localGlobalWordTypes) ? localGlobalWordTypes : [], false);
              ingestWordTypes(incomingWordTypes, true);
              mergedQuran.globalWordTypes = order.map((id) => byId.get(id));
            }
          } else if (field === "dismissedInlineHints") {
            const incomingHints = normalizeQuranPreferenceValue(field, value);
            if (incomingHints !== undefined) {
              mergedQuran[field] = {
                ...asRecord(mergedQuran.dismissedInlineHints),
                ...incomingHints,
              };
            }
          } else if (Object.prototype.hasOwnProperty.call(QURAN_PREFERENCE_STORAGE_KEYS, field)) {
            const normalized = normalizeQuranPreferenceValue(field, value);
            if (normalized !== undefined) mergedQuran[field] = normalized;
          } else {
            mergedQuran[field] = value;
          }
        }
        if (mergedQuran.globalWordTypes === undefined && Array.isArray(localGlobalWordTypes)) {
          mergedQuran.globalWordTypes = localGlobalWordTypes;
        }
        mergedQuran = applyPreferenceTombstones(mergedQuran, mergedTombstones);
        const mergedUi = {
          ...asRecord(localOptions.ui),
          ...asRecord(incoming.ui),
          uiElementPositions: mergeUiElementPositions(
            mergeUiElementPositions(
              localOptions.ui?.uiElementPositions,
              safeGetItem("quran_uiElementPositions", {})
            ),
            incoming.ui?.uiElementPositions
          ),
        };
        if (routeOwnedSet) {
          for (const field of routeOwnedSet) {
            const storageKey = UI_PREFERENCE_STORAGE_KEYS[field];
            if (Object.prototype.hasOwnProperty.call(asRecord(localOptions.ui), field)) {
              mergedUi[field] = localOptions.ui[field];
            } else {
              const currentLocalVal = storageKey ? readLocal(storageKey, undefined) : undefined;
              if (currentLocalVal !== undefined) mergedUi[field] = currentLocalVal;
              else delete mergedUi[field];
            }
          }
        }
        merged = {
          ...localOptions,
          ...incoming,
          ui: mergedUi,
          player: { ...asRecord(localOptions.player), ...asRecord(incoming.player) },
          quran: mergedQuran,
          schemaVersion: Math.max(1, Number(incoming.schemaVersion) || Number(localOptions.schemaVersion) || 1),
        };
        mergedState.options = merged;
        for (const [field, storageKey] of Object.entries(UI_PREFERENCE_STORAGE_KEYS)) {
          if (routeOwnedSet?.has(field)) continue;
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
