/**
 * fullScreenNavigation.js
 * Pure functional helpers for Ayat FullScreen (Focus) Mode navigation,
 * layout responsiveness calculations, and transitioning back to normal reading mode.
 */

import { buildQuranRoute, parseQuranRoute } from "./routeManager.js";
import { getHizbsForSurah } from "./hizbUtils.js";
import { QUARTER_HIZB_START_REFS, getQuarterHizbsForSurah } from "./quarterHizbUtils.js";
import { isPriority3DProfile, QURAN_READING_TIERS } from "./uxProfileManager.js";

/**
 * Resolves the state transition when exiting FullScreen mode to normal reading mode.
 * Disables the automatic fullScreenSelectedAyat option if active so the user is not
 * trapped in full screen, while preserving the currently focused verse in normal view.
 *
 * @param {Object} params
 * @param {boolean} params.fullScreenSelectedAyat - Redux UI option for automatic full screen
 * @param {boolean} params.explicitFullScreen - Local component state for explicit full screen
 * @param {number|null} params.openAyatNum - Currently open ayat number
 * @returns {Object} nextState
 */
export function resolveExitToNormalModeState({
  fullScreenSelectedAyat = false,
  explicitFullScreen = false,
  openAyatNum = null,
} = {}) {
  return {
    nextFullScreenSelectedAyat: false,
    shouldUpdateReduxOption: Boolean(fullScreenSelectedAyat),
    nextExplicitFullScreen: false,
    nextOpenAyatNum: openAyatNum, // Kept so normal reading mode focuses this verse
    nextTier: QURAN_READING_TIERS.LIST,
    message: "Mode normal rétabli",
  };
}

/**
 * Resolves the state transition when completely closing full screen view (deselecting).
 *
 * @param {Object} params
 * @returns {Object} nextState
 */
export function resolveCloseFullScreenState({
  fullScreenSelectedAyat = false,
  explicitFullScreen = false,
} = {}) {
  return {
    nextFullScreenSelectedAyat: false,
    shouldUpdateReduxOption: Boolean(fullScreenSelectedAyat),
    nextExplicitFullScreen: false,
    nextOpenAyatNum: null,
    nextTier: QURAN_READING_TIERS.LIST,
    message: "Fermeture du plein écran",
  };
}

/**
 * Purely resolves the step-down transition when exiting the 3D Quran view.
 * For Child & Novice (beginner), stepping out of 3D prioritizes Fullscreen verse view (Tier 2).
 * For Standard & Expert, stepping out of 3D returns to normal Surah/Ayat list view.
 *
 * @param {Object} params
 * @param {string} params.uxMode
 * @param {Object|null} params.selectedAyah
 * @param {Object} params.lastAyatBySurah
 * @returns {Object} stepDownTarget
 */
export function resolveBook3DStepDownNavigation({
  uxMode = "standard",
  selectedAyah = null,
  lastAyatBySurah = {},
} = {}) {
  const isSimplifiedPriority = isPriority3DProfile(uxMode);
  const rawSurah = Number(selectedAyah?.surahNum);
  const hasExplicitSurah = Number.isFinite(rawSurah) && rawSurah >= 1 && rawSurah <= 114;
  const surahNum = hasExplicitSurah ? rawSurah : 1;
  const rawAyat = Number(selectedAyah?.ayahNum);
  const fallbackAyat = Number(lastAyatBySurah?.[surahNum]) || 1;
  const ayatNum = Number.isFinite(rawAyat) && rawAyat >= 1 ? rawAyat : fallbackAyat;

  if (isSimplifiedPriority) {
    return Object.freeze({
      nextTier: QURAN_READING_TIERS.FULLSCREEN,
      enableFullscreen: true,
      surahNum,
      ayatNum,
      targetRoute: buildQuranRoute({
        activePage: "quran",
        surahNum,
        ayatNum,
        view: "fullscreen",
      }),
    });
  }

  return Object.freeze({
    nextTier: QURAN_READING_TIERS.LIST,
    enableFullscreen: false,
    surahNum: hasExplicitSurah ? surahNum : null,
    ayatNum: hasExplicitSurah ? ayatNum : null,
    targetRoute: hasExplicitSurah
      ? buildQuranRoute({ activePage: "quran", surahNum, ayatNum })
      : "/quran",
  });
}

