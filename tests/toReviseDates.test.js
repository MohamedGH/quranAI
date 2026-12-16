import { describe, expect, it } from "vitest";
import { preserveSelectedWordReviseDates, removeWordFromRevision } from "../src/utils/toRevise.js";

describe("per-word revision timestamps", () => {
  it("keeps the original date of remaining words when one word is removed", () => {
    const original = {
      previousRevise: { words: [0, 1, 2] },
      nextRevise: { words: [0, 2] },
      dates: {
        0: "2026-12-01T10:00:00.000Z",
        1: "2026-12-02T10:00:00.000Z",
        2: "2026-12-03T10:00:00.000Z",
      },
      now: "2026-12-15T10:00:00.000Z",
    };

    const result = preserveSelectedWordReviseDates(original);
    expect(result[0]).toBe(original.dates[0]);
    expect(result[2]).toBe(original.dates[2]);
    expect(result[1]).toBeUndefined();
  });

  it("backfills legacy word dates from the existing session without resetting survivors", () => {
    const result = preserveSelectedWordReviseDates({
      previousRevise: { words: [0, 1, 2] },
      nextRevise: { words: [0, 2] },
      dates: {},
      sessionStartDate: "2026-12-01T08:30:00.000Z",
      now: "2026-12-15T10:00:00.000Z",
    });

    expect(result[0]).toBe("2026-12-01T08:30:00.000Z");
    expect(result[2]).toBe("2026-12-01T08:30:00.000Z");
    expect(result[1]).toBeUndefined();
  });

  it("starts a fresh timer only for a newly selected word", () => {
    const result = preserveSelectedWordReviseDates({
      previousRevise: { words: [0, 2] },
      nextRevise: { words: [0, 2, 3] },
      dates: {
        0: "2026-12-01T08:30:00.000Z",
        2: "2026-12-03T08:30:00.000Z",
      },
      now: "2026-12-15T10:00:00.000Z",
    });

    expect(result[0]).toBe("2026-12-01T08:30:00.000Z");
    expect(result[2]).toBe("2026-12-03T08:30:00.000Z");
    expect(result[3]).toBe("2026-12-15T10:00:00.000Z");
  });
});


describe("removing a word from the revision queue", () => {
  const now = "2026-12-16T12:00:00.000Z";

  it("removes one selected word without changing the other words or their dates", () => {
    const entry = {
      toRevise: { words: [0, 1, 2], parts: [], chars: {} },
      wordsReviseDates: {
        0: "2026-12-01T10:00:00.000Z",
        1: "2026-12-02T10:00:00.000Z",
        2: "2026-12-03T10:00:00.000Z",
      },
      reviseHistory: [{
        startDate: "2026-12-01T10:00:00.000Z",
        endDate: null,
        words: [0, 1, 2],
        parts: [],
        chars: {},
      }],
    };

    const result = removeWordFromRevision(entry, 1, 3, now);

    expect(result.toRevise.words).toEqual([0, 2]);
    expect(result.wordsReviseDates).toEqual({
      0: entry.wordsReviseDates[0],
      2: entry.wordsReviseDates[2],
    });
    expect(result.reviseHistory[0].words).toEqual([0, 2]);
    expect(result.reviseHistory[0].endDate).toBeNull();
  });

  it("turns an entire-ayat selection into all remaining words when one is removed", () => {
    const entry = {
      toRevise: true,
      wordsReviseDates: {
        all: "2026-12-01T08:30:00.000Z",
        2: "2026-12-03T08:30:00.000Z",
      },
      reviseHistory: [{
        startDate: "2026-12-01T08:30:00.000Z",
        endDate: null,
        words: "all",
        parts: [],
        chars: {},
      }],
    };

    const result = removeWordFromRevision(entry, 1, 4, now);

    expect(result.toRevise).toEqual({ words: [0, 2, 3], parts: [], chars: {} });
    expect(result.wordsReviseDates).toEqual({
      0: "2026-12-01T08:30:00.000Z",
      2: "2026-12-03T08:30:00.000Z",
      3: "2026-12-01T08:30:00.000Z",
    });
    expect(result.reviseHistory[0].words).toEqual([0, 2, 3]);
    expect(result.reviseHistory[0].endDate).toBeNull();
  });

  it("closes the revision session when the last word is removed", () => {
    const entry = {
      toRevise: { words: [2], parts: [], chars: {} },
      wordsReviseDates: { 2: "2026-12-01T10:00:00.000Z" },
      reviseHistory: [{
        startDate: "2026-12-01T10:00:00.000Z",
        endDate: null,
        words: [2],
        parts: [],
        chars: {},
      }],
    };

    const result = removeWordFromRevision(entry, 2, 3, now);

    expect(result.toRevise).toBe(false);
    expect(result.wordsReviseDates).toEqual({});
    expect(result.reviseHistory[0].endDate).toBe(now);
    expect(result.reviseHistory[0].words).toEqual([2]);
  });

  it("keeps a revision active when another targeted part or word remains", () => {
    const entry = {
      toRevise: { words: [0], parts: ["part-2"], chars: { 0: [1], 3: [2] } },
      wordsReviseDates: { 0: "2026-12-01T10:00:00.000Z" },
      reviseHistory: [],
    };

    const result = removeWordFromRevision(entry, 0, 4, now);

    expect(result.toRevise.words).toEqual([]);
    expect(result.toRevise.parts).toEqual(["part-2"]);
    expect(result.toRevise.chars).toEqual({ 3: [2] });
    expect(result.toRevise).not.toBe(false);
  });

  it("leaves an unrelated or invalid word selection unchanged", () => {
    const entry = { toRevise: { words: [0], parts: [], chars: {} } };

    expect(removeWordFromRevision(entry, 3, 4, now)).toBe(entry);
    expect(removeWordFromRevision(entry, -1, 4, now)).toBe(entry);
  });
});
