import React, { useEffect, useRef, useCallback } from "react";
import { useSelector, useDispatch, shallowEqual } from "react-redux";
import { sel, learnActions, collectionsActions, goalsActions, revisionActions, playerActions, quranActions } from "../../store.js";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { firebaseAuth, firebaseDb, firebaseConfig, isFirebaseConfigured } from "../../firebase.js";
import { DATA_KEYS, CLOUD_SYNC_KEYS, GOAL_STORAGE_TO_STATE, getDeviceId, hasCompletedInitialCloudRestore, markInitialCloudRestoreCompleted } from "../../utils/syncUtils.js";
import { safeGetItem } from "../../utils/safeStorage.js";
import { PersistenceRepository } from "../../utils/persistenceRepository.js";
import { restoreMissingCloudRecordings } from "../../utils/recordingsCloudSync.js";
import { activateTrainingStorageScope, deactivateTrainingStorageScope, mergeCloudTrainingState, serializeTrainingStateForCloud, TRAINING_CLOUD_FIELD } from "../../utils/trainingEngine.js";

const SYNC_PREFIX = "[QuranAI][SYNC]";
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

  const isSyncingRef = useRef(false);
  const saveTimerRef = useRef(null);
  const cloudReadyRef = useRef(false);
  const syncGenerationRef = useRef(0);
  const goalsRef = useRef(goals);

  useEffect(() => {
    goalsRef.current = goals;
  }, [goals]);

  useEffect(() => {
    cloudReadyRef.current = false;
    const generation = ++syncGenerationRef.current;
    console.info(SYNC_PREFIX, "session-start", {
      projectId: firebaseConfig.projectId,
      uidSuffix: String(uid || "").slice(-6),
      configured: isFirebaseConfigured,
    });
    activateTrainingStorageScope(uid);
    return () => {
      if (syncGenerationRef.current === generation) syncGenerationRef.current += 1;
      cloudReadyRef.current = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      deactivateTrainingStorageScope(uid);
      console.info(SYNC_PREFIX, "session-cleanup", { uidSuffix: String(uid || "").slice(-6) });
    };
  }, [uid]);

  // Apply the cloud snapshot to persistent storage and then hydrate Redux.
  const applyCloudData = useCallback((cloudData) => {
    const mergedState = PersistenceRepository.mergeCloudData(cloudData);
    if (!mergedState) {
      throw new Error("Firestore returned an invalid user-data document.");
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

    console.info(SYNC_PREFIX, "cloud-data-hydrated", {
      fields: Object.keys(summarizeCloudData(cloudData)),
      counts: summarizeCloudData(cloudData),
      reduxSlices: hydrated,
    });
    return hydrated;
  }, [dispatch]);

  const pushToCloud = useCallback(async () => {
    if (!uid || !firebaseDb || !isFirebaseConfigured || !cloudReadyRef.current || isSyncingRef.current) {
      return false;
    }
    isSyncingRef.current = true;
    try {
      const get = (key) => safeGetItem(key, null);
      const payload = {
        updatedAt: new Date().toISOString(),
        deviceId: getDeviceId(),
        ...Object.fromEntries(CLOUD_SYNC_KEYS.map((key) => {
          const stateKey = GOAL_STORAGE_TO_STATE[key];
          const value = stateKey ? goalsRef.current?.[stateKey] : get(key);
          return [key, value ?? null];
        })),
        [TRAINING_CLOUD_FIELD]: serializeTrainingStateForCloud(),
      };
      console.info(SYNC_PREFIX, "cloud-write-start", {
        uidSuffix: String(uid).slice(-6),
        counts: summarizeCloudData(payload),
      });
      await setDoc(doc(firebaseDb, "users", uid), payload, { merge: true });
      console.info(SYNC_PREFIX, "cloud-write-success", {
        uidSuffix: String(uid).slice(-6),
        fields: Object.keys(summarizeCloudData(payload)),
      });
      return true;
    } catch (error) {
      console.error(SYNC_PREFIX, "cloud-write-failed", {
        code: error?.code || "unknown",
        message: error?.message || String(error),
        uidSuffix: String(uid).slice(-6),
        projectId: firebaseConfig.projectId,
      });
      return false;
    } finally {
      isSyncingRef.current = false;
    }
  }, [uid]);

  // Never push local state until the initial Firestore read has succeeded.
  // Otherwise a transient permission/network failure can overwrite remote data.
  useEffect(() => {
    if (!uid || !firebaseDb || !isFirebaseConfigured) {
      console.error(SYNC_PREFIX, "cloud-sync-disabled", {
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
      console.info(SYNC_PREFIX, "cloud-read-start", {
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
        console.info(SYNC_PREFIX, "first-device-restore-start", {
          uidSuffix: String(uid).slice(-6),
          deviceSuffix: String(deviceId).slice(-6),
          scope: "personal-data-and-cloud-backed-recordings",
        });
        const result = await restoreMissingCloudRecordings({
          shouldContinue: () => !cancelled && generation === syncGenerationRef.current,
        });
        if (cancelled || generation !== syncGenerationRef.current || result.cancelled) return;
        console.info(SYNC_PREFIX, "first-device-recordings-restore-result", {
          remoteCount: result.remoteCount,
          downloadedCount: result.downloadedCount,
          skippedCount: result.skippedCount,
          failedCount: result.failedCount,
          ok: result.ok,
        });
        if (!result.ok) {
          console.warn(SYNC_PREFIX, "first-device-restore-incomplete", {
            action: "will-retry-on-next-login",
            failedCount: result.failedCount,
          });
          return;
        }

        markInitialCloudRestoreCompleted(uid, deviceId);
        if (hasCompletedInitialCloudRestore(uid, deviceId)) {
          console.info(SYNC_PREFIX, "first-device-restore-completed", {
            uidSuffix: String(uid).slice(-6),
            deviceSuffix: String(deviceId).slice(-6),
            downloadedRecordings: result.downloadedCount,
          });
        } else {
          console.warn(SYNC_PREFIX, "first-device-restore-marker-not-persisted", {
            action: "will-retry-on-next-login",
          });
        }
      };

      try {
        const snapshot = await getDoc(doc(firebaseDb, "users", uid));
        if (cancelled || generation !== syncGenerationRef.current) return;

        if (!snapshot.exists()) {
          console.warn(SYNC_PREFIX, "cloud-document-not-found", {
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
        console.info(SYNC_PREFIX, "cloud-read-success", {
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
          console.error(SYNC_PREFIX, "cloud-document-unrecognized", {
            uidSuffix: String(uid).slice(-6),
            fields: Object.keys(cloudData),
            action: "write-blocked-to-protect-existing-cloud-data",
          });
          return;
        }

        applyCloudData(cloudData);
        if (cancelled || generation !== syncGenerationRef.current) return;
        cloudReadyRef.current = true;
        console.info(SYNC_PREFIX, "initial-sync-ready", {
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
        console.error(SYNC_PREFIX, "cloud-read-failed-write-blocked", {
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
    return () => {
      cancelled = true;
      cloudReadyRef.current = false;
    };
  }, [uid, applyCloudData, pushToCloud]);

  // Training state is local-first and emits its own event because it is not Redux state.
  useEffect(() => {
    if (!uid || !isFirebaseConfigured || typeof window === "undefined") return undefined;
    const scheduleTrainingPush = () => {
      if (!cloudReadyRef.current) {
        console.warn(SYNC_PREFIX, "training-write-skipped-cloud-not-ready");
        return;
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(pushToCloud, 900);
    };
    window.addEventListener("quran:training-updated", scheduleTrainingPush);
    return () => window.removeEventListener("quran:training-updated", scheduleTrainingPush);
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
  }, [uid, learnData, collections, activity, goals, options, revision, pushToCloud]);

  return null;
}
