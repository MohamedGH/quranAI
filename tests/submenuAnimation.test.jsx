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
} from "../src/components/common/AnimatedWrappers.jsx";
import { UI_PREFERENCE_STORAGE_KEYS } from "../src/utils/syncUtils.js";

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

  it("honors prefers-reduced-motion without waiting for animation timers", () => {
    const originalMatchMedia = window.matchMedia;
    const mediaQuery = {
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    window.matchMedia = vi.fn(() => mediaQuery);

    try {
      const { rerender } = render(
        <Provider store={store}>
          <AnimatedSubmenu isOpen={true}>
            <div data-testid="submenu-body">Contenu sous-menu</div>
          </AnimatedSubmenu>
        </Provider>
      );

      const opened = screen.getByTestId("animated-submenu");
      expect(opened.getAttribute("data-submenu-anim")).toBe("off");
      expect(opened.getAttribute("data-submenu-state")).toBe("open");
      expect(opened.className).toContain("no-anim");
      expect(vi.getTimerCount()).toBe(0);

      rerender(
        <Provider store={store}>
          <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
        </Provider>
      );
      expect(screen.queryByTestId("animated-submenu")).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      if (originalMatchMedia) window.matchMedia = originalMatchMedia;
      else delete window.matchMedia;
    }
  });


  it("switches an active submenu to immediate transitions when the system preference changes", () => {
    const originalMatchMedia = window.matchMedia;
    let onPreferenceChange;
    const mediaQuery = {
      matches: false,
      addEventListener: (_event, callback) => { onPreferenceChange = callback; },
      removeEventListener: vi.fn(),
    };
    window.matchMedia = vi.fn(() => mediaQuery);

    try {
      const { rerender } = render(
        <Provider store={store}>
          <AnimatedSubmenu isOpen={true}>
            <div data-testid="submenu-body">Contenu sous-menu</div>
          </AnimatedSubmenu>
        </Provider>
      );

      expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-anim")).toBe("on");
      expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("opening");

      act(() => {
        mediaQuery.matches = true;
        onPreferenceChange?.();
      });

      const reducedMotionNode = screen.getByTestId("animated-submenu");
      expect(reducedMotionNode.getAttribute("data-submenu-anim")).toBe("off");
      expect(reducedMotionNode.getAttribute("data-submenu-state")).toBe("open");
      expect(reducedMotionNode.className).toContain("no-anim");
      expect(vi.getTimerCount()).toBe(0);

      rerender(
        <Provider store={store}>
          <AnimatedSubmenu isOpen={false}>{null}</AnimatedSubmenu>
        </Provider>
      );
      expect(screen.queryByTestId("animated-submenu")).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      if (originalMatchMedia) window.matchMedia = originalMatchMedia;
      else delete window.matchMedia;
    }
  });

});