import { describe, expect, it, vi } from "vitest";
import {
  LAST_ROUTE_STORAGE_KEY,
  getStartupRouteToRestore,
  persistCurrentRoute,
} from "./startupRoute.js";

describe("startup route restoration", () => {
  it("restores the last visited deep route when the hash is empty", () => {
    expect(getStartupRouteToRestore("", "/quran/18/12?mode=page&page=293")).toBe("/quran/18/12?mode=page&page=293");
  });
  it("restores the last route when the hash points only to the root", () => {
    expect(getStartupRouteToRestore("#/", "/dashboard")).toBe("/dashboard");
  });
  it("never overrides an explicit deep link", () => {
    expect(getStartupRouteToRestore("#/quran/2/255", "/dashboard")).toBeNull();
    expect(getStartupRouteToRestore("#/revision", "/dashboard")).toBeNull();
  });
  it("rejects invalid, root, and external routes", () => {
    expect(getStartupRouteToRestore("", "/")).toBeNull();
    expect(getStartupRouteToRestore("", "//example.com")).toBeNull();
    expect(getStartupRouteToRestore("", "https://example.com")).toBeNull();
  });
  it("persists the current route and query string", () => {
    const storage = { setItem: vi.fn() };
    expect(persistCurrentRoute("/quran/18/12", "?mode=page&page=293", storage)).toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(LAST_ROUTE_STORAGE_KEY, "/quran/18/12?mode=page&page=293");
  });
  it("handles unavailable storage without breaking navigation", () => {
    expect(persistCurrentRoute("/dashboard", "", null)).toBe(false);
    expect(persistCurrentRoute("/dashboard", "", { setItem: () => { throw new Error("blocked"); } })).toBe(false);
  });
});
