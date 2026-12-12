import { describe, expect, it } from "vitest";
import {
  LEARNING_MAP_STATUS,
  filterAndSortLearningSurahs,
  getSurahLearningStatus,
  getSurahProgressTimeline,
  getSurahReviewHistory,
  estimateSurahGoalForecast,
  getSurahComparisonMetrics,
} from "../src/utils/learningMap.js";

describe("surah learning map", () => {
  it("prioritizes a review flag over the other learning states", () => {
    expect(getSurahLearningStatus({ total: 7, learned: 7, toReviseCount: 1, masteryPct: 100 })).toBe(LEARNING_MAP_STATUS.TO_REVISE);
  });

  it("marks a fully learned surah as mastered only when no ayat is flagged", () => {
    expect(getSurahLearningStatus({ total: 7, learned: 7, masteryPct: 100 })).toBe(LEARNING_MAP_STATUS.MASTERED);
    expect(getSurahLearningStatus({ total: 7, learned: 6, masteryPct: 95 })).toBe(LEARNING_MAP_STATUS.IN_PROGRESS);
  });

  it("recognizes partial memorization activity even before text-based mastery can be calculated", () => {
    expect(getSurahLearningStatus({ total: 7, learned: 0, started: 2, masteryPct: 0 })).toBe(LEARNING_MAP_STATUS.IN_PROGRESS);
  });

  it("keeps untouched surahs in the discovery state", () => {
    expect(getSurahLearningStatus({ total: 7 })).toBe(LEARNING_MAP_STATUS.NOT_STARTED);
  });

  it("filters by learning state", () => {
    const data = [
      { sn: 1, ename: "Al-Fatiha", name: "الفاتحة", total: 7, learned: 7, masteryPct: 100 },
      { sn: 2, ename: "Al-Baqara", name: "البقرة", total: 286, learned: 3, started: 5, masteryPct: 4 },
      { sn: 3, ename: "Ali Imran", name: "آل عمران", total: 200, learned: 0, toReviseCount: 2, masteryPct: 0 },
      { sn: 4, ename: "An-Nisa", name: "النساء", total: 176, learned: 0, masteryPct: 0 },
    ];
    expect(filterAndSortLearningSurahs(data, { filterMode: "mastered" }).map(item => item.sn)).toEqual([1]);
    expect(filterAndSortLearningSurahs(data, { filterMode: "toRevise" }).map(item => item.sn)).toEqual([3]);
    expect(filterAndSortLearningSurahs(data, { filterMode: "inProgress" }).map(item => item.sn)).toEqual([2]);
    expect(filterAndSortLearningSurahs(data, { filterMode: "notStarted" }).map(item => item.sn)).toEqual([4]);
  });

  it("searches by surah number, Latin name and Arabic name", () => {
    const data = [
      { sn: 1, ename: "Al-Fatiha", name: "الفاتحة", total: 7 },
      { sn: 2, ename: "Al-Baqara", name: "البقرة", total: 286 },
    ];
    expect(filterAndSortLearningSurahs(data, { searchQuery: "2" }).map(item => item.sn)).toEqual([2]);
    expect(filterAndSortLearningSurahs(data, { searchQuery: "baqara" }).map(item => item.sn)).toEqual([2]);
    expect(filterAndSortLearningSurahs(data, { searchQuery: "البقرة" }).map(item => item.sn)).toEqual([2]);
  });

  it("sorts mastery and review priorities with stable surah-number tie breakers", () => {
    const data = [
      { sn: 3, total: 7, learned: 3, masteryPct: 45, toReviseCount: 2 },
      { sn: 1, total: 7, learned: 1, masteryPct: 10, toReviseCount: 4 },
      { sn: 2, total: 7, learned: 5, masteryPct: 85, toReviseCount: 2 },
    ];
    expect(filterAndSortLearningSurahs(data, { sortMode: "masteryAsc" }).map(item => item.sn)).toEqual([1, 3, 2]);
    expect(filterAndSortLearningSurahs(data, { sortMode: "masteryDesc" }).map(item => item.sn)).toEqual([2, 3, 1]);
    expect(filterAndSortLearningSurahs(data, { sortMode: "revisionDesc" }).map(item => item.sn)).toEqual([1, 2, 3]);
    expect(filterAndSortLearningSurahs(data).map(item => item.sn)).toEqual([1, 2, 3]);
  });

  it("does not mutate the source array when sorting", () => {
    const data = [{ sn: 2, masteryPct: 0 }, { sn: 1, masteryPct: 100 }];
    filterAndSortLearningSurahs(data, { sortMode: "masteryDesc" });
    expect(data.map(item => item.sn)).toEqual([2, 1]);
  });
});


