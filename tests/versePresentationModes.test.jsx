// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, screen, cleanup, act } from "@testing-library/react";
import { INLINE_COLLAPSIBLE_OPEN_MS, INLINE_COLLAPSIBLE_CLOSE_MS } from "../src/components/common/AnimatedWrappers.jsx";
import { Provider } from "react-redux";
import { store, sel, uiActions } from "../src/store.js";
import { VersePresentationPicker } from "../src/components/common/VersePresentationPicker.jsx";
import {
  DEFAULT_VERSE_PRESENTATION_MODE,
  VERSE_CALLIGRAPHY_FONTS,
  VERSE_BORDER_STYLES,
  VERSE_NUMBER_SHAPES,
  VERSE_PRESENTATION_MODES,
  VERSE_SELECTION_THEMES,
  buildVersePresentationStyle,
  normalizeVersePresentationOverrides,
  resolveVersePresentation,
  resolveVersePresentationModeId,
} from "../src/utils/versePresentationModes.js";

describe("Verse List Presentation Modes (calligraphy, spacing, borders, selection)", () => {
  beforeEach(() => {
    store.dispatch(uiActions.resetVersePresentation());
    store.dispatch(uiActions.resetAyatFontSize());
    store.dispatch(uiActions.resetUiElementsVisibility());
  });

  afterEach(() => {
    cleanup();
  });

  it("exposes 8 distinct frozen presentation presets covering varied calligraphy, spacing, borders, and selection themes", () => {
    expect(VERSE_PRESENTATION_MODES).toHaveLength(8);
    expect(Object.isFrozen(VERSE_PRESENTATION_MODES)).toBe(true);

    const ids = new Set(VERSE_PRESENTATION_MODES.map((m) => m.id));
    expect(ids.size).toBe(8);
    expect(ids.has("classic")).toBe(true);
    expect(ids.has("mushaf")).toBe(true);
    expect(ids.has("naskh")).toBe(true);
    expect(ids.has("cards")).toBe(true);
    expect(ids.has("compact")).toBe(true);
    expect(ids.has("manuscript")).toBe(true);
    expect(ids.has("minimal")).toBe(true);
    expect(ids.has("focus")).toBe(true);

    const uniqueFonts = new Set(VERSE_PRESENTATION_MODES.map((m) => m.fontId));
    const uniqueBorders = new Set(VERSE_PRESENTATION_MODES.map((m) => m.borderStyle));
    const uniqueShapes = new Set(VERSE_PRESENTATION_MODES.map((m) => m.numberShape));
    const uniqueThemes = new Set(VERSE_PRESENTATION_MODES.map((m) => m.selectionThemeId));
    expect(uniqueFonts.size).toBeGreaterThanOrEqual(4);
    expect(uniqueBorders.size).toBeGreaterThanOrEqual(4);
    expect(uniqueShapes.size).toBeGreaterThanOrEqual(4);
    expect(uniqueThemes.size).toBeGreaterThanOrEqual(4);

    expect(VERSE_CALLIGRAPHY_FONTS.length).toBeGreaterThanOrEqual(5);
    expect(VERSE_BORDER_STYLES.length).toBeGreaterThanOrEqual(5);
    expect(VERSE_NUMBER_SHAPES.length).toBeGreaterThanOrEqual(5);
    expect(VERSE_SELECTION_THEMES.length).toBeGreaterThanOrEqual(6);
  });

  it("falls back safely for unknown mode ids and clamps invalid custom overrides", () => {
    expect(resolveVersePresentationModeId("unknown-mode")).toBe(DEFAULT_VERSE_PRESENTATION_MODE);
    expect(resolveVersePresentationModeId(null)).toBe(DEFAULT_VERSE_PRESENTATION_MODE);
    expect(resolveVersePresentationModeId("mushaf")).toBe("mushaf");

    const normalized = normalizeVersePresentationOverrides({
      fontId: "nonexistent-font",
      numberSize: 99,
      numberShape: "triangle",
      lineHeight: 0.5,
      verseGap: 100,
      borderStyle: "neon",
      selectionThemeId: "teal",
    });
    expect(normalized).toEqual({
      numberSize: 48,
      lineHeight: 1.45,
      verseGap: 28,
      selectionThemeId: "teal",
    });
  });

  it("resolves CSS custom properties for active preset and overrides without mutating defaults", () => {
    const base = resolveVersePresentation("mushaf");
    expect(base.fontId).toBe("scheherazade");
    expect(base.numberShape).toBe("diamond");
    expect(base.hasOverrides).toBe(false);

    const custom = resolveVersePresentation("mushaf", {
      fontId: "noto-naskh",
      numberSize: 40,
      lineHeight: 2.6,
      verseGap: 16,
      borderStyle: "card",
      selectionThemeId: "violet",
    });
    expect(custom.fontId).toBe("noto-naskh");
    expect(custom.numberSize).toBe(40);
    expect(custom.lineHeight).toBe(2.6);
    expect(custom.verseGap).toBe(16);
    expect(custom.borderStyle).toBe("card");
    expect(custom.selectionThemeId).toBe("violet");
    expect(custom.hasOverrides).toBe(true);

    const vars = buildVersePresentationStyle(custom);
    expect(vars["--vp-font-family"]).toContain("Noto Naskh Arabic");
    expect(vars["--vp-number-size"]).toBe("40px");
    expect(vars["--vp-line-height"]).toBe("2.6");
    expect(vars["--vp-verse-gap"]).toBe("16px");
    expect(vars["--vp-accent"]).toBe("#a855f7");
  });

  it("renders inline live VersePresentationPicker with quick cycling, preset chips, collapsible fine-tune tray, and reset", () => {
    vi.useFakeTimers();
    try {
      render(
      <Provider store={store}>
        <VersePresentationPicker />
      </Provider>
    );

    expect(screen.getByTestId("verse-presentation-picker")).toBeTruthy();
    expect(screen.queryByTestId("verse-presentation-preview")).toBeNull();
    expect(screen.queryByTestId("verse-presentation-tune-panel")).toBeNull();
    expect(screen.queryByTestId("verse-presentation-reset")).toBeNull();

    // Quick next / prev cycling without opening any menu
    fireEvent.click(screen.getByTestId("verse-presentation-next"));
    expect(sel.versePresentationMode(store.getState())).toBe("mushaf");
    fireEvent.click(screen.getByTestId("verse-presentation-prev"));
    expect(sel.versePresentationMode(store.getState())).toBe("classic");
    fireEvent.click(screen.getByTestId("verse-presentation-prev"));
    expect(sel.versePresentationMode(store.getState())).toBe("focus");

    // Direct chip click updates preset and font size immediately
    fireEvent.click(screen.getByTestId("verse-presentation-mode-cards"));
    expect(sel.versePresentationMode(store.getState())).toBe("cards");
    expect(sel.ayatFontSize(store.getState())).toBe(31);
    expect(screen.getByTestId("verse-presentation-reset")).toBeTruthy();

    // Expand non-blocking fine-tune tray
    const tuneBtn = screen.getByTestId("verse-presentation-toggle-tune");
    expect(tuneBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(tuneBtn);
    expect(tuneBtn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("verse-presentation-tune-panel")).toBeTruthy();

    fireEvent.click(screen.getByTestId("vp-font-lateef"));
    fireEvent.click(screen.getByTestId("vp-border-double"));
    fireEvent.click(screen.getByTestId("vp-shape-diamond"));
    fireEvent.click(screen.getByTestId("vp-selection-emerald"));
    fireEvent.change(screen.getByTestId("vp-slider-font-size"), { target: { value: "36" } });
    fireEvent.change(screen.getByTestId("vp-slider-number-size"), { target: { value: "42" } });
    fireEvent.change(screen.getByTestId("vp-slider-line-height"), { target: { value: "2.5" } });
    fireEvent.change(screen.getByTestId("vp-slider-verse-gap"), { target: { value: "18" } });

    expect(sel.ayatFontSize(store.getState())).toBe(36);
    expect(sel.versePresentationOverrides(store.getState())).toEqual({
      fontId: "lateef",
      borderStyle: "double",
      numberShape: "diamond",
      selectionThemeId: "emerald",
      numberSize: 42,
      lineHeight: 2.5,
      verseGap: 18,
    });

    // Reset restores default preset, overrides, and font size
    fireEvent.click(screen.getByTestId("verse-presentation-reset"));
    expect(sel.versePresentationMode(store.getState())).toBe("classic");
    expect(sel.versePresentationOverrides(store.getState())).toEqual({});
    expect(sel.ayatFontSize(store.getState())).toBe(32);

    // Collapse fine-tune tray cleanly; keep it mounted while the exit animation runs.
    fireEvent.click(tuneBtn);
    expect(document.querySelector(".vp-live-tune-collapse")?.getAttribute("data-collapsible-state")).toBe("closing");
    expect(screen.getByTestId("verse-presentation-tune-panel")).toBeTruthy();
    act(() => vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS));
    expect(screen.queryByTestId("verse-presentation-tune-panel")).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("supports defaultTuneOpen when mounting the inline live VersePresentationPicker with fine-tune controls expanded", () => {
    render(
      <Provider store={store}>
        <VersePresentationPicker defaultTuneOpen={true} />
      </Provider>
    );

    expect(screen.getByTestId("verse-presentation-tune-panel")).toBeTruthy();
    fireEvent.click(screen.getByTestId("verse-presentation-mode-manuscript"));
    expect(sel.versePresentationMode(store.getState())).toBe("manuscript");
    expect(sel.ayatFontSize(store.getState())).toBe(34);
  });
  it("retains the fine-tune panel through close animation and removes it only after completion", () => {
    vi.useFakeTimers();
    try {
      store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
      render(
        <Provider store={store}>
          <VersePresentationPicker />
        </Provider>
      );

      const toggle = screen.getByTestId("verse-presentation-toggle-tune");
      fireEvent.click(toggle);
      act(() => vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS));
      expect(screen.getByTestId("verse-presentation-tune-panel")).toBeTruthy();

      fireEvent.click(toggle);
      const closingWrapper = document.querySelector(".vp-live-tune-collapse");
      expect(closingWrapper?.getAttribute("data-collapsible-state")).toBe("closing");
      expect(screen.getByTestId("verse-presentation-tune-panel")).toBeTruthy();

      act(() => vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS));
      expect(screen.queryByTestId("verse-presentation-tune-panel")).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

});
