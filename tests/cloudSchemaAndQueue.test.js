// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { DATA_KEYS, mergeLearnData } from "../src/utils/syncUtils.js";
import { PersistenceRepository, mergeRevisionMastery } from "../src/utils/persistenceRepository.js";
import {
  SYNC_SCHEMA_VERSION,
  getLearningShardIdForKey,
  splitLearnDataByShard,
  mergeLearningShards,
  assembleLegacyCompatibleData,
  computeDomainFingerprints,
  detectChangedDomains,
  resolveDomainConflict,
  areSyncValuesEqual,
  estimateByteSize,
  MAX_LEGACY_ROOT_BYTES,
} from "../src/utils/cloudSchema.js";
import {
  enqueueSyncOperation,
  getSyncQueueStorageKey,
  readSyncQueue,
  getNextDueSyncOperation,
  getPendingDomains,
  acknowledgeSyncOperation,
  markSyncOperationFailed,
  resumeAuthPausedOperations,
  classifySyncError,
  sanitizeErrorMessage,
} from "../src/utils/syncQueue.js";
import {
  logSyncDiagnostic,
  recordSyncOperationTelemetry,
  syncDiagnosticEvents,
} from "../src/utils/syncDiagnostics.js";

describe("v2 cloud domain schema & sharding (Point 7)", () => {
  it("maps ayat keys to deterministic bounded per-surah learning shards", () => {
    expect(getLearningShardIdForKey("1:1")).toBe("learning_s_001");
    expect(getLearningShardIdForKey("2:255")).toBe("learning_s_002");
    expect(getLearningShardIdForKey("114:6")).toBe("learning_s_114");
    expect(getLearningShardIdForKey("invalid")).toBe("learning_s_other");
  });

  it("splits learnData by surah and reassembles shards without data loss", () => {
    const learn = {
      "1:1": { learned: true, updatedAt: "2026-12-20T00:00:00.000Z" },
      "2:255": {
        partGroups: [{ id: "g1", name: "Trône" }],
        parts: [{ id: "p1", name: "Début", wordIndices: [0, 1] }],
        updatedAt: "2026-12-21T00:00:00.000Z",
      },
      "2:256": { readCount: 3, updatedAt: "2026-12-22T00:00:00.000Z" },
    };

    const shards = splitLearnDataByShard(learn);
    expect(Object.keys(shards).sort()).toEqual(["learning_s_001", "learning_s_002"]);
    expect(Object.keys(shards.learning_s_002).sort()).toEqual(["2:255", "2:256"]);

    const reassembled = mergeLearningShards(Object.values(shards));
    expect(reassembled["1:1"].learned).toBe(true);
    expect(reassembled["2:255"].partGroups[0].name).toBe("Trône");
    expect(reassembled["2:256"].readCount).toBe(3);
  });

  it("assembles legacy v1 root fields AND v2 domain docs losslessly", () => {
    const rootData = {
      syncSchemaVersion: SYNC_SCHEMA_VERSION,
      updatedAt: "2026-12-25T10:00:00.000Z",
      [DATA_KEYS.LEARN]: {
        "1:1": {
          partGroups: [{ id: "g-legacy", name: "Ancien groupe" }],
          parts: [{ id: "p-legacy", name: "Ancienne partie", wordIndices: [0] }],
          updatedAt: "2026-12-20T00:00:00.000Z",
        },
      },
      [DATA_KEYS.GOALS]: 7,
      [DATA_KEYS.COLLECTIONS]: [{ id: "c-legacy", name: "Legacy Col", ayats: [{ surahNum: 1, ayatNum: 1 }] }],
    };
    const domainDocs = {
      learning_s_001: {
        version: 2,
        data: {
          "1:1": {
            partGroups: [{ id: "g-v2", name: "Nouveau groupe" }],
            parts: [{ id: "p-v2", name: "Nouvelle partie", wordIndices: [1, 2] }],
            updatedAt: "2026-12-26T00:00:00.000Z",
          },
        },
      },
      learning_s_002: {
        version: 1,
        data: { "2:255": { learned: true, updatedAt: "2026-12-26T00:00:00.000Z" } },
      },
      collections: {
        version: 3,
        data: [{ id: "c-v2", name: "V2 Col", ayats: [{ surahNum: 2, ayatNum: 255 }] }],
      },
      goals: {
        version: 2,
        data: { [DATA_KEYS.GOALS]: 12, [DATA_KEYS.GOAL_DAILY_PARTS]: 4 },
      },
    };

    const { assembled, domainVersions } = assembleLegacyCompatibleData({ rootData, domainDocs });
    // Both legacy and v2 parts & groups are preserved!
    expect(assembled[DATA_KEYS.LEARN]["1:1"].partGroups.map((g) => g.id).sort()).toEqual(["g-legacy", "g-v2"]);
    expect(assembled[DATA_KEYS.LEARN]["1:1"].parts.map((p) => p.id).sort()).toEqual(["p-legacy", "p-v2"]);
    expect(assembled[DATA_KEYS.LEARN]["2:255"].learned).toBe(true);
    expect(assembled[DATA_KEYS.COLLECTIONS].map((c) => c.id).sort()).toEqual(["c-legacy", "c-v2"]);
    expect(assembled[DATA_KEYS.GOALS]).toBe(12);
    expect(assembled[DATA_KEYS.GOAL_DAILY_PARTS]).toBe(4);
    expect(domainVersions.learning).toBe(2);
    expect(domainVersions.collections).toBe(3);
  });

  it("compares cloud payloads canonically without treating different values as equal", () => {
    expect(areSyncValuesEqual(
      { learned: true, readCount: 2, nested: { a: 1, b: "ar" } },
      { nested: { b: "ar", a: 1 }, readCount: 2, learned: true }
    )).toBe(true);
    expect(areSyncValuesEqual({ learned: true }, { learned: 1 })).toBe(false);
    expect(areSyncValuesEqual({ value: "ar" }, { value: "ar " })).toBe(false);
    expect(areSyncValuesEqual({ value: undefined }, {})).toBe(true);
    expect(areSyncValuesEqual([1, "ar", { enabled: false }], [1, "ar", { enabled: false }])).toBe(true);
    expect(areSyncValuesEqual([1, 2], [2, 1])).toBe(false);
  });

  it("estimates UTF-8 payload byte sizes safely below Firestore 1 MiB ceiling", () => {
    const smallSize = estimateByteSize({ hello: "سلام" });
    expect(smallSize).toBeGreaterThan(10);
    expect(smallSize).toBeLessThan(MAX_LEGACY_ROOT_BYTES);
  });
});

