import { describe, expect, it } from "vitest";
import { preserveSelectedWordReviseDates, removeWordFromRevision, toggleWordInRevision, appendWordRevisionEvents, getWordRevisionHistory } from "../src/utils/toRevise.js";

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


describe("append-only individual word revision history", () => {
  it("records addition, removal and reactivation as separate events", () => {
    const firstDate = "2026-12-01T10:00:00.000Z";
    const removedDate = "2026-12-02T11:00:00.000Z";
    const reactivatedDate = "2026-12-05T09:00:00.000Z";

    const first = appendWordRevisionEvents({
      learnEntry: { toRevise: false },
      previousRevise: false,
      nextRevise: { words: [1] },
      wordCount: 3,
      now: firstDate,
    });
    const removed = appendWordRevisionEvents({
      learnEntry: { toRevise: { words: [1] }, wordRevisionHistory: first },
      previousRevise: { words: [1] },
      nextRevise: false,
      wordCount: 3,
      now: removedDate,
    });
    const reactivated = appendWordRevisionEvents({
      learnEntry: { toRevise: false, wordRevisionHistory: removed },
      previousRevise: false,
      nextRevise: { words: [1] },
      wordCount: 3,
      now: reactivatedDate,
    });

    expect(reactivated).toHaveLength(3);
    expect(reactivated.map((event) => [event.action, event.date])).toEqual([
      ["added", firstDate],
      ["removed", removedDate],
      ["added", reactivatedDate],
    ]);
    expect(reactivated.map((event) => event.cycle)).toEqual([1, 1, 2]);
    expect(removed).toHaveLength(2);
    expect(first).toHaveLength(1);
  });

  it("records one event for every word when an entire ayat is marked or cleared", () => {
    const added = appendWordRevisionEvents({
      learnEntry: { toRevise: false },
      previousRevise: false,
      nextRevise: true,
      wordCount: 4,
      now: "2026-12-01T08:00:00.000Z",
    });
    expect(added.filter((event) => event.action === "added").map((event) => event.wordIndex))
      .toEqual([0, 1, 2, 3]);

    const removed = appendWordRevisionEvents({
      learnEntry: {
        toRevise: true,
        wordRevisionHistory: added,
      },
      previousRevise: true,
      nextRevise: false,
      wordCount: 4,
      now: "2026-12-02T08:00:00.000Z",
    });
    expect(removed.filter((event) => event.action === "removed").map((event) => event.wordIndex))
      .toEqual([0, 1, 2, 3]);
    expect(removed).toHaveLength(8);
  });

  it("reconstructs the available dates from legacy revision sessions", () => {
    const history = getWordRevisionHistory({
      toRevise: { words: [2] },
      reviseHistory: [
        {
          startDate: "2026-11-01T08:00:00.000Z",
          endDate: "2026-11-03T08:00:00.000Z",
          words: [0, 2],
        },
        {
          startDate: "2026-11-10T08:00:00.000Z",
          endDate: null,
          words: [2],
        },
      ],
    }, 4);

    expect(history.filter((event) => event.wordIndex === 2).map((event) => [event.action, event.date])).toEqual([
      ["added", "2026-11-01T08:00:00.000Z"],
      ["removed", "2026-11-03T08:00:00.000Z"],
      ["added", "2026-11-10T08:00:00.000Z"],
    ]);
    expect(history.every((event) => event.legacy)).toBe(true);
  });

  it("keeps all stored events and adds a removal event from the dashboard action", () => {
    const entry = {
      toRevise: { words: [0, 1], parts: [], chars: {} },
      wordRevisionHistory: [
        { id: "first", wordIndex: 0, action: "added", date: "2026-11-01T08:00:00.000Z", cycle: 1 },
        { id: "second", wordIndex: 1, action: "added", date: "2026-11-01T08:00:00.000Z", cycle: 1 },
      ],
      wordsReviseDates: {
        0: "2026-11-01T08:00:00.000Z",
        1: "2026-11-01T08:00:00.000Z",
      },
      reviseHistory: [{
        startDate: "2026-11-01T08:00:00.000Z",
        endDate: null,
        words: [0, 1],
      }],
    };

    const result = removeWordFromRevision(entry, 1, 2, "2026-11-03T08:00:00.000Z");

    expect(result.wordRevisionHistory).toHaveLength(3);
    expect(result.wordRevisionHistory.find((event) => event.id === "first")).toEqual(entry.wordRevisionHistory[0]);
    expect(result.wordRevisionHistory.at(-1)).toMatchObject({
      wordIndex: 1,
      action: "removed",
      date: "2026-11-03T08:00:00.000Z",
      cycle: 1,
    });
  });
});

describe("toggleWordInRevision", () => {
  it("adds, keeps per-word dates, toggles off, and closes the session on the last word", () => {
    const t1 = "2026-12-20T09:00:00.000Z";
    const t2 = "2026-12-21T09:00:00.000Z";
    const t3 = "2026-12-22T09:00:00.000Z";

    let entry = { toRevise: false, wordsReviseDates: {}, reviseHistory: [], wordRevisionHistory: [] };
    entry = toggleWordInRevision(entry, 1, 4, t1);
    expect(entry.toRevise.words).toEqual([1]);
    expect(entry.wordsReviseDates[1]).toBe(t1);
    expect(entry.reviseHistory).toHaveLength(1);
    expect(entry.reviseHistory[0].endDate).toBeNull();

    entry = toggleWordInRevision(entry, 3, 4, t2);
    expect(entry.toRevise.words).toEqual([1, 3]);
    expect(entry.wordsReviseDates[1]).toBe(t1);
    expect(entry.wordsReviseDates[3]).toBe(t2);

    entry = toggleWordInRevision(entry, 1, 4, t3);
    expect(entry.toRevise.words).toEqual([3]);
    expect(entry.wordsReviseDates[3]).toBe(t2);
    expect(entry.wordsReviseDates[1]).toBeUndefined();

    entry = toggleWordInRevision(entry, 3, 4, t3);
    expect(entry.toRevise).toBe(false);
    expect(entry.reviseHistory[0].endDate).toBe(t3);
    expect(entry.wordRevisionHistory.map((e) => [e.wordIndex, e.action])).toEqual([
      [1, "added"],
      [3, "added"],
      [1, "removed"],
      [3, "removed"],
    ]);
  });

  it("expands toRevise === true when toggling off a single word", () => {
    const result = toggleWordInRevision(
      { toRevise: true, wordsReviseDates: { all: "2026-12-01T00:00:00.000Z" } },
      2,
      4,
      "2026-12-22T09:00:00.000Z"
    );
    expect(result.toRevise.words).toEqual([0, 1, 3]);
  });
});
