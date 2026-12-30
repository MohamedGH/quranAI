// ─── Firestore v2 Domain Subcollection Transport Layer ───────────────────────
// Reads, migrates (losslessly, keeping v1 fields intact), differentially writes
// with MAX_DOMAIN_DOC_BYTES sharding and versioned tombstones, and subscribes
// in real time to `users/{uid}/domains/{domainId}` without missing initial races.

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
  MAX_DOMAIN_DOC_BYTES,
  buildDomainEnvelope,
  extractDomainsFromFlatPayload,
  splitLearnDataByShard,
  splitDomainPayloadIntoShards,
  assembleLegacyCompatibleData,
  hasRecognizedCloudSchemaData,
  resolveDomainConflict,
  estimateByteSize,
  isValidDomainDocId,
  getBaseDomainForDocId,
  getBaseDocId,
  areSyncValuesEqual,
} from "./cloudSchema.js";
import { extractDomainTombstones, mergeDomainTombstones } from "./syncTombstones.js";
import { logSyncDiagnostic } from "./syncDiagnostics.js";

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asRecord = (value) => (isRecord(value) ? value : {});

export const MAX_DOMAIN_QUERY_LIMIT = 500;

/**
 * Reads `users/{uid}` (manifest + optional legacy v1 fields) AND every document
 * under `users/{uid}/domains` (bounded with `limit(500)`).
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
      tombstones: {},
      hasUnrecognized: false,
      estimatedLegacyBytes: 0,
    };
  }

  const recognized = hasRecognizedCloudSchemaData(rootData, domainDocs);
  const schemaVersion = Number(rootData.syncSchemaVersion) || (domainCount > 0 ? SYNC_SCHEMA_VERSION : 1);
  const isLegacy = schemaVersion < SYNC_SCHEMA_VERSION || domainCount === 0;
  const { assembled, domainVersions, tombstones } = assembleLegacyCompatibleData({ rootData, domainDocs });

  return {
    exists: true,
    isLegacy,
    schemaVersion,
    rootData,
    domainDocs,
    assembledData: assembled,
    domainVersions,
    tombstones,
    hasUnrecognized: !recognized,
    estimatedLegacyBytes: estimateByteSize(rootData),
  };
}

/**
 * Performs an idempotent, lossless migration from legacy v1 `users/{uid}` into
 * `users/{uid}/domains/*` WITHOUT deleting any legacy fields from `users/{uid}`.
 * Enforces MAX_DOMAIN_DOC_BYTES via deterministic sharding before every write.
 */
