// @vitest-environment jsdom
import React from "react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { store, goalsActions, quizActions, glossaryActions } from "../src/store.js";
import { DATA_KEYS, QURAN_PREFERENCE_STORAGE_KEYS } from "../src/utils/syncUtils.js";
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

  it("subscribes before initial read resolves, buffers updates arriving during init, and merges idempotently without echo writes", async () => {
    const callOrder = [];
    let resolveInitialRead;
    mockReadCloudDomains.mockImplementation(() => {
      callOrder.push("readStart");
      return new Promise((resolve) => {
        resolveInitialRead = resolve;
      });
    });
    mockSubscribeToCloudDomains.mockImplementation(() => {
      callOrder.push("subscribe");
    });

    const { unmount } = render(
      <Provider store={store}>
        <CloudSyncManager uid="test-user-123456" />
      </Provider>
    );

    await waitFor(() => {
      expect(capturedRemoteCallback).toBeTypeOf("function");
      expect(mockReadCloudDomains).toHaveBeenCalledTimes(1);
    });

    // Listener must be attached BEFORE the initial read resolves.
    expect(callOrder[0]).toBe("subscribe");
    expect(callOrder[1]).toBe("readStart");

    // Simulate a remote update arriving WHILE readCloudDomains is still in flight.
    await act(async () => {
      capturedRemoteCallback([
        {
          docId: "goals",
          domain: "goals",
          envelope: { version: 3, deviceId: "other-device", data: { [DATA_KEYS.GOALS]: 31 } },
        },
      ]);
    });

    // Now resolve the initial read with older version 1.
    await act(async () => {
      resolveInitialRead({
        exists: true,
        isLegacy: false,
        schemaVersion: 2,
        rootData: { syncSchemaVersion: 2 },
        domainDocs: { goals: { version: 1, data: { [DATA_KEYS.GOALS]: 4 } } },
        assembledData: { [DATA_KEYS.GOALS]: 4 },
        domainVersions: { goals: 1 },
        hasUnrecognized: false,
        estimatedLegacyBytes: 50,
      });
      await new Promise((r) => setTimeout(r, 80));
    });

    // Buffered newer remote update (31, v3) must win over stale initial read (4, v1).
    expect(store.getState().goals.dailyAyats).toBe(31);
    expect(mockWriteDomainToCloud).not.toHaveBeenCalled();

    // Replaying the exact same snapshot must be idempotent with zero echo writes.
    await act(async () => {
      capturedRemoteCallback([
        {
          docId: "goals",
          domain: "goals",
          envelope: { version: 3, deviceId: "other-device", data: { [DATA_KEYS.GOALS]: 31 } },
        },
      ]);
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(store.getState().goals.dailyAyats).toBe(31);
    expect(mockWriteDomainToCloud).not.toHaveBeenCalled();

    unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
  it("restores quiz and glossary preferences from cloud and syncs subsequent local changes", async () => {
    const cloudOptions = {
      schemaVersion: 1,
      ui: {},
      player: {},
      quran: {
        quizSavedMistakes: [{ sn: 2, ayatNum: 255, qId: "remote-q", timestamp: "2026-12-20T10:00:00.000Z" }],
        quizAnswerMode: "free",
        quizHaptic: false,
        quizArabicFontSize: "lg",
        quizShowTajweed: false,
        glossaryCategory: "roots",
        glossaryRecent: ["term-remote"],
      },
    };
    const initialEnableTimestamps = store.getState().ui.enableTimestamps;
    mockReadCloudDomains.mockResolvedValue({
      exists: true,
      isLegacy: false,
      schemaVersion: 2,
      rootData: { syncSchemaVersion: 2 },
      domainDocs: { preferences: { version: 1, data: { [DATA_KEYS.OPTIONS]: cloudOptions } } },
      assembledData: { [DATA_KEYS.OPTIONS]: cloudOptions },
      domainVersions: { preferences: 1 },
      hasUnrecognized: false,
      estimatedLegacyBytes: 100,
    });

    render(
      <Provider store={store}>
        <CloudSyncManager uid="test-user-123456" />
      </Provider>
    );

    await waitFor(() => {
      expect(store.getState().quiz.answerMode).toBe("free");
      expect(store.getState().quiz.hapticFeedback).toBe(false);
      expect(store.getState().quiz.arabicFontSize).toBe("lg");
      expect(store.getState().quiz.showTajweedInQuiz).toBe(false);
      expect(store.getState().quiz.mistakes[0]?.qId).toBe("remote-q");
      expect(store.getState().glossary.category).toBe("roots");
      expect(store.getState().glossary.recentTermIds).toEqual(["term-remote"]);
      expect(store.getState().ui.enableTimestamps).toBe(initialEnableTimestamps);
    });
    expect(mockWriteDomainToCloud).not.toHaveBeenCalled();

    await act(async () => {
      store.dispatch(quizActions.recordQuizAnswer({
        isCorrect: false,
        sn: 2,
        ayatNum: 256,
        qId: "local-q",
        type: "missing-word",
        question: "Question",
        answer: "Answer",
        userAnswer: "Wrong",
      }));
      store.dispatch(glossaryActions.setCategory("tafsir"));
      store.dispatch(glossaryActions.setActiveTermId("term-local"));
      await new Promise((resolve) => setTimeout(resolve, 1750));
    });

    await waitFor(() => {
      expect(mockWriteDomainToCloud).toHaveBeenCalledWith(expect.objectContaining({ domainId: "preferences" }));
    });
    const preferencesWrite = mockWriteDomainToCloud.mock.calls
      .map(([args]) => args)
      .find((args) => args.domainId === "preferences");
    expect(preferencesWrite.data[DATA_KEYS.OPTIONS].quran).toMatchObject({
      quizAnswerMode: "free",
      quizHaptic: false,
      quizArabicFontSize: "lg",
      quizShowTajweed: false,
      glossaryCategory: "tafsir",
      glossaryRecent: ["term-local", "term-remote"],
    });
    expect(preferencesWrite.data[DATA_KEYS.OPTIONS].quran.quizSavedMistakes.map((entry) => entry.qId)).toContain("local-q");
  });

  it("writes local dismissed-inline-hint changes after the preferences update event", async () => {
    mockReadCloudDomains.mockResolvedValue({
      exists: true,
      isLegacy: false,
      schemaVersion: 2,
      rootData: { syncSchemaVersion: 2 },
      domainDocs: {},
      assembledData: {},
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
      expect(mockSubscribeToCloudDomains).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      localStorage.setItem(
        QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints,
        JSON.stringify({ "hint-dismissed-on-this-device": true })
      );
      window.dispatchEvent(new Event("quran:preferences-updated"));
      await new Promise((resolve) => setTimeout(resolve, 1300));
    });

    await waitFor(() => {
      expect(mockWriteDomainToCloud).toHaveBeenCalledWith(
        expect.objectContaining({ domainId: "preferences" })
      );
    });

    const preferencesWrite = mockWriteDomainToCloud.mock.calls
      .map(([args]) => args)
      .find((args) => args.domainId === "preferences");
    expect(preferencesWrite.data[DATA_KEYS.OPTIONS].quran.dismissedInlineHints).toEqual({
      "hint-dismissed-on-this-device": true,
    });
  });
});
