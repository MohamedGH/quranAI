// ─── Versioned Tombstones for Synchronized Deletions ────────────────────────
// Tracks deletions across devices with `{ id, deletedAt, deletedBy, version }`.
// Deletions beat older remote copies during local/cloud merges and are retained
// safely until stale devices are acknowledged past the retention window.

import { safeGetItem, safeSetItem } from "./safeStorage.js";

export const TOMBSTONE_STORAGE_KEY = "quran_sync_tombstones";
export const DEFAULT_TOMBSTONE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export const TOMBSTONE_SCOPES = Object.freeze({
  LEARN_PARTS: "learnParts",
  LEARN_PART_GROUPS: "learnPartGroups",
  COLLECTIONS: "collections",
  COLLECTION_AYATS: "collectionAyats",
  GLOBAL_PART_GROUPS: "globalPartGroups",
  GLOBAL_WORD_RULES: "globalWordRules",
  GLOBAL_WORD_TYPES: "globalWordTypes",
  GLOBAL_PHRASE_PATTERNS: "globalPhrasePatterns",
  GLOBAL_PART_TEMPLATES: "globalPartTemplates",
  CONCORDANCE_LINKS: "concordanceLinks",
  SCHEDULED_REMINDERS: "scheduledReminders",
  GLOBAL_WORD_COLORS: "globalWordColors",
  GLOBAL_WORD_STYLES: "globalWordStyles",
  REMINDERS_SNOOZE: "remindersSnooze",
  REVISION: "revision",
  TRAINING_PLANS: "trainingPlans",
});

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));

const toIsoString = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const toTimeMs = (value) => {
  const iso = toIsoString(value);
  if (!iso) return null;
  return new Date(iso).getTime();
};

/**
 * Creates a normalized, versioned tombstone record.
 */
export function createTombstone({
  id,
  deletedBy = "unknown",
  version = 1,
  deletedAt = new Date().toISOString(),
} = {}) {
  const cleanId = String(id ?? "").trim();
  if (!cleanId) return null;
  const iso = toIsoString(deletedAt) || new Date().toISOString();
  const safeVersion = Math.max(1, Math.trunc(Number(version) || 1));
  return {
    id: cleanId,
    deletedAt: iso,
    deletedBy: String(deletedBy || "unknown").slice(0, 128),
    version: safeVersion,
  };
}

export function isValidTombstone(value) {
  if (!isRecord(value)) return false;
  if (typeof value.id !== "string" || !value.id.trim()) return false;
  if (!toIsoString(value.deletedAt)) return false;
  if (typeof value.deletedBy !== "string" || !value.deletedBy.trim()) return false;
  const ver = Number(value.version);
  return Number.isInteger(ver) && ver >= 1;
}

/**
 * Orders two tombstones deterministically by `(deletedAt, version, deletedBy)`.
 * Returns > 0 if `a` supersedes `b`, < 0 if `b` supersedes `a`, 0 if equal.
 */
export function compareTombstones(a, b) {
  const aTime = toIsoString(a?.deletedAt) || "";
  const bTime = toIsoString(b?.deletedAt) || "";
  if (aTime !== bTime) return aTime > bTime ? 1 : -1;
  const aVer = Number(a?.version) || 0;
  const bVer = Number(b?.version) || 0;
  if (aVer !== bVer) return aVer > bVer ? 1 : -1;
  const aBy = String(a?.deletedBy || "");
  const bBy = String(b?.deletedBy || "");
  if (aBy !== bBy) return aBy > bBy ? 1 : -1;
  return 0;
}

/**
 * Lossless merge of two `{ [id]: Tombstone }` maps.
 * Never drops tombstones during sync/merge.
 */
export function mergeTombstones(baseMap = {}, incomingMap = {}) {
  const merged = {};
  const ingest = (source) => {
    if (!isRecord(source)) return;
    for (const [key, raw] of Object.entries(source)) {
      const candidate = isValidTombstone(raw)
        ? {
            id: raw.id,
            deletedAt: toIsoString(raw.deletedAt),
            deletedBy: String(raw.deletedBy).slice(0, 128),
            version: Math.max(1, Math.trunc(Number(raw.version) || 1)),
          }
        : null;
      if (!candidate) continue;
      const existing = merged[key];
      if (!existing || compareTombstones(candidate, existing) >= 0) {
        merged[key] = candidate;
      }
    }
  };
  ingest(baseMap);
  ingest(incomingMap);
  return merged;
}

