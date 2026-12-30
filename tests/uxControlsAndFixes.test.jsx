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
import { smoothScrollElementToContainerTop } from "../src/components/common/AnimatedWrappers.jsx";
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
});
