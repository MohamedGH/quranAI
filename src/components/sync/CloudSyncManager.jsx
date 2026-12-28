import React, { useEffect, useRef, useCallback } from "react";
import { useSelector, useDispatch, shallowEqual } from "react-redux";
import {
  store,
  sel,
  uiActions,
  learnActions,
  collectionsActions,
  goalsActions,
  revisionActions,
  playerActions,
  quranActions,
  quizActions,
  glossaryActions,
} from "../../store.js";
import { firebaseAuth, firebaseDb, firebaseConfig, isFirebaseConfigured } from "../../firebase.js";
import {
  DATA_KEYS,
  CLOUD_SYNC_KEYS,
  GOAL_STORAGE_TO_STATE,
  ROUTE_OWNED_UI_FIELDS,
  serializeCloudPreferences,
  getDeviceId,
  hasCompletedInitialCloudRestore,
  markInitialCloudRestoreCompleted,
} from "../../utils/syncUtils.js";
import { safeGetItem } from "../../utils/safeStorage.js";
import { PersistenceRepository } from "../../utils/persistenceRepository.js";
import { restoreMissingCloudRecordings } from "../../utils/recordingsCloudSync.js";
import {
  activateTrainingStorageScope,
  deactivateTrainingStorageScope,
  mergeCloudTrainingState,
  serializeTrainingStateForCloud,
  TRAINING_CLOUD_FIELD,
} from "../../utils/trainingEngine.js";
import {
  SYNC_DOMAINS,
  SYNC_SCHEMA_VERSION,
  extractDomainsFromFlatPayload,
  computeDomainFingerprints,
  detectChangedDomains,
  countDomainItems,
  hashSyncValue,
  assembleLegacyCompatibleData,
  isLearningShardId,
  getBaseDomainForDocId,
} from "../../utils/cloudSchema.js";
import {
  readLocalTombstones,
  mergeLocalTombstones,
} from "../../utils/syncTombstones.js";
import {
  activateAccountStorageScope,
  assertStorageOwnerMatches,
  getActiveStorageUid,
} from "../../utils/accountStorageIsolation.js";
import {
  enqueueSyncOperation,
  getNextDueSyncOperation,
  getNextRetryTimestamp,
  getPendingDomains,
  acknowledgeSyncOperation,
  markSyncOperationFailed,
  resumeAuthPausedOperations,
  getSyncQueueSummary,
  readSyncQueue,
} from "../../utils/syncQueue.js";
import {
  readCloudDomains,
  migrateLegacyToDomains,
  writeDomainToCloud,
  writeAllDomainsToCloud,
  subscribeToCloudDomains,
} from "../../utils/cloudDomainSync.js";
import { logSyncDiagnostic, recordSyncOperationTelemetry } from "../../utils/syncDiagnostics.js";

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

