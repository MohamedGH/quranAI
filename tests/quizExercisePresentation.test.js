import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const quizSource = readFileSync(resolve(process.cwd(), "src/components/questions/QuestionsMode.jsx"), "utf8");
const appCss = readFileSync(resolve(process.cwd(), "src/components/common/app.css"), "utf8");

describe("Specialized quiz exercise presentation", () => {
  const types = [
    "reconstruct",
    "compare_verse",
    "find_surah",
    "unknown_word",
    "unknown_pick",
    "revise_part",
    "page_structure",
    "reconstruct_page",
    "match_ayat_number",
    "first_contact",
  ];

  it("adds a stable presentation scope based on the active question type", () => {
    expect(quizSource).toContain("quiz-exercise-stage--${q.type}");
    for (const component of [
      "ReconstructQuestion",
      "CompareVerseQuestion",
      "FindSurahQuestion",
      "UnknownWordQuestion",
      "UnknownPickQuestion",
      "RevisePartQuestion",
      "PageStructureQuestion",
      "SequenceReconstructionQuestion",
      "MatchAyatNumberQuestion",
      "FirstContactQuestion",
    ]) {
      expect(quizSource).toContain(component);
    }
  });

  it("defines a dedicated layout for every specialized exercise", () => {
    for (const type of types) {
      expect(appCss).toContain(`.quiz-exercise-stage--${type}`);
    }
  });

  it("keeps touch targets, keyboard focus and mobile layouts accessible", () => {
    expect(appCss).toContain("min-height: 44px");
    expect(appCss).toContain("button:focus-visible");
    expect(appCss).toContain("@media (max-width: 600px)");
    expect(appCss).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
