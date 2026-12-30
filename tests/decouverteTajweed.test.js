// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { Provider } from "react-redux";
import { store, uiActions } from "../src/store.js";
import { DecouverteMode } from "../src/components/modes/DecouverteMode.jsx";
import { INLINE_COLLAPSIBLE_OPEN_MS, INLINE_COLLAPSIBLE_CLOSE_MS } from "../src/components/common/AnimatedWrappers.jsx";
import { extractAyatTajweedTimestamps } from "../src/utils/tajweedAudioCoach.js";
import { scanAyatTajweed } from "../src/utils/tajweedRules.js";

describe("DecouverteMode Tajweed Rule Integration", () => {
  it("detects Tajweed rules for an ayat in decouverte mode", () => {
    // Ayat 3 of Al-Ikhlas: "لَمْ يَلِدْ وَلَمْ يُولَدْ" (Qalqala on Dal)
    const ayatText = "لَمْ يَلِدْ وَلَمْ يُولَدْ";
    const rules = extractAyatTajweedTimestamps(ayatText, null);
    expect(Array.isArray(rules)).toBe(true);

    // Should find Qalqala on Dal in يَلِدْ and يُولَدْ
    const dalQalqala = rules.find(r => r.char === 'د' || r.ruleId === 'qalqala');
    expect(dalQalqala).toBeDefined();
    expect(dalQalqala.ruleNameFr).toBe("Qalqala");
  });

  it("correctly groups Tajweed rules by word index for inline discovery badges", () => {
    const ayatText = "مِنۢ بَعْدِ مَآ أَصَابَهُم";
    const rules = extractAyatTajweedTimestamps(ayatText, null);

    const wordMap = {};
    rules.forEach(r => {
      if (r.wordIdx != null) {
        if (!wordMap[r.wordIdx]) wordMap[r.wordIdx] = [];
        wordMap[r.wordIdx].push(r);
      }
    });

    // Word 0 "مِنۢ" should have Iqlab rule
    expect(wordMap[0]).toBeDefined();
    expect(wordMap[0][0].ruleId).toBe("iqlab");
    expect(wordMap[0][0].matchedWith).toBe("ب");
  });

  it("handles verses with no major rules gracefully", () => {
    const plainText = "وَكَتَبْنَا";
    const rules = extractAyatTajweedTimestamps(plainText, null);
    expect(Array.isArray(rules)).toBe(true);
  });

  it("includes rule description (ruleDescFr) and formatted speech for each rule", () => {
    const ayatText = "لَمْ يَلِدْ وَلَمْ يُولَدْ";
    const rules = extractAyatTajweedTimestamps(ayatText, null);
    expect(rules.length).toBeGreaterThan(0);
    rules.forEach(rule => {
      expect(rule.ruleDescFr).toBeDefined();
      expect(typeof rule.ruleDescFr).toBe("string");
      expect(rule.ruleDescFr.length).toBeGreaterThan(0);
      expect(rule.speechFr).toBeDefined();
      expect(rule.color).toBeDefined();
    });
  });

  it("accurately detects Tajweed rules for Submenu mode badges", () => {
    const ayatWithRules = "لَمْ يَلِدْ وَلَمْ يُولَدْ";
    const count = scanAyatTajweed(ayatWithRules).length;
    expect(count).toBeGreaterThan(0);

    const ayatWithoutMajorRules = "كَتَبَ";
    const countNone = scanAyatTajweed(ayatWithoutMajorRules).length;
    expect(countNone).toBe(0);
  });
});

