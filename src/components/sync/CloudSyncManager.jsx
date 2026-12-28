import React, { useEffect, useRef, useCallback } from "react";
import { useSelector, useDispatch, shallowEqual } from "react-redux";
import { store, sel, uiActions, learnActions, collectionsActions, goalsActions, revisionActions, playerActions, quranActions } from "../../store.js";
import { doc, getDoc } from "firebase/firestore";
import { firebaseAuth, firebaseDb, firebaseConfig, isFirebaseConfigured } from "../../firebase.js";
import { DATA_KEYS, CLOUD_SYNC_KEYS, GOAL_STORAGE_TO_STATE, serializeCloudPreferences, mergeLearnData, getDeviceId, hasCompletedInitialCloudRestore, markInitialCloudRestoreCompleted, stripUndefinedDeep } from "../../utils/syncUtils.js";
import { safeGetItem } from "../../utils/safeStorage.js";
import { PersistenceRepository } from "../../utils/persistenceRepository.js";
import { restoreMissingCloudRecordings } from "../../utils/recordingsCloudSync.js";
import { activateTrainingStorageScope, deactivateTrainingStorageScope, mergeCloudTrainingState, serializeTrainingStateForCloud, TRAINING_CLOUD_FIELD } from "../../utils/trainingEngine.js";
import { syncLearningDataToCloud } from "../../utils/learningDataCloudSync.js";
import { createCloudSyncQueue } from "../../utils/cloudSyncQueue.js";

const SYNC_PREFIX = "[QuranAI][SYNC]";
const logSync = (level, event, details = {}) => {
  const payload = { event, at: new Date().toISOString(), ...details };
  console[level](`${SYNC_PREFIX} ${JSON.stringify(payload)}`);
};
const CLOUD_FIELDS = [...CLOUD_SYNC_KEYS, TRAINING_CLOUD_FIELD];

const countRecords = (value) => {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === "object") return Object.keys(value).length;
  return value == null ? 0 : 1;
};

const summarizeCloudData = (data) => Object.fromEntries(
  CLOUD_FIELDS
    .filter((key) => Object.prototype.hasOwnProperty.call(data || {}, key))
    .map((key) => [key, countRecords(data[key])])
);

const hasRecognizedCloudData = (data) =>
  CLOUD_FIELDS.some((key) => Object.prototype.hasOwnProperty.call(data || {}, key));

