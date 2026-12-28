// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  serializeTrainingStateForCloud,
  mergeTrainingStates,
  persistTrainingState,
  deactivateTrainingStorageScope,
} from "../src/utils/trainingEngine.js";
import {
  splitDomainPayloadIntoShards,
  assembleLegacyCompatibleData,
  estimateByteSize,
  MAX_DOMAIN_DOC_BYTES,
} from "../src/utils/cloudSchema.js";

describe("training history lossless cloud sync & sharding", () => {
  beforeEach(() => {
    deactivateTrainingStorageScope("test-user");
    localStorage.clear();
  });

  it("preserves histories exceeding all previous silent truncation limits (attempts > 60, ayatReviews > 3600, reviewHistory > 2000)", () => {
    const attempts = {
      reconstruct: Array.from({ length: 120 }, (_, i) => ({
        id: `att-${i}`,
        type: "reconstruct",
        correct: i % 2 === 0,
        surahNum: 1,
        ayatNum: (i % 7) + 1,
        questionId: `q-${i}`,
        durationMs: 1200 + i,
        at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
      })),
    };

    const ayatReviews = {};
    let reviewCount = 0;
    for (let s = 1; s <= 114 && reviewCount < 3800; s += 1) {
      for (let a = 1; a <= 40 && reviewCount < 3800; a += 1) {
        ayatReviews[`${s}:${a}`] = {
          surahNum: s,
          ayatNum: a,
          repetition: 1 + (reviewCount % 5),
          intervalDays: 6,
          easeFactor: 2.5,
          dueAt: "2026-12-30T00:00:00.000Z",
          lastReviewedAt: "2026-12-01T00:00:00.000Z",
          lastQuality: 4,
          attemptCount: 2,
          lapses: 0,
          updatedAt: new Date(Date.UTC(2026, 1, 1, 0, 0, reviewCount)).toISOString(),
        };
        reviewCount += 1;
      }
    }

    const reviewHistory = Array.from({ length: 2400 }, (_, i) => ({
      id: `rev-${i}`,
      surahNum: (i % 114) + 1,
      ayatNum: (i % 7) + 1,
      quality: i % 6,
      at: new Date(Date.UTC(2026, 2, 1, 0, 0, i)).toISOString(),
      source: "manual",
    }));

    persistTrainingState({
      version: 2,
      attempts,
      schedules: {
        reconstruct: { streak: 5, intervalDays: 6, ease: 2.5, dueAt: "2026-12-30T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z" },
      },
      ayatReviews,
      reviewHistory,
      plans: {},
    }, { emitEvent: false });

    const serialized = serializeTrainingStateForCloud();
    expect(serialized.format).toBe("compact-v1");
    expect(serialized.attempts.reconstruct).toHaveLength(120);
    expect(Object.keys(serialized.ayatReviews)).toHaveLength(3800);
    expect(serialized.reviewHistory).toHaveLength(2400);

    // Force sharding with a realistic tight cap to verify lossless multi-shard round-trip.
    const shards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "training",
      data: serialized,
      version: 3,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
      maxBytes: 120 * 1024,
    });
    expect(shards.length).toBeGreaterThan(2);
    for (const shard of shards) {
      expect(estimateByteSize(shard.envelope)).toBeLessThanOrEqual(120 * 1024);
      expect(shard.docId).toMatch(/^training_p_\d{3}$/);
    }

    // Reassemble from shards and verify ZERO entries were dropped!
    const domainDocs = Object.fromEntries(shards.map((s) => [s.docId, s.envelope]));
    const { assembled } = assembleLegacyCompatibleData({ rootData: {}, domainDocs });
    const restored = mergeTrainingStates({ version: 2 }, assembled.trainingEngine);

    expect(restored.attempts.reconstruct).toHaveLength(120);
    expect(Object.keys(restored.ayatReviews)).toHaveLength(3800);
    expect(restored.reviewHistory).toHaveLength(2400);
    expect(restored.attempts.reconstruct[0].id).toBe("att-0");
    expect(restored.reviewHistory[0].id).toBe("rev-0");
    expect(restored.reviewHistory[2399].id).toBe("rev-2399");

    // Also verify default MAX_DOMAIN_DOC_BYTES succeeds cleanly (single doc or sharded).
    const defaultShards = splitDomainPayloadIntoShards({
      uid: "u1",
      domainId: "training",
      data: serialized,
      version: 3,
      updatedAt: "2026-12-28T00:00:00.000Z",
      deviceId: "dev-1",
      maxBytes: MAX_DOMAIN_DOC_BYTES,
    });
    for (const s of defaultShards) {
      expect(estimateByteSize(s.envelope)).toBeLessThanOrEqual(MAX_DOMAIN_DOC_BYTES);
    }
  });
});