/**
 * Merges two domain-scoped tombstone bundles `{ [scope]: { [id]: Tombstone } }`.
 */
export function mergeDomainTombstones(base = {}, incoming = {}) {
  const merged = {};
  const scopes = new Set([
    ...Object.keys(isRecord(base) ? base : {}),
    ...Object.keys(isRecord(incoming) ? incoming : {}),
  ]);
  for (const scope of scopes) {
    const nextMap = mergeTombstones(base?.[scope], incoming?.[scope]);
    if (Object.keys(nextMap).length > 0) {
      merged[scope] = nextMap;
    }
  }
  return merged;
}

function getEntryTimestamp(entry) {
  if (!isRecord(entry)) return null;
  return (
    toIsoString(entry.updatedAt) ||
    toIsoString(entry.lastReviewedAt) ||
    toIsoString(entry.createdAt) ||
    null
  );
}

/**
 * Determines whether a tombstone defeats an entry during merge or restoration.
 * - Deletion wins over undated entries or strictly older entries (`deletedAt > entryAt`).
 * - At equal timestamps, tombstone wins when `tombstone.version >= entry.version`.
 * - An explicit newer re-creation/edit (`entryAt > deletedAt`) survives.
 */
export function isDeletedByTombstone(entry, tombstone) {
  if (!isValidTombstone(tombstone)) return false;
  const deletedAtIso = toIsoString(tombstone.deletedAt);
  const entryAtIso = getEntryTimestamp(entry);
  if (!entryAtIso) return true;
  if (deletedAtIso > entryAtIso) return true;
  if (deletedAtIso === entryAtIso) {
    const entryVer = Number(entry?.version) || 0;
    return Number(tombstone.version) >= entryVer;
  }
  return false;
}

/**
 * Safe physical pruning of tombstones.
 * A tombstone is ONLY pruned when BOTH conditions hold:
 *   1. `activeDeviceAckAt` is provided and strictly newer than `deletedAt`
 *      (confirming stale devices have observed past the deletion).
 *   2. The tombstone is older than `maxAgeMs` (default 90 days).
 * If `activeDeviceAckAt` is absent/invalid, NOTHING is pruned.
 */
export function pruneSafeTombstones(
  tombstones = {},
  {
    now = Date.now(),
    maxAgeMs = DEFAULT_TOMBSTONE_RETENTION_MS,
    activeDeviceAckAt = null,
  } = {}
) {
  const safeMap = mergeTombstones(tombstones, {});
  const ackMs = toTimeMs(activeDeviceAckAt);
  if (ackMs === null) return safeMap;

  const retained = {};
  for (const [id, ts] of Object.entries(safeMap)) {
    const deletedMs = toTimeMs(ts.deletedAt);
    const oldEnough = deletedMs !== null && (now - deletedMs) >= maxAgeMs;
    const acknowledged = deletedMs !== null && ackMs > deletedMs;
    if (oldEnough && acknowledged) continue;
    retained[id] = ts;
  }
  return retained;
}

function defaultDeviceId() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem("quran_device_id") || "unknown";
    }
  } catch {
    // Storage unavailable.
  }
  return "unknown";
}

/**
 * Reads all locally persisted tombstones grouped by scope.
 */
export function readLocalTombstones() {
  const raw = safeGetItem(TOMBSTONE_STORAGE_KEY, {});
  return isRecord(raw) ? raw : {};
}

export function getLocalTombstonesForScope(scope) {
  const all = readLocalTombstones();
  return mergeTombstones(all[scope], {});
}

/**
 * Records a new versioned tombstone locally (bumping version if an older one exists).
 */
