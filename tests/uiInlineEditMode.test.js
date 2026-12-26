// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { render, fireEvent, cleanup, act } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { store, sel, uiActions } from "../src/store.js";
import {
  UI_ELEMENTS,
  UI_ELEMENTS_BY_ID,
  getDefaultUiVisibility,
  getElementMeta,
  getShortElementLabel,
  getElementSlotState,
} from "../src/utils/uiVisibilityManager.js";
import { parseQuranRoute, buildQuranRoute } from "../src/utils/routeManager.js";
import { EditableUiSlot } from "../src/components/common/EditableUiSlot.jsx";
import { UiEditToolbar } from "../src/components/common/UiEditToolbar.jsx";
import { UiElementPositionRestorer } from "../src/components/common/UiElementPositionRestorer.jsx";
import { UiElementsVisibilityModal } from "../src/components/common/UiElementsVisibilityModal.jsx";
import { HeaderToolsModal } from "../src/components/common/HeaderToolsModal.jsx";
import { OptionsModal } from "../src/components/sync/OptionsModal.jsx";
import { SurahAllOptionsModal } from "../src/components/common/SurahAllOptionsModal.jsx";
import { SurahHeader } from "../src/components/common/SurahHeader.jsx";
import { BeginnerGuideBanner } from "../src/components/common/BeginnerGuideBanner.jsx";
import { Submenu } from "../src/components/modes/Submenu.jsx";
import { PrononciationPage } from "../src/components/pages/PrononciationPage.jsx";
import { CollectionsPage } from "../src/components/pages/CollectionsPage.jsx";
import { LearningMapPage } from "../src/components/pages/LearningMapPage.jsx";
import { TrainingPage } from "../src/components/pages/TrainingPage.jsx";
import { RevisionMetadataPage } from "../src/components/pages/RevisionMetadataPage.jsx";
import { AyatMasteryGuidePage } from "../src/components/pages/AyatMasteryGuidePage.jsx";

