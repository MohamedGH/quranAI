import { describe, it, expect, beforeEach } from "vitest";
import { PersistenceRepository } from "../src/utils/persistenceRepository.js";
import { DATA_KEYS, CLOUD_SYNC_KEYS, hasCompletedInitialCloudRestore, markInitialCloudRestoreCompleted, serializeCloudPreferences, mergeLearnData, stripUndefinedDeep } from "../src/utils/syncUtils.js";
import { store, uiActions, playerActions, quranActions, learnActions, setLDataThunk } from "../src/store.js";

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
      ui: {
        ayatFontSize: 30,
        pageMode: true,
        uiElementPositions: {
          "/quran|#local-card": { selector: "#local-card", x: 14, y: 8, updatedAt: "2026-12-10T10:00:00.000Z" },
          "/quran|#shared-card": { selector: "#shared-card", x: 2, y: 3, updatedAt: "2026-12-10T09:00:00.000Z" },
        },
      },
      player: { silenceMode: "mute" },
      quran: { book2DSpread: 12, lastSelectedSurah: 2 },
    });
    const merged = PersistenceRepository.mergeCloudData({
      [DATA_KEYS.OPTIONS]: {
        schemaVersion: 1,
        ui: {
          ayatFontSize: 34,
          hizbMode: true,
          activeHizbCoran: 19,
          autoPageFollow: false,
          uiElementPositions: {
            "/quran|#remote-card": { selector: "#remote-card", x: 24, y: 18, updatedAt: "2026-12-11T10:00:00.000Z" },
            "/quran|#shared-card": { selector: "#shared-card", x: 40, y: 50, updatedAt: "2026-12-12T10:00:00.000Z" },
          },
        },
        player: { silenceMode: "skip", customSilencedWordsMap: { "2:255": [1, 3] } },
        quran: { book2DSpread: 24, book2DBookmark: 42, lastSelectedSurah: 18, reciterId: "ar.mishary", book3DViewMode: "2d", book3DReciter: "mishary" },
      },
    });

    expect(merged.options.ui).toMatchObject({ ayatFontSize: 34, pageMode: true, hizbMode: true, activeHizbCoran: 19, autoPageFollow: false });
    expect(merged.options.player.silenceMode).toBe("skip");
    expect(merged.options.ui.uiElementPositions["/quran|#local-card"].x).toBe(14);
    expect(merged.options.ui.uiElementPositions["/quran|#remote-card"].x).toBe(24);
    expect(merged.options.ui.uiElementPositions["/quran|#shared-card"]).toMatchObject({ x: 40, y: 50 });
    expect(PersistenceRepository.getLocal("quran_uiElementPositions")["/quran|#remote-card"].x).toBe(24);
    expect(PersistenceRepository.getLocal("quran_book2d_spread")).toBe(24);
    expect(PersistenceRepository.getLocal("quran_book2d_bookmark")).toBe(42);
    expect(PersistenceRepository.getLocal("quran_recitator")).toBe("ar.mishary");
    expect(PersistenceRepository.getLocal("quran_book3d_reciter")).toBe("mishary");
    expect(PersistenceRepository.getLocal("quran_lastSelectedSurah")).toBe(18);

    store.dispatch(uiActions.restorePersistentPreferencesFromCloud(merged.options.ui));
    store.dispatch(playerActions.restorePersistentPreferencesFromCloud(merged.options.player));
    expect(store.getState().ui.activeHizbCoran).toBe(19);
    expect(store.getState().ui.autoPageFollow).toBe(false);
    expect(store.getState().ui.uiElementPositions["/quran|#shared-card"].x).toBe(40);
    expect(store.getState().player.silenceMode).toBe("skip");
    expect(store.getState().player.customSilencedWordsMap["2:255"]).toEqual([1, 3]);
  });

  it("serializes only durable Redux preferences, not transient audio playback state", () => {
    const serialized = serializeCloudPreferences({
      ui: {
        pageMode: true,
        activePageCoran: 88,
        autoPageFollow: false,
        sidebarOpen: true,
        uiElementPositions: { "/quran|#card": { selector: "#card", x: 12, y: -4, updatedAt: "2026-12-12T10:00:00.000Z" } },
      },
      player: { playbackRate: 1.25, silenceMode: "skip", isMainPlaying: true, mainCurrentMs: 1200 },
      quran: { selectedSurah: { number: 36 } },
    });
    expect(serialized.ui).toMatchObject({ pageMode: true, activePageCoran: 88, autoPageFollow: false });
    expect(serialized.ui.sidebarOpen).toBeUndefined();
    expect(serialized.ui.uiElementPositions["/quran|#card"].x).toBe(12);
    expect(serialized.player).toMatchObject({ playbackRate: 1.25, silenceMode: "skip" });
    expect(serialized.player.isMainPlaying).toBeUndefined();
    expect(serialized.player.mainCurrentMs).toBeUndefined();
    expect(serialized.quran.lastSelectedSurah).toBe(36);
  });

  it("persists UI element positions locally with a bounded coordinate range", () => {
    store.dispatch(uiActions.setUiElementPosition({
      key: "/quran|#persisted-card",
      selector: "#persisted-card",
      x: 31.5,
      y: -12,
      updatedAt: "2026-12-13T10:00:00.000Z",
    }));
    expect(store.getState().ui.uiElementPositions["/quran|#persisted-card"]).toMatchObject({ x: 31.5, y: -12 });
    expect(PersistenceRepository.getLocal("quran_uiElementPositions")["/quran|#persisted-card"].x).toBe(31.5);
    store.dispatch(uiActions.setUiElementPosition({ key: "/quran|#persisted-card", remove: true }));
    expect(store.getState().ui.uiElementPositions["/quran|#persisted-card"]).toBeUndefined();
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

  it("unions per-word revision events from local and cloud versions of the same ayat", () => {
    const localAdded = {
      id: "local-add",
      wordIndex: 2,
      action: "added",
      date: "2026-12-01T10:00:00.000Z",
      cycle: 1,
    };
    const localRemoved = {
      id: "local-remove",
      wordIndex: 2,
      action: "removed",
      date: "2026-12-02T10:00:00.000Z",
      cycle: 1,
    };
    const remoteReactivated = {
      id: "remote-reactivation",
      wordIndex: 2,
      action: "added",
      date: "2026-12-03T10:00:00.000Z",
      cycle: 2,
    };

    const merged = mergeLearnData(
      {
        "2:255": {
          updatedAt: "2026-12-02T10:00:00.000Z",
          note: "local",
          wordRevisionHistory: [localAdded, localRemoved],
        },
      },
      {
        "2:255": {
          updatedAt: "2026-12-04T10:00:00.000Z",
          note: "cloud",
          wordRevisionHistory: [remoteReactivated],
        },
      }
    );

    expect(merged["2:255"].note).toBe("cloud");
    expect(merged["2:255"].wordRevisionHistory.map((event) => event.id)).toEqual([
      "local-add",
      "local-remove",
      "remote-reactivation",
    ]);
  });


  it("omits missing optional timestamps when merging incomplete local and cloud ayat records", () => {
    const optionalDates = [
      "learnedAt", "firstReadAt", "lastReadAt", "firstLearnedAt", "lastLearnedAt",
      "firstCutAt", "lastCutAt", "firstWordLearnedAt", "lastWordLearnedAt",
      "firstRevisedAt", "lastRevisedAt", "lastStudiedAt",
    ];
    const localEntry = {
      readCount: 0,
      learned: false,
      parts: [],
      wordsLearned: {},
      nested: { missingDate: undefined, retained: true },
    };
    for (const field of optionalDates) localEntry[field] = undefined;

    const merged = mergeLearnData(
      { "3:165": localEntry },
      { "3:165": { readCount: 0, updatedAt: "2026-12-18T08:00:00.000Z" } }
    );

    for (const field of optionalDates) expect(merged["3:165"]).not.toHaveProperty(field);
    expect(merged["3:165"].nested).toEqual({ retained: true });
  });

  it("preserves known timestamps while omitting unknown timestamps from cloud merge", () => {
    const merged = mergeLearnData(
      {
        "3:166": {
          firstReadAt: "2026-12-01T10:00:00.000Z",
          lastReadAt: "2026-12-02T10:00:00.000Z",
        },
      },
      {
        "3:166": {
          firstReadAt: undefined,
          lastReadAt: undefined,
          firstLearnedAt: undefined,
        },
      }
    );

    expect(merged["3:166"].firstReadAt).toBe("2026-12-01T10:00:00.000Z");
    expect(merged["3:166"].lastReadAt).toBe("2026-12-02T10:00:00.000Z");
    expect(merged["3:166"]).not.toHaveProperty("firstLearnedAt");
  });

  it("recursively removes undefined object properties and keeps array positions stable", () => {
    const timestamp = new Date("2026-12-18T08:00:00.000Z");
    const cleaned = stripUndefinedDeep({
      omitted: undefined,
      nested: { omitted: undefined, retained: 1 },
      values: [undefined, { omitted: undefined, retained: 2 }],
      timestamp,
    });

    expect(cleaned).toEqual({
      nested: { retained: 1 },
      values: [null, { retained: 2 }],
      timestamp,
    });
    expect(cleaned.timestamp).toBe(timestamp);
  });

  it("does not add unknown learning timestamps to a newly updated ayat entry", () => {
    const key = "99:1";
    store.dispatch(learnActions.setLearnEntry({
      key,
      value: { learned: false, readCount: 0, parts: [], wordsLearned: {} },
    }));

    const entry = store.getState().learn.data[key];
    for (const field of [
      "learnedAt", "firstReadAt", "lastReadAt", "firstLearnedAt", "lastLearnedAt",
      "firstCutAt", "lastCutAt", "firstWordLearnedAt", "lastWordLearnedAt",
      "firstRevisedAt", "lastRevisedAt", "lastStudiedAt",
    ]) {
      expect(entry).not.toHaveProperty(field);
    }
  });

  it("stamps firstReadAt when a real read-count increase is observed", () => {
    const key = "99:2";
    store.dispatch(learnActions.setLearnEntry({
      key,
      value: { learned: false, readCount: 1, parts: [], wordsLearned: {} },
    }));

    expect(store.getState().learn.data[key].firstReadAt).toBeTruthy();
    expect(store.getState().learn.data[key].lastReadAt).toBeTruthy();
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

  it("sends and restores every global learning configuration key through the cloud contract", () => {
    const values = {
      quran_global_part_groups: [{ id: "g1", name: "Groupe" }],
      quran_global_word_colors: { "1:1:0": "#123456" },
      quran_global_word_styles: { "1:1:0": { bold: true } },
      quran_global_word_rules: [{ id: "r1", enabled: true }],
      quran_root_highlight_scope: "page",
      quran_global_phrase_patterns: [{ id: "p1", text: "phrase" }],
      quran_global_part_templates: [{ id: "t1", parts: [0, 1] }],
    };
    for (const [key, value] of Object.entries(values)) {
      expect(CLOUD_SYNC_KEYS).toContain(key);
      PersistenceRepository.setLocal(key, value);
    }

    // The cloud writer serializes every CLOUD_SYNC_KEYS entry from local storage.
    const cloudPayload = Object.fromEntries(
      CLOUD_SYNC_KEYS.map(key => [key, PersistenceRepository.getLocal(key, null)])
    );
    for (const [key, value] of Object.entries(values)) {
      expect(cloudPayload[key]).toEqual(value);
    }

    // A second device restores the cloud snapshot into its own local storage.
    globalThis.localStorage.clear();
    const restored = PersistenceRepository.mergeCloudData(cloudPayload);
    expect(restored).toBeTruthy();
    for (const [key, value] of Object.entries(values)) {
      expect(PersistenceRepository.getLocal(key)).toEqual(value);
    }
  });

  it("persists learning group and part names in local storage through the real Redux update path", () => {
    const ayatKey = "98:77";
    store.dispatch(setLDataThunk(98, 77, previous => ({
      ...previous,
      partGroups: [{ id: "group-local", name: "Bloc local renommé", color: "#123456" }],
      parts: [{
        id: "part-local",
        name: "Partie locale renommée",
        text: "بِسْمِ اللَّهِ",
        wordIndices: [0, 1],
        startMs: 100,
        endMs: 250,
        groupId: "group-local",
        learned: true,
      }],
    })));

    const persisted = PersistenceRepository.getLocal(DATA_KEYS.LEARN, {});
    expect(persisted[ayatKey].partGroups[0].name).toBe("Bloc local renommé");
    expect(persisted[ayatKey].parts[0].name).toBe("Partie locale renommée");
    expect(persisted[ayatKey].parts[0]).toMatchObject({
      wordIndices: [0, 1],
      startMs: 100,
      endMs: 250,
      groupId: "group-local",
      learned: true,
    });
  });
});