export async function migrateLegacyToDomains({
  db,
  uid,
  rootData = {},
  domainDocs = {},
  deviceId = "unknown",
  now = new Date().toISOString(),
  maxBytes = MAX_DOMAIN_DOC_BYTES,
}) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");

  const legacyDomains = extractDomainsFromFlatPayload(rootData);
  const batch = writeBatch(db);
  const nextDomainVersions = { ...asRecord(rootData.domainVersions) };
  const learningShards = new Set(Array.isArray(rootData.learningShards) ? rootData.learningShards : []);
  const domainShards = { ...asRecord(rootData.domainShards) };
  let writtenDocs = 0;

  for (const domainId of SYNC_DOMAINS) {
    if (domainId === "learning") {
      const legacyLearn = asRecord(legacyDomains.learning);
      const shardMaps = splitLearnDataByShard(legacyLearn);
      for (const [baseShardId, shardData] of Object.entries(shardMaps)) {
        const existingShard = asRecord(domainDocs[baseShardId]);
        const resolved = resolveDomainConflict(
          "learning",
          { data: shardData, version: 1, updatedAt: now, deviceId },
          existingShard,
          { localPending: false }
        );
        const boundedShards = splitDomainPayloadIntoShards({
          uid,
          domainId: "learning",
          baseDocId: baseShardId,
          data: resolved.data,
          tombstones: resolved.tombstones,
          version: Math.max(Number(existingShard.version) || 0, 1),
          updatedAt: now,
          deviceId,
          maxBytes,
        });
        for (const { docId, envelope } of boundedShards) {
          batch.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, docId), envelope, { merge: true });
          learningShards.add(docId);
          nextDomainVersions.learning = Math.max(nextDomainVersions.learning || 0, envelope.version);
          writtenDocs += 1;
        }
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
      : { data: legacyDomains[domainId], tombstones: {}, version: 1, updatedAt: rootData.updatedAt || now };

    const boundedShards = splitDomainPayloadIntoShards({
      uid,
      domainId,
      baseDocId: domainId,
      data: resolved.data,
      tombstones: resolved.tombstones,
      version: Math.max(Number(existingDoc.version) || 0, resolved.version || 1),
      updatedAt: now,
      deviceId,
      maxBytes,
    });
    const writtenIds = [];
    for (const { docId, envelope } of boundedShards) {
      batch.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, docId), envelope, { merge: true });
      writtenIds.push(docId);
      nextDomainVersions[domainId] = Math.max(nextDomainVersions[domainId] || 0, envelope.version);
      writtenDocs += 1;
    }
    domainShards[domainId] = writtenIds.sort();
  }

  // Keep every existing v1 field on `users/{uid}` intact — only merge v2 manifest metadata.
  batch.set(
    doc(db, "users", uid),
    stripUndefinedDeep({
      syncSchemaVersion: SYNC_SCHEMA_VERSION,
      domainVersions: nextDomainVersions,
      learningShards: [...learningShards].sort(),
      domainShards,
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
    domainShards,
    writtenDocs,
  };
}

/**
 * Transactionally merges and writes a single domain (or selected per-surah
 * learning shards) to `users/{uid}/domains/*` with strict MAX_DOMAIN_DOC_BYTES
 * enforcement via deterministic sharding (`_p_001`, `_p_002`, ...) and versioned
 * tombstones.
 */
export async function writeDomainToCloud({
  db,
  uid,
  domainId,
  data,
  tombstones = null,
  shardIds = [],
  deviceId = "unknown",
  localVersion = 1,
  updatedAt = new Date().toISOString(),
  writeLegacyMirror = false,
  maxBytes = MAX_DOMAIN_DOC_BYTES,
}) {
  if (!db) throw new Error("Firestore database is required.");
  if (!uid) throw new Error("Authenticated user id is required.");
  if (!SYNC_DOMAINS.includes(domainId)) {
    throw new Error(`Unknown sync domain: ${domainId}`);
  }

  const userRef = doc(db, "users", uid);
  const localDomainTombstones = extractDomainTombstones(domainId, tombstones);

  if (domainId === "learning") {
    const shardsMap = splitLearnDataByShard(asRecord(data));
    const requestedBases =
      Array.isArray(shardIds) && shardIds.length > 0
        ? [...new Set(shardIds.map((id) => getBaseDocId(id)).filter((id) => shardsMap[id]))].sort()
        : Object.keys(shardsMap).sort();

    if (requestedBases.length === 0) {
      return { mergedData: asRecord(data), tombstones: localDomainTombstones, version: localVersion, bytesSent: 0, shardsWritten: [] };
    }

    return runTransaction(db, async (transaction) => {
      const rootSnap = await transaction.get(userRef);
      const rootData = rootSnap.exists() ? asRecord(rootSnap.data()) : {};
      const existingShardList = Array.isArray(rootData.learningShards) ? rootData.learningShards : [];
      const docsToRead = new Set(requestedBases);
      for (const existingId of existingShardList) {
        if (requestedBases.includes(getBaseDocId(existingId))) docsToRead.add(existingId);
      }
      const readIds = [...docsToRead].sort();
      const readSnaps = await Promise.all(
        readIds.map((id) => transaction.get(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, id)))
      );
      const remoteByBase = Object.fromEntries(requestedBases.map((b) => [b, []]));
      readIds.forEach((docId, idx) => {
        if (!readSnaps[idx].exists()) return;
        const base = getBaseDocId(docId);
        if (remoteByBase[base]) remoteByBase[base].push([docId, asRecord(readSnaps[idx].data())]);
      });

      let maxVersion = Math.max(Number(rootData?.domainVersions?.learning) || 0, Number(localVersion) || 1);
      const mergedShards = {};
      const nextShardList = new Set(existingShardList);
      const writtenDocIds = [];
      let combinedTombstones = mergeDomainTombstones({}, localDomainTombstones);
      let bytesSent = 0;

      for (const baseShardId of requestedBases) {
        const existingDocsForBase = remoteByBase[baseShardId] || [];
        let remoteMergedData = {};
        let remoteMergedTombstones = {};
        let remoteMaxVer = 0;
        let remoteUpdatedAt = "";
        for (const [, remoteDoc] of existingDocsForBase) {
          remoteMaxVer = Math.max(remoteMaxVer, Number(remoteDoc.version) || 0);
          if (String(remoteDoc.updatedAt || "") > remoteUpdatedAt) remoteUpdatedAt = String(remoteDoc.updatedAt || "");
          if (isRecord(remoteDoc.tombstones)) {
            remoteMergedTombstones = mergeDomainTombstones(remoteMergedTombstones, remoteDoc.tombstones);
          }
          if (isRecord(remoteDoc.data)) {
            remoteMergedData = { ...remoteMergedData, ...remoteDoc.data };
          }
        }
        const resolved = resolveDomainConflict(
          "learning",
          { data: shardsMap[baseShardId], tombstones: localDomainTombstones, version: localVersion, updatedAt, deviceId },
          { data: remoteMergedData, tombstones: remoteMergedTombstones, version: remoteMaxVer, updatedAt: remoteUpdatedAt },
          { localPending: true }
        );
        combinedTombstones = mergeDomainTombstones(combinedTombstones, resolved.tombstones);

        // A queued operation can become a no-op after conflict resolution (for
        // example, another device already wrote the same Ayat). Avoid rewriting
        // the complete surah shard and bumping its version in that case.
        if (
          areSyncValuesEqual(resolved.data, remoteMergedData) &&
          areSyncValuesEqual(resolved.tombstones, remoteMergedTombstones)
        ) {
          mergedShards[baseShardId] = remoteMergedData;
          continue;
        }

        const boundedShards = splitDomainPayloadIntoShards({
          uid,
          domainId: "learning",
          baseDocId: baseShardId,
          data: resolved.data,
          tombstones: resolved.tombstones,
          version: resolved.version,
          updatedAt,
          deviceId,
          maxBytes,
        });

        const newIdsForBase = new Set();
        for (const { docId, envelope } of boundedShards) {
          bytesSent += estimateByteSize(envelope);
          maxVersion = Math.max(maxVersion, envelope.version);
          nextShardList.add(docId);
          newIdsForBase.add(docId);
          writtenDocIds.push(docId);
          transaction.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, docId), envelope, { merge: false });
        }
        // Clear any previously written extra shard docs that are no longer needed (keep tombstones on new doc 0).
        for (const [oldDocId] of existingDocsForBase) {
          if (!newIdsForBase.has(oldDocId)) {
            const emptyEnvelope = buildDomainEnvelope({
              uid,
              domain: "learning",
              shardId: oldDocId,
              data: {},
              version: resolved.version,
              updatedAt,
              deviceId,
            });
            transaction.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, oldDocId), emptyEnvelope, { merge: false });
          }
        }
        mergedShards[baseShardId] = resolved.data;
      }

      if (writtenDocIds.length === 0) {
        const mergedFlat = {};
        for (const shardEntries of Object.values(mergedShards)) {
          Object.assign(mergedFlat, shardEntries);
        }
        return {
          mergedData: mergedFlat,
          mergedShards,
          tombstones: combinedTombstones,
          version: maxVersion,
          bytesSent: 0,
          shardsWritten: [],
          skippedUnchanged: true,
        };
      }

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
          { data, tombstones: combinedTombstones, version: maxVersion, updatedAt, deviceId },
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
        tombstones: combinedTombstones,
        version: maxVersion,
        bytesSent,
        shardsWritten: writtenDocIds.sort(),
      };
    });
  }

  // Standard or sharded domain write (preferences, collections, goals, activity, revision, training).
  return runTransaction(db, async (transaction) => {
    const rootSnap = await transaction.get(userRef);
    const rootData = rootSnap.exists() ? asRecord(rootSnap.data()) : {};
    const existingShardIds = Array.isArray(rootData?.domainShards?.[domainId])
      ? rootData.domainShards[domainId]
      : [];
    const docsToRead = [...new Set([domainId, ...existingShardIds])].sort();
    const docSnaps = await Promise.all(
      docsToRead.map((id) => transaction.get(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, id)))
    );

    const remoteDomainDocs = {};
    docsToRead.forEach((id, idx) => {
      if (docSnaps[idx].exists()) remoteDomainDocs[id] = asRecord(docSnaps[idx].data());
    });

    let remoteData = undefined;
    let remoteVersion = 0;
    let remoteUpdatedAt = "";
    let remoteTombstones = {};
    if (Object.keys(remoteDomainDocs).length > 0) {
      const reassembled = assembleLegacyCompatibleData({ rootData: {}, domainDocs: remoteDomainDocs });
      remoteTombstones = reassembled.tombstones || {};
      remoteVersion = Number(reassembled.domainVersions?.[domainId]) || 0;
      for (const d of Object.values(remoteDomainDocs)) {
        if (String(d.updatedAt || "") > remoteUpdatedAt) remoteUpdatedAt = String(d.updatedAt || "");
      }
      if (domainId === "collections") remoteData = reassembled.assembled[DATA_KEYS.COLLECTIONS] || [];
      else if (domainId === "activity") remoteData = reassembled.assembled[DATA_KEYS.ACTIVITY] || {};
      else if (domainId === "revision") remoteData = reassembled.assembled[DATA_KEYS.REVISION] || {};
      else if (domainId === "training") remoteData = reassembled.assembled.trainingEngine || {};
      else if (domainId === "goals") {
        remoteData = extractDomainsFromFlatPayload(reassembled.assembled).goals || {};
      } else if (domainId === "preferences") {
        remoteData = extractDomainsFromFlatPayload(reassembled.assembled).preferences || {};
      }
    }

    const remoteEnvelope = remoteData !== undefined
      ? { data: remoteData, tombstones: remoteTombstones, version: remoteVersion, updatedAt: remoteUpdatedAt }
      : { tombstones: remoteTombstones, version: remoteVersion, updatedAt: remoteUpdatedAt };

    const resolved = resolveDomainConflict(
      domainId,
      { data, tombstones: localDomainTombstones, version: localVersion, updatedAt, deviceId },
      remoteEnvelope,
      { localPending: true }
    );

    // Conflict resolution can produce the exact state already stored in
    // Firestore. Return without rewriting documents or the manifest.
    if (
      remoteData !== undefined &&
      areSyncValuesEqual(resolved.data, remoteData) &&
      areSyncValuesEqual(resolved.tombstones, remoteTombstones)
    ) {
      return {
        mergedData: resolved.data,
        tombstones: resolved.tombstones,
        version: remoteVersion,
        bytesSent: 0,
        shardsWritten: [],
        skippedUnchanged: true,
      };
    }

    // Enforce MAX_DOMAIN_DOC_BYTES before EVERY transaction.set().
    const boundedShards = splitDomainPayloadIntoShards({
      uid,
      domainId,
      baseDocId: domainId,
      data: resolved.data,
      tombstones: resolved.tombstones,
      version: resolved.version,
      updatedAt,
      deviceId,
      maxBytes,
    });

    const writtenIds = [];
    const newIdSet = new Set();
    let bytesSent = 0;
    for (const { docId, envelope } of boundedShards) {
      bytesSent += estimateByteSize(envelope);
      writtenIds.push(docId);
      newIdSet.add(docId);
      transaction.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, docId), envelope, { merge: false });
    }

    // Clear obsolete shards when a sharded domain shrinks or switches between single/sharded layout.
    for (const oldDocId of Object.keys(remoteDomainDocs)) {
      if (!newIdSet.has(oldDocId)) {
        const emptyData = domainId === "collections" ? [] : {};
        const emptyEnvelope = buildDomainEnvelope({
          uid,
          domain: domainId,
          shardId: oldDocId !== domainId ? oldDocId : null,
          data: emptyData,
          version: resolved.version,
          updatedAt,
          deviceId,
        });
        transaction.set(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, oldDocId), emptyEnvelope, { merge: false });
      }
    }

    const nextDomainShards = {
      ...asRecord(rootData.domainShards),
      [domainId]: writtenIds.sort(),
    };

    transaction.set(
      userRef,
      stripUndefinedDeep({
        syncSchemaVersion: SYNC_SCHEMA_VERSION,
        updatedAt,
        deviceId,
        domainShards: nextDomainShards,
        domainVersions: {
          ...asRecord(rootData.domainVersions),
          [domainId]: resolved.version,
        },
      }),
      { merge: true }
    );

    return {
      mergedData: resolved.data,
      tombstones: resolved.tombstones,
      version: resolved.version,
      bytesSent,
      shardsWritten: writtenIds.sort(),
    };
  });
}