describe("DecouverteMode smooth transitions & layout-shift prevention", () => {
  const sampleAyat = {
    number: 6222,
    numberInSurah: 3,
    text: "لَمْ يَلِدْ وَلَمْ يُولَدْ",
  };

  beforeEach(() => {
    vi.useFakeTimers();
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
  });

  it("smoothly opens and closes marking hint, Tajweed drawers, letter picker, and quiz without transition:all", () => {
    const decouverteSource = readFileSync(resolve(cwd(), "src/components/modes/DecouverteMode.jsx"), "utf8");
    expect(decouverteSource).not.toMatch(/transition:\s*['"]all\b/);

    render(
      React.createElement(
        Provider,
        { store },
        React.createElement(DecouverteMode, {
          ayat: sampleAyat,
          surahNum: 112,
          ld: {},
          setLData: vi.fn(),
          audioUrl: null,
          timestamps: null,
        })
      )
    );

    const panel = screen.getByTestId("decouverte-mode-panel");
    expect(panel.getAttribute("data-decouverte-anim")).toBe("on");
    expect(panel.className).toContain("is-animated");

    // 1. Word reveal keeps stable .decouverte-word-chip class and marks revealed state
    expect(screen.getByTestId("decouverte-word-0").getAttribute("data-revealed")).toBe("false");
    fireEvent.click(screen.getByTestId("decouverte-next-word"));
    expect(screen.getByTestId("decouverte-word-0").getAttribute("data-revealed")).toBe("true");
    expect(screen.getByTestId("decouverte-word-0").className).toContain("decouverte-word-chip--revealed");

    // 2. Marking mode banner animates open and stays mounted during closing phase before unmounting
    fireEvent.click(screen.getByTestId("decouverte-mark-mode-toggle"));
    expect(screen.getByTestId("decouverte-mark-hint-collapsible").getAttribute("data-collapsible-state")).toBe("opening");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS); });
    expect(screen.getByTestId("decouverte-mark-hint-collapsible").getAttribute("data-collapsible-state")).toBe("open");

    fireEvent.click(screen.getByTestId("decouverte-mark-mode-toggle"));
    expect(screen.getByTestId("decouverte-mark-hint-collapsible").getAttribute("data-collapsible-state")).toBe("closing");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS); });
    expect(screen.queryByTestId("decouverte-mark-hint-collapsible")).toBeNull();

    // 3. Tajweed summary pills and detailed drawer animate open and close cleanly
    fireEvent.click(screen.getByTestId("decouverte-tajweed-toggle"));
    expect(screen.getByTestId("decouverte-tajweed-summary-collapsible").getAttribute("data-collapsible-state")).toBe("opening");
    expect(screen.getByTestId("decouverte-tajweed-drawer-collapsible").getAttribute("data-collapsible-state")).toBe("opening");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS); });
    fireEvent.click(screen.getByTestId("decouverte-tajweed-toggle"));
    expect(screen.getByTestId("decouverte-tajweed-drawer-collapsible").getAttribute("data-collapsible-state")).toBe("closing");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS); });
    expect(screen.queryByTestId("decouverte-tajweed-drawer-collapsible")).toBeNull();

    // 4. Inline letter picker expands and keeps last word content intact while closing
    fireEvent.click(screen.getByTestId("decouverte-word-expand-1"));
    expect(screen.getByTestId("decouverte-letter-picker")).toBeTruthy();
    expect(screen.getByTestId("decouverte-letter-picker-collapsible").getAttribute("data-collapsible-state")).toBe("opening");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS); });
    fireEvent.click(screen.getByTestId("decouverte-letter-picker-close"));
    expect(screen.getByTestId("decouverte-letter-picker-collapsible").getAttribute("data-collapsible-state")).toBe("closing");
    expect(screen.getByTestId("decouverte-letter-picker")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS); });
    expect(screen.queryByTestId("decouverte-letter-picker")).toBeNull();

    // 5. Quiz Premier Contact drawer expands and collapses cleanly
    fireEvent.click(screen.getByTestId("decouverte-quiz-toggle"));
    expect(screen.getByTestId("decouverte-quiz-collapsible").getAttribute("data-collapsible-state")).toBe("opening");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS); });
    fireEvent.click(screen.getByTestId("decouverte-quiz-toggle"));
    expect(screen.getByTestId("decouverte-quiz-collapsible").getAttribute("data-collapsible-state")).toBe("closing");
    act(() => { vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS); });
    expect(screen.queryByTestId("decouverte-quiz-collapsible")).toBeNull();
  });

  it("disables animations immediately when submenuAnimationEnabled is off or prefers-reduced-motion is active", () => {
    store.dispatch(uiActions.setSubmenuAnimationEnabled(false));
    const renderDecouverte = () =>
      React.createElement(
        Provider,
        { store },
        React.createElement(DecouverteMode, {
          ayat: sampleAyat,
          surahNum: 112,
          ld: {},
          setLData: vi.fn(),
          audioUrl: null,
          timestamps: null,
        })
      );

    const { rerender } = render(renderDecouverte());

    const staticPanel = screen.getByTestId("decouverte-mode-panel");
    expect(staticPanel.getAttribute("data-decouverte-anim")).toBe("off");
    expect(staticPanel.className).toContain("no-anim");

    // Closing a collapsible unmounts immediately with zero delay
    fireEvent.click(screen.getByTestId("decouverte-quiz-toggle"));
    expect(screen.getByTestId("decouverte-quiz-collapsible").className).toContain("no-anim");
    fireEvent.click(screen.getByTestId("decouverte-quiz-toggle"));
    expect(screen.queryByTestId("decouverte-quiz-collapsible")).toBeNull();

    // Re-enable setting but enable prefers-reduced-motion
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
    vi.stubGlobal("matchMedia", vi.fn((query) => ({
      matches: String(query).includes("prefers-reduced-motion: reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));

    rerender(renderDecouverte());

    expect(screen.getByTestId("decouverte-mode-panel").getAttribute("data-decouverte-anim")).toBe("off");
    expect(screen.getByTestId("decouverte-mode-panel").className).toContain("no-anim");
  });
});
