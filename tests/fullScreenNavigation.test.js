import { describe, it, expect } from "vitest";
import {
  resolveExitToNormalModeState,
  resolveCloseFullScreenState,
  computeFullScreenLayout,
  formatFullScreenHeaderLabels,
  canNavigateFullScreenAyat,
  resolveQuranReadingStateFromRoute,
  isQuranReadingStateAligned,
  getPageBoundsForSurah,
  getJuzBoundsForSurah,
  isModePositionConsistentWithSurah,
  isQuranRouteConsistent,
  resolveReduxToUrlSync,
} from "../src/utils/fullScreenNavigation.js";

describe("FullScreen Ayat Navigation & Responsive Layout Helpers", () => {
  describe("resolveExitToNormalModeState", () => {
    it("returns next state to disable auto-fullscreen while keeping the ayat focused in normal mode", () => {
      const result = resolveExitToNormalModeState({
        fullScreenSelectedAyat: true,
        explicitFullScreen: true,
        openAyatNum: 255,
      });

      expect(result.nextFullScreenSelectedAyat).toBe(false);
      expect(result.shouldUpdateReduxOption).toBe(true);
      expect(result.nextExplicitFullScreen).toBe(false);
      expect(result.nextOpenAyatNum).toBe(255);
      expect(result.message).toBe("Mode normal rétabli");
    });

    it("handles transition when fullScreenSelectedAyat was already false", () => {
      const result = resolveExitToNormalModeState({
        fullScreenSelectedAyat: false,
        explicitFullScreen: true,
        openAyatNum: 7,
      });

      expect(result.nextFullScreenSelectedAyat).toBe(false);
      expect(result.shouldUpdateReduxOption).toBe(false);
      expect(result.nextExplicitFullScreen).toBe(false);
      expect(result.nextOpenAyatNum).toBe(7);
    });

    it("handles defaults gracefully", () => {
      const result = resolveExitToNormalModeState();
      expect(result.nextFullScreenSelectedAyat).toBe(false);
      expect(result.nextExplicitFullScreen).toBe(false);
      expect(result.nextOpenAyatNum).toBeNull();
    });
  });

  describe("resolveCloseFullScreenState", () => {
    it("returns next state with openAyatNum null to completely close view", () => {
      const result = resolveCloseFullScreenState({
        fullScreenSelectedAyat: true,
        explicitFullScreen: true,
      });

      expect(result.nextFullScreenSelectedAyat).toBe(false);
      expect(result.shouldUpdateReduxOption).toBe(true);
      expect(result.nextExplicitFullScreen).toBe(false);
      expect(result.nextOpenAyatNum).toBeNull();
    });
  });

  describe("computeFullScreenLayout", () => {
    it("computes mobile layout for screens <= 640px", () => {
      const mobile = computeFullScreenLayout(480);
      expect(mobile.isMobile).toBe(true);
      expect(mobile.isSmallMobile).toBe(false);
      expect(mobile.isDesktop).toBe(false);
      expect(mobile.headerRowCount).toBe(2);
      expect(mobile.fontSizeClamped(48)).toBe(48);
      expect(mobile.fontSizeClamped(72)).toBe(56);
      expect(mobile.audioButtonSize).toBe(38);
    });

    it("computes extra small mobile layout for screens <= 380px", () => {
      const small = computeFullScreenLayout(360);
      expect(small.isSmallMobile).toBe(true);
      expect(small.isMobile).toBe(true);
      expect(small.maxAyatSelectWidth).toBe(70);
      expect(small.audioButtonSize).toBe(34);
      expect(small.playButtonSize).toBe(44);
    });

    it("computes desktop layout for wide screens", () => {
      const desktop = computeFullScreenLayout(1280);
      expect(desktop.isMobile).toBe(false);
      expect(desktop.isDesktop).toBe(true);
      expect(desktop.headerRowCount).toBe(1);
      expect(desktop.fontSizeClamped(72)).toBe(72);
      expect(desktop.fontSizeClamped(90)).toBe(72);
      expect(desktop.audioButtonSize).toBe(36);
      expect(desktop.playButtonSize).toBe(52);
    });
  });

  describe("formatFullScreenHeaderLabels", () => {
    it("formats surah and ayat labels cleanly", () => {
      const surah = { number: 2, englishName: "Al-Baqara", numberOfAyahs: 286 };
      const labels = formatFullScreenHeaderLabels(surah, 255, 286);

      expect(labels.shortLabel).toBe("2. Al-Baqara · V.255");
      expect(labels.fullLabel).toBe("2. Al-Baqara (255/286)");
      expect(labels.stepperLabel).toBe("V.255 / 286");
    });

    it("handles null surah safely", () => {
      const labels = formatFullScreenHeaderLabels(null, 1, 7);
      expect(labels.shortLabel).toBe("");
      expect(labels.fullLabel).toBe("");
    });
  });

  describe("canNavigateFullScreenAyat", () => {
    it("allows navigation when within verse boundaries", () => {
      expect(canNavigateFullScreenAyat({ currentAyatNum: 5, totalAyats: 10, direction: "prev" })).toBe(true);
      expect(canNavigateFullScreenAyat({ currentAyatNum: 5, totalAyats: 10, direction: "next" })).toBe(true);
    });

    it("disallows prev at verse 1 and next at last verse", () => {
      expect(canNavigateFullScreenAyat({ currentAyatNum: 1, totalAyats: 7, direction: "prev" })).toBe(false);
      expect(canNavigateFullScreenAyat({ currentAyatNum: 7, totalAyats: 7, direction: "next" })).toBe(false);
    });

    it("handles missing inputs safely", () => {
      expect(canNavigateFullScreenAyat({})).toBe(false);
    });
  });
});


