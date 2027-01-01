// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { store, uiActions, sel, setLDataThunk } from "../src/store.js";
import { Provider } from "react-redux";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { SurahAllOptionsModal } from "../src/components/common/SurahAllOptionsModal.jsx";
import { getTajweedStyleForChar, isIkhfa, isIqlab, isGhunnah, resolveTajweedRenderOptions } from "../src/utils/tajweedRules.js";

describe("SurahHeader Tajweed Drawer & Rule Activation", () => {
  beforeEach(() => {
    // Reset all Tajweed rules to false
    if (sel.showQalqala(store.getState())) store.dispatch(uiActions.toggleQalqala());
    if (sel.showMadd(store.getState())) store.dispatch(uiActions.toggleMadd());
    if (sel.showIzhar(store.getState())) store.dispatch(uiActions.toggleIzhar());
    if (sel.showIdgham(store.getState())) store.dispatch(uiActions.toggleIdgham());
    if (sel.showIkhfa(store.getState())) store.dispatch(uiActions.toggleIkhfa());
    if (sel.showIqlab(store.getState())) store.dispatch(uiActions.toggleIqlab());
    if (sel.showGhunnah(store.getState())) store.dispatch(uiActions.toggleGhunnah());
    if (sel.showTajweedTone(store.getState())) store.dispatch(uiActions.toggleTajweedTone());
  });

  it("allows Ikhfa (IRFA) to be activated and toggled in Redux store", () => {
    expect(sel.showIkhfa(store.getState())).toBe(false);

    // Click toggle in SurahHeader
    store.dispatch(uiActions.toggleIkhfa());
    expect(sel.showIkhfa(store.getState())).toBe(true);

    // Click toggle again to deactivate
    store.dispatch(uiActions.toggleIkhfa());
    expect(sel.showIkhfa(store.getState())).toBe(false);
  });

  it("allows Iqlab (IQLAB) to be activated and toggled in Redux store", () => {
    expect(sel.showIqlab(store.getState())).toBe(false);

    // Click toggle in SurahHeader
    store.dispatch(uiActions.toggleIqlab());
    expect(sel.showIqlab(store.getState())).toBe(true);

    // Click toggle again to deactivate
    store.dispatch(uiActions.toggleIqlab());
    expect(sel.showIqlab(store.getState())).toBe(false);
  });

  it("allows Ghunnah (ROUHNAA) to be activated and toggled in Redux store", () => {
    expect(sel.showGhunnah(store.getState())).toBe(false);

    // Click toggle in SurahHeader
    store.dispatch(uiActions.toggleGhunnah());
    expect(sel.showGhunnah(store.getState())).toBe(true);

    // Click toggle again to deactivate
    store.dispatch(uiActions.toggleGhunnah());
    expect(sel.showGhunnah(store.getState())).toBe(false);
  });

  it("computes active rules count including Ikhfa, Iqlab, Ghunnah (activeTjCount / 8)", () => {
    const getActiveCount = (s) => [
      sel.showQalqala(s),
      sel.showMadd(s),
      sel.showIzhar(s),
      sel.showIdgham(s),
      sel.showIkhfa(s),
      sel.showIqlab(s),
      sel.showGhunnah(s),
      sel.showTajweedTone(s),
    ].filter(Boolean).length;

    expect(getActiveCount(store.getState())).toBe(0);

    store.dispatch(uiActions.toggleIkhfa());
    store.dispatch(uiActions.toggleIqlab());
    store.dispatch(uiActions.toggleGhunnah());

    expect(getActiveCount(store.getState())).toBe(3);
  });

  it("activates and deactivates all 8 rules simultaneously using toggle-all logic", () => {
    const s = store.getState;
    const isAnyActive = () =>
      sel.showQalqala(s()) ||
      sel.showMadd(s()) ||
      sel.showIzhar(s()) ||
      sel.showIdgham(s()) ||
      sel.showIkhfa(s()) ||
      sel.showIqlab(s()) ||
      sel.showGhunnah(s()) ||
      sel.showTajweedTone(s());

    expect(isAnyActive()).toBe(false);

    // Simulate "✓ TOUT ACTIVER" in SurahHeader
    const activateAll = () => {
      if (!sel.showTajweedTone(s())) store.dispatch(uiActions.toggleTajweedTone());
      if (!sel.showQalqala(s())) store.dispatch(uiActions.toggleQalqala());
      if (!sel.showMadd(s())) store.dispatch(uiActions.toggleMadd());
      if (!sel.showIzhar(s())) store.dispatch(uiActions.toggleIzhar());
      if (!sel.showIdgham(s())) store.dispatch(uiActions.toggleIdgham());
      if (!sel.showIkhfa(s())) store.dispatch(uiActions.toggleIkhfa());
      if (!sel.showIqlab(s())) store.dispatch(uiActions.toggleIqlab());
      if (!sel.showGhunnah(s())) store.dispatch(uiActions.toggleGhunnah());
    };

    activateAll();

    expect(sel.showQalqala(s())).toBe(true);
    expect(sel.showMadd(s())).toBe(true);
    expect(sel.showIzhar(s())).toBe(true);
    expect(sel.showIdgham(s())).toBe(true);
    expect(sel.showIkhfa(s())).toBe(true);
    expect(sel.showIqlab(s())).toBe(true);
    expect(sel.showGhunnah(s())).toBe(true);
    expect(sel.showTajweedTone(s())).toBe(true);

    // Simulate "✕ DÉSACTIVER TOUT" in SurahHeader
    const deactivateAll = () => {
      if (sel.showTajweedTone(s())) store.dispatch(uiActions.toggleTajweedTone());
      if (sel.showQalqala(s())) store.dispatch(uiActions.toggleQalqala());
      if (sel.showMadd(s())) store.dispatch(uiActions.toggleMadd());
      if (sel.showIzhar(s())) store.dispatch(uiActions.toggleIzhar());
      if (sel.showIdgham(s())) store.dispatch(uiActions.toggleIdgham());
      if (sel.showIkhfa(s())) store.dispatch(uiActions.toggleIkhfa());
      if (sel.showIqlab(s())) store.dispatch(uiActions.toggleIqlab());
      if (sel.showGhunnah(s())) store.dispatch(uiActions.toggleGhunnah());
    };

    deactivateAll();

    expect(isAnyActive()).toBe(false);
  });

  it("renders correct styling for Ikhfa, Iqlab, and Ghunnah when activated independently", () => {
    // Noon with Shaddah (Ghunnah)
    const inna = ["إ", "ِ", "ن", "ّ", "َ"];
    const ghunnahStyle = getTajweedStyleForChar(inna, 2, {
      showGhunnah: true,
      showIzhar: false,
      showIdgham: false,
    });
    expect(ghunnahStyle).not.toBeNull();
    expect(ghunnahStyle.color).toBe("#10b981");

    // Nun Sakinah before Ba (Iqlab)
    const iqlabLetters = ["م", "ِ", "ن", "ۢ", " ", "ب", "َ", "ع", "ْ", "د", "ِ"];
    const iqlabStyle = getTajweedStyleForChar(iqlabLetters, 2, {
      showIqlab: true,
    });
    expect(iqlabStyle).not.toBeNull();
    expect(iqlabStyle.color).toBe("#2dd4bf");

    // Nun Sakinah before Qaf (Ikhfa)
    const ikhfaLetters = ["م", "ِ", "ن", " ", "ق", "َ", "ب", "ْ", "ل", "ِ"];
    const ikhfaStyle = getTajweedStyleForChar(ikhfaLetters, 2, {
      showIkhfa: true,
    });
    expect(ikhfaStyle).not.toBeNull();
    expect(ikhfaStyle.color).toBe("#c084fc");
  });
});

