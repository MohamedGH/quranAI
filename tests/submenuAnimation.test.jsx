// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, cleanup } from "@testing-library/react";
import { Provider } from "react-redux";
import { store, sel, uiActions } from "../src/store.js";
import {
  AnimatedSubmenu,
  SUBMENU_OPEN_DURATION_MS,
  SUBMENU_CLOSE_DURATION_MS,
  useReducedMotionPresence,
  AnimatedCollapsible,
} from "../src/components/common/AnimatedWrappers.jsx";
import { UI_PREFERENCE_STORAGE_KEYS } from "../src/utils/syncUtils.js";

function ReducedMotionPresenceProbe({ isOpen }) {
  const presence = useReducedMotionPresence(isOpen, 170);
  return presence.shouldRender
    ? React.createElement("div", {
        "data-testid": "presence-probe",
        "data-phase": presence.phase,
        "aria-hidden": presence.isClosing || undefined,
      }, "presence")
    : null;
}

describe("Toggleable submenu open/close animation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
  });

  it("animates opening and closing while keeping submenu content mounted during close transition", () => {
    const { rerender } = render(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>
          <div data-testid="submenu-body">Contenu sous-menu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    expect(screen.queryByTestId("animated-submenu")).toBeNull();

    // Open -> enters "opening" then settles into "open"
    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={true}>
          <div data-testid="submenu-body">Contenu sous-menu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    const opened = screen.getByTestId("animated-submenu");
    expect(opened.getAttribute("data-submenu-anim")).toBe("on");
    expect(opened.getAttribute("data-submenu-state")).toBe("opening");
    expect(opened.className).toContain("opening");
    expect(screen.getByTestId("submenu-body")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(SUBMENU_OPEN_DURATION_MS);
    });
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("open");

    // Close -> plays closing animation using cached children, then unmounts cleanly
    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
      </Provider>
    );

    const closing = screen.getByTestId("animated-submenu");
    expect(closing.getAttribute("data-submenu-state")).toBe("closing");
    expect(closing.className).toContain("closing");
    expect(closing.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByTestId("submenu-body")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(SUBMENU_CLOSE_DURATION_MS);
    });
    expect(screen.queryByTestId("animated-submenu")).toBeNull();
  });

  it("cancels pending close unmount if the submenu is re-opened mid-animation", () => {
    const { rerender } = render(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={true}>
          <div data-testid="submenu-body">Contenu sous-menu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    act(() => {
      vi.advanceTimersByTime(SUBMENU_OPEN_DURATION_MS);
    });

    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
      </Provider>
    );
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("closing");

    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={true}>
          <div data-testid="submenu-body">Contenu sous-menu</div>
        </AnimatedSubmenu>
      </Provider>
    );
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("opening");

    act(() => {
      vi.advanceTimersByTime(SUBMENU_CLOSE_DURATION_MS + SUBMENU_OPEN_DURATION_MS);
    });
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("open");
  });

  it("opens and closes instantaneously with no animation class when toggled off", () => {
    store.dispatch(uiActions.toggleSubmenuAnimation());
    expect(sel.submenuAnimationEnabled(store.getState())).toBe(false);

    const { rerender } = render(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={true}>
          <div data-testid="submenu-body">Contenu sous-menu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    const node = screen.getByTestId("animated-submenu");
    expect(node.getAttribute("data-submenu-anim")).toBe("off");
    expect(node.className).toContain("no-anim");

    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
      </Provider>
    );
    expect(screen.queryByTestId("animated-submenu")).toBeNull();
  });

  it("persists submenuAnimationEnabled locally and registers it in cloud sync preferences", () => {
    expect(UI_PREFERENCE_STORAGE_KEYS.submenuAnimationEnabled).toBe("quran_submenuAnimationEnabled");

    store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ submenuAnimationEnabled: false }));
    expect(sel.submenuAnimationEnabled(store.getState())).toBe(false);

    store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ submenuAnimationEnabled: true }));
    expect(sel.submenuAnimationEnabled(store.getState())).toBe(true);
  });

  it("wires live isOpen into AnimatedSubmenu in App.jsx and exposes UI-Editor-wrapped toggles in options modals", () => {
    const app = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const optionsModal = readFileSync(resolve(cwd(), "src/components/sync/OptionsModal.jsx"), "utf8");
    const surahAllOptions = readFileSync(resolve(cwd(), "src/components/common/SurahAllOptionsModal.jsx"), "utf8");
    const appCss = readFileSync(resolve(cwd(), "src/components/common/app.css"), "utf8");

    expect(app).toContain("<AnimatedSubmenu isOpen={isOpen}>");
    expect(optionsModal).toContain('elementId="submenuAnimationToggle"');
    expect(optionsModal).toContain('testId="options-toggle-submenu-animation"');
    expect(surahAllOptions).toContain('elementId="submenuAnimationToggle"');
    expect(surahAllOptions).toContain('data-testid="surah-options-toggle-submenu-animation"');
    expect(appCss).toContain(".submenu-anim-wrap.opening{");
    expect(appCss).toContain(".submenu-anim-wrap.closing{");
    expect(appCss).toContain(".submenu-anim-wrap.no-anim{");
    expect(appCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("animates AnimatedCollapsible open/close smoothly and cancels pending unmount on rapid reopen", async () => {
    const {
      AnimatedCollapsible,
      INLINE_COLLAPSIBLE_OPEN_MS,
      INLINE_COLLAPSIBLE_CLOSE_MS,
    } = await import("../src/components/common/AnimatedWrappers.jsx");

    const { rerender } = render(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={false} testId="collapsible-test">
          <div data-testid="collapsible-body">Contenu repliable</div>
        </AnimatedCollapsible>
      </Provider>
    );

    expect(screen.queryByTestId("collapsible-test")).toBeNull();

    rerender(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={true} testId="collapsible-test">
          <div data-testid="collapsible-body">Contenu repliable</div>
        </AnimatedCollapsible>
      </Provider>
    );

    const opening = screen.getByTestId("collapsible-test");
    expect(opening.getAttribute("data-collapsible-anim")).toBe("on");
    expect(opening.getAttribute("data-collapsible-state")).toBe("opening");
    expect(opening.className).toContain("inline-collapsible-wrap opening");

    act(() => {
      vi.advanceTimersByTime(INLINE_COLLAPSIBLE_OPEN_MS);
    });
    expect(screen.getByTestId("collapsible-test").getAttribute("data-collapsible-state")).toBe("open");

    rerender(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={false} testId="collapsible-test">
          {null}
        </AnimatedCollapsible>
      </Provider>
    );
    const closing = screen.getByTestId("collapsible-test");
    expect(closing.getAttribute("data-collapsible-state")).toBe("closing");
    expect(closing.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByTestId("collapsible-body")).toBeTruthy();

    // Reopen before close finishes -> cancels unmount and re-enters opening
    rerender(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={true} testId="collapsible-test">
          <div data-testid="collapsible-body">Contenu repliable</div>
        </AnimatedCollapsible>
      </Provider>
    );
    expect(screen.getByTestId("collapsible-test").getAttribute("data-collapsible-state")).toBe("opening");

    act(() => {
      vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS + INLINE_COLLAPSIBLE_OPEN_MS);
    });
    expect(screen.getByTestId("collapsible-test").getAttribute("data-collapsible-state")).toBe("open");

    // Full close waits INLINE_COLLAPSIBLE_CLOSE_MS before unmount
    rerender(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={false} testId="collapsible-test">
          {null}
        </AnimatedCollapsible>
      </Provider>
    );
    act(() => {
      vi.advanceTimersByTime(INLINE_COLLAPSIBLE_CLOSE_MS);
    });
    expect(screen.queryByTestId("collapsible-test")).toBeNull();
  });

  it("respects prefers-reduced-motion for AnimatedSubmenu, AnimatedCollapsible, and post-animation scroll timing", async () => {
    const {
      AnimatedCollapsible,
      prefersReducedMotion,
      getPostAnimationScrollBehavior,
      getSubmenuAnimationDelayMs,
    } = await import("../src/components/common/AnimatedWrappers.jsx");

    // Default jsdom (reduced motion off)
    expect(prefersReducedMotion()).toBe(false);
    expect(getPostAnimationScrollBehavior()).toBe("smooth");
    expect(getSubmenuAnimationDelayMs(true)).toBe(SUBMENU_OPEN_DURATION_MS + 20);
    expect(getSubmenuAnimationDelayMs(false)).toBe(0);

    // Enable prefers-reduced-motion: reduce
    vi.stubGlobal("matchMedia", vi.fn((query) => ({
      matches: String(query).includes("prefers-reduced-motion: reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));

    expect(prefersReducedMotion()).toBe(true);
    expect(getPostAnimationScrollBehavior()).toBe("auto");
    expect(getSubmenuAnimationDelayMs(true)).toBe(0);

    const { rerender } = render(
      <Provider store={store}>
        <div>
          <AnimatedSubmenu isOpen={true}>
            <div>Submenu</div>
          </AnimatedSubmenu>
          <AnimatedCollapsible isOpen={true} testId="reduced-collapsible">
            <div>Collapsible</div>
          </AnimatedCollapsible>
        </div>
      </Provider>
    );

    expect(screen.getByTestId("animated-submenu").className).toContain("no-anim");
    expect(screen.getByTestId("reduced-collapsible").className).toContain("no-anim");
    expect(screen.getByTestId("reduced-collapsible").getAttribute("data-collapsible-anim")).toBe("off");

    // Closing unmounts immediately with no delay
    rerender(
      <Provider store={store}>
        <div>
          <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
          <AnimatedCollapsible isOpen={false} testId="reduced-collapsible">{null}</AnimatedCollapsible>
        </div>
      </Provider>
    );
    expect(screen.queryByTestId("animated-submenu")).toBeNull();
    expect(screen.queryByTestId("reduced-collapsible")).toBeNull();

    vi.unstubAllGlobals();
  });

  it("wires post-animation scroll and inline cutting/mode collapsibles in App.jsx and app.css", () => {
    const app = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const appCss = readFileSync(resolve(cwd(), "src/components/common/app.css"), "utf8");

    expect(app).toContain("pendingSelectionScrollRef");
    expect(app).toContain("getSubmenuAnimationDelayMs(submenuAnimationEnabled)");
    expect(app).toContain("behavior: getPostAnimationScrollBehavior()");
    const selectionScrollSlice = app.slice(
      app.indexOf("// Smoothly scroll to the newly selected ayat"),
      app.indexOf("}, [openAyatNum, openCrossAyatKey, submenuAnimationEnabled, disableAyatAutoScroll")
    );
    expect(selectionScrollSlice).toContain('block: "start"');
    expect(selectionScrollSlice).not.toContain('block: "center"');
    expect(app).toContain('testId={`inline-group-controls-collapsible-${ayat.numberInSurah}`}');
    expect(app).toContain("className={`part-selection-hint-anim${submenuAnimationEnabled ? \"\" : \" no-anim\"}`}");
    expect(app).toContain("className={`ayat-arabic${submenuAnimationEnabled ? \" inline-mode-transition\" : \"\"}`}");

    expect(appCss).toContain(".inline-collapsible-wrap.opening{");
    expect(appCss).toContain(".inline-collapsible-wrap.closing{");
    expect(appCss).toContain(".inline-group-toolbar-panel{");
    expect(appCss).not.toMatch(/\.inline-group-toolbar-panel\{[^}]*transition:\s*all/);
    expect(appCss).toContain(".inline-collapsible-wrap.opening,");
  });

  it("keeps opening timer exact without resetting and clears pending timers cleanly on unmount", () => {
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    const setSpy = vi.spyOn(globalThis, "setTimeout");

    const { unmount, rerender } = render(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>
          <div data-testid="submenu-body">Contenu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    setSpy.mockClear();
    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={true}>
          <div data-testid="submenu-body">Contenu</div>
        </AnimatedSubmenu>
      </Provider>
    );

    const openCalls = setSpy.mock.calls.filter(([, delay]) => delay === SUBMENU_OPEN_DURATION_MS);
    expect(openCalls).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(SUBMENU_OPEN_DURATION_MS - 1);
    });
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("opening");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("open");

    // Start closing and unmount mid-animation -> close timer must be cleared
    rerender(
      <Provider store={store}>
        <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
      </Provider>
    );
    clearSpy.mockClear();
    unmount();
    expect(clearSpy).toHaveBeenCalled();

    // Advancing timers after unmount must not throw
    expect(() => {
      act(() => {
        vi.advanceTimersByTime(SUBMENU_CLOSE_DURATION_MS + 50);
      });
    }).not.toThrow();

    clearSpy.mockRestore();
    setSpy.mockRestore();
  });

  it("smoothly scrolls container via rAF so target aligns cleanly at the top edge and supports reduced motion and cancellation", async () => {
    const { smoothScrollElementToContainerTop } = await import("../src/components/common/AnimatedWrappers.jsx");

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
    Object.defineProperty(container, "clientTop", { value: 2, configurable: true });
    container.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600, left: 0, right: 400, width: 400 });
    // Target currently sits 300px below container's visible top (viewportTop = 102)
    target.getBoundingClientRect = () => ({
      top: 402 - (scrollTopVal - 100),
      bottom: 522 - (scrollTopVal - 100),
      height: 120,
      left: 0,
      right: 400,
      width: 400,
    });
    target.style.scrollMarginTop = "36px";

    const rafCallbacks = [];
    let rafSeq = 1;
    let fakeNow = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => fakeNow);
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      const id = rafSeq++;
      rafCallbacks.push({ id, cb });
      return id;
    });
    const cancelSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
      const idx = rafCallbacks.findIndex((item) => item.id === id);
      if (idx >= 0) rafCallbacks.splice(idx, 1);
    });

    const recordedDurations = [];
    const onComplete = vi.fn();
    smoothScrollElementToContainerTop(container, target, {
      behavior: "smooth",
      onDuration: (d) => recordedDurations.push(d),
      onComplete,
    });

    // Desired top = 100 + (402 - 102) - 36 = 364
    expect(recordedDurations).toHaveLength(1);
    expect(rafCallbacks).toHaveLength(1);
    expect(onComplete).not.toHaveBeenCalled();

    // Mid-animation frame (~50% elapsed) moves partway with easeOutCubic (no instant jump, not opened yet)
    const duration = recordedDurations[0];
    fakeNow = 1000 + duration * 0.5;
    const first = rafCallbacks.shift();
    first.cb(fakeNow);
    expect(scrollTopVal).toBeGreaterThan(100);
    expect(scrollTopVal).toBeLessThan(364);
    expect(onComplete).not.toHaveBeenCalled();

    // Final frame lands exactly at top (respecting 36px scrollMarginTop), THEN triggers onComplete
    fakeNow = 1000 + duration + 10;
    const last = rafCallbacks.shift();
    last.cb(fakeNow);
    expect(Math.round(scrollTopVal)).toBe(364);
    expect(onComplete).toHaveBeenCalledTimes(1);

    // Already aligned at top fires onComplete immediately without queuing rAF
    const onCompleteAlreadyAligned = vi.fn();
    smoothScrollElementToContainerTop(container, target, {
      behavior: "smooth",
      onComplete: onCompleteAlreadyAligned,
    });
    expect(onCompleteAlreadyAligned).toHaveBeenCalledTimes(1);
    expect(rafCallbacks).toHaveLength(0);

    // Instant mode ("auto") sets scrollTop immediately and fires onComplete without queuing rAF
    scrollTopVal = 50;
    const onCompleteAuto = vi.fn();
    smoothScrollElementToContainerTop(container, target, { behavior: "auto", onComplete: onCompleteAuto });
    expect(Math.round(scrollTopVal)).toBe(364);
    expect(onCompleteAuto).toHaveBeenCalledTimes(1);
    expect(rafCallbacks).toHaveLength(0);

    // Cancellation stops pending animation immediately and never invokes onComplete
    scrollTopVal = 100;
    const onCompleteCancelled = vi.fn();
    const cancel = smoothScrollElementToContainerTop(container, target, {
      behavior: "smooth",
      onComplete: onCompleteCancelled,
    });
    expect(rafCallbacks).toHaveLength(1);
    cancel();
    expect(cancelSpy).toHaveBeenCalled();
    expect(rafCallbacks).toHaveLength(0);
    expect(onCompleteCancelled).not.toHaveBeenCalled();

    rafSpy.mockRestore();
    cancelSpy.mockRestore();
    vi.restoreAllMocks();
    container.remove();
  });

  it("handles repeated consecutive smooth scrolls (down, shifting target, up), rAF clock skew, and bottom clamping", async () => {
    const { smoothScrollElementToContainerTop } = await import("../src/components/common/AnimatedWrappers.jsx");

    const container = document.createElement("div");
    const rowA = document.createElement("div");
    const rowB = document.createElement("div");
    const rowC = document.createElement("div");
    container.append(rowA, rowB, rowC);
    document.body.appendChild(container);

    let scrollTopVal = 0;
    let scrollHeightVal = 2000;
    Object.defineProperty(container, "scrollTop", {
      get: () => scrollTopVal,
      set: (v) => { scrollTopVal = v; },
      configurable: true,
    });
    Object.defineProperty(container, "scrollHeight", {
      get: () => scrollHeightVal,
      configurable: true,
    });
    Object.defineProperty(container, "clientHeight", {
      value: 600,
      configurable: true,
    });
    container.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600, left: 0, right: 400, width: 400 });

    const offsets = { a: 250, b: 820, c: 120 };
    const bindOffset = (el, key) => {
      el.getBoundingClientRect = () => ({
        top: 100 + offsets[key] - scrollTopVal,
        bottom: 220 + offsets[key] - scrollTopVal,
        height: 120,
        left: 0,
        right: 400,
        width: 400,
      });
    };
    bindOffset(rowA, "a");
    bindOffset(rowB, "b");
    bindOffset(rowC, "c");

    const rafCallbacks = [];
    let rafSeq = 1;
    let fakeNow = 2000;
    vi.spyOn(performance, "now").mockImplementation(() => fakeNow);
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      const id = rafSeq++;
      rafCallbacks.push({ id, cb });
      return id;
    });
    const cancelSpy = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
      const idx = rafCallbacks.findIndex((item) => item.id === id);
      if (idx >= 0) rafCallbacks.splice(idx, 1);
    });

    const runToEnd = (startClock, duration, onTick) => {
      // First tick slightly behind startClock to simulate rAF/performance clock skew
      fakeNow = startClock - 5;
      rafCallbacks.shift().cb(fakeNow);
      if (onTick) onTick();
      fakeNow = startClock + duration * 0.5;
      rafCallbacks.shift().cb(fakeNow);
      fakeNow = startClock + duration + 10;
      rafCallbacks.shift().cb(fakeNow);
    };

    // Click 1: scroll down to rowA (0 -> 250)
    let dur = 0;
    const openA = vi.fn();
    smoothScrollElementToContainerTop(container, rowA, {
      behavior: "smooth",
      onDuration: (d) => { dur = d; },
      onComplete: openA,
    });
    runToEnd(2000, dur);
    expect(Math.round(scrollTopVal)).toBe(250);
    expect(openA).toHaveBeenCalledTimes(1);

    // Click 2: scroll further down to rowB while layout shifts mid-animation (820 -> 740)
    fakeNow = 3000;
    const openB = vi.fn();
    smoothScrollElementToContainerTop(container, rowB, {
      behavior: "smooth",
      onDuration: (d) => { dur = d; },
      onComplete: openB,
    });
    runToEnd(3000, dur, () => { offsets.b = 740; });
    expect(Math.round(scrollTopVal)).toBe(740);
    expect(openB).toHaveBeenCalledTimes(1);

    // Click 3: scroll back up to rowC (740 -> 120)
    fakeNow = 4000;
    const openC = vi.fn();
    smoothScrollElementToContainerTop(container, rowC, {
      behavior: "smooth",
      onDuration: (d) => { dur = d; },
      onComplete: openC,
    });
    runToEnd(4000, dur);
    expect(Math.round(scrollTopVal)).toBe(120);
    expect(openC).toHaveBeenCalledTimes(1);

    // Bottom clamping: target beyond maxScrollTop (2000 - 600 = 1400) settles cleanly at 1400
    scrollTopVal = 1400;
    offsets.b = 1750;
    const openClamped = vi.fn();
    smoothScrollElementToContainerTop(container, rowB, {
      behavior: "smooth",
      onComplete: openClamped,
    });
    expect(openClamped).toHaveBeenCalledTimes(1);
    expect(rafCallbacks).toHaveLength(0);

    // Detached target mid-animation stops safely without calling onComplete
    scrollTopVal = 0;
    offsets.a = 300;
    const openDetached = vi.fn();
    smoothScrollElementToContainerTop(container, rowA, {
      behavior: "smooth",
      onComplete: openDetached,
    });
    rowA.remove();
    fakeNow = 5000;
    rafCallbacks.shift().cb(fakeNow);
    expect(openDetached).not.toHaveBeenCalled();

    rafSpy.mockRestore();
    cancelSpy.mockRestore();
    vi.restoreAllMocks();
    container.remove();
  });

  it("keeps animated scroll aligned with submenu opening duration while a row above collapses simultaneously", async () => {
    const { smoothScrollElementToContainerTop } = await import("../src/components/common/AnimatedWrappers.jsx");

    const container = document.createElement("div");
    const target = document.createElement("div");
    container.appendChild(target);
    document.body.appendChild(container);

    let scrollTopVal = 200;
    let targetDocTop = 700; // previous submenu open above (+500px)
    Object.defineProperty(container, "scrollTop", {
      get: () => scrollTopVal,
      set: (v) => { scrollTopVal = v; },
      configurable: true,
    });
    container.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600, left: 0, right: 400, width: 400 });
    target.getBoundingClientRect = () => ({
      top: 100 + targetDocTop - scrollTopVal,
      bottom: 220 + targetDocTop - scrollTopVal,
      height: 120,
      left: 0,
      right: 400,
      width: 400,
    });

    const rafCallbacks = [];
    let rafSeq = 1;
    let fakeNow = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => fakeNow);
    const rafSpy = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      const id = rafSeq++;
      rafCallbacks.push({ id, cb });
      return id;
    });

    let reportedDuration = 0;
    const onDone = vi.fn();
    smoothScrollElementToContainerTop(container, target, {
      behavior: "smooth",
      durationMinMs: SUBMENU_OPEN_DURATION_MS,
      onDuration: (d) => { reportedDuration = d; },
      onComplete: onDone,
    });

    expect(reportedDuration).toBeGreaterThanOrEqual(SUBMENU_OPEN_DURATION_MS);

    // Mid-way: previous submenu shrinks by 250px while scroll advances
    targetDocTop = 450;
    fakeNow = 1000 + reportedDuration * 0.5;
    rafCallbacks.shift().cb(fakeNow);
    expect(targetDocTop - scrollTopVal).toBeGreaterThan(0);
    expect(targetDocTop - scrollTopVal).toBeLessThan(120);

    // Previous submenu finishes collapsing (-500px total) and scroll lands exactly at target top
    targetDocTop = 200;
    fakeNow = 1000 + reportedDuration + 5;
    rafCallbacks.shift().cb(fakeNow);
    expect(Math.round(scrollTopVal)).toBe(200);
    expect(onDone).toHaveBeenCalledTimes(1);

    rafSpy.mockRestore();
    vi.restoreAllMocks();
    container.remove();
  });
});