describe("Browser history Quran route restoration", () => {
  it("restores every mutually-exclusive Quran reading mode and exact position", () => {
    expect(resolveQuranReadingStateFromRoute({ mode: "page", page: 42 })).toMatchObject({
      pageMode: true, hizbMode: false, quarterHizbMode: false, juzMode: false, activePageCoran: 42,
    });
    expect(resolveQuranReadingStateFromRoute({ mode: "hizb", hizb: 17 })).toMatchObject({
      pageMode: false, hizbMode: true, quarterHizbMode: false, juzMode: false, activeHizbCoran: 17,
    });
    expect(resolveQuranReadingStateFromRoute({ mode: "quarter", quarter: 73 })).toMatchObject({
      quarterHizbMode: true, activeQuarterHizbCoran: 73,
    });
    expect(resolveQuranReadingStateFromRoute({ mode: "juz", juz: 9 })).toMatchObject({
      juzMode: true, activeJuzCoran: 9,
    });
    expect(resolveQuranReadingStateFromRoute({})).toMatchObject({
      pageMode: false, hizbMode: false, quarterHizbMode: false, juzMode: false,
    });
  });

  it("waits for Redux mode and position to match the URL before considering restoration complete", () => {
    const route = { mode: "quarter", quarter: 73 };
    const state = {
      route, pageMode: false, hizbMode: false, quarterHizbMode: true, juzMode: false,
      activeQuarterHizbCoran: 73,
    };
    expect(isQuranReadingStateAligned(state)).toBe(true);
    expect(isQuranReadingStateAligned({ ...state, activeQuarterHizbCoran: 74 })).toBe(false);
    expect(isQuranReadingStateAligned({ ...state, hizbMode: true })).toBe(false);
  });

  it("writes mode-only changes even when Surah and verse stay the same", () => {
    const result = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 2, numberOfAyahs: 286 },
      openAyatNum: 255,
      urlSurahNum: 2,
      urlAyatNum: 255,
      pageMode: true,
      activePageCoran: 42,
      currentPathname: "/quran/2/255",
      currentSearch: "",
      currentRouteParams: {},
    });
    expect(result.targetRoute).toBe("/quran/2/255?mode=page&page=42");
  });

  it("preserves the full verse, reading position and fullscreen view when syncing Redux to the URL", () => {
    const result = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 2, numberOfAyahs: 286 },
      openAyatNum: 260,
      urlSurahNum: 2,
      urlAyatNum: 255,
      pageMode: false,
      hizbMode: true,
      activeHizbCoran: 5,
      quranReadingTier: "fullscreen",
      currentPathname: "/quran/2/255",
      currentSearch: "?mode=page&page=42&view=fullscreen",
      currentRouteParams: { mode: "page", page: 42, view: "fullscreen" },
    });
    expect(result.targetRoute).toBe("/quran/2/260?mode=hizb&hizb=5&view=fullscreen");
  });

  it("does not navigate when pathname, verse, mode and position already match", () => {
    const result = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 2, numberOfAyahs: 286 },
      openAyatNum: 255,
      urlSurahNum: 2,
      urlAyatNum: 255,
      pageMode: true,
      activePageCoran: 42,
      currentPathname: "/quran/2/255",
      currentSearch: "?mode=page&page=42",
      currentRouteParams: { mode: "page", page: 42 },
    });
    expect(result).toBeNull();
  });
});


describe("Quran view tier route synchronization", () => {
  const base = {
    activePage: "quran",
    selectedSurah: { number: 2, numberOfAyahs: 286 },
    openAyatNum: 255,
    urlSurahNum: 2,
    urlAyatNum: 255,
    currentPathname: "/quran/2/255",
    currentSearch: "?view=fullscreen",
    currentRouteParams: { view: "fullscreen" },
  };

  it("preserves an explicit fullscreen route when the caller does not provide a tier", () => {
    const result = resolveReduxToUrlSync({ ...base, currentSearch: "" });
    expect(result.targetRoute).toBe("/quran/2/255?view=fullscreen");
  });

  it("removes fullscreen when Standard explicitly steps down to the list", () => {
    const result = resolveReduxToUrlSync({ ...base, quranReadingTier: "list" });
    expect(result.targetRoute).toBe("/quran/2/255");
  });

  it("keeps the explicit list marker for Child / Beginner when stepping down", () => {
    const result = resolveReduxToUrlSync({ ...base, uxMode: "child", quranReadingTier: "list" });
    expect(result.targetRoute).toBe("/quran/2/255?view=list");
  });
});

describe("Surah and reading-mode URL consistency guards", () => {
  it("computes conservative canonical Mushaf page and Juz bounds for any Surah", () => {
    const baqaraPages = getPageBoundsForSurah(2);
    expect(baqaraPages.minPage).toBeLessThanOrEqual(2);
    expect(baqaraPages.maxPage).toBeGreaterThanOrEqual(49);

    const kahfPages = getPageBoundsForSurah(18);
    expect(kahfPages.minPage).toBeLessThanOrEqual(293);
    expect(kahfPages.maxPage).toBeGreaterThanOrEqual(304);
    expect(kahfPages.minPage).toBeGreaterThan(42);

    const kahfJuz = getJuzBoundsForSurah(18);
    expect(kahfJuz.minJuz).toBeLessThanOrEqual(15);
    expect(kahfJuz.maxJuz).toBeGreaterThanOrEqual(16);
  });

  it("refuses to emit a URL with a stale page belonging to another Surah", () => {
    const result = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 18, numberOfAyahs: 110 },
      openAyatNum: 10,
      urlSurahNum: 18,
      urlAyatNum: 10,
      pageMode: true,
      activePageCoran: 42,
      currentPathname: "/quran/18/10",
      currentSearch: "",
      currentRouteParams: { surahNum: 18, ayatNum: 10 },
    });
    expect(result).toBeNull();
  });

  it("does not inherit currentRouteParams.page from the previous Surah during transition", () => {
    const result = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 18, numberOfAyahs: 110 },
      openAyatNum: 1,
      urlSurahNum: 2,
      urlAyatNum: 255,
      pageMode: true,
      activePageCoran: null,
      currentPathname: "/quran/2/255",
      currentSearch: "?mode=page&page=42",
      currentRouteParams: { surahNum: 2, ayatNum: 255, mode: "page", page: 42 },
    });
    expect(result.targetRoute).toBe("/quran/18/1?mode=page");
  });

  it("ignores stale ayats from a previous Surah and derives the exact page once settled", () => {
    const staleBaqaraAyats = [{ numberInSurah: 10, page: 3, hizb: 1, hizbQuarter: 1, juz: 1 }];
    expect(resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 18, numberOfAyahs: 110 },
      openAyatNum: 10,
      urlSurahNum: 18,
      urlAyatNum: 10,
      pageMode: true,
      activePageCoran: 3,
      ayats: staleBaqaraAyats,
      ayatsSurahNum: 2,
      currentPathname: "/quran/18/10",
      currentSearch: "",
      currentRouteParams: { surahNum: 18, ayatNum: 10 },
    })).toBeNull();

    const settledKahfAyats = [
      { numberInSurah: 1, page: 293, hizb: 30, hizbQuarter: 117, juz: 15 },
      { numberInSurah: 10, page: 294, hizb: 30, hizbQuarter: 117, juz: 15 },
    ];
    const corrected = resolveReduxToUrlSync({
      activePage: "quran",
      selectedSurah: { number: 18, numberOfAyahs: 110 },
      openAyatNum: 10,
      urlSurahNum: 18,
      urlAyatNum: 10,
      pageMode: true,
      activePageCoran: 1,
      ayats: settledKahfAyats,
      ayatsSurahNum: 18,
      currentPathname: "/quran/18/10",
      currentSearch: "?mode=page&page=1",
      currentRouteParams: { surahNum: 18, ayatNum: 10, mode: "page", page: 1 },
    });
    expect(corrected.targetRoute).toBe("/quran/18/10?mode=page&page=294");
  });

  it("refuses inconsistent hizb, quarter, and juz positions for a Surah", () => {
    expect(isModePositionConsistentWithSurah({ mode: "hizb", surahNum: 18, hizb: 5 })).toBe(false);
    expect(isModePositionConsistentWithSurah({ mode: "hizb", surahNum: 18, hizb: 30 })).toBe(true);
    expect(isModePositionConsistentWithSurah({ mode: "quarter", surahNum: 18, quarter: 1 })).toBe(false);
    expect(isModePositionConsistentWithSurah({ mode: "quarter", surahNum: 18, quarter: 118 })).toBe(true);
    expect(isModePositionConsistentWithSurah({ mode: "juz", surahNum: 18, juz: 1 })).toBe(false);
    expect(isModePositionConsistentWithSurah({ mode: "juz", surahNum: 18, juz: 15 })).toBe(true);
  });

  it("flags inconsistent Quran URLs so startup persistence never saves them", () => {
    expect(isQuranRouteConsistent("/quran/18/10", "?mode=page&page=42")).toBe(false);
    expect(isQuranRouteConsistent("/quran/18/10", "?mode=page&page=294")).toBe(true);
    expect(isQuranRouteConsistent("/quran/2/255", "?mode=page&page=42")).toBe(true);
    expect(isQuranRouteConsistent("/quran/18/10", "")).toBe(true);
    expect(isQuranRouteConsistent("/dashboard", "")).toBe(true);
  });
});
