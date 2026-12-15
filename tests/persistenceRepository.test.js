import { describe, it, expect, beforeEach } from "vitest";
import { PersistenceRepository } from "../src/utils/persistenceRepository.js";
import { DATA_KEYS, CLOUD_SYNC_KEYS, hasCompletedInitialCloudRestore, markInitialCloudRestoreCompleted, serializeCloudPreferences } from "../src/utils/syncUtils.js";
import { store, uiActions, playerActions, quranActions } from "../src/store.js";

// Mock localStorage if running in a node environment without window.localStorage
class MockStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] ?? null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

if (typeof globalThis.localStorage === "undefined") {
  globalThis.localStorage = new MockStorage();
}
if (typeof globalThis.window === "undefined") {
  globalThis.window = { localStorage: globalThis.localStorage };
} else {
  globalThis.window.localStorage = globalThis.localStorage;
}

describe("Unified Persistence Repository", () => {
  beforeEach(() => {
    if (globalThis.localStorage) {
      globalThis.localStorage.clear();
    }
  });

  it("persists Quran display selection, auto-follow, reading tier, selected surah and custom silenced words", () => {
    store.dispatch(uiActions.setActivePageCoran(142));
    expect(PersistenceRepository.getLocal("quran_activePageCoran")).toBe(142);
    store.dispatch(uiActions.setActiveHizbCoran(17));
    expect(PersistenceRepository.getLocal("quran_activeHizbCoran")).toBe(17);
    store.dispatch(uiActions.setActiveQuarterHizbCoran(66));
    expect(PersistenceRepository.getLocal("quran_activeQuarterHizbCoran")).toBe(66);
    store.dispatch(uiActions.setActiveJuzCoran(8));
    store.dispatch(uiActions.setAutoPageFollow(false));
    store.dispatch(uiActions.setQuranReadingTier("list"));
    store.dispatch(quranActions.setSelectedSurah({ number: 18, name: "Al-Kahf" }));
    store.dispatch(playerActions.setCustomSilencedWords({ key: "18:10", wordIndices: [2] }));

    expect(PersistenceRepository.getLocal("quran_activeJuzCoran")).toBe(8);
    expect(PersistenceRepository.getLocal("quran_autoPageFollow")).toBe(false);
    expect(PersistenceRepository.getLocal("quran_quranReadingTier")).toBe("list");
    expect(PersistenceRepository.getLocal("quran_lastSelectedSurah")).toBe(18);
    expect(PersistenceRepository.getLocal("quran_customSilencedWordsMap")["18:10"]).toEqual([2]);
  });

  it("merges and restores account-scoped display preferences from cloud", () => {
    PersistenceRepository.setLocal(DATA_KEYS.OPTIONS, {
      ui: { ayatFontSize: 30, pageMode: true },
      player: { silenceMode: "mute" },
      quran: { book2DSpread: 12, lastSelectedSurah: 2 },
    });
    const merged = PersistenceRepository.mergeCloudData({
      [DATA_KEYS.OPTIONS]: {
        schemaVersion: 1,
        ui: { ayatFontSize: 34, hizbMode: true, activeHizbCoran: 19, autoPageFollow: false },
        player: { silenceMode: "skip", customSilencedWordsMap: { "2:255": [1, 3] } },
        quran: { book2DSpread: 24, book2DBookmark: 42, lastSelectedSurah: 18, reciterId: "ar.mishary", book3DViewMode: "2d", book3DReciter: "mishary" },
      },
    });

    expect(merged.options.ui).toMatchObject({ ayatFontSize: 34, pageMode: true, hizbMode: true, activeHizbCoran: 19, autoPageFollow: false });
    expect(merged.options.player.silenceMode).toBe("skip");
    expect(PersistenceRepository.getLocal("quran_book2d_spread")).toBe(24);
    expect(PersistenceRepository.getLocal("quran_book2d_bookmark")).toBe(42);
    expect(PersistenceRepository.getLocal("quran_recitator")).toBe("ar.mishary");
    expect(PersistenceRepository.getLocal("quran_book3d_reciter")).toBe("mishary");
    expect(PersistenceRepository.getLocal("quran_lastSelectedSurah")).toBe(18);

    store.dispatch(uiActions.restorePersistentPreferencesFromCloud(merged.options.ui));
    store.dispatch(playerActions.restorePersistentPreferencesFromCloud(merged.options.player));
    expect(store.getState().ui.activeHizbCoran).toBe(19);
    expect(store.getState().ui.autoPageFollow).toBe(false);
    expect(store.getState().player.silenceMode).toBe("skip");
    expect(store.getState().player.customSilencedWordsMap["2:255"]).toEqual([1, 3]);
  });

  it("serializes only durable Redux preferences, not transient audio playback state", () => {
    const serialized = serializeCloudPreferences({
      ui: { pageMode: true, activePageCoran: 88, autoPageFollow: false, sidebarOpen: true },
      player: { playbackRate: 1.25, silenceMode: "skip", isMainPlaying: true, mainCurrentMs: 1200 },
      quran: { selectedSurah: { number: 36 } },
    });
    expect(serialized.ui).toMatchObject({ pageMode: true, activePageCoran: 88, autoPageFollow: false });
    expect(serialized.ui.sidebarOpen).toBeUndefined();
    expect(serialized.player).toMatchObject({ playbackRate: 1.25, silenceMode: "skip" });
    expect(serialized.player.isMainPlaying).toBeUndefined();
    expect(serialized.player.mainCurrentMs).toBeUndefined();
    expect(serialized.quran.lastSelectedSurah).toBe(36);
  });

  it("handles getLocal and setLocal with safe serialization", () => {
    PersistenceRepository.setLocal("test_key", { a: 1, b: "hello" });
    const res = PersistenceRepository.getLocal("test_key");
    expect(res).toEqual({ a: 1, b: "hello" });
  });

  it("restores navigation, loops, all goals, and revision data from the cloud", () => {
    PersistenceRepository.setLocal(DATA_KEYS.LOOP_BY_SURAH, {
      1: { start: 2, end: 4 },
      2: { start: 5, end: 7 },
    });
    PersistenceRepository.setLocal(DATA_KEYS.LAST_AYAT_BY_SURAH, { 1: 3, 2: 8 });
    PersistenceRepository.setLocal(DATA_KEYS.REVISION, { "1:1": { correct: 2, total: 3 } });

    const merged = PersistenceRepository.mergeCloudData({
      [DATA_KEYS.LOOP_BY_SURAH]: {
        1: { start: 4, end: 8 },
        3: { start: 1, end: 2 },
      },
      [DATA_KEYS.LAST_AYAT_BY_SURAH]: { 1: 10, 4: 6 },
      [DATA_KEYS.GOALS]: 8,
      [DATA_KEYS.GOAL_DAILY_PARTS]: 3,
      [DATA_KEYS.GOAL_WEEKLY_AYATS]: 24,
      [DATA_KEYS.GOAL_TARGET_SURAH]: 18,
      [DATA_KEYS.GOAL_TARGET_DATE]: "2027-01-31",
      [DATA_KEYS.REVISION]: {
        "1:1": { correct: 4, total: 5 },
        "1:2": { correct: 1, total: 1 },
      },
    });

    expect(CLOUD_SYNC_KEYS).toContain(DATA_KEYS.GOAL_DAILY_PARTS);
    expect(merged.loopBySurah).toEqual({
      1: { start: 4, end: 8 },
      2: { start: 5, end: 7 },
      3: { start: 1, end: 2 },
    });
    expect(merged.lastAyatBySurah).toEqual({ 1: 10, 2: 8, 4: 6 });
    expect(merged.goals).toEqual({
      dailyAyats: 8,
      dailyParts: 3,
      weeklyAyats: 24,
      targetSurah: 18,
      targetDate: "2027-01-31",
    });
    expect(merged.revision["1:1"]).toEqual({ correct: 4, total: 5 });
    expect(merged.revision["1:2"]).toEqual({ correct: 1, total: 1 });
  });

  it("does not replace numeric goal defaults with null from an older cloud document", () => {
    PersistenceRepository.setLocal(DATA_KEYS.GOALS, 5);
    const merged = PersistenceRepository.mergeCloudData({ [DATA_KEYS.GOALS]: null });
    expect(merged.goals).toBeUndefined();
    expect(PersistenceRepository.getLocal(DATA_KEYS.GOALS)).toBe(5);
  });

  it("marks the initial cloud restore separately for each device", () => {
    expect(hasCompletedInitialCloudRestore("user-1", "device-a")).toBe(false);
    expect(markInitialCloudRestoreCompleted("user-1", "device-a")).toBe(true);
    expect(hasCompletedInitialCloudRestore("user-1", "device-a")).toBe(true);
    expect(hasCompletedInitialCloudRestore("user-1", "device-b")).toBe(false);
  });

  it("merges cloud data into local storage properly and returns merged state", () => {
    // Initial local data
    PersistenceRepository.setLocal(DATA_KEYS.LEARN, {
      "1:1": { learned: false, readCount: 3, updatedAt: "2026-01-01T00:00:00Z" }
    });

    // Cloud incoming data with updated state
    const cloudPayload = {
      [DATA_KEYS.LEARN]: {
        "1:1": { learned: true, readCount: 5, updatedAt: "2026-02-01T00:00:00Z" },
        "1:2": { learned: true, readCount: 1, updatedAt: "2026-02-01T00:00:00Z" }
      },
      [DATA_KEYS.COLLECTIONS]: [
        { id: 101, name: "Favorite Ayahs", ayats: [{ surahNum: 1, ayatNum: 1 }] }
      ]
    };

    const merged = PersistenceRepository.mergeCloudData(cloudPayload);
    expect(merged).toBeDefined();
    expect(merged.learnData["1:1"].learned).toBe(true);
    expect(merged.learnData["1:1"].readCount).toBe(5);
    expect(merged.learnData["1:2"].learned).toBe(true);
    expect(merged.collections.length).toBe(1);

    // Verify localStorage has the merged content
    const storedLearn = PersistenceRepository.getLocal(DATA_KEYS.LEARN);
    expect(storedLearn["1:1"].learned).toBe(true);
  });
});
