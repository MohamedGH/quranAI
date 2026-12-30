// ─── Versioned Cloud Domain Schema (v2), Tombstones & Size-Bounded Sharding ──
// Splits the monolithic `users/{uid}` document into bounded, domain-scoped
// documents under `users/{uid}/domains/{domainId}` while remaining 100%
// backward-compatible with legacy v1 root documents and single-doc v2 domains.

import {
  DATA_KEYS,
  CLOUD_SYNC_KEYS,
  UI_PREFERENCE_STORAGE_KEYS,
  PLAYER_PREFERENCE_STORAGE_KEYS,
  QURAN_PREFERENCE_STORAGE_KEYS,
  normalizeQuranPreferenceValue,
  mergeLearnData,
  mergeActivity,
  mergeCollections,
  stripUndefinedDeep,
} from "./syncUtils.js";
import {
  TOMBSTONE_SCOPES,
  mergeDomainTombstones,
  extractDomainTombstones,
  isDeletedByTombstone,
  filterArrayWithTombstones,
  filterMapWithTombstones,
} from "./syncTombstones.js";
import { mergeTrainingStates, TRAINING_CLOUD_FIELD } from "./trainingEngine.js";

export const SYNC_SCHEMA_VERSION = 2;
export const LEGACY_SCHEMA_VERSION = 1;
export const DOMAINS_SUBCOLLECTION = "domains";
export const LEARNING_SHARD_PREFIX = "learning_s_";
export const LEARNING_SHARD_UNKNOWN = "learning_s_other";
export const PART_SHARD_MARKER = "_p_";
export const MAX_LEGACY_ROOT_BYTES = 700 * 1024; // Safety margin under Firestore's 1 MiB limit.
export const MAX_DOMAIN_DOC_BYTES = 850 * 1024;

export const SYNC_DOMAINS = Object.freeze([
  "preferences",
  "learning",
  "collections",
  "goals",
  "activity",
  "revision",
  "training",
]);

const SYNC_DOMAIN_SET = new Set(SYNC_DOMAINS);
const LEARNING_SHARD_REGEX = /^learning_s_(?:00[1-9]|0[1-9]\d|10\d|11[0-4]|other)$/;
const PART_SHARD_REGEX = /^(preferences|learning|collections|goals|activity|revision|training|learning_s_(?:00[1-9]|0[1-9]\d|10\d|11[0-4]|other))_p_\d{3}$/;

export const DOMAIN_DATA_KEYS = Object.freeze({
  preferences: [
    DATA_KEYS.OPTIONS,
    DATA_KEYS.LOOP_BY_SURAH,
    DATA_KEYS.LAST_AYAT_BY_SURAH,
  ],
  learning: [DATA_KEYS.LEARN],
  collections: [DATA_KEYS.COLLECTIONS],
  goals: [
    DATA_KEYS.GOALS,
    DATA_KEYS.GOAL_DAILY_PARTS,
    DATA_KEYS.GOAL_WEEKLY_AYATS,
    DATA_KEYS.GOAL_TARGET_SURAH,
    DATA_KEYS.GOAL_TARGET_DATE,
  ],
  activity: [DATA_KEYS.ACTIVITY],
  revision: [DATA_KEYS.REVISION],
  training: [TRAINING_CLOUD_FIELD],
});

const ALL_RECOGNIZED_CLOUD_KEYS = new Set([
  ...CLOUD_SYNC_KEYS,
  TRAINING_CLOUD_FIELD,
]);

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asRecord = (value) => (isRecord(value) ? value : {});

/**
 * Deterministic UTF-8 byte size estimate for Firestore document budgeting.
 */
export function estimateByteSize(value) {
  try {
    const json = JSON.stringify(stripUndefinedDeep(value) ?? null);
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(json).byteLength;
    }
    return unescape(encodeURIComponent(json)).length;
  } catch {
    return 0;
  }
}

/**
 * Stable FNV-1a 32-bit hash over canonicalized JSON for change detection & idempotency.
 */
