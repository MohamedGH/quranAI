import { describe, expect, it } from "vitest";
import { preserveSelectedWordReviseDates } from "../src/utils/toRevise.js";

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