describe("differential change tracker", () => {
  const basePayload = {
    [DATA_KEYS.OPTIONS]: { schemaVersion: 1, ui: { ayatFontSize: 28 }, player: {}, quran: {} },
    [DATA_KEYS.LEARN]: {
      "1:1": { learned: true, readCount: 2 },
      "2:255": { learned: false, readCount: 1 },
    },
    [DATA_KEYS.COLLECTIONS]: [{ id: "c1", name: "Favoris", ayats: [] }],
    [DATA_KEYS.GOALS]: 5,
    [DATA_KEYS.ACTIVITY]: { "2026-12-27": { ayatsRead: 4 } },
    [DATA_KEYS.REVISION]: { "1:1": { correct: 2, total: 3 } },
  };

  it("reports only preferences when a UI preference changes", () => {
    const prev = computeDomainFingerprints(basePayload);
    const next = computeDomainFingerprints({
      ...basePayload,
      [DATA_KEYS.OPTIONS]: { schemaVersion: 1, ui: { ayatFontSize: 34 }, player: {}, quran: {} },
    });
    expect(detectChangedDomains(prev, next)).toEqual({
      changedDomains: ["preferences"],
      changedLearningShards: [],
    });
  });

  it("reports only learning and the modified surah shard when one ayat changes", () => {
    const prev = computeDomainFingerprints(basePayload);
    const next = computeDomainFingerprints({
      ...basePayload,
      [DATA_KEYS.LEARN]: {
        ...basePayload[DATA_KEYS.LEARN],
        "2:255": { learned: true, readCount: 2 },
      },
    });
    expect(detectChangedDomains(prev, next)).toEqual({
      changedDomains: ["learning"],
      changedLearningShards: ["learning_s_002"],
    });
  });

  it("reports zero changes for identical snapshots (no redundant writes)", () => {
    const fp = computeDomainFingerprints(basePayload);
    expect(detectChangedDomains(fp, fp)).toEqual({
      changedDomains: [],
      changedLearningShards: [],
    });
  });
});