/**
 * Writes every domain from a full flat payload (used on first login, explicit full save,
 * or recovery after corruption). Splits learning & oversized domains into bounded shards.
 */
export async function writeAllDomainsToCloud({
  db,
  uid,
  flatPayload,
  tombstones = null,
  deviceId = "unknown",
  updatedAt = new Date().toISOString(),
  writeLegacyMirror = false,
  maxBytes = MAX_DOMAIN_DOC_BYTES,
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
      tombstones,
      deviceId,
      updatedAt,
      writeLegacyMirror: domainId === "learning" ? writeLegacyMirror : false,
      maxBytes,
    });
    results[domainId] = res;
    totalBytesSent += res.bytesSent || 0;
  }

  return { results, totalBytesSent, updatedAt };
}

/**
 * Subscribes in real time to `users/{uid}/domains` (bounded query) to detect
 * changes written by other devices without triggering write loops.
 * Does NOT blindly skip the first snapshot: instead compares each document's
 * `(version, hash)` against `getKnownDocState()` so remote changes arriving
 * during initialization are never dropped and duplicate snapshots are idempotent.
 */
export function subscribeToCloudDomains({
  db,
  uid,
  deviceId,
  getKnownDocState,
  onRemoteDomainChange,
  onError,
}) {
  if (!db || !uid || typeof onRemoteDomainChange !== "function") {
    return () => {};
  }

  const q = query(
    collection(db, "users", uid, DOMAINS_SUBCOLLECTION),
    limit(MAX_DOMAIN_QUERY_LIMIT)
  );

  const unsubscribe = onSnapshot(
    q,
    { includeMetadataChanges: false },
    (snapshot) => {
      if (snapshot.metadata?.hasPendingWrites) return;
      const known = typeof getKnownDocState === "function" ? (getKnownDocState() || {}) : {};
      const knownVersions = asRecord(known.versions);
      const knownHashes = asRecord(known.hashes);

      const remoteUpdates = [];
      for (const change of snapshot.docChanges()) {
        if (change.type === "removed") continue;
        const docId = change.doc.id;
        if (!isValidDomainDocId(docId)) continue;
        const data = asRecord(change.doc.data());
        // Ignore our own writes echoed back from the server.
        if (data.deviceId && deviceId && data.deviceId === deviceId) continue;

        const remoteVersion = Number(data.version) || 0;
        const remoteHash = typeof data.hash === "string" ? data.hash : null;
        const hasKnownDoc =
          Object.prototype.hasOwnProperty.call(knownVersions, docId) ||
          Object.prototype.hasOwnProperty.call(knownHashes, docId);
        if (hasKnownDoc) {
          const prevVersion = Number(knownVersions[docId]) || 0;
          const prevHash = typeof knownHashes[docId] === "string" ? knownHashes[docId] : null;
          // Skip exact duplicate or older snapshot idempotently.
          if (remoteVersion > 0 && prevVersion > 0 && remoteVersion < prevVersion) continue;
          if (remoteVersion === prevVersion && remoteHash && prevHash && remoteHash === prevHash) continue;
        }

        const baseDomain = getBaseDomainForDocId(docId);
        if (!baseDomain) continue;
        remoteUpdates.push({
          docId,
          domain: baseDomain,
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
