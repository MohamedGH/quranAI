import { describe, expect, it } from "vitest";
import {
  LEARNING_MAP_STATUS,
  filterAndSortLearningSurahs,
  getSurahLearningStatus,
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
