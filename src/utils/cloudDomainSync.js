// ─── Firestore v2 Domain Subcollection Transport Layer ───────────────────────
// Reads, migrates (losslessly, keeping v1 fields intact), differentially writes,
// and subscribes in real time to `users/{uid}/domains/{domainId}`.

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import { DATA_KEYS, stripUndefinedDeep } from "./syncUtils.js";
import {
  SYNC_SCHEMA_VERSION,
  DOMAINS_SUBCOLLECTION,
  SYNC_DOMAINS,
  MAX_LEGACY_ROOT_BYTES,
  buildDomainEnvelope,
  extractDomainsFromFlatPayload,
  splitLearnDataByShard,
  assembleLegacyCompatibleData,
  hasRecognizedCloudSchemaData,
  resolveDomainConflict,
  estimateByteSize,
  isLearningShardId,
} from "./cloudSchema.js";
import { logSyncDiagnostic } from "./syncDiagnostics.js";

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asRecord = (value) => (isRecord(value) ? value : {});

export const MAX_DOMAIN_QUERY_LIMIT = 200;

/**
 * Reads `users/{uid}` (manifest + optional legacy v1 fields) AND every document
 * under `users/{uid}/domains` (bounded with `limit(200)`).
 */
export async function readCloudDomains({ db, uid }) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");

  const userRef = doc(db, "users", uid);
  const domainsQuery = query(
    collection(db, "users", uid, DOMAINS_SUBCOLLECTION),
    limit(MAX_DOMAIN_QUERY_LIMIT)
  );

  const [rootSnap, domainsSnap] = await Promise.all([
    getDoc(userRef),
    getDocs(domainsQuery),
  ]);

  const rootExists = rootSnap.exists();
  const rootData = rootExists ? asRecord(rootSnap.data()) : {};
  const domainDocs = {};
  for (const d of domainsSnap.docs) {
    domainDocs[d.id] = asRecord(d.data());
  }

  const domainCount = Object.keys(domainDocs).length;
  const exists = rootExists || domainCount > 0;
  if (!exists) {
    return {
      exists: false,
      isLegacy: false,
      schemaVersion: 0,
      rootData: {},
      domainDocs: {},
      assembledData: {},
      domainVersions: {},
      hasUnrecognized: false,
      estimatedLegacyBytes: 0,
    };
  }

  const recognized = hasRecognizedCloudSchemaData(rootData, domainDocs);
  const schemaVersion = Number(rootData.syncSchemaVersion) || (domainCount > 0 ? SYNC_SCHEMA_VERSION : 1);
  const isLegacy = schemaVersion < SYNC_SCHEMA_VERSION || domainCount === 0;
  const { assembled, domainVersions } = assembleLegacyCompatibleData({ rootData, domainDocs });

  return {
    exists: true,
    isLegacy,
    schemaVersion,
    rootData,
    domainDocs,
    assembledData: assembled,
    domainVersions,
    hasUnrecognized: !recognized,
    estimatedLegacyBytes: estimateByteSize(rootData),
  };
}

/**
 * Performs an idempotent, lossless migration from legacy v1 `users/{uid}` into
 * `users/{uid}/domains/*` WITHOUT deleting any legacy fields from `users/{uid}`.
 */
export async function migrateLegacyToDomains({
  db,
  uid,
  rootData = {},
  domainDocs = {},
  deviceId = "unknown",
  now = new Date().toISOString(),
}) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");

  const legacyDomains = extractDomainsFromFlatPayload(rootData);
  const batch = writeBatch(db);
  const nextDomainVersions = { ...asRecord(rootData.domainVersions) };
  const learningShards = new Set(Array.isArray(rootData.learningShards) ? rootData.learningShards : []);
  let writtenDocs = 0;

  for (const domainId of SYNC_DOMAINS) {
    if (domainId === "learning") {
      const legacyLearn = asRecord(legacyDomains.learning);
      const shardMaps = splitLearnDataByShard(legacyLearn);
      for (const [shardId, shardData] of Object.entries(shardMaps)) {
        const existingShard = asRecord(domainDocs[shardId]);
        const resolved = resolveDomainConflict(
          "learning",
          { data: shardData, version: 1, updatedAt: now, deviceId },
          existingShard,
          { localPending: false }
        );
        const envelope = buildDomainEnvelope({
          uid,
          domain: "learning",
          shardId,
          data: resolved.data,
          version: Math.max(Number(existingShard.version) || 0, 1),
          updatedAt: now,
          deviceId,
        });
        batch.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, shardId), envelope, { merge: true });
        learningShards.add(shardId);
        nextDomainVersions.learning = Math.max(nextDomainVersions.learning || 0, envelope.version);
        writtenDocs += 1;
      }
      continue;
    }

    if (legacyDomains[domainId] === undefined) continue;
    const existingDoc = asRecord(domainDocs[domainId]);
    const hasExistingData = Object.prototype.hasOwnProperty.call(existingDoc, "data");
    const resolved = hasExistingData
      ? resolveDomainConflict(
          domainId,
          { data: legacyDomains[domainId], version: 1, updatedAt: rootData.updatedAt || now, deviceId },
          existingDoc,
          { localPending: false }
        )
      : { data: legacyDomains[domainId], version: 1, updatedAt: rootData.updatedAt || now };

    const envelope = buildDomainEnvelope({
      uid,
      domain: domainId,
      data: resolved.data,
      version: Math.max(Number(existingDoc.version) || 0, resolved.version || 1),
      updatedAt: now,
      deviceId,
    });
    batch.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, domainId), envelope, { merge: true });
    nextDomainVersions[domainId] = envelope.version;
    writtenDocs += 1;
  }

  // Keep every existing v1 field on `users/{uid}` intact — only merge v2 manifest metadata.
  batch.set(
    doc(db, "users", uid),
    stripUndefinedDeep({
      syncSchemaVersion: SYNC_SCHEMA_VERSION,
      domainVersions: nextDomainVersions,
      learningShards: [...learningShards].sort(),
      updatedAt: now,
      deviceId,
      migration: {
        status: "completed",
        sourceVersion: 1,
        targetVersion: SYNC_SCHEMA_VERSION,
        migratedAt: now,
        legacyFieldsPreserved: true,
      },
    }),
    { merge: true }
  );

  await batch.commit();
  logSyncDiagnostic("info", "schema-migrated-v1-to-v2", {
    uid,
    writtenDocs,
    domainCount: Object.keys(nextDomainVersions).length,
    learningShardCount: learningShards.size,
  });

  return {
    domainVersions: nextDomainVersions,
    learningShards: [...learningShards].sort(),
    writtenDocs,
  };
}