describe("Direct Inline UI Editing Mode (+ / − on Live UI Canvas)", () => {
  beforeEach(() => {
    try {
      localStorage.clear();
    } catch {}
    store.dispatch(uiActions.resetUiElementsVisibility());
    store.dispatch(uiActions.setShowUiVisibilityModal(false));
    store.dispatch(uiActions.setUiEditMode(false));
    store.dispatch(uiActions.setUxMode("standard"));
    store.dispatch(uiActions.setCompactMode(false));
    store.dispatch(uiActions.setShowBeginnerGuides(true));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("1. Pure Functional Helpers (uiVisibilityManager)", () => {
    it("exposes frozen UI_ELEMENTS_BY_ID containing all registered elements", () => {
      expect(Object.isFrozen(UI_ELEMENTS_BY_ID)).toBe(true);
      expect(Object.keys(UI_ELEMENTS_BY_ID)).toHaveLength(UI_ELEMENTS.length);
      expect(getElementMeta("surahBismillah")?.category).toBe("surahHeader");
      expect(getElementMeta("quran3dAccess")?.category).toBe("quran3d");
      expect(getElementMeta("unknownInvalidId")).toBeNull();
      expect(getElementMeta(null)).toBeNull();
    });

    it("getShortElementLabel returns concise labels for every registered UI element", () => {
      UI_ELEMENTS.forEach((el) => {
        const lbl = getShortElementLabel(el.id);
        expect(typeof lbl).toBe("string");
        expect(lbl.length).toBeGreaterThan(0);
      });
      expect(getShortElementLabel("headerLogo")).toBe("Logo");
      expect(getShortElementLabel("quran3dAccess")).toBe("Coran 3D");
      expect(getShortElementLabel("")).toBe("");
    });

    it("getElementSlotState resolves normal vs edit mode states deterministically", () => {
      const def = getDefaultUiVisibility();
      const withHiddenLogo = { ...def, headerLogo: false };

      // Normal mode, visible
      const normalVis = getElementSlotState(def, "headerLogo", false, true);
      expect(normalVis.shouldRenderContent).toBe(true);
      expect(normalVis.shouldRenderGhost).toBe(false);
      expect(normalVis.showRemoveControl).toBe(false);

      // Normal mode, hidden
      const normalHidden = getElementSlotState(withHiddenLogo, "headerLogo", false, true);
      expect(normalHidden.shouldRenderContent).toBe(false);
      expect(normalHidden.shouldRenderGhost).toBe(false);
      expect(normalHidden.showRemoveControl).toBe(false);

      // Edit mode, visible -> content + remove button
      const editVis = getElementSlotState(def, "headerLogo", true, true);
      expect(editVis.shouldRenderContent).toBe(true);
      expect(editVis.shouldRenderGhost).toBe(false);
      expect(editVis.showRemoveControl).toBe(true);

      // Edit mode, hidden, placeholder allowed -> ghost add button
      const editGhost = getElementSlotState(withHiddenLogo, "headerLogo", true, true);
      expect(editGhost.shouldRenderContent).toBe(false);
      expect(editGhost.shouldRenderGhost).toBe(true);
      expect(editGhost.showRemoveControl).toBe(false);

      // Edit mode, hidden, placeholder suppressed -> nothing rendered
      const editSuppressed = getElementSlotState(withHiddenLogo, "headerLogo", true, false);
      expect(editSuppressed.shouldRenderContent).toBe(false);
      expect(editSuppressed.shouldRenderGhost).toBe(false);

      // Invalid ID fallback without crash
      const fallback = getElementSlotState(def, "", true, true);
      expect(fallback.shouldRenderContent).toBe(true);
    });
  });

  describe("2. Redux State & Route Manager Integration", () => {
    it("toggles and sets uiEditMode cleanly in Redux store", () => {
      expect(sel.uiEditMode(store.getState())).toBe(false);
      store.dispatch(uiActions.setUiEditMode(true));
      expect(sel.uiEditMode(store.getState())).toBe(true);
      store.dispatch(uiActions.toggleUiEditMode());
      expect(sel.uiEditMode(store.getState())).toBe(false);
      store.dispatch(uiActions.toggleUiEditMode());
      expect(sel.uiEditMode(store.getState())).toBe(true);
    });

    it("parses and builds ?uiEdit=1 in routeManager", () => {
      expect(parseQuranRoute("/quran/2", "?uiEdit=1").uiEditMode).toBe(true);
      expect(parseQuranRoute("/quran/2", "?uiEdit=0").uiEditMode).toBe(false);
      expect(parseQuranRoute("/quran/2", "").uiEditMode).toBeNull();
      expect(buildQuranRoute({ surahNum: 2, uiEditMode: true })).toBe("/quran/2?uiEdit=1");
      expect(buildQuranRoute({ surahNum: 2, uiEditMode: false })).toBe("/quran/2");
    });
  });

  describe("3. EditableUiSlot Component Behavior", () => {
    it("renders children with ZERO wrapper DOM elements when uiEditMode is false", () => {
      const { container, rerender } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            EditableUiSlot,
            { elementId: "headerLogo", inline: true },
            React.createElement("span", { id: "raw-child" }, "QUR'AN")
          )
        )
      );

      expect(container.querySelector("#raw-child")).toBeTruthy();
      expect(container.querySelector(".ui-edit-slot")).toBeNull();
      expect(container.querySelector(".ui-edit-remove-btn")).toBeNull();
      expect(container.querySelector(".ui-edit-add-ghost")).toBeNull();

      // When hidden in normal mode, returns null
      store.dispatch(uiActions.setUiElementVisibility({ id: "headerLogo", visible: false }));
      rerender(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            EditableUiSlot,
            { elementId: "headerLogo", inline: true },
            React.createElement("span", { id: "raw-child" }, "QUR'AN")
          )
        )
      );
      expect(container.querySelector("#raw-child")).toBeNull();
      expect(container.querySelector(".ui-edit-add-ghost")).toBeNull();
    });

    it("allows clicking − to hide and clicking + ghost to re-add directly in-place without bubbling to parent", () => {
      const parentClickSpy = vi.fn();
      store.dispatch(uiActions.setUiEditMode(true));

      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            "div",
            { onClick: parentClickSpy },
            React.createElement(
              EditableUiSlot,
              { elementId: "headerLogo", inline: true },
              React.createElement("span", { "data-testid": "logo-inner" }, "QUR'AN")
            )
          )
        )
      );

      // Visible with remove (−) button
      expect(document.querySelector('[data-testid="logo-inner"]')).toBeTruthy();
      const removeBtn = document.querySelector('[data-testid="ui-edit-remove-headerLogo"]');
      expect(removeBtn).toBeTruthy();

      fireEvent.click(removeBtn);
      expect(parentClickSpy).not.toHaveBeenCalled();
      expect(sel.isUiElementVisible(store.getState(), "headerLogo")).toBe(false);
      expect(document.querySelector('[data-testid="logo-inner"]')).toBeNull();

      // Ghost add (+) button appears right in place
      const addGhost = document.querySelector('[data-testid="ui-edit-add-headerLogo"]');
      expect(addGhost).toBeTruthy();
      expect(addGhost.textContent).toContain("+");
      expect(addGhost.textContent).toContain("Logo");

      fireEvent.click(addGhost);
      expect(parentClickSpy).not.toHaveBeenCalled();
      expect(sel.isUiElementVisible(store.getState(), "headerLogo")).toBe(true);
      expect(document.querySelector('[data-testid="logo-inner"]')).toBeTruthy();
    });

    it("keeps a hidden header container visible as a dimmed preview only while editing", () => {
      store.dispatch(uiActions.setUiEditMode(true));

      const { queryByTestId } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            EditableUiSlot,
            { elementId: "headerBar", inline: false, className: "ui-edit-header-container" },
            React.createElement("div", { "data-testid": "header-container-preview" }, "En-tête exemple")
          )
        )
      );

      const toggle = queryByTestId("ui-edit-toggle-headerBar");
      expect(toggle).toBeTruthy();
      expect(queryByTestId("header-container-preview")).toBeTruthy();

      fireEvent.click(toggle);
      const slot = document.querySelector('[data-testid="ui-edit-slot-headerBar"]');
      expect(toggle.getAttribute("aria-checked")).toBe("false");
      expect(slot.classList.contains("is-content-hidden")).toBe(true);
      expect(slot.getAttribute("data-ui-edit-visibility-state")).toBe("hidden-preview");
      expect(queryByTestId("header-container-preview")).toBeTruthy();

      // The preview is editor-only: the hidden wrapper disappears in normal mode.
      act(() => store.dispatch(uiActions.setUiEditMode(false)));
      expect(queryByTestId("header-container-preview")).toBeNull();
    });

    it("respects condition={false} and showPlaceholder={false}", () => {
      store.dispatch(uiActions.setUiEditMode(true));
      store.dispatch(uiActions.setUiElementVisibility({ id: "ayatPageBadge", visible: false }));

      const { container } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            "div",
            null,
            React.createElement(
              EditableUiSlot,
              { elementId: "surahBismillah", condition: false, inline: false },
              React.createElement("div", null, "Basmala")
            ),
            React.createElement(
              EditableUiSlot,
              { elementId: "ayatPageBadge", inline: true, showPlaceholder: false },
              React.createElement("span", null, "P.1")
            )
          )
        )
      );

      expect(container.querySelector('[data-testid="ui-edit-add-surahBismillah"]')).toBeNull();
      expect(container.querySelector('[data-testid="ui-edit-add-ayatPageBadge"]')).toBeNull();
    });
  });

  describe("4. UiEditToolbar Floating Controls & Escape Exit", () => {
    it("is hidden when uiEditMode is false and shows live stats, presets, show-all, list modal, and Terminer when active", () => {
      const { rerender } = render(
        React.createElement(Provider, { store }, React.createElement(UiEditToolbar))
      );
      expect(document.querySelector('[data-testid="ui-edit-toolbar"]')).toBeNull();

      store.dispatch(uiActions.setUiEditMode(true));
      rerender(React.createElement(Provider, { store }, React.createElement(UiEditToolbar)));

      const expectedAll = `${UI_ELEMENTS.length}/${UI_ELEMENTS.length} actifs`;
      const toolbar = document.querySelector('[data-testid="ui-edit-toolbar"]');
      expect(toolbar).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-active-count"]').textContent).toBe(expectedAll);

      // Click Zen preset
      fireEvent.click(document.getElementById("btn-ui-edit-preset-zen"));
      expect(document.querySelector('[data-testid="ui-edit-active-count"]').textContent).not.toBe(expectedAll);

      // Click + Tout
      fireEvent.click(document.getElementById("btn-ui-edit-show-all"));
      expect(document.querySelector('[data-testid="ui-edit-active-count"]').textContent).toBe(expectedAll);

      // Click Liste
      fireEvent.click(document.getElementById("btn-ui-edit-open-modal"));
      expect(sel.showUiVisibilityModal(store.getState())).toBe(true);

      // Click Terminer
      fireEvent.click(document.getElementById("btn-ui-edit-done"));
      expect(sel.uiEditMode(store.getState())).toBe(false);
    });

    it("exits uiEditMode when pressing Escape", () => {
      store.dispatch(uiActions.setUiEditMode(true));
      render(React.createElement(Provider, { store }, React.createElement(UiEditToolbar)));
      expect(sel.uiEditMode(store.getState())).toBe(true);
      fireEvent.keyDown(window, { key: "Escape" });
      expect(sel.uiEditMode(store.getState())).toBe(false);
    });
  });

  describe("5. Integration in SurahHeader, BeginnerGuideBanner, and Modal Launchers", () => {
    const mockSurah = {
      number: 1,
      name: "سُورَةُ ٱلْفَاتِحَةِ",
      englishName: "Al-Fatiha",
      numberOfAyahs: 7,
      revelationType: "Meccan",
    };
    const mockAyats = [
      { number: 1, numberInSurah: 1, text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", page: 1, juz: 1, hizbQuarter: 1 },
    ];
    const surahProps = {
      selectedSurah: mockSurah,
      surahs: [mockSurah],
      setSelectedSurah: () => {},
      setSidebarOpen: () => {},
      ayats: mockAyats,
      getLData: () => ({}),
      setLData: () => {},
      surahStats: {},
      pageMode: false,
      setPageMode: () => {},
      activePageCoran: null,
      setactivePageCoran: () => {},
      mainAyatIdx: 0,
      learnData: {},
      lkey: (s, a) => `${s}:${a}`,
      pageMeta: {},
      surahMeta: {},
      jumpToAyatNumber: () => {},
      showQalqala: false,
      toggleQalqala: () => {},
      showMadd: false,
      toggleMadd: () => {},
      showIzhar: false,
      toggleIzhar: () => {},
      showIdgham: false,
      toggleIdgham: () => {},
      showIkhfa: false,
      toggleIkhfa: () => {},
      showIqlab: false,
      toggleIqlab: () => {},
      showGhunnah: false,
      toggleGhunnah: () => {},
      showTajweedTone: false,
      toggleTajweedTone: () => {},
      translationLang: "",
      setTranslationLang: () => {},
      showWordButtons: false,
      setShowWordButtons: () => {},
      showPartColors: false,
      setShowPartColors: () => {},
      announceNum: false,
      toggleAnnounceNum: () => {},
      showParts: false,
      toggleShowParts: () => {},
      spellCheck: false,
      toggleSpellCheck: () => {},
      showTsBar: false,
      setShowTsBar: () => {},
    };

    it("enables direct in-place remove (−) and add (+) inside SurahHeader", () => {
      store.dispatch(uiActions.setUiEditMode(true));
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(SurahHeader, surahProps)
          )
        )
      );

      // Remove Bismillah directly in SurahHeader
      expect(document.querySelector(".m-compact-bismillah-bar")).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-surahBismillah"]'));
      expect(document.querySelector(".m-compact-bismillah-bar")).toBeNull();
      expect(sel.isUiElementVisible(store.getState(), "surahBismillah")).toBe(false);

      // Ghost placeholder appears in place and re-adds Bismillah on click
      const addBism = document.querySelector('[data-testid="ui-edit-add-surahBismillah"]');
      expect(addBism).toBeTruthy();
      fireEvent.click(addBism);
      expect(document.querySelector(".m-compact-bismillah-bar")).toBeTruthy();
      expect(sel.isUiElementVisible(store.getState(), "surahBismillah")).toBe(true);
    });

    it("allows the timestamp coverage indicator to be hidden and restored in the UI editor", () => {
      const setShowTsBar = vi.fn();
      store.dispatch(uiActions.setUiEditMode(true));

      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(SurahHeader, {
              ...surahProps,
              loadedCount: 2,
              setShowTsBar,
            })
          )
        )
      );

      const status = document.querySelector('[data-testid="surah-timestamps-status"]');
      expect(status).toBeTruthy();
      expect(status.textContent).toContain("2/7");
      expect(document.querySelector('[data-testid="ui-edit-remove-surahTimestampsIndicator"]')).toBeTruthy();

      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-surahTimestampsIndicator"]'));
      expect(sel.isUiElementVisible(store.getState(), "surahTimestampsIndicator")).toBe(false);
      expect(document.querySelector('[data-testid="surah-timestamps-status"]')).toBeNull();

      const addButton = document.querySelector('[data-testid="ui-edit-add-surahTimestampsIndicator"]');
      expect(addButton).toBeTruthy();
      fireEvent.click(addButton);
      expect(sel.isUiElementVisible(store.getState(), "surahTimestampsIndicator")).toBe(true);
      expect(document.querySelector('[data-testid="surah-timestamps-status"]')).toBeTruthy();

      // It is hidden in the normal application after the user disables it.
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-surahTimestampsIndicator"]'));
      act(() => store.dispatch(uiActions.setUiEditMode(false)));
      expect(document.querySelector('[data-testid="surah-timestamps-status"]')).toBeNull();
      expect(document.querySelector('[data-testid="ui-edit-add-surahTimestampsIndicator"]')).toBeNull();
    });

    it("enables direct remove (−) and add (+) in BeginnerGuideBanner", () => {
      store.dispatch(uiActions.setUxMode("beginner"));
      store.dispatch(uiActions.setUiEditMode(true));

      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(BeginnerGuideBanner, { context: "quran" })
        )
      );

      expect(document.querySelector('[data-simplified-banner="true"]')).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-beginnerBanner"]'));
      expect(document.querySelector('[data-simplified-banner="true"]')).toBeNull();

      fireEvent.click(document.querySelector('[data-testid="ui-edit-add-beginnerBanner"]'));
      expect(document.querySelector('[data-simplified-banner="true"]')).toBeTruthy();
    });

    it("provides direct edit mode launch buttons in UiElementsVisibilityModal, HeaderToolsModal, OptionsModal, and SurahAllOptionsModal", () => {
      const onCloseSpy = vi.fn();

      // 1. UiElementsVisibilityModal
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementsVisibilityModal, { isOpen: true, onClose: onCloseSpy })
        )
      );
      fireEvent.click(document.getElementById("btn-ui-direct-edit"));
      expect(sel.uiEditMode(store.getState())).toBe(true);
      expect(onCloseSpy).toHaveBeenCalledTimes(1);
      cleanup();

      // Reset & test HeaderToolsModal
      store.dispatch(uiActions.setUiEditMode(false));
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(HeaderToolsModal, { isOpen: true, onClose: onCloseSpy, initialTab: "tools" })
          )
        )
      );
      fireEvent.click(document.getElementById("btn-header-tools-ui-direct-edit"));
      expect(sel.uiEditMode(store.getState())).toBe(true);
      cleanup();

      // Reset & test OptionsModal
      store.dispatch(uiActions.setUiEditMode(false));
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(OptionsModal, { onClose: onCloseSpy })
        )
      );
      fireEvent.click(document.getElementById("options-tab-settings"));
      fireEvent.click(document.getElementById("btn-options-ui-direct-edit"));
      expect(sel.uiEditMode(store.getState())).toBe(true);
      cleanup();

      // Reset & test SurahAllOptionsModal (tab display)
      store.dispatch(uiActions.setUiEditMode(false));
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(SurahAllOptionsModal, {
            isOpen: true,
            onClose: onCloseSpy,
            initialTab: "display",
            selectedSurah: mockSurah,
            totalAyas: 7,
          })
        )
      );
      fireEvent.click(document.getElementById("btn-surah-options-ui-direct-edit"));
      expect(sel.uiEditMode(store.getState())).toBe(true);
    });

    it("includes overflow-safe responsive CSS containment for desktop-only labels, toolbar wrapping, edge pills, and ui-edit-mode containers", async () => {
      const CSS = readFileSync(resolve(process.cwd(), "src/components/common/app.css"), "utf8");
      expect(CSS).toContain(".desktop-only { display:none !important; }");
      expect(CSS).toContain(".app.is-ui-edit-mode .header");
      expect(CSS).toContain(".app.is-ui-edit-mode .header-actions");
      expect(CSS).toContain(".app.is-ui-edit-mode .player-row");
      expect(CSS).toContain(".app.is-ui-edit-mode .m-surah-actions-bar");
      expect(CSS).toContain(".app.is-ui-edit-mode .submenu-header-wrapper");
      expect(CSS).toContain(".app.is-ui-edit-mode .fs-header");
      const ayatScrollRule = CSS.match(/\.ayat-scroll\s*\{([^}]*)\}/)?.[1] || "";
      expect(ayatScrollRule).toContain("flex:1 1 0");
      expect(ayatScrollRule).toContain("height:auto");
      expect(ayatScrollRule).not.toContain("will-change:transform");
      expect(CSS).toContain(".ui-edit-slot.is-block > .ui-edit-remove-btn");
      expect(CSS).toContain(".ui-edit-header-visibility-toggle");
      expect(CSS).toContain(".ui-edit-slot.ui-edit-header-container");
      expect(CSS).toContain(".ui-edit-slot.ui-edit-header-container.is-content-hidden > :not(.ui-edit-header-visibility-toggle)");
      expect(CSS).toContain("opacity: .46 !important;");
      expect(CSS).toContain("pointer-events: none !important;");
      expect(CSS).toMatch(/\.ui-edit-toolbar-actions\s*\{[^}]*flex-wrap:\s*nowrap;/);
      expect(CSS).toMatch(/\.ui-edit-toolbar-actions\s*\{[^}]*overflow-x:\s*auto;/);
      expect(CSS).toMatch(/\.edge-pills-bar\s*\{[^}]*flex-wrap:\s*wrap;/);
      expect(CSS).toContain(".ui-edit-header-nav-slot{flex:1 1 auto;min-width:0;max-width:100%;}");
      const desktopHeaderNavRule = CSS.match(/\.header-nav\{([^}]*)\}/)?.[1] || "";
      expect(desktopHeaderNavRule).toContain("max-width:none");
      expect(desktopHeaderNavRule).not.toContain("max-width:500px");
    });

    it("enables direct toggle of SurahHeader action buttons, Submenu study header components, and page headers in UI edit mode", () => {
      store.dispatch(uiActions.setUiEditMode(true));

      // 1. Submenu (Ayat Study Header)
      const { unmount: unmountSubmenu } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(Submenu, {
            ayat: { ...mockAyats[0], text: "بِسْمِ ٱللَّهِ" },
            surahNum: 1,
            ld: { learned: true },
            setLData: () => {},
            submenuMode: "lecture",
            setSubmenuMode: () => {},
            audioUrl: "",
            isMainPlaying: false,
            timestamps: null,
            onLoadTimestamps: () => {},
            onUpdateTimestamps: () => {},
            onLocalPlay: () => {},
            collections: [],
            ayatInCollections: [],
            onOpenCollModal: () => {},
          })
        )
      );

      expect(document.querySelector(".submenu-header-wrapper")).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-studyVerseMastery"]'));
      expect(sel.isUiElementVisible(store.getState(), "studyVerseMastery")).toBe(false);
      expect(document.querySelector('[data-testid="ui-edit-add-studyVerseMastery"]')).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-add-studyVerseMastery"]'));
      expect(sel.isUiElementVisible(store.getState(), "studyVerseMastery")).toBe(true);

      const studyHeaderToggle = document.querySelector('[data-testid="ui-edit-toggle-studyHeaderWrapper"]');
      expect(studyHeaderToggle).toBeTruthy();
      expect(studyHeaderToggle.getAttribute("aria-checked")).toBe("true");
      fireEvent.click(studyHeaderToggle);
      const hiddenStudyHeaderSlot = document.querySelector('[data-testid="ui-edit-slot-studyHeaderWrapper"]');
      expect(hiddenStudyHeaderSlot).toBeTruthy();
      expect(hiddenStudyHeaderSlot.classList.contains("is-content-hidden")).toBe(true);
      expect(document.querySelector(".submenu-header-wrapper")).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-toggle-studyHeaderWrapper"]').getAttribute("aria-checked")).toBe("false");

      // Hidden content stays identifiable in the editor, but is absent from the normal UI.
      act(() => store.dispatch(uiActions.setUiEditMode(false)));
      expect(document.querySelector(".submenu-header-wrapper")).toBeNull();
      act(() => store.dispatch(uiActions.setUiEditMode(true)));
      fireEvent.click(document.querySelector('[data-testid="ui-edit-toggle-studyHeaderWrapper"]'));
      expect(document.querySelector(".submenu-header-wrapper")).toBeTruthy();
      expect(document.querySelector(".submenu-header-wrapper").classList.contains("is-content-hidden")).toBe(false);
      unmountSubmenu();

      // 2. PrononciationPage header & tabs
      const { unmount: unmountPronon } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(MemoryRouter, null, React.createElement(PrononciationPage))
        )
      );
      expect(document.querySelector('[data-testid="ui-edit-toggle-prononHeader"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-remove-prononTabs"]')).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-prononTabs"]'));
      expect(document.querySelector(".pronon-nav-tabs")).toBeNull();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-add-prononTabs"]'));
      expect(document.querySelector(".pronon-nav-tabs")).toBeTruthy();
      unmountPronon();

      // 3. CollectionsPage header & tabs
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(CollectionsPage, {
              collections: [],
              learnData: {},
              setLData: () => {},
              onCreateCollection: () => {},
              onDeleteCollection: () => {},
              onToggleAyat: () => {},
              onOpenCollModal: () => {},
              ayatInCollectionsFn: () => [],
              surahs: [mockSurah],
              onNavigate: () => {},
            })
          )
        )
      );
      expect(document.querySelector('[data-testid="ui-edit-toggle-collHeader"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-remove-collTitle"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-remove-collTabs"]')).toBeTruthy();
    });
  });

  describe("6. Recent learning, training and history pages in the UI editor", () => {
    beforeEach(() => {
      store.dispatch(uiActions.setUiEditMode(true));
    });

    it("exposes the learning map overview, progress, filters and active view as editable UI slots", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(
            LearningMapPage,
            {
              surahs: [{ number: 1, name: "الفاتحة", englishName: "Al-Fatiha", numberOfAyahs: 7 }],
              learnData: {},
              surahTextCache: {},
              onNavigate: () => {},
              setLData: () => {},
            }
          )
        )
      );

      [
        "learningMapOverview",
        "learningMapProgress",
        "learningMapFilters",
        "learningMapCanvas",
        "learningMapLegend",
      ].forEach((id) => {
        expect(document.querySelector(`[data-testid="ui-edit-slot-${id}"]`)).toBeTruthy();
      });
      // Header containers expose the persistent Visible/Masqué switch.
      ["learningMapOverview", "learningMapFilters"].forEach((id) => {
        expect(document.querySelector(`[data-testid="ui-edit-toggle-${id}"]`)).toBeTruthy();
      });
      // Ordinary sections expose the inline remove (+ restore) control.
      ["learningMapProgress", "learningMapCanvas", "learningMapLegend"].forEach((id) => {
        expect(document.querySelector(`[data-testid="ui-edit-remove-${id}"]`)).toBeTruthy();
      });

      const findButton = (label) => [...document.querySelectorAll("button")]
        .find((button) => button.textContent.includes(label));
      fireEvent.click(findButton("Comparer"));
      expect(document.querySelector('[data-testid="ui-edit-remove-learningMapComparison"]')).toBeTruthy();

      fireEvent.click(findButton("Carte"));
      fireEvent.click(document.querySelector('[aria-label^="Sourate 1 Al-Fatiha"]'));
      expect(document.querySelector('[data-testid="ui-edit-remove-learningMapSurahInsights"]')).toBeTruthy();

      fireEvent.click(findButton("Liste"));
      expect(document.querySelector('[data-testid="ui-edit-remove-learningMapList"]')).toBeTruthy();
    });

    it("exposes the training hero, filters, exercise cards, memorization plan and quick links", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(MemoryRouter, null, React.createElement(TrainingPage))
        )
      );

      [
        "trainingHero",
        "trainingTypeControls",
        "trainingActivities",
        "trainingMemorizationPlan",
        "trainingQuickLinks",
      ].forEach((id) => {
        expect(document.querySelector(`[data-testid="ui-edit-slot-${id}"]`)).toBeTruthy();
      });
      expect(document.querySelector('[data-testid="ui-edit-toggle-trainingHero"]')).toBeTruthy();
    });

    it("exposes the standalone metadata history header, explorer, tabs and summary", () => {
      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(RevisionMetadataPage, {
            learnData: {},
            surahs: [],
            surahTextCache: {},
            onBack: () => {},
            onNavigate: () => {},
          })
        )
      );

      expect(document.querySelector('[data-testid="ui-edit-toggle-revisionMetadataHeader"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-remove-revisionMetadataExplorer"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-toggle-revisionMetadataExplorerTabs"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-remove-revisionMetadataExplorerSummary"]')).toBeTruthy();
      expect(document.querySelector('[data-testid="ui-edit-slot-revisionMetadataExplorer"]')).toBeTruthy();
    });

    it("exposes the Ayat mastery guide header and submenu auto-scroll toggle as editable UI slots", () => {
      const { unmount: unmountSubmenu } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(Submenu, {
            ayat: { number: 1, numberInSurah: 1, text: "بِسْمِ ٱللَّهِ", page: 1 },
            surahNum: 1,
            ld: { learned: false },
            setLData: () => {},
            submenuMode: "lecture",
            setSubmenuMode: () => {},
            audioUrl: "",
            isMainPlaying: false,
            timestamps: null,
            onLoadTimestamps: () => {},
            onUpdateTimestamps: () => {},
            onLocalPlay: () => {},
            collections: [],
            ayatInCollections: [],
            onOpenCollModal: () => {},
          })
        )
      );

      expect(document.querySelector('[data-testid="ayat-auto-scroll-debug-toggle"]')).toBeTruthy();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-remove-studyAutoScrollToggle"]'));
      expect(sel.isUiElementVisible(store.getState(), "studyAutoScrollToggle")).toBe(false);
      expect(document.querySelector('[data-testid="ayat-auto-scroll-debug-toggle"]')).toBeNull();
      fireEvent.click(document.querySelector('[data-testid="ui-edit-add-studyAutoScrollToggle"]'));
      expect(document.querySelector('[data-testid="ayat-auto-scroll-debug-toggle"]')).toBeTruthy();
      unmountSubmenu();

      render(
        React.createElement(
          Provider,
          { store },
          React.createElement(AyatMasteryGuidePage, { onOpenRevision: () => {} })
        )
      );
      expect(document.querySelector('[data-testid="ui-edit-toggle-masteryGuideHeader"]')).toBeTruthy();
    });

    it("registers every static EditableUiSlot and FastUiSlot elementId used in src/ inside UI_ELEMENTS", () => {
      const walk = (dir, out = []) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) walk(full, out);
          else if (/\.(jsx?|tsx?)$/.test(entry.name)) out.push(full);
        }
        return out;
      };
      const files = walk(resolve("src"));
      const unregistered = [];
      for (const file of files) {
        const content = readFileSync(file, "utf8");
        for (const match of content.matchAll(/<(?:EditableUiSlot|FastUiSlot)[^>]*elementId=["']([^"']+)["']/g)) {
          const id = match[1];
          if (!UI_ELEMENTS_BY_ID[id]) {
            unregistered.push(`${id} (${file})`);
          }
        }
      }
      expect(unregistered).toEqual([]);
      [
        "headerQuranPerformance",
        "headerNavRevisionMetadata",
        "headerNavAyatMastery",
        "headerNavGlobalColorsGroups",
        "headerNavHistory",
        "studyAutoScrollToggle",
        "ayatInlineGroupToolbar",
        "ayatInlineGroupToggle",
        "ayatInlineGroupFeedback",
        "playerSpeedSelect",
        "playerProgressBar",
        "masteryGuideHeader",
      ].forEach((id) => {
        expect(UI_ELEMENTS_BY_ID[id]).toBeDefined();
        expect(getShortElementLabel(id)).not.toBe(id);
      });
    });
  });

  describe("7. Persisted DOM positions while UI editor wrappers are mounted", () => {
    it("pauses nth-of-type position restoration in edit mode and reapplies it after wrappers are removed", () => {
      const selector = "[data-ui-position-host] > div:nth-of-type(2)";
      const key = window.location.pathname + "::" + selector;
      const host = document.createElement("div");
      host.setAttribute("data-ui-position-host", "true");

      const firstSlot = document.createElement("div");
      firstSlot.className = "ui-edit-slot is-block";
      firstSlot.appendChild(document.createElement("span"));

      const targetSlot = document.createElement("div");
      targetSlot.className = "ui-edit-slot is-block";
      const target = document.createElement("div");
      target.textContent = "Element moved by the user";
      targetSlot.appendChild(target);
      host.append(firstSlot, targetSlot);
      document.body.appendChild(host);

      store.dispatch(uiActions.setUiEditMode(true));
      store.dispatch(uiActions.setUiElementPosition({
        key, selector, x: 18, y: 42, updatedAt: "2026-12-18T00:00:00.000Z",
      }));

      const { unmount } = render(
        React.createElement(
          Provider,
          { store },
          React.createElement(UiElementPositionRestorer)
        )
      );

      // While wrappers exist, the old nth-of-type path resolves to targetSlot.
      // It must not move that temporary wrapper and create a persistent blank gap.
      expect(targetSlot.style.getPropertyValue("translate")).toBe("");
      expect(target.style.getPropertyValue("translate")).toBe("");

      // Closing UI edit mode removes the wrapper; the same path now resolves
      // to the original content element and its saved translation is restored.
      act(() => {
        host.replaceChild(target, targetSlot);
        store.dispatch(uiActions.setUiEditMode(false));
      });
      expect(target.style.getPropertyValue("translate")).toContain("18px");
      expect(target.style.getPropertyValue("translate")).toContain("42px");

      unmount();
      store.dispatch(uiActions.setUiElementPosition({ key, remove: true }));
      host.remove();
    });
  });
});
