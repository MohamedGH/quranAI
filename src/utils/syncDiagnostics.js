// ─── Structured PII-Free Sync Observability & Diagnostics ────────────────────

import { addSyncLog } from "./syncUtils.js";
import { sanitizeErrorMessage } from "./syncQueue.js";

const SYNC_PREFIX = "[QuranAI][SYNC]";

const MAX_DIAGNOSTIC_EVENTS = 100;
export const syncDiagnosticEvents = [];

const redactUid = (uid) => (uid ? String(uid).slice(-6) : "");

const sanitizeDetails = (details = {}) => {
  const out = {};
  for (const [key, value] of Object.entries(details || {})) {
    // Never log emails, tokens, auth headers, raw Quran text, or full UIDs.
    if (/email|token|secret|password|authHeader|rawText|ayatText/i.test(key)) continue;
    if (key === "uid") {
      out.uidSuffix = redactUid(value);
      continue;
    }
    if (typeof value === "string") {
      out[key] = sanitizeErrorMessage(value);
    } else {
      out[key] = value;
    }
  }
  return out;
};

/**
 * Logs a structured sync lifecycle event to console and SyncConsole without leaking PII.
 */
export function logSyncDiagnostic(level, event, details = {}) {
  const safeDetails = sanitizeDetails(details);
  const payload = {
    event,
    at: new Date().toISOString(),
    ...safeDetails,
  };

  syncDiagnosticEvents.unshift(payload);
  if (syncDiagnosticEvents.length > MAX_DIAGNOSTIC_EVENTS) {
    syncDiagnosticEvents.length = MAX_DIAGNOSTIC_EVENTS;
  }

  const consoleFn = typeof console?.[level] === "function" ? console[level] : console?.info;
  try {
    consoleFn?.(`${SYNC_PREFIX} ${JSON.stringify(payload)}`);
  } catch {
    // Ignore console serialization failures.
  }

  const consoleType =
    level === "error"
      ? "error"
      : event.includes("write-success") || event.includes("migrated")
        ? "save"
        : event.includes("read-success") || event.includes("hydrated") || event.includes("remote-update")
          ? "restore"
          : event.includes("skip") || event.includes("paused")
            ? "skip"
            : "info";

  const summaryParts = [event];
  if (safeDetails.domain) summaryParts.push(`domain=${safeDetails.domain}`);
  if (safeDetails.itemCount != null) summaryParts.push(`items=${safeDetails.itemCount}`);
  if (safeDetails.pendingCount != null) summaryParts.push(`pending=${safeDetails.pendingCount}`);
  if (safeDetails.attempts != null) summaryParts.push(`try=${safeDetails.attempts}`);
  if (safeDetails.errorCode) summaryParts.push(`err=${safeDetails.errorCode}`);

  if (typeof window !== "undefined") {
    addSyncLog(consoleType, summaryParts.join(" · "));
  }
  return payload;
}

/**
 * Builds a complete telemetry record for a single sync operation.
 */
export function recordSyncOperationTelemetry({
  opId,
  domain,
  itemCount = 0,
  localVersion = null,
  cloudVersion = null,
  startedAt,
  finishedAt = new Date().toISOString(),
  result,
  attempts = 1,
  error = null,
  pendingCount = 0,
  mode = "diff",
  bytesSent = null,
}) {
  const durationMs =
    startedAt && finishedAt
      ? Math.max(0, new Date(finishedAt).getTime() - new Date(startedAt).getTime())
      : null;
  const level = result === "error" ? "error" : result === "partial" || result === "paused" ? "warn" : "info";
  return logSyncDiagnostic(level, `op-${result}`, {
    opId,
    domain,
    mode,
    itemCount,
    localVersion,
    cloudVersion,
    startedAt,
    finishedAt,
    durationMs,
    result,
    attempts,
    ...(error ? { errorCode: error?.code || "unknown", errorMessage: sanitizeErrorMessage(error?.message || String(error)) } : {}),
    pendingCount,
    ...(bytesSent != null ? { bytesSent } : {}),
  });
}
