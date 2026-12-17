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
