// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent, cleanup, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { store, sel, uiActions } from "../src/store.js";
import {
  UI_CATEGORIES,
  UI_ELEMENTS,
  UI_PRESETS,
  getDefaultUiVisibility,
  isElementVisible,
  toggleElement,
  setElement,
  setCategoryVisibility,
  setAllElementsVisibility,
  applyPreset,
  getVisibilityStats,
  getElementsByCategory,
  searchUiElements,
} from "../src/utils/uiVisibilityManager.js";
import {
  parseQuranRoute,
  buildQuranRoute,
} from "../src/utils/routeManager.js";
import { UiElementsVisibilityModal } from "../src/components/common/UiElementsVisibilityModal.jsx";
import { HeaderToolsModal } from "../src/components/common/HeaderToolsModal.jsx";
import { OptionsModal } from "../src/components/sync/OptionsModal.jsx";
import { SurahHeader } from "../src/components/common/SurahHeader.jsx";
import { SurahAllOptionsModal } from "../src/components/common/SurahAllOptionsModal.jsx";
import { BeginnerGuideBanner } from "../src/components/common/BeginnerGuideBanner.jsx";

describe("UI Visibility Manager — Granular Element Activation/Deactivation", () => {
  beforeEach(() => {
    try {
      localStorage.clear();
    } catch {}
    store.dispatch(uiActions.resetUiElementsVisibility());
    store.dispatch(uiActions.setShowUiVisibilityModal(false));
    store.dispatch(uiActions.setUxMode("standard"));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("1. Pure Functional Architecture & Schema Validation", () => {
    it("defines 10 frozen UI categories with valid IDs and names", () => {
      expect(UI_CATEGORIES).toHaveLength(10);
      const catIds = UI_CATEGORIES.map((c) => c.id);
      expect(catIds).toEqual([
        "header",
        "surahHeader",
        "studyHeader",
        "ayat",
        "player",
        "sidebar",
        "guides",
        "quran3d",
        "pageHeaders",
        "learningSpaces",
      ]);
      expect(Object.isFrozen(UI_CATEGORIES)).toBe(true);
      UI_CATEGORIES.forEach((c) => expect(Object.isFrozen(c)).toBe(true));
    });

    it("defines 149 modular UI elements across all defined categories", () => {
      expect(UI_ELEMENTS).toHaveLength(149);
      expect(Object.isFrozen(UI_ELEMENTS)).toBe(true);

      const validCatIds = new Set(UI_CATEGORIES.map((c) => c.id));
      UI_ELEMENTS.forEach((el) => {
        expect(validCatIds.has(el.category)).toBe(true);
        expect(typeof el.id).toBe("string");
        expect(typeof el.label).toBe("string");
        expect(typeof el.desc).toBe("string");
        expect(el.defaultVisible).toBe(true);
      });

      expect(UI_ELEMENTS.find((el) => el.id === "surahActRoot")).toMatchObject({
        category: "surahHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "surahRootInfoTab")).toMatchObject({
        category: "surahHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "versePresentationPicker")).toMatchObject({
        category: "surahHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "submenuAnimationToggle")).toMatchObject({
        category: "studyHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "partTemplatePicker")).toMatchObject({
        category: "studyHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "savedWordOccurrences")).toMatchObject({
        category: "studyHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "verseGroupsPanel")).toMatchObject({
        category: "studyHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "wordTypesColoring")).toMatchObject({
        category: "studyHeader",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "headerBarsToggle")).toMatchObject({
        category: "header",
        defaultVisible: true,
      });
      expect(UI_ELEMENTS.find((el) => el.id === "headerActions")).toMatchObject({
        category: "header",
        defaultVisible: true,
      });
    });

    it("defines 4 presets (all, zen, minimal, audioFocus) with frozen configuration", () => {
      expect(UI_PRESETS).toHaveProperty("all");
      expect(UI_PRESETS).toHaveProperty("zen");
      expect(UI_PRESETS).toHaveProperty("minimal");
      expect(UI_PRESETS).toHaveProperty("audioFocus");
      expect(Object.isFrozen(UI_PRESETS)).toBe(true);
    });

    it("getDefaultUiVisibility returns all elements set to true by default", () => {
      const def = getDefaultUiVisibility();
      expect(Object.keys(def)).toHaveLength(UI_ELEMENTS.length);
      UI_ELEMENTS.forEach((el) => {
        expect(def[el.id]).toBe(true);
      });
    });

    it("isElementVisible safely evaluates visibility and defaults to true for undefined/null keys", () => {
      expect(isElementVisible(null, "headerLogo")).toBe(true);
      expect(isElementVisible({}, "headerLogo")).toBe(true);
      expect(isElementVisible({ headerLogo: false }, "headerLogo")).toBe(false);
      expect(isElementVisible({ headerLogo: true }, "headerLogo")).toBe(true);
      expect(isElementVisible(undefined, "unknownKey")).toBe(true);
    });

    it("toggleElement and setElement return new immutable visibility maps", () => {
      const initial = getDefaultUiVisibility();
      const updated = toggleElement(initial, "headerVoice");
      expect(updated.headerVoice).toBe(false);
      expect(initial.headerVoice).toBe(true);

      const reUpdated = toggleElement(updated, "headerVoice");
      expect(reUpdated.headerVoice).toBe(true);

      const explicitSet = setElement(initial, "ayatTranslation", false);
      expect(explicitSet.ayatTranslation).toBe(false);
      expect(initial.ayatTranslation).toBe(true);
    });

    it("setCategoryVisibility bulk toggles all items of a single category without affecting others", () => {
      const initial = getDefaultUiVisibility();
      const updated = setCategoryVisibility(initial, "header", false);

      expect(updated.headerLogo).toBe(false);
      expect(updated.headerNav).toBe(false);
      expect(updated.headerVoice).toBe(false);
      expect(updated.headerCompact).toBe(false);
      expect(updated.headerUxBadge).toBe(false);
      expect(updated.headerToolsBtn).toBe(false);
      expect(updated.headerAccount).toBe(false);
      expect(updated.headerBarsToggle).toBe(false);
      expect(updated.headerActions).toBe(false);

      expect(updated.surahTitle).toBe(true);
      expect(updated.ayatNumber).toBe(true);
    });

    it("setAllElementsVisibility enables or disables every single element", () => {
      const allFalse = setAllElementsVisibility(false);
      UI_ELEMENTS.forEach((el) => {
        expect(allFalse[el.id]).toBe(false);
      });

      const allTrue = setAllElementsVisibility(true);
      UI_ELEMENTS.forEach((el) => {
        expect(allTrue[el.id]).toBe(true);
      });
    });

    it("applyPreset sets predefined states accurately", () => {
      const zenMap = applyPreset("zen");
      expect(zenMap.surahActionsBar).toBe(false);
      expect(zenMap.ayatMastery).toBe(false);
      expect(zenMap.headerVoice).toBe(false);
      expect(zenMap.surahMeta).toBe(false);
      expect(zenMap.surahTitle).toBe(true);
      expect(zenMap.ayatNumber).toBe(true);

      const minimalMap = applyPreset("minimal");
      expect(minimalMap.headerLogo).toBe(false);
      expect(minimalMap.playerSurahTitle).toBe(false);
      expect(minimalMap.surahTitle).toBe(true);

      const audioMap = applyPreset("audioFocus");
      expect(audioMap.playerControls).toBe(true);
      expect(audioMap.playerSurahTitle).toBe(true);
      expect(audioMap.playerLoop).toBe(true);
      expect(audioMap.ayatPlayBtn).toBe(true);
      expect(audioMap.ayatMastery).toBe(false);
      expect(audioMap.surahMastery).toBe(false);
    });

    it("getVisibilityStats computes totals, visible count, and percentage accurately", () => {
      const def = getDefaultUiVisibility();
      const initialStats = getVisibilityStats(def);
      expect(initialStats.total).toBe(UI_ELEMENTS.length);
      expect(initialStats.visible).toBe(UI_ELEMENTS.length);
      expect(initialStats.hidden).toBe(0);
      expect(initialStats.percent).toBe(100);

      const modified = setElement(def, "headerLogo", false);
      const modStats = getVisibilityStats(modified);
      expect(modStats.visible).toBe(UI_ELEMENTS.length - 1);
      expect(modStats.hidden).toBe(1);
      expect(modStats.percent).toBe(Math.round(((UI_ELEMENTS.length - 1) / UI_ELEMENTS.length) * 100));
    });

    it("getElementsByCategory returns only elements belonging to that category", () => {
      const headerEls = getElementsByCategory("header");
      expect(headerEls.length).toBe(18);
      expect(headerEls.every((e) => e.category === "header")).toBe(true);
      expect(headerEls.some((e) => e.id === "headerQuranPerformance")).toBe(true);
      expect(headerEls.some((e) => e.id === "headerNavGlobalColorsGroups")).toBe(true);
      expect(headerEls.some((e) => e.id === "headerNavHistory")).toBe(true);
      expect(headerEls.some((e) => e.id === "headerBarsToggle")).toBe(true);
      expect(headerEls.some((e) => e.id === "headerActions")).toBe(true);
      expect(headerEls.some((e) => e.id === "tooltipsToggle")).toBe(true);

      const studyEls = getElementsByCategory("studyHeader");
      expect(studyEls.length).toBe(20);
      expect(studyEls.every((e) => e.category === "studyHeader")).toBe(true);
      expect(studyEls.some((e) => e.id === "studyAutoScrollToggle")).toBe(true);
      expect(studyEls.some((e) => e.id === "partTemplatePicker")).toBe(true);
      expect(studyEls.some((e) => e.id === "savedWordOccurrences")).toBe(true);
      expect(studyEls.some((e) => e.id === "verseGroupsPanel")).toBe(true);
      expect(studyEls.some((e) => e.id === "wordTypesColoring")).toBe(true);
      expect(studyEls.some((e) => e.id === "submenuAnimationToggle")).toBe(true);

      const ayatEls = getElementsByCategory("ayat");
      expect(ayatEls.length).toBe(16);
      expect(ayatEls.every((e) => e.category === "ayat")).toBe(true);
      expect(ayatEls.some((e) => e.id === "ayatInlineDiscoveryToggle")).toBe(true);
      expect(ayatEls.some((e) => e.id === "ayatInlineReviseToggle")).toBe(true);
      expect(ayatEls.some((e) => e.id === "ayatInlineTajweedToggle")).toBe(true);
      expect(ayatEls.some((e) => e.id === "ayatDiscoveryPartsToggle")).toBe(true);
      expect(ayatEls.some((e) => e.id === "minimalistGroupsToggle")).toBe(true);
      expect(ayatEls.some((e) => e.id === "ayatInlinePartDelete")).toBe(true);
      expect(ayatEls.some((e) => e.id === "inlineIconsPositionControl")).toBe(true);

      const playerEls = getElementsByCategory("player");
      expect(playerEls.length).toBe(7);
      expect(playerEls.every((e) => e.category === "player")).toBe(true);

      const pageHeaderEls = getElementsByCategory("pageHeaders");
      expect(pageHeaderEls.length).toBe(23);
      expect(pageHeaderEls.every((e) => e.category === "pageHeaders")).toBe(true);
      expect(pageHeaderEls.some((e) => e.id === "masteryGuideHeader")).toBe(true);
    });

    it("searchUiElements filters elements by label, description, or ID case-insensitively", () => {
      const tajweedResults = searchUiElements("tajwid");
      expect(tajweedResults.length).toBeGreaterThan(0);
      expect(tajweedResults.some((el) => el.id === "playerTajweedModal")).toBe(true);

      const bismillahResults = searchUiElements(UI_ELEMENTS, "Bismillah");
      expect(bismillahResults.some((el) => el.id === "surahBismillah")).toBe(true);
    });
  });

  describe("2. Redux Store Management & State Persistence", () => {
    it("initializes with default visibility in store", () => {
      const state = store.getState();
      const visibility = sel.uiElementsVisibility(state);
      expect(visibility).toBeDefined();
      expect(sel.isUiElementVisible(state, "headerLogo")).toBe(true);
      expect(sel.showUiVisibilityModal(state)).toBe(false);
    });

    it("dispatches toggleUiElementVisibility and persists to localStorage", () => {
      store.dispatch(uiActions.toggleUiElementVisibility("headerLogo"));
      let state = store.getState();
      expect(sel.isUiElementVisible(state, "headerLogo")).toBe(false);

      const stored = JSON.parse(localStorage.getItem("quran_uiElementsVisibility") || "{}");
      expect(stored.headerLogo).toBe(false);

      store.dispatch(uiActions.toggleUiElementVisibility("headerLogo"));
      state = store.getState();
      expect(sel.isUiElementVisible(state, "headerLogo")).toBe(true);
    });

    it("toggles the four header control bars (headerActions, surahHeaderCard, surahActionsBar, studyRecencyBar) independently and persists them", () => {
      store.dispatch(uiActions.toggleUiElementVisibility("headerActions"));
      expect(sel.isUiElementVisible(store.getState(), "headerActions")).toBe(false);
      expect(sel.isUiElementVisible(store.getState(), "headerBarsToggle")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "surahHeaderCard")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "surahActionsBar")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "studyRecencyBar")).toBe(true);

      store.dispatch(uiActions.toggleUiElementVisibility("surahHeaderCard"));
      store.dispatch(uiActions.toggleUiElementVisibility("surahActionsBar"));
      store.dispatch(uiActions.toggleUiElementVisibility("studyRecencyBar"));
      const stored = JSON.parse(localStorage.getItem("quran_uiElementsVisibility") || "{}");
      expect(stored.headerActions).toBe(false);
      expect(stored.surahHeaderCard).toBe(false);
      expect(stored.surahActionsBar).toBe(false);
      expect(stored.studyRecencyBar).toBe(false);
      expect(stored.headerBarsToggle).toBe(true);

      store.dispatch(uiActions.toggleUiElementVisibility("headerActions"));
      store.dispatch(uiActions.toggleUiElementVisibility("surahHeaderCard"));
      store.dispatch(uiActions.toggleUiElementVisibility("surahActionsBar"));
      store.dispatch(uiActions.toggleUiElementVisibility("studyRecencyBar"));
      expect(sel.isUiElementVisible(store.getState(), "headerActions")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "surahHeaderCard")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "surahActionsBar")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "studyRecencyBar")).toBe(true);
    });

    it("dispatches setCategoryUiVisibility for bulk updates", () => {
      store.dispatch(uiActions.setCategoryUiVisibility({ categoryId: "surahHeader", visible: false }));
      const state = store.getState();
      expect(sel.isUiElementVisible(state, "surahNavigation")).toBe(false);
      expect(sel.isUiElementVisible(state, "surahTitle")).toBe(false);
      expect(sel.isUiElementVisible(state, "surahMeta")).toBe(false);
      expect(sel.isUiElementVisible(state, "surahBismillah")).toBe(false);

      expect(sel.isUiElementVisible(state, "headerLogo")).toBe(true);
    });

    it("dispatches setAllUiElementsVisibility to disable or enable everything", () => {
      store.dispatch(uiActions.setAllUiElementsVisibility(false));
      expect(sel.isUiElementVisible(store.getState(), "headerLogo")).toBe(false);
      expect(sel.isUiElementVisible(store.getState(), "ayatNumber")).toBe(false);

      store.dispatch(uiActions.setAllUiElementsVisibility(true));
      expect(sel.isUiElementVisible(store.getState(), "headerLogo")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "ayatNumber")).toBe(true);
    });

    it("dispatches applyUiVisibilityPreset and resetUiElementsVisibility", () => {
      store.dispatch(uiActions.applyUiVisibilityPreset("zen"));
      let state = store.getState();
      expect(sel.isUiElementVisible(state, "surahActionsBar")).toBe(false);
      expect(sel.isUiElementVisible(state, "ayatMastery")).toBe(false);
      expect(sel.isUiElementVisible(state, "headerVoice")).toBe(false);

      store.dispatch(uiActions.resetUiElementsVisibility());
      state = store.getState();
      expect(sel.isUiElementVisible(state, "surahActionsBar")).toBe(true);
      expect(sel.isUiElementVisible(state, "ayatMastery")).toBe(true);
    });

    it("controls showUiVisibilityModal visibility flag cleanly", () => {
      expect(sel.showUiVisibilityModal(store.getState())).toBe(false);

      store.dispatch(uiActions.setShowUiVisibilityModal(true));
      expect(sel.showUiVisibilityModal(store.getState())).toBe(true);

      store.dispatch(uiActions.toggleShowUiVisibilityModal());
      expect(sel.showUiVisibilityModal(store.getState())).toBe(false);
    });
  });

  describe("3. Route Manager Integration", () => {
    it("parses ?uiPreset query param in parseQuranRoute", () => {
      const parsedZen = parseQuranRoute("/quran/1", "?uiPreset=zen");
      expect(parsedZen.uiPreset).toBe("zen");

      const parsedMinimal = parseQuranRoute("/quran/1", "?preset=minimal");
      expect(parsedMinimal.uiPreset).toBe("minimal");

      const parsedNone = parseQuranRoute("/quran/1", "");
      expect(parsedNone.uiPreset).toBeNull();
    });

    it("buildQuranRoute retains uiPreset query parameter when requested", () => {
      const route = buildQuranRoute({ surahNum: 2, ayatNum: 10, uiPreset: "zen" });
      expect(route).toContain("uiPreset=zen");
    });
  });

  describe("4. UiElementsVisibilityModal Interactive Rendering", () => {
    it("renders modal with header, categories, preset shortcuts, stats pill, and search", () => {
      const handleClose = vi.fn();
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementsVisibilityModal, {
            isOpen: true,
            onClose: handleClose,
          })
        )
      );

      expect(screen.getByRole("dialog")).toBeDefined();
      expect(screen.getByText("PERSONNALISATION DE L'AFFICHAGE")).toBeDefined();
      expect(screen.getByPlaceholderText(/Rechercher un élément/i)).toBeDefined();

      // Category tab buttons
      expect(document.getElementById("filter-category-all")).not.toBeNull();
      expect(document.getElementById("filter-category-header")).not.toBeNull();
      expect(document.getElementById("filter-category-surahHeader")).not.toBeNull();
      expect(document.getElementById("filter-category-studyHeader")).not.toBeNull();
      expect(document.getElementById("filter-category-ayat")).not.toBeNull();
      expect(document.getElementById("filter-category-player")).not.toBeNull();
      expect(document.getElementById("filter-category-sidebar")).not.toBeNull();
      expect(document.getElementById("filter-category-guides")).not.toBeNull();
      expect(document.getElementById("filter-category-quran3d")).not.toBeNull();
      expect(document.getElementById("filter-category-pageHeaders")).not.toBeNull();

      // Preset action buttons
      expect(document.getElementById("btn-ui-preset-all")).not.toBeNull();
      expect(document.getElementById("btn-ui-preset-zen")).not.toBeNull();
      expect(document.getElementById("btn-ui-preset-minimal")).not.toBeNull();
      expect(document.getElementById("btn-ui-preset-audioFocus")).not.toBeNull();
    });

    it("allows toggling individual elements with switch buttons", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementsVisibilityModal, {
            isOpen: true,
            onClose: () => {},
          })
        )
      );

      const headerLogoSwitch = screen.getByTestId("switch-ui-headerLogo");
      expect(headerLogoSwitch.getAttribute("aria-checked")).toBe("true");

      fireEvent.click(headerLogoSwitch);
      expect(sel.isUiElementVisible(store.getState(), "headerLogo")).toBe(false);
      expect(headerLogoSwitch.getAttribute("aria-checked")).toBe("false");
    });

    it("applies preset buttons directly from inside the modal", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementsVisibilityModal, {
            isOpen: true,
            onClose: () => {},
          })
        )
      );

      const zenBtn = screen.getByTestId("btn-preset-zen");
      fireEvent.click(zenBtn);

      expect(sel.isUiElementVisible(store.getState(), "surahActionsBar")).toBe(false);
      expect(sel.isUiElementVisible(store.getState(), "ayatMastery")).toBe(false);

      const allBtn = screen.getByTestId("btn-preset-all");
      fireEvent.click(allBtn);
      expect(sel.isUiElementVisible(store.getState(), "surahActionsBar")).toBe(true);
      expect(sel.isUiElementVisible(store.getState(), "ayatMastery")).toBe(true);
    });

    it("filters elements by real-time search term and category", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementsVisibilityModal, {
            isOpen: true,
            onClose: () => {},
          })
        )
      );

      const searchInput = screen.getByPlaceholderText(/Rechercher un élément/i);
      fireEvent.change(searchInput, { target: { value: "Bismillah" } });

      expect(screen.getByText("Ligne Calligraphique de la Basmala")).toBeDefined();
      expect(screen.queryByText("Bouton Mode Compact")).toBeNull();

      // Clear and filter by sidebar category
      fireEvent.change(searchInput, { target: { value: "" } });
      fireEvent.click(document.getElementById("filter-category-sidebar"));
      expect(screen.getByText("Recherche de Sourates")).toBeDefined();
      expect(screen.queryByText("Ligne Calligraphique de la Basmala")).toBeNull();
    });
  });

  describe("5. Launchers in OptionsModal, HeaderToolsModal & SurahAllOptionsModal", () => {
    it("renders quick preset buttons and launcher in OptionsModal settings tab", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            {},
            React.createElement(OptionsModal, {
              onClose: () => {},
            })
          )
        )
      );

      // Switch to Réglages d'affichage tab
      const settingsTab = document.getElementById("options-tab-settings");
      expect(settingsTab).not.toBeNull();
      fireEvent.click(settingsTab);

      const presetZenBtn = document.getElementById("btn-options-preset-zen");
      expect(presetZenBtn).not.toBeNull();

      fireEvent.click(presetZenBtn);
      expect(sel.isUiElementVisible(store.getState(), "surahActionsBar")).toBe(false);

      const openCustomizerBtn = document.getElementById("btn-options-open-ui-customizer");
      expect(openCustomizerBtn).not.toBeNull();
      fireEvent.click(openCustomizerBtn);
      expect(sel.showUiVisibilityModal(store.getState())).toBe(true);
    });

    it("renders UI visibility launcher inside HeaderToolsModal tools tab", () => {
      const onClose = vi.fn();
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            {},
            React.createElement(HeaderToolsModal, {
              isOpen: true,
              onClose,
              initialTab: "tools",
            })
          )
        )
      );

      const launcher = document.getElementById("btn-open-ui-visibility-modal");
      expect(launcher).not.toBeNull();
      fireEvent.click(launcher);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(sel.showUiVisibilityModal(store.getState())).toBe(true);
    });

    it("renders UI visibility launcher inside SurahAllOptionsModal display tab for simplified users", () => {
      const onClose = vi.fn();
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(SurahAllOptionsModal, {
            isOpen: true,
            onClose,
            initialTab: "display",
            selectedSurah: { number: 1, englishName: "Al-Fatihah", numberOfAyahs: 7 },
            ayats: [],
          })
        )
      );

      const launcher = document.getElementById("btn-surah-options-ui-visibility");
      expect(launcher).not.toBeNull();
      fireEvent.click(launcher);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(sel.showUiVisibilityModal(store.getState())).toBe(true);
    });
  });

  describe("6. Conditional DOM Rendering in SurahHeader & BeginnerBanner", () => {
    const mockSurah = {
      number: 1,
      name: "الفاتحة",
      englishName: "Al-Fatihah",
      numberOfAyahs: 7,
      revelationType: "Meccan",
    };

    it("hides surahNavigation, surahTitle, surahActionsBar, and surahBismillah when disabled", async () => {
      const { rerender } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(SurahHeader, {
            selectedSurah: mockSurah,
            surahs: [mockSurah],
            setSelectedSurah: () => {},
            setSidebarOpen: () => {},
            ayats: [{ numberInSurah: 1, text: "بسم الله" }],
            getLData: () => ({ learned: false }),
            setLData: () => {},
            surahStats: { 1: { mastery: 0 } },
            pageMode: false,
            setPageMode: () => {},
            activePageCoran: null,
            setactivePageCoran: () => {},
            mainAyatIdx: 0,
            learnData: {},
            lkey: () => "1:1",
            jumpToAyatNumber: () => {},
          })
        )
      );

      expect(screen.getByText("Al-Fatihah")).toBeDefined();
      expect(screen.getByText("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")).toBeDefined();
      expect(document.querySelector(".m-surah-actions-bar")).not.toBeNull();

      // Disable surahTitle, surahBismillah, surahActionsBar
      store.dispatch(uiActions.setUiElementVisibility({ id: "surahTitle", visible: false }));
      store.dispatch(uiActions.setUiElementVisibility({ id: "surahBismillah", visible: false }));
      store.dispatch(uiActions.setUiElementVisibility({ id: "surahActionsBar", visible: false }));

      rerender(
        React.createElement(
          Provider,
          { store },
          React.createElement(SurahHeader, {
            selectedSurah: mockSurah,
            surahs: [mockSurah],
            setSelectedSurah: () => {},
            setSidebarOpen: () => {},
            ayats: [{ numberInSurah: 1, text: "بسم الله" }],
            getLData: () => ({ learned: false }),
            setLData: () => {},
            surahStats: { 1: { mastery: 0 } },
            pageMode: false,
            setPageMode: () => {},
            activePageCoran: null,
            setactivePageCoran: () => {},
            mainAyatIdx: 0,
            learnData: {},
            lkey: () => "1:1",
            jumpToAyatNumber: () => {},
          })
        )
      );

      expect(screen.queryByText("Al-Fatihah")).toBeNull();
      expect(screen.queryByText("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ")).toBeNull();
      const closingWrapper = document.querySelector(".ui-bar-collapse--surahActionsBar");
      expect(closingWrapper?.getAttribute("aria-hidden")).toBe("true");
      expect(closingWrapper?.classList.contains("closing")).toBe(true);
      await waitFor(() => {
        expect(document.querySelector(".m-surah-actions-bar")).toBeNull();
      });
    });

    it("respects beginnerBanner visibility in BeginnerGuideBanner", () => {
      store.dispatch(uiActions.setUxMode("beginner"));
      store.dispatch(uiActions.setShowBeginnerGuides(true));

      const { rerender } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(BeginnerGuideBanner, { context: "quran" })
        )
      );

      expect(screen.getByRole("region", { name: "Guide débutant" })).toBeDefined();

      store.dispatch(uiActions.setUiElementVisibility({ id: "beginnerBanner", visible: false }));

      rerender(
        React.createElement(
          Provider,
          { store },
          React.createElement(BeginnerGuideBanner, { context: "quran" })
        )
      );

      expect(screen.queryByRole("region", { name: "Guide débutant" })).toBeNull();
    });

    it("renders and toggles root word info & recurrence counts inside RACINE and respects surahRootInfoTab UI visibility", () => {
      const ayatsSample = [
        { numberInSurah: 1, surahNumber: 1, page: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
        { numberInSurah: 2, surahNumber: 1, page: 1, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
        { numberInSurah: 3, surahNumber: 1, page: 1, text: "الرَّحْمَٰنِ الرَّحِيمِ" },
      ];
      const onFocusRoot = vi.fn();
      const renderHeader = () =>
        React.createElement(
          Provider,
          { store },
          React.createElement(SurahHeader, {
            selectedSurah: mockSurah,
            surahs: [mockSurah],
            setSelectedSurah: () => {},
            setSidebarOpen: () => {},
            ayats: ayatsSample,
            getLData: () => ({ learned: false }),
            setLData: () => {},
            surahStats: { 1: { mastery: 0 } },
            pageMode: false,
            setPageMode: () => {},
            activePageCoran: null,
            setactivePageCoran: () => {},
            mainAyatIdx: 0,
            learnData: {},
            lkey: () => "1:1",
            jumpToAyatNumber: () => {},
            rootHighlightScope: "page",
            onRootHighlightScopeChange: () => {},
            selectedHighlightRoot: null,
            onSelectedHighlightRootChange: onFocusRoot,
            translationLang: "fr",
            TRANS_LABELS: { fr: "FR" },
            wbwTranslations: { "fr:1": { 1: ["Au nom de", "Allah", "Le Tout Miséricordieux", "Le Très Miséricordieux"] } },
          })
        );

      const { rerender } = render(renderHeader());

      // Open RACINE panel
      fireEvent.click(screen.getByTestId("surah-header-root-btn"));
      expect(screen.getByTestId("surah-header-root-panel")).toBeDefined();

      // Toggleable tab is open by default and shows word info & recurrence counts
      const tabToggle = screen.getByTestId("surah-header-root-info-tab-toggle");
      expect(tabToggle.getAttribute("aria-expanded")).toBe("true");
      const tabPanel = screen.getByTestId("surah-header-root-info-tab-panel");
      expect(tabPanel.textContent).toContain("Page 1");
      expect(tabPanel.textContent).toContain("2 récurrences");
      expect(tabPanel.textContent).toContain("Miséricordieux");

      // Switch to all words and back to repeated
      fireEvent.click(screen.getByTestId("root-info-filter-all"));
      expect(screen.getAllByTestId("root-info-entry").length).toBeGreaterThanOrEqual(4);
      fireEvent.click(screen.getByTestId("root-info-filter-repeated"));

      // Toggle tab collapsed, then re-open
      fireEvent.click(tabToggle);
      expect(tabToggle.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByTestId("surah-header-root-info-tab-panel")).toBeNull();

      fireEvent.click(tabToggle);
      expect(tabToggle.getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByTestId("surah-header-root-info-tab-panel")).toBeDefined();

      // Focus button triggers selected root callback
      fireEvent.click(screen.getByTestId("root-info-focus-رحمن"));
      expect(onFocusRoot).toHaveBeenCalledWith("رحمن");

      // UI Editor can hide surahRootInfoTab completely
      store.dispatch(uiActions.setUiElementVisibility({ id: "surahRootInfoTab", visible: false }));
      rerender(renderHeader());
      expect(screen.queryByTestId("surah-header-root-info-tab")).toBeNull();
    });
  });
});