describe("domain-specific conflict resolution", () => {
  beforeEach(() => localStorage.clear());

  it("merges concurrent partGroups without dropping either device's group", () => {
    const local = {
      "2:255": {
        updatedAt: "2026-12-27T10:00:00.000Z",
        partGroups: [{ id: "g-local", name: "Local", color: "#111111" }],
        parts: [{ id: "p-local", name: "PL", wordIndices: [0] }],
      },
    };
    const remote = {
      "2:255": {
        updatedAt: "2026-12-27T11:00:00.000Z",
        partGroups: [{ id: "g-remote", name: "Remote", color: "#222222" }],
        parts: [{ id: "p-remote", name: "PR", wordIndices: [1] }],
      },
    };
    const merged = mergeLearnData(local, remote);
    expect(merged["2:255"].partGroups.map((g) => g.id).sort()).toEqual(["g-local", "g-remote"]);
    expect(merged["2:255"].parts.map((p) => p.id).sort()).toEqual(["p-local", "p-remote"]);
  });

  it("keeps newer metadata in mergeRevisionMastery while preserving monotonic counters", () => {
    const merged = mergeRevisionMastery(
      { "1:1": { correct: 5, total: 8, ease: 2.6, updatedAt: "2026-12-27T12:00:00.000Z" } },
      { "1:1": { correct: 6, total: 7, ease: 2.1, updatedAt: "2026-12-27T09:00:00.000Z" } }
    );
    expect(merged["1:1"].ease).toBe(2.6);
    expect(merged["1:1"].correct).toBe(6);
    expect(merged["1:1"].total).toBe(8);
  });

  it("preserves unsynced local goals and preferences during remote merge", () => {
    PersistenceRepository.setLocal(DATA_KEYS.GOALS, 15);
    PersistenceRepository.setLocal(DATA_KEYS.OPTIONS, {
      schemaVersion: 1,
      ui: { ayatFontSize: 40 },
      player: {},
      quran: {},
    });

    PersistenceRepository.mergeCloudData(
      {
        [DATA_KEYS.GOALS]: 3,
        [DATA_KEYS.OPTIONS]: { schemaVersion: 1, ui: { ayatFontSize: 20 }, player: {}, quran: {} },
        [DATA_KEYS.ACTIVITY]: { "2026-12-27": { ayatsRead: 5 } },
      },
      { pendingDomains: new Set(["goals", "preferences"]) }
    );

    expect(PersistenceRepository.getLocal(DATA_KEYS.GOALS)).toBe(15);
    expect(PersistenceRepository.getLocal(DATA_KEYS.OPTIONS).ui.ayatFontSize).toBe(40);
    expect(PersistenceRepository.getLocal(DATA_KEYS.ACTIVITY)["2026-12-27"].ayatsRead).toBe(5);
  });

  it("never drops numeric goals when remote sends null", () => {
    const res = resolveDomainConflict(
      "goals",
      { data: { [DATA_KEYS.GOALS]: 9 }, version: 1, updatedAt: "2026-12-26T00:00:00.000Z" },
      { data: { [DATA_KEYS.GOALS]: null }, version: 2, updatedAt: "2026-12-27T00:00:00.000Z" },
      { localPending: false }
    );
    expect(res.data[DATA_KEYS.GOALS]).toBe(9);
  });

  it("merges concurrent global word rules & phrase patterns in preferences", () => {
    const res = resolveDomainConflict(
      "preferences",
      {
        data: {
          [DATA_KEYS.OPTIONS]: {
            quran: {
              globalWordRules: [{ id: "r1", value: "حمد" }],
              globalWordTypes: [{ id: "wt-1", name: "Sujet", color: "#5bc8f5", words: ["الله"] }],
              globalWordColors: { "الله": "#fff" },
            },
          },
        },
        version: 2,
        updatedAt: "2026-12-27T10:00:00.000Z",
      },
      {
        data: {
          [DATA_KEYS.OPTIONS]: {
            quran: {
              globalWordRules: [{ id: "r2", value: "رحم" }],
              globalWordTypes: [{ id: "wt-2", name: "Verbe", color: "#6fcf9a", words: ["قال"] }],
              globalWordColors: { "رب": "#0f0" },
            },
          },
        },
        version: 3,
        updatedAt: "2026-12-27T11:00:00.000Z",
      }
    );
    expect(res.data[DATA_KEYS.OPTIONS].quran.globalWordRules.map((r) => r.id).sort()).toEqual(["r1", "r2"]);
    expect(res.data[DATA_KEYS.OPTIONS].quran.globalWordTypes.map((t) => t.id).sort()).toEqual(["wt-1", "wt-2"]);
    expect(res.data[DATA_KEYS.OPTIONS].quran.globalWordColors).toEqual({ "الله": "#fff", "رب": "#0f0" });
  });

  it("unions dismissed inline hints when two devices update cloud preferences", () => {
    const merged = resolveDomainConflict(
      "preferences",
      {
        data: {
          [DATA_KEYS.OPTIONS]: {
            schemaVersion: 1,
            ui: {},
            player: {},
            quran: { dismissedInlineHints: { "hint-device-a": true } },
          },
        },
        version: 4,
      },
      {
        data: {
          [DATA_KEYS.OPTIONS]: {
            schemaVersion: 1,
            ui: {},
            player: {},
            quran: { dismissedInlineHints: { "hint-device-b": true } },
          },
        },
        version: 5,
      }
    );

    expect(merged.data[DATA_KEYS.OPTIONS].quran.dismissedInlineHints).toEqual({
      "hint-device-a": true,
      "hint-device-b": true,
    });
  });
});

