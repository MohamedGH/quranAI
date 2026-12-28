// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { store, goalsActions } from "../src/store.js";
import { DATA_KEYS } from "../src/utils/syncUtils.js";
import { readSyncQueue } from "../src/utils/syncQueue.js";

const mockReadCloudDomains = vi.fn();
const mockMigrateLegacyToDomains = vi.fn();
const mockWriteDomainToCloud = vi.fn();
const mockWriteAllDomainsToCloud = vi.fn();
const mockSubscribeToCloudDomains = vi.fn();
let capturedRemoteCallback = null;
let mockUnsubscribe = vi.fn();

vi.mock("../src/firebase.js", () => ({
  firebaseAuth: { currentUser: { uid: "test-user-123456" } },
  firebaseDb: { __mock: true },
  firebaseConfig: { projectId: "demo-test" },
  isFirebaseConfigured: true,
}));

vi.mock("../src/utils/recordingsCloudSync.js", () => ({
  restoreMissingCloudRecordings: vi.fn().mockResolvedValue({
    ok: true,
    cancelled: false,
    remoteCount: 0,
    downloadedCount: 0,
    skippedCount: 0,
    failedCount: 0,
  }),
}));

vi.mock("../src/utils/cloudDomainSync.js", () => ({
  readCloudDomains: (...args) => mockReadCloudDomains(...args),
  migrateLegacyToDomains: (...args) => mockMigrateLegacyToDomains(...args),
  writeDomainToCloud: (...args) => mockWriteDomainToCloud(...args),
  writeAllDomainsToCloud: (...args) => mockWriteAllDomainsToCloud(...args),
  subscribeToCloudDomains: (args) => {
    capturedRemoteCallback = args.onRemoteDomainChange;
    mockUnsubscribe = vi.fn();
    mockSubscribeToCloudDomains(args);
    return mockUnsubscribe;
  },
}));

import { CloudSyncManager } from "../src/components/sync/CloudSyncManager.jsx";

describe("CloudSyncManager v2 reliability & concurrency", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    capturedRemoteCallback = null;
    mockMigrateLegacyToDomains.mockResolvedValue({ domainVersions: { goals: 1 }, learningShards: [], writtenDocs: 1 });
    mockWriteDomainToCloud.mockResolvedValue({ mergedData: {}, version: 2, bytesSent: 120, shardsWritten: ["goals"] });
    mockWriteAllDomainsToCloud.mockResolvedValue({ results: {}, totalBytesSent: 500 });
  });

  it("migrates legacy v1 cloud data losslessly and does NOT echo redundant writes back after hydration", async () => {
    mockReadCloudDomains.mockResolvedValue({
      exists: true,
      isLegacy: true,
      schemaVersion: 1,
      rootData: { [DATA_KEYS.GOALS]: 9 },
      domainDocs: {},
      assembledData: { [DATA_KEYS.GOALS]: 9 },
      domainVersions: {},
      hasUnrecognized: false,
      estimatedLegacyBytes: 100,
    });

    render(
      <Provider store={store}>
        <CloudSyncManager uid="test-user-123456" />
      </Provider>
    );

    await waitFor(() => {
      expect(mockMigrateLegacyToDomains).toHaveBeenCalledTimes(1);
    });
    expect(store.getState().goals.dailyAyats).toBe(9);
    expect(mockSubscribeToCloudDomains).toHaveBeenCalledTimes(1);
    expect(mockWriteAllDomainsToCloud).not.toHaveBeenCalled();
  });

  it("queues modifications arriving while a write is in flight and executes a follow-up write", async () => {
    let resolveFirstWrite;
    mockWriteDomainToCloud
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirstWrite = resolve; }))
      .mockResolvedValueOnce({ mergedData: {}, version: 3, bytesSent: 90, shardsWritten: ["goals"] });

    mockReadCloudDomains.mockResolvedValue({
      exists: true,
      isLegacy: false,
      schemaVersion: 2,
      rootData: { syncSchemaVersion: 2 },
      domainDocs: { goals: { version: 1, data: { [DATA_KEYS.GOALS]: 5 } } },
      assembledData: { [DATA_KEYS.GOALS]: 5 },
      domainVersions: { goals: 1 },
      hasUnrecognized: false,
      estimatedLegacyBytes: 50,
    });

    render(
      <Provider store={store}>
        <CloudSyncManager uid="test-user-123456" />
      </Provider>
    );

    await waitFor(() => {
      expect(mockSubscribeToCloudDomains).toHaveBeenCalledTimes(1);
    });

    // First local change triggers first in-flight write.
    await act(async () => {
      store.dispatch(goalsActions.setGoal({ key: "dailyAyats", value: 11 }));
      await new Promise((r) => setTimeout(r, 1700));
    });
    expect(mockWriteDomainToCloud).toHaveBeenCalledTimes(1);

    // Second change arrives WHILE the first write is still in flight!
    await act(async () => {
      store.dispatch(goalsActions.setGoal({ key: "dailyAyats", value: 14 }));
      await new Promise((r) => setTimeout(r, 1700));
    });

    // Complete first write -> manager MUST automatically drain the second queued write.
    await act(async () => {
      resolveFirstWrite({ mergedData: {}, version: 2, bytesSent: 90, shardsWritten: ["goals"] });
      await new Promise((r) => setTimeout(r, 250));
    });

    await waitFor(() => {
      expect(mockWriteDomainToCloud).toHaveBeenCalledTimes(2);
    });
    expect(readSyncQueue("test-user-123456")).toHaveLength(0);
  });

  it("applies real-time remote updates cleanly and unsubscribes on account switch/unmount", async () => {
    mockReadCloudDomains.mockResolvedValue({
      exists: true,
      isLegacy: false,
      schemaVersion: 2,
      rootData: { syncSchemaVersion: 2 },
      domainDocs: { goals: { version: 1, data: { [DATA_KEYS.GOALS]: 5 } } },
      assembledData: { [DATA_KEYS.GOALS]: 5 },
      domainVersions: { goals: 1 },
      hasUnrecognized: false,
      estimatedLegacyBytes: 50,
    });

    const { unmount } = render(
      <Provider store={store}>
        <CloudSyncManager uid="test-user-123456" />
      </Provider>
    );

    await waitFor(() => {
      expect(capturedRemoteCallback).toBeTypeOf("function");
    });

    await act(async () => {
      capturedRemoteCallback([
        {
          docId: "goals",
          domain: "goals",
          envelope: { version: 4, deviceId: "other-device", data: { [DATA_KEYS.GOALS]: 22 } },
        },
      ]);
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(store.getState().goals.dailyAyats).toBe(22);
    // Applying a remote update must NOT immediately trigger a write back to cloud.
    expect(mockWriteDomainToCloud).not.toHaveBeenCalled();

    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
