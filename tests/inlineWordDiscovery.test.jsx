// @vitest-environment jsdom
import React, { useState } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { describe, expect, it, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import {
  isDiscoveryActive,
  toggleDiscoveryForAyat,
  closeDiscoveryForAyat,
  revealNextDiscoveryWord,
  hideLastDiscoveryWord,
  toggleDiscoveryWordIndex,
  revealAllDiscoveryWords,
  hideAllDiscoveryWords,
  getDiscoverySnapshot,
} from "../src/utils/inlineWordDiscovery.js";
import { InlineWordDiscovery } from "../src/components/common/InlineWordDiscovery.jsx";

describe("Inline word-by-word discovery helpers", () => {
  it("toggles, reveals sequentially, hides, toggles single words, and closes cleanly", () => {
    const key = "1:1";
    let state = {};
    expect(isDiscoveryActive(state, key)).toBe(false);

    state = toggleDiscoveryForAyat(state, key);
    expect(isDiscoveryActive(state, key)).toBe(true);
    expect(getDiscoverySnapshot(state, key, 4)).toMatchObject({
      active: true,
      revealedCount: 0,
      totalWords: 4,
      noneRevealed: true,
      allRevealed: false,
      nextIndex: 0,
    });

    state = revealNextDiscoveryWord(state, key, 4);
    state = revealNextDiscoveryWord(state, key, 4);
    expect(getDiscoverySnapshot(state, key, 4).revealedIndices).toEqual([0, 1]);

    // Toggle an out-of-order word individually
    state = toggleDiscoveryWordIndex(state, key, 3, 4);
    expect(getDiscoverySnapshot(state, key, 4).revealedIndices).toEqual([0, 1, 3]);
    expect(getDiscoverySnapshot(state, key, 4).nextIndex).toBe(2);

    // Reveal next fills the gap at index 2
    state = revealNextDiscoveryWord(state, key, 4);
    expect(getDiscoverySnapshot(state, key, 4)).toMatchObject({
      revealedIndices: [0, 1, 2, 3],
      allRevealed: true,
      nextIndex: -1,
    });

    // Hide last removes index 3
    state = hideLastDiscoveryWord(state, key, 4);
    expect(getDiscoverySnapshot(state, key, 4).revealedIndices).toEqual([0, 1, 2]);

    // Hide all resets to empty while staying active
    state = hideAllDiscoveryWords(state, key);
    expect(isDiscoveryActive(state, key)).toBe(true);
    expect(getDiscoverySnapshot(state, key, 4).revealedCount).toBe(0);

    // Reveal all shows every word
    state = revealAllDiscoveryWords(state, key, 4);
    expect(getDiscoverySnapshot(state, key, 4).allRevealed).toBe(true);

    // Close removes the key
    state = closeDiscoveryForAyat(state, key);
    expect(isDiscoveryActive(state, key)).toBe(false);
    expect(getDiscoverySnapshot(state, key, 4).revealedCount).toBe(0);
  });
});

describe("InlineWordDiscovery interactive component", () => {
  afterEach(() => {
    cleanup();
  });

  function Harness() {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"];
    const wbw = ["Au nom", "d'Allah", "Tout Miséricordieux", "Très Miséricordieux"];
    const [map, setMap] = useState({ "1:1": { revealedIndices: [] } });
    const snap = getDiscoverySnapshot(map, "1:1", words.length);
    if (!snap.active) return <div data-testid="discovery-closed">closed</div>;
    return (
      <InlineWordDiscovery
        ayatNum={1}
        words={words}
        revealedSet={snap.revealedSet}
        wbwWords={wbw}
        onToggleWord={(wi) => setMap((prev) => toggleDiscoveryWordIndex(prev, "1:1", wi, words.length))}
        onRevealNext={() => setMap((prev) => revealNextDiscoveryWord(prev, "1:1", words.length))}
        onHideLast={() => setMap((prev) => hideLastDiscoveryWord(prev, "1:1", words.length))}
        onRevealAll={() => setMap((prev) => revealAllDiscoveryWords(prev, "1:1", words.length))}
        onHideAll={() => setMap((prev) => hideAllDiscoveryWords(prev, "1:1"))}
        onClose={() => setMap((prev) => closeDiscoveryForAyat(prev, "1:1"))}
      />
    );
  }

  it("reveals words sequentially, peeks individual masked words, toggles reveal/hide all, and closes", () => {
    render(<Harness />);

    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("0/4");
    expect(screen.getByTestId("inline-discovery-word-1-0").getAttribute("data-revealed")).toBe("false");
    expect(screen.getByTestId("inline-discovery-prev-1").hasAttribute("disabled")).toBe(true);

    // Reveal first word sequentially
    fireEvent.click(screen.getByTestId("inline-discovery-next-1"));
    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("1/4");
    expect(screen.getByTestId("inline-discovery-word-1-0").textContent).toBe("بِسْمِ");
    expect(screen.getByTestId("inline-discovery-word-1-0").getAttribute("title")).toContain("Au nom");

    // Click masked word 3 directly to peek
    fireEvent.click(screen.getByTestId("inline-discovery-word-1-2"));
    expect(screen.getByTestId("inline-discovery-word-1-2").getAttribute("data-revealed")).toBe("true");
    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("2/4");

    // Hide last removes word 3
    fireEvent.click(screen.getByTestId("inline-discovery-prev-1"));
    expect(screen.getByTestId("inline-discovery-word-1-2").getAttribute("data-revealed")).toBe("false");
    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("1/4");

    // Reveal all then hide all
    fireEvent.click(screen.getByTestId("inline-discovery-reveal-all-1"));
    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("4/4");
    expect(screen.getByTestId("inline-discovery-next-1").hasAttribute("disabled")).toBe(true);

    fireEvent.click(screen.getByTestId("inline-discovery-hide-all-1"));
    expect(screen.getByTestId("inline-discovery-progress-1").textContent).toContain("0/4");

    // Close discovery mode
    fireEvent.click(screen.getByTestId("inline-discovery-close-1"));
    expect(screen.getByTestId("discovery-closed")).toBeTruthy();
  });

  it("integrates toggle button, UI Editor slot, and App.jsx/CSS wiring", () => {
    const app = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const appCss = readFileSync(resolve(cwd(), "src/components/common/app.css"), "utf8");

    expect(app).toContain('elementId="ayatInlineDiscoveryToggle"');
    expect(app).toContain("data-testid={`inline-discovery-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain("<InlineWordDiscovery");
    expect(app).toContain("closeDiscoveryForAyat(prev, ayatCompositeKey)");
    expect(appCss).toContain(".inline-discovery-wrap{");
    expect(appCss).toContain(".inline-discovery-word--hidden{");
    expect(appCss).toContain(".inline-discovery-word--revealed{");
    expect(app).toContain("wordDecorations={discoveryWordDecorations}");
    expect(app).toContain("resolveGlobalWordStyle");
    expect(app).toContain("buildGlobalWordVisualStyle");
    expect(appCss).toContain(".inline-discovery-part-group{");
    expect(appCss).toContain(".inline-discovery-hint-dot{");
  });

  it("preserves global word colors, phrase/rule/root metadata, Tajwid chars, parts, and toggleable masked hints", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"];
    const wordDecorations = [
      {
        wbwHint: "Au nom",
        globalWordColor: "#ff7eb3",
        resolvedStyle: {
          color: "#ff7eb3",
          icon: "★",
          label: "Mot clé",
          phraseId: "phr-1",
          ruleId: "rule-9",
          sharedRoot: "سمو",
          sharedRootCount: 3,
        },
        visual: {
          color: "#ff7eb3",
          background: "rgba(255, 126, 179, 0.16)",
          borderBottom: "2px solid #ff7eb3",
          fontWeight: 700,
        },
        part: {
          id: "p1",
          name: "Ouverture",
          color: "#5bc8f5",
          bg: "rgba(91, 200, 245, 0.14)",
          borderColor: "#5bc8f5",
          templateName: "Intro",
          templateColor: "#c878ff",
        },
      },
      {
        tajweedChars: [
          { ch: "ا", style: null },
          { ch: "ل", style: { color: "#10b981" } },
        ],
        part: {
          id: "p1",
          name: "Ouverture",
          color: "#5bc8f5",
          bg: "rgba(91, 200, 245, 0.14)",
          borderColor: "#5bc8f5",
          templateName: "Intro",
          templateColor: "#c878ff",
        },
      },
      {
        isHl: true,
        visual: { color: "#ffd166", background: "rgba(255, 209, 102, 0.13)" },
      },
    ];

    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={1}
        words={words}
        revealedSet={new Set()}
        wordDecorations={wordDecorations}
        showParts={true}
      />
    );

    // Part frame and top-left template badge stay intact even when all words are hidden
    expect(screen.getByTestId("inline-discovery-part-p1")).toBeTruthy();
    expect(screen.getByTestId("inline-discovery-part-badge-p1").textContent).toContain("Intro");

    // Color hint dots appear by default on decorated masked words
    expect(screen.getByTestId("inline-discovery-hint-dot-1-0")).toBeTruthy();
    expect(screen.getByTestId("inline-discovery-hint-dot-1-2")).toBeTruthy();

    // Toggling hints off hides the masked dots for pure blind recall
    fireEvent.click(screen.getByTestId("inline-discovery-hints-toggle-1"));
    expect(screen.queryByTestId("inline-discovery-hint-dot-1-0")).toBeNull();
    expect(screen.queryByTestId("inline-discovery-hint-dot-1-2")).toBeNull();

    // Revealed words preserve global color, data attributes, icon, tooltip, and Tajwid per-char spans
    rerender(
      <InlineWordDiscovery
        ayatNum={1}
        words={words}
        revealedSet={new Set([0, 1, 2])}
        wordDecorations={wordDecorations}
        showParts={true}
      />
    );

    const w0 = screen.getByTestId("inline-discovery-word-1-0");
    expect(w0.getAttribute("data-global-word-color")).toBe("#ff7eb3");
    expect(w0.getAttribute("data-global-phrase-id")).toBe("phr-1");
    expect(w0.getAttribute("data-global-rule-id")).toBe("rule-9");
    expect(w0.getAttribute("data-shared-root")).toBe("سمو");
    expect(w0.getAttribute("data-shared-root-count")).toBe("3");
    expect(w0.textContent).toContain("★");
    expect(w0.getAttribute("title")).toContain("Mot clé");
    expect(w0.getAttribute("title")).toContain("Modèle : Intro");
    expect(w0.style.color).toBe("rgb(255, 126, 179)");

    const w1 = screen.getByTestId("inline-discovery-word-1-1");
    expect(w1.innerHTML).toContain("rgb(16, 185, 129)");
  });

  it("supports marking words to revise inside discovery mode and keeps the toolbar discovery button icon-only", () => {
    function ReviseDiscoveryHarness() {
      const words = ["بِسْمِ", "اللَّهِ", "الرَّحِيمِ"];
      const [map, setMap] = useState({ "1:1": { revealedIndices: [0] } });
      const [reviseMode, setReviseMode] = useState(true);
      const [reviseSet, setReviseSet] = useState(new Set());
      const snap = getDiscoverySnapshot(map, "1:1", words.length);
      const wordDecorations = words.map((_, wi) => ({ isRevW: reviseSet.has(wi) }));
      return (
        <InlineWordDiscovery
          ayatNum={1}
          words={words}
          revealedSet={snap.revealedSet}
          wordDecorations={wordDecorations}
          reviseMode={reviseMode}
          onToggleReviseMode={() => setReviseMode((v) => !v)}
          onToggleReviseWord={(wi) =>
            setReviseSet((prev) => {
              const next = new Set(prev);
              if (next.has(wi)) next.delete(wi);
              else next.add(wi);
              return next;
            })
          }
          onToggleWord={(wi) => setMap((prev) => toggleDiscoveryWordIndex(prev, "1:1", wi, words.length))}
        />
      );
    }

    render(<ReviseDiscoveryHarness />);
    expect(screen.getByTestId("inline-discovery-revise-indicator-1").textContent).toContain("0 à réviser");

    // Clicking a revealed word toggles toRevise instead of hiding it
    fireEvent.click(screen.getByTestId("inline-discovery-word-1-0"));
    expect(screen.getByTestId("inline-discovery-word-1-0").getAttribute("data-revealed")).toBe("true");
    expect(screen.getByTestId("inline-discovery-word-1-0").getAttribute("data-revise-marked")).toBe("true");
    expect(screen.getByTestId("inline-discovery-revise-badge-1-0")).toBeTruthy();
    expect(screen.getByTestId("inline-discovery-revise-indicator-1").textContent).toContain("1 à réviser");

    // Clicking a masked word still reveals it
    fireEvent.click(screen.getByTestId("inline-discovery-word-1-1"));
    expect(screen.getByTestId("inline-discovery-word-1-1").getAttribute("data-revealed")).toBe("true");

    // Turning revise mode off makes clicking a revealed word hide it again
    fireEvent.click(screen.getByTestId("inline-discovery-revise-mode-1"));
    expect(screen.queryByTestId("inline-discovery-revise-indicator-1")).toBeNull();
    fireEvent.click(screen.getByTestId("inline-discovery-word-1-1"));
    expect(screen.getByTestId("inline-discovery-word-1-1").getAttribute("data-revealed")).toBe("false");

    // App.jsx renders icon-only 👁 button (no "Découverte" label inside) and 🔖 revise button
    const app = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const eyeStart = app.indexOf('data-testid={`inline-discovery-toggle-${ayat.numberInSurah}`}');
    const eyeEnd = app.indexOf("</button>", eyeStart);
    const eyeBlock = app.slice(eyeStart, eyeEnd);
    expect(eyeBlock).toContain("👁");
    expect(eyeBlock).not.toContain("> Découverte");
    expect(app).toContain('elementId="ayatInlineReviseToggle"');
    expect(app).toContain("data-testid={`inline-revise-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain("data-testid={`inline-revise-word-${ayat.numberInSurah}-${wi}`}");
  });

  it("renders group envelopes for grouped parts and preserves empty local groups during discovery", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحِيمِ"];
    const wordDecorations = [
      {
        part: {
          id: "p1",
          name: "Nom",
          groupId: "g1",
          groupName: "Groupe A",
          groupColor: "#5bc8f5",
        },
      },
      {
        part: {
          id: "p1",
          name: "Nom",
          groupId: "g1",
          groupName: "Groupe A",
          groupColor: "#5bc8f5",
        },
      },
      {},
    ];
    const partGroups = [
      { id: "g1", name: "Groupe A", color: "#5bc8f5" },
      { id: "g-empty", name: "Groupe vide", color: "#ffd166" },
    ];

    render(
      <InlineWordDiscovery
        ayatNum={1}
        words={words}
        revealedSet={new Set([0])}
        wordDecorations={wordDecorations}
        partGroups={partGroups}
        groupCatalog={partGroups}
        showParts={true}
      />
    );

    const groupEnvelope = screen.getByTestId("inline-discovery-group-g1");
    expect(groupEnvelope).toBeTruthy();
    expect(groupEnvelope.textContent).toContain("Groupe A");
    expect(groupEnvelope.querySelector('[data-testid="inline-discovery-part-p1"]')).toBeTruthy();

    const emptyGroup = screen.getByTestId("inline-discovery-group-g-empty");
    expect(emptyGroup).toBeTruthy();
    expect(emptyGroup.textContent).toContain("Groupe vide");
  });

  it("applies toggleable transition classes without transition:all and respects reduced motion in CSS", () => {
    const words = ["بِسْمِ", "اللَّهِ"];
    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={2}
        words={words}
        revealedSet={new Set([0])}
        animEnabled={true}
      />
    );
    const animatedPanel = screen.getByTestId("inline-discovery-panel-2");
    expect(animatedPanel.getAttribute("data-discovery-anim")).toBe("on");
    expect(animatedPanel.className).toContain("is-animated");

    rerender(
      <InlineWordDiscovery
        ayatNum={2}
        words={words}
        revealedSet={new Set([0])}
        animEnabled={false}
      />
    );
    const staticPanel = screen.getByTestId("inline-discovery-panel-2");
    expect(staticPanel.getAttribute("data-discovery-anim")).toBe("off");
    expect(staticPanel.className).toContain("no-anim");

    rerender(
      <InlineWordDiscovery
        ayatNum={2}
        words={words}
        revealedSet={new Set([0])}
        reviseMode={true}
        animEnabled={true}
      />
    );
    expect(screen.getByTestId("inline-discovery-revise-indicator-2").className).toContain("inline-mode-transition");

    const app = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const fsModal = readFileSync(resolve(cwd(), "src/components/common/AyatFullScreenModal.jsx"), "utf8");
    const appCss = readFileSync(resolve(cwd(), "src/components/common/app.css"), "utf8");
    expect(app).toContain("animEnabled={submenuAnimationEnabled}");
    expect(app).toContain('isClosing={unifiedInlineMode === "discovery" && isDiscoveryClosingHere}');
    expect(app).toContain("closeDiscoveryWithTransition");
    expect(fsModal).toContain("<InlineWordDiscovery");
    expect(fsModal).toContain('data-testid={`fs-inline-discovery-toggle-${currentAyatNum}`}');
    expect(fsModal).toContain("isClosing={isDiscoveryClosingHere}");
    expect(appCss).toContain(".inline-discovery-wrap.is-animated{");
    expect(appCss).toContain(".inline-discovery-wrap.is-animated.is-closing{");
    expect(appCss).toContain(".inline-discovery-wrap.no-anim,");
    expect(appCss).toContain(".inline-discovery-word{display:inline-flex;align-items:center;justify-content:center;cursor:pointer;border-radius:8px;padding:2px 9px;min-height:max(42px,1.9em);");
    expect(appCss).not.toMatch(/\.inline-discovery-(?:bar|btn|part-group|group-box|word)\{[^}]*transition:\s*all/);
  });

  it("transitions the discovery bar collapsible cleanly through opening, closing, and reduced-motion states", () => {
    const words = ["بِسْمِ", "اللَّهِ"];
    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={3}
        words={words}
        revealedSet={new Set()}
        animEnabled={true}
        isClosing={false}
      />
    );
    expect(screen.getByTestId("inline-discovery-panel-3").getAttribute("data-discovery-state")).toBe("open");
    expect(screen.getByTestId("inline-discovery-bar-collapsible-3").getAttribute("data-collapsible-state")).toBe("opening");

    rerender(
      <InlineWordDiscovery
        ayatNum={3}
        words={words}
        revealedSet={new Set()}
        animEnabled={true}
        isClosing={true}
      />
    );
    const closingPanel = screen.getByTestId("inline-discovery-panel-3");
    expect(closingPanel.getAttribute("data-discovery-state")).toBe("closing");
    expect(closingPanel.className).toContain("is-closing");
    expect(screen.getByTestId("inline-discovery-bar-collapsible-3").getAttribute("data-collapsible-state")).toBe("closing");

    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: true, media: "(prefers-reduced-motion: reduce)" });
    try {
      rerender(
        <InlineWordDiscovery
          ayatNum={3}
          words={words}
          revealedSet={new Set([0])}
          animEnabled={true}
          isClosing={false}
        />
      );
      const reducedPanel = screen.getByTestId("inline-discovery-panel-3");
      expect(reducedPanel.getAttribute("data-discovery-anim")).toBe("off");
      expect(reducedPanel.className).toContain("no-anim");
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });

  it("reuses the exact same text DOM nodes across reading, decoupage, discovery, revise, wordColor, highlight, and unknown modes", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"];
    const wordDecorations = words.map((_, wi) => ({
      globalWordColor: wi === 1 ? "#10b981" : null,
      isHl: wi === 2,
      isUnk: wi === 0,
      isRevW: wi === 1,
      part: wi < 2
        ? { id: "p1", name: "Début", learned: false, bg: "rgba(62,184,160,.12)", borderColor: "#3eb8a0" }
        : null,
    }));
    const onWordAction = vi.fn();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { container, rerender } = render(
        <InlineWordDiscovery
          ayatNum={5}
          mode="reading"
          words={words}
          revealedSet={new Set([0])}
          wordDecorations={wordDecorations}
          showParts={true}
          animEnabled={false}
          onWordAction={onWordAction}
        />
      );

      const getWordNodes = () => Array.from(container.querySelectorAll(".ayat-word-node"));
      const initialNodes = getWordNodes();
      expect(initialNodes).toHaveLength(3);
      initialNodes.forEach((el, wi) => {
        expect(el.getAttribute("data-ayat-word-index")).toBe(String(wi));
        expect(el.getAttribute("data-word-mode")).toBe("reading");
      });

      const modes = ["decoupage", "discovery", "revise", "wordColor", "highlight", "unknown", "discovery", "reading"];
      for (const nextMode of modes) {
        rerender(
          <InlineWordDiscovery
            ayatNum={5}
            mode={nextMode}
            words={words}
            revealedSet={new Set([0])}
            wordDecorations={wordDecorations.map((meta, wi) => (
              wi === 0
                ? {
                    ...meta,
                    visual: {
                      borderTop: "1px solid #ff7eb3",
                      borderRight: "1px solid #ff7eb3",
                      borderBottom: "2px solid #ff7eb3",
                      borderLeft: "1px solid #ff7eb3",
                    },
                  }
                : meta
            ))}
            showParts={true}
            animEnabled={false}
            isSelecting={nextMode === "decoupage"}
            partSelectStep={nextMode === "decoupage" ? "start" : null}
            onWordAction={onWordAction}
            onToggleWord={vi.fn()}
          />
        );
        const currentNodes = getWordNodes();
        expect(currentNodes).toHaveLength(3);
        currentNodes.forEach((el, wi) => {
          expect(el).toBe(initialNodes[wi]);
          expect(el.getAttribute("data-word-mode")).toBe(nextMode);
        });

        if (nextMode === "discovery") {
          // Hidden word keeps an invisible ghost copy of the real word text to prevent width/height shifts
          const hiddenWord = currentNodes[1];
          expect(hiddenWord.getAttribute("data-revealed")).toBe("false");
          const ghost = hiddenWord.querySelector(".inline-discovery-word-ghost");
          expect(ghost).toBeTruthy();
          expect(ghost.getAttribute("aria-hidden")).toBe("true");
          expect(ghost.textContent).toBe("اللَّهِ");
          // Revealed word renders without a ghost duplicate so textContent stays exact
          const revealedWord = currentNodes[0];
          expect(revealedWord.getAttribute("data-revealed")).toBe("true");
          expect(revealedWord.querySelector(".inline-discovery-word-ghost")).toBeNull();
          expect(revealedWord.textContent).toBe("بِسْمِ");
        }
      }

      // Verify zero React shorthand/non-shorthand border conflicts across all mode switches
      const borderConflicts = errorSpy.mock.calls.filter((args) =>
        args.some((a) => typeof a === "string" && a.includes("shorthand"))
      );
      expect(borderConflicts).toEqual([]);

      // Verify interactive click forwarding on unified non-discovery mode
      rerender(
        <InlineWordDiscovery
          ayatNum={5}
          mode="decoupage"
          words={words}
          revealedSet={new Set([0])}
          wordDecorations={wordDecorations}
          showParts={true}
          animEnabled={false}
          isSelecting={true}
          partSelectStep="start"
          onWordAction={onWordAction}
        />
      );
      fireEvent.click(getWordNodes()[2]);
      expect(onWordAction).toHaveBeenCalledTimes(1);
      expect(onWordAction.mock.calls[0][1]).toBe(2);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("permet de supprimer une partie en mode InlineWordDiscovery par bouton direct ou clic sans casser le clic mot", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"];
    const wordDecorations = [
      { part: { id: "p-inline-1", index: 0, name: "Début", groupId: null, bg: "rgba(201,168,76,0.18)", borderColor: "#c9a84c" } },
      { part: { id: "p-inline-1", index: 0, name: "Début", groupId: null, bg: "rgba(201,168,76,0.18)", borderColor: "#c9a84c" } },
      { part: null },
    ];
    const onDeletePart = vi.fn();
    const onToggleWord = vi.fn();

    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={6}
        mode="discovery"
        words={words}
        revealedSet={new Set([0, 1])}
        wordDecorations={wordDecorations}
        showParts={true}
        animEnabled={false}
        onToggleWord={onToggleWord}
        onDeletePart={onDeletePart}
        canDeletePartsInline={true}
        isPartDeleteMode={false}
      />
    );

    // Clic sur le bouton poubelle supprime la partie sans déclencher toggle mot
    fireEvent.click(screen.getByTestId("inline-discovery-delete-part-btn-p-inline-1"));
    expect(onDeletePart).toHaveBeenCalledTimes(1);
    expect(onDeletePart.mock.calls[0][0].id).toBe("p-inline-1");
    expect(onToggleWord).not.toHaveBeenCalled();

    // En mode suppression par clic, cliquer sur la carte partie supprime aussi
    rerender(
      <InlineWordDiscovery
        ayatNum={6}
        mode="discovery"
        words={words}
        revealedSet={new Set([0, 1])}
        wordDecorations={wordDecorations}
        showParts={true}
        animEnabled={false}
        onToggleWord={onToggleWord}
        onDeletePart={onDeletePart}
        canDeletePartsInline={false}
        isPartDeleteMode={true}
      />
    );
    fireEvent.click(screen.getByTestId("inline-discovery-part-p-inline-1"));
    expect(onDeletePart).toHaveBeenCalledTimes(2);
  });

  it("places toolbar and feedback above words in center mode and below words in left/right modes", () => {
    const words = ["بِسْمِ", "اللَّهِ"];
    const toolbar = <div data-testid="mock-toolbar">toolbar</div>;
    const feedbackBanner = <div data-testid="mock-feedback">feedback</div>;

    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={7}
        mode="discovery"
        controlsPlacement="center"
        words={words}
        revealedSet={new Set([0, 1])}
        animEnabled={false}
        toolbar={toolbar}
        feedbackBanner={feedbackBanner}
      />
    );

    const wordsCenter = screen.getByTestId("inline-discovery-words-7");
    const toolbarCenter = screen.getByTestId("mock-toolbar");
    expect(screen.getByTestId("inline-discovery-panel-7").getAttribute("data-controls-placement")).toBe("center");
    // In center mode, toolbar precedes words in DOM order
    expect(toolbarCenter.compareDocumentPosition(wordsCenter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    rerender(
      <InlineWordDiscovery
        ayatNum={7}
        mode="discovery"
        controlsPlacement="left"
        words={words}
        revealedSet={new Set([0, 1])}
        animEnabled={false}
        toolbar={toolbar}
        feedbackBanner={feedbackBanner}
      />
    );

    const panelLeft = screen.getByTestId("inline-discovery-panel-7");
    const wordsLeft = screen.getByTestId("inline-discovery-words-7");
    const toolbarLeft = screen.getByTestId("mock-toolbar");
    const feedbackLeft = screen.getByTestId("mock-feedback");
    expect(panelLeft.getAttribute("data-controls-placement")).toBe("left");
    expect(panelLeft.className).toContain("is-controls-left");
    // In left mode, words precede toolbar & feedback
    expect(wordsLeft.compareDocumentPosition(toolbarLeft) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(wordsLeft.compareDocumentPosition(feedbackLeft) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    rerender(
      <InlineWordDiscovery
        ayatNum={7}
        mode="discovery"
        controlsPlacement="right"
        words={words}
        revealedSet={new Set([0, 1])}
        animEnabled={false}
        toolbar={toolbar}
        feedbackBanner={feedbackBanner}
      />
    );

    const panelRight = screen.getByTestId("inline-discovery-panel-7");
    const wordsRight = screen.getByTestId("inline-discovery-words-7");
    const toolbarRight = screen.getByTestId("mock-toolbar");
    expect(panelRight.getAttribute("data-controls-placement")).toBe("right");
    expect(panelRight.className).toContain("is-controls-right");
    expect(wordsRight.compareDocumentPosition(toolbarRight) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("highlights silenced words prominently in reading, revise, and discovery modes when globalSilencedSet is active", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"];
    const { rerender } = render(
      <InlineWordDiscovery
        ayatNum={8}
        mode="reading"
        words={words}
        revealedSet={new Set()}
        animEnabled={false}
        globalSilencedSet={new Set([1])}
        globalSilenceMode="skip"
      />
    );

    const w0Read = screen.getByTestId("inline-word-8-0");
    const w1Read = screen.getByTestId("inline-word-8-1");
    expect(w0Read.className).not.toContain("is-silenced-word");
    expect(w1Read.className).toContain("is-silenced-word");
    expect(w1Read.className).toContain("is-global-silenced-word");
    expect(w1Read.getAttribute("data-silenced")).toBe("true");
    expect(w1Read.getAttribute("data-global-silenced")).toBe("true");
    expect(w1Read.getAttribute("data-silence-mode")).toBe("skip");
    expect(screen.getByTestId("inline-global-mute-badge-8-1").textContent).toBe("🔇");

    // Works in revise mode without hiding revise badge
    rerender(
      <InlineWordDiscovery
        ayatNum={8}
        mode="revise"
        words={words}
        revealedSet={new Set()}
        wordDecorations={[{ isRevW: false }, { isRevW: true }, { isRevW: false }]}
        animEnabled={false}
        globalSilencedSet={new Set([1])}
        globalSilenceMode="mute"
      />
    );
    const w1Rev = screen.getByTestId("inline-revise-word-8-1");
    expect(w1Rev.className).toContain("is-silenced-word");
    expect(w1Rev.className).toContain("is-global-silenced-word");
    expect(w1Rev.getAttribute("data-silence-mode")).toBe("mute");
    expect(screen.getByTestId("inline-global-mute-badge-8-1")).toBeTruthy();

    // Works in discovery mode for both revealed and masked words
    rerender(
      <InlineWordDiscovery
        ayatNum={8}
        mode="discovery"
        words={words}
        revealedSet={new Set([1])}
        animEnabled={false}
        globalSilencedSet={new Set([0, 1])}
        globalSilenceMode="mute"
      />
    );
    const discMasked = screen.getByTestId("inline-discovery-word-8-0");
    const discRevealed = screen.getByTestId("inline-discovery-word-8-1");
    expect(discMasked.className).toContain("is-silenced-word");
    expect(discMasked.className).toContain("is-global-silenced-word");
    expect(discRevealed.className).toContain("is-silenced-word");
    expect(screen.getByTestId("inline-global-mute-badge-8-0")).toBeTruthy();
    expect(screen.getByTestId("inline-global-mute-badge-8-1")).toBeTruthy();
  });
});

