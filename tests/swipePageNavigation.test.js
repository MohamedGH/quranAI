import { describe, expect, it } from "vitest";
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
});
