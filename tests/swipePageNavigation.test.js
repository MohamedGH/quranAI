// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, act, cleanup } from "@testing-library/react";
import { SwipeActionIndicator } from "../src/components/common/SwipeActionIndicator.jsx";
import { resolveQuranSwipeNavigation } from "../src/utils/swipeNavigation.js";

describe("Quran swipe navigation", () => {
  const pages = [20, 21, 22];

  it("moves to the next page on a short left swipe in page mode", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: -65, deltaY: 4, pageMode: true, pages, currentPage: 21 }))
      .toMatchObject({ action: "page", targetPage: 22, direction: "left" });
  });

  it("moves to the previous page on a short right swipe in page mode", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: 65, deltaY: 2, pageMode: true, pages, currentPage: 21 }))
      .toMatchObject({ action: "page", targetPage: 20, direction: "right" });
  });

  it("uses a long horizontal swipe to change surah", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: -145, deltaY: 5, pageMode: true, pages, currentPage: 21 }))
      .toMatchObject({ action: "surah", direction: "left" });
  });

  it("does not interpret vertical scrolling as navigation", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: 55, deltaY: 90, pageMode: true, pages, currentPage: 21 }).action).toBeNull();
  });

  it("does not change page when page mode is disabled", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: -65, deltaY: 0, pageMode: false, pages, currentPage: 21 }).action).toBeNull();
  });

  it("does not move beyond the available page range", () => {
    expect(resolveQuranSwipeNavigation({ deltaX: -65, deltaY: 0, pageMode: true, pages, currentPage: 22 }).action).toBeNull();
  });

  it("clears previous surah page/hizb/quarter/juz params and guards stale ayats when swiping to another surah", () => {
    const appSrc = readFileSync(resolve("src/App.jsx"), "utf8");
    expect(appSrc).toContain("preservePageRef.current = null;");
    expect(appSrc).toContain("dispatch(uiActions.setActivePageCoran(null));");
    expect(appSrc).toContain("page: null,\n      hizb: null,\n      quarter: null,\n      juz: null,\n      isCrossSurah: false,");
    expect(appSrc).toContain("[selectedSurah, openAyatNum, ayats, surahs, parsedRoute, navigate, dispatch, showToast]");
    expect(appSrc).toContain("const ayatsBelongToSurah = settledSurahNum === selectedSurah.number;");
    expect(appSrc).toContain("ayats={settledSurahNum === selectedSurah.number ? ayats : []}");
    expect(appSrc).toContain("pageMeta={settledSurahNum === selectedSurah.number ? pageMeta : null}");
    expect(appSrc).toContain("surahMeta={settledSurahNum === selectedSurah.number ? surahMeta : null}");
    expect(appSrc).toContain("{pageMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {");
    expect(appSrc).toContain("{hizbMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {");
    expect(appSrc).toContain("{quarterHizbMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {");
    expect(appSrc).toContain("{juzMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {");
  });

  it("wires live SwipeActionIndicator with cancel handlers in both reader and fullscreen modal", () => {
    const appSrc = readFileSync(resolve("src/App.jsx"), "utf8");
    const fsSrc = readFileSync(resolve("src/components/common/AyatFullScreenModal.jsx"), "utf8");
    const indicatorSrc = readFileSync(resolve("src/components/common/SwipeActionIndicator.jsx"), "utf8");

    expect(indicatorSrc).toContain('data-testid="swipe-action-indicator"');
    expect(indicatorSrc).toContain('data-testid="swipe-preview-cancel"');

    expect(appSrc).toContain("computeQuranSwipePreview");
    expect(appSrc).toMatch(/<SwipeActionIndicator\s+preview=\{swipePreview\}\s+onCancel=\{handleCancelActiveSwipe\}\s*\/>/);
    expect(appSrc).toContain("onTouchCancel={handleAyatTouchCancel}");

    expect(fsSrc).toContain("computeFullscreenSwipePreview");
    expect(fsSrc).toMatch(/<SwipeActionIndicator\s+preview=\{fsSwipePreview\}\s+onCancel=\{handleCancelFsSwipe\}\s*\/>/);
    expect(fsSrc).toContain("onTouchCancel={handleTouchCancel}");
  });

  it("guards surah swipe scrolling against stale refs and verse-1 virtual window resets", () => {
    const appSrc = readFileSync(resolve("src/App.jsx"), "utf8");

    expect(appSrc).toContain("createPendingSwipeScrollTarget(navResult.targetSurahNum, targetAyat)");
    expect(appSrc).toContain("resolveSettledSwipeScrollElement({");
    expect(appSrc).toContain("shouldResetVirtualWindowForSurah({");
    expect(appSrc).toContain("isSwipeTarget ? \"auto\" : getPostAnimationScrollBehavior()");
    expect(appSrc).not.toContain("const tryScrollToTarget = () => {");
  });
  it("keeps the swipe indicator mounted during its exit transition then removes it", () => {
    vi.useFakeTimers();
    try {
      const activePreview = {
        visible: true,
        action: "page",
        direction: "left",
        progress: 0.72,
        title: "Page suivante",
        subtitle: "Glisser pour avancer",
      };
      const view = render(
        React.createElement(SwipeActionIndicator, {
          preview: activePreview,
          onCancel: vi.fn(),
        })
      );

      expect(view.getByTestId("swipe-action-indicator").getAttribute("data-swipe-state")).toBe("open");
      view.rerender(
        React.createElement(SwipeActionIndicator, {
          preview: { ...activePreview, visible: false },
          onCancel: vi.fn(),
        })
      );

      const closing = view.getByTestId("swipe-action-indicator");
      expect(closing.getAttribute("data-swipe-state")).toBe("closing");
      expect(closing.getAttribute("aria-hidden")).toBe("true");
      act(() => vi.advanceTimersByTime(170));
      expect(view.queryByTestId("swipe-action-indicator")).toBeNull();

      view.unmount();
      cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

});
