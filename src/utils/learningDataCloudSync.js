import { doc, runTransaction } from "firebase/firestore";
import { DATA_KEYS, mergeLearnData, stripUndefinedDeep } from "./syncUtils.js";
import {
  SYNC_SCHEMA_VERSION,
  DOMAINS_SUBCOLLECTION,
  MAX_LEGACY_ROOT_BYTES,
  MAX_DOMAIN_DOC_BYTES,
  splitLearnDataByShard,
  splitDomainPayloadIntoShards,
  estimateByteSize,
} from "./cloudSchema.js";

/**
 * Persist the local learning snapshot transactionally across the versioned v2
 * per-surah domain shards (`users/{uid}/domains/learning_s_XXX`).
 * Enforces MAX_DOMAIN_DOC_BYTES via `_p_NNN` part sharding when needed.
 * Existing cloud-only parts and groups are retained atomically.
 *
 * For backward compatibility with older app versions (and existing emulator tests),
 * the legacy `users/{uid}` `quran_learnData` field is mirrored only when
 * `writeLegacyMirror !== false` and the resulting root document stays safely
 * below Firestore's 1 MiB limit (`MAX_LEGACY_ROOT_BYTES`).
 */
export async function syncLearningDataToCloud({
  db,
  uid,
  payload,
  writeLegacyMirror = true,
  shardIds = null,
  maxBytes = MAX_DOMAIN_DOC_BYTES,
}) {
  if (!db) throw new Error("Firestore database is required to sync learning data.");
  if (!uid) throw new Error("Authenticated user id is required to sync learning data.");

  const userRef = doc(db, "users", uid);
  const localLearnData = payload?.[DATA_KEYS.LEARN] || {};
  const deviceId = payload?.deviceId || "unknown";
  const updatedAt = payload?.updatedAt || new Date().toISOString();
  const localShards = splitLearnDataByShard(localLearnData);
  const targetShardIds =
    Array.isArray(shardIds) && shardIds.length > 0
      ? [...new Set(shardIds.filter((id) => localShards[id]))].sort()
      : Object.keys(localShards).sort();

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(userRef);
    const remoteData = snapshot.exists() ? snapshot.data() || {} : {};
    const remoteLearnData = remoteData[DATA_KEYS.LEARN] || {};

    const shardSnaps = await Promise.all(
      targetShardIds.map((id) => transaction.get(doc(db, "users", uid, DOMAINS_SUBCOLLECTION, id)))
    );

    const mergedLearnData = mergeLearnData(remoteLearnData, localLearnData);
    const existingShardList = new Set(Array.isArray(remoteData.learningShards) ? remoteData.learningShards : []);
    let maxVersion = Number(remoteData?.domainVersions?.learning) || 1;

    targetShardIds.forEach((baseShardId, idx) => {
      const existingShardDoc = shardSnaps[idx].exists() ? shardSnaps[idx].data() || {} : {};
      const existingShardData = existingShardDoc.data || {};
      const mergedShardData = mergeLearnData(existingShardData, localShards[baseShardId] || {});
      const nextVersion = Math.max(Number(existingShardDoc.version) || 0, 0) + 1;
      maxVersion = Math.max(maxVersion, nextVersion);

      // Keep localLearnData merged view in sync with shard-only entries from other devices.
      Object.assign(mergedLearnData, mergeLearnData(mergedLearnData, mergedShardData));

      const boundedShards = splitDomainPayloadIntoShards({
        uid,
        domainId: "learning",
        baseDocId: baseShardId,
        data: mergedShardData,
        version: nextVersion,
        updatedAt,
        deviceId,
        maxBytes,
      });
      for (const { docId, envelope } of boundedShards) {
        existingShardList.add(docId);
        transaction.set(
          doc(db, "users", uid, DOMAINS_SUBCOLLECTION, docId),
          envelope,
          { merge: true }
        );
      }
    });

    const manifestPayload = {
      ...payload,
      syncSchemaVersion: SYNC_SCHEMA_VERSION,
      learningShards: [...existingShardList].sort(),
      domainVersions: {
        ...(remoteData.domainVersions || {}),
        learning: maxVersion,
      },
    };

    if (writeLegacyMirror) {
      const candidateRoot = {
        ...remoteData,
        ...manifestPayload,
        [DATA_KEYS.LEARN]: mergedLearnData,
      };
      if (estimateByteSize(candidateRoot) < MAX_LEGACY_ROOT_BYTES) {
        manifestPayload[DATA_KEYS.LEARN] = mergedLearnData;
      } else {
        delete manifestPayload[DATA_KEYS.LEARN];
        manifestPayload.legacyMirrorSkipped = "size-limit";
      }
    } else {
      delete manifestPayload[DATA_KEYS.LEARN];
    }

    transaction.set(userRef, stripUndefinedDeep(manifestPayload), { merge: true });
    return mergedLearnData;
  });
}
