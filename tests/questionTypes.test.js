import { describe, expect, it } from "vitest";
import { QUESTION_TYPES, getQuestionType, compareOrderedItems } from "../src/utils/questionTypes.js";

describe("Reusable question type registry", () => {
  it("exposes unique question type IDs with descriptions and answer kinds", () => {
    const ids = QUESTION_TYPES.map(type => type.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getQuestionType("reconstruct_page").answerKind).toBe("ayat_sequence");
    expect(getQuestionType("match_ayat_number").renderer).toBe("matching");
    expect(getQuestionType("missing_word").answerKind).toBe("arabic_word");
    expect(getQuestionType("verse_number").answerKind).toBe("verse_number");
    expect(getQuestionType("does_not_exist")).toBeNull();
  });
});

describe("Ordered sequence correction", () => {
  it("marks only the misplaced word and preserves the correct suffix", () => {
    const result = compareOrderedItems(
      ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"],
      ["بِسْمِ", "الرَّحْمَٰنِ", "اللَّهِ", "الرَّحِيمِ"],
      (a, b) => a === b
    );

    expect(result.isCorrect).toBe(false);
    expect(result.actualStatuses).toEqual(["correct", "wrong", "correct", "correct"]);
    expect(result.missingExpected).toEqual([1]);
    expect(result.misplacedActual).toEqual([1]);
  });

  it("does not mark every following item wrong when one item is missing", () => {
    const result = compareOrderedItems(["a", "b", "c", "d"], ["a", "c", "d"]);
    expect(result.actualStatuses).toEqual(["correct", "correct", "correct"]);
    expect(result.missingExpected).toEqual([1]);
    expect(result.isCorrect).toBe(false);
  });

  it("handles duplicate tokens by occurrence rather than by a set", () => {
    const result = compareOrderedItems(["a", "b", "a", "c"], ["a", "a", "b", "c"]);
    expect(result.actualStatuses).toEqual(["correct", "wrong", "correct", "correct"]);
  });

  it("handles empty sequences", () => {
    expect(compareOrderedItems([], []).isCorrect).toBe(true);
    expect(compareOrderedItems(["a"], []).missingExpected).toEqual([0]);
  });
});