export function CloudSyncManager({ uid }) {
  const dispatch = useDispatch();
  const learnData = useSelector(sel.learnData);
  const collections = useSelector(sel.collections, shallowEqual);
  const activity = useSelector(sel.activity);
  const goals = useSelector(sel.goals, shallowEqual);
  const options = useSelector(sel.options, shallowEqual);
  const revision = useSelector(sel.revision, shallowEqual);
  const playerPreferences = useSelector(sel.playerPreferences, shallowEqual);
  const selectedSurah = useSelector(sel.selectedSurah);

  const pushQueueRef = useRef(null);
  const saveTimerRef = useRef(null);
  const cloudReadyRef = useRef(false);
  const syncGenerationRef = useRef(0);
  const goalsRef = useRef(goals);

  useEffect(() => {
    goalsRef.current = goals;
  }, [goals]);



  // Apply the cloud snapshot to persistent storage and then hydrate Redux.
  const applyCloudData = useCallback((cloudData) => {
    const mergedState = PersistenceRepository.mergeCloudData(cloudData);
    if (!mergedState) {
      throw new Error("Firestore returned an invalid user-data document.");
    }

    // AppInner owns several local-first React states; notify it after the
    // repository has written every cloud-managed key back to local storage.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("quran:cloud-restored"));
    }

    const hydrated = [];
    if (mergedState.learnData) {
      dispatch(learnActions.restoreFromCloud(mergedState.learnData));
      hydrated.push("learnData");
    }
    if (mergedState.collections) {
      dispatch(collectionsActions.restoreFromCloud(mergedState.collections));
      hydrated.push("collections");
    }
    if (mergedState.activity) {
      dispatch(goalsActions.restoreActivityFromCloud(mergedState.activity));
      hydrated.push("activity");
    }
    if (mergedState.revision) {
      dispatch(revisionActions.restoreFromCloud(mergedState.revision));
      hydrated.push("revision");
    }
    if (mergedState.options?.ui) {
      dispatch(uiActions.restorePersistentPreferencesFromCloud(mergedState.options.ui));
      hydrated.push("uiPreferences");
    }
    if (mergedState.options?.player) {
      dispatch(playerActions.restorePersistentPreferencesFromCloud(mergedState.options.player));
      hydrated.push("playerPreferences");
    }
    if (mergedState.options?.quran) {
      const lastSelectedSurah = mergedState.options.quran.lastSelectedSurah;
      if (lastSelectedSurah != null) {
        dispatch(quranActions.restoreLastSelectedSurahFromCloud(lastSelectedSurah));
        hydrated.push("lastSelectedSurah");
      }
      hydrated.push("quranPreferences");
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("quran:preferences-restored"));
    }
    if (mergedState.loopBySurah) {
      dispatch(playerActions.restoreLoopBySurahFromCloud(mergedState.loopBySurah));
      hydrated.push("loopBySurah");
    }
    if (mergedState.lastAyatBySurah) {
      dispatch(quranActions.restoreLastAyatFromCloud(mergedState.lastAyatBySurah));
      hydrated.push("lastAyatBySurah");
    }
    if (mergedState.goals) {
      for (const [key, value] of Object.entries(mergedState.goals)) {
        dispatch(goalsActions.setGoal({ key, value }));
      }
      hydrated.push("goals");
    }
    if (cloudData[TRAINING_CLOUD_FIELD]) {
      mergeCloudTrainingState(cloudData[TRAINING_CLOUD_FIELD]);
      hydrated.push("training");
    }

    logSync("info", "cloud-data-hydrated", {
      fields: Object.keys(summarizeCloudData(cloudData)),
      counts: summarizeCloudData(cloudData),
      reduxSlices: hydrated,
    });
    return hydrated;
  }, [dispatch]);

  const performCloudPush = useCallback(async () => {
    if (!uid || !firebaseDb || !isFirebaseConfigured || !cloudReadyRef.current) {
      return false;
    }
    try {
      const get = (key) => safeGetItem(key, null);
      const currentState = store.getState();
      const payload = {
        updatedAt: new Date().toISOString(),
        deviceId: getDeviceId(),
        ...Object.fromEntries(CLOUD_SYNC_KEYS.filter((key) => key !== DATA_KEYS.OPTIONS).map((key) => {
          const stateKey = GOAL_STORAGE_TO_STATE[key];
          const value = stateKey ? currentState.goals?.[stateKey] : get(key);
          return [key, value ?? null];
        })),
        [DATA_KEYS.OPTIONS]: serializeCloudPreferences({
          ui: currentState.ui,
          player: currentState.player,
          quran: currentState.quran,
        }),
        [TRAINING_CLOUD_FIELD]: serializeTrainingStateForCloud(),
      };
      logSync("info", "cloud-write-start", {
        uidSuffix: String(uid).slice(-6),
        counts: summarizeCloudData(payload),
      });
      const localLearnData = payload[DATA_KEYS.LEARN] || {};
      const mergedLearnData = await syncLearningDataToCloud({
        db: firebaseDb,
        uid,
        payload,
      });

      // Keep local storage and Redux aligned when another device contributed
      // word events since this device's last cloud read.
      const hasNewWordEvents = Object.entries(mergedLearnData).some(([key, entry]) => {
        const localEvents = Array.isArray(localLearnData[key]?.wordRevisionHistory)
          ? localLearnData[key].wordRevisionHistory
          : [];
        const localIds = new Set(localEvents.map((event) =>
          event.id || [event.wordIndex, event.action, event.date, event.cycle ?? ""].join("|")
        ));
        return (entry?.wordRevisionHistory || []).some((event) =>
          !localIds.has(event.id || [event.wordIndex, event.action, event.date, event.cycle ?? ""].join("|"))
        );
      });
      payload[DATA_KEYS.LEARN] = mergedLearnData;
      if (hasNewWordEvents) {
        PersistenceRepository.setLocal(DATA_KEYS.LEARN, mergedLearnData);
        dispatch(learnActions.restoreFromCloud(mergedLearnData));
      }
      logSync("info", "cloud-write-success", {
        uidSuffix: String(uid).slice(-6),
        fields: Object.keys(summarizeCloudData(payload)),
        wordRevisionEvents: Object.values(mergedLearnData).reduce(
          (total, entry) => total + (entry?.wordRevisionHistory?.length || 0),
          0
        ),
      });
      return true;
    } catch (error) {
      logSync("error", "cloud-write-failed", {
        code: error?.code || "unknown",
        message: error?.message || String(error),
        uidSuffix: String(uid).slice(-6),
        projectId: firebaseConfig.projectId,
      });
      return false;
    }
  }, [uid, dispatch]);

  // One queue per authenticated account session. Concurrent change notifications
  // are coalesced into a follow-up write instead of being silently dropped.
  useEffect(() => {
    cloudReadyRef.current = false;
    const generation = ++syncGenerationRef.current;
    const queue = createCloudSyncQueue({
      sync: () => generation === syncGenerationRef.current ? performCloudPush() : false,
      isActive: () => generation === syncGenerationRef.current,
    });
    pushQueueRef.current = queue;

    logSync("info", "session-start", {
      projectId: firebaseConfig.projectId,
      uidSuffix: String(uid || "").slice(-6),
      configured: isFirebaseConfigured,
    });
    activateTrainingStorageScope(uid);

    return () => {
      queue.dispose();
      if (pushQueueRef.current === queue) pushQueueRef.current = null;
      if (syncGenerationRef.current === generation) syncGenerationRef.current += 1;
      cloudReadyRef.current = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      deactivateTrainingStorageScope(uid);
      logSync("info", "session-cleanup", { uidSuffix: String(uid || "").slice(-6) });
    };
  }, [uid, performCloudPush]);

  const pushToCloud = useCallback(() => {
    const queue = pushQueueRef.current;
    return queue ? queue.request() : Promise.resolve(false);
  }, []);

  // Never push local state until the initial Firestore read has succeeded.
  // Otherwise a transient permission/network failure can overwrite remote data.
  useEffect(() => {
    if (!uid || !firebaseDb || !isFirebaseConfigured) {
      logSync("error", "cloud-sync-disabled", {
        hasUid: Boolean(uid),
        hasFirestore: Boolean(firebaseDb),
        configured: isFirebaseConfigured,
        projectId: firebaseConfig.projectId,
      });
      return undefined;
    }

    let cancelled = false;
    const generation = syncGenerationRef.current;

    const pull = async () => {
      const deviceId = getDeviceId();
      const firstDeviceLogin = !hasCompletedInitialCloudRestore(uid, deviceId);
      const authenticatedUid = firebaseAuth.currentUser?.uid || null;
      const authUidMatches = authenticatedUid === uid;
      logSync("info", "cloud-read-start", {
        uidSuffix: String(uid).slice(-6),
        deviceSuffix: String(deviceId).slice(-6),
        firstDeviceLogin,
        authenticated: Boolean(authenticatedUid),
        authUidMatches,
        authUidSuffix: String(authenticatedUid || "").slice(-6),
        projectId: firebaseConfig.projectId,
        path: "users/{uid}",
      });

      const restoreFirstDeviceRecordings = async () => {
        if (!firstDeviceLogin) return;
        logSync("info", "first-device-restore-start", {
          uidSuffix: String(uid).slice(-6),
          deviceSuffix: String(deviceId).slice(-6),
          scope: "personal-data-and-cloud-backed-recordings",
        });
        const result = await restoreMissingCloudRecordings({
          shouldContinue: () => !cancelled && generation === syncGenerationRef.current,
        });
        if (cancelled || generation !== syncGenerationRef.current || result.cancelled) return;
        logSync("info", "first-device-recordings-restore-result", {
          remoteCount: result.remoteCount,
          downloadedCount: result.downloadedCount,
          skippedCount: result.skippedCount,
          failedCount: result.failedCount,
          ok: result.ok,
        });
        if (!result.ok) {
          logSync("warn", "first-device-restore-incomplete", {
            action: "will-retry-on-next-login",
            failedCount: result.failedCount,
          });
          return;
        }

        markInitialCloudRestoreCompleted(uid, deviceId);
        if (hasCompletedInitialCloudRestore(uid, deviceId)) {
          logSync("info", "first-device-restore-completed", {
            uidSuffix: String(uid).slice(-6),
            deviceSuffix: String(deviceId).slice(-6),
            downloadedRecordings: result.downloadedCount,
          });
        } else {
          logSync("warn", "first-device-restore-marker-not-persisted", {
            action: "will-retry-on-next-login",
          });
        }
      };

      try {
        const snapshot = await getDoc(doc(firebaseDb, "users", uid));
        if (cancelled || generation !== syncGenerationRef.current) return;

        if (!snapshot.exists()) {
          logSync("warn", "cloud-document-not-found", {
            uidSuffix: String(uid).slice(-6),
            projectId: firebaseConfig.projectId,
            action: "initialize-new-cloud-document-from-local-data",
          });
          cloudReadyRef.current = true;
          await pushToCloud();
          if (!cancelled && generation === syncGenerationRef.current) {
            await restoreFirstDeviceRecordings();
          }
          return;
        }

        const cloudData = snapshot.data() || {};
        const summary = summarizeCloudData(cloudData);
        logSync("info", "cloud-read-success", {
          uidSuffix: String(uid).slice(-6),
          projectId: firebaseConfig.projectId,
          documentExists: true,
          fields: Object.keys(cloudData),
          recognizedFields: summary,
          recordCounts: summary,
        });

        if (!hasRecognizedCloudData(cloudData)) {
          // Existing document with an unexpected schema may belong to a legacy
          // version. Do not initialize over it; preserve it for investigation.
          logSync("error", "cloud-document-unrecognized", {
            uidSuffix: String(uid).slice(-6),
            fields: Object.keys(cloudData),
            action: "write-blocked-to-protect-existing-cloud-data",
          });
          return;
        }

        applyCloudData(cloudData);
        if (cancelled || generation !== syncGenerationRef.current) return;
        cloudReadyRef.current = true;
        logSync("info", "initial-sync-ready", {
          uidSuffix: String(uid).slice(-6),
          projectId: firebaseConfig.projectId,
        });
        await pushToCloud();
        if (!cancelled && generation === syncGenerationRef.current) {
          await restoreFirstDeviceRecordings();
        }
      } catch (error) {
        if (cancelled || generation !== syncGenerationRef.current) return;
        cloudReadyRef.current = false;
        logSync("error", "cloud-read-failed-write-blocked", {
          code: error?.code || "unknown",
          message: error?.message || String(error),
          uidSuffix: String(uid).slice(-6),
          authUidMatches: firebaseAuth.currentUser?.uid === uid,
          authenticated: Boolean(firebaseAuth.currentUser?.uid),
          projectId: firebaseConfig.projectId,
          likelyCause: error?.code === "permission-denied"
            ? "firestore-rules-denied-owner-read-or-auth-token-not-recognized"
            : null,
          action: "no-cloud-write-until-a-successful-read",
        });
      }
    };

    pull();
    if (typeof window !== "undefined") window.addEventListener("online", pull);
    return () => {
      if (typeof window !== "undefined") window.removeEventListener("online", pull);
      cancelled = true;
      cloudReadyRef.current = false;
    };
  }, [uid, applyCloudData, pushToCloud]);

  // Training state is local-first and emits its own event because it is not Redux state.
  useEffect(() => {
    if (!uid || !isFirebaseConfigured || typeof window === "undefined") return undefined;
    const scheduleTrainingPush = () => {
      if (!cloudReadyRef.current) {
        logSync("warn", "training-write-skipped-cloud-not-ready");
        return;
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(pushToCloud, 900);
    };
    window.addEventListener("quran:training-updated", scheduleTrainingPush);
    window.addEventListener("quran:preferences-updated", scheduleTrainingPush);
    return () => {
      window.removeEventListener("quran:training-updated", scheduleTrainingPush);
      window.removeEventListener("quran:preferences-updated", scheduleTrainingPush);
    };
  }, [uid, pushToCloud]);

  // Debounced push after hydration only.
  useEffect(() => {
    if (!uid || !isFirebaseConfigured) return undefined;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (cloudReadyRef.current) pushToCloud();
    }, 3000);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [uid, learnData, collections, activity, goals, options, revision, playerPreferences, selectedSurah?.number, pushToCloud]);

  return null;
}