export function hashSyncValue(value) {
  const canonical = canonicalizeForHash(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Collision-safe equality check for cloud payloads. Unlike comparing hashes,
 * this compares canonical values directly and ignores object key order.
 */
export function areSyncValuesEqual(left, right) {
  return canonicalizeForHash(stripUndefinedDeep(left)) === canonicalizeForHash(stripUndefinedDeep(right));
}

function canonicalizeForHash(value) {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map((item) => canonicalizeForHash(item)).join(",") + "]";
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + canonicalizeForHash(value[k])).join(",") + "}";
}

/**
 * Maps an ayat key like "2:255" to a bounded per-surah Firestore shard id: "learning_s_002".
 */
export function getLearningShardIdForKey(ayatKey) {
  const match = /^(\d{1,3}):/.exec(String(ayatKey || ""));
  if (!match) return LEARNING_SHARD_UNKNOWN;
  const surahNum = Number(match[1]);
  if (!Number.isInteger(surahNum) || surahNum < 1 || surahNum > 114) {
    return LEARNING_SHARD_UNKNOWN;
  }
  return `${LEARNING_SHARD_PREFIX}${String(surahNum).padStart(3, "0")}`;
}

export function isLearningShardId(domainId) {
  return typeof domainId === "string" && (
    LEARNING_SHARD_REGEX.test(domainId) ||
    (domainId.startsWith(LEARNING_SHARD_PREFIX) && PART_SHARD_REGEX.test(domainId))
  );
}

export function isDomainPartShardId(domainId) {
  return typeof domainId === "string" && PART_SHARD_REGEX.test(domainId);
}

export function getBaseDocId(domainId) {
  const str = String(domainId || "");
  const idx = str.indexOf(PART_SHARD_MARKER);
  return idx >= 0 ? str.slice(0, idx) : str;
}

export function getBaseDomainForDocId(domainId) {
  const base = getBaseDocId(domainId);
  if (LEARNING_SHARD_REGEX.test(base) || base === "learning") return "learning";
  return SYNC_DOMAIN_SET.has(base) ? base : null;
}

export function isValidDomainDocId(domainId) {
  if (typeof domainId !== "string") return false;
  return SYNC_DOMAIN_SET.has(domainId) || LEARNING_SHARD_REGEX.test(domainId) || PART_SHARD_REGEX.test(domainId);
}

/**
 * Splits a full learnData map into per-surah shard maps.
 */
export function splitLearnDataByShard(learnData = {}) {
  const shards = {};
  for (const [key, entry] of Object.entries(asRecord(learnData))) {
    const shardId = getLearningShardIdForKey(key);
    if (!shards[shardId]) shards[shardId] = {};
    shards[shardId][key] = entry;
  }
  return shards;
}

/**
 * Reassembles learnData from an iterable of shard documents (each `{ data: { ... } }` or raw map).
 */
export function mergeLearningShards(shardMaps = [], options = {}) {
  let merged = {};
  for (const shard of shardMaps) {
    if (!shard) continue;
    const entries = isRecord(shard.data) ? shard.data : (isRecord(shard) ? shard : {});
    merged = mergeLearnData(merged, entries, options);
  }
  return merged;
}

export function hasRecognizedCloudSchemaData(rootData = {}, domainDocs = {}) {
  const rootHas = Object.keys(asRecord(rootData)).some((k) => ALL_RECOGNIZED_CLOUD_KEYS.has(k));
  const manifestV2 = Number(rootData?.syncSchemaVersion) >= SYNC_SCHEMA_VERSION;
  const domainsHave = Object.keys(asRecord(domainDocs)).some((id) => isValidDomainDocId(id));
  return rootHas || manifestV2 || domainsHave;
}

/**
 * Counts meaningful items inside a domain payload for diagnostics/observability.
 */
export function countDomainItems(domainId, data) {
  if (data == null) return 0;
  if (domainId === "learning") {
    return Object.keys(asRecord(data?.[DATA_KEYS.LEARN] ?? data)).length;
  }
  if (domainId === "collections") {
    const list = Array.isArray(data?.[DATA_KEYS.COLLECTIONS]) ? data[DATA_KEYS.COLLECTIONS] : (Array.isArray(data) ? data : []);
    return list.length;
  }
  if (domainId === "activity") {
    return Object.keys(asRecord(data?.[DATA_KEYS.ACTIVITY] ?? data)).length;
  }
  if (domainId === "revision") {
    return Object.keys(asRecord(data?.[DATA_KEYS.REVISION] ?? data)).length;
  }
  if (domainId === "training") {
    const t = asRecord(data?.[TRAINING_CLOUD_FIELD] ?? data);
    return (
      Object.keys(asRecord(t.ayatReviews)).length +
      Object.keys(asRecord(t.plans)).length +
      Object.keys(asRecord(t.schedules)).length +
      (Array.isArray(t.reviewHistory) ? t.reviewHistory.length : 0) +
      Object.values(asRecord(t.attempts)).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0)
    );
  }
  if (domainId === "goals") {
    return DOMAIN_DATA_KEYS.goals.filter((k) => data && data[k] !== undefined && data[k] !== null).length;
  }
  if (domainId === "preferences") {
    const opts = asRecord(data?.[DATA_KEYS.OPTIONS]);
    return (
      Object.keys(asRecord(opts.ui)).length +
      Object.keys(asRecord(opts.player)).length +
      Object.keys(asRecord(opts.quran)).length +
      Object.keys(asRecord(data?.[DATA_KEYS.LOOP_BY_SURAH])).length +
      Object.keys(asRecord(data?.[DATA_KEYS.LAST_AYAT_BY_SURAH])).length
    );
  }
  return Object.keys(asRecord(data)).length;
}

/**
 * Extracts normalized domain payloads from a full flat payload (local or legacy v1 root doc).
 */
export function extractDomainsFromFlatPayload(flatData = {}) {
  const src = asRecord(flatData);
  const domains = {};

  const prefs = {};
  for (const key of DOMAIN_DATA_KEYS.preferences) {
    if (Object.prototype.hasOwnProperty.call(src, key) && src[key] !== undefined) {
      prefs[key] = src[key];
    }
  }
  if (Object.keys(prefs).length > 0) domains.preferences = prefs;

  if (isRecord(src[DATA_KEYS.LEARN])) {
    domains.learning = src[DATA_KEYS.LEARN];
  }

  if (Array.isArray(src[DATA_KEYS.COLLECTIONS])) {
    domains.collections = src[DATA_KEYS.COLLECTIONS];
  }

  const goals = {};
  for (const key of DOMAIN_DATA_KEYS.goals) {
    if (Object.prototype.hasOwnProperty.call(src, key) && src[key] !== undefined) {
      goals[key] = src[key];
    }
  }
  if (Object.keys(goals).length > 0) domains.goals = goals;

  if (isRecord(src[DATA_KEYS.ACTIVITY])) {
    domains.activity = src[DATA_KEYS.ACTIVITY];
  }

  if (isRecord(src[DATA_KEYS.REVISION])) {
    domains.revision = src[DATA_KEYS.REVISION];
  }

  if (isRecord(src[TRAINING_CLOUD_FIELD])) {
    domains.training = src[TRAINING_CLOUD_FIELD];
  }

  return domains;
}

/**
 * Builds a versioned Firestore domain document envelope.
 */
