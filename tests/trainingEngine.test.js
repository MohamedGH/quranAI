// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  TRAINING_STORAGE_KEY,
  getTrainingOverview,
  getTrainingProfileConfig,
  getTrainingTypeStats,
  recordTrainingAttempt,
  readTrainingState,
} from "../src/utils/trainingEngine.js";

describe("autonomous training engine", () => {
  beforeEach(() => localStorage.clear());

  it("keeps independent histories for each exercise type", () => {
    recordTrainingAttempt({ type: "reconstruct", correct: true, surahNum: 1, ayatNum: 1, at: "2026-01-01T00:00:00.000Z" });
    recordTrainingAttempt({ type: "missing_word", correct: false, surahNum: 1, ayatNum: 2, at: "2026-01-01T00:00:00.000Z" });
    const state = readTrainingState();
    expect(state.attempts.reconstruct).toHaveLength(1);
    expect(state.attempts.missing_word).toHaveLength(1);
    expect(getTrainingTypeStats("reconstruct", state).accuracy).toBe(100);
    expect(getTrainingTypeStats("missing_word", state).accuracy).toBe(0);
  });

  it("updates spaced-repetition intervals after correct and incorrect answers", () => {
    recordTrainingAttempt({ type: "reconstruct", correct: true, at: "2026-01-01T00:00:00.000Z" });
    expect(readTrainingState().schedules.reconstruct.intervalDays).toBe(1);
    recordTrainingAttempt({ type: "reconstruct", correct: true, at: "2026-01-02T00:00:00.000Z" });
    expect(readTrainingState().schedules.reconstruct.intervalDays).toBe(3);
    recordTrainingAttempt({ type: "reconstruct", correct: false, at: "2026-01-03T00:00:00.000Z" });
    expect(readTrainingState().schedules.reconstruct.intervalDays).toBe(1);
    expect(readTrainingState().schedules.reconstruct.streak).toBe(0);
  });

  it("derives difficulty from the exercise's own accuracy history", () => {
    for (let i = 0; i < 12; i++) recordTrainingAttempt({ type: "reconstruct", correct: i < 11, at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() });
    expect(getTrainingTypeStats("reconstruct").difficulty).toBe("advanced");
    expect(getTrainingProfileConfig("child").dailyTarget).toBe(5);
    expect(getTrainingProfileConfig("expert").dailyTarget).toBe(20);
  });

  it("aggregates due reviews and never mixes quiz-only data", () => {
    recordTrainingAttempt({ type: "first_word", correct: true, at: "2026-01-01T00:00:00.000Z" });
    const state = readTrainingState();
    const overview = getTrainingOverview(state, new Date("2026-01-03T00:00:00.000Z"));
    expect(overview.dueTypes.map((item) => item.type)).toContain("first_word");
    expect(localStorage.getItem(TRAINING_STORAGE_KEY)).toContain("first_word");
    expect(state.attempts.next_verse).toBeUndefined();
  });

  it("rejects unknown types and malformed answers", () => {
    recordTrainingAttempt({ type: "not-a-question", correct: true });
    recordTrainingAttempt({ type: "reconstruct", correct: "yes" });
    expect(Object.keys(readTrainingState().attempts)).toHaveLength(0);
  });
});
