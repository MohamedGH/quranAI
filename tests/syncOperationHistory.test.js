// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  mergeSyncOperationHistory,
  readSyncOperationHistory,
  saveSyncOperationHistory,
  filterSyncOperationHistory,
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

  it("filters history by an inclusive date range", async () => {
    const events = [
      { id: "before", date: "2026-12-16T12:00:00.000Z" },
      { id: "start", date: "2026-12-17T00:00:00.000Z" },
      { id: "end", date: "2026-12-18T23:59:59.000Z" },
      { id: "after", date: "2026-12-19T12:00:00.000Z" },
    ];
    expect(filterSyncOperationHistory(events, { startDate: "2026-12-17", endDate: "2026-12-18" })
      .map((event) => event.id)).toEqual(["start", "end"]);
  });

  it("combines device, direction and result filters", async () => {
    const { filterSyncOperationHistory } = await import("../src/utils/syncOperationHistory.js");
    const events = [
      { id: "match", date: "2026-12-17T12:00:00.000Z", deviceId: "device-a", direction: "Local ↔ Cloud (fusion)", result: "success" },
      { id: "device", date: "2026-12-17T12:00:00.000Z", deviceId: "device-b", direction: "Local ↔ Cloud (fusion)", result: "success" },
      { id: "direction", date: "2026-12-17T12:00:00.000Z", deviceId: "device-a", direction: "Cloud → Local (remplacement)", result: "success" },
      { id: "result", date: "2026-12-17T12:00:00.000Z", deviceId: "device-a", direction: "Local ↔ Cloud (fusion)", result: "partial" },
    ];
    expect(filterSyncOperationHistory(events, {
      deviceId: "device-a",
      direction: "Local ↔ Cloud (fusion)",
      result: "success",
    }).map((event) => event.id)).toEqual(["match"]);
  });

  it("uses the device label when an old operation has no device identifier", async () => {
    const { filterSyncOperationHistory } = await import("../src/utils/syncOperationHistory.js");
    const events = [
      { id: "legacy", date: "2026-12-17T12:00:00.000Z", deviceLabel: "Windows · Chrome" },
    ];
    expect(filterSyncOperationHistory(events, { deviceId: "Windows · Chrome" })).toEqual(events);
  });

  it("ignores malformed history entries", () => {
    expect(mergeSyncOperationHistory([null, {}, "bad", { id: "valid", date: "2026-12-17T10:00:00.000Z" }]))
      .toHaveLength(1);
  });
});