/**
 * Computes responsive layout flags and dimensions for Ayat FullScreen Modal
 * based on screen width.
 *
 * @param {number} screenWidth - Viewport width in pixels
 * @returns {Object} layout
 */
export function computeFullScreenLayout(screenWidth = 1024) {
  const isMobile = screenWidth <= 640;
  const isSmallMobile = screenWidth <= 380;
  const isTablet = screenWidth > 640 && screenWidth <= 1024;
  const isDesktop = screenWidth > 1024;

  return {
    isMobile,
    isSmallMobile,
    isTablet,
    isDesktop,
    headerRowCount: isMobile ? 2 : 1,
    headerPadding: isMobile
      ? "max(env(safe-area-inset-top, 0px), 8px) 10px 8px"
      : "10px 16px",
    footerPadding: isMobile
      ? "8px 10px calc(8px + env(safe-area-inset-bottom, 0px))"
      : "12px 24px calc(12px + env(safe-area-inset-bottom, 0px))",
    maxAyatSelectWidth: isSmallMobile ? 70 : isMobile ? 86 : 115,
    titleMaxWidth: isSmallMobile ? 120 : isMobile ? 160 : 260,
    audioButtonSize: isSmallMobile ? 34 : isMobile ? 38 : 36,
    playButtonSize: isSmallMobile ? 44 : isMobile ? 48 : 52,
    fontSizeClamped: (size) => Math.max(16, Math.min(isMobile ? 56 : 72, Number(size) || 32)),
  };
}

/**
 * Formats surah and ayat badge text cleanly for compact mobile display.
 *
 * @param {Object} surah
 * @param {number} ayatNum
 * @param {number} totalAyahs
 * @returns {Object} { shortLabel, fullLabel, stepperLabel }
 */
export function formatFullScreenHeaderLabels(surah, ayatNum, totalAyahs) {
  if (!surah) {
    return { shortLabel: "", fullLabel: "", stepperLabel: "" };
  }

  const sNum = surah.number;
  const sName = surah.englishName || surah.name || "";
  const vNum = ayatNum ?? 1;
  const total = totalAyahs || surah.numberOfAyahs || 1;

  return {
    shortLabel: `${sNum}. ${sName} · V.${vNum}`,
    fullLabel: `${sNum}. ${sName} (${vNum}/${total})`,
    stepperLabel: `V.${vNum} / ${total}`,
  };
}

/**
 * Checks if the given navigation action is valid in full screen mode.
 *
 * @param {Object} params
 * @param {number} params.currentAyatNum
 * @param {number} params.totalAyats
 * @param {'prev'|'next'} params.direction
 * @returns {boolean}
 */
export function canNavigateFullScreenAyat({ currentAyatNum, totalAyats, direction }) {
  if (!currentAyatNum || !totalAyats) return false;
  if (direction === "prev") return currentAyatNum > 1;
  if (direction === "next") return currentAyatNum < totalAyats;
  return false;
}

/**
 * Purely resolves the state & route transition when selecting a surah from
 * Menu Sourates while in 3D/2D book view or Fullscreen reading mode.
 */