describe("Chaddah (Shaddah) Tajweed Toggle", () => {
  it("supports toggling and explicitly setting showShadda in Redux store", () => {
    const initial = sel.showShadda(store.getState());
    expect(initial).toBe(true);

    store.dispatch(uiActions.toggleShadda());
    expect(sel.showShadda(store.getState())).toBe(false);

    store.dispatch(uiActions.toggleShadda());
    expect(sel.showShadda(store.getState())).toBe(true);

    store.dispatch(uiActions.setShowShadda(false));
    expect(sel.showShadda(store.getState())).toBe(false);

    // Restore default true state for subsequent tests
    store.dispatch(uiActions.setShowShadda(true));
    expect(sel.showShadda(store.getState())).toBe(true);
  });

  it("highlights Shaddah only when showShadda is enabled", () => {
    const rabb = ["ر", "َ", "ب", "ّ", "ِ"];

    const enabledStyle = getTajweedStyleForChar(rabb, 2, {
      showShadda: true,
      showQalqala: false,
      showMadd: false,
      showIzhar: false,
      showIdgham: false,
      showIkhfa: false,
      showIqlab: false,
      showGhunnah: false,
      showTajweedTone: false,
    });
    expect(enabledStyle).not.toBeNull();
    expect(enabledStyle.fontWeight).toBe(700);

    const disabledStyle = getTajweedStyleForChar(rabb, 2, {
      showShadda: false,
      showQalqala: false,
      showMadd: false,
      showIzhar: false,
      showIdgham: false,
      showIkhfa: false,
      showIqlab: false,
      showGhunnah: false,
      showTajweedTone: false,
    });
    expect(disabledStyle).toBeNull();
  });
});

