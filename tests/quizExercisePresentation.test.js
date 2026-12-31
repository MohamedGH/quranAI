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

  it("styles the right-edge header bars menu trigger and popover compactly across desktop and mobile", () => {
    const triggerRule = appCss.match(/\.header-bars-trigger\{([^}]*)\}/)?.[1] || "";
    expect(triggerRule).toContain("inline-flex");
    expect(triggerRule).toContain("flex-shrink:0");
    expect(appCss).toContain(".header-bars-popover{");
    expect(appCss).toContain(".header-bars-switch{");
    expect(appCss).toContain(".header-bars-trigger .bar-toggle-label{ display:none; }");
    expect(appCss).toContain(".app.is-ui-edit-mode .header-actions");
  });

  it("defines CSS custom-property rules for verse list presentation modes and picker", () => {
    expect(appCss).toContain(".ayat-scroll[data-verse-presentation] .ayat-arabic");
    expect(appCss).toContain('.ayat-scroll[data-vp-border="card"] .ayat-row');
    expect(appCss).toContain('.ayat-scroll[data-vp-border="double"] .ayat-row');
    expect(appCss).toContain('.ayat-scroll[data-vp-border="accent"] .ayat-row');
    expect(appCss).toContain('.ayat-scroll[data-vp-border="none"] .ayat-row');
    expect(appCss).toContain('.ayat-scroll[data-vp-num-shape="diamond"] .ayat-row.selected .ayat-number-badge::before');
    expect(appCss).toContain(".ayat-scroll[data-verse-presentation] .ayat-row.selected");
    expect(appCss).toContain("background-image: none;");
    expect(appCss).toContain('.ayat-scroll[data-verse-presentation="classic"][data-vp-border="classic"][data-vp-selection="gold"] .ayat-row.current:not(.playing):not(.selected):not(.learned)');
    expect(appCss).toContain(".vp-live-bar");
    expect(appCss).toContain(".vp-live-chips");
    expect(appCss).toContain(".vp-live-tune-panel");
  });

  it("defines smooth open, close, and reduced-motion submenu animation rules", () => {
    expect(appCss).toContain(".submenu-anim-wrap.opening{");
    expect(appCss).toContain(".submenu-anim-wrap.open{");
    expect(appCss).toContain(".submenu-anim-wrap.closing{");
    expect(appCss).toContain(".submenu-anim-wrap.no-anim{");
    expect(appCss).toContain(".submenu-anim-wrap.opening .submenu-anim-inner");
    expect(appCss).toContain("pointer-events:none");
  });

  it("defines inline word-by-word discovery styles with reduced-motion fallback", () => {
    expect(appCss).toContain(".inline-discovery-wrap{");
    expect(appCss).toContain(".inline-discovery-wrap.is-animated.is-closing{");
    expect(appCss).toContain(".inline-discovery-wrap.no-anim .inline-discovery-word--revealed");
    expect(appCss).toContain(".inline-discovery-bar{");
    expect(appCss).toContain(".inline-discovery-word--hidden{");
    expect(appCss).toContain(".inline-discovery-word--revealed{");
    expect(appCss).toContain("min-height:max(42px,1.9em)");
    expect(appCss).toContain(".inline-discovery-part-group{");
    expect(appCss).toContain(".inline-discovery-hint-dot{");
    expect(appCss).toContain(".inline-discovery-btn--hints.is-active{");
    expect(appCss).toContain(".inline-discovery-btn--revise.is-active{");
    expect(appCss).toContain(".inline-discovery-revise-badge{");
    expect(appCss).toContain(".inline-discovery-word--revealed,");
  });

  it("defines Decouverte mode transitions with reduced-motion fallback and no transition:all", () => {
    expect(appCss).toContain(".decouverte-wrap{");
    expect(appCss).toContain(".decouverte-wrap.is-animated{");
    expect(appCss).toContain(".decouverte-word-chip{");
    expect(appCss).toContain(".decouverte-progress-fill{");
    expect(appCss).toContain(".decouverte-wrap.no-anim .decouverte-progress-fill{transition:none !important;}");
    expect(appCss).not.toMatch(/\.decouverte-(?:btn|tajweed-char|tajweed-pill|tajweed-card|word-chip|word-tajweed-badge|char-btn|part-btn|progress-fill)\{[^}]*transition:\s*all/);
  });

  it("enforces optimized compositor-friendly motion rules across app.css", () => {
    expect(appCss).not.toMatch(/transition\s*:\s*all\b/);
    expect(appCss).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{/);
    expect(appCss).toContain("@keyframes fadeIn{");
    expect(appCss).toContain("@keyframes toastPopIn{");
    expect(appCss).toMatch(/\.voice-toast\{[^}]*animation:toastPopIn/);
    expect(appCss).toMatch(/\.voice-help\{[^}]*animation:panelDropdownIn/);
    expect(appCss).toMatch(/\.coll-modal-overlay\{[^}]*animation:fadeIn/);
    expect(appCss).toMatch(/\.coll-modal\{[^}]*animation:panelDropdownIn/);

    const idleSubmenuRule = appCss.match(/\.submenu-anim-wrap\{([^}]*)\}/)?.[1] || "";
    expect(idleSubmenuRule).not.toContain("will-change");
    expect(appCss).toContain(".submenu-anim-wrap.opening .submenu-anim-inner{overflow:hidden;will-change:opacity,transform;backface-visibility:hidden;animation:submenuInnerIn");
    expect(appCss).toMatch(/\.submenu-anim-wrap\.closing \.submenu-anim-inner\{[^}]*will-change:opacity,transform/);
    expect(appCss).toMatch(/\.submenu-anim-wrap\.open\{[^}]*will-change:auto/);
    expect(appCss).toMatch(/\.inline-collapsible-wrap\.opening \.inline-collapsible-inner\{[^}]*will-change:opacity,transform/);
    expect(appCss).toMatch(/\.inline-collapsible-wrap\.open\{[^}]*will-change:auto/);
  });
});
