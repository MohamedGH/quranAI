import { describe, expect, it } from "vitest";
import { QUESTION_TYPES, getQuestionType, isQuestionTypeId, compareOrderedItems, validateQuestionPayload } from "../src/utils/questionTypes.js";

describe("Reusable question type registry", () => {
  it("exposes unique question type IDs with descriptions and answer kinds", () => {
    const ids = QUESTION_TYPES.map(type => type.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getQuestionType("reconstruct_page").answerKind).toBe("ayat_sequence");
    expect(getQuestionType("match_ayat_number").renderer).toBe("matching");
    expect(getQuestionType("missing_word").answerKind).toBe("arabic_word");
    expect(getQuestionType("verse_number").answerKind).toBe("verse_number");
    expect(getQuestionType("find_surah").answerKind).toBe("surah_number");
    expect(getQuestionType("does_not_exist")).toBeNull();
    expect(isQuestionTypeId("missing_word")).toBe(true);
    expect(isQuestionTypeId("not-a-real-exercise")).toBe(false);
    expect(isQuestionTypeId(null)).toBe(false);
  });
});

describe("Question payload type validation", () => {
  it("accepts numeric answers only for verse-number questions", () => {
    expect(validateQuestionPayload({ type: "next_verse", answer: "115" }).valid).toBe(true);
    expect(validateQuestionPayload({ type: "next_verse", answer: "blabla" }).valid).toBe(false);
    expect(validateQuestionPayload({ type: "find_ayat", answer: "115" }).valid).toBe(true);
  });

  it("requires numeric surah identifiers and numeric options", () => {
    expect(validateQuestionPayload({
      type: "find_surah",
      answer: "2",
      options: [1, 2, 3, 4],
    }).valid).toBe(true);
    expect(validateQuestionPayload({
      type: "find_surah",
      answer: "2",
      options: [1, "blabla", 3],
    }).valid).toBe(false);
  });

  it("requires structured entries for page and ayat matching questions", () => {
    const entries = [
      { id: "2:1", sn: 2, ayatNum: 1, text: "الم" },
      { id: "2:2", sn: 2, ayatNum: 2, text: "ذَٰلِكَ الْكِتَابُ" },
    ];
    expect(validateQuestionPayload({ type: "reconstruct_page", entries }).valid).toBe(true);
    expect(validateQuestionPayload({ type: "match_ayat_number", entries }).valid).toBe(true);
    expect(validateQuestionPayload({ type: "match_ayat_number", entries: [{ id: "x", text: "" }] }).valid).toBe(false);
  });

  it("accepts cross-surah comparison entries without requiring verse IDs", () => {
    expect(validateQuestionPayload({
      type: "compare_verse",
      answer: "1, 2",
      entries: [
        { sn: 1, text: "الْحَمْدُ لِلَّهِ", name: "Al-Fatiha" },
        { sn: 2, text: "الم", name: "Al-Baqara" },
      ],
    }).valid).toBe(true);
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
    expect(result.actualStatuses).toEqual(["correct", "correct", "wrong", "correct"]);
    expect(result.missingExpected).toEqual([1]);
    expect(result.misplacedActual).toEqual([2]);
  });

  it("does not mark every following item wrong when one item is missing", () => {
    const result = compareOrderedItems(["a", "b", "c", "d"], ["a", "c", "d"]);
    expect(result.actualStatuses).toEqual(["correct", "correct", "correct"]);
    expect(result.missingExpected).toEqual([1]);
    expect(result.isCorrect).toBe(false);
  });

  it("handles duplicate tokens by occurrence rather than by a set", () => {
    const result = compareOrderedItems(["a", "b", "a", "c"], ["a", "a", "b", "c"]);
    expect(result.actualStatuses).toEqual(["correct", "correct", "wrong", "correct"]);
  });

  it("handles empty sequences", () => {
    expect(compareOrderedItems([], []).isCorrect).toBe(true);
    expect(compareOrderedItems(["a"], []).missingExpected).toEqual([0]);
  });
});
