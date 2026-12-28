// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  MAX_DOMAIN_DOC_BYTES,
  splitDomainPayloadIntoShards,
  assembleLegacyCompatibleData,
  estimateByteSize,
  isValidDomainDocId,
} from "../src/utils/cloudSchema.js";
import { classifySyncError, enqueueSyncOperation, markSyncOperationFailed, readSyncQueue } from "../src/utils/syncQueue.js";
import { DATA_KEYS } from "../src/utils/syncUtils.js";

describe("Firestore document size limit enforcement & sharding", () => {
  it("keeps small domains as a single document under MAX_DOMAIN_DOC_BYTES", () => {
    const shards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "activity",
      data: { "2026-12-28": { ayatsRead: 5, partsLearned: 2, ayatsLearned: 1 } },
      version: 1,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
    });
    expect(shards).toHaveLength(1);
    expect(shards[0].docId).toBe("activity");
    expect(estimateByteSize(shards[0].envelope)).toBeLessThanOrEqual(MAX_DOMAIN_DOC_BYTES);
  });

  it("splits oversized collections and activity maps into bounded shards and reassembles losslessly", () => {
    const bigCollections = Array.from({ length: 40 }, (_, i) => ({
      id: i + 1,
      name: `Collection ${i + 1}`,
      updatedAt: "2026-12-28T00:00:00.000Z",
      ayats: [{ surahNum: 1, ayatNum: 1, text: "ب".repeat(600) }],
    }));

    const maxBytes = 10 * 1024;
    const shards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "collections",
      data: bigCollections,
      version: 2,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
      maxBytes,
    });

    expect(shards.length).toBeGreaterThan(2);
    for (const s of shards) {
      expect(isValidDomainDocId(s.docId)).toBe(true);
      expect(s.docId).toMatch(/^collections_p_\d{3}$/);
      expect(estimateByteSize(s.envelope)).toBeLessThanOrEqual(maxBytes);
    }

    const domainDocs = Object.fromEntries(shards.map((s) => [s.docId, s.envelope]));
    const { assembled } = assembleLegacyCompatibleData({ rootData: {}, domainDocs });
    expect(assembled[DATA_KEYS.COLLECTIONS]).toHaveLength(40);
    expect(assembled[DATA_KEYS.COLLECTIONS][0].id).toBe(1);
    expect(assembled[DATA_KEYS.COLLECTIONS][39].id).toBe(40);
  });

  it("handles payloads right near and just over MAX_DOMAIN_DOC_BYTES safely", () => {
    const chunkText = "x".repeat(4000);
    const learningNear = {};
    for (let i = 1; i <= 200; i += 1) {
      learningNear[`2:${i}`] = { updatedAt: "2026-12-28T00:00:00.000Z", note: chunkText };
    }
    const nearShards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "learning",
      baseDocId: "learning_s_002",
      data: learningNear,
      version: 1,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
      maxBytes: MAX_DOMAIN_DOC_BYTES,
    });
    expect(nearShards).toHaveLength(1);
    expect(estimateByteSize(nearShards[0].envelope)).toBeLessThanOrEqual(MAX_DOMAIN_DOC_BYTES);

    // Push strictly over 850 KiB.
    for (let i = 201; i <= 240; i += 1) {
      learningNear[`2:${i}`] = { updatedAt: "2026-12-28T00:00:00.000Z", note: chunkText };
    }
    const overShards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "learning",
      baseDocId: "learning_s_002",
      data: learningNear,
      version: 2,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
      maxBytes: MAX_DOMAIN_DOC_BYTES,
    });
    expect(overShards.length).toBeGreaterThanOrEqual(2);
    for (const s of overShards) {
      expect(isValidDomainDocId(s.docId)).toBe(true);
      expect(s.docId).toMatch(/^learning_s_002_p_\d{3}$/);
      expect(estimateByteSize(s.envelope)).toBeLessThanOrEqual(MAX_DOMAIN_DOC_BYTES);
    }

    const { assembled } = assembleLegacyCompatibleData({
      rootData: {},
      domainDocs: Object.fromEntries(overShards.map((s) => [s.docId, s.envelope])),
    });
    expect(Object.keys(assembled[DATA_KEYS.LEARN])).toHaveLength(240);
  });

  it("throws payload-too-large for unsplittable oversized items and marks queue op as permanent", () => {
    const unsplittable = {
      "1:1": { note: "z".repeat(MAX_DOMAIN_DOC_BYTES + 1024) },
    };
    let caught = null;
    try {
      splitDomainPayloadIntoShards({
        uid: "u1",
        domainId: "learning",
        baseDocId: "learning_s_001",
        data: unsplittable,
        version: 1,
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).not.toBeNull();
    expect(caught.code).toBe("payload-too-large");

    expect(classifySyncError(caught)).toMatchObject({
      kind: "permanent",
      retryable: false,
      permanent: true,
      code: "payload-too-large",
    });
    expect(
      classifySyncError(new Error("Document exceeds the maximum allowed size of 1048576 bytes."))
    ).toMatchObject({
      kind: "permanent",
      retryable: false,
      permanent: true,
    });

    // Queue must mark it permanent without scheduling infinite retries.
    localStorage.clear();
    const op = enqueueSyncOperation("u-oversize", {
      domain: "learning",
      payloadHash: "huge",
      now: 1000,
    });
    const failed = markSyncOperationFailed("u-oversize", op.id, caught, 2000);
    expect(failed.op.permanent).toBe(true);
    expect(readSyncQueue("u-oversize")[0].permanent).toBe(true);
  });
});
