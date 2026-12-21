import { doc, runTransaction } from "firebase/firestore";
import { DATA_KEYS, mergeLearnData, stripUndefinedDeep } from "./syncUtils.js";

/**
 * Persist the local learning snapshot through the same transactional merge used by CloudSyncManager.
 * Existing cloud-only parts are retained, and a renamed part/group is written atomically.
 */
export async function syncLearningDataToCloud({ db, uid, payload }) {
  if (!db) throw new Error("Firestore database is required to sync learning data.");
  if (!uid) throw new Error("Authenticated user id is required to sync learning data.");

  const userRef = doc(db, "users", uid);
  const localLearnData = payload?.[DATA_KEYS.LEARN] || {};

  return runTransaction(db, async transaction => {
    const snapshot = await transaction.get(userRef);
    const remoteData = snapshot.exists() ? snapshot.data() || {} : {};
    const remoteLearnData = remoteData[DATA_KEYS.LEARN] || {};
    const mergedLearnData = mergeLearnData(remoteLearnData, localLearnData);

    transaction.set(userRef, stripUndefinedDeep({
      ...payload,
      [DATA_KEYS.LEARN]: mergedLearnData,
    }), { merge: true });

    return mergedLearnData;
  });
}
