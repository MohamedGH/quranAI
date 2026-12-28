// ─── Persistent Offline-Capable Cloud Sync Queue ─────────────────────────────
// Stores unsynced operations per authenticated uid in localStorage so pending
// writes survive tab reloads, app restarts, offline periods, and account switches.

import { safeGetItem, safeSetItem, safeRemoveItem } from "./safeStorage.js";
import { getDeviceId } from "./syncUtils.js";

export const SYNC_QUEUE_STORAGE_PREFIX = "quran_sync_queue_v1:";
export const SYNC_QUEUE_MAX_OPS = 50;
export const SYNC_QUEUE_DEFAULT_MAX_RETRIES = 12;

const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 5 * 60 * 1000; // 5 minutes

const TRANSIENT_ERROR_CODES = new Set([
  "unavailable",
  "deadline-exceeded",
  "resource-exhausted",
  "aborted",
  "internal",
  "unknown",
  "network",
  "cancelled",
  "storage/retry-limit-exceeded",
]);

const AUTH_ERROR_CODES = new Set([
  "permission-denied",
  "unauthenticated",
  "auth/network-request-failed",
  "auth/user-token-expired",
  "storage/unauthorized",
  "storage/unauthenticated",
]);

const PERMANENT_ERROR_CODES = new Set([
  "invalid-argument",
  "failed-precondition",
  "not-found",
  "out-of-range",
  "unimplemented",
  "data-loss",
  "payload-too-large",
  "document-too-large",
  "entity-too-large",
]);

export function getSyncQueueStorageKey(uid) {
  const safeUid = String(uid || "").trim();
  if (!safeUid) return null;
  return `${SYNC_QUEUE_STORAGE_PREFIX}${encodeURIComponent(safeUid)}`;
}

/**
 * Classifies a Firebase/network error to determine retry policy.
 * Auth/permission errors pause retries WITHOUT dropping pending operations.
 * Oversized payload errors are permanent so they never retry infinitely.
 */
export function classifySyncError(error) {
  const rawCode = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();

  if (AUTH_ERROR_CODES.has(rawCode) || rawCode.includes("permission-denied") || rawCode.includes("unauthenticated")) {
    return { kind: "auth-paused", retryable: false, permanent: false, code: rawCode || "permission-denied" };
  }
  if (
    PERMANENT_ERROR_CODES.has(rawCode) ||
    message.includes("exceeds the maximum allowed size") ||
    message.includes("maximum document size") ||
    message.includes("payload-too-large") ||
    message.includes("document-too-large")
  ) {
    return {
      kind: "permanent",
      retryable: false,
      permanent: true,
      code: PERMANENT_ERROR_CODES.has(rawCode) ? rawCode : "payload-too-large",
    };
  }
  if (
    TRANSIENT_ERROR_CODES.has(rawCode) ||
    message.includes("offline") ||
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("timeout")
  ) {
    return { kind: "transient", retryable: true, permanent: false, code: rawCode || "network" };
  }
  return { kind: "transient", retryable: true, permanent: false, code: rawCode || "unknown" };
}

/**
 * Exponential backoff with small deterministic jitter cap.
 */
export function computeRetryDelayMs(attempts = 1, jitterRatio = 0.15) {
  const exp = Math.min(Math.max(0, Number(attempts) - 1), 10);
  const raw = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, exp));
  const jitter = Math.round(raw * jitterRatio * Math.random());
  return Math.min(MAX_BACKOFF_MS, raw + jitter);
}

export function sanitizeErrorMessage(message) {
  return String(message || "")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[key]")
    .slice(0, 240);
}

