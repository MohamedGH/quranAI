// ─── Versioned Cloud Domain Schema (v2) & Conflict Resolution ───────────────
// Splits the monolithic `users/{uid}` document into bounded, domain-scoped
// documents under `users/{uid}/domains/{domainId}` while remaining 100%
// backward-compatible with legacy v1 root documents.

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
import { mergeTrainingStates, TRAINING_CLOUD_FIELD } from "./trainingEngine.js";

export const SYNC_SCHEMA_VERSION = 2;
export const LEGACY_SCHEMA_VERSION = 1;
export const DOMAINS_SUBCOLLECTION = "domains";
export const LEARNING_SHARD_PREFIX = "learning_s_";
export const LEARNING_SHARD_UNKNOWN = "learning_s_other";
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
  return typeof domainId === "string" && domainId.startsWith(LEARNING_SHARD_PREFIX);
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
export function mergeLearningShards(shardMaps = []) {
  let merged = {};
  for (const shard of shardMaps) {
    if (!shard) continue;
    const entries = isRecord(shard.data) ? shard.data : (isRecord(shard) ? shard : {});
    merged = mergeLearnData(merged, entries);
  }
  return merged;
}

export function hasRecognizedCloudSchemaData(rootData = {}, domainDocs = {}) {
  const rootHas = Object.keys(asRecord(rootData)).some((k) => ALL_RECOGNIZED_CLOUD_KEYS.has(k));
  const manifestV2 = Number(rootData?.syncSchemaVersion) >= SYNC_SCHEMA_VERSION;
  const domainsHave = Object.keys(asRecord(domainDocs)).some(
    (id) => SYNC_DOMAINS.includes(id) || isLearningShardId(id)
  );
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
  version = 1,
  updatedAt = new Date().toISOString(),
  deviceId = "unknown",
  shardId = null,
}) {
  return stripUndefinedDeep({
    ownerUid: uid || null,
    schemaVersion: SYNC_SCHEMA_VERSION,
    domain,
    ...(shardId ? { shardId } : {}),
    version: Math.max(1, Number(version) || 1),
    updatedAt,
    deviceId,
    itemCount: countDomainItems(domain, data),
    hash: hashSyncValue(data),
    data,
  });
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

function mergeArrayByIdOrKey(baseList = [], incomingList = [], keySelector) {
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
  return order.map((entry) => (typeof entry === "string" || typeof entry === "number" ? (map.get(entry) ?? entry) : entry));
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
 */
export function mergeRevisionMasteryV2(local = {}, remote = {}) {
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
  return merged;
}

/**
 * Conflict-aware merge for the preferences domain (options + loops + lastAyatBySurah).
 * Preserves local edits when `preferLocal` is true (e.g. unsynced pending local changes).
 */
export function mergePreferencesDomain(localData = {}, remoteData = {}, { preferLocal = false } = {}) {
  const local = asRecord(localData);
  const remote = asRecord(remoteData);
  const localOpts = asRecord(local[DATA_KEYS.OPTIONS]);
  const remoteOpts = asRecord(remote[DATA_KEYS.OPTIONS]);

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

  // Merge additive global learning collections/maps so concurrent additions on
  // two devices are never silently dropped.
  const idKey = (item) => (isRecord(item) && item.id != null ? String(item.id) : null);
  const linkKey = (item) => (isRecord(item) && item.key != null ? String(item.key) : null);
  mergedQuran.globalPartGroups = mergeArrayByIdOrKey(
    localQuran.globalPartGroups,
    remoteQuran.globalPartGroups,
    idKey
  );
  mergedQuran.globalWordRules = mergeArrayByIdOrKey(
    localQuran.globalWordRules,
    remoteQuran.globalWordRules,
    idKey
  );
  mergedQuran.globalPhrasePatterns = mergeArrayByIdOrKey(
    localQuran.globalPhrasePatterns,
    remoteQuran.globalPhrasePatterns,
    idKey
  );
  mergedQuran.globalPartTemplates = mergeArrayByIdOrKey(
    localQuran.globalPartTemplates,
    remoteQuran.globalPartTemplates,
    idKey
  );
  mergedQuran.concordanceLinks = mergeArrayByIdOrKey(
    localQuran.concordanceLinks,
    remoteQuran.concordanceLinks,
    linkKey
  );
  if (Array.isArray(localQuran.scheduledReminders) || Array.isArray(remoteQuran.scheduledReminders)) {
    mergedQuran.scheduledReminders = mergeArrayByIdOrKey(
      localQuran.scheduledReminders,
      remoteQuran.scheduledReminders,
      idKey
    );
  }
  mergedQuran.globalWordColors = preferLocal
    ? { ...asRecord(remoteQuran.globalWordColors), ...asRecord(localQuran.globalWordColors) }
    : { ...asRecord(localQuran.globalWordColors), ...asRecord(remoteQuran.globalWordColors) };
  mergedQuran.globalWordStyles = preferLocal
    ? { ...asRecord(remoteQuran.globalWordStyles), ...asRecord(localQuran.globalWordStyles) }
    : { ...asRecord(localQuran.globalWordStyles), ...asRecord(remoteQuran.globalWordStyles) };
  mergedQuran.remindersSnooze = preferLocal
    ? { ...asRecord(remoteQuran.remindersSnooze), ...asRecord(localQuran.remindersSnooze) }
    : { ...asRecord(localQuran.remindersSnooze), ...asRecord(remoteQuran.remindersSnooze) };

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
      data = mergeLearnData(asRecord(remoteData), asRecord(localData));
      break;
    case "collections":
      data = mergeCollections(
        Array.isArray(remoteData) ? remoteData : [],
        Array.isArray(localData) ? localData : []
      );
      break;
    case "activity":
      data = mergeActivity(asRecord(remoteData), asRecord(localData));
      break;
    case "revision":
      data = mergeRevisionMasteryV2(asRecord(localData), asRecord(remoteData));
      break;
    case "training":
      data = mergeTrainingStates(asRecord(localData), asRecord(remoteData));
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
      data = mergePreferencesDomain(localData, remoteData, { preferLocal });
      break;
    default:
      data = preferLocal ? localData : remoteData;
  }

  return {
    data: stripUndefinedDeep(data),
    version: nextVersion,
    updatedAt: nextUpdatedAt,
    conflictWinner: preferLocal ? "local-merged" : "remote-merged",
  };
}

/**
 * Reassembles a legacy-compatible flat user-data object from `users/{uid}` root
 * fields (v1) AND `users/{uid}/domains/*` documents (v2).
 * Never drops data present in either v1 or v2.
 */
export function assembleLegacyCompatibleData({ rootData = {}, domainDocs = {} } = {}) {
  const root = asRecord(rootData);
  const docs = asRecord(domainDocs);
  const legacyDomains = extractDomainsFromFlatPayload(root);
  const assembled = {};
  const domainVersions = {};

  // Learning: combine legacy root learnData + all v2 learning shards (and optional monolithic `learning` domain doc).
  const learningSources = [];
  if (isRecord(legacyDomains.learning)) learningSources.push(legacyDomains.learning);
  if (isRecord(docs.learning?.data)) {
    learningSources.push(docs.learning.data);
    domainVersions.learning = Math.max(domainVersions.learning || 0, Number(docs.learning.version) || 1);
  }
  const shardEntries = Object.entries(docs)
    .filter(([id, doc]) => isLearningShardId(id) && isRecord(doc?.data))
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [, shardDoc] of shardEntries) {
    learningSources.push(shardDoc.data);
    domainVersions.learning = Math.max(domainVersions.learning || 0, Number(shardDoc.version) || 1);
  }
  if (learningSources.length > 0) {
    assembled[DATA_KEYS.LEARN] = mergeLearningShards(learningSources);
  }

  // Collections
  if (docs.collections?.data || legacyDomains.collections) {
    assembled[DATA_KEYS.COLLECTIONS] = mergeCollections(
      Array.isArray(legacyDomains.collections) ? legacyDomains.collections : [],
      Array.isArray(docs.collections?.data) ? docs.collections.data : []
    );
    if (docs.collections) domainVersions.collections = Number(docs.collections.version) || 1;
  }

  // Activity
  if (docs.activity?.data || legacyDomains.activity) {
    assembled[DATA_KEYS.ACTIVITY] = mergeActivity(
      asRecord(legacyDomains.activity),
      asRecord(docs.activity?.data)
    );
    if (docs.activity) domainVersions.activity = Number(docs.activity.version) || 1;
  }

  // Revision
  if (docs.revision?.data || legacyDomains.revision) {
    assembled[DATA_KEYS.REVISION] = mergeRevisionMasteryV2(
      asRecord(legacyDomains.revision),
      asRecord(docs.revision?.data)
    );
    if (docs.revision) domainVersions.revision = Number(docs.revision.version) || 1;
  }

  // Training
  if (docs.training?.data || legacyDomains.training) {
    if (docs.training?.data && legacyDomains.training) {
      assembled[TRAINING_CLOUD_FIELD] = mergeTrainingStates(
        legacyDomains.training,
        docs.training.data
      );
    } else {
      assembled[TRAINING_CLOUD_FIELD] = docs.training?.data || legacyDomains.training;
    }
    if (docs.training) domainVersions.training = Number(docs.training.version) || 1;
  }

  // Goals
  if (docs.goals?.data || legacyDomains.goals) {
    const mergedGoals = {
      ...asRecord(legacyDomains.goals),
      ...asRecord(docs.goals?.data),
    };
    for (const [k, v] of Object.entries(mergedGoals)) {
      assembled[k] = v;
    }
    if (docs.goals) domainVersions.goals = Number(docs.goals.version) || 1;
  }

  // Preferences
  if (docs.preferences?.data || legacyDomains.preferences) {
    const v2Exists = Boolean(docs.preferences?.data);
    const mergedPrefs = mergePreferencesDomain(
      asRecord(legacyDomains.preferences),
      asRecord(docs.preferences?.data),
      { preferLocal: !v2Exists }
    );
    for (const [k, v] of Object.entries(mergedPrefs)) {
      assembled[k] = v;
    }
    if (docs.preferences) domainVersions.preferences = Number(docs.preferences.version) || 1;
  }

  // Preserve manifest metadata for diagnostics/comparisons.
  if (root.updatedAt) assembled.updatedAt = root.updatedAt;
  if (root.deviceId) assembled.deviceId = root.deviceId;
  if (Array.isArray(root.syncOperationsHistory)) assembled.syncOperationsHistory = root.syncOperationsHistory;

  return {
    assembled: stripUndefinedDeep(assembled),
    domainVersions: { ...asRecord(root.domainVersions), ...domainVersions },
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