const buildLocalFlatPayload = () => {
  const get = (key) => safeGetItem(key, null);
  const currentState = store.getState();
  return {
    updatedAt: new Date().toISOString(),
    deviceId: getDeviceId(),
    ...Object.fromEntries(
      CLOUD_SYNC_KEYS.filter((key) => key !== DATA_KEYS.OPTIONS).map((key) => {
        const stateKey = GOAL_STORAGE_TO_STATE[key];
        const value = stateKey ? currentState.goals?.[stateKey] : get(key);
        return [key, value ?? null];
      })
    ),
    [DATA_KEYS.OPTIONS]: serializeCloudPreferences({
      ui: currentState.ui,
      player: currentState.player,
      quran: currentState.quran,
    }),
    [TRAINING_CLOUD_FIELD]: serializeTrainingStateForCloud(),
  };
};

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
  const quizPreferences = useSelector((state) => ({
    answerMode: state.quiz?.answerMode,
    hapticFeedback: state.quiz?.hapticFeedback,
    arabicFontSize: state.quiz?.arabicFontSize,
    showTajweedInQuiz: state.quiz?.showTajweedInQuiz,
    mistakes: state.quiz?.mistakes,
  }), shallowEqual);
  const glossaryPreferences = useSelector((state) => ({
    category: state.glossary?.category,
    recentTermIds: state.glossary?.recentTermIds,
  }), shallowEqual);

  const isSyncingRef = useRef(false);
  const syncPendingRef = useRef(false);
  const isApplyingRemoteRef = useRef(false);
  const cloudReadyRef = useRef(false);
  const syncGenerationRef = useRef(0);
  const saveTimerRef = useRef(null);
  const retryTimerRef = useRef(null);
  const lastSyncedFingerprintsRef = useRef(null);
  const domainVersionsRef = useRef({});
  const knownDocVersionsRef = useRef({});
  const knownDocHashesRef = useRef({});
  const isInitializingRef = useRef(false);
  const bufferedRealtimeUpdatesRef = useRef([]);
  const unsubSnapshotRef = useRef(null);
  const goalsRef = useRef(goals);

  useEffect(() => {
    goalsRef.current = goals;
  }, [goals]);

  const scheduleRetryTimer = useCallback((expectedGeneration) => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (!uid || expectedGeneration !== syncGenerationRef.current) return;
    const nextAt = getNextRetryTimestamp(uid);
    if (nextAt == null) return;
    const delay = Math.max(500, nextAt - Date.now());
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      if (expectedGeneration !== syncGenerationRef.current) return;
      if (cloudReadyRef.current) {
        drainQueueRef.current?.();
      }
    }, Math.min(delay, 60_000));
  }, [uid]);

  // Apply cloud snapshot to persistent storage and hydrate Redux WITHOUT
  // triggering a write feedback loop back to Firestore.
  const applyCloudData = useCallback((cloudData, { pendingDomains = new Set(), tombstones = null, isRealtime = false } = {}) => {
    isApplyingRemoteRef.current = true;
    try {
      const hashRoute = typeof window !== "undefined" ? String(window.location?.hash || "").replace(/^#/, "") : "";
      const routePath = hashRoute.split("?")[0] || "/";
      const isQuranReaderRoute =
        /^\/quran(?:\/|$)/.test(routePath) &&
        !/^\/quran\/book(?:3d)?(?:\/|$)/.test(routePath);
      const mergedState = PersistenceRepository.mergeCloudData(cloudData, {
        pendingDomains,
        tombstones,
        preserveRouteOwnedUi: isQuranReaderRoute,
      });
      if (!mergedState) {
        throw new Error("Firestore returned an invalid user-data document.");
      }
      // Restore only the quiz/glossary fields owned by the cloud payload. A full account
      // rehydration here would also reset live reader UI preferences during a realtime update.
      const cloudQuranPreferences = mergedState.options?.quran || {};
      dispatch(quizActions.restorePersistentPreferencesFromCloud({
        answerMode: cloudQuranPreferences.quizAnswerMode,
        hapticFeedback: cloudQuranPreferences.quizHaptic,
        arabicFontSize: cloudQuranPreferences.quizArabicFontSize,
        showTajweedInQuiz: cloudQuranPreferences.quizShowTajweed,
        mistakes: cloudQuranPreferences.quizSavedMistakes,
      }));
      dispatch(glossaryActions.restorePersistentPreferencesFromCloud({
        category: cloudQuranPreferences.glossaryCategory,
        recentTermIds: cloudQuranPreferences.glossaryRecent,
      }));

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
        const uiPayload = isQuranReaderRoute
          ? Object.fromEntries(
              Object.entries(mergedState.options.ui).filter(
                ([field]) => !ROUTE_OWNED_UI_FIELDS.includes(field)
              )
            )
          : mergedState.options.ui;
        if (Object.keys(uiPayload).length > 0) {
          dispatch(uiActions.restorePersistentPreferencesFromCloud(uiPayload));
        }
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
      if (cloudData[TRAINING_CLOUD_FIELD] && !pendingDomains.has("training")) {
        // Suppress `quran:training-updated` so hydration does not echo back to Firestore.
        mergeCloudTrainingState(cloudData[TRAINING_CLOUD_FIELD], {
          emitEvent: false,
          tombstones,
        });
        hydrated.push("training");
      }

      logSyncDiagnostic("info", isRealtime ? "remote-update-hydrated" : "cloud-data-hydrated", {
        fields: Object.keys(summarizeCloudData(cloudData)),
        counts: summarizeCloudData(cloudData),
        reduxSlices: hydrated,
        preservedPendingDomains: [...pendingDomains],
      });
      return hydrated;
    } finally {
      // Fingerprints guard against restore-to-write loops, so clear the guard
      // synchronously to avoid swallowing legitimate user edits made right after hydration.
      isApplyingRemoteRef.current = false;
    }
  }, [dispatch]);

  // Ref holder so retryTimer & recursive drain always call the latest callback.
  const drainQueueRef = useRef(null);

  // Drains queued operations strictly one at a time in order.
  // Any local edit arriving while a write is in flight sets `syncPendingRef`
  // and enqueues into the persistent queue, guaranteeing another drain pass.
  const drainSyncQueue = useCallback(async () => {
    if (!uid || !firebaseDb || !isFirebaseConfigured || !cloudReadyRef.current) {
      return false;
    }
    if (getActiveStorageUid() && !assertStorageOwnerMatches(uid)) {
      logSyncDiagnostic("warn", "sync-blocked-storage-owner-mismatch", {
        uid,
        activeStorageUid: getActiveStorageUid(),
      });
      return false;
    }
    if (isSyncingRef.current) {
      syncPendingRef.current = true;
      logSyncDiagnostic("info", "sync-queued-while-inflight", {
        uid,
        pendingCount: readSyncQueue(uid).length,
      });
      return false;
    }

    const generation = syncGenerationRef.current;
    isSyncingRef.current = true;
    syncPendingRef.current = false;
    let processedAny = false;

    try {
      while (generation === syncGenerationRef.current && cloudReadyRef.current) {
        const nextOp = getNextDueSyncOperation(uid);
        if (!nextOp) break;

        processedAny = true;
        const startedAt = new Date().toISOString();
        const deviceId = getDeviceId();
        const localPayload = buildLocalFlatPayload();
        const localTombstones = readLocalTombstones();
        const domains = extractDomainsFromFlatPayload(localPayload);
        const currentFingerprints = computeDomainFingerprints(localPayload);

        try {
          if (nextOp.mode === "full" || nextOp.domain === "full") {
            const fullRes = await writeAllDomainsToCloud({
              db: firebaseDb,
              uid,
              flatPayload: localPayload,
              tombstones: localTombstones,
              deviceId,
              updatedAt: startedAt,
              writeLegacyMirror: false,
            });
            if (generation !== syncGenerationRef.current) break;

            for (const [dId, res] of Object.entries(fullRes.results || {})) {
              domainVersionsRef.current[dId] = res.version;
            }
            lastSyncedFingerprintsRef.current = currentFingerprints;
            acknowledgeSyncOperation(uid, nextOp.id);
            recordSyncOperationTelemetry({
              opId: nextOp.id,
              domain: "full",
              mode: "full",
              itemCount: nextOp.itemCount || SYNC_DOMAINS.length,
              localVersion: nextOp.localVersion,
              cloudVersion: SYNC_SCHEMA_VERSION,
              startedAt,
              result: "success",
              attempts: (nextOp.attempts || 0) + 1,
              pendingCount: readSyncQueue(uid).length,
              bytesSent: fullRes.totalBytesSent,
            });
            continue;
          }

          const domainData = domains[nextOp.domain];
          if (domainData === undefined) {
            acknowledgeSyncOperation(uid, nextOp.id);
            continue;
          }

          const writeRes = await writeDomainToCloud({
            db: firebaseDb,
            uid,
            domainId: nextOp.domain,
            data: domainData,
            tombstones: localTombstones,
            shardIds: nextOp.shardIds || [],
            deviceId,
            localVersion: nextOp.localVersion,
            updatedAt: startedAt,
            writeLegacyMirror: false,
          });
          if (generation !== syncGenerationRef.current) break;
          if (writeRes?.tombstones && Object.keys(writeRes.tombstones).length > 0) {
            mergeLocalTombstones(writeRes.tombstones);
          }

          // Keep local learning data aligned if another device contributed concurrent
          // word revision events or parts inside the merged shard transaction.
          if (nextOp.domain === "learning" && writeRes.mergedData && Object.keys(writeRes.mergedData).length > 0) {
            const currentLocalLearn = store.getState().learn?.data || {};
            const hasNewRemoteEvents = Object.entries(writeRes.mergedData).some(([key, entry]) => {
              const localEvents = Array.isArray(currentLocalLearn[key]?.wordRevisionHistory)
                ? currentLocalLearn[key].wordRevisionHistory
                : [];
              const localIds = new Set(
                localEvents.map((e) => e.id || [e.wordIndex, e.action, e.date, e.cycle ?? ""].join("|"))
              );
              return (entry?.wordRevisionHistory || []).some(
                (e) => !localIds.has(e.id || [e.wordIndex, e.action, e.date, e.cycle ?? ""].join("|"))
              );
            });
            if (hasNewRemoteEvents) {
              const combinedLearn = { ...currentLocalLearn, ...writeRes.mergedData };
              isApplyingRemoteRef.current = true;
              try {
                PersistenceRepository.setLocal(DATA_KEYS.LEARN, combinedLearn);
                dispatch(learnActions.restoreFromCloud(combinedLearn));
              } finally {
                isApplyingRemoteRef.current = false;
              }
            }
          }

          domainVersionsRef.current[nextOp.domain] = writeRes.version;
          // Update only the synced domain's fingerprint so untouched pending domains stay dirty.
          if (!lastSyncedFingerprintsRef.current) {
            lastSyncedFingerprintsRef.current = { domains: {}, learningShards: {} };
          }
          if (nextOp.domain === "learning") {
            const freshShards = currentFingerprints.learningShards || {};
            const updatedShards = { ...(lastSyncedFingerprintsRef.current.learningShards || {}) };
            const writtenIds = nextOp.shardIds?.length ? nextOp.shardIds : Object.keys(freshShards);
            for (const sId of writtenIds) {
              if (freshShards[sId]) updatedShards[sId] = freshShards[sId];
            }
            lastSyncedFingerprintsRef.current = {
              ...lastSyncedFingerprintsRef.current,
              learningShards: updatedShards,
            };
          } else {
            lastSyncedFingerprintsRef.current = {
              ...lastSyncedFingerprintsRef.current,
              domains: {
                ...(lastSyncedFingerprintsRef.current.domains || {}),
                [nextOp.domain]: currentFingerprints.domains[nextOp.domain],
              },
            };
          }

          // Confirm removal ONLY after Firestore transaction succeeded.
          acknowledgeSyncOperation(uid, nextOp.id);
          recordSyncOperationTelemetry({
            opId: nextOp.id,
            domain: nextOp.domain,
            mode: "diff",
            itemCount: countDomainItems(nextOp.domain, domainData),
            localVersion: nextOp.localVersion,
            cloudVersion: writeRes.version,
            startedAt,
            result: "success",
            attempts: (nextOp.attempts || 0) + 1,
            pendingCount: readSyncQueue(uid).length,
            bytesSent: writeRes.bytesSent,
          });
        } catch (error) {
          if (generation !== syncGenerationRef.current) break;
          const failure = markSyncOperationFailed(uid, nextOp.id, error);
          const resultLabel = failure?.classification?.kind === "auth-paused" ? "paused" : "error";
          recordSyncOperationTelemetry({
            opId: nextOp.id,
            domain: nextOp.domain,
            mode: nextOp.mode,
            itemCount: nextOp.itemCount || 0,
            localVersion: nextOp.localVersion,
            cloudVersion: domainVersionsRef.current[nextOp.domain] || null,
            startedAt,
            result: resultLabel,
            attempts: failure?.op?.attempts || 1,
            error,
            pendingCount: readSyncQueue(uid).length,
          });
          if (failure?.classification?.kind === "auth-paused") {
            // Stop draining until auth/permissions recover; pending ops remain durable.
            break;
          }
          if (failure?.classification?.retryable) {
            scheduleRetryTimer(generation);
            break;
          }
        }
      }
    } finally {
      isSyncingRef.current = false;
      if (syncPendingRef.current && generation === syncGenerationRef.current && cloudReadyRef.current) {
        syncPendingRef.current = false;
        // Re-run queue drain immediately for any changes queued during the previous pass.
        setTimeout(() => {
          if (generation === syncGenerationRef.current && cloudReadyRef.current) {
            drainQueueRef.current?.();
          }
        }, 50);
      } else if (generation === syncGenerationRef.current) {
        scheduleRetryTimer(generation);
      }
    }
    return processedAny;
  }, [uid, dispatch, scheduleRetryTimer]);

  useEffect(() => {
    drainQueueRef.current = drainSyncQueue;
  }, [drainSyncQueue]);

  // Detects changed domains via Change Tracker, persists them to the durable queue,
  // and kicks off drain (never losing edits even while offline or mid-sync).
  const enqueueChangedDomains = useCallback((reason = "local-change", { forceFull = false } = {}) => {
    if (!uid || !isFirebaseConfigured) return;
    if (isApplyingRemoteRef.current && !forceFull) return;
    if (getActiveStorageUid() && !assertStorageOwnerMatches(uid)) return;

    const payload = buildLocalFlatPayload();
    const domains = extractDomainsFromFlatPayload(payload);
    const tombstones = readLocalTombstones();
    const currentFingerprints = computeDomainFingerprints(payload);
    if (Object.keys(tombstones).length > 0) {
      currentFingerprints.tombstonesHash = hashSyncValue(tombstones);
    }

    if (forceFull || !lastSyncedFingerprintsRef.current) {
      enqueueSyncOperation(uid, {
        domain: "full",
        mode: "full",
        reason: forceFull ? reason : "initial-snapshot",
        payloadHash: hashSyncValue(currentFingerprints),
        itemCount: Object.keys(domains).length,
        localVersion: SYNC_SCHEMA_VERSION,
      });
    } else {
      const { changedDomains, changedLearningShards } = detectChangedDomains(
        lastSyncedFingerprintsRef.current,
        currentFingerprints
      );
      if (changedDomains.length === 0) return;

      for (const domainId of changedDomains) {
        const nextVersion = (Number(domainVersionsRef.current[domainId]) || 0) + 1;
        enqueueSyncOperation(uid, {
          domain: domainId,
          mode: "diff",
          shardIds: domainId === "learning" ? changedLearningShards : [],
          reason,
          payloadHash:
            domainId === "learning"
              ? hashSyncValue(changedLearningShards.map((id) => currentFingerprints.learningShards[id] || ""))
              : currentFingerprints.domains[domainId] || "0",
          itemCount: countDomainItems(domainId, domains[domainId]),
          localVersion: nextVersion,
        });
      }
    }

    if (cloudReadyRef.current) {
      drainSyncQueue();
    } else {
      logSyncDiagnostic("info", "change-queued-offline-or-pending-ready", {
        uid,
        reason,
        pendingCount: readSyncQueue(uid).length,
      });
    }
  }, [uid, drainSyncQueue]);

  // Session lifecycle: clean up timers, listeners, and training scope on sign-out / account switch.
  // Never deletes the previous account's persisted pending sync queue.
  useEffect(() => {
    cloudReadyRef.current = false;
    isSyncingRef.current = false;
    syncPendingRef.current = false;
    lastSyncedFingerprintsRef.current = null;
    domainVersionsRef.current = {};
    knownDocVersionsRef.current = {};
    knownDocHashesRef.current = {};
    isInitializingRef.current = false;
    bufferedRealtimeUpdatesRef.current = [];
    const generation = ++syncGenerationRef.current;

    logSyncDiagnostic("info", "session-start", {
      projectId: firebaseConfig.projectId,
      uid,
      configured: isFirebaseConfigured,
      pendingQueue: getSyncQueueSummary(uid),
    });
    // Guard against cross-account localStorage leakage if CloudSyncManager mounts directly
    // (e.g. in tests or edge auth transitions). If another account was active, isolate cleanly.
    if (getActiveStorageUid() && getActiveStorageUid() !== uid) {
      activateAccountStorageScope(uid, { allowLegacyMigration: false, legacyVerified: false });
    }
    activateTrainingStorageScope(uid);
    resumeAuthPausedOperations(uid);

    return () => {
      if (syncGenerationRef.current === generation) syncGenerationRef.current += 1;
      cloudReadyRef.current = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (typeof unsubSnapshotRef.current === "function") {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
      deactivateTrainingStorageScope(uid);
      logSyncDiagnostic("info", "session-cleanup", {
        uid,
        pendingCount: readSyncQueue(uid).length,
      });
    };
  }, [uid]);

  // Initial pull, lossless v1→v2 migration, queue flush, and real-time listener attachment.
  useEffect(() => {
    if (!uid || !firebaseDb || !isFirebaseConfigured) {
      logSyncDiagnostic("error", "cloud-sync-disabled", {
        hasUid: Boolean(uid),
        hasFirestore: Boolean(firebaseDb),
        configured: isFirebaseConfigured,
        projectId: firebaseConfig.projectId,
      });
      return undefined;
    }

    let cancelled = false;
    const generation = syncGenerationRef.current;

    const applyRemoteDomainUpdates = (remoteUpdates) => {
      if (!Array.isArray(remoteUpdates) || remoteUpdates.length === 0) return;
      const domainDocs = {};
      const freshUpdates = [];
      for (const update of remoteUpdates) {
        if (!update?.docId || !update?.envelope) continue;
        const docId = update.docId;
        const env = update.envelope;
        const rVer = Number(env.version) || 0;
        const rHash = typeof env.hash === "string" ? env.hash : null;
        const prevVer = Number(knownDocVersionsRef.current[docId]) || 0;
        const prevHash = knownDocHashesRef.current[docId] || null;
        // Skip duplicate or older updates idempotently.
        if (rVer > 0 && prevVer > 0 && rVer < prevVer) continue;
        if (rVer === prevVer && rHash && prevHash && rHash === prevHash) continue;

        domainDocs[docId] = env;
        freshUpdates.push(update);
        knownDocVersionsRef.current[docId] = Math.max(prevVer, rVer || 1);
        if (rHash) knownDocHashesRef.current[docId] = rHash;
        const dId = getBaseDomainForDocId(docId) || (isLearningShardId(docId) ? "learning" : docId);
        domainVersionsRef.current[dId] = Math.max(
          domainVersionsRef.current[dId] || 0,
          Number(env.version) || 1
        );
      }
      if (freshUpdates.length === 0) return;

      const { assembled, tombstones } = assembleLegacyCompatibleData({ rootData: {}, domainDocs });
      const pendingDomains = getPendingDomains(uid);
      applyCloudData(assembled, { pendingDomains, tombstones, isRealtime: true });
      // Refresh synced fingerprints for non-pending domains only so remote updates
      // do not trigger a write echo back to Firestore.
      const afterLocal = buildLocalFlatPayload();
      const afterFp = computeDomainFingerprints(afterLocal);
      if (!lastSyncedFingerprintsRef.current) {
        lastSyncedFingerprintsRef.current = afterFp;
      } else {
        const nextDomains = { ...(lastSyncedFingerprintsRef.current.domains || {}) };
        for (const [dId, hash] of Object.entries(afterFp.domains || {})) {
          if (!pendingDomains.has(dId)) nextDomains[dId] = hash;
        }
        const nextShards = { ...(lastSyncedFingerprintsRef.current.learningShards || {}) };
        if (!pendingDomains.has("learning")) {
          Object.assign(nextShards, afterFp.learningShards || {});
        }
        lastSyncedFingerprintsRef.current = { domains: nextDomains, learningShards: nextShards };
      }
    };

    const recordKnownDocs = (domainDocs = {}) => {
      for (const [docId, docData] of Object.entries(domainDocs || {})) {
        if (!docData || typeof docData !== "object") continue;
        knownDocVersionsRef.current[docId] = Math.max(
          Number(knownDocVersionsRef.current[docId]) || 0,
          Number(docData.version) || 1
        );
        if (typeof docData.hash === "string") {
          knownDocHashesRef.current[docId] = docData.hash;
        }
      }
    };

    const flushBufferedRealtimeUpdates = () => {
      if (bufferedRealtimeUpdatesRef.current.length === 0) return;
      const queued = bufferedRealtimeUpdatesRef.current;
      bufferedRealtimeUpdatesRef.current = [];
      applyRemoteDomainUpdates(queued);
    };

    const attachRealtimeListener = () => {
      if (typeof unsubSnapshotRef.current === "function") {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
      const deviceId = getDeviceId();
      unsubSnapshotRef.current = subscribeToCloudDomains({
        db: firebaseDb,
        uid,
        deviceId,
        getKnownDocState: () => ({
          versions: knownDocVersionsRef.current,
          hashes: knownDocHashesRef.current,
        }),
        onRemoteDomainChange: (remoteUpdates) => {
          if (cancelled || generation !== syncGenerationRef.current) return;
          if (isInitializingRef.current) {
            // Buffer remote updates arriving during initial read/migration so nothing is lost.
            bufferedRealtimeUpdatesRef.current.push(...remoteUpdates);
            return;
          }
          applyRemoteDomainUpdates(remoteUpdates);
        },
        onError: (error) => {
          if (cancelled || generation !== syncGenerationRef.current) return;
          logSyncDiagnostic("warn", "realtime-listener-error", {
            uid,
            errorCode: error?.code || "unknown",
            errorMessage: error?.message || String(error),
          });
        },
      });
    };

    const pull = async () => {
      const deviceId = getDeviceId();
      const firstDeviceLogin = !hasCompletedInitialCloudRestore(uid, deviceId);
      const authenticatedUid = firebaseAuth.currentUser?.uid || null;
      const authUidMatches = authenticatedUid === uid;

      logSyncDiagnostic("info", "cloud-read-start", {
        uid,
        deviceSuffix: String(deviceId).slice(-6),
        firstDeviceLogin,
        authenticated: Boolean(authenticatedUid),
        authUidMatches,
        projectId: firebaseConfig.projectId,
        schemaVersion: SYNC_SCHEMA_VERSION,
      });

      const restoreFirstDeviceRecordings = async () => {
        if (!firstDeviceLogin) return;
        logSyncDiagnostic("info", "first-device-restore-start", {
          uid,
          deviceSuffix: String(deviceId).slice(-6),
        });
        const result = await restoreMissingCloudRecordings({
          shouldContinue: () => !cancelled && generation === syncGenerationRef.current,
        });
        if (cancelled || generation !== syncGenerationRef.current || result.cancelled) return;
        logSyncDiagnostic("info", "first-device-recordings-restore-result", {
          remoteCount: result.remoteCount,
          downloadedCount: result.downloadedCount,
          skippedCount: result.skippedCount,
          failedCount: result.failedCount,
          ok: result.ok,
        });
        if (!result.ok) {
          logSyncDiagnostic("warn", "first-device-restore-incomplete", {
            failedCount: result.failedCount,
          });
          return;
        }
        markInitialCloudRestoreCompleted(uid, deviceId);
      };

      // Attach real-time listener BEFORE the initial cloud read so any remote update
      // arriving in the gap between readCloudDomains() and init completion is buffered.
      isInitializingRef.current = true;
      bufferedRealtimeUpdatesRef.current = [];
      attachRealtimeListener();

      try {
        const cloudState = await readCloudDomains({ db: firebaseDb, uid });
        if (cancelled || generation !== syncGenerationRef.current) return;

        if (!cloudState.exists) {
          logSyncDiagnostic("warn", "cloud-document-not-found", {
            uid,
            projectId: firebaseConfig.projectId,
            action: "initialize-v2-domains-from-local-data",
          });
          isInitializingRef.current = false;
          cloudReadyRef.current = true;
          flushBufferedRealtimeUpdates();
          enqueueChangedDomains("first-cloud-init", { forceFull: true });
          if (!cancelled && generation === syncGenerationRef.current) {
            await restoreFirstDeviceRecordings();
          }
          return;
        }

        if (cloudState.hasUnrecognized) {
          isInitializingRef.current = false;
          logSyncDiagnostic("error", "cloud-document-unrecognized", {
            uid,
            fields: Object.keys(cloudState.rootData || {}),
            action: "write-blocked-to-protect-existing-cloud-data",
          });
          return;
        }

        logSyncDiagnostic("info", "cloud-read-success", {
          uid,
          schemaVersion: cloudState.schemaVersion,
          isLegacy: cloudState.isLegacy,
          estimatedLegacyBytes: cloudState.estimatedLegacyBytes,
          domainDocsCount: Object.keys(cloudState.domainDocs || {}).length,
          recognizedFields: summarizeCloudData(cloudState.assembledData),
        });

        domainVersionsRef.current = { ...(cloudState.domainVersions || {}) };
        recordKnownDocs(cloudState.domainDocs);
        const pendingBeforePull = getPendingDomains(uid);

        applyCloudData(cloudState.assembledData, {
          pendingDomains: pendingBeforePull,
          tombstones: cloudState.tombstones || {},
        });
        if (cancelled || generation !== syncGenerationRef.current) return;

        // Baseline fingerprints after applying cloud data so unmodified local defaults
        // do not trigger spurious write-backs on every login/reload.
        const cloudBaselineFp = computeDomainFingerprints(cloudState.assembledData);
        const postHydrationLocalFp = computeDomainFingerprints(buildLocalFlatPayload());
        lastSyncedFingerprintsRef.current = postHydrationLocalFp;

        // Lossless one-time migration v1 → v2 (keeps all legacy root fields intact).
        if (cloudState.isLegacy) {
          try {
            const migration = await migrateLegacyToDomains({
              db: firebaseDb,
              uid,
              rootData: cloudState.rootData,
              domainDocs: cloudState.domainDocs,
              deviceId,
            });
            domainVersionsRef.current = { ...domainVersionsRef.current, ...migration.domainVersions };
          } catch (migErr) {
            logSyncDiagnostic("warn", "schema-migration-deferred", {
              uid,
              errorCode: migErr?.code || "unknown",
              errorMessage: migErr?.message || String(migErr),
            });
          }
        }

        if (cancelled || generation !== syncGenerationRef.current) return;
        cloudReadyRef.current = true;
        resumeAuthPausedOperations(uid);

        // Flush any durable pending operations (offline edits made before reload/reconnect).
        if (readSyncQueue(uid).length > 0) {
          await drainSyncQueue();
        } else if (pendingBeforePull.size > 0) {
          const { changedDomains } = detectChangedDomains(cloudBaselineFp, postHydrationLocalFp);
          if (changedDomains.length > 0) enqueueChangedDomains("post-pull-reconcile");
        }

        // Flush any real-time updates that arrived during initialization (idempotently).
        isInitializingRef.current = false;
        flushBufferedRealtimeUpdates();

        logSyncDiagnostic("info", "initial-sync-ready", {
          uid,
          schemaVersion: SYNC_SCHEMA_VERSION,
          pendingCount: readSyncQueue(uid).length,
        });

        if (!cancelled && generation === syncGenerationRef.current) {
          await restoreFirstDeviceRecordings();
        }
      } catch (error) {
        if (cancelled || generation !== syncGenerationRef.current) return;
        isInitializingRef.current = false;
        cloudReadyRef.current = false;
        logSyncDiagnostic("error", "cloud-read-failed-write-blocked", {
          errorCode: error?.code || "unknown",
          errorMessage: error?.message || String(error),
          uid,
          authUidMatches: firebaseAuth.currentUser?.uid === uid,
          authenticated: Boolean(firebaseAuth.currentUser?.uid),
          pendingCount: readSyncQueue(uid).length,
        });
      }
    };

    pull();
    if (typeof window !== "undefined") window.addEventListener("online", pull);
    return () => {
      if (typeof window !== "undefined") window.removeEventListener("online", pull);
      cancelled = true;
      cloudReadyRef.current = false;
      if (typeof unsubSnapshotRef.current === "function") {
        unsubSnapshotRef.current();
        unsubSnapshotRef.current = null;
      }
    };
  }, [uid, applyCloudData, enqueueChangedDomains, drainSyncQueue]);

  // Local-first non-Redux triggers (training state, local preferences, manual full sync).
  useEffect(() => {
    if (!uid || !isFirebaseConfigured || typeof window === "undefined") return undefined;

    const scheduleLocalEventSync = (reason) => {
      if (isApplyingRemoteRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        enqueueChangedDomains(reason);
      }, 900);
    };

    const handleTrainingUpdated = () => scheduleLocalEventSync("training-updated");
    const handlePrefsUpdated = () => scheduleLocalEventSync("preferences-updated");
    const handleForceFullSync = () => enqueueChangedDomains("manual-full-sync", { forceFull: true });
    const handlePageHide = () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        enqueueChangedDomains("pagehide-flush");
      }
    };

    window.addEventListener("quran:training-updated", handleTrainingUpdated);
    window.addEventListener("quran:preferences-updated", handlePrefsUpdated);
    window.addEventListener("quran:force-full-sync", handleForceFullSync);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("quran:training-updated", handleTrainingUpdated);
      window.removeEventListener("quran:preferences-updated", handlePrefsUpdated);
      window.removeEventListener("quran:force-full-sync", handleForceFullSync);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [uid, enqueueChangedDomains]);

  // Debounced differential sync on Redux state changes.
  useEffect(() => {
    if (!uid || !isFirebaseConfigured) return undefined;
    if (isApplyingRemoteRef.current) return undefined;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      enqueueChangedDomains("redux-change");
    }, 1500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    uid,
    learnData,
    collections,
    activity,
    goals,
    options,
    revision,
    playerPreferences,
    selectedSurah?.number,
    quizPreferences,
    glossaryPreferences,
    enqueueChangedDomains,
  ]);

  return null;
}