export function buildDomainEnvelope({
  uid,
  domain,
  data,
  tombstones = null,
  version = 1,
  updatedAt = new Date().toISOString(),
  deviceId = "unknown",
  shardId = null,
  shardIndex = null,
  shardCount = null,
}) {
  const cleanTombstones = isRecord(tombstones) && Object.keys(tombstones).length > 0
    ? mergeDomainTombstones(tombstones, {})
    : null;
  const hashInput = cleanTombstones ? { data, tombstones: cleanTombstones } : data;
  return stripUndefinedDeep({
    ownerUid: uid || null,
    schemaVersion: SYNC_SCHEMA_VERSION,
    domain,
    ...(shardId ? { shardId } : {}),
    ...(shardIndex != null ? { shardIndex: Number(shardIndex) } : {}),
    ...(shardCount != null ? { shardCount: Number(shardCount) } : {}),
    version: Math.max(1, Number(version) || 1),
    updatedAt,
    deviceId,
    itemCount: countDomainItems(domain, data),
    hash: hashSyncValue(hashInput),
    data,
    ...(cleanTombstones ? { tombstones: cleanTombstones } : {}),
  });
}

function makePayloadTooLargeError(domainId, itemBytes, maxBytes) {
  const err = new Error(
    `Domain "${domainId}" contains an atomic payload (${itemBytes} bytes) that exceeds MAX_DOMAIN_DOC_BYTES (${maxBytes} bytes).`
  );
  err.code = "payload-too-large";
  err.domain = domainId;
  err.itemBytes = itemBytes;
  err.maxBytes = maxBytes;
  return err;
}

function formatPartShardId(baseDocId, index) {
  return `${baseDocId}${PART_SHARD_MARKER}${String(index).padStart(3, "0")}`;
}

function splitMapEntriesIntoChunks(mapObj, makeCandidateEnvelope, domainId, maxBytes) {
  const entries = Object.entries(asRecord(mapObj)).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return [{}];
  const chunks = [];
  let current = {};
  for (const [key, value] of entries) {
    const candidate = { ...current, [key]: value };
    if (estimateByteSize(makeCandidateEnvelope(candidate)) <= maxBytes) {
      current = candidate;
      continue;
    }
    if (Object.keys(current).length > 0) {
      chunks.push(current);
      current = {};
    }
    const single = { [key]: value };
    const singleBytes = estimateByteSize(makeCandidateEnvelope(single));
    if (singleBytes > maxBytes) {
      throw makePayloadTooLargeError(domainId, singleBytes, maxBytes);
    }
    current = single;
  }
  if (Object.keys(current).length > 0) chunks.push(current);
  return chunks;
}