export function resolveMenuSurahSelection({
  surah = null,
  isBookRoute = false,
  isFullscreenActive = false,
  uxMode = "standard",
  lastAyatBySurah = {},
  currentRouteParams = {},
} = {}) {
  const sn = Number(surah?.number ?? surah);
  const surahNum = Number.isFinite(sn) && sn >= 1 && sn <= 114 ? sn : 1;
  const maxAyat = Number(surah?.numberOfAyahs) || 286;
  const savedAyat = Number(lastAyatBySurah?.[surahNum]);
  const targetAyat =
    Number.isFinite(savedAyat) && savedAyat >= 1 && savedAyat <= maxAyat
      ? savedAyat
      : 1;

  const shouldEnterFullscreen = Boolean(
    isBookRoute ||
      isFullscreenActive ||
      currentRouteParams?.view === QURAN_READING_TIERS.FULLSCREEN
  );

  const view = shouldEnterFullscreen
    ? QURAN_READING_TIERS.FULLSCREEN
    : currentRouteParams?.view === QURAN_READING_TIERS.LIST
    ? QURAN_READING_TIERS.LIST
    : null;

  const targetPath = shouldEnterFullscreen
    ? `/quran/${surahNum}/${targetAyat}`
    : `/quran/${surahNum}`;

  const targetRoute = buildQuranRoute({
    activePage: "quran",
    surahNum,
    ayatNum: shouldEnterFullscreen ? targetAyat : null,
    uxMode: currentRouteParams?.uxMode || null,
    compactMode: currentRouteParams?.compactMode ?? null,
    uiPreset: currentRouteParams?.uiPreset || null,
    uiEditMode: currentRouteParams?.uiEditMode ?? null,
    view,
  });

  return Object.freeze({
    surahNum,
    targetAyat: shouldEnterFullscreen ? targetAyat : null,
    shouldEnterFullscreen,
    nextTier: shouldEnterFullscreen
      ? QURAN_READING_TIERS.FULLSCREEN
      : QURAN_READING_TIERS.LIST,
    targetPath,
    targetRoute,
  });
}

/**
 * Purely resolves the clamped ayat number and canonical route when stepping
 * between verses inside AyatFullScreenModal.
 */
export function resolveFullScreenAyatSelection({
  surah = null,
  nextAyatNum = 1,
  totalAyats = 0,
  currentRouteParams = {},
  uxMode = "standard",
  isFullscreenActive = true,
} = {}) {
  const sn = Number(surah?.number ?? surah);
  if (!Number.isFinite(sn) || sn < 1 || sn > 114) {
    return null;
  }
  const maxAyat = Number(surah?.numberOfAyahs) || Number(totalAyats) || 286;
  const rawNext = Number(nextAyatNum);
  const ayatNum = Math.max(
    1,
    Math.min(maxAyat, Number.isFinite(rawNext) ? Math.trunc(rawNext) : 1)
  );
  const nextView =
    currentRouteParams?.view ||
    (isFullscreenActive && isPriority3DProfile(uxMode)
      ? QURAN_READING_TIERS.FULLSCREEN
      : null);

  const targetPath = `/quran/${sn}/${ayatNum}`;
  const targetRoute = buildQuranRoute({
    activePage: "quran",
    surahNum: sn,
    ayatNum,
    mode: currentRouteParams?.mode || null,
    hizb: currentRouteParams?.hizb || null,
    isCrossSurah: Boolean(currentRouteParams?.isCrossSurah),
    juz: currentRouteParams?.juz || null,
    page: currentRouteParams?.page || null,
    silenceRevise: Boolean(currentRouteParams?.silenceRevise),
    silenceMode: currentRouteParams?.silenceMode || null,
    uxMode: currentRouteParams?.uxMode || null,
    compactMode: currentRouteParams?.compactMode ?? null,
    uiPreset: currentRouteParams?.uiPreset || null,
    uiEditMode: currentRouteParams?.uiEditMode ?? null,
    view: nextView,
  });

  return Object.freeze({
    surahNum: sn,
    ayatNum,
    targetPath,
    targetRoute,
  });
}

/**
 * Pure guard preventing bidirectional URL <-> Redux ping-pong loops
 * when React Router updates location asynchronously after an in-app navigate().
 */