describe("Font scale 16-72px and Mode Malvoyant controls across header/options UI", () => {
  it("exposes max 72px slider limits and 1-click low_vision toggles in SurahHeader, SurahAllOptionsModal, and OptionsModal", () => {
    const surahHeader = readFileSync(new URL("../src/components/common/SurahHeader.jsx", import.meta.url), "utf8");
    const surahAllOptions = readFileSync(new URL("../src/components/common/SurahAllOptionsModal.jsx", import.meta.url), "utf8");
    const optionsModal = readFileSync(new URL("../src/components/sync/OptionsModal.jsx", import.meta.url), "utf8");

    expect(surahHeader).toContain('data-testid="surah-drawer-toggle-low-vision"');
    expect(surahHeader).toContain("max={MAX_AYAT_FONT_SIZE}");
    expect(surahHeader).toContain("RÉINITIALISER ({DEFAULT_AYAT_FONT_SIZE}px)");

    expect(surahAllOptions).toContain('data-testid="surah-options-toggle-low-vision"');
    expect(surahAllOptions).toContain("max={MAX_AYAT_FONT_SIZE}");
    expect(surahAllOptions).toContain("DÉFAUT ({DEFAULT_AYAT_FONT_SIZE}px)");

    expect(optionsModal).toContain('testId="options-toggle-low-vision"');
    expect(optionsModal).toContain("max={MAX_AYAT_FONT_SIZE}");
    expect(optionsModal).toContain("MAX_AYAT_FONT_SIZE");
  });

  it("exposes the Racine action in the SurahHeader bar with UI Editor toggle, scope panel, and toggleable word info & recurrence tab", () => {
    const surahHeader = readFileSync(new URL("../src/components/common/SurahHeader.jsx", import.meta.url), "utf8");
    const rootSlots = surahHeader.match(/elementId="surahActRoot"/g) || [];
    expect(rootSlots.length).toBe(2);
    expect(surahHeader).toContain('elementId="surahRootInfoTab"');
    expect(surahHeader).toContain('data-testid="surah-header-root-btn"');
    expect(surahHeader).toContain('data-testid="surah-header-root-panel"');
    expect(surahHeader).toContain('data-testid="surah-header-root-info-tab-toggle"');
    expect(surahHeader).toContain('data-testid="surah-header-root-info-tab-panel"');
    expect(surahHeader).toContain('data-testid="root-info-recurrence-count"');
    expect(surahHeader).toContain("buildRootInfoEntries");
    expect(surahHeader).toContain("data-testid={`surah-header-root-scope-${scope.id}`}");
    expect(surahHeader).toContain('data-testid="surah-header-clear-focused-root"');
    expect(surahHeader).toContain("onRootHighlightScopeChange?.(scope.id)");
  });

  it("keeps VersePresentationPicker out of the blocking SurahHeader drawer and SurahAllOptionsModal", () => {
    const surahHeader = readFileSync(new URL("../src/components/common/SurahHeader.jsx", import.meta.url), "utf8");
    const surahAllOptions = readFileSync(new URL("../src/components/common/SurahAllOptionsModal.jsx", import.meta.url), "utf8");

    expect(surahHeader).not.toContain("VersePresentationPicker");
    expect(surahHeader).not.toContain("allOptionsInitialTab");
    expect(surahAllOptions).not.toContain("VersePresentationPicker");
  });

  it("exposes UI-Editor-wrapped submenu animation toggles in OptionsModal and SurahAllOptionsModal", () => {
    const surahAllOptions = readFileSync(new URL("../src/components/common/SurahAllOptionsModal.jsx", import.meta.url), "utf8");
    const optionsModal = readFileSync(new URL("../src/components/sync/OptionsModal.jsx", import.meta.url), "utf8");

    expect(optionsModal).toContain('elementId="submenuAnimationToggle"');
    expect(optionsModal).toContain("EditableUiSlot");
    expect(optionsModal).toContain('testId="options-toggle-submenu-animation"');

    expect(surahAllOptions).toContain('elementId="submenuAnimationToggle"');
    expect(surahAllOptions).toContain("EditableUiSlot");
    expect(surahAllOptions).toContain('data-testid="surah-options-toggle-submenu-animation"');
  });

  it("exposes priority Mode Tajwid globally in SurahHeader/OptionsModal and per-ayat with fullscreen parity in AyatFullScreenModal", () => {
    const surahHeader = readFileSync(new URL("../src/components/common/SurahHeader.jsx", import.meta.url), "utf8");
    const optionsModal = readFileSync(new URL("../src/components/sync/OptionsModal.jsx", import.meta.url), "utf8");
    const fullScreen = readFileSync(new URL("../src/components/common/AyatFullScreenModal.jsx", import.meta.url), "utf8");

    expect(surahHeader).toContain('data-testid="surah-header-toggle-tajweed-mode"');
    expect(surahHeader).toContain("dispatch(uiActions.toggleTajweedMode())");

    expect(optionsModal).toContain('elementId="ayatInlineTajweedToggle"');
    expect(optionsModal).toContain('testId="options-toggle-tajweed-mode"');
    expect(optionsModal).toContain("dispatch(uiActions.toggleTajweedMode())");

    expect(fullScreen).toContain('id="btn-fs-header-tajweed-mode"');
    expect(fullScreen).toContain('data-testid="fullscreen-inline-tajweed-toggle"');
    expect(fullScreen).toContain('id="btn-fs-tajweed-mode"');
    expect(fullScreen).toContain('elementId="ayatInlineTajweedToggle"');
    expect(fullScreen).toContain("const isAyatTajweedModeHere = Boolean(ld?.tajweedMode);");
    expect(fullScreen).toContain("tajweedMode: Boolean(storeTajweedMode || isAyatTajweedModeHere)");
    expect(fullScreen).toContain("setLData(fsAyatSurahNum, ayat.numberInSurah");
    expect(fullScreen).toContain("resolveTajweedRenderOptions");

    // Verify functional isolation: activating Tajwid on ayat 1:2 only affects 1:2, not 1:3
    store.dispatch(uiActions.setTajweedMode(false));
    store.dispatch(setLDataThunk(1, 2, (prev) => ({ ...prev, tajweedMode: true })));
    store.dispatch(setLDataThunk(1, 3, (prev) => ({ ...prev, tajweedMode: false })));

    const globalTajweed = sel.tajweedMode(store.getState());
    const ldAyat2 = store.getState().learn.data["1:2"];
    const ldAyat3 = store.getState().learn.data["1:3"];

    const optsAyat2 = resolveTajweedRenderOptions({
      tajweedMode: Boolean(globalTajweed || ldAyat2?.tajweedMode),
      tajweedColorsEnabled: false,
      showShadda: false,
    });
    const optsAyat3 = resolveTajweedRenderOptions({
      tajweedMode: Boolean(globalTajweed || ldAyat3?.tajweedMode),
      tajweedColorsEnabled: false,
      showShadda: false,
    });

    expect(globalTajweed).toBe(false);
    expect(optsAyat2.tajweedMode).toBe(true);
    expect(optsAyat2.priority).toBe(true);
    expect(optsAyat2.active).toBe(true);
    expect(optsAyat3.tajweedMode).toBe(false);
    expect(optsAyat3.priority).toBe(false);
    expect(optsAyat3.active).toBe(false);
  });

  it("animates OptionsModal toggle thumbs with GPU transform instead of layout left transitions", () => {
    const optionsModal = readFileSync(new URL("../src/components/sync/OptionsModal.jsx", import.meta.url), "utf8");
    expect(optionsModal).toContain('transform: on ? "translateX(18px)" : "translateX(0)"');
    expect(optionsModal).toContain('transition:"transform .2s cubic-bezier(.16,1,.3,1), background-color .2s ease"');
    expect(optionsModal).not.toMatch(/transition:\s*["']left\b/);
  });
  it("lets the Surah display options change inline icon placement and forwards it from SurahHeader", () => {
    const onChangeInlineIconsPosition = vi.fn();
    const view = render(
      React.createElement(
        Provider,
        { store },
        React.createElement(SurahAllOptionsModal, {
          isOpen: true,
          onClose: vi.fn(),
          selectedSurah: { number: 1, name: "الفاتحة", englishName: "Al-Fatiha" },
          ayats: [],
          initialTab: "display",
          inlineIconsPosition: "center",
          onChangeInlineIconsPosition,
        })
      )
    );

    const centerButton = document.querySelector('[data-testid="surah-options-inline-icons-position-center"]');
    const leftButton = document.querySelector('[data-testid="surah-options-inline-icons-position-left"]');
    expect(centerButton).toBeTruthy();
    expect(centerButton.getAttribute("aria-pressed")).toBe("true");
    expect(leftButton).toBeTruthy();

    fireEvent.click(leftButton);
    expect(onChangeInlineIconsPosition).toHaveBeenCalledWith("left");

    const surahHeader = readFileSync(new URL("../src/components/common/SurahHeader.jsx", import.meta.url), "utf8");
    expect(surahHeader).toContain("inlineIconsPosition={inlineIconsPosition}");
    expect(surahHeader).toContain("onChangeInlineIconsPosition={onChangeInlineIconsPosition}");
    view.unmount();
    cleanup();
  });

});