describe("persistent offline sync queue", () => {
  beforeEach(() => localStorage.clear());

  it("persists queued ops across reloads and isolates queues by account uid", () => {
    enqueueSyncOperation("user-a", {
      domain: "learning",
      shardIds: ["learning_s_002"],
      payloadHash: "abc1",
      itemCount: 3,
      now: 1000,
    });
    enqueueSyncOperation("user-b", {
      domain: "goals",
      payloadHash: "xyz9",
      itemCount: 1,
      now: 1000,
    });

    const userAQueueKey = getSyncQueueStorageKey("user-a");
    const userBQueueKey = getSyncQueueStorageKey("user-b");
    expect(userAQueueKey).toBe("quran_sync_queue_v1:user-a");
    expect(userBQueueKey).toBe("quran_sync_queue_v1:user-b");
    expect(JSON.parse(localStorage.getItem(userAQueueKey))).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(userBQueueKey))).toHaveLength(1);
    expect(readSyncQueue("user-a")).toHaveLength(1);
    expect(readSyncQueue("user-b")).toHaveLength(1);
    expect(getPendingDomains("user-a").has("learning")).toBe(true);
    expect(getPendingDomains("user-a").has("goals")).toBe(false);
    expect(getPendingDomains("user-b").has("goals")).toBe(true);
  });

  it("coalesces rapid edits for the same domain and merges shardIds idempotently", () => {
    enqueueSyncOperation("user-a", {
      domain: "learning",
      shardIds: ["learning_s_001"],
      payloadHash: "h1",
      itemCount: 1,
      now: 1000,
    });
    enqueueSyncOperation("user-a", {
      domain: "learning",
      shardIds: ["learning_s_002"],
      payloadHash: "h2",
      itemCount: 2,
      now: 1200,
    });
    const queue = readSyncQueue("user-a");
    expect(queue).toHaveLength(1);
    expect(queue[0].shardIds).toEqual(["learning_s_001", "learning_s_002"]);
    expect(queue[0].itemCount).toBe(2);
  });

  it("keeps operations on transient errors with backoff and removes ONLY on ack", () => {
    const op = enqueueSyncOperation("user-a", {
      domain: "preferences",
      payloadHash: "p1",
      now: 1000,
    });

    const failure = markSyncOperationFailed(
      "user-a",
      op.id,
      { code: "unavailable", message: "offline" },
      1000
    );
    expect(failure.classification.kind).toBe("transient");
    expect(failure.delayMs).toBeGreaterThanOrEqual(1000);
    expect(readSyncQueue("user-a")).toHaveLength(1);
    expect(getNextDueSyncOperation("user-a", 1000)).toBeNull();
    expect(getNextDueSyncOperation("user-a", 1000 + failure.delayMs + 10)?.id).toBe(op.id);

    acknowledgeSyncOperation("user-a", op.id);
    expect(readSyncQueue("user-a")).toHaveLength(0);
  });

  it("pauses on permission/auth errors without losing ops and resumes after auth recovery", () => {
    const op = enqueueSyncOperation("user-a", { domain: "collections", payloadHash: "c1", now: 1000 });
    const failure = markSyncOperationFailed("user-a", op.id, { code: "permission-denied", message: "denied" }, 1000);
    expect(failure.classification.kind).toBe("auth-paused");
    expect(failure.op.permanent).toBe(false);
    expect(readSyncQueue("user-a")).toHaveLength(1);
    expect(getNextDueSyncOperation("user-a", 999999)).toBeNull();

    resumeAuthPausedOperations("user-a", 5000);
    expect(getNextDueSyncOperation("user-a", 5000)?.id).toBe(op.id);
  });

  it("marks permanent schema errors without infinite retries", () => {
    expect(classifySyncError({ code: "invalid-argument" }).permanent).toBe(true);
    const op = enqueueSyncOperation("user-a", { domain: "goals", payloadHash: "bad", now: 1000 });
    const failure = markSyncOperationFailed("user-a", op.id, { code: "invalid-argument", message: "bad payload" }, 1000);
    expect(failure.op.permanent).toBe(true);
    expect(getNextDueSyncOperation("user-a", 99999999)).toBeNull();
  });
});

