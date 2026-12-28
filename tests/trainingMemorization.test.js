// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  TRAINING_STORAGE_KEY,
  TRAINING_LEGACY_STORAGE_KEY,
  activateTrainingStorageScope,
  createMemorizationPlan,
  deactivateTrainingStorageScope,
  getDueAyatReviews,
  getMemorizationPlanStats,
  getTrainingProfileConfig,
  mergeTrainingStates,
  readTrainingState,
  serializeTrainingStateForCloud,
  recordAyatReview,
  recordTrainingAttempt,
  updateMemorizationPlan,
} from "../src/utils/trainingEngine.js";

describe("ayat-level spaced repetition and memorization journeys", () => {
  beforeEach(() => {
    deactivateTrainingStorageScope("test-user");
    deactivateTrainingStorageScope("account-a");
    deactivateTrainingStorageScope("account-b");
    localStorage.clear();
  });

  it("migrates the previous per-exercise training state without losing history", () => {
    localStorage.setItem(TRAINING_LEGACY_STORAGE_KEY, JSON.stringify({
      version: 1,
      attempts: { reconstruct: [{ id: "legacy-1", correct: true, at: "2026-01-01T00:00:00.000Z" }] },
      schedules: { reconstruct: { streak: 1, intervalDays: 1, ease: 2.5, dueAt: "2026-01-02T00:00:00.000Z" } },
    }));

    const state = readTrainingState();

    expect(state.version).toBe(2);
    expect(state.attempts.reconstruct).toHaveLength(1);
    expect(state.schedules.reconstruct.streak).toBe(1);
    expect(state.ayatReviews).toEqual({});
  });

  it("schedules each ayat independently with SM-2 intervals and resets failed recall", () => {
    recordAyatReview({ surahNum: 2, ayatNum: 1, quality: 5, at: "2026-01-01T00:00:00.000Z" });
    recordAyatReview({ surahNum: 2, ayatNum: 2, quality: 3, at: "2026-01-01T00:00:00.000Z" });

    let state = readTrainingState();
    expect(state.ayatReviews["2:1"].intervalDays).toBe(1);
    expect(state.ayatReviews["2:2"].intervalDays).toBe(1);
    expect(state.ayatReviews["2:1"].repetition).toBe(1);

    recordAyatReview({ surahNum: 2, ayatNum: 1, quality: 5, at: "2026-01-02T00:00:00.000Z" });
    state = readTrainingState();
    expect(state.ayatReviews["2:1"].intervalDays).toBe(6);
    expect(state.ayatReviews["2:1"].repetition).toBe(2);
    expect(state.ayatReviews["2:2"].repetition).toBe(1);

    recordAyatReview({ surahNum: 2, ayatNum: 1, quality: 1, at: "2026-01-08T00:00:00.000Z" });
    state = readTrainingState();
    expect(state.ayatReviews["2:1"].repetition).toBe(0);
    expect(state.ayatReviews["2:1"].intervalDays).toBe(1);
    expect(state.ayatReviews["2:1"].lapses).toBe(1);
    expect(state.ayatReviews["2:1"].dueAt).toBe("2026-01-09T00:00:00.000Z");
  });

  it("updates ayat mastery from targeted exercise attempts as well as manual reviews", () => {
    recordTrainingAttempt({
      type: "reconstruct",
      correct: true,
      surahNum: 1,
      ayatNum: 1,
      questionId: "1:1:reconstruct",
      at: "2026-02-01T00:00:00.000Z",
    });

    const state = readTrainingState();
    expect(state.attempts.reconstruct).toHaveLength(1);
    expect(state.ayatReviews["1:1"].attemptCount).toBe(1);
    expect(state.ayatReviews["1:1"].lastSource).toBeUndefined();
    expect(state.ayatReviews["1:1"].lastQuality).toBe(4);
  });

  it("creates a range-based plan, seeds its ayats and calculates progress", () => {
    const plan = createMemorizationPlan({
      id: "al-fatiha",
      title: "Al-Fatiha",
      surahNum: 1,
      startAyat: 1,
      endAyat: 3,
      dailyTarget: 5,
      profile: "beginner",
      at: "2026-03-01T00:00:00.000Z",
    });

    expect(plan.id).toBe("al-fatiha");
    expect(getDueAyatReviews(readTrainingState(), new Date("2026-03-01T12:00:00.000Z"), { planId: plan.id })).toHaveLength(3);

    recordAyatReview({ surahNum: 1, ayatNum: 1, quality: 5, at: "2026-03-01T12:00:00.000Z" });
    const stats = getMemorizationPlanStats(plan, readTrainingState(), new Date("2026-03-01T12:00:00.000Z"));
    expect(stats.total).toBe(3);
    expect(stats.studied).toBe(1);
    expect(stats.mastered).toBe(0);
    expect(stats.progress).toBe(0);
  });

  it("honours paused plans and makes their review queue available again on resume", () => {
    const plan = createMemorizationPlan({
      id: "resume-me",
      surahNum: 1,
      startAyat: 1,
      endAyat: 2,
      at: "2026-04-01T00:00:00.000Z",
    });

    updateMemorizationPlan(plan.id, { status: "paused" });
    expect(getDueAyatReviews(readTrainingState(), new Date("2026-04-02T00:00:00.000Z"), { planId: plan.id })).toHaveLength(0);

    updateMemorizationPlan(plan.id, { status: "active" });
    expect(getDueAyatReviews(readTrainingState(), new Date("2026-04-02T00:00:00.000Z"), { planId: plan.id })).toHaveLength(2);
  });

  it("merges cloud and local histories without discarding either device's plans", () => {
    const local = {
      version: 2,
      attempts: { reconstruct: [{ id: "local-attempt", correct: true, at: "2026-05-01T00:00:00.000Z" }] },
      schedules: {},
      ayatReviews: { "1:1": { surahNum: 1, ayatNum: 1, repetition: 1, intervalDays: 1, easeFactor: 2.5, dueAt: "2026-05-02T00:00:00.000Z", updatedAt: "2026-05-01T00:00:00.000Z", attemptCount: 1 } },
      plans: { local: { id: "local", surahNum: 1, startAyat: 1, endAyat: 2, createdAt: "2026-05-01T00:00:00.000Z", updatedAt: "2026-05-01T00:00:00.000Z" } },
    };
    const remote = {
      version: 2,
      attempts: { reconstruct: [{ id: "remote-attempt", correct: false, at: "2026-05-02T00:00:00.000Z" }] },
      schedules: {},
      ayatReviews: { "1:1": { surahNum: 1, ayatNum: 1, repetition: 2, intervalDays: 6, easeFactor: 2.6, dueAt: "2026-05-08T00:00:00.000Z", updatedAt: "2026-05-02T00:00:00.000Z", attemptCount: 2 } },
      plans: { remote: { id: "remote", surahNum: 2, startAyat: 1, endAyat: 4, createdAt: "2026-05-02T00:00:00.000Z", updatedAt: "2026-05-02T00:00:00.000Z" } },
    };

    const merged = mergeTrainingStates(local, remote);

    expect(merged.attempts.reconstruct.map((item) => item.id)).toEqual(["local-attempt", "remote-attempt"]);
    expect(merged.ayatReviews["1:1"].repetition).toBe(2);
    expect(merged.ayatReviews["1:1"].attemptCount).toBe(2);
    expect(Object.keys(merged.plans).sort()).toEqual(["local", "remote"]);
  });

  it("does not copy one Firebase account's private cache or already-migrated legacy data into another account", () => {
    createMemorizationPlan({ id: "anonymous", surahNum: 1, startAyat: 1, endAyat: 1, at: "2026-06-01T00:00:00.000Z" });
    activateTrainingStorageScope("account-a");
    const accountA = readTrainingState();
    createMemorizationPlan({ id: "account-a-only", surahNum: 2, startAyat: 1, endAyat: 1, at: "2026-06-02T00:00:00.000Z" });
    deactivateTrainingStorageScope("account-a");

    activateTrainingStorageScope("account-b");
    const accountB = readTrainingState();

    expect(accountA.plans.anonymous).toBeDefined();
    expect(accountB.plans.anonymous).toBeUndefined();
    expect(accountB.plans["account-a-only"]).toBeUndefined();
    expect(localStorage.getItem(TRAINING_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(TRAINING_STORAGE_KEY + ":user:account-a")).not.toBeNull();
    expect(localStorage.getItem(TRAINING_STORAGE_KEY + ":user:account-b")).toBeNull();
  });

  it("adapts review volume to the four established UX profiles", () => {
    expect(getTrainingProfileConfig("beginner").reviewBatchSize).toBe(5);
    expect(getTrainingProfileConfig("standard").reviewBatchSize).toBe(10);
    expect(getTrainingProfileConfig("expert").reviewBatchSize).toBe(20);
    expect(getTrainingProfileConfig("child").reviewBatchSize).toBe(3);
    expect(getTrainingProfileConfig("child").allowCustomTargets).toBe(false);
  });

  it("round-trips compact cloud state and preserves an unreviewed ayat as unreviewed", () => {
    createMemorizationPlan({
      id: "compact-roundtrip",
      surahNum: 1,
      startAyat: 1,
      endAyat: 2,
      at: "2026-06-10T00:00:00.000Z",
    });
    recordTrainingAttempt({
      type: "reconstruct",
      correct: true,
      surahNum: 1,
      ayatNum: 1,
      questionId: "1:1:reconstruct",
      at: "2026-06-10T12:00:00.000Z",
    });

    const local = readTrainingState();
    expect(local.reviewHistory).toHaveLength(1);
    expect(local.reviewHistory[0].source).toBe("reconstruct");
    expect(local.ayatReviews["1:2"].lastReviewedAt).toBeNull();
    expect(local.ayatReviews["1:2"].lastQuality).toBeNull();

    const compact = serializeTrainingStateForCloud();
    expect(compact.format).toBe("compact-v1");
    expect(Array.isArray(compact.ayatReviews["1:1"])).toBe(true);
    expect(Array.isArray(compact.attempts.reconstruct[0])).toBe(true);
    expect(Array.isArray(compact.reviewHistory[0])).toBe(true);

    const restored = mergeTrainingStates({ version: 2 }, compact);
    expect(restored.ayatReviews["1:2"].lastReviewedAt).toBeNull();
    expect(restored.ayatReviews["1:2"].lastQuality).toBeNull();
    expect(restored.attempts.reconstruct[0].questionId).toBe("1:1:reconstruct");
    expect(restored.ayatReviews["1:1"].lastQuality).toBe(4);
    expect(restored.reviewHistory).toHaveLength(1);
    expect(restored.reviewHistory[0].quality).toBe(4);
  });

  it("keeps the existing storage key contract and rejects invalid ayat ranges", () => {
    expect(TRAINING_STORAGE_KEY).toBe("quran_training_engine_v2");
    expect(createMemorizationPlan({ surahNum: 0, startAyat: 1, endAyat: 2 })).toBeNull();
    expect(createMemorizationPlan({ surahNum: 1, startAyat: 3, endAyat: 2 })).toBeNull();
  });
});


describe("per-ayat review timeline storage", () => {
  beforeEach(() => {
    deactivateTrainingStorageScope("test-user");
    deactivateTrainingStorageScope("account-a");
    deactivateTrainingStorageScope("account-b");
    localStorage.clear();
  });

  it("records every per-ayat recall as a dated event", () => {
    recordAyatReview({ surahNum: 2, ayatNum: 4, quality: 5, at: "2026-07-01T10:00:00.000Z" });
    recordAyatReview({ surahNum: 2, ayatNum: 4, quality: 2, at: "2026-07-03T10:00:00.000Z" });
    recordTrainingAttempt({
      type: "reconstruct",
      correct: true,
      surahNum: 2,
      ayatNum: 5,
      questionId: "2:5:reconstruct",
      at: "2026-07-03T11:00:00.000Z",
    });

    const state = readTrainingState();
    expect(state.reviewHistory).toHaveLength(3);
    expect(state.reviewHistory.map((event) => event.quality)).toEqual([5, 2, 4]);
    expect(state.reviewHistory[2].source).toBe("reconstruct");
  });

  it("merges review events across devices without duplicating matching identifiers", () => {
    const shared = { id: "shared-review", surahNum: 3, ayatNum: 1, quality: 4, at: "2026-07-04T10:00:00.000Z", source: "manual" };
    const merged = mergeTrainingStates(
      { version: 2, reviewHistory: [shared] },
      { version: 2, reviewHistory: [shared, { ...shared, id: "remote-review", ayatNum: 2 }] }
    );
    expect(merged.reviewHistory).toHaveLength(2);
    expect(merged.reviewHistory.map((event) => event.id)).toEqual(["shared-review", "remote-review"]);
  });
});