export function evaluateUrlToReduxSync({
  locationPath = "",
  pendingNavTarget = null,
  now = Date.now(),
} = {}) {
  if (!pendingNavTarget || !pendingNavTarget.path) {
    return Object.freeze({ skip: false, clearPending: false });
  }
  if (locationPath === pendingNavTarget.path) {
    return Object.freeze({ skip: true, clearPending: true });
  }
  if (now < (pendingNavTarget.expiresAt || 0)) {
    return Object.freeze({ skip: true, clearPending: false });
  }
  return Object.freeze({ skip: false, clearPending: true });
}

/**
 * Purely computes the canonical URL target when Redux (selectedSurah / openAyatNum)
 * needs to sync to the browser route, avoiding prefix-matching bugs (e.g. /quran/1 vs /quran/10).
 */
const clampRouteNumber = (value, min, max) => {
  const raw = Number(value);
  return Number.isFinite(raw) && raw >= min && raw <= max ? Math.trunc(raw) : null;
};

/** Converts a parsed Quran URL into the mutually-exclusive Redux reading mode and position. */
export function resolveQuranReadingStateFromRoute(route = {}) {
  const mode = ["page", "hizb", "quarter", "juz"].includes(route?.mode) ? route.mode : null;
  return Object.freeze({
    mode,
    pageMode: mode === "page",
    hizbMode: mode === "hizb",
    quarterHizbMode: mode === "quarter",
    juzMode: mode === "juz",
    activePageCoran: mode === "page" ? clampRouteNumber(route.page, 1, 604) : null,
    activeHizbCoran: mode === "hizb" ? clampRouteNumber(route.hizb ?? route.hizbNum, 1, 60) : null,
    activeQuarterHizbCoran: mode === "quarter" ? clampRouteNumber(route.quarter ?? route.quarterHizb, 1, 240) : null,
    activeJuzCoran: mode === "juz" ? clampRouteNumber(route.juz, 1, 30) : null,
  });
}

/** Checks that Redux has restored the reading mode/position encoded by a Quran URL. */
export function isQuranReadingStateAligned({
  route = {},
  pageMode = false,
  hizbMode = false,
  quarterHizbMode = false,
  juzMode = false,
  activePageCoran = null,
  activeHizbCoran = null,
  activeQuarterHizbCoran = null,
  activeJuzCoran = null,
} = {}) {
  const expected = resolveQuranReadingStateFromRoute(route);
  if (
    Boolean(pageMode) !== expected.pageMode ||
    Boolean(hizbMode) !== expected.hizbMode ||
    Boolean(quarterHizbMode) !== expected.quarterHizbMode ||
    Boolean(juzMode) !== expected.juzMode
  ) return false;
  if (expected.activePageCoran != null && Number(activePageCoran) !== expected.activePageCoran) return false;
  if (expected.activeHizbCoran != null && Number(activeHizbCoran) !== expected.activeHizbCoran) return false;
  if (expected.activeQuarterHizbCoran != null && Number(activeQuarterHizbCoran) !== expected.activeQuarterHizbCoran) return false;
  if (expected.activeJuzCoran != null && Number(activeJuzCoran) !== expected.activeJuzCoran) return false;
  return true;
}

/**
 * Computes conservative canonical Mushaf page bounds [minPage, maxPage] for a
 * Surah (1..114) using the verified Rub' al-Hizb table.
 */
export function getPageBoundsForSurah(surahNum) {
  const sn = clampRouteNumber(surahNum, 1, 114);
  if (sn == null) return null;
  let minPage = 1;
  let maxPage = 604;
  for (const ref of QUARTER_HIZB_START_REFS) {
    if (ref.surah < sn) {
      minPage = ref.startPage;
    } else if (ref.surah > sn) {
      maxPage = ref.startPage;
      break;
    }
  }
  return Object.freeze({ minPage, maxPage });
}