/**
 * Transactionally merges and writes a single domain (or selected per-surah
 * learning shards) to `users/{uid}/domains/*` and updates the compact manifest
 * on `users/{uid}`. Automatically avoids mirroring oversized legacy payloads.
 */
export async function writeDomainToCloud({
  db,
  uid,
  domainId,
  data,
  shardIds = [],
  deviceId = "unknown",
  localVersion = 1,
  updatedAt = new Date().toISOString(),
  writeLegacyMirror = false,
}) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");
  if (!SYNC_DOMAINS.includes(domainId)) {
    throw new Error(`Unknown sync domain: ${domainId}`);
  }

  const userRef = doc(db, "users", uid);

  if (domainId === "learning") {
    const shardsMap = splitLearnDataByShard(asRecord(data));
    const targetShardIds =
      Array.isArray(shardIds) && shardIds.length > 0
        ? [...new Set(shardIds.filter((id) => isLearningShardId(id) && shardsMap[id]))].sort()
        : Object.keys(shardsMap).sort();

    if (targetShardIds.length === 0) {
      return { mergedData: asRecord(data), version: localVersion, bytesSent: 0, shardsWritten: [] };
    }

    return runTransaction(db, async (transaction) => {
      const rootSnap = await transaction.get(userRef);
      const rootData = rootSnap.exists() ? asRecord(rootSnap.data()) : {};
      const shardSnaps = await Promise.all(
        targetShardIds.map((id) => transaction.get(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, id)))
      );

      let maxVersion = Math.max(Number(rootData?.domainVersions?.learning) || 0, Number(localVersion) || 1);
      const mergedShards = {};
      const nextShardList = new Set(Array.isArray(rootData.learningShards) ? rootData.learningShards : []);
      let bytesSent = 0;

      targetShardIds.forEach((shardId, idx) => {
        const remoteDoc = shardSnaps[idx].exists() ? asRecord(shardSnaps[idx].data()) : {};
        const resolved = resolveDomainConflict(
          "learning",
          { data: shardsMap[shardId], version: localVersion, updatedAt, deviceId },
          remoteDoc,
          { localPending: true }
        );
        const envelope = buildDomainEnvelope({
          uid,
          domain: "learning",
          shardId,
          data: resolved.data,
          version: resolved.version,
          updatedAt,
          deviceId,
        });
        bytesSent += estimateByteSize(envelope);
        maxVersion = Math.max(maxVersion, envelope.version);
        mergedShards[shardId] = resolved.data;
        nextShardList.add(shardId);
        transaction.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, shardId), envelope, { merge: true });
      });

      const manifestPatch = {
        syncSchemaVersion: SYNC_SCHEMA_VERSION,
        updatedAt,
        deviceId,
        learningShards: [...nextShardList].sort(),
        domainVersions: {
          ...asRecord(rootData.domainVersions),
          learning: maxVersion,
        },
      };

      // Optional safe legacy mirror only when explicitly requested and well below 1 MiB.
      if (writeLegacyMirror) {
        const legacyBase = asRecord(rootData[DATA_KEYS.LEARN]);
        const mergedLegacyLearn = resolveDomainConflict(
          "learning",
          { data, version: maxVersion, updatedAt, deviceId },
          { data: legacyBase, version: Number(rootData?.domainVersions?.learning) || 1, updatedAt: rootData.updatedAt || "" },
          { localPending: true }
        ).data;
        const estimatedRootBytes = estimateByteSize({
          ...rootData,
          ...manifestPatch,
          [DATA_KEYS.LEARN]: mergedLegacyLearn,
        });
        if (estimatedRootBytes < MAX_LEGACY_ROOT_BYTES) {
          manifestPatch[DATA_KEYS.LEARN] = mergedLegacyLearn;
          bytesSent += estimateByteSize(mergedLegacyLearn);
        } else {
          manifestPatch.legacyMirrorSkipped = "size-limit";
        }
      }

      transaction.set(userRef, stripUndefinedDeep(manifestPatch), { merge: true });

      const mergedFlat = {};
      for (const shardEntries of Object.values(mergedShards)) {
        Object.assign(mergedFlat, shardEntries);
      }

      return {
        mergedData: mergedFlat,
        mergedShards,
        version: maxVersion,
        bytesSent,
        shardsWritten: targetShardIds,
      };
    });
  }

  // Standard single-document domain write (preferences, collections, goals, activity, revision, training).
  const domainRef = doc(db, "users", uid, DOMAINS_SUBCOLLECTION, domainId);
  return runTransaction(db, async (transaction) => {
    const [rootSnap, domainSnap] = await Promise.all([
      transaction.get(userRef),
      transaction.get(domainRef),
    ]);
    const rootData = rootSnap.exists() ? asRecord(rootSnap.data()) : {};
    const remoteDoc = domainSnap.exists() ? asRecord(domainSnap.data()) : {};

    const resolved = resolveDomainConflict(
      domainId,
      { data, version: localVersion, updatedAt, deviceId },
      remoteDoc,
      { localPending: true }
    );
    const envelope = buildDomainEnvelope({
      uid,
      domain: domainId,
      data: resolved.data,
      version: resolved.version,
      updatedAt,
      deviceId,
    });
    const bytesSent = estimateByteSize(envelope);

    transaction.set(domainRef, envelope, { merge: true });
    transaction.set(
      userRef,
      stripUndefinedDeep({
        syncSchemaVersion: SYNC_SCHEMA_VERSION,
        updatedAt,
        deviceId,
        domainVersions: {
          ...asRecord(rootData.domainVersions),
          [domainId]: envelope.version,
        },
      }),
      { merge: true }
    );

    return {
      mergedData: resolved.data,
      version: envelope.version,
      bytesSent,
      shardsWritten: [domainId],
    };
  });
}

