import { safeGetItem, safeSetItem } from "./safeStorage.js";

export const SYNC_OPERATIONS_HISTORY_KEY = "quran_sync_operations_history";
export const SYNC_OPERATIONS_HISTORY_LIMIT = 200;

export function mergeSyncOperationHistory(...groups) {
  const eventsById = new Map();
  groups.flat().forEach((event) => {
    if (!event || typeof event !== "object" || !event.date) return;
    const id = String(event.id || [event.date, event.deviceId, event.operation].join(":"));
    eventsById.set(id, { ...event, id });
  });
  return [...eventsById.values()]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, SYNC_OPERATIONS_HISTORY_LIMIT);
}

export function readSyncOperationHistory() {
  const history = safeGetItem(SYNC_OPERATIONS_HISTORY_KEY, []);
  return Array.isArray(history) ? mergeSyncOperationHistory(history) : [];
}

export function saveSyncOperationHistory(events) {
  const merged = mergeSyncOperationHistory(readSyncOperationHistory(), events);
  safeSetItem(SYNC_OPERATIONS_HISTORY_KEY, merged);
  return merged;
}


export function getSyncOperationDeviceKey(event = {}) {
  return String(event.deviceId || event.deviceLabel || "unknown");
}

function getLocalDateKey(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function filterSyncOperationHistory(events, filters = {}) {
  const startDate = String(filters.startDate || "");
  const endDate = String(filters.endDate || "");
  const deviceId = String(filters.deviceId || "");
  const direction = String(filters.direction || "");
  const result = String(filters.result || "");

  if (startDate && endDate && startDate > endDate) return [];

  return (Array.isArray(events) ? events : []).filter((event) => {
    if (!event || typeof event !== "object") return false;

    if (startDate || endDate) {
      const eventDate = getLocalDateKey(event.date);
      if (!eventDate) return false;
      if (startDate && eventDate < startDate) return false;
      if (endDate && eventDate > endDate) return false;
    }

    if (deviceId && getSyncOperationDeviceKey(event) !== deviceId) return false;
    if (direction && String(event.direction || "—") !== direction) return false;

    const eventResult = ["success", "partial"].includes(String(event.result))
      ? String(event.result)
      : "error";
    if (result && eventResult !== result) return false;

    return true;
  });
}