describe("scroll animation measurement regression", () => {
  it("caches container geometry and computed style outside the animation frame loop", () => {
    const source = readFileSync(resolve(cwd(), "src/components/common/AnimatedWrappers.jsx"), "utf8");
    expect(source).toContain("const initialContainerRect = container.getBoundingClientRect();");
    expect(source).toContain("const computed = getStyle ? getStyle(targetEl) : null;");
    expect(source).toContain("if (Math.abs(nextTop - container.scrollTop) >= 0.25)");
  });
  it("keeps exit content mounted through closing, cancels close on reopen, then unmounts", () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(React.createElement(ReducedMotionPresenceProbe, { isOpen: true }));
    expect(screen.getByTestId("presence-probe").getAttribute("data-phase")).toBe("open");

    rerender(React.createElement(ReducedMotionPresenceProbe, { isOpen: false }));
    expect(screen.getByTestId("presence-probe").getAttribute("data-phase")).toBe("closing");
    expect(screen.getByTestId("presence-probe").getAttribute("aria-hidden")).toBe("true");

    rerender(React.createElement(ReducedMotionPresenceProbe, { isOpen: true }));
    expect(screen.getByTestId("presence-probe").getAttribute("data-phase")).toBe("open");
    act(() => vi.advanceTimersByTime(170));
    expect(screen.getByTestId("presence-probe").getAttribute("data-phase")).toBe("open");

    rerender(React.createElement(ReducedMotionPresenceProbe, { isOpen: false }));
    act(() => vi.advanceTimersByTime(170));
      expect(screen.queryByTestId("presence-probe")).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });

  it("does not animate a bar on its initial mount when animateOnMount is false", () => {
    render(
      <Provider store={store}>
        <AnimatedCollapsible isOpen={true} animateOnMount={false} testId="no-mount-animation">
          <div>Visible immediately</div>
        </AnimatedCollapsible>
      </Provider>
    );

    const wrapper = screen.getByTestId("no-mount-animation");
    expect(wrapper.getAttribute("data-collapsible-state")).toBe("open");
    expect(wrapper.className).toContain("open");
  });

});