describe("surah progress history and forecasts", () => {
  const trainingState = {
    reviewHistory: [
      { id: "r1", surahNum: 1, ayatNum: 1, quality: 5, at: "2026-01-01T10:00:00.000Z", source: "manual" },
      { id: "r2", surahNum: 1, ayatNum: 2, quality: 3, at: "2026-01-02T10:00:00.000Z", source: "manual" },
      { id: "r3", surahNum: 1, ayatNum: 1, quality: 2, at: "2026-01-03T10:00:00.000Z", source: "manual" },
    ],
    attempts: {},
    ayatReviews: {},
  };

  it("reconstructs daily mastery and coverage from dated recall scores", () => {
    const timeline = getSurahProgressTimeline(1, 10, trainingState);
    expect(timeline).toHaveLength(3);
    expect(timeline.map((point) => point.masteryPct)).toEqual([10, 16, 10]);
    expect(timeline.map((point) => point.coveragePct)).toEqual([10, 20, 20]);
    expect(timeline[1].newAyats).toBe(1);
  });

  it("returns recent revisions and de-duplicates matching exercise attempts", () => {
    const state = {
      ...trainingState,
      reviewHistory: trainingState.reviewHistory.map((event) => event.id === "r1" ? { ...event, source: "reconstruct" } : event),
      attempts: {
        reconstruct: [
          { id: "same-event", correct: true, surahNum: 1, ayatNum: 1, at: "2026-01-01T10:00:00.000Z" },
          { id: "attempt-2", correct: false, surahNum: 1, ayatNum: 3, at: "2026-01-04T10:00:00.000Z" },
        ],
      },
    };
    const history = getSurahReviewHistory(1, state, 10);
    expect(history).toHaveLength(4);
    expect(history[0].ayatNum).toBe(3);
    expect(history.filter((event) => event.at === "2026-01-01T10:00:00.000Z")).toHaveLength(1);
  });

  it("projects completion from the daily goal and exposes an observed pace only with enough evidence", () => {
    const forecast = estimateSurahGoalForecast({
      surahNum: 1,
      total: 10,
      learned: 3,
      trainingState,
      dailyTarget: 5,
      now: new Date("2026-01-05T00:00:00.000Z"),
    });
    expect(forecast.remaining).toBe(7);
    expect(forecast.targetDays).toBe(2);
    expect(forecast.targetDate).toBe("2026-01-07T00:00:00.000Z");
    expect(forecast.observedNewAyats).toBe(2);
    expect(forecast.observedDays).toBeNull();
    expect(forecast.confidence).toBe("insuffisante");
  });

  it("requires multiple new ayats across multiple study days before forecasting an observed pace", () => {
    const state = {
      ...trainingState,
      reviewHistory: [
        ...trainingState.reviewHistory,
        { id: "r4", surahNum: 1, ayatNum: 3, quality: 4, at: "2026-01-03T11:00:00.000Z", source: "manual" },
      ],
    };
    const forecast = estimateSurahGoalForecast({
      surahNum: 1,
      total: 10,
      learned: 3,
      trainingState: state,
      dailyTarget: 5,
      now: new Date("2026-01-05T00:00:00.000Z"),
    });
    expect(forecast.observedNewAyats).toBe(3);
    expect(forecast.observedRatePerDay).toBeGreaterThan(0);
    expect(forecast.observedDays).toBeGreaterThan(0);
    expect(forecast.confidence).toBe("faible");
  });

  it("reuses exact scores and dates from legacy writing-attempt records", () => {
    const legacyLearnData = {
      "4:2": {
        writingAttempts: [
          { date: "2026-03-01T09:00:00.000Z", score: 80 },
          { date: "2026-03-02T09:00:00.000Z", score: 100 },
        ],
      },
    };
    const timeline = getSurahProgressTimeline(4, 10, {}, 90, legacyLearnData);
    const history = getSurahReviewHistory(4, {}, 6, legacyLearnData);

    expect(timeline).toHaveLength(2);
    expect(timeline[0].masteryPct).toBe(8);
    expect(timeline[1].masteryPct).toBe(10);
    expect(history[0].scorePct).toBe(100);
    expect(history[0].sourceLabel).toBe("Révision écrite");
  });

  it("still calculates the target date when there is no review history", () => {
    const forecast = estimateSurahGoalForecast({
      surahNum: 1,
      total: 7,
      learned: 2,
      trainingState: {},
      dailyTarget: 3,
      now: new Date("2026-02-01T00:00:00.000Z"),
    });
    expect(forecast.targetDays).toBe(2);
    expect(forecast.observedRatePerDay).toBeNull();
    expect(forecast.observedDate).toBeNull();
  });
});

