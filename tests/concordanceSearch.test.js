import { describe, expect, it } from "vitest";
import {
  extractAyatText,
  isCurrentConcordanceSearch,
  resolveConcordanceAyatText,
} from "../src/utils/concordanceSearch.js";

describe("concordance asynchronous search guard", () => {
  it("accepts results only for the current non-empty search", () => {
    expect(isCurrentConcordanceSearch(4, 4, "الله")).toBe(true);
  });

  it("rejects results from a previous search after the query changes", () => {
    expect(isCurrentConcordanceSearch(4, 5, "الله")).toBe(false);
  });

  it("rejects results after the search field is cleared or too short", () => {
    expect(isCurrentConcordanceSearch(5, 5, "")).toBe(false);
    expect(isCurrentConcordanceSearch(5, 5, "ا")).toBe(false);
  });
});

describe("concordance ayat text resolution", () => {
  it("extracts plain string text from strings or verse objects without throwing", () => {
    expect(extractAyatText("بِسْمِ اللَّهِ")).toBe("بِسْمِ اللَّهِ");
    expect(extractAyatText({ num: 1, text: "الْحَمْدُ لِلَّهِ" })).toBe("الْحَمْدُ لِلَّهِ");
    expect(extractAyatText(null)).toBe("");
    expect(extractAyatText({ num: 2 })).toBe("");
    expect(extractAyatText(42)).toBe("");
  });

  it("resolves the exact 1-indexed ayat from fetchSurahSimple array payloads", () => {
    const cachedArray = [
      { num: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
      { num: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
    ];
    expect(resolveConcordanceAyatText(cachedArray, { numberInSurah: 1, text: "" })).toBe(
      "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"
    );
    expect(resolveConcordanceAyatText(cachedArray, { numberInSurah: 2, text: "" })).toBe(
      "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"
    );
  });

  it("supports plain object maps and falls back to ayat.text when missing", () => {
    const cachedMap = { 1: "قُلْ هُوَ اللَّهُ أَحَدٌ" };
    expect(resolveConcordanceAyatText(cachedMap, { numberInSurah: 1, text: "fallback" })).toBe(
      "قُلْ هُوَ اللَّهُ أَحَدٌ"
    );
    expect(resolveConcordanceAyatText(cachedMap, { numberInSurah: 99, text: "fallback" })).toBe(
      "fallback"
    );
    expect(resolveConcordanceAyatText(null, { numberInSurah: 1, text: { num: 1, text: "nested" } })).toBe(
      "nested"
    );
  });
});