export function recordLocalTombstone(
  scope,
  id,
  {
    deletedBy = defaultDeviceId(),
    deletedAt = new Date().toISOString(),
    version = null,
  } = {}
) {
  const cleanScope = String(scope || "").trim();
  const cleanId = String(id ?? "").trim();
  if (!cleanScope || !cleanId) return null;

  const all = readLocalTombstones();
  const scopeMap = isRecord(all[cleanScope]) ? { ...all[cleanScope] } : {};
  const previous = isValidTombstone(scopeMap[cleanId]) ? scopeMap[cleanId] : null;
  const nextVersion = version != null
    ? Math.max(1, Math.trunc(Number(version) || 1))
    : previous
      ? previous.version + 1
      : 1;

  const prevMs = previous ? toTimeMs(previous.deletedAt) : null;
  const candidateMs = toTimeMs(deletedAt) ?? Date.now();
  const effectiveIso =
    prevMs !== null && candidateMs <= prevMs
      ? new Date(prevMs + 1).toISOString()
      : new Date(candidateMs).toISOString();

  const ts = createTombstone({
    id: cleanId,
    deletedBy,
    version: nextVersion,
    deletedAt: effectiveIso,
  });
  if (!ts) return null;

  scopeMap[cleanId] = ts;
  safeSetItem(TOMBSTONE_STORAGE_KEY, { ...all, [cleanScope]: scopeMap }); // CLOUD_SYNCED_TOMBSTONES
  return ts;
}

/**
 * Merges incoming domain tombstones into localStorage without losing local deletions.
 */
export function mergeLocalTombstones(incoming = {}) {
  const merged = mergeDomainTombstones(readLocalTombstones(), incoming);
  safeSetItem(TOMBSTONE_STORAGE_KEY, merged); // CLOUD_SYNCED_TOMBSTONES
  return merged;
}

/**
 * Extracts only the tombstones relevant to a specific cloud sync domain.
 */
export function extractDomainTombstones(domainId, allTombstones = {}) {
  const src = isRecord(allTombstones) ? allTombstones : {};
  const pick = (scopes) => {
    const out = {};
    for (const scope of scopes) {
      const cleaned = mergeTombstones(src[scope], {});
      if (Object.keys(cleaned).length > 0) out[scope] = cleaned;
    }
    return out;
  };
  switch (domainId) {
    case "learning":
      return pick([TOMBSTONE_SCOPES.LEARN_PARTS, TOMBSTONE_SCOPES.LEARN_PART_GROUPS]);
    case "collections":
      return pick([TOMBSTONE_SCOPES.COLLECTIONS, TOMBSTONE_SCOPES.COLLECTION_AYATS]);
    case "preferences":
      return pick([
        TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS,
        TOMBSTONE_SCOPES.GLOBAL_WORD_RULES,
        TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES,
        TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS,
        TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES,
        TOMBSTONE_SCOPES.CONCORDANCE_LINKS,
        TOMBSTONE_SCOPES.SCHEDULED_REMINDERS,
        TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS,
        TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES,
        TOMBSTONE_SCOPES.REMINDERS_SNOOZE,
      ]);
    case "revision":
      return pick([TOMBSTONE_SCOPES.REVISION]);
    case "training":
      return pick([TOMBSTONE_SCOPES.TRAINING_PLANS]);
    default:
      return {};
  }
}

/**
 * Filters a map of `{ [id]: entry }` against a tombstone map for that scope.
 */
export function filterMapWithTombstones(map = {}, tombstones = {}) {
  const out = {};
  const src = isRecord(map) ? map : {};
  const tsMap = isRecord(tombstones) ? tombstones : {};
  for (const [key, value] of Object.entries(src)) {
    const ts = tsMap[key];
    if (ts && isDeletedByTombstone(isRecord(value) ? value : { value }, ts)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Filters an array of objects against a tombstone map using `keySelector`.
 */
export function filterArrayWithTombstones(list = [], tombstones = {}, keySelector) {
  if (!Array.isArray(list)) return [];
  const tsMap = isRecord(tombstones) ? tombstones : {};
  return list.filter((item) => {
    const key = keySelector(item);
    if (key == null) return true;
    const ts = tsMap[String(key)];
    if (!ts) return true;
    return !isDeletedByTombstone(item, ts);
  });
}
