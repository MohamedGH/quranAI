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

  it("sets enlarged 32px default Arabic font token and high-contrast low_vision rules", () => {
    expect(appCss).toContain("--ayat-font-size:32px");
    expect(appCss).toContain("font-size:var(--ayat-font-size, 32px)");
    expect(appCss).toContain(".ux-profile-low_vision");
    expect(appCss).toContain(".header-ux-badge.ux-low_vision");
  });

  it("allows desktop header navigation bar to expand beyond 500px to fit all icons cleanly", () => {
    const headerNavRule = appCss.match(/\.header-nav\{([^}]*)\}/)?.[1] || "";
    expect(headerNavRule).toContain("max-width:none");
    expect(headerNavRule).not.toContain("max-width:500px");
    expect(appCss).toContain(".ui-edit-header-nav-slot{flex:1 1 auto;min-width:0;max-width:100%;}");
    expect(appCss).toContain("@media (max-width:1360px) and (min-width:1081px)");
  });
});