/**
 * Writes every domain from a full flat payload (used on first login, explicit full save,
 * or recovery after corruption). Splits learning data across per-surah shards.
 */
export async function writeAllDomainsToCloud({
  db,
  uid,
  flatPayload,
  deviceId = "unknown",
  updatedAt = new Date().toISOString(),
  writeLegacyMirror = false,
}) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");

  const domains = extractDomainsFromFlatPayload(flatPayload);
  const results = {};
  let totalBytesSent = 0;

  for (const domainId of SYNC_DOMAINS) {
    if (domains[domainId] === undefined) continue;
    const res = await writeDomainToCloud({
      db,
      uid,
      domainId,
      data: domains[domainId],
      deviceId,
      updatedAt,
      writeLegacyMirror: domainId === "learning" ? writeLegacyMirror : false,
    });
    results[domainId] = res;
    totalBytesSent += res.bytesSent || 0;
  }

  return { results, totalBytesSent, updatedAt };
}

/**
 * Subscribes in real time to `users/{uid}/domains` (bounded query) to detect
 * changes written by other devices without triggering write loops.
 * Automatically ignores local pending writes and same-device echoes.
 */
export function subscribeToCloudDomains({
  db,
  uid,
  deviceId,
  onRemoteDomainChange,
  onError,
}) {
  if (!db || !uid || typeof onRemoteDomainChange !== "function") {
    return () => {};
  }

  let initialSnapshotSkipped = false;
  const q = query(
    collection(db, "users", uid, DOMAINS_SUBCOLLECTION),
    limit(MAX_DOMAIN_QUERY_LIMIT)
  );

  const unsubscribe = onSnapshot(
    q,
    { includeMetadataChanges: false },
    (snapshot) => {
      // Initial pull already fetched & hydrated everything; skip the first snapshot
      // to avoid redundant merges/re-renders on mount.
      if (!initialSnapshotSkipped) {
        initialSnapshotSkipped = true;
        return;
      }
      if (snapshot.metadata?.hasPendingWrites) return;

      const remoteUpdates = [];
      for (const change of snapshot.docChanges()) {
        if (change.type === "removed") continue;
        const docId = change.doc.id;
        const data = asRecord(change.doc.data());
        // Ignore our own writes echoed back from the server.
        if (data.deviceId && deviceId && data.deviceId === deviceId) continue;
        if (!SYNC_DOMAINS.includes(docId) && !isLearningShardId(docId)) continue;
        remoteUpdates.push({
          docId,
          domain: isLearningShardId(docId) ? "learning" : docId,
          envelope: data,
        });
      }

      if (remoteUpdates.length > 0) {
        onRemoteDomainChange(remoteUpdates);
      }
    },
    (error) => {
      if (typeof onError === "function") onError(error);
    }
  );

  return unsubscribe;
}
