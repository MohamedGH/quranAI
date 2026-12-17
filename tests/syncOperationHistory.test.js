// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  mergeSyncOperationHistory,
  readSyncOperationHistory,
  saveSyncOperationHistory,
  SYNC_OPERATIONS_HISTORY_KEY,
} from "../src/utils/syncOperationHistory.js";

describe("QuranAI sync operation history", () => {
  beforeEach(() => localStorage.clear());

  it("orders merge and restore operations from newest to oldest", () => {
    const events = mergeSyncOperationHistory([
      { id: "merge-1", date: "2026-12-17T08:00:00.000Z", operation: "merge" },
      { id: "restore-1", date: "2026-12-17T09:00:00.000Z", operation: "restore" },
    ]);
    expect(events.map((event) => event.id)).toEqual(["restore-1", "merge-1"]);
  });

  it("deduplicates the same cloud event while preserving events from separate devices", () => {
    const local = [
      { id: "same", date: "2026-12-17T09:00:00.000Z", result: "success", deviceId: "device-a" },
      { id: "local", date: "2026-12-17T08:00:00.000Z", deviceId: "device-a" },
    ];
    const cloud = [
      { id: "same", date: "2026-12-17T09:00:00.000Z", result: "partial", deviceId: "device-a" },
      { id: "remote", date: "2026-12-17T07:00:00.000Z", deviceId: "device-b" },
    ];
    const events = mergeSyncOperationHistory(local, cloud);
    expect(events).toHaveLength(3);
    expect(events.find((event) => event.id === "same").result).toBe("partial");
    expect(events.map((event) => event.deviceId)).toContain("device-b");
  });

  it("persists local events across reads", () => {
    const event = {
      id: "restore-2",
      date: "2026-12-17T10:00:00.000Z",
      deviceId: "device-a",
      direction: "Cloud → Local",
      affectedCount: 12,
      result: "success",
    };
    saveSyncOperationHistory([event]);
    expect(readSyncOperationHistory()).toEqual([event]);
    expect(JSON.parse(localStorage.getItem(SYNC_OPERATIONS_HISTORY_KEY))).toEqual([event]);
  });

  it("keeps the newest 200 operations only", () => {
    const events = Array.from({ length: 205 }, (_, index) => ({
      id: "event-" + index,
      date: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    }));
    const result = mergeSyncOperationHistory(events);
    expect(result).toHaveLength(200);
    expect(result[0].id).toBe("event-204");
    expect(result.at(-1).id).toBe("event-5");
  });

  it("ignores malformed history entries", () => {
    expect(mergeSyncOperationHistory([null, {}, "bad", { id: "valid", date: "2026-12-17T10:00:00.000Z" }]))
      .toHaveLength(1);
  });
});
