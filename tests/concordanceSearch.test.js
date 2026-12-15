import { describe, expect, it } from "vitest";
import { isCurrentConcordanceSearch } from "../src/utils/concordanceSearch.js";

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
