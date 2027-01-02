// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, cleanup, act } from "@testing-library/react";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
import { InlineWordDiscovery } from "../src/components/common/InlineWordDiscovery.jsx";
import { GlossaryTermTooltip } from "../src/components/common/GlossaryTermTooltip.jsx";
import { Provider } from "react-redux";
import { store, uiActions } from "../src/store.js";
import {
  smoothScrollElementToContainerTop,
  AnimatedPage,
  PageTransitionProgressBar,
  getPageTransitionDirection,
  resetPageTransitionHistory,
} from "../src/components/common/AnimatedWrappers.jsx";
import { applyTooltipsEnabled, areTooltipsEnabled } from "../src/utils/tooltipManager.js";
import {
  QURAN_PREFERENCE_STORAGE_KEYS,
  QURAN_PREFERENCE_FALLBACKS,
  normalizeQuranPreferenceValue,
  serializeCloudPreferences,
  DATA_KEYS,
} from "../src/utils/syncUtils.js";
import { PersistenceRepository } from "../src/utils/persistenceRepository.js";
import { UI_ELEMENTS } from "../src/utils/uiVisibilityManager.js";

describe("6 UX improvements & fixes regression suite", () => {
  beforeEach(() => {
    localStorage.clear();
    applyTooltipsEnabled(true);
  });

  afterEach(() => {
    cleanup();
    applyTooltipsEnabled(true);
    vi.restoreAllMocks();
  });

  it("1. hides parts & groups ONLY in inline discovery mode when discoveryShowParts is false, preserving word nodes", () => {
    const words = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ"];
    const decorations = [
      { part: { id: "p1", name: "P1", groupId: "g1", groupName: "Groupe 1", groupColor: "#5bc8f5" } },
      { part: { id: "p1", name: "P1", groupId: "g1", groupName: "Groupe 1", groupColor: "#5bc8f5" } },
      { part: { id: "p2", name: "P2", groupId: null } },
    ];
    const onToggle = vi.fn();

    const { rerender, queryByTestId, getByTestId } = render(
      <InlineWordDiscovery
        ayatNum={1}
        mode="discovery"
        words={words}
        revealedSet={new Set([0])}
        wordDecorations={decorations}
        partGroups={[{ id: "g1", name: "Groupe 1", color: "#5bc8f5" }]}
        showParts={true}
        discoveryShowParts={true}
        onToggleDiscoveryShowParts={onToggle}
        animEnabled={false}
      />
    );

    expect(queryByTestId("inline-discovery-group-g1")).not.toBeNull();
    expect(queryByTestId("inline-discovery-part-p1")).not.toBeNull();
    fireEvent.click(getByTestId("inline-discovery-parts-toggle-1"));
    expect(onToggle).toHaveBeenCalledTimes(1);

    // Turning discoveryShowParts off removes part/group boxes in discovery mode while keeping all 3 word nodes
    rerender(
      <InlineWordDiscovery
        ayatNum={1}
        mode="discovery"
        words={words}
        revealedSet={new Set([0])}
        wordDecorations={decorations}
        partGroups={[{ id: "g1", name: "Groupe 1", color: "#5bc8f5" }]}
        showParts={true}
        discoveryShowParts={false}
        onToggleDiscoveryShowParts={onToggle}
        animEnabled={false}
      />
    );
    expect(queryByTestId("inline-discovery-group-g1")).toBeNull();
    expect(queryByTestId("inline-discovery-part-p1")).toBeNull();
    expect(queryByTestId("inline-discovery-word-1-0")).not.toBeNull();
    expect(queryByTestId("inline-discovery-word-1-2")).not.toBeNull();

    // Outside discovery mode (reading), discoveryShowParts=false MUST still show parts & groups
    rerender(
      <InlineWordDiscovery
        ayatNum={1}
        mode="reading"
        words={words}
        revealedSet={new Set()}
        wordDecorations={decorations}
        partGroups={[{ id: "g1", name: "Groupe 1", color: "#5bc8f5" }]}
        showParts={true}
        discoveryShowParts={false}
        onToggleDiscoveryShowParts={onToggle}
        animEnabled={false}
      />
    );
    expect(queryByTestId("inline-discovery-group-g1")).not.toBeNull();
    expect(queryByTestId("inline-discovery-part-p1")).not.toBeNull();
  });

  it("2. globally disables and restores native title attributes and GlossaryTermTooltip popovers", () => {
    const btn = document.createElement("button");
    btn.setAttribute("title", "Info test");
    document.body.appendChild(btn);

    const { getByRole, queryByRole } = render(
      <GlossaryTermTooltip termId="qalqalah">Qalqalah</GlossaryTermTooltip>
    );

    const trigger = getByRole("button", { name: "Qalqalah" });
    fireEvent.mouseEnter(trigger);
    expect(queryByRole("dialog")).not.toBeNull();

    act(() => {
      applyTooltipsEnabled(false);
    });
    expect(areTooltipsEnabled()).toBe(false);
    expect(document.documentElement.dataset.tooltipsDisabled).toBe("true");
    expect(btn.getAttribute("title")).toBeNull();
    expect(btn.getAttribute("data-disabled-title")).toBe("Info test");
    expect(queryByRole("dialog")).toBeNull();

    // Triggering hover/click while disabled must not open glossary tooltip
    fireEvent.mouseEnter(trigger);
    expect(queryByRole("dialog")).toBeNull();

    // Re-enabling restores native title and allows glossary tooltip again
    act(() => {
      applyTooltipsEnabled(true);
    });
    expect(areTooltipsEnabled()).toBe(true);
    expect(btn.getAttribute("title")).toBe("Info test");
    expect(btn.getAttribute("data-disabled-title")).toBeNull();
    fireEvent.mouseEnter(trigger);
    expect(queryByRole("dialog")).not.toBeNull();

    btn.remove();
  });

  it("3. respects container scrollPaddingTop and options.topOffset so opened ayat never clips too upward", () => {
    const container = document.createElement("div");
    const target = document.createElement("div");
    container.appendChild(target);
    document.body.appendChild(container);

    let scrollTopVal = 100;
    Object.defineProperty(container, "scrollTop", {
      get: () => scrollTopVal,
      set: (v) => { scrollTopVal = v; },
      configurable: true,
    });
    Object.defineProperty(container, "clientTop", { value: 0, configurable: true });
    container.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600, left: 0, right: 400, width: 400 });
    target.getBoundingClientRect = () => ({
      top: 300 - (scrollTopVal - 100),
      bottom: 420 - (scrollTopVal - 100),
      height: 120,
      left: 0,
      right: 400,
      width: 400,
    });

    // Without scrollMarginTop, topOffset=16 pulls the scroll back by 16px
    smoothScrollElementToContainerTop(container, target, { behavior: "auto", topOffset: 16 });
    expect(Math.round(scrollTopVal)).toBe(284);

    // Explicit larger scrollMarginTop (36px) takes precedence over smaller topOffset (16px)
    scrollTopVal = 100;
    target.style.scrollMarginTop = "36px";
    smoothScrollElementToContainerTop(container, target, { behavior: "auto", topOffset: 16 });
    expect(Math.round(scrollTopVal)).toBe(264);

    container.remove();
  });

  it("4. stacks inline group toolbar controls below the icon row instead of squeezing them in horizontal flex", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(appSrc).toContain('className="inline-group-toolbar-panel"');
    expect(cssSrc).toContain(".inline-group-toolbar-panel{display:flex;flex-direction:column;gap:5px;width:100%;");
    // The template assign collapsible must sit outside the icon buttons flex row (after its closing </div>)
    const idxRowClose = appSrc.indexOf('</div>\n                               </div>\n                               <AnimatedCollapsible isOpen={hasActiveTemplateAssignHere}>');
    expect(idxRowClose).toBeGreaterThan(-1);
  });

  it("5. renders minimalist groups mode cleanly without edit counts/buttons", () => {
    const { container, queryByText } = render(
      <InlineWordDiscovery
        ayatNum={2}
        mode="reading"
        words={["ٱلْحَمْدُ"]}
        revealedSet={new Set()}
        wordDecorations={[{ part: null }]}
        partGroups={[{ id: "empty-g", name: "Mon Groupe", color: "#5bc8f5" }]}
        showParts={true}
        minimalistGroupsMode={true}
        animEnabled={false}
      />
    );
    expect(container.querySelector(".inline-discovery-wrap.is-minimalist-groups")).not.toBeNull();
    expect(queryByText("Mon Groupe")).not.toBeNull();
    expect(queryByText("· 0 partie")).toBeNull();

    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    expect(appSrc).toContain('data-testid={`minimalist-groups-toggle-${ayat.numberInSurah}`}');
    expect(appSrc).toContain("{isEditingThisGroup && !minimalistGroupsMode ? (");
    expect(appSrc).toContain("{isEditingThisPartsGroup && !minimalistGroupsMode && part && (");
    // Minimalist mode must NOT hide "＋ Nouvelle partie" / "＋ Nouveau groupe" or the group creation form
    expect(appSrc).not.toContain("const controlsExpanded = !minimalistGroupsMode &&");
    expect(appSrc).not.toContain("<AnimatedCollapsible isOpen={!minimalistGroupsMode && isCreatingGroupHere}>");
    expect(appSrc).toContain('data-testid={`inline-create-part-btn-${ayat.numberInSurah}`}');
    expect(appSrc).toContain('data-testid={`inline-create-group-btn-${ayat.numberInSurah}`}');
  });

  it("6. compacts submenu layout when lecture mode is active", () => {
    const submenuSrc = readFileSync(resolve(REPO_ROOT, "src/components/modes/Submenu.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    const lectureSrc = readFileSync(resolve(REPO_ROOT, "src/components/modes/LectureMode.jsx"), "utf8");
    expect(submenuSrc).toContain('data-submenu-mode={submenuMode}');
    expect(cssSrc).toContain('.submenu[data-submenu-mode="lecture"]{padding:8px 14px 10px;}');
    expect(lectureSrc).toContain('padding:"7px 10px", display:"flex", flexDirection:"column", gap:6');
    expect(lectureSrc).toContain('width:28, height:28, borderRadius:"50%"');
  });

  it("registers and round-trips discoveryShowParts, tooltipsEnabled, and minimalistGroupsMode preferences in cloud sync & UI editor", () => {
    expect(QURAN_PREFERENCE_STORAGE_KEYS.discoveryShowParts).toBe("quran_discovery_show_parts");
    expect(QURAN_PREFERENCE_STORAGE_KEYS.tooltipsEnabled).toBe("quran_tooltips_enabled");
    expect(QURAN_PREFERENCE_STORAGE_KEYS.minimalistGroupsMode).toBe("quran_minimalist_groups_mode");

    expect(QURAN_PREFERENCE_FALLBACKS.discoveryShowParts).toBe(true);
    expect(QURAN_PREFERENCE_FALLBACKS.tooltipsEnabled).toBe(true);
    expect(QURAN_PREFERENCE_FALLBACKS.minimalistGroupsMode).toBe(false);

    expect(normalizeQuranPreferenceValue("discoveryShowParts", false)).toBe(false);
    expect(normalizeQuranPreferenceValue("tooltipsEnabled", false)).toBe(false);
    expect(normalizeQuranPreferenceValue("minimalistGroupsMode", true)).toBe(true);
    expect(normalizeQuranPreferenceValue("tooltipsEnabled", "invalid")).toBeUndefined();

    PersistenceRepository.setLocal("quran_discovery_show_parts", false);
    PersistenceRepository.setLocal("quran_tooltips_enabled", false);
    PersistenceRepository.setLocal("quran_minimalist_groups_mode", true);

    const payload = serializeCloudPreferences();
    expect(payload.quran.discoveryShowParts).toBe(false);
    expect(payload.quran.tooltipsEnabled).toBe(false);
    expect(payload.quran.minimalistGroupsMode).toBe(true);

    localStorage.clear();
    PersistenceRepository.mergeCloudData({
      [DATA_KEYS.OPTIONS]: {
        schemaVersion: 1,
        quran: {
          discoveryShowParts: false,
          tooltipsEnabled: false,
          minimalistGroupsMode: true,
        },
      },
    });
    expect(PersistenceRepository.getLocal("quran_discovery_show_parts")).toBe(false);
    expect(PersistenceRepository.getLocal("quran_tooltips_enabled")).toBe(false);
    expect(PersistenceRepository.getLocal("quran_minimalist_groups_mode")).toBe(true);

    const ids = new Set(UI_ELEMENTS.map((el) => el.id));
    expect(ids.has("ayatDiscoveryPartsToggle")).toBe(true);
    expect(ids.has("minimalistGroupsToggle")).toBe(true);
    expect(ids.has("tooltipsToggle")).toBe(true);
  });

  it("highlights the clickable .ayat-main zone for opening/closing the submenu at rest, hover, and open states", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    expect(appSrc).toContain('data-submenu-open={isOpen ? "true" : "false"}');
    expect(appSrc).toContain('data-submenu-clickable={!isSelecting ? "true" : "false"}');
    expect(appSrc).toContain('className={`ayat-submenu-indicator${isOpen ? " is-open" : ""}`}');
    expect(appSrc).toContain('isOpen ? "Cliquer pour fermer le sous-menu du verset" : "Cliquer pour ouvrir le sous-menu du verset"');

    expect(cssSrc).toContain('.ayat-main[data-submenu-clickable="true"]{');
    expect(cssSrc).toContain('.ayat-main[data-submenu-clickable="true"]:hover,');
    expect(cssSrc).toContain('.ayat-main.is-submenu-open[data-submenu-clickable="true"]{');
    expect(cssSrc).toContain('.ayat-submenu-indicator{');
    expect(cssSrc).toContain('.ayat-scroll[data-verse-presentation] .ayat-main[data-submenu-clickable="true"]:hover,');
  });

  it("reduces animation jitter by caching scroll measurements, disabling scroll anchoring, and separating height clips from compositor-only inner animations", () => {
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");

    expect(cssSrc).toContain("overflow-anchor:none;");
    expect(cssSrc).toContain(".ayat-row.playing,.ayat-row.selected,.ayat-row.current{content-visibility:visible;}");
    expect(cssSrc).toContain("@keyframes submenuIn{0%{grid-template-rows:0fr}100%{grid-template-rows:1fr}}");
    expect(cssSrc).toContain("@keyframes submenuInnerIn{0%{opacity:0;transform:translate3d(0,-6px,0)}100%{opacity:1;transform:translate3d(0,0,0)}}");
    expect(cssSrc).toContain("@keyframes inlineCollapseIn{0%{grid-template-rows:0fr}100%{grid-template-rows:1fr}}");
    expect(cssSrc).toContain("@keyframes inlineCollapseInnerIn{0%{opacity:0;transform:translate3d(0,-4px,0)}100%{opacity:1;transform:translate3d(0,0,0)}}");
    expect(cssSrc).toContain("contain:layout style;");
    expect(cssSrc).toContain("@keyframes discoveryWordReveal{from{opacity:0;transform:translate3d(0,2px,0)}to{opacity:1;transform:translate3d(0,0,0)}}");
    expect(cssSrc).toContain("@keyframes decouverteWordReveal{from{opacity:0;transform:translate3d(0,2px,0)}to{opacity:1;transform:translate3d(0,0,0)}}");
    expect(appSrc).toContain("selectionSmoothScrollUntilRef.current = Date.now() + 120;");

    // Verify smoothScrollElementToContainerTop reads getComputedStyle and container rect once, not per rAF frame
    const container = document.createElement("div");
    const target = document.createElement("div");
    container.appendChild(target);
    document.body.appendChild(container);
    let scrollTopVal = 0;
    Object.defineProperty(container, "scrollTop", {
      get: () => scrollTopVal,
      set: (v) => { scrollTopVal = v; },
      configurable: true,
    });
    const containerRectSpy = vi.fn(() => ({ top: 100, bottom: 700, height: 600, left: 0, right: 400, width: 400 }));
    container.getBoundingClientRect = containerRectSpy;
    target.getBoundingClientRect = () => ({
      top: 400 - scrollTopVal,
      bottom: 520 - scrollTopVal,
      height: 120,
      left: 0,
      right: 400,
      width: 400,
    });
    const getStyleSpy = vi.spyOn(window, "getComputedStyle");
    const rafQueue = [];
    let fakeNow = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => fakeNow);
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });

    smoothScrollElementToContainerTop(container, target, { behavior: "smooth", topOffset: 16 });
    expect(containerRectSpy).toHaveBeenCalledTimes(1);
    const styleCallsAfterSetup = getStyleSpy.mock.calls.length;

    fakeNow = 1050;
    rafQueue.shift()(fakeNow);
    fakeNow = 1120;
    rafQueue.shift()(fakeNow);
    fakeNow = 1250;
    rafQueue.shift()(fakeNow);

    expect(containerRectSpy).toHaveBeenCalledTimes(1);
    expect(getStyleSpy.mock.calls.length).toBe(styleCallsAfterSetup);

    rafSpy.mockRestore();
    getStyleSpy.mockRestore();
    container.remove();
  });

  it("defers heavy JS work (Tajweed scan, tab layout read, timestamps deep-clone, URL/lastAyat sync, tooltip subtree scan) until after opening animation", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const submenuSrc = readFileSync(resolve(REPO_ROOT, "src/components/modes/Submenu.jsx"), "utf8");
    const lectureSrc = readFileSync(resolve(REPO_ROOT, "src/components/modes/LectureMode.jsx"), "utf8");
    const storeSrc = readFileSync(resolve(REPO_ROOT, "src/store.js"), "utf8");
    const tooltipSrc = readFileSync(resolve(REPO_ROOT, "src/utils/tooltipManager.js"), "utf8");

    expect(appSrc).toContain("const navDelayMs = isSelectionDrivenAyatSync ? getSubmenuAnimationDelayMs(submenuAnimationEnabled) : 0;");
    expect(appSrc).toContain("if (lastAyatBySurah?.[surahNum] === ayatNum) return undefined;");
    expect(storeSrc).toContain("if (s.lastAyatBySurah[surahNum] === ayatNum) return;");
    expect(submenuSrc).toContain('const shouldComputeTajweedNow = !modeTransitionEnabled || submenuMode === "decouverte" || submenuMode === "tajweed";');
    expect(submenuSrc).toContain("measureTimer = setTimeout(alignActiveTab, delayMs);");
    expect(submenuSrc).toContain("const verseMastery = React.useMemo(() => computeMastery(ld, ayat.text), [ld, ayat.text]);");
    expect(lectureSrc).toContain("if (!showEditor || !timestamps) return;");
    expect(lectureSrc).toContain('preload="metadata"');
    expect(tooltipSrc).toContain("function scheduleStripNode(node)");
    expect(tooltipSrc).toContain("mutation.addedNodes.forEach(scheduleStripNode);");
  });

  it("docks inline mode sub-controls into a fixed right-hand rail below maîtrise on narrow screens", () => {
    const dockEl = document.createElement("aside");
    dockEl.id = "ayat-inline-right-dock";
    document.body.appendChild(dockEl);

    const { container, unmount } = render(
      <InlineWordDiscovery
        ayatNum={5}
        mode="discovery"
        words={["بِسْمِ", "ٱللَّهِ"]}
        revealedSet={new Set([0])}
        showParts={true}
        discoveryShowParts={true}
        onToggleDiscoveryShowParts={vi.fn()}
        onRevealNext={vi.fn()}
        onHideLast={vi.fn()}
        onRevealAll={vi.fn()}
        onHideAll={vi.fn()}
        onClose={vi.fn()}
        animEnabled={false}
        dockSubControlsToEl={dockEl}
      />
    );

    // Inline bar keeps the progress counter while discovery action buttons portal into the fixed right dock
    expect(container.querySelector('[data-testid="inline-discovery-progress-5"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="inline-discovery-next-5"]')).toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-right-dock-discovery-5"]')).not.toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-discovery-next-5"]')).not.toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-discovery-parts-toggle-5"]')).not.toBeNull();

    unmount();

    // During closing transition with dockSubControlsToEl present, discovery actions do not flash back inside the inline bar
    const { container: closingContainer, unmount: unmountClosing } = render(
      <InlineWordDiscovery
        ayatNum={5}
        mode="discovery"
        words={["بِسْمِ", "ٱللَّهِ"]}
        revealedSet={new Set([0])}
        showParts={true}
        discoveryShowParts={true}
        onToggleDiscoveryShowParts={vi.fn()}
        onRevealNext={vi.fn()}
        onHideLast={vi.fn()}
        onRevealAll={vi.fn()}
        onHideAll={vi.fn()}
        onClose={vi.fn()}
        animEnabled={false}
        isClosing={true}
        dockSubControlsToEl={dockEl}
      />
    );
    expect(closingContainer.querySelector('[data-testid="inline-discovery-next-5"]')).toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-right-dock-discovery-5"]')).toBeNull();
    unmountClosing();

    dockEl.remove();

    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(appSrc).toContain('id="ayat-inline-right-dock"');
    expect(appSrc).toContain('className="ayat-scroll-shell"');
    expect(appSrc).toContain("has-inline-right-dock");
    expect(appSrc).toContain("data-has-mastery-col=");
    expect(appSrc).toContain('className="ayat-translation-block"');
    expect(appSrc).toContain("dockSubControlsToEl={isInlineDockOwner && isInlineDockActive ? inlineRightDockEl : null}");
    expect(appSrc).toContain('data-testid={`inline-right-dock-controls-${ayat.numberInSurah}`}');
    expect(appSrc).toContain('inlineRightDockEl.style.setProperty("--inline-right-dock-top"');
    expect(appSrc).toContain('inlineRightDockEl.style.setProperty("--inline-right-dock-right"');
    expect(appSrc).toContain('inlineRightDockEl.style.setProperty("--inline-right-dock-max-height"');
    expect(appSrc).toContain('delete inlineRightDockEl.dataset.dockOccluded;');
    expect(appSrc).toContain('inlineRightDockEl.dataset.dockOccluded = "true";');
    expect(appSrc).toContain("const isOccludedByBottom = hasVisibleMastery");
    expect(appSrc).toContain('checkBottomObstacle(document.querySelector(".surah-floating-nav"))');
    expect(appSrc).toContain('checkBottomObstacle(document.querySelector(".reciter-trigger"))');
    expect(appSrc).toContain('bodyEl?.querySelector?.(".ayat-right-col")');
    expect(appSrc).toContain('const rowEl = bodyEl?.closest?.(".ayat-row") || bodyEl || null;');
    expect(appSrc).toContain("const isRowOutOfView = hasRowRect");
    expect(appSrc).toContain('data-inline-dock-owner={isInlineDockOwner ? "true" : undefined}');
    expect(cssSrc).toContain(".ayat-scroll-shell {");
    expect(cssSrc).toContain('.ayat-scroll.has-inline-right-dock .ayat-row[data-inline-dock-owner="true"]');
    expect(cssSrc).toContain("@media (max-width: 768px)");
    expect(cssSrc).toContain("@media (max-width: 480px)");
    expect(cssSrc).toContain(".ayat-inline-right-dock.is-active");
    expect(cssSrc).toContain('.ayat-inline-right-dock.is-active[data-dock-occluded="true"]');
    expect(cssSrc).toContain("@keyframes ayatDockSectionIn");
    expect(cssSrc).toContain("@keyframes ayatRailEnter");
    expect(cssSrc).toContain("transition: opacity .2s ease, transform .24s cubic-bezier(.16, 1, .3, 1), visibility .2s ease;");
    expect(cssSrc).toContain("position: absolute;");
    expect(cssSrc).toContain("max-width: calc(100% - 12px);");
    expect(cssSrc).not.toMatch(/\.ayat-inline-right-dock\.is-active\s*\{[^}]*position:\s*fixed;/);
    expect(cssSrc).toContain(".ayat-scroll.has-inline-right-dock .ayat-main");
    expect(cssSrc).toContain(".ayat-scroll.has-inline-right-dock .ayat-mastery-col");
    expect(cssSrc).toContain("overflow: visible;");
    expect(cssSrc).toContain("order: -2;");
    expect(cssSrc).toContain("order: -1;");
    expect(cssSrc).toContain("order: 1;");
    expect(cssSrc).toContain("margin-right: 0 !important;");
    expect(cssSrc).toContain(".ayat-scroll.has-inline-right-dock .submenu,");
    expect(cssSrc).toContain(".ayat-scroll.has-inline-right-dock .ayat-translation-block");
    expect(cssSrc).toContain(".ayat-scroll.has-inline-right-dock .part-selection-hint-anim");
    expect(cssSrc).toContain("width: 84px;");
    expect(cssSrc).toContain("--inline-dock-w: 84px;");
    expect(cssSrc).toContain("--inline-dock-gutter: 94px;");
  });

  it("supports list fullscreen mode hiding headers and bars except navigation on the Quran page", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    expect(appSrc).toContain('safeGetItem("quran_list_fullscreen", false)');
    expect(appSrc).toContain('safeSetItem("quran_list_fullscreen", listFullscreen)');
    expect(appSrc).toContain("is-list-fullscreen");
    expect(appSrc).toContain('data-list-fullscreen={listFullscreen ? "true" : "false"}');
    expect(appSrc).toContain("data-active-page={activePage}");
    expect(appSrc).toContain('data-testid="list-fullscreen-toggle-btn"');
    expect(appSrc).toContain('data-testid="header-bar-toggle-list-fullscreen"');

    // Toggle button must live directly inside header (outside .header-actions) so it stays reachable to exit
    const navSlotEnd = appSrc.indexOf('</nav>\n          </EditableUiSlot>');
    const toggleBtnIdx = appSrc.indexOf('data-testid="list-fullscreen-toggle-btn"');
    const headerActionsIdx = appSrc.indexOf('<div className="header-actions">');
    expect(navSlotEnd).toBeGreaterThan(-1);
    expect(toggleBtnIdx).toBeGreaterThan(navSlotEnd);
    expect(headerActionsIdx).toBeGreaterThan(toggleBtnIdx);

    // CSS hides logo, header actions, bars menu, beginner banner, surah header, study recency bar, and presentation picker
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .header-logo');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .header-actions');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .header-bars-menu-wrap');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .main > .m-surah-header-container');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .main > .study-recency-legend-bar');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"]:not(.is-ui-edit-mode) .main > .vp-live-bar');
    expect(cssSrc).toContain('.app.is-list-fullscreen[data-active-page="quran"] .header-nav');
  });

  it("keeps UI editor reachable via recovery button and Barres menu when headerBar or headerActions is hidden", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    expect(appSrc).toContain('data-testid="ui-edit-recovery-btn"');
    expect(appSrc).toContain('data-testid="header-bar-open-ui-editor"');
    expect(appSrc).toContain('isElementVisible(uiElementsVisibility, "headerBar")');
    expect(appSrc).toContain('isElementVisible(uiElementsVisibility, "headerActions")');
    expect(appSrc).toContain("const shouldShowUiRecovery = !uiEditMode && (!isHeaderBarShownForRecovery || !isHeaderActionsShownForRecovery);");

    // Recovery button must live outside </header> so removing headerBar cannot hide it
    const headerCloseIdx = appSrc.indexOf("</header>");
    const recoveryBtnIdx = appSrc.indexOf('data-testid="ui-edit-recovery-btn"');
    expect(headerCloseIdx).toBeGreaterThan(-1);
    expect(recoveryBtnIdx).toBeGreaterThan(headerCloseIdx);

    expect(cssSrc).toContain(".ui-edit-recovery-btn {");
    expect(cssSrc).toContain(".ui-edit-recovery-btn.is-header-hidden {");
    expect(cssSrc).toContain(".ui-edit-recovery-btn.is-header-visible {");
    expect(cssSrc).toContain(".header-bars-action-btn {");
  });

  it("animates Quran page panels, drawers, popovers, swipe overlays, context menu, and fullscreen transitions without layout breaks", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const surahHeaderSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/SurahHeader.jsx"), "utf8");
    const vpSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/VersePresentationPicker.jsx"), "utf8");
    const swipeIndicatorSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/SwipeActionIndicator.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    expect(appSrc).toContain("useAnimatedPresence");
    expect(appSrc).toContain("headerBarsMenuPresence.shouldRender");
    expect(appSrc).toContain("swipeHudPresence.shouldRender");
    expect(appSrc).toContain("selMenuPresence.shouldRender");
    expect(appSrc).toContain("uiRecoveryPresence.shouldRender");
    expect(appSrc).toContain('className="voice-input-collapse"');

    expect(vpSrc).toContain('<AnimatedCollapsible isOpen={showFineTune} className="vp-live-tune-collapse">');
    expect(surahHeaderSrc).toContain('<AnimatedCollapsible isOpen={showSurahInfo} className="m-surah-info-collapse">');
    expect(surahHeaderSrc).toContain('<AnimatedCollapsible isOpen={showRootPanel} className="m-inline-panel-collapse">');
    expect(surahHeaderSrc).toContain('<AnimatedCollapsible isOpen={showMasteryFilter} className="m-inline-panel-collapse">');
    expect(surahHeaderSrc).toContain('<AnimatedCollapsible isOpen={showAyatJump} className="m-inline-panel-collapse">');
    expect(surahHeaderSrc).toContain("tajweedDrawerPresence.shouldRender");
    expect(surahHeaderSrc).toContain("optionsDrawerPresence.shouldRender");
    expect(surahHeaderSrc).toContain("langDrawerPresence.shouldRender");
    expect(swipeIndicatorSrc).toContain("useReducedMotionPresence");

    expect(cssSrc).toContain("@keyframes panelDropdownOut");
    expect(cssSrc).toContain("@keyframes slideDownDrawer");
    expect(cssSrc).toContain("@keyframes swipeIndicatorInLeft");
    expect(cssSrc).toContain("@keyframes swipeIndicatorOutLeft");
    expect(cssSrc).toContain("@keyframes swipeHudIn");
    expect(cssSrc).toContain("@keyframes swipeHudOut");
    expect(cssSrc).toContain("@keyframes selContextIn");
    expect(cssSrc).toContain("@keyframes selContextOut");
    expect(cssSrc).toContain("@keyframes uiEditToolbarIn");
    expect(cssSrc).toContain("@keyframes recoveryPillIn");
    expect(cssSrc).toContain("@keyframes recoveryPillOut");
    expect(cssSrc).toContain("@keyframes quranFloatIn");
    // List fullscreen collapses smoothly instead of abrupt display: none
    expect(cssSrc).toContain("max-height: 0 !important;");
    expect(cssSrc).not.toMatch(/\.app\.is-list-fullscreen\[data-active-page="quran"\][^{]*\{[^}]*display:\s*none\s*!important;/);
  });

  it("animates toggled header and Quran page bars smoothly in and out without initial-load flicker", () => {
    const slotSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/EditableUiSlot.jsx"), "utf8");
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const surahHeaderSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/SurahHeader.jsx"), "utf8");
    const vpSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/VersePresentationPicker.jsx"), "utf8");
    const bannerSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/BeginnerGuideBanner.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    // EditableUiSlot supports opt-in vertical/horizontal animated presence without animating on initial mount
    expect(slotSrc).toContain("function AnimatedHorizontalBar(");
    expect(slotSrc).toContain("animatePresence = false");
    expect(slotSrc).toContain("animateOnMount={false}");
    expect(slotSrc).toContain("ui-bar-collapse--${elementId}");
    expect(slotSrc).toContain("ui-bar-h-collapse--${elementId}");

    // All 7 toggled bar slots opt into animated presence
    expect(appSrc).toContain('<EditableUiSlot elementId="headerBar" inline={false} className="ui-edit-header-container" animatePresence="vertical">');
    expect(appSrc).toContain('<EditableUiSlot elementId="headerActions" inline={true} showPlaceholder={true} animatePresence="horizontal">');
    expect(appSrc).toContain('<EditableUiSlot elementId="studyRecencyBar" inline={false} animatePresence="vertical">');
    expect(surahHeaderSrc).toContain('<EditableUiSlot elementId="surahHeaderCard" inline={false} className="ui-edit-header-container" animatePresence="vertical">');
    expect(surahHeaderSrc).toContain('<EditableUiSlot elementId="surahActionsBar" inline={false} className="ui-edit-header-container" animatePresence="vertical">');
    expect(vpSrc).toContain('<EditableUiSlot elementId="versePresentationPicker" inline={false} animatePresence="vertical">');
    expect(bannerSrc).toContain('<EditableUiSlot elementId="beginnerBanner" inline={false} animatePresence="vertical">');

    // CSS defines smooth vertical/horizontal bar transitions, z-index safety, and reduced-motion opt-out
    expect(cssSrc).toContain(".ui-bar-collapse--headerBar {");
    expect(cssSrc).toContain(".ui-bar-h-collapse {");
    expect(cssSrc).toContain("@keyframes uiBarHIn {");
    expect(cssSrc).toContain("@keyframes uiBarHOut {");
    expect(cssSrc).toContain("@keyframes uiBarHInnerIn {");
    expect(cssSrc).toContain("@keyframes uiBarHInnerOut {");
    expect(cssSrc).toContain(".header > .ui-bar-h-collapse--headerActions");
    expect(cssSrc).toContain(".main > .ui-bar-collapse--studyRecencyBar");
    expect(cssSrc).toContain(".main > .ui-bar-collapse--versePresentationPicker");
    expect(cssSrc).toContain(".main > .ui-bar-collapse--beginnerBanner");
  });

  it("animates every page change with direction-aware slide/fade, progress sweep, active nav settle, and no horizontal overflow", () => {
    resetPageTransitionHistory();
    expect(getPageTransitionDirection(null, "quran")).toBe("fade");
    expect(getPageTransitionDirection("quran", "quran")).toBe("fade");
    expect(getPageTransitionDirection("quran", "dashboard")).toBe("forward");
    expect(getPageTransitionDirection("dashboard", "quran")).toBe("back");
    expect(getPageTransitionDirection("revision", "revision-memorise")).toBe("forward");
    expect(getPageTransitionDirection("revision-questions", "revision")).toBe("back");
    expect(getPageTransitionDirection("unknown-a", "quran")).toBe("fade");

    // Ensure animations are enabled for the rendered test
    if (!store.getState().ui.enableAnimations) {
      store.dispatch(uiActions.toggleEnableAnimations());
    }

    const { rerender, queryByTestId, container } = render(
      <Provider store={store}>
        <PageTransitionProgressBar routeKey="/quran/1/1" />
        <AnimatedPage pageKey="quran">
          <div>Quran view</div>
        </AnimatedPage>
      </Provider>
    );
    // Initial mount stays calm: fade direction and no top sweep bar yet
    expect(container.querySelector(".page-container")?.getAttribute("data-page-dir")).toBe("fade");
    expect(container.querySelector(".page-container")?.getAttribute("data-page-anim")).toBe("on");
    expect(queryByTestId("page-transition-bar")).toBeNull();

    // Changing only ayat inside /quran does NOT trigger page-transition sweep
    rerender(
      <Provider store={store}>
        <PageTransitionProgressBar routeKey="/quran/1/2" />
        <AnimatedPage pageKey="quran">
          <div>Quran view</div>
        </AnimatedPage>
      </Provider>
    );
    expect(queryByTestId("page-transition-bar")).toBeNull();

    // Changing to dashboard slides forward and shows the top sweep bar
    rerender(
      <Provider store={store}>
        <PageTransitionProgressBar routeKey="/dashboard" />
        <AnimatedPage pageKey="dashboard">
          <div>Dashboard view</div>
        </AnimatedPage>
      </Provider>
    );
    expect(container.querySelector(".page-container")?.getAttribute("data-page-dir")).toBe("forward");
    expect(queryByTestId("page-transition-bar")).not.toBeNull();

    // Changing back to quran slides backward
    rerender(
      <Provider store={store}>
        <PageTransitionProgressBar routeKey="/quran/1" />
        <AnimatedPage pageKey="quran">
          <div>Quran view</div>
        </AnimatedPage>
      </Provider>
    );
    expect(container.querySelector(".page-container")?.getAttribute("data-page-dir")).toBe("back");

    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(appSrc).toContain("<PageTransitionProgressBar routeKey={location.pathname} />");
    expect(appSrc).toContain('<AnimatedPage pageKey="revision-memorise">');
    expect(appSrc).toContain('<AnimatedPage pageKey="revision-questions">');
    expect(cssSrc).toContain("@keyframes pageEnterFade");
    expect(cssSrc).toContain("@keyframes pageEnterForward");
    expect(cssSrc).toContain("@keyframes pageEnterBack");
    expect(cssSrc).toContain("@keyframes pageTransitionSweep");
    expect(cssSrc).toContain("@keyframes navTabActivate");
    expect(cssSrc).toContain("@keyframes pageLoadingIn");
    expect(cssSrc).toContain("overflow-x: clip !important;");
  });

  it("styles inline and fallback ayat play/pause buttons with explicit transitions and reduced-motion opt-out", () => {
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(cssSrc).toContain(".ayat-inline-play-btn {");
    expect(cssSrc).toContain(".ayat-inline-play-btn.is-playing {");
    expect(cssSrc).toContain(".ayat-play-fallback-btn {");
    expect(cssSrc).toContain(".submenu-ayat-play-btn {");
    expect(cssSrc).toContain(".playing-arabic-inline-text{width:100%;min-width:0;direction:rtl;text-align:right;overflow-wrap:break-word;word-break:break-word;color:var(--text);}");
    expect(cssSrc).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.ayat-inline-play-btn,[\s\S]*\.ayat-play-fallback-btn,[\s\S]*\.submenu-ayat-play-btn/);
  });

  it("styles silenced words prominently for both inline mute and global player silence modes with reduced-motion opt-out", () => {
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(cssSrc).toContain(".ayat-word-node--audioMute.is-silenced-word {");
    expect(cssSrc).toContain(".is-silenced-word.is-global-silenced-word,");
    expect(cssSrc).toContain(".ayat-word-silenced {");
    expect(cssSrc).toContain('.is-silenced-word.is-global-silenced-word[data-silence-mode="skip"],');
    expect(cssSrc).toContain(".inline-discovery-word--hidden.is-silenced-word.is-global-silenced-word {");
    expect(cssSrc).toContain(".silenced-word-inline-badge {");
    const reducedBlock = cssSrc.slice(cssSrc.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reducedBlock).toContain(".is-silenced-word.is-global-silenced-word,");
    expect(reducedBlock).toContain(".ayat-word-silenced,");
    expect(reducedBlock).toContain(".is-silenced-word.is-audio-silenced-now,");
  });
});