/**
 * Computes conservative canonical Juz bounds [minJuz, maxJuz] for a Surah (1..114).
 */
export function getJuzBoundsForSurah(surahNum) {
  const sn = clampRouteNumber(surahNum, 1, 114);
  if (sn == null) return null;
  let minJuz = 1;
  let maxJuz = 30;
  for (const ref of QUARTER_HIZB_START_REFS) {
    if (ref.surah < sn) {
      minJuz = ref.juz;
    } else if (ref.surah > sn) {
      maxJuz = ref.juz;
      break;
    }
  }
  return Object.freeze({ minJuz, maxJuz });
}

const getAyatHizbNumber = (ayat) => {
  if (!ayat) return null;
  if (ayat.hizb != null) return clampRouteNumber(ayat.hizb, 1, 60);
  if (ayat.hizbQuarter != null) return clampRouteNumber(Math.ceil(Number(ayat.hizbQuarter) / 4), 1, 60);
  return null;
};

const getAyatQuarterNumber = (ayat) => (
  ayat?.hizbQuarter != null ? clampRouteNumber(ayat.hizbQuarter, 1, 240) : null
);

const getAyatJuzNumber = (ayat) => (
  ayat?.juz != null ? clampRouteNumber(ayat.juz, 1, 30) : null
);

const getAyatPageNumber = (ayat) => (
  ayat?.page != null ? clampRouteNumber(ayat.page, 1, 604) : null
);

/**
 * Checks whether a reading mode position (page, hizb, quarter, juz) is
 * consistent with the given Surah (and exact loaded verse when available).
 */
export function isModePositionConsistentWithSurah({
  mode = null,
  surahNum = null,
  page = null,
  hizb = null,
  quarter = null,
  juz = null,
  ayats = null,
  ayatsSurahNum = null,
  ayatNum = null,
} = {}) {
  const sn = clampRouteNumber(surahNum, 1, 114);
  if (sn == null || !mode || !["page", "hizb", "quarter", "juz"].includes(mode)) return true;

  const hasMatchingAyats = Array.isArray(ayats) && ayats.length > 0 && Number(ayatsSurahNum) === sn;
  const targetAyatObj = hasMatchingAyats && ayatNum != null
    ? ayats.find((item) => Number(item?.numberInSurah) === Number(ayatNum)) || null
    : null;

  if (mode === "page") {
    const p = clampRouteNumber(page, 1, 604);
    if (p == null) return true;
    if (hasMatchingAyats) {
      if (targetAyatObj) {
        const expectedPage = getAyatPageNumber(targetAyatObj);
        return expectedPage == null || expectedPage === p;
      }
      return ayats.some((item) => getAyatPageNumber(item) === p);
    }
    const bounds = getPageBoundsForSurah(sn);
    return !bounds || (p >= bounds.minPage && p <= bounds.maxPage);
  }

  if (mode === "hizb") {
    const h = clampRouteNumber(hizb, 1, 60);
    if (h == null) return true;
    if (targetAyatObj) {
      const expectedHizb = getAyatHizbNumber(targetAyatObj);
      if (expectedHizb != null) return expectedHizb === h;
    }
    return getHizbsForSurah(sn).includes(h);
  }

  if (mode === "quarter") {
    const q = clampRouteNumber(quarter, 1, 240);
    if (q == null) return true;
    if (targetAyatObj) {
      const expectedQuarter = getAyatQuarterNumber(targetAyatObj);
      if (expectedQuarter != null) return expectedQuarter === q;
    }
    return getQuarterHizbsForSurah(sn).includes(q);
  }

  if (mode === "juz") {
    const j = clampRouteNumber(juz, 1, 30);
    if (j == null) return true;
    if (targetAyatObj) {
      const expectedJuz = getAyatJuzNumber(targetAyatObj);
      if (expectedJuz != null) return expectedJuz === j;
    }
    const bounds = getJuzBoundsForSurah(sn);
    return !bounds || (j >= bounds.minJuz && j <= bounds.maxJuz);
  }

  return true;
}

