// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import {
  store,
  sel,
  uiActions,
  quranActions,
  playerActions,
  learnActions,
  collectionsActions,
  voiceActions,
  goalsActions,
  setLDataThunk,
  rehydrateAccountState,
  quizActions,
  glossaryActions,
} from "../src/store.js";

describe("Redux Store & Production Slice Integration", () => {
  describe("UI Slice State & Toggles", () => {
    it("handles page switching across Quran, Prononciation, Revision, and Collections", () => {
      store.dispatch(uiActions.setActivePage("prononciation"));
      expect(sel.activePage(store.getState())).toBe("prononciation");

      store.dispatch(uiActions.setActivePage("revision"));
      expect(sel.activePage(store.getState())).toBe("revision");

      store.dispatch(uiActions.setActivePage("quran"));
      expect(sel.activePage(store.getState())).toBe("quran");
    });

    it("toggles sidebar visibility", () => {
      const initial = sel.sidebarOpen(store.getState());
      store.dispatch(uiActions.toggleSidebar());
      expect(sel.sidebarOpen(store.getState())).toBe(!initial);
    });

    it("toggles Tajweed rules (Qalqala, Madd, Izhar, Idgham)", () => {
      const qInit = sel.showQalqala(store.getState());
      store.dispatch(uiActions.toggleQalqala());
      expect(sel.showQalqala(store.getState())).toBe(!qInit);

      const mInit = sel.showMadd(store.getState());
      store.dispatch(uiActions.toggleMadd());
      expect(sel.showMadd(store.getState())).toBe(!mInit);

      const izInit = sel.showIzhar(store.getState());
      store.dispatch(uiActions.toggleIzhar());
      expect(sel.showIzhar(store.getState())).toBe(!izInit);

      const idInit = sel.showIdgham(store.getState());
      store.dispatch(uiActions.toggleIdgham());
      expect(sel.showIdgham(store.getState())).toBe(!idInit);
    });

    it("toggles performance and display settings", () => {
      const tsInit = sel.enableTimestamps(store.getState());
      store.dispatch(uiActions.toggleEnableTimestamps());
      expect(sel.enableTimestamps(store.getState())).toBe(!tsInit);

      const lblInit = sel.enableLetterByLetter(store.getState());
      store.dispatch(uiActions.toggleEnableLetterByLetter());
      expect(sel.enableLetterByLetter(store.getState())).toBe(!lblInit);
    });

    it("adjusts and clamps Quranic verse font size (ayatFontSize)", () => {
      store.dispatch(uiActions.resetAyatFontSize());
      expect(sel.ayatFontSize(store.getState())).toBe(32);

      store.dispatch(uiActions.increaseAyatFontSize());
      expect(sel.ayatFontSize(store.getState())).toBe(34);

      store.dispatch(uiActions.decreaseAyatFontSize());
      expect(sel.ayatFontSize(store.getState())).toBe(32);

      store.dispatch(uiActions.setAyatFontSize(100));
      expect(sel.ayatFontSize(store.getState())).toBe(72);

      store.dispatch(uiActions.setAyatFontSize(8));
      expect(sel.ayatFontSize(store.getState())).toBe(16);

      store.dispatch(uiActions.resetAyatFontSize());
      expect(sel.ayatFontSize(store.getState())).toBe(32);
    });

    it("manages verse list presentation mode, custom overrides, and cloud restore validation", () => {
      store.dispatch(uiActions.resetVersePresentation());
      expect(sel.versePresentationMode(store.getState())).toBe("classic");
      expect(sel.versePresentationOverrides(store.getState())).toEqual({});

      store.dispatch(uiActions.setVersePresentationMode("mushaf"));
      expect(sel.versePresentationMode(store.getState())).toBe("mushaf");

      store.dispatch(uiActions.setVersePresentationOverride({ key: "lineHeight", value: 2.8 }));
      store.dispatch(uiActions.setVersePresentationOverride({ key: "borderStyle", value: "card" }));
      expect(sel.versePresentationOverrides(store.getState())).toEqual({
        lineHeight: 2.8,
        borderStyle: "card",
      });

      store.dispatch(uiActions.setVersePresentationMode("unknown"));
      expect(sel.versePresentationMode(store.getState())).toBe("classic");
      expect(sel.versePresentationOverrides(store.getState())).toEqual({});

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({
        versePresentationMode: "manuscript",
        versePresentationOverrides: { fontId: "lateef", numberSize: 80, invalidKey: true },
      }));
      expect(sel.versePresentationMode(store.getState())).toBe("manuscript");
      expect(sel.versePresentationOverrides(store.getState())).toEqual({
        fontId: "lateef",
        numberSize: 48,
      });

      store.dispatch(uiActions.resetVersePresentation());
      expect(sel.versePresentationMode(store.getState())).toBe("classic");
      expect(sel.versePresentationOverrides(store.getState())).toEqual({});
    });
  });

  describe("Quran Slice & Navigation", () => {
    it("sets surah list and manages surah selection", () => {
      const dummySurahs = [
        { number: 1, name: "الفاتحة", englishName: "Al-Fatiha", numberOfAyahs: 7 },
        { number: 2, name: "البقرة", englishName: "Al-Baqara", numberOfAyahs: 286 },
      ];
      store.dispatch(quranActions.setSurahs(dummySurahs));
      expect(sel.surahs(store.getState())).toHaveLength(2);

      store.dispatch(quranActions.setSelectedSurah(dummySurahs[0]));
      expect(sel.selectedSurah(store.getState())).toEqual(dummySurahs[0]);

      store.dispatch(quranActions.setAyats([{ number: 1, numberInSurah: 1, surahNumber: 1 }]));
      expect(sel.ayats(store.getState())).toHaveLength(1);

      // Re-selecting the same surah preserves ayats
      store.dispatch(quranActions.setSelectedSurah(dummySurahs[0]));
      expect(sel.ayats(store.getState())).toHaveLength(1);

      // Switching to a different surah clears stale ayats immediately
      store.dispatch(quranActions.setSelectedSurah(dummySurahs[1]));
      expect(sel.ayats(store.getState())).toEqual([]);
    });

    it("tracks search queries and open ayat index", () => {
      store.dispatch(quranActions.setSearch("Al-Baqara"));
      expect(sel.search(store.getState())).toBe("Al-Baqara");

      store.dispatch(quranActions.setOpenAyatNum(5));
      expect(sel.openAyatNum(store.getState())).toBe(5);
    });

    it("persists last read ayat per surah via setLastAyatForSurah and setLastAyat", () => {
      store.dispatch(quranActions.setLastAyatForSurah({ surahNum: 1, ayatNum: 4 }));
      expect(sel.lastAyatBySurah(store.getState())[1]).toBe(4);

      store.dispatch(quranActions.setLastAyat({ surahNum: 2, ayatNum: 255 }));
      expect(sel.lastAyatBySurah(store.getState())[2]).toBe(255);
    });
  });

  describe("Player Slice & Audio Loop Engine", () => {
    it("handles main playback state, track indices, and progress milliseconds", () => {
      store.dispatch(playerActions.setIsMainPlaying(true));
      expect(sel.isMainPlaying(store.getState())).toBe(true);

      store.dispatch(playerActions.setMainAyatIdx(3));
      expect(sel.mainAyatIdx(store.getState())).toBe(3);

      store.dispatch(playerActions.setMainCurrentMs(2500));
      expect(sel.mainCurrentMs(store.getState())).toBe(2500);
    });

    it("manages loop configurations and repetition counts", () => {
      store.dispatch(playerActions.setLoopActive(true));
      expect(sel.loopActive(store.getState())).toBe(true);

      store.dispatch(playerActions.setLoopStart(1));
      store.dispatch(playerActions.setLoopEnd(5));
      store.dispatch(playerActions.setLoopMax(3));
      store.dispatch(playerActions.setLoopCount(1));

      expect(sel.loopStart(store.getState())).toBe(1);
      expect(sel.loopEnd(store.getState())).toBe(5);
      expect(sel.loopMax(store.getState())).toBe(3);
      expect(sel.loopCount(store.getState())).toBe(1);

      store.dispatch(playerActions.resetLoop());
      expect(sel.loopActive(store.getState())).toBe(false);
      expect(sel.loopCount(store.getState())).toBe(0);
    });
  });

  describe("Learn Slice & setLDataThunk", () => {
    it("records and updates memorization entries for ayats and sub-parts", () => {
      store.dispatch(
        setLDataThunk(1, 1, (prev) => ({
          ...prev,
          learned: true,
          readCount: (prev.readCount || 0) + 1,
          parts: [{ id: 101, text: "بسم الله", learned: true }],
        }))
      );

      const learnData = sel.learnData(store.getState());
      expect(learnData["1:1"]).toBeDefined();
      expect(learnData["1:1"].learned).toBe(true);
      expect(learnData["1:1"].parts[0].learned).toBe(true);
      expect(learnData["1:1"].updatedAt).toBeDefined();
    });

    it("manages sub-part selection state", () => {
      store.dispatch(learnActions.setPartSelectAyat(2));
      store.dispatch(learnActions.setPartSelectStep("start"));
      store.dispatch(learnActions.setPartSelectStart(0));

      expect(sel.partSelectAyat(store.getState())).toBe(2);
      expect(sel.partSelectStep(store.getState())).toBe("start");
      expect(sel.partSelectStart(store.getState())).toBe(0);

      store.dispatch(learnActions.clearPartSelect());
      expect(sel.partSelectAyat(store.getState())).toBeNull();
    });
  });

  describe("Collections Slice", () => {
    it("creates collections and toggles ayat inclusions", () => {
      store.dispatch(collectionsActions.createCollection("Mes Ayats Préférées"));
      const collections = sel.collections(store.getState());
      const myColl = collections.find((c) => c.name === "Mes Ayats Préférées");
      expect(myColl).toBeDefined();

      const ayatEntry = { surahNum: 1, ayatNum: 1, text: "بِسْمِ اللَّهِ" };
      store.dispatch(
        collectionsActions.toggleAyatInCollection({
          collId: myColl.id,
          ayatEntry,
        })
      );

      const updated = sel.collections(store.getState()).find((c) => c.id === myColl.id);
      expect(updated.ayats).toHaveLength(1);
      expect(updated.ayats[0].surahNum).toBe(1);

      // Toggle again to remove
      store.dispatch(
        collectionsActions.toggleAyatInCollection({
          collId: myColl.id,
          ayatEntry,
        })
      );
      const afterRemoval = sel.collections(store.getState()).find((c) => c.id === myColl.id);
      expect(afterRemoval.ayats).toHaveLength(0);

      // Clean up
      store.dispatch(collectionsActions.deleteCollection(myColl.id));
      expect(sel.collections(store.getState()).find((c) => c.id === myColl.id)).toBeUndefined();
    });

    it("supports optional color, rename/recolor via updateCollection, and updates updatedAt", () => {
      store.dispatch(collectionsActions.createCollection({ name: "Douas", color: "#5bc8f5" }));
      const created = sel.collections(store.getState()).find((c) => c.name === "Douas");
      expect(created).toBeDefined();
      expect(created.color).toBe("#5bc8f5");
      expect(created.updatedAt).toBeTruthy();

      store.dispatch(collectionsActions.updateCollection({ id: created.id, name: "Invocations", color: "#6fcf9a" }));
      const renamed = sel.collections(store.getState()).find((c) => c.id === created.id);
      expect(renamed.name).toBe("Invocations");
      expect(renamed.color).toBe("#6fcf9a");

      store.dispatch(collectionsActions.deleteCollection(created.id));
    });
  });

  describe("Voice Slice", () => {
    it("updates voice recognition listening, modal, and toast states", () => {
      store.dispatch(voiceActions.setListening(true));
      expect(sel.listening(store.getState())).toBe(true);

      store.dispatch(voiceActions.setVoiceToast({ text: "Verset 1 reconnu", type: "success" }));
      expect(sel.voiceToast(store.getState())).toEqual({ text: "Verset 1 reconnu", type: "success" });

      store.dispatch(voiceActions.clearVoiceToast());
      expect(sel.voiceToast(store.getState())).toBeNull();

      store.dispatch(voiceActions.setShowVoiceInput(true));
      store.dispatch(voiceActions.setVoiceInputText("sourate 1"));
      expect(sel.showVoiceInput(store.getState())).toBe(true);
      expect(sel.voiceInputText(store.getState())).toBe("sourate 1");
    });
  });

  describe("Goals Slice & Activity Logging", () => {
    it("updates configurable user goals", () => {
      store.dispatch(goalsActions.setGoal({ key: "dailyAyats", value: 10 }));
      store.dispatch(goalsActions.setGoal({ key: "weeklyAyats", value: 50 }));

      expect(sel.goals(store.getState()).dailyAyats).toBe(10);
      expect(sel.goals(store.getState()).weeklyAyats).toBe(50);
    });

    it("records daily progress activities and computes mastery percentages", () => {
      const testDay = "2026-08-30";
      store.dispatch(
        goalsActions.setActivityDay({
          date: testDay,
          data: { ayatsRead: 0, partsLearned: 0, ayatsLearned: 0 },
        })
      );
      store.dispatch(
        goalsActions.recordActivity({
          date: testDay,
          ayatsRead: 5,
          partsLearned: 2,
          ayatsLearned: 1,
        })
      );

      const activity = sel.activity(store.getState())[testDay];
      expect(activity.ayatsRead).toBe(5);
      expect(activity.partsLearned).toBe(2);
      expect(activity.ayatsLearned).toBe(1);
    });

    it("manages dashboard revision grouping mode and toggleable collapsed groups in UI slice", () => {
      // Grouping mode
      store.dispatch(uiActions.setDashboardRevisionGroupBy("date_revised"));
      expect(sel.dashboardRevisionGroupBy(store.getState())).toBe("date_revised");

      store.dispatch(uiActions.setDashboardRevisionGroupBy("first_read"));
      expect(sel.dashboardRevisionGroupBy(store.getState())).toBe("first_read");

      // Collapsed groups toggle
      store.dispatch(uiActions.toggleDashboardRevisionGroup("surah-1"));
      expect(sel.dashboardRevisionCollapsedGroups(store.getState())["surah-1"]).toBe(true);

      store.dispatch(uiActions.toggleDashboardRevisionGroup("surah-1"));
      expect(sel.dashboardRevisionCollapsedGroups(store.getState())["surah-1"]).toBe(false);

      // Batch collapse all / expand all
      store.dispatch(uiActions.setDashboardRevisionAllGroupsCollapsed({ "surah-1": true, "surah-2": true }));
      expect(sel.dashboardRevisionCollapsedGroups(store.getState())).toEqual({ "surah-1": true, "surah-2": true });

      store.dispatch(uiActions.setDashboardRevisionAllGroupsCollapsed({}));
      expect(sel.dashboardRevisionCollapsedGroups(store.getState())).toEqual({});
    });

    it("ensures sel Proxy never returns undefined for unknown selectors and supports low_vision UX mode", () => {
      // UX selectors are functions
      expect(typeof sel.uxMode).toBe("function");
      expect(typeof sel.isBeginnerUx).toBe("function");
      expect(typeof sel.isChildUx).toBe("function");
      expect(typeof sel.isLowVisionUx).toBe("function");
      expect(typeof sel.showUxModeModal).toBe("function");

      store.dispatch(uiActions.setUxMode("low_vision"));
      expect(sel.uxMode(store.getState())).toBe("low_vision");
      expect(sel.isLowVisionUx(store.getState())).toBe(true);
      expect(sel.ayatFontSize(store.getState())).toBe(48);
      expect(sel.enableAnimations(store.getState())).toBe(false);
      expect(sel.announceNum(store.getState())).toBe(true);
      store.dispatch(uiActions.setUxMode("standard"));
      expect(sel.isLowVisionUx(store.getState())).toBe(false);

      // Arbitrary/unknown selector returns a safe selector function and not undefined
      expect(typeof sel.nonExistentKeyXYZ).toBe("function");
      const state = store.getState();
      expect(sel.nonExistentKeyXYZ(state)).toBeNull();
    });

    it("manages submenuAnimationEnabled default, toggle, explicit setter, and cloud restore", () => {
      store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
      expect(sel.submenuAnimationEnabled(store.getState())).toBe(true);

      store.dispatch(uiActions.toggleSubmenuAnimation());
      expect(sel.submenuAnimationEnabled(store.getState())).toBe(false);

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ submenuAnimationEnabled: true }));
      expect(sel.submenuAnimationEnabled(store.getState())).toBe(true);

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ submenuAnimationEnabled: "invalid" }));
      expect(sel.submenuAnimationEnabled(store.getState())).toBe(true);
    });

    it("manages tajweedMode default, toggle, explicit setter, and cloud restore", () => {
      store.dispatch(uiActions.setTajweedMode(false));
      expect(sel.tajweedMode(store.getState())).toBe(false);

      store.dispatch(uiActions.toggleTajweedMode());
      expect(sel.tajweedMode(store.getState())).toBe(true);

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ tajweedMode: false }));
      expect(sel.tajweedMode(store.getState())).toBe(false);

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ tajweedMode: true }));
      expect(sel.tajweedMode(store.getState())).toBe(true);

      store.dispatch(uiActions.restorePersistentPreferencesFromCloud({ tajweedMode: "invalid" }));
      expect(sel.tajweedMode(store.getState())).toBe(true);
    });
  });

  it("rehydrates account-owned Redux slices from active storage and clears stale in-memory data", () => {
    const keys = ["quran_learnData", "quran_collections", "quran_goal_dailyAyats"];
    const previous = Object.fromEntries(keys.map((key) => [key, localStorage.getItem(key)]));
    try {
      localStorage.setItem("quran_learnData", JSON.stringify({
        "2:255": { learned: true, parts: [{ id: "owned-part" }] },
      }));
      localStorage.setItem("quran_collections", JSON.stringify([
        { id: "owned-collection", name: "Compte A", ayats: [] },
      ]));
      localStorage.setItem("quran_goal_dailyAyats", JSON.stringify(12));

      store.dispatch(rehydrateAccountState());
      expect(sel.learnData(store.getState())["2:255"]?.learned).toBe(true);
      expect(sel.collections(store.getState()).map((entry) => entry.id)).toEqual(["owned-collection"]);
      expect(sel.goals(store.getState()).dailyAyats).toBe(12);

      // A subsequent account with an empty namespace must not inherit the previous Redux cache.
      localStorage.removeItem("quran_learnData");
      localStorage.removeItem("quran_collections");
      localStorage.removeItem("quran_goal_dailyAyats");
      store.dispatch(rehydrateAccountState());
      expect(sel.learnData(store.getState())).toEqual({});
      expect(sel.collections(store.getState())).toEqual([]);
      expect(sel.goals(store.getState()).dailyAyats).toBe(3);
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      }
      store.dispatch(rehydrateAccountState());
    }
  });

  it("restores quiz and glossary cloud preferences without resetting live UI or quiz session state", () => {
    const initialTimestamps = store.getState().ui.enableTimestamps;
    const initialStreak = store.getState().quiz.streak;
    store.dispatch(quizActions.restorePersistentPreferencesFromCloud({
      answerMode: "free",
      hapticFeedback: false,
      arabicFontSize: "xl",
      showTajweedInQuiz: false,
      mistakes: [{ sn: 2, ayatNum: 255, qId: "cloud-mistake" }],
    }));
    store.dispatch(glossaryActions.restorePersistentPreferencesFromCloud({
      category: "tafsir",
      recentTermIds: ["term-a", "term-b"],
    }));
    expect(store.getState().quiz).toMatchObject({
      answerMode: "free",
      hapticFeedback: false,
      arabicFontSize: "xl",
      showTajweedInQuiz: false,
      mistakes: [{ sn: 2, ayatNum: 255, qId: "cloud-mistake" }],
      streak: initialStreak,
    });
    expect(store.getState().glossary).toMatchObject({
      category: "tafsir",
      recentTermIds: ["term-a", "term-b"],
    });
    expect(store.getState().ui.enableTimestamps).toBe(initialTimestamps);
  });

});

it("does not replace last-ayat state when the same ayat is dispatched twice", () => {
  const before = store.getState().quran.lastAyatBySurah;
  const surahNum = 2;
  const ayatNum = before?.[surahNum] ?? 1;
  store.dispatch(quranActions.setLastAyatForSurah({ surahNum, ayatNum }));
  const after = store.getState().quran.lastAyatBySurah;
  expect(after).toBe(before);
});