function splitArrayItemsIntoChunks(list, makeCandidateEnvelope, domainId, maxBytes) {
  if (!Array.isArray(list) || list.length === 0) return [[]];
  const chunks = [];
  let current = [];
  for (const item of list) {
    const candidate = [...current, item];
    if (estimateByteSize(makeCandidateEnvelope(candidate)) <= maxBytes) {
      current = candidate;
      continue;
    }
    if (current.length > 0) {
      chunks.push(current);
      current = [];
    }
    const single = [item];
    const singleBytes = estimateByteSize(makeCandidateEnvelope(single));
    if (singleBytes > maxBytes) {
      throw makePayloadTooLargeError(domainId, singleBytes, maxBytes);
    }
    current = single;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function splitTrainingStateIntoChunks(trainingData, makeCandidateEnvelope, maxBytes) {
  const src = asRecord(trainingData);
  const emptyChunk = () => ({
    version: Number(src.version) || 2,
    ...(src.format ? { format: src.format } : {}),
    attempts: {},
    schedules: {},
    ayatReviews: {},
    reviewHistory: [],
    plans: {},
    ...(src.updatedAt ? { updatedAt: src.updatedAt } : {}),
  });

  const chunks = [];
  let current = emptyChunk();

  const tryCommit = (nextChunk, atomicLabel) => {
    const candidateBytes = estimateByteSize(makeCandidateEnvelope(nextChunk));
    if (candidateBytes <= maxBytes) {
      current = nextChunk;
      return;
    }
    const currentHasData =
      Object.keys(current.plans).length > 0 ||
      Object.keys(current.schedules).length > 0 ||
      Object.keys(current.ayatReviews).length > 0 ||
      Object.keys(current.attempts).length > 0 ||
      current.reviewHistory.length > 0 ||
      Object.keys(current.planTombstones || {}).length > 0;

    if (!currentHasData) {
      throw makePayloadTooLargeError(`training:${atomicLabel}`, candidateBytes, maxBytes);
    }
    chunks.push(current);
    current = emptyChunk();
    return false;
  };

  const addItem = (mutator, label) => {
    const candidate = mutator(current);
    if (tryCommit(candidate, label) === false) {
      const fresh = mutator(current);
      const freshBytes = estimateByteSize(makeCandidateEnvelope(fresh));
      if (freshBytes > maxBytes) {
        throw makePayloadTooLargeError(`training:${label}`, freshBytes, maxBytes);
      }
      current = fresh;
    }
  };

  // 1. Plans
  for (const [planId, plan] of Object.entries(asRecord(src.plans)).sort(([a], [b]) => a.localeCompare(b))) {
    addItem((chunk) => ({ ...chunk, plans: { ...chunk.plans, [planId]: plan } }), `plan:${planId}`);
  }
  // 2. Plan tombstones
  for (const [planId, ts] of Object.entries(asRecord(src.planTombstones)).sort(([a], [b]) => a.localeCompare(b))) {
    addItem((chunk) => ({
      ...chunk,
      planTombstones: { ...(chunk.planTombstones || {}), [planId]: ts },
    }), `planTombstone:${planId}`);
  }
  // 3. Schedules
  for (const [type, schedule] of Object.entries(asRecord(src.schedules)).sort(([a], [b]) => a.localeCompare(b))) {
    addItem((chunk) => ({ ...chunk, schedules: { ...chunk.schedules, [type]: schedule } }), `schedule:${type}`);
  }
  // 4. Ayat reviews (batched in groups when large for speed)
  const reviewEntries = Object.entries(asRecord(src.ayatReviews)).sort(([a], [b]) => a.localeCompare(b));
  for (let i = 0; i < reviewEntries.length; i += 100) {
    const batch = reviewEntries.slice(i, i + 100);
    const batchCandidate = { ...current, ayatReviews: { ...current.ayatReviews, ...Object.fromEntries(batch) } };
    if (estimateByteSize(makeCandidateEnvelope(batchCandidate)) <= maxBytes) {
      current = batchCandidate;
    } else {
      for (const [key, review] of batch) {
        addItem((chunk) => ({ ...chunk, ayatReviews: { ...chunk.ayatReviews, [key]: review } }), `ayatReview:${key}`);
      }
    }
  }
  // 5. Attempts (batched per type for speed, falls back to item-by-item near limit)
  for (const [type, list] of Object.entries(asRecord(src.attempts)).sort(([a], [b]) => a.localeCompare(b))) {
    if (!Array.isArray(list)) continue;
    for (let i = 0; i < list.length; i += 100) {
      const batch = list.slice(i, i + 100);
      const batchCandidate = {
        ...current,
        attempts: { ...current.attempts, [type]: [...(current.attempts[type] || []), ...batch] },
      };
      if (estimateByteSize(makeCandidateEnvelope(batchCandidate)) <= maxBytes) {
        current = batchCandidate;
      } else {
        for (const attempt of batch) {
          addItem((chunk) => ({
            ...chunk,
            attempts: { ...chunk.attempts, [type]: [...(chunk.attempts[type] || []), attempt] },
          }), `attempt:${type}`);
        }
      }
    }
  }
  // 6. Review history (batched for speed)
  const history = Array.isArray(src.reviewHistory) ? src.reviewHistory : [];
  for (let i = 0; i < history.length; i += 150) {
    const batch = history.slice(i, i + 150);
    const batchCandidate = { ...current, reviewHistory: [...current.reviewHistory, ...batch] };
    if (estimateByteSize(makeCandidateEnvelope(batchCandidate)) <= maxBytes) {
      current = batchCandidate;
    } else {
      for (const event of batch) {
        addItem((chunk) => ({ ...chunk, reviewHistory: [...chunk.reviewHistory, event] }), "reviewHistory");
      }
    }
  }

  chunks.push(current);
  return chunks;
}

/**
 * Splits a domain payload into 1..N Firestore envelopes strictly bounded by `maxBytes`.
 * Throws an error with `code: "payload-too-large"` if a single atomic item cannot fit.
 */
export function splitDomainPayloadIntoShards({
  uid,
  domainId,
  baseDocId = domainId,
  data,
  tombstones = null,
  version = 1,
  updatedAt = new Date().toISOString(),
  deviceId = "unknown",
  maxBytes = MAX_DOMAIN_DOC_BYTES,
}) {
  const cleanTombstones = isRecord(tombstones) && Object.keys(tombstones).length > 0
    ? mergeDomainTombstones(tombstones, {})
    : null;

  const singleEnvelope = buildDomainEnvelope({
    uid,
    domain: domainId,
    shardId: baseDocId !== domainId ? baseDocId : null,
    data,
    tombstones: cleanTombstones,
    version,
    updatedAt,
    deviceId,
  });

  if (estimateByteSize(singleEnvelope) <= maxBytes) {
    return [{ docId: baseDocId, envelope: singleEnvelope }];
  }

  // Reserve metadata overhead with maximum expected shardId/shardIndex/shardCount.
  const makeProbe = (candidateData) => buildDomainEnvelope({
    uid,
    domain: domainId,
    shardId: formatPartShardId(baseDocId, 999),
    shardIndex: 999,
    shardCount: 999,
    data: candidateData,
    tombstones: null,
    version,
    updatedAt,
    deviceId,
  });

  let dataChunks;
  if (domainId === "training") {
    dataChunks = splitTrainingStateIntoChunks(data, makeProbe, maxBytes);
  } else if (domainId === "collections") {
    dataChunks = splitArrayItemsIntoChunks(Array.isArray(data) ? data : [], makeProbe, domainId, maxBytes);
  } else if (domainId === "learning" || domainId === "activity" || domainId === "revision") {
    dataChunks = splitMapEntriesIntoChunks(asRecord(data), makeProbe, domainId, maxBytes);
  } else if (domainId === "preferences" || domainId === "goals") {
    dataChunks = splitMapEntriesIntoChunks(asRecord(data), makeProbe, domainId, maxBytes);
  } else {
    throw makePayloadTooLargeError(domainId, estimateByteSize(singleEnvelope), maxBytes);
  }

  const total = dataChunks.length;
  const results = [];
  for (let i = 0; i < total; i += 1) {
    const shardId = formatPartShardId(baseDocId, i + 1);
    const envelope = buildDomainEnvelope({
      uid,
      domain: domainId,
      shardId,
      shardIndex: i,
      shardCount: total,
      data: dataChunks[i],
      tombstones: i === 0 ? cleanTombstones : null,
      version,
      updatedAt,
      deviceId,
    });
    const finalBytes = estimateByteSize(envelope);
    if (finalBytes > maxBytes) {
      throw makePayloadTooLargeError(domainId, finalBytes, maxBytes);
    }
    results.push({ docId: shardId, envelope });
  }
  return results;
}

function compareRecency(a, b) {
  const aTime = String(a?.updatedAt || "");
  const bTime = String(b?.updatedAt || "");
  if (aTime !== bTime) return aTime > bTime ? 1 : -1;
  const aVer = Number(a?.version) || 0;
  const bVer = Number(b?.version) || 0;
  if (aVer !== bVer) return aVer > bVer ? 1 : -1;
  const aDev = String(a?.deviceId || "");
  const bDev = String(b?.deviceId || "");
  if (aDev !== bDev) return aDev > bDev ? 1 : -1;
  return 0;
}

function mergeArrayByIdOrKey(baseList = [], incomingList = [], keySelector, tombstones = null) {
  const map = new Map();
  const order = [];
  const ingest = (list, preferIncoming) => {
    for (const item of Array.isArray(list) ? list : []) {
      if (item == null) continue;
      const key = keySelector(item);
      if (key == null) {
        order.push(item);
        continue;
      }
      if (!map.has(key)) {
        map.set(key, item);
        order.push(key);
        continue;
      }
      const existing = map.get(key);
      if (isRecord(existing) && isRecord(item)) {
        const incomingNewer = compareRecency(item, existing) >= 0;
        const winner = incomingNewer || (preferIncoming && compareRecency(item, existing) === 0) ? item : existing;
        const loser = winner === item ? existing : item;
        map.set(key, { ...loser, ...winner });
      } else if (preferIncoming) {
        map.set(key, item);
      }
    }
  };
  ingest(baseList, false);
  ingest(incomingList, true);
  const merged = order.map((entry) => (typeof entry === "string" || typeof entry === "number" ? (map.get(entry) ?? entry) : entry));
  return tombstones ? filterArrayWithTombstones(merged, tombstones, keySelector) : merged;
}

function mergeUiPositions(localPos, remotePos) {
  const merged = { ...asRecord(localPos) };
  for (const [key, pos] of Object.entries(asRecord(remotePos))) {
    if (!isRecord(pos) || typeof pos.selector !== "string") continue;
    const current = merged[key];
    if (!current || String(pos.updatedAt || "") >= String(current.updatedAt || "")) {
      merged[key] = pos;
    }
  }
  return Object.fromEntries(
    Object.entries(merged)
      .sort((a, b) => String(b[1]?.updatedAt || "").localeCompare(String(a[1]?.updatedAt || "")))
      .slice(0, 300)
  );
}

/**
 * Conflict-aware merge for revision mastery:
 * - Preserves newer metadata (`updatedAt`, ease, dueAt, status)
 * - Keeps monotonic counters (`correct`, `total`) from regressing on concurrent offline reviews
 * - Respects versioned tombstones for reset/deleted entries
 */
export function mergeRevisionMasteryV2(local = {}, remote = {}, options = {}) {
  const merged = { ...asRecord(local) };
  for (const [key, remoteVal] of Object.entries(asRecord(remote))) {
    const localVal = merged[key];
    if (!isRecord(localVal) || !isRecord(remoteVal)) {
      if (remoteVal !== undefined) merged[key] = remoteVal;
      continue;
    }
    const remoteNewer = compareRecency(remoteVal, localVal) >= 0;
    const winner = remoteNewer ? remoteVal : localVal;
    const loser = remoteNewer ? localVal : remoteVal;
    merged[key] = {
      ...loser,
      ...winner,
      correct: Math.max(Number(localVal.correct) || 0, Number(remoteVal.correct) || 0),
      total: Math.max(Number(localVal.total) || 0, Number(remoteVal.total) || 0),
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
}

/**
 * Conflict-aware merge for the preferences domain (options + loops + lastAyatBySurah).
 * Preserves local edits when `preferLocal` is true and respects versioned tombstones.
 */
export function mergePreferencesDomain(localData = {}, remoteData = {}, { preferLocal = false, tombstones = null } = {}) {
  const local = asRecord(localData);
  const remote = asRecord(remoteData);
  const localOpts = asRecord(local[DATA_KEYS.OPTIONS]);
  const remoteOpts = asRecord(remote[DATA_KEYS.OPTIONS]);
  const ts = isRecord(tombstones) ? tombstones : {};

  const baseUi = preferLocal ? asRecord(remoteOpts.ui) : asRecord(localOpts.ui);
  const winUi = preferLocal ? asRecord(localOpts.ui) : asRecord(remoteOpts.ui);

  const basePlayer = preferLocal ? asRecord(remoteOpts.player) : asRecord(localOpts.player);
  const winPlayer = preferLocal ? asRecord(localOpts.player) : asRecord(remoteOpts.player);

  const localQuran = asRecord(localOpts.quran);
  const remoteQuran = asRecord(remoteOpts.quran);
  const quranBase = preferLocal ? remoteQuran : localQuran;
  const quranWin = preferLocal ? localQuran : remoteQuran;

  const mergedQuran = { ...quranBase };
  for (const [field, value] of Object.entries(quranWin)) {
    if (Object.prototype.hasOwnProperty.call(QURAN_PREFERENCE_STORAGE_KEYS, field)) {
      const normalized = normalizeQuranPreferenceValue(field, value);
      if (normalized !== undefined) mergedQuran[field] = normalized;
    } else if (value !== undefined) {
      mergedQuran[field] = value;
    }
  }

  const idKey = (item) => (isRecord(item) && item.id != null ? String(item.id) : null);
  const linkKey = (item) => (isRecord(item) && item.key != null ? String(item.key) : null);
  mergedQuran.globalPartGroups = mergeArrayByIdOrKey(
    localQuran.globalPartGroups,
    remoteQuran.globalPartGroups,
    idKey,
    ts[TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS]
  );
  mergedQuran.globalWordRules = mergeArrayByIdOrKey(
    localQuran.globalWordRules,
    remoteQuran.globalWordRules,
    idKey,
    ts[TOMBSTONE_SCOPES.GLOBAL_WORD_RULES]
  );
  mergedQuran.globalWordTypes = mergeArrayByIdOrKey(
    localQuran.globalWordTypes,
    remoteQuran.globalWordTypes,
    idKey,
    ts[TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES]
  );
  mergedQuran.globalPhrasePatterns = mergeArrayByIdOrKey(
    localQuran.globalPhrasePatterns,
    remoteQuran.globalPhrasePatterns,
    idKey,
    ts[TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS]
  );
  mergedQuran.globalPartTemplates = mergeArrayByIdOrKey(
    localQuran.globalPartTemplates,
    remoteQuran.globalPartTemplates,
    idKey,
    ts[TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES]
  );
  mergedQuran.concordanceLinks = mergeArrayByIdOrKey(
    localQuran.concordanceLinks,
    remoteQuran.concordanceLinks,
    linkKey,
    ts[TOMBSTONE_SCOPES.CONCORDANCE_LINKS]
  );
  if (Array.isArray(localQuran.scheduledReminders) || Array.isArray(remoteQuran.scheduledReminders)) {
    mergedQuran.scheduledReminders = mergeArrayByIdOrKey(
      localQuran.scheduledReminders,
      remoteQuran.scheduledReminders,
      idKey,
      ts[TOMBSTONE_SCOPES.SCHEDULED_REMINDERS]
    );
  }
  const mergedWordColors = preferLocal
    ? { ...asRecord(remoteQuran.globalWordColors), ...asRecord(localQuran.globalWordColors) }
    : { ...asRecord(localQuran.globalWordColors), ...asRecord(remoteQuran.globalWordColors) };
  mergedQuran.globalWordColors = ts[TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS]
    ? filterMapWithTombstones(mergedWordColors, ts[TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS])
    : mergedWordColors;

  const mergedWordStyles = preferLocal
    ? { ...asRecord(remoteQuran.globalWordStyles), ...asRecord(localQuran.globalWordStyles) }
    : { ...asRecord(localQuran.globalWordStyles), ...asRecord(remoteQuran.globalWordStyles) };
  mergedQuran.globalWordStyles = ts[TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES]
    ? filterMapWithTombstones(mergedWordStyles, ts[TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES])
    : mergedWordStyles;

  // Dismissed guidance is a monotonic per-user map: two devices may dismiss
  // different hints, so merging by replacement would silently lose one device's choice.
  const mergedDismissedInlineHints = preferLocal
    ? { ...asRecord(remoteQuran.dismissedInlineHints), ...asRecord(localQuran.dismissedInlineHints) }
    : { ...asRecord(localQuran.dismissedInlineHints), ...asRecord(remoteQuran.dismissedInlineHints) };
  mergedQuran.dismissedInlineHints = normalizeQuranPreferenceValue(
    "dismissedInlineHints",
    mergedDismissedInlineHints
  ) || {};

  const mergedSnooze = preferLocal
    ? { ...asRecord(remoteQuran.remindersSnooze), ...asRecord(localQuran.remindersSnooze) }
    : { ...asRecord(localQuran.remindersSnooze), ...asRecord(remoteQuran.remindersSnooze) };
  mergedQuran.remindersSnooze = ts[TOMBSTONE_SCOPES.REMINDERS_SNOOZE]
    ? filterMapWithTombstones(mergedSnooze, ts[TOMBSTONE_SCOPES.REMINDERS_SNOOZE])
    : mergedSnooze;

  const mergedOptions = {
    ...localOpts,
    ...remoteOpts,
    schemaVersion: Math.max(
      1,
      Number(localOpts.schemaVersion) || 1,
      Number(remoteOpts.schemaVersion) || 1
    ),
    ui: {
      ...baseUi,
      ...winUi,
      uiElementPositions: mergeUiPositions(localOpts.ui?.uiElementPositions, remoteOpts.ui?.uiElementPositions),
    },
    player: { ...basePlayer, ...winPlayer },
    quran: mergedQuran,
  };

  // Validate UI & Player preference keys cleanly against registered schemas.
  const cleanUi = { ...mergedOptions.ui };
  for (const field of Object.keys(UI_PREFERENCE_STORAGE_KEYS)) {
    if (cleanUi[field] === undefined) delete cleanUi[field];
  }
  const cleanPlayer = { ...mergedOptions.player };
  for (const field of Object.keys(PLAYER_PREFERENCE_STORAGE_KEYS)) {
    if (cleanPlayer[field] === undefined) delete cleanPlayer[field];
  }
  mergedOptions.ui = cleanUi;
  mergedOptions.player = cleanPlayer;

  const localLoops = asRecord(local[DATA_KEYS.LOOP_BY_SURAH]);
  const remoteLoops = asRecord(remote[DATA_KEYS.LOOP_BY_SURAH]);
  const localLastAyat = asRecord(local[DATA_KEYS.LAST_AYAT_BY_SURAH]);
  const remoteLastAyat = asRecord(remote[DATA_KEYS.LAST_AYAT_BY_SURAH]);

  return stripUndefinedDeep({
    [DATA_KEYS.OPTIONS]: mergedOptions,
    [DATA_KEYS.LOOP_BY_SURAH]: preferLocal ? { ...remoteLoops, ...localLoops } : { ...localLoops, ...remoteLoops },
    [DATA_KEYS.LAST_AYAT_BY_SURAH]: preferLocal ? { ...remoteLastAyat, ...localLastAyat } : { ...localLastAyat, ...remoteLastAyat },
  });
}

/**
 * Explicit domain-specific conflict resolution between a local envelope and a remote envelope.
 */
export function resolveDomainConflict(domainId, localEnvelope = {}, remoteEnvelope = {}, { localPending = false } = {}) {
  const localData = isRecord(localEnvelope) && Object.prototype.hasOwnProperty.call(localEnvelope, "data")
    ? localEnvelope.data
    : localEnvelope;
  const remoteData = isRecord(remoteEnvelope) && Object.prototype.hasOwnProperty.call(remoteEnvelope, "data")
    ? remoteEnvelope.data
    : remoteEnvelope;

  const mergedTombstones = mergeDomainTombstones(
    extractDomainTombstones(domainId, localEnvelope?.tombstones),
    extractDomainTombstones(domainId, remoteEnvelope?.tombstones)
  );

  const remoteIsNewer = compareRecency(remoteEnvelope, localEnvelope) > 0;
  const preferLocal = Boolean(localPending || !remoteIsNewer);
  const nextVersion = Math.max(Number(localEnvelope?.version) || 0, Number(remoteEnvelope?.version) || 0) + 1;
  const nextUpdatedAt = [localEnvelope?.updatedAt, remoteEnvelope?.updatedAt]
    .filter(Boolean)
    .sort()
    .at(-1) || new Date().toISOString();

  let data;
  switch (domainId) {
    case "learning":
      data = mergeLearnData(asRecord(remoteData), asRecord(localData), { tombstones: mergedTombstones });
      break;
    case "collections":
      data = mergeCollections(
        Array.isArray(remoteData) ? remoteData : [],
        Array.isArray(localData) ? localData : [],
        { tombstones: mergedTombstones }
      );
      break;
    case "activity":
      data = mergeActivity(asRecord(remoteData), asRecord(localData));
      break;
    case "revision":
      data = mergeRevisionMasteryV2(asRecord(localData), asRecord(remoteData), { tombstones: mergedTombstones });
      break;
    case "training":
      data = mergeTrainingStates(asRecord(localData), asRecord(remoteData), { tombstones: mergedTombstones });
      break;
    case "goals": {
      const winner = preferLocal ? asRecord(localData) : asRecord(remoteData);
      const loser = preferLocal ? asRecord(remoteData) : asRecord(localData);
      data = {};
      for (const key of DOMAIN_DATA_KEYS.goals) {
        const w = winner[key];
        const l = loser[key];
        // Never replace numeric goal defaults with null unless targetSurah/targetDate.
        if (w === undefined || (w === null && key !== DATA_KEYS.GOAL_TARGET_SURAH && key !== DATA_KEYS.GOAL_TARGET_DATE)) {
          if (l !== undefined && !(l === null && key !== DATA_KEYS.GOAL_TARGET_SURAH && key !== DATA_KEYS.GOAL_TARGET_DATE)) {
            data[key] = l;
          }
        } else {
          data[key] = w;
        }
      }
      break;
    }
    case "preferences":
      data = mergePreferencesDomain(localData, remoteData, { preferLocal, tombstones: mergedTombstones });
      break;
    default:
      data = preferLocal ? localData : remoteData;
  }

  return {
    data: stripUndefinedDeep(data),
    tombstones: mergedTombstones,
    version: nextVersion,
    updatedAt: nextUpdatedAt,
    conflictWinner: preferLocal ? "local-merged" : "remote-merged",
  };
}

/**
 * Reassembles a legacy-compatible flat user-data object from `users/{uid}` root
 * fields (v1) AND `users/{uid}/domains/*` documents (v2), including `_p_NNN` shards.
 * Merges versioned tombstones across every document and shard so deletions win cleanly.
 */
export function assembleLegacyCompatibleData({ rootData = {}, domainDocs = {} } = {}) {
  const root = asRecord(rootData);
  const docs = asRecord(domainDocs);
  const legacyDomains = extractDomainsFromFlatPayload(root);
  const assembled = {};
  const domainVersions = {};
  let mergedTombstones = mergeDomainTombstones({}, root.tombstones);

  // First pass: collect tombstones from every domain doc & part shard so all merges honor them.
  const docsByDomain = Object.fromEntries(SYNC_DOMAINS.map((d) => [d, []]));
  for (const [docId, docData] of Object.entries(docs)) {
    if (!isRecord(docData)) continue;
    if (isRecord(docData.tombstones)) {
      mergedTombstones = mergeDomainTombstones(mergedTombstones, docData.tombstones);
    }
    const baseDomain = getBaseDomainForDocId(docId);
    if (baseDomain && docsByDomain[baseDomain]) {
      docsByDomain[baseDomain].push([docId, docData]);
      domainVersions[baseDomain] = Math.max(
        domainVersions[baseDomain] || 0,
        Number(docData.version) || 1
      );
    }
  }
  for (const d of SYNC_DOMAINS) {
    docsByDomain[d].sort(([a], [b]) => a.localeCompare(b));
  }

  // Learning: combine legacy root learnData + monolithic `learning` + `learning_s_*` + `_p_NNN` shards.
  const learningSources = [];
  if (isRecord(legacyDomains.learning)) learningSources.push(legacyDomains.learning);
  for (const [, shardDoc] of docsByDomain.learning) {
    if (isRecord(shardDoc?.data)) learningSources.push(shardDoc.data);
  }
  if (learningSources.length > 0) {
    assembled[DATA_KEYS.LEARN] = mergeLearningShards(learningSources, { tombstones: mergedTombstones });
  }

  // Collections (monolithic + `_p_NNN` shards)
  const collectionSources = [];
  if (Array.isArray(legacyDomains.collections)) collectionSources.push(legacyDomains.collections);
  for (const [, colDoc] of docsByDomain.collections) {
    if (Array.isArray(colDoc?.data)) collectionSources.push(colDoc.data);
  }
  if (collectionSources.length > 0) {
    let mergedCol = [];
    for (const srcList of collectionSources) {
      mergedCol = mergeCollections(mergedCol, srcList, { tombstones: mergedTombstones });
    }
    assembled[DATA_KEYS.COLLECTIONS] = mergedCol;
  }

  // Activity (monolithic + `_p_NNN` shards)
  const activitySources = [];
  if (isRecord(legacyDomains.activity)) activitySources.push(legacyDomains.activity);
  for (const [, actDoc] of docsByDomain.activity) {
    if (isRecord(actDoc?.data)) activitySources.push(actDoc.data);
  }
  if (activitySources.length > 0) {
    let mergedAct = {};
    for (const srcMap of activitySources) {
      mergedAct = mergeActivity(mergedAct, srcMap);
    }
    assembled[DATA_KEYS.ACTIVITY] = mergedAct;
  }

  // Revision (monolithic + `_p_NNN` shards)
  const revisionSources = [];
  if (isRecord(legacyDomains.revision)) revisionSources.push(legacyDomains.revision);
  for (const [, revDoc] of docsByDomain.revision) {
    if (isRecord(revDoc?.data)) revisionSources.push(revDoc.data);
  }
  if (revisionSources.length > 0) {
    let mergedRev = {};
    for (const srcMap of revisionSources) {
      mergedRev = mergeRevisionMasteryV2(mergedRev, srcMap, { tombstones: mergedTombstones });
    }
    assembled[DATA_KEYS.REVISION] = mergedRev;
  }

  // Training (monolithic + `_p_NNN` shards)
  const trainingSources = [];
  if (isRecord(legacyDomains.training)) trainingSources.push(legacyDomains.training);
  for (const [, trDoc] of docsByDomain.training) {
    if (isRecord(trDoc?.data)) trainingSources.push(trDoc.data);
  }
  if (trainingSources.length > 0) {
    let mergedTraining = trainingSources[0];
    for (let i = 1; i < trainingSources.length; i += 1) {
      mergedTraining = mergeTrainingStates(mergedTraining, trainingSources[i], { tombstones: mergedTombstones });
    }
    assembled[TRAINING_CLOUD_FIELD] = trainingSources.length === 1 && Object.keys(mergedTombstones).length === 0
      ? mergedTraining
      : mergeTrainingStates({ version: 2 }, mergedTraining, { tombstones: mergedTombstones });
  }

  // Goals (monolithic + `_p_NNN` shards)
  const goalSources = [];
  if (isRecord(legacyDomains.goals)) goalSources.push(legacyDomains.goals);
  for (const [, goalDoc] of docsByDomain.goals) {
    if (isRecord(goalDoc?.data)) goalSources.push(goalDoc.data);
  }
  if (goalSources.length > 0) {
    let mergedGoals = {};
    for (const gSrc of goalSources) {
      mergedGoals = { ...mergedGoals, ...gSrc };
    }
    for (const [k, v] of Object.entries(mergedGoals)) {
      assembled[k] = v;
    }
  }

  // Preferences (monolithic + `_p_NNN` shards)
  const prefSources = [];
  if (isRecord(legacyDomains.preferences)) prefSources.push(legacyDomains.preferences);
  for (const [, prefDoc] of docsByDomain.preferences) {
    if (isRecord(prefDoc?.data)) prefSources.push(prefDoc.data);
  }
  if (prefSources.length > 0) {
    let mergedPrefs = {};
    const v2Exists = docsByDomain.preferences.length > 0;
    for (let i = 0; i < prefSources.length; i += 1) {
      mergedPrefs = mergePreferencesDomain(
        mergedPrefs,
        prefSources[i],
        { preferLocal: !v2Exists && i === 0, tombstones: mergedTombstones }
      );
    }
    for (const [k, v] of Object.entries(mergedPrefs)) {
      assembled[k] = v;
    }
  }

  // Preserve manifest metadata for diagnostics/comparisons.
  if (root.updatedAt) assembled.updatedAt = root.updatedAt;
  if (root.deviceId) assembled.deviceId = root.deviceId;
  if (Array.isArray(root.syncOperationsHistory)) assembled.syncOperationsHistory = root.syncOperationsHistory;

  return {
    assembled: stripUndefinedDeep(assembled),
    domainVersions: { ...asRecord(root.domainVersions), ...domainVersions },
    tombstones: mergedTombstones,
  };
}

/**
 * Computes compact hashes per domain and per learning surah shard for differential sync.
 */
export function computeDomainFingerprints(flatData = {}) {
  const domains = extractDomainsFromFlatPayload(flatData);
  const hashes = {};
  for (const domainId of SYNC_DOMAINS) {
    if (domains[domainId] !== undefined) {
      hashes[domainId] = hashSyncValue(domains[domainId]);
    }
  }
  const learningShards = {};
  for (const [shardId, shardData] of Object.entries(splitLearnDataByShard(domains.learning || {}))) {
    learningShards[shardId] = hashSyncValue(shardData);
  }
  return { domains: hashes, learningShards };
}

/**
 * Compares previous synced fingerprints with current local fingerprints to identify
 * EXACTLY which domains and which learning surah shards need to be synced.
 */
export function detectChangedDomains(previousFingerprints, currentFingerprints) {
  const prevDomains = asRecord(previousFingerprints?.domains);
  const currDomains = asRecord(currentFingerprints?.domains);
  const prevShards = asRecord(previousFingerprints?.learningShards);
  const currShards = asRecord(currentFingerprints?.learningShards);

  const changedDomains = [];
  for (const domainId of SYNC_DOMAINS) {
    if (domainId === "learning") continue;
    if (currDomains[domainId] && currDomains[domainId] !== prevDomains[domainId]) {
      changedDomains.push(domainId);
    }
  }

  const changedLearningShards = [];
  for (const [shardId, hash] of Object.entries(currShards)) {
    if (hash !== prevShards[shardId]) {
      changedLearningShards.push(shardId);
    }
  }
  if (changedLearningShards.length > 0) {
    changedDomains.push("learning");
  }

  return { changedDomains, changedLearningShards };
}