describe("surah comparison indicators", () => {
  const now = new Date("2026-01-31T12:00:00.000Z");
  const surahStats = [
    { sn: 1, ename: "Al-Fatiha", total: 7, learned: 5, masteryPct: 82 },
    { sn: 2, ename: "Al-Baqara", total: 286, learned: 20, masteryPct: 40 },
    { sn: 3, ename: "Al-Imran", total: 200, learned: 0, masteryPct: 0 },
  ];
  const trainingState = {
    reviewHistory: [
      { id: "s1-r1", surahNum: 1, ayatNum: 1, quality: 4, at: "2026-01-04T10:00:00.000Z", source: "manual" },
      { id: "s1-r2", surahNum: 1, ayatNum: 2, quality: 5, at: "2026-01-14T10:00:00.000Z", source: "manual" },
      { id: "s1-r3", surahNum: 1, ayatNum: 1, quality: 4, at: "2026-01-20T10:00:00.000Z", source: "manual" },
      { id: "s2-r1", surahNum: 2, ayatNum: 1, quality: 3, at: "2026-01-04T10:00:00.000Z", source: "manual" },
      { id: "s2-old", surahNum: 2, ayatNum: 2, quality: 4, at: "2025-11-01T10:00:00.000Z", source: "manual" },
    ],
    attempts: {},
  };
  const learnData = {
    "1:1": { learned: true, firstLearnedAt: "2026-01-03T08:00:00.000Z" },
    "1:2": { learned: true, firstLearnedAt: "2026-01-13T08:00:00.000Z" },
    "2:1": { learned: true, firstLearnedAt: "2026-01-14T08:00:00.000Z" },
    "2:2": { learned: true, firstLearnedAt: "2025-11-01T08:00:00.000Z" },
    "3:1": { learned: true },
  };

  it("compares review regularity and memorization speed over one shared window", () => {
    const metrics = getSurahComparisonMetrics(surahStats, trainingState, learnData, now, 30);
    const fatiha = metrics.find((item) => item.sn === 1);
    const baqara = metrics.find((item) => item.sn === 2);

    expect(fatiha.masteryPct).toBe(82);
    expect(fatiha.reviewCount).toBe(3);
    expect(fatiha.reviewDays).toBe(3);
    expect(fatiha.regularityPct).toBe(10);
    expect(fatiha.newlyLearned).toBe(2);
    expect(fatiha.memorizationRatePerWeek).toBe(0.47);

    expect(baqara.reviewCount).toBe(1);
    expect(baqara.regularityPct).toBe(3);
    expect(baqara.newlyLearned).toBe(1);
    expect(baqara.memorizationRatePerWeek).toBe(0.23);
  });

  it("keeps unavailable metrics distinct from a measured zero", () => {
    const metrics = getSurahComparisonMetrics(surahStats, { reviewHistory: [], attempts: {} }, {
      "3:1": { learned: true },
    }, now, 30);
    const untouched = metrics.find((item) => item.sn === 3);
    expect(untouched.regularityPct).toBeNull();
    expect(untouched.memorizationRatePerWeek).toBeNull();
    expect(untouched.hasLearningHistory).toBe(false);
  });

  it("uses the chosen period and ignores future review and learning timestamps", () => {
    const stats = [{ sn: 1, total: 7, learned: 1, masteryPct: 20 }];
    const state = {
      reviewHistory: [
        { id: "past", surahNum: 1, ayatNum: 1, quality: 4, at: "2026-01-10T10:00:00.000Z", source: "manual" },
        { id: "future", surahNum: 1, ayatNum: 2, quality: 4, at: "2026-02-02T10:00:00.000Z", source: "manual" },
      ],
      attempts: {},
    };
    const learn = {
      "1:1": { firstLearnedAt: "2026-01-10T10:00:00.000Z" },
      "1:2": { firstLearnedAt: "2026-02-02T10:00:00.000Z" },
    };
    const [metric] = getSurahComparisonMetrics(stats, state, learn, now, 7);
    expect(metric.reviewCount).toBe(0);
    expect(metric.reviewDays).toBe(0);
    expect(metric.regularityPct).toBe(0);
    expect(metric.newlyLearned).toBe(0);
    expect(metric.memorizationRatePerWeek).toBe(0);
  });
});