export function readSyncQueue(uid) {
  const key = getSyncQueueStorageKey(uid);
  if (!key) return [];
  const raw = safeGetItem(key, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((op) => op && typeof op === "object" && typeof op.id === "string" && typeof op.domain === "string");
}

export function writeSyncQueue(uid, ops) {
  const key = getSyncQueueStorageKey(uid);
  if (!key) return [];
  const bounded = (Array.isArray(ops) ? ops : []).slice(0, SYNC_QUEUE_MAX_OPS);
  if (bounded.length === 0) {
    safeRemoveItem(key);
    return [];
  }
  safeSetItem(key, bounded); // LOCAL_ONLY_SYNC_QUEUE: per-device retry metadata, not user data.
  return bounded;
}

/**
 * Builds an idempotent queue operation identifier.
 */
export function buildSyncOperationId({ domain, mode = "diff", payloadHash = "0", deviceId = getDeviceId() }) {
  const devShort = String(deviceId || "dev").slice(-6);
  return `op_${devShort}_${domain}_${mode}_${payloadHash}`;
}

/**
 * Enqueues or coalesces a pending sync operation for `(uid, domain, mode)`.
 * Already-queued identical hashes remain idempotent without resetting backoff.
 */
export function enqueueSyncOperation(uid, {
  domain,
  mode = "diff",
  shardIds = [],
  reason = "local-change",
  payloadHash = "0",
  itemCount = 0,
  localVersion = 1,
  now = Date.now(),
} = {}) {
  if (!uid || !domain) return null;
  const deviceId = getDeviceId();
  const normalizedShards = Array.isArray(shardIds) ? [...new Set(shardIds.filter(Boolean))].sort() : [];
  const isoNow = new Date(now).toISOString();
  const ops = readSyncQueue(uid);

  // Coalesce with an existing pending op for the same domain & mode.
  const existingIndex = ops.findIndex((op) => op.domain === domain && op.mode === mode && !op.permanent);
  if (existingIndex >= 0) {
    const existing = ops[existingIndex];
    const mergedShards = [...new Set([...(existing.shardIds || []), ...normalizedShards])].sort();
    const contentChanged = existing.payloadHash !== payloadHash || mergedShards.length !== (existing.shardIds || []).length;
    const updated = {
      ...existing,
      id: contentChanged
        ? buildSyncOperationId({ domain, mode, payloadHash, deviceId })
        : existing.id,
      shardIds: mergedShards,
      reason: contentChanged ? reason : existing.reason,
      payloadHash,
      itemCount: Math.max(0, Number(itemCount) || 0),
      localVersion: Math.max(Number(existing.localVersion) || 1, Number(localVersion) || 1),
      updatedAt: isoNow,
      // New local edits allow immediate retry instead of waiting for old backoff.
      nextAttemptAt: contentChanged ? now : existing.nextAttemptAt,
      authPaused: contentChanged ? false : Boolean(existing.authPaused),
    };
    ops[existingIndex] = updated;
    writeSyncQueue(uid, ops);
    return updated;
  }

  const op = {
    id: buildSyncOperationId({ domain, mode, payloadHash, deviceId }),
    uid: String(uid),
    domain,
    mode,
    shardIds: normalizedShards,
    reason,
    payloadHash,
    itemCount: Math.max(0, Number(itemCount) || 0),
    localVersion: Math.max(1, Number(localVersion) || 1),
    attempts: 0,
    maxRetries: SYNC_QUEUE_DEFAULT_MAX_RETRIES,
    nextAttemptAt: now,
    createdAt: isoNow,
    updatedAt: isoNow,
    lastError: null,
    permanent: false,
    authPaused: false,
  };
  ops.push(op);
  writeSyncQueue(uid, ops);
  return op;
}

/**
 * Returns the next operation ready to execute now (skipping permanent & auth-paused ops).
 */
export function getNextDueSyncOperation(uid, now = Date.now()) {
  const ops = readSyncQueue(uid);
  const ready = ops
    .filter((op) => !op.permanent && !op.authPaused && (Number(op.nextAttemptAt) || 0) <= now)
    .sort((a, b) => {
      // Full migrations/restores run ahead of incremental diffs.
      if (a.mode !== b.mode) return a.mode === "full" ? -1 : 1;
      return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
    });
  return ready[0] || null;
}

/**
 * Returns the earliest timestamp when a retryable queued op becomes due.
 */
export function getNextRetryTimestamp(uid) {
  const ops = readSyncQueue(uid).filter((op) => !op.permanent && !op.authPaused);
  if (ops.length === 0) return null;
  return Math.min(...ops.map((op) => Number(op.nextAttemptAt) || 0));
}

/**
 * Returns the set of domains that currently have unsynced local operations.
 * Used by CloudSyncManager / PersistenceRepository so remote updates never
 * overwrite pending local changes.
 */
export function getPendingDomains(uid) {
  const domains = new Set();
  for (const op of readSyncQueue(uid)) {
    if (op.mode === "full") {
      domains.add("preferences");
      domains.add("learning");
      domains.add("collections");
      domains.add("goals");
      domains.add("activity");
      domains.add("revision");
      domains.add("training");
    } else if (op.domain) {
      domains.add(op.domain);
    }
  }
  return domains;
}

/**
 * Marks an operation as CONFIRMED synced to the cloud and removes it from the queue.
 * Only call this after the Firestore write/transaction promise has resolved!
 */
export function acknowledgeSyncOperation(uid, opId) {
  if (!uid || !opId) return readSyncQueue(uid);
  const remaining = readSyncQueue(uid).filter((op) => op.id !== opId);
  return writeSyncQueue(uid, remaining);
}

/**
 * Records a failed attempt on a queued operation without removing it.
 */
export function markSyncOperationFailed(uid, opId, error, now = Date.now()) {
  if (!uid || !opId) return null;
  const classification = classifySyncError(error);
  const ops = readSyncQueue(uid);
  const index = ops.findIndex((op) => op.id === opId);
  if (index < 0) return null;

  const op = ops[index];
  const attempts = (Number(op.attempts) || 0) + 1;
  const exhausted = attempts >= (Number(op.maxRetries) || SYNC_QUEUE_DEFAULT_MAX_RETRIES);
  const delayMs = classification.retryable && !exhausted ? computeRetryDelayMs(attempts) : 0;

  const updated = {
    ...op,
    attempts,
    updatedAt: new Date(now).toISOString(),
    nextAttemptAt: classification.retryable && !exhausted ? now + delayMs : now + MAX_BACKOFF_MS,
    permanent: Boolean(classification.permanent || exhausted),
    authPaused: classification.kind === "auth-paused",
    lastError: {
      kind: classification.kind,
      code: classification.code,
      message: sanitizeErrorMessage(error?.message || String(error)),
      at: new Date(now).toISOString(),
    },
  };
  ops[index] = updated;
  writeSyncQueue(uid, ops);
  return { op: updated, classification, delayMs };
}

/**
 * Unpauses operations held due to auth/permission errors after fresh sign-in or token refresh.
 */
export function resumeAuthPausedOperations(uid, now = Date.now()) {
  const ops = readSyncQueue(uid);
  let changed = false;
  const updated = ops.map((op) => {
    if (!op.authPaused) return op;
    changed = true;
    return { ...op, authPaused: false, nextAttemptAt: now };
  });
  if (changed) writeSyncQueue(uid, updated);
  return updated;
}

export function getSyncQueueSummary(uid) {
  const ops = readSyncQueue(uid);
  return {
    total: ops.length,
    retryable: ops.filter((op) => !op.permanent && !op.authPaused).length,
    authPaused: ops.filter((op) => op.authPaused).length,
    permanent: ops.filter((op) => op.permanent).length,
    domains: [...new Set(ops.map((op) => op.domain))],
  };
}