describe("PII-free sync diagnostics", () => {
  beforeEach(() => {
    syncDiagnosticEvents.length = 0;
  });

  it("redacts emails, bearer tokens, API keys, and full UIDs from logs", () => {
    const raw = "Bearer eyJhbGciOiJIUzI1NiJ9.abc user@example.com AIzaSy1234567890abcdefghij";
    const safe = sanitizeErrorMessage(raw);
    expect(safe).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(safe).not.toContain("user@example.com");
    expect(safe).not.toContain("AIzaSy1234567890");

    const entry = logSyncDiagnostic("info", "test-event", {
      uid: "super-long-secret-uid-123456",
      email: "hidden@example.com",
      token: "secret-token",
      domain: "learning",
      itemCount: 4,
    });
    expect(entry.uid).toBeUndefined();
    expect(entry.uidSuffix).toBe("123456");
    expect(entry.email).toBeUndefined();
    expect(entry.token).toBeUndefined();

    const opLog = recordSyncOperationTelemetry({
      opId: "op-1",
      domain: "preferences",
      itemCount: 5,
      localVersion: 2,
      cloudVersion: 3,
      startedAt: "2026-12-27T10:00:00.000Z",
      finishedAt: "2026-12-27T10:00:00.250Z",
      result: "success",
      attempts: 1,
      pendingCount: 0,
      bytesSent: 512,
    });
    expect(opLog.durationMs).toBe(250);
    expect(opLog.bytesSent).toBe(512);
    expect(opLog.cloudVersion).toBe(3);
  });
});
