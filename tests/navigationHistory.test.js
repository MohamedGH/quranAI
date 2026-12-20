import { describe, expect, it } from "vitest";
import {
  NAVIGATION_HISTORY_LIMIT,
  createNavigationHistoryEntry,
  getNavigationHistoryStorageKey,
  normalizeNavigationHistory,
  recordNavigationHistoryEntry,
} from "../src/utils/navigationHistory.js";

describe("navigation history", () => {
  it("creates descriptive labels for Qur'an routes and pages", () => {
    expect(createNavigationHistoryEntry({ pathname: "/quran/2/255", search: "" }, 1000)).toMatchObject({
      path: "/quran/2/255",
      title: "Al-Baqarah · Verset 255",
      subtitle: "البقرة",
      icon: "📖",
      visitedAt: 1000,
    });
    expect(createNavigationHistoryEntry({ pathname: "/dashboard", search: "" }, 2000)).toMatchObject({
      title: "Tableau de bord",
      icon: "📊",
    });
    expect(createNavigationHistoryEntry({ pathname: "/quran/book3d", search: "" }, 3000)).toMatchObject({
      title: "Coran 3D",
    });
  });

  it("rejects external or malformed paths", () => {
    expect(createNavigationHistoryEntry({ pathname: "//example.com/path" })).toBeNull();
    expect(createNavigationHistoryEntry({ pathname: "javascript:alert(1)" })).toBeNull();
    expect(normalizeNavigationHistory([{ path: "https://example.com", title: "External" }])).toEqual([]);
  });

  it("keeps a bounded chronological list and avoids consecutive duplicates", () => {
    const first = createNavigationHistoryEntry({ pathname: "/quran" }, 100);
    const repeated = createNavigationHistoryEntry({ pathname: "/quran" }, 200);
    const dashboard = createNavigationHistoryEntry({ pathname: "/dashboard" }, 300);
    let history = recordNavigationHistoryEntry([], first, "PUSH");
    history = recordNavigationHistoryEntry(history, repeated, "PUSH");
    history = recordNavigationHistoryEntry(history, dashboard, "PUSH");
    expect(history).toHaveLength(2);
    expect(history[0].visitedAt).toBe(200);
    expect(history[1].path).toBe("/dashboard");

    for (let index = 0; index < NAVIGATION_HISTORY_LIMIT + 5; index += 1) {
      history = recordNavigationHistoryEntry(history, createNavigationHistoryEntry({ pathname: "/page-" + index }, index + 400), "PUSH");
    }
    expect(history).toHaveLength(NAVIGATION_HISTORY_LIMIT);
    expect(history[0].path).toBe("/page-5");
  });

  it("replaces the latest entry for replace navigation", () => {
    const history = [
      createNavigationHistoryEntry({ pathname: "/quran" }, 100),
      createNavigationHistoryEntry({ pathname: "/dashboard" }, 200),
    ];
    const next = recordNavigationHistoryEntry(
      history,
      createNavigationHistoryEntry({ pathname: "/collections" }, 300),
      "REPLACE"
    );
    expect(next.map((entry) => entry.path)).toEqual(["/quran", "/collections"]);
  });

  it("moves an existing destination to the most recent position when restoring it from history", () => {
    const history = [
      createNavigationHistoryEntry({ pathname: "/quran" }, 100),
      createNavigationHistoryEntry({ pathname: "/dashboard" }, 200),
      createNavigationHistoryEntry({ pathname: "/collections" }, 300),
    ];
    const next = recordNavigationHistoryEntry(
      history,
      createNavigationHistoryEntry({ pathname: "/dashboard" }, 400),
      "PUSH"
    );
    expect(next.map((entry) => entry.path)).toEqual(["/quran", "/collections", "/dashboard"]);
    expect(next).toHaveLength(3);
    expect(next.at(-1).visitedAt).toBe(400);
  });

  it("moves an existing destination to the most recent position for browser back/forward navigation", () => {
    const history = [
      createNavigationHistoryEntry({ pathname: "/quran" }, 100),
      createNavigationHistoryEntry({ pathname: "/dashboard" }, 200),
      createNavigationHistoryEntry({ pathname: "/collections" }, 300),
    ];
    const next = recordNavigationHistoryEntry(
      history,
      createNavigationHistoryEntry({ pathname: "/dashboard" }, 400),
      "POP"
    );
    expect(next.map((entry) => entry.path)).toEqual(["/quran", "/collections", "/dashboard"]);
    expect(next.at(-1).visitedAt).toBe(400);
  });

  it("scopes storage by user without allowing unsafe storage-key characters", () => {
    expect(getNavigationHistoryStorageKey("user@example.com")).toBe("quranai-navigation-history:v1:user_example.com");
    expect(getNavigationHistoryStorageKey()).toBe("quranai-navigation-history:v1:guest");
  });
});