/**
 * Returns false only for /quran routes whose explicit Surah and mode position
 * are known to contradict canonical Mushaf bounds (so startup persistence skips them).
 */
export function isQuranRouteConsistent(pathname = "", search = "") {
  const parsed = parseQuranRoute(pathname, search);
  if (parsed.activePage !== "quran" || parsed.isBook3D || parsed.isBook2D) return true;
  if (parsed.surahNum == null || !parsed.mode) return true;
  return isModePositionConsistentWithSurah({
    mode: parsed.mode,
    surahNum: parsed.surahNum,
    page: parsed.page,
    hizb: parsed.hizb,
    quarter: parsed.quarter,
    juz: parsed.juz,
  });
}

/**
 * Computes the canonical Quran URL from the selected Surah/verse and reading
 * mode. Full pathname + query comparison prevents mode-only changes from being lost.
 */
export function resolveReduxToUrlSync({
  activePage = "quran",
  isBookRoute = false,
  selectedSurah = null,
  openAyatNum = null,
  uxMode = "standard",
  quranReadingTier = null,
  isQuranUnlocked = true,
  allow3D = true,
  urlSurahNum = NaN,
  urlAyatNum = NaN,
  currentRouteParams = {},
  currentPathname = null,
  currentSearch = "",
  pageMode,
  hizbMode,
  quarterHizbMode,
  juzMode,
  activePageCoran = null,
  activeHizbCoran = null,
  activeQuarterHizbCoran = null,
  activeJuzCoran = null,
  ayats = null,
  ayatsSurahNum = null,
  pendingNavTarget = null,
  now = Date.now(),
} = {}) {
  if (activePage !== "quran" || isBookRoute || !selectedSurah) return null;
  if (
    isPriority3DProfile(uxMode) &&
    quranReadingTier === QURAN_READING_TIERS.BOOK3D &&
    isQuranUnlocked &&
    allow3D &&
    Number.isNaN(urlSurahNum)
  ) return null;

  const surahNum = Number(selectedSurah.number);
  if (!Number.isFinite(surahNum) || surahNum < 1 || surahNum > 114) return null;
  const maxAyat = Number(selectedSurah.numberOfAyahs) || 286;
  const requestedAyat = clampRouteNumber(openAyatNum, 1, maxAyat);
  const routeAyat = clampRouteNumber(urlAyatNum, 1, maxAyat);
  const sameRouteSurah = Number(currentRouteParams?.surahNum ?? urlSurahNum) === surahNum;
  const ayatNum = requestedAyat ?? (sameRouteSurah ? routeAyat : null);

  const hasMatchingAyats = Array.isArray(ayats) && ayats.length > 0 && Number(ayatsSurahNum) === surahNum;
  const targetAyatObj = hasMatchingAyats && ayatNum != null
    ? ayats.find((item) => Number(item?.numberInSurah) === ayatNum) || null
    : null;

  const modeWasProvided =
    typeof pageMode === "boolean" ||
    typeof hizbMode === "boolean" ||
    typeof quarterHizbMode === "boolean" ||
    typeof juzMode === "boolean";
  const mode = modeWasProvided
    ? pageMode ? "page" : hizbMode ? "hizb" : quarterHizbMode ? "quarter" : juzMode ? "juz" : null
    : (["page", "hizb", "quarter", "juz"].includes(currentRouteParams?.mode)
        ? currentRouteParams.mode
        : null);

  const resolveModePos = (modeKey, reduxValue, routeValue, min, max, fromAyatFn) => {
    if (mode !== modeKey) return { valid: true, value: null };
    const candidate = clampRouteNumber(
      reduxValue ?? (sameRouteSurah ? routeValue : null),
      min,
      max
    );
    if (candidate == null) {
      return { valid: true, value: targetAyatObj ? fromAyatFn(targetAyatObj) : null };
    }
    const consistent = isModePositionConsistentWithSurah({
      mode: modeKey,
      surahNum,
      [modeKey]: candidate,
      ayats: hasMatchingAyats ? ayats : null,
      ayatsSurahNum,
      ayatNum,
    });
    if (consistent) return { valid: true, value: candidate };
    if (targetAyatObj) {
      const derived = fromAyatFn(targetAyatObj);
      if (derived != null) return { valid: true, value: derived };
    }
    return { valid: false, value: null };
  };

  const pageRes = resolveModePos("page", activePageCoran, currentRouteParams?.page, 1, 604, getAyatPageNumber);
  const hizbRes = resolveModePos("hizb", activeHizbCoran, currentRouteParams?.hizb, 1, 60, getAyatHizbNumber);
  const quarterRes = resolveModePos("quarter", activeQuarterHizbCoran, currentRouteParams?.quarter, 1, 240, getAyatQuarterNumber);
  const juzRes = resolveModePos("juz", activeJuzCoran, currentRouteParams?.juz, 1, 30, getAyatJuzNumber);

  // Never emit a URL whose mode position contradicts the selected Surah or verse.
  if (!pageRes.valid || !hizbRes.valid || !quarterRes.valid || !juzRes.valid) return null;

  const page = pageRes.value;
  const hizb = hizbRes.value;
  const quarter = quarterRes.value;
  const juz = juzRes.value;

  let view = currentRouteParams?.view || null;
  if (quranReadingTier === QURAN_READING_TIERS.FULLSCREEN) {
    view = QURAN_READING_TIERS.FULLSCREEN;
  } else if (quranReadingTier === QURAN_READING_TIERS.BOOK3D) {
    view = QURAN_READING_TIERS.BOOK3D;
  } else if (quranReadingTier === QURAN_READING_TIERS.LIST) {
    if (view === QURAN_READING_TIERS.FULLSCREEN || view === QURAN_READING_TIERS.BOOK3D) {
      view = isPriority3DProfile(uxMode) ? QURAN_READING_TIERS.LIST : null;
    }
  }

  const targetRoute = buildQuranRoute({
    activePage: "quran",
    surahNum,
    ayatNum,
    mode,
    page,
    hizb,
    quarter,
    juz,
    isCrossSurah: Boolean(currentRouteParams?.isCrossSurah),
    silenceRevise: Boolean(currentRouteParams?.silenceRevise),
    silenceMode: currentRouteParams?.silenceMode || null,
    uxMode: currentRouteParams?.uxMode || null,
    compactMode: currentRouteParams?.compactMode ?? null,
    uiPreset: currentRouteParams?.uiPreset || null,
    uiEditMode: currentRouteParams?.uiEditMode ?? null,
    view,
  });

  const targetPath = targetRoute.split("?")[0];
  if (pendingNavTarget?.path === targetPath && now < (pendingNavTarget.expiresAt || 0)) return null;
  const currentRoute = currentPathname == null ? null : String(currentPathname) + (currentSearch || "");
  const routeDiffers = currentRoute != null
    ? currentRoute !== targetRoute
    : Number(urlSurahNum) !== surahNum ||
      (ayatNum != null && Number(urlAyatNum) !== ayatNum) ||
      (currentRouteParams?.mode || null) !== mode ||
      (mode === "page" && Number(currentRouteParams?.page) !== page) ||
      (mode === "hizb" && Number(currentRouteParams?.hizb) !== hizb) ||
      (mode === "quarter" && Number(currentRouteParams?.quarter) !== quarter) ||
      (mode === "juz" && Number(currentRouteParams?.juz) !== juz);

  if (!routeDiffers) return null;
  return Object.freeze({ targetPath, targetRoute, surahNum, ayatNum, mode, page, hizb, quarter, juz });
}
