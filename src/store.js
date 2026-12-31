import { combineReducers, configureStore, createSlice } from "@reduxjs/toolkit";
import { safeJsonParse, safeGetItem, safeSetItem } from "./utils/safeStorage.js";
import { UI_PREFERENCE_STORAGE_KEYS, PLAYER_PREFERENCE_STORAGE_KEYS, stripUndefinedDeep } from "./utils/syncUtils.js";
import { TOMBSTONE_SCOPES, recordLocalTombstone } from "./utils/syncTombstones.js";
import {
  DEFAULT_VERSE_PRESENTATION_MODE,
  normalizeVersePresentationOverrides,
  resolveVersePresentationModeId,
} from "./utils/versePresentationModes.js";
import {
  getDefaultUiVisibility,
  isElementVisible,
  setCategoryVisibility,
  setAllElementsVisibility,
  applyPreset,
} from "./utils/uiVisibilityManager.js";
import {
  QURAN_READING_TIERS,
  getUxProfile,
  isValidUxMode,
  isPriority3DProfile,
  resolveInitialQuranReadingTier,
  resolveStepDownQuranTier,
} from "./utils/uxProfileManager.js";
import {
  DEFAULT_AYAT_FONT_SIZE,
  MIN_AYAT_FONT_SIZE,
  MAX_AYAT_FONT_SIZE,
  clampAyatFontSize,
} from "./utils/readingPerformance.js";
import { resolveAyatStudyInfo } from "./utils/studyRecency.js";
import {
  DEFAULT_PLAYBACK_RATE,
  clampPlaybackRate,
  getNextPlaybackRate,
} from "./utils/safeAudioPlayer.js";

// ─── Helpers localStorage ────────────────────────────────────────────────────
const load = (key, fallback) => safeGetItem(key, fallback);
const save = (key, value) => safeSetItem(key, value);
const QUIZ_MISTAKES_STORAGE_KEY = "quran_quiz_saved_mistakes_v1";
const EMPTY_VERSE_OVERRIDES = Object.freeze({});
const storedQuizMistakes = load(QUIZ_MISTAKES_STORAGE_KEY, []);

const initUxMode = load("quran_uxMode", "standard");
const initValidatedLetters = load("quran_validatedLetters", []);
const initIsUnlockedForChild =
  initUxMode !== "child" ||
  (Array.isArray(initValidatedLetters) && initValidatedLetters.length >= 28);
const persistedQuranReadingTier = load("quran_quranReadingTier", null);
const initQuranReadingTier =
  initUxMode === "child" && !initIsUnlockedForChild
    ? QURAN_READING_TIERS.LOCKED
    : [QURAN_READING_TIERS.BOOK3D, QURAN_READING_TIERS.FULLSCREEN, QURAN_READING_TIERS.LIST, QURAN_READING_TIERS.LOCKED].includes(persistedQuranReadingTier)
      ? persistedQuranReadingTier
      : resolveInitialQuranReadingTier({
          uxMode: initUxMode,
          isQuranUnlocked: initIsUnlockedForChild,
          allow3D: true,
        });

// ─── Slice : navigation / UI ─────────────────────────────────────────────────
const uiSlice = createSlice({
  name: "ui",
  initialState: {
    activePage:    "quran",   // "quran" | "prononciation" | "dashboard" | "concordance" | "collections" | "revision"
    sidebarOpen:   false,
    showTsBar:     false,
    showLoopBar:   false,
    showVoiceHelp: false,
    showQalqala:   load("quran_showQalqala", false),
    showMadd:      load("quran_showMadd", false),
    showIzhar:     load("quran_showIzhar", false),
    showIdgham:    load("quran_showIdgham", false),
    showIkhfa:     load("quran_showIkhfa", false),
    showIqlab:     load("quran_showIqlab", false),
    showGhunnah:   load("quran_showGhunnah", false),
    showShadda:    load("quran_showShadda", true) !== false,
    showTajweedTone: load("quran_showTajweedTone", false),
    tajweedColorsEnabled: load("quran_tajweedColorsEnabled", true) !== false,
    tajweedMode:     load("quran_tajweedMode", false) === true,
    tajweedPalette:  load("quran_tajweedPalette", "classic"), // "classic" | "vibrant" | "pastel" | "gemstone" | "golden"
    tajweedCustomColors: load("quran_tajweedCustomColors", {}), // { [ruleId]: hexColor }
    announceNum:   load("quran_announceNum", false),
    showParts:     load("quran_showParts", true),
    spellCheck:    load("quran_spellCheck", true),
    enableTimestamps:    load("quran_enableTimestamps", true),
    enableLetterByLetter:load("quran_enableLetterByLetter", true),
    enableAnimations:    load("quran_enableAnimations", true),
    submenuAnimationEnabled: load("quran_submenuAnimationEnabled", true) !== false,
    enableHeavyCompute:  load("quran_enableHeavyCompute", true),
    fullScreenSelectedAyat: load("quran_fullScreenSelectedAyat", null) !== null
      ? load("quran_fullScreenSelectedAyat", false)
      : (load("quran_uxMode", "standard") === "beginner" || load("quran_uxMode", "standard") === "child"),
    ayatFontSize:        clampAyatFontSize(load("quran_ayatFontSize", DEFAULT_AYAT_FONT_SIZE), DEFAULT_AYAT_FONT_SIZE),
    versePresentationMode: resolveVersePresentationModeId(load("quran_verse_presentation_mode", DEFAULT_VERSE_PRESENTATION_MODE)),
    versePresentationOverrides: normalizeVersePresentationOverrides(load("quran_verse_presentation_overrides", {})),
    pageMode:            load("quran_page_mode", false) ?? false,
    hizbMode:            load("quran_hizb_mode", false) ?? false,
    quarterHizbMode:     load("quran_quarter_hizb_mode", false) ?? false,
    juzMode:             load("quran_juz_mode", false) ?? false,
    activePageCoran:     load("quran_activePageCoran", null),
    activeHizbCoran:     load("quran_activeHizbCoran", null),
    activeQuarterHizbCoran: load("quran_activeQuarterHizbCoran", null),
    activeJuzCoran:      load("quran_activeJuzCoran", null),
    autoPageFollow:      load("quran_autoPageFollow", true) !== false,
    showStudyRecency:    load("quran_show_study_recency", true) !== false,
    studyRecencyFilter:  load("quran_study_recency_filter", "all") || "all",
    masteryFilterRange:  load("quran_masteryFilterRange", [0, 100]),
    masteryFilterActive: load("quran_masteryFilterActive", false),
    masteryFilterPreset: load("quran_masteryFilterPreset", "all"),
    ayatFilterRange:     null, // null | [fromAyatNum, toAyatNum]
    ayatFilterActive:    false,
    dashboardRevisionGroupBy: load("quran_dashboardRevisionGroupBy", "surah"),
    dashboardRevisionCollapsedGroups: load("quran_dashboardRevisionCollapsedGroups", {}),
    uxMode:              load("quran_uxMode", "standard"),
    showUxModeModal:     false,
    showBeginnerGuides:  load("quran_showBeginnerGuides", true),
    showUxWizard:        false,
    uxWizardStep:        0,
    validatedLetters:    load("quran_validatedLetters", []),
    childWizardSeen:     load("quran_child_wizard_seen", false),
    showChildCelebrationModal: false,
    voiceCompressionPreset: load("quran_voiceCompressionPreset", "balanced"),
    storagePersisted:    false,
    similarLettersFilter: load("quran_similarLettersFilter", "all"),
    childQuestBannerState: ["expanded", "compact", "closed"].includes(load("quran_childQuestBannerState", "expanded"))
      ? load("quran_childQuestBannerState", "expanded")
      : "expanded",
    compactMode:         Boolean(load("quran_compactMode", false)),
    uiElementsVisibility: {
      ...getDefaultUiVisibility(),
      ...(load("quran_uiElementsVisibility", {}) || {}),
    },
    uiElementPositions: load("quran_uiElementPositions", {}) || {},
    showUiVisibilityModal: false,
    uiEditMode:          false,
    quranReadingTier:    initQuranReadingTier,
    glowIntensity:       (() => {
      const v = Number(load("quran_glowIntensity", 1.0));
      return Number.isFinite(v) ? Math.max(0, Math.min(20, Math.round(v * 20) / 20)) : 1.0;
    })(),
  },
  reducers: {
    setActivePage:    (s, a) => { s.activePage    = a.payload; },
    setSidebarOpen:   (s, a) => { s.sidebarOpen   = a.payload; },
    toggleSidebar:    (s)    => { s.sidebarOpen   = !s.sidebarOpen; },
    setShowTsBar:     (s, a) => { s.showTsBar     = a.payload; },
    setShowLoopBar:   (s, a) => { s.showLoopBar   = a.payload; },
    toggleShowLoopBar:(s)    => { s.showLoopBar   = !s.showLoopBar; },
    setShowVoiceHelp: (s, a) => { s.showVoiceHelp = a.payload; },
    toggleShowVoiceHelp:(s)  => { s.showVoiceHelp = !s.showVoiceHelp; },
    toggleQalqala:     (s)  => { s.showQalqala = !s.showQalqala; save("quran_showQalqala", s.showQalqala); },
    toggleMadd:        (s)  => { s.showMadd = !s.showMadd; save("quran_showMadd", s.showMadd); },
    toggleIzhar:       (s)  => { s.showIzhar = !s.showIzhar; save("quran_showIzhar", s.showIzhar); },
    toggleIdgham:       (s)  => { s.showIdgham= !s.showIdgham; save("quran_showIdgham", s.showIdgham); },
    toggleIkhfa:        (s)  => { s.showIkhfa = !s.showIkhfa; save("quran_showIkhfa", s.showIkhfa); },
    toggleIqlab:        (s)  => { s.showIqlab = !s.showIqlab; save("quran_showIqlab", s.showIqlab); },
    toggleGhunnah:      (s)  => { s.showGhunnah = !s.showGhunnah; save("quran_showGhunnah", s.showGhunnah); },
    toggleShadda:       (s)  => { s.showShadda = !s.showShadda; save("quran_showShadda", s.showShadda); },
    setShowShadda:      (s, a) => { s.showShadda = !!a.payload; save("quran_showShadda", s.showShadda); },
    toggleTajweedTone:  (s)  => { s.showTajweedTone = !s.showTajweedTone; save("quran_showTajweedTone", s.showTajweedTone); },
    setShowTajweedTone: (s, a) => { s.showTajweedTone = !!a.payload; save("quran_showTajweedTone", s.showTajweedTone); },
    setTajweedColorsEnabled: (s, a) => { s.tajweedColorsEnabled = !!a.payload; save("quran_tajweedColorsEnabled", s.tajweedColorsEnabled); },
    toggleTajweedMode:  (s)  => { s.tajweedMode = !s.tajweedMode; save("quran_tajweedMode", s.tajweedMode); },
    setTajweedMode:     (s, a) => { s.tajweedMode = Boolean(a.payload); save("quran_tajweedMode", s.tajweedMode); },
    setTajweedPalette:  (s, a) => { s.tajweedPalette = a.payload; save("quran_tajweedPalette", s.tajweedPalette); },
    setTajweedCustomColor: (s, a) => {
      // a.payload = { ruleId: string, color: string }
      s.tajweedCustomColors = { ...s.tajweedCustomColors, [a.payload.ruleId]: a.payload.color };
      save("quran_tajweedCustomColors", s.tajweedCustomColors);
    },
    resetTajweedColors: (s) => {
      s.tajweedCustomColors = {};
      s.tajweedPalette = "classic";
      save("quran_tajweedCustomColors", {});
      save("quran_tajweedPalette", "classic");
    },
    toggleAnnounceNum:  (s)  => { s.announceNum = !s.announceNum; save("quran_announceNum", s.announceNum); },
    toggleSpellCheck:   (s)  => { s.spellCheck = !s.spellCheck; save("quran_spellCheck", s.spellCheck); },
    toggleShowParts:    (s)  => { s.showParts = !s.showParts; save("quran_showParts", s.showParts); },
    toggleEnableTimestamps:     (s) => { s.enableTimestamps     = !s.enableTimestamps;     save("quran_enableTimestamps",     s.enableTimestamps); },
    toggleEnableLetterByLetter: (s) => { s.enableLetterByLetter = !s.enableLetterByLetter; save("quran_enableLetterByLetter", s.enableLetterByLetter); },
    toggleEnableAnimations:     (s) => { s.enableAnimations     = !s.enableAnimations;     save("quran_enableAnimations",     s.enableAnimations); },
    toggleSubmenuAnimation:     (s) => { s.submenuAnimationEnabled = s.submenuAnimationEnabled === false; save("quran_submenuAnimationEnabled", s.submenuAnimationEnabled); },
    setSubmenuAnimationEnabled: (s, a) => { s.submenuAnimationEnabled = Boolean(a.payload); save("quran_submenuAnimationEnabled", s.submenuAnimationEnabled); },
    toggleEnableHeavyCompute:   (s) => { s.enableHeavyCompute   = !s.enableHeavyCompute;   save("quran_enableHeavyCompute",   s.enableHeavyCompute); },
    toggleFullScreenSelectedAyat: (s) => { s.fullScreenSelectedAyat = !s.fullScreenSelectedAyat; save("quran_fullScreenSelectedAyat", s.fullScreenSelectedAyat); },
    setFullScreenSelectedAyat:    (s, a) => { s.fullScreenSelectedAyat = !!a.payload; save("quran_fullScreenSelectedAyat", s.fullScreenSelectedAyat); },
    setAyatFontSize: (s, a) => {
      const v = clampAyatFontSize(a.payload, DEFAULT_AYAT_FONT_SIZE);
      s.ayatFontSize = v;
      save("quran_ayatFontSize", v);
    },
    increaseAyatFontSize: (s) => {
      const v = Math.min(MAX_AYAT_FONT_SIZE, (s.ayatFontSize || DEFAULT_AYAT_FONT_SIZE) + 2);
      s.ayatFontSize = v;
      save("quran_ayatFontSize", v);
    },
    decreaseAyatFontSize: (s) => {
      const v = Math.max(MIN_AYAT_FONT_SIZE, (s.ayatFontSize || DEFAULT_AYAT_FONT_SIZE) - 2);
      s.ayatFontSize = v;
      save("quran_ayatFontSize", v);
    },
    resetAyatFontSize: (s) => {
      const profileDefault = getUxProfile(s.uxMode)?.defaultSettings?.ayatFontSize || DEFAULT_AYAT_FONT_SIZE;
      s.ayatFontSize = profileDefault;
      save("quran_ayatFontSize", profileDefault);
    },
    setVersePresentationMode: (s, a) => {
      const modeId = resolveVersePresentationModeId(a.payload);
      s.versePresentationMode = modeId;
      s.versePresentationOverrides = {};
      save("quran_verse_presentation_mode", modeId);
      save("quran_verse_presentation_overrides", {});
    },
    setVersePresentationOverride: (s, a) => {
      const { key, value } = a.payload || {};
      if (!key) return;
      const base = s.versePresentationOverrides && typeof s.versePresentationOverrides === "object"
        ? { ...s.versePresentationOverrides }
        : {};
      if (value === null || value === undefined || value === "") {
        delete base[key];
      } else {
        base[key] = value;
      }
      const clean = normalizeVersePresentationOverrides(base);
      s.versePresentationOverrides = clean;
      save("quran_verse_presentation_overrides", clean);
    },
    resetVersePresentationOverrides: (s) => {
      s.versePresentationOverrides = {};
      save("quran_verse_presentation_overrides", {});
    },
    resetVersePresentation: (s) => {
      s.versePresentationMode = DEFAULT_VERSE_PRESENTATION_MODE;
      s.versePresentationOverrides = {};
      save("quran_verse_presentation_mode", DEFAULT_VERSE_PRESENTATION_MODE);
      save("quran_verse_presentation_overrides", {});
    },
    setPageMode: (s, a) => {
      const next = !!a.payload;
      s.pageMode = next;
      save("quran_page_mode", next);
      if (next) {
        s.hizbMode = false;
        s.quarterHizbMode = false;
        s.juzMode = false;
        s.activeHizbCoran = null;
        s.activeQuarterHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_hizb_mode", false);
        save("quran_quarter_hizb_mode", false);
        save("quran_juz_mode", false);
        s.activeHizbCoran = null;
        s.activeQuarterHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_activeHizbCoran", null);
        save("quran_activeQuarterHizbCoran", null);
        save("quran_activeJuzCoran", null);
      }
    },
    setHizbMode: (s, a) => {
      const next = !!a.payload;
      s.hizbMode = next;
      save("quran_hizb_mode", next);
      if (next) {
        s.pageMode = false;
        s.quarterHizbMode = false;
        s.juzMode = false;
        s.activePageCoran = null;
        s.activeQuarterHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_page_mode", false);
        save("quran_quarter_hizb_mode", false);
        save("quran_juz_mode", false);
        s.activePageCoran = null;
        s.activeQuarterHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_activePageCoran", null);
        save("quran_activeQuarterHizbCoran", null);
        save("quran_activeJuzCoran", null);
      }
    },
    setQuarterHizbMode: (s, a) => {
      const next = !!a.payload;
      s.quarterHizbMode = next;
      save("quran_quarter_hizb_mode", next);
      if (next) {
        s.pageMode = false;
        s.hizbMode = false;
        s.juzMode = false;
        s.activePageCoran = null;
        s.activeHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_page_mode", false);
        save("quran_hizb_mode", false);
        save("quran_juz_mode", false);
        s.activePageCoran = null;
        s.activeHizbCoran = null;
        s.activeJuzCoran = null;
        save("quran_activePageCoran", null);
        save("quran_activeHizbCoran", null);
        save("quran_activeJuzCoran", null);
      }
    },
    setJuzMode: (s, a) => {
      const next = !!a.payload;
      s.juzMode = next;
      save("quran_juz_mode", next);
      if (next) {
        s.pageMode = false;
        s.hizbMode = false;
        s.quarterHizbMode = false;
        s.activePageCoran = null;
        s.activeHizbCoran = null;
        s.activeQuarterHizbCoran = null;
        save("quran_page_mode", false);
        save("quran_hizb_mode", false);
        save("quran_quarter_hizb_mode", false);
        s.activePageCoran = null;
        s.activeHizbCoran = null;
        s.activeQuarterHizbCoran = null;
        save("quran_activePageCoran", null);
        save("quran_activeHizbCoran", null);
        save("quran_activeQuarterHizbCoran", null);
      }
    },
    setActivePageCoran: (s, a) => {
      const value = a.payload == null ? null : Math.max(1, Math.min(604, Math.trunc(Number(a.payload) || 1)));
      s.activePageCoran = value;
      save("quran_activePageCoran", value);
    },
    setActiveHizbCoran: (s, a) => {
      const value = a.payload == null ? null : Math.max(1, Math.min(60, Math.trunc(Number(a.payload) || 1)));
      s.activeHizbCoran = value;
      save("quran_activeHizbCoran", value);
    },
    setActiveQuarterHizbCoran: (s, a) => {
      const value = a.payload == null ? null : Math.max(1, Math.min(240, Math.trunc(Number(a.payload) || 1)));
      s.activeQuarterHizbCoran = value;
      save("quran_activeQuarterHizbCoran", value);
    },
    setActiveJuzCoran: (s, a) => {
      const value = a.payload == null ? null : Math.max(1, Math.min(30, Math.trunc(Number(a.payload) || 1)));
      s.activeJuzCoran = value;
      save("quran_activeJuzCoran", value);
    },
    setAutoPageFollow: (s, a) => {
      s.autoPageFollow = Boolean(a.payload);
      save("quran_autoPageFollow", s.autoPageFollow);
    },
    restorePersistentPreferencesFromCloud: (s, a) => {
      const values = a.payload && typeof a.payload === "object" ? a.payload : {};
      for (const [field, storageKey] of Object.entries(UI_PREFERENCE_STORAGE_KEYS)) {
        if (!Object.prototype.hasOwnProperty.call(values, field)) continue;
        const value = values[field];
        if (field === "uiElementPositions") {
          if (!value || typeof value !== "object" || Array.isArray(value)) continue;
          const safePositions = Object.entries(value).filter(([key, position]) =>
            typeof key === "string" && key.length <= 4096 &&
            position && typeof position === "object" && !Array.isArray(position) &&
            typeof position.selector === "string" && position.selector.length > 0 && position.selector.length <= 2048 &&
            Number.isFinite(Number(position.x)) && Number.isFinite(Number(position.y)) &&
            Math.abs(Number(position.x)) <= 4000 && Math.abs(Number(position.y)) <= 4000
          ).slice(-300);
          s[field] = Object.fromEntries(safePositions);
          save(storageKey, s[field]);
          continue;
        }
        if (typeof s[field] === "boolean" && typeof value !== "boolean") continue;
        if (typeof s[field] === "number" && !Number.isFinite(Number(value))) continue;
        if (Array.isArray(s[field]) && !Array.isArray(value)) continue;
        if (s[field] && typeof s[field] === "object" && !Array.isArray(s[field]) && (!value || typeof value !== "object" || Array.isArray(value))) continue;
        if (field === "uxMode" && !isValidUxMode(value)) continue;
        if (field === "quranReadingTier" && ![QURAN_READING_TIERS.BOOK3D, QURAN_READING_TIERS.FULLSCREEN, QURAN_READING_TIERS.LIST, QURAN_READING_TIERS.LOCKED].includes(value)) continue;
        if (field === "childQuestBannerState" && !["expanded", "compact", "closed"].includes(value)) continue;
        if (field === "activePageCoran" && value != null && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 604)) continue;
        if (field === "activeHizbCoran" && value != null && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 60)) continue;
        if (field === "activeQuarterHizbCoran" && value != null && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 240)) continue;
        if (field === "activeJuzCoran" && value != null && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 30)) continue;
        if (field === "versePresentationMode") {
          const safeMode = resolveVersePresentationModeId(value);
          s[field] = safeMode;
          save(storageKey, safeMode);
          continue;
        }
        if (field === "versePresentationOverrides") {
          const cleanOverrides = normalizeVersePresentationOverrides(value);
          s[field] = cleanOverrides;
          save(storageKey, cleanOverrides);
          continue;
        }
        s[field] = value;
        save(storageKey, value);
      }
      if (s.uxMode === "child" && (!Array.isArray(s.validatedLetters) || s.validatedLetters.length < 28)) {
        s.quranReadingTier = QURAN_READING_TIERS.LOCKED;
          save("quran_quranReadingTier", s.quranReadingTier);
        save("quran_quranReadingTier", s.quranReadingTier);
      }
    },
    toggleShowStudyRecency: (s) => {
      s.showStudyRecency = s.showStudyRecency === false;
      save("quran_show_study_recency", s.showStudyRecency);
    },
    setShowStudyRecency: (s, a) => {
      s.showStudyRecency = Boolean(a.payload);
      save("quran_show_study_recency", s.showStudyRecency);
    },
    setStudyRecencyFilter: (s, a) => {
      const valid = ["all", "toReview", "fresh", "recent", "refresh", "aging", "overdue", "never"];
      const next = valid.includes(a.payload) ? a.payload : "all";
      s.studyRecencyFilter = next;
      save("quran_study_recency_filter", next);
    },
    resetStudyRecencyFilter: (s) => {
      s.studyRecencyFilter = "all";
      save("quran_study_recency_filter", "all");
    },
    setMasteryFilterRange: (s, a) => {
      const [rawMin, rawMax] = Array.isArray(a.payload) ? a.payload : [0, 100];
      const min = Math.max(0, Math.min(100, Number(rawMin) || 0));
      const max = Math.max(min, Math.min(100, Number(rawMax) || 100));
      s.masteryFilterRange = [min, max];
      s.masteryFilterActive = (min > 0 || max < 100);
      s.masteryFilterPreset = (min === 0 && max === 100) ? "all" : "custom";
      save("quran_masteryFilterRange", [min, max]);
      save("quran_masteryFilterActive", s.masteryFilterActive);
      save("quran_masteryFilterPreset", s.masteryFilterPreset);
    },
    setMasteryFilterActive: (s, a) => {
      s.masteryFilterActive = Boolean(a.payload);
      save("quran_masteryFilterActive", s.masteryFilterActive);
    },
    setMasteryFilterPreset: (s, a) => {
      const preset = a.payload;
      s.masteryFilterPreset = preset;
      save("quran_masteryFilterPreset", preset);
      let range = [0, 100];
      let active = true;
      if (preset === "all") {
        range = [0, 100];
        active = false;
      } else if (preset === "unstarted") {
        range = [0, 0];
      } else if (preset === "toLearn") {
        range = [0, 49];
      } else if (preset === "inProgress") {
        range = [50, 79];
      } else if (preset === "mastered") {
        range = [80, 100];
      } else if (preset === "perfect") {
        range = [100, 100];
      }
      s.masteryFilterRange = range;
      s.masteryFilterActive = active;
      save("quran_masteryFilterRange", range);
      save("quran_masteryFilterActive", active);
    },
    resetMasteryFilter: (s) => {
      s.masteryFilterRange = [0, 100];
      s.masteryFilterActive = false;
      s.masteryFilterPreset = "all";
      save("quran_masteryFilterRange", [0, 100]);
      save("quran_masteryFilterActive", false);
      save("quran_masteryFilterPreset", "all");
    },
    setAyatFilterRange: (s, a) => {
      if (!a.payload) {
        s.ayatFilterRange = null;
        s.ayatFilterActive = false;
        return;
      }
      const [from, to] = a.payload;
      const min = Math.max(1, Number(from) || 1);
      const max = Math.max(min, Number(to) || min);
      s.ayatFilterRange = [min, max];
      s.ayatFilterActive = true;
    },
    resetAyatFilter: (s) => {
      s.ayatFilterRange = null;
      s.ayatFilterActive = false;
    },
    resetAllFilters: (s) => {
      s.masteryFilterRange = [0, 100];
      s.masteryFilterActive = false;
      s.masteryFilterPreset = "all";
      s.ayatFilterRange = null;
      s.ayatFilterActive = false;
      s.studyRecencyFilter = "all";
      save("quran_masteryFilterRange", [0, 100]);
      save("quran_masteryFilterActive", false);
      save("quran_masteryFilterPreset", "all");
      save("quran_study_recency_filter", "all");
    },
    setDashboardRevisionGroupBy: (s, a) => {
      s.dashboardRevisionGroupBy = a.payload;
      save("quran_dashboardRevisionGroupBy", a.payload);
    },
    toggleDashboardRevisionGroup: (s, a) => {
      const gid = a.payload;
      if (!gid) return;
      const current = s.dashboardRevisionCollapsedGroups || {};
      s.dashboardRevisionCollapsedGroups = {
        ...current,
        [gid]: !current[gid],
      };
      save("quran_dashboardRevisionCollapsedGroups", s.dashboardRevisionCollapsedGroups);
    },
    setDashboardRevisionAllGroupsCollapsed: (s, a) => {
      s.dashboardRevisionCollapsedGroups = a.payload || {};
      save("quran_dashboardRevisionCollapsedGroups", s.dashboardRevisionCollapsedGroups);
    },
    setUxMode: (s, a) => {
      const mode = isValidUxMode(a.payload) ? a.payload : "standard";
      s.uxMode = mode;
      save("quran_uxMode", mode);
      if (mode === "beginner") {
        s.ayatFontSize = 36;
        s.enableAnimations = false;
        s.showBeginnerGuides = true;
        s.fullScreenSelectedAyat = true;
        save("quran_ayatFontSize", 36);
        save("quran_enableAnimations", false);
        save("quran_showBeginnerGuides", true);
        save("quran_fullScreenSelectedAyat", true);
      } else if (mode === "child") {
        s.ayatFontSize = 40;
        s.enableAnimations = true;
        s.showBeginnerGuides = true;
        s.fullScreenSelectedAyat = true;
        save("quran_ayatFontSize", 40);
        save("quran_enableAnimations", true);
        save("quran_showBeginnerGuides", true);
        save("quran_fullScreenSelectedAyat", true);
      } else if (mode === "expert") {
        s.ayatFontSize = 28;
        s.enableAnimations = true;
        s.enableTimestamps = true;
        s.enableLetterByLetter = true;
        s.enableHeavyCompute = true;
        s.showBeginnerGuides = false;
        s.fullScreenSelectedAyat = false;
        save("quran_ayatFontSize", 28);
        save("quran_showBeginnerGuides", false);
        save("quran_fullScreenSelectedAyat", false);
      } else if (mode === "low_vision") {
        s.ayatFontSize = 48;
        s.enableAnimations = false;
        s.announceNum = true;
        s.showBeginnerGuides = false;
        s.fullScreenSelectedAyat = false;
        save("quran_ayatFontSize", 48);
        save("quran_enableAnimations", false);
        save("quran_announceNum", true);
        save("quran_showBeginnerGuides", false);
        save("quran_fullScreenSelectedAyat", false);
      } else if (mode === "standard") {
        s.ayatFontSize = DEFAULT_AYAT_FONT_SIZE;
        s.showBeginnerGuides = false;
        s.fullScreenSelectedAyat = false;
        save("quran_ayatFontSize", DEFAULT_AYAT_FONT_SIZE);
        save("quran_showBeginnerGuides", false);
        save("quran_fullScreenSelectedAyat", false);
      }
      const unlocked =
        mode !== "child" ||
        (Array.isArray(s.validatedLetters) && s.validatedLetters.length >= 28);
      s.quranReadingTier = resolveInitialQuranReadingTier({
        uxMode: mode,
        isQuranUnlocked: unlocked,
        allow3D: true,
      });
      save("quran_quranReadingTier", s.quranReadingTier);
    },
    setShowUxModeModal: (s, a) => {
      s.showUxModeModal = Boolean(a.payload);
    },
    toggleShowUxModeModal: (s) => {
      s.showUxModeModal = !s.showUxModeModal;
    },
    setShowBeginnerGuides: (s, a) => {
      s.showBeginnerGuides = Boolean(a.payload);
      save("quran_showBeginnerGuides", s.showBeginnerGuides);
    },
    toggleBeginnerGuides: (s) => {
      s.showBeginnerGuides = !s.showBeginnerGuides;
      save("quran_showBeginnerGuides", s.showBeginnerGuides);
    },
    setShowUxWizard: (s, a) => {
      s.showUxWizard = Boolean(a.payload);
      if (a.payload) s.uxWizardStep = 0;
    },
    toggleShowUxWizard: (s) => {
      s.showUxWizard = !s.showUxWizard;
      if (s.showUxWizard) s.uxWizardStep = 0;
    },
    setUxWizardStep: (s, a) => {
      s.uxWizardStep = Math.max(0, Number(a.payload) || 0);
    },
    validateLetter: (s, a) => {
      const letter = String(a.payload || "").trim();
      if (!letter) return;
      if (!Array.isArray(s.validatedLetters)) s.validatedLetters = [];
      if (!s.validatedLetters.includes(letter)) {
        s.validatedLetters.push(letter);
        save("quran_validatedLetters", s.validatedLetters);
        if (s.validatedLetters.length >= 28 && s.uxMode === "child") {
          s.showChildCelebrationModal = true;
          s.quranReadingTier = QURAN_READING_TIERS.BOOK3D;
        save("quran_quranReadingTier", s.quranReadingTier);
        }
      }
    },
    unvalidateLetter: (s, a) => {
      const letter = String(a.payload || "").trim();
      if (!Array.isArray(s.validatedLetters)) return;
      s.validatedLetters = s.validatedLetters.filter((l) => l !== letter);
      save("quran_validatedLetters", s.validatedLetters);
      if (s.validatedLetters.length < 28 && s.uxMode === "child") {
        s.quranReadingTier = QURAN_READING_TIERS.LOCKED;
          save("quran_quranReadingTier", s.quranReadingTier);
      }
    },
    toggleValidateLetter: (s, a) => {
      const letter = String(a.payload || "").trim();
      if (!letter) return;
      if (!Array.isArray(s.validatedLetters)) s.validatedLetters = [];
      if (s.validatedLetters.includes(letter)) {
        s.validatedLetters = s.validatedLetters.filter((l) => l !== letter);
        if (s.validatedLetters.length < 28 && s.uxMode === "child") {
          s.quranReadingTier = QURAN_READING_TIERS.LOCKED;
          save("quran_quranReadingTier", s.quranReadingTier);
        }
      } else {
        s.validatedLetters.push(letter);
        if (s.validatedLetters.length >= 28 && s.uxMode === "child") {
          s.showChildCelebrationModal = true;
          s.quranReadingTier = QURAN_READING_TIERS.BOOK3D;
        save("quran_quranReadingTier", s.quranReadingTier);
        }
      }
      save("quran_validatedLetters", s.validatedLetters);
    },
    validateAllLetters: (s) => {
      const allLetters = [
        "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي", "ا"
      ];
      s.validatedLetters = allLetters;
      save("quran_validatedLetters", s.validatedLetters);
      if (s.uxMode === "child") {
        s.showChildCelebrationModal = true;
        s.quranReadingTier = QURAN_READING_TIERS.BOOK3D;
        save("quran_quranReadingTier", s.quranReadingTier);
      }
    },
    resetValidatedLetters: (s) => {
      s.validatedLetters = [];
      save("quran_validatedLetters", []);
      if (s.uxMode === "child") {
        s.quranReadingTier = QURAN_READING_TIERS.LOCKED;
          save("quran_quranReadingTier", s.quranReadingTier);
      }
    },
    setChildWizardSeen: (s, a) => {
      s.childWizardSeen = Boolean(a.payload);
      save("quran_child_wizard_seen", s.childWizardSeen);
    },
    setShowChildCelebrationModal: (s, a) => {
      s.showChildCelebrationModal = Boolean(a.payload);
    },
    setVoiceCompressionPreset: (s, a) => {
      const preset = ["compact", "balanced", "high"].includes(a.payload) ? a.payload : "balanced";
      s.voiceCompressionPreset = preset;
      save("quran_voiceCompressionPreset", preset);
    },
    setStoragePersisted: (s, a) => {
      s.storagePersisted = Boolean(a.payload);
    },
    setSimilarLettersFilter: (s, a) => {
      const val = ["all", "same", "nearby"].includes(a.payload) ? a.payload : "all";
      s.similarLettersFilter = val;
      save("quran_similarLettersFilter", val);
    },
    setChildQuestBannerState: (s, a) => {
      const val = ["expanded", "compact", "closed"].includes(a.payload) ? a.payload : "expanded";
      s.childQuestBannerState = val;
      save("quran_childQuestBannerState", val);
    },
    toggleChildQuestBannerCompact: (s) => {
      const next = s.childQuestBannerState === "compact" ? "expanded" : "compact";
      s.childQuestBannerState = next;
      save("quran_childQuestBannerState", next);
    },
    closeChildQuestBanner: (s) => {
      s.childQuestBannerState = "closed";
      save("quran_childQuestBannerState", "closed");
    },
    reopenChildQuestBanner: (s) => {
      s.childQuestBannerState = "expanded";
      save("quran_childQuestBannerState", "expanded");
    },
    setCompactMode: (s, a) => {
      s.compactMode = Boolean(a.payload);
      save("quran_compactMode", s.compactMode);
    },
    toggleCompactMode: (s) => {
      s.compactMode = !s.compactMode;
      save("quran_compactMode", s.compactMode);
    },
    setUiElementVisibility: (s, a) => {
      const { id, visible } = a.payload || {};
      if (!id) return;
      if (!s.uiElementsVisibility) s.uiElementsVisibility = { ...getDefaultUiVisibility() };
      s.uiElementsVisibility[id] = Boolean(visible);
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    toggleUiElementVisibility: (s, a) => {
      const id = a.payload;
      if (!id) return;
      if (!s.uiElementsVisibility) s.uiElementsVisibility = { ...getDefaultUiVisibility() };
      s.uiElementsVisibility[id] = s.uiElementsVisibility[id] === false;
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    setCategoryUiVisibility: (s, a) => {
      const { categoryId, category, visible } = a.payload || {};
      const targetCat = categoryId || category;
      if (!targetCat) return;
      s.uiElementsVisibility = setCategoryVisibility(s.uiElementsVisibility, targetCat, visible);
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    setAllUiElementsVisibility: (s, a) => {
      s.uiElementsVisibility = setAllElementsVisibility(Boolean(a.payload));
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    applyUiVisibilityPreset: (s, a) => {
      const presetId = a.payload || "all";
      s.uiElementsVisibility = applyPreset(presetId);
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    resetUiElementsVisibility: (s) => {
      s.uiElementsVisibility = { ...getDefaultUiVisibility() };
      save("quran_uiElementsVisibility", s.uiElementsVisibility);
    },
    setUiElementPosition: (s, a) => {
      const payload = a.payload || {};
      const { key, selector, x, y, updatedAt, remove } = payload;
      if (typeof key !== "string" || !key || key.length > 4096) return;
      const next = { ...(s.uiElementPositions || {}) };
      if (remove) {
        delete next[key];
      } else {
        const posX = Number(x);
        const posY = Number(y);
        if (typeof selector !== "string" || !selector || selector.length > 2048) return;
        if (!Number.isFinite(posX) || !Number.isFinite(posY) || Math.abs(posX) > 4000 || Math.abs(posY) > 4000) return;
        next[key] = {
          selector,
          x: Math.round(posX * 100) / 100,
          y: Math.round(posY * 100) / 100,
          updatedAt: typeof updatedAt === "string" ? updatedAt : new Date().toISOString(),
        };
      }
      const limited = Object.entries(next)
        .sort((a, b) => String(b[1]?.updatedAt || "").localeCompare(String(a[1]?.updatedAt || "")))
        .slice(0, 300);
      s.uiElementPositions = Object.fromEntries(limited);
      save("quran_uiElementPositions", s.uiElementPositions);
    },
    setShowUiVisibilityModal: (s, a) => {
      s.showUiVisibilityModal = Boolean(a.payload);
    },
    toggleShowUiVisibilityModal: (s) => {
      s.showUiVisibilityModal = !s.showUiVisibilityModal;
    },
    setUiEditMode: (s, a) => {
      s.uiEditMode = Boolean(a.payload);
    },
    toggleUiEditMode: (s) => {
      s.uiEditMode = !s.uiEditMode;
    },
    setQuranReadingTier: (s, a) => {
      const valid = [
        QURAN_READING_TIERS.BOOK3D,
        QURAN_READING_TIERS.FULLSCREEN,
        QURAN_READING_TIERS.LIST,
        QURAN_READING_TIERS.LOCKED,
      ];
      s.quranReadingTier = valid.includes(a.payload) ? a.payload : QURAN_READING_TIERS.LIST;
      save("quran_quranReadingTier", s.quranReadingTier);
    },
    stepDownQuranReadingTier: (s) => {
      const next = resolveStepDownQuranTier({
        currentTier: s.quranReadingTier,
        uxMode: s.uxMode,
      });
      s.quranReadingTier = next;
      save("quran_quranReadingTier", next);
      if (next === QURAN_READING_TIERS.FULLSCREEN) {
        s.fullScreenSelectedAyat = true;
        save("quran_fullScreenSelectedAyat", true);
      } else if (next === QURAN_READING_TIERS.LIST) {
        s.fullScreenSelectedAyat = false;
        save("quran_fullScreenSelectedAyat", false);
      }
    },
    resetQuranPriorityTier: (s) => {
      const unlocked =
        s.uxMode !== "child" ||
        (Array.isArray(s.validatedLetters) && s.validatedLetters.length >= 28);
      s.quranReadingTier = resolveInitialQuranReadingTier({
        uxMode: s.uxMode,
        isQuranUnlocked: unlocked,
        allow3D: true,
      });
      save("quran_quranReadingTier", s.quranReadingTier);
      if (isPriority3DProfile(s.uxMode)) {
        s.fullScreenSelectedAyat = true;
        save("quran_fullScreenSelectedAyat", true);
      }
    },
    setGlowIntensity: (s, a) => {
      const raw = Number(a.payload);
      const next = Number.isFinite(raw) ? Math.max(0, Math.min(20, Math.round(raw * 20) / 20)) : 1.0;
      s.glowIntensity = next;
      save("quran_glowIntensity", next);
    },
    resetGlowIntensity: (s) => {
      s.glowIntensity = 1.0;
      save("quran_glowIntensity", 1.0);
    },
  },
  extraReducers: (builder) => {
    builder.addCase("quran/setSelectedSurah", (s) => {
      s.ayatFilterRange = null;
      s.ayatFilterActive = false;
    });
  },
});

// ─── Slice : sourates & ayats ─────────────────────────────────────────────────
const quranSlice = createSlice({
  name: "quran",
  initialState: {
    surahs:        [],
    selectedSurah: null,
    lastSelectedSurah: load("quran_lastSelectedSurah", null),
    ayats:         [],
    loadingSurahs: true,
    loadingAyats:  false,
    search:        "",
    openAyatNum:   null,
    openCrossAyatKey: null,
    submenuMode:   "lecture",  // "lecture" | "apprentissage" | "collections"
    lastAyatBySurah: load("quran_lastAyatBySurah", {}), // surahNum → ayatIdx
    crossSurahAyatsBySurah: {}, // { [surahNum]: ayahs[] } for cross-surah Hizb rendering
    loadingCrossHizb: false,
  },
  reducers: {
    setSurahs:        (s, a) => { s.surahs        = a.payload; s.loadingSurahs = false; },
    setSelectedSurah: (s, a) => {
      const prevNum = s.selectedSurah?.number ?? null;
      const nextNum = a.payload?.number ?? null;
      s.selectedSurah = a.payload;
      if (a.payload?.number != null) {
        s.lastSelectedSurah = Number(a.payload.number);
        save("quran_lastSelectedSurah", s.lastSelectedSurah);
      }
      s.openAyatNum = null;
      s.openCrossAyatKey = null;
      s.submenuMode = "lecture";
      if (prevNum !== nextNum) {
        s.ayats = [];
      }
    },
    setAyats:         (s, a) => { s.ayats         = a.payload; },
    setLoadingAyats:  (s, a) => { s.loadingAyats  = a.payload; },
    setSearch:        (s, a) => { s.search        = a.payload; },
    setOpenAyatNum:   (s, a) => { s.openAyatNum   = a.payload; if (a.payload != null) s.openCrossAyatKey = null; },
    setOpenCrossAyatKey: (s, a) => { s.openCrossAyatKey = a.payload; if (a.payload != null) s.openAyatNum = null; },
    setSubmenuMode:   (s, a) => { s.submenuMode   = a.payload; },
    setLastAyatForSurah: (s, a) => {
      const { surahNum, ayatNum } = a.payload || {};
      if (surahNum != null && ayatNum != null) {
        if (s.lastAyatBySurah[surahNum] === ayatNum) return;
        s.lastAyatBySurah = { ...s.lastAyatBySurah, [surahNum]: ayatNum };
        save("quran_lastAyatBySurah", s.lastAyatBySurah);
      }
    },
    setLastAyat: (s, a) => {
      const { surahNum, ayatNum } = a.payload || {};
      if (surahNum != null && ayatNum != null) {
        if (s.lastAyatBySurah[surahNum] === ayatNum) return;
        s.lastAyatBySurah = { ...s.lastAyatBySurah, [surahNum]: ayatNum };
        save("quran_lastAyatBySurah", s.lastAyatBySurah);
      }
    },
    restoreLastAyatFromCloud: (s, a) => { s.lastAyatBySurah = a.payload; },
    restoreLastSelectedSurahFromCloud: (s, a) => {
      const surahNum = Number(a.payload);
      if (Number.isInteger(surahNum) && surahNum >= 1 && surahNum <= 114) {
        s.lastSelectedSurah = surahNum;
        save("quran_lastSelectedSurah", surahNum);
      }
    },
    setCrossSurahAyats: (s, a) => {
      const { surahNum, ayahs } = a.payload || {};
      if (surahNum && Array.isArray(ayahs)) {
        s.crossSurahAyatsBySurah = { ...s.crossSurahAyatsBySurah, [surahNum]: ayahs };
      }
    },
    setCrossSurahAyatsBatch: (s, a) => {
      if (a.payload && typeof a.payload === "object") {
        s.crossSurahAyatsBySurah = { ...s.crossSurahAyatsBySurah, ...a.payload };
      }
    },
    setLoadingCrossHizb: (s, a) => { s.loadingCrossHizb = !!a.payload; },
  },
});

// ─── Slice : lecteur audio principal ─────────────────────────────────────────
const playerSlice = createSlice({
  name: "player",
  initialState: {
    isMainPlaying:  false,
    mainAyatIdx:    0,
    playingAyatNum: null,
    mainCurrentMs:  0,
    timestampsMap:  {},
    // Loop
    loopActive:     false,
    loopStart:      0,
    loopEnd:        0,
    loopMax:        0,
    loopCount:      0,
    loopStartInput: "1",
    loopEndInput:   "1",
    loopBySurah:    load("quran_loopBySurah", {}),
    // Part audio
    playingPart:    null,   // { ayatNum, partId } | null
    partCurrentMs:  0,
    localPlaying:   null,
    // Audio silence / masking for revision (requires word timestamps)
    silenceWordsToRevise: load("quran_silenceWordsToRevise", false),
    silenceMode:          load("quran_silenceMode", "mute"), // "mute" | "skip"
    customSilencedWordsMap: load("quran_customSilencedWordsMap", {}), // { [surahNum:ayatNum]: [wordIndex, ...] }
    audioQuizMode: load("quran_audioQuizMode", "off"), // "off" | "selected" | "random"
    audioQuizSelectedWordsMap: load("quran_audioQuizSelectedWordsMap", {}), // { [surahNum:ayatNum]: [wordIndex, ...] }
    audioQuizRandomWordCount: load("quran_audioQuizRandomWordCount", 3),
    audioQuizRandomSeed: load("quran_audioQuizRandomSeed", 1),
    // Tajweed Audio Coach (pause & voice announcement before tajweed rules)
    tajweedCoachEnabled: load("quran_tajweedCoachEnabled", false),
    tajweedCoachLang: load("quran_tajweedCoachLang", "fr"), // "fr" | "ar" | "both"
    tajweedCoachAutoResume: load("quran_tajweedCoachAutoResume", true),
    tajweedCoachDelay: load("quran_tajweedCoachDelay", 1.5),
    tajweedCoachSound: load("quran_tajweedCoachSound", true),
    tajweedCoachRulesEnabled: load("quran_tajweedCoachRulesEnabled", {
      qalqala: true,
      iqlab: true,
      ikhfa: true,
      izhar: true,
      idgham: true,
      ghunnah: true,
      madd: true
    }),
    // Audio playback speed (0.5x – 2.0x)
    playbackRate: clampPlaybackRate(load("quran_playbackRate", DEFAULT_PLAYBACK_RATE)),
  },
  reducers: {
    setIsMainPlaying:  (s, a) => { s.isMainPlaying  = a.payload; },
    setMainAyatIdx:    (s, a) => { s.mainAyatIdx    = a.payload; },
    setPlayingAyatNum: (s, a) => { s.playingAyatNum = a.payload; },
    setMainCurrentMs:  (s, a) => { s.mainCurrentMs  = a.payload; },
    setTimestampsMap:  (s, a) => { s.timestampsMap  = a.payload; },
    updateTimestamp:   (s, a) => { s.timestampsMap  = { ...s.timestampsMap, ...a.payload }; },
    // Loop
    setLoopActive:     (s, a) => { s.loopActive     = a.payload; },
    setLoopStart:      (s, a) => { s.loopStart      = a.payload; },
    setLoopEnd:        (s, a) => { s.loopEnd        = a.payload; },
    setLoopMax:        (s, a) => { s.loopMax        = a.payload; },
    setLoopCount:      (s, a) => { s.loopCount      = a.payload; },
    setLoopStartInput: (s, a) => { s.loopStartInput = a.payload; },
    setLoopEndInput:   (s, a) => { s.loopEndInput   = a.payload; },
    resetLoop:         (s)    => { s.loopActive = false; s.loopCount = 0; },
    saveLoopForSurah:  (s, a) => {
      const { surahNum, ...data } = a.payload;
      s.loopBySurah = { ...s.loopBySurah, [surahNum]: data };
      save("quran_loopBySurah", s.loopBySurah);
    },
    // Part audio
    setPlayingPart:    (s, a) => { s.playingPart    = a.payload; },
    setPartCurrentMs:  (s, a) => { s.partCurrentMs  = a.payload; },
    setLocalPlaying:   (s, a) => { s.localPlaying   = a.payload; },
    restoreLoopBySurahFromCloud: (s, a) => { s.loopBySurah = a.payload; },
    // Silence / Revision audio reducers
    setSilenceWordsToRevise: (s, a) => {
      s.silenceWordsToRevise = Boolean(a.payload);
      save("quran_silenceWordsToRevise", s.silenceWordsToRevise);
    },
    setSilenceMode: (s, a) => {
      const mode = a.payload === "skip" ? "skip" : "mute";
      s.silenceMode = mode;
      save("quran_silenceMode", mode);
    },
    toggleCustomSilencedWord: (s, a) => {
      const { key, wordIndex } = a.payload || {};
      if (!key || typeof wordIndex !== "number") return;
      const current = s.customSilencedWordsMap[key] || [];
      const next = current.includes(wordIndex)
        ? current.filter(i => i !== wordIndex)
        : [...current, wordIndex].sort((x, y) => x - y);
      s.customSilencedWordsMap = { ...s.customSilencedWordsMap, [key]: next };
      save("quran_customSilencedWordsMap", s.customSilencedWordsMap);
    },
    setCustomSilencedWords: (s, a) => {
      const { key, wordIndices } = a.payload || {};
      if (!key) return;
      s.customSilencedWordsMap = {
        ...s.customSilencedWordsMap,
        [key]: Array.isArray(wordIndices) ? [...wordIndices].sort((x, y) => x - y) : []
      };
      save("quran_customSilencedWordsMap", s.customSilencedWordsMap);
    },
    clearCustomSilencedWords: (s, a) => {
      const key = a.payload;
      if (!key) {
        s.customSilencedWordsMap = {};
      } else {
        const copy = { ...s.customSilencedWordsMap };
        delete copy[key];
        s.customSilencedWordsMap = copy;
      }
      save("quran_customSilencedWordsMap", s.customSilencedWordsMap);
    },
    setAudioQuizMode: (s, a) => {
      const mode = ["off", "selected", "random"].includes(a.payload) ? a.payload : "off";
      s.audioQuizMode = mode;
      save("quran_audioQuizMode", mode);
    },
    toggleAudioQuizSelectedWord: (s, a) => {
      const { key, wordIndex } = a.payload || {};
      if (!key || !Number.isInteger(wordIndex) || wordIndex < 0) return;
      const current = s.audioQuizSelectedWordsMap[key] || [];
      const next = current.includes(wordIndex)
        ? current.filter((index) => index !== wordIndex)
        : [...current, wordIndex].sort((left, right) => left - right);
      s.audioQuizSelectedWordsMap = { ...s.audioQuizSelectedWordsMap, [key]: next };
      save("quran_audioQuizSelectedWordsMap", s.audioQuizSelectedWordsMap);
    },
    clearAudioQuizSelectedWords: (s, a) => {
      const key = a.payload;
      if (!key) s.audioQuizSelectedWordsMap = {};
      else {
        const copy = { ...s.audioQuizSelectedWordsMap };
        delete copy[key];
        s.audioQuizSelectedWordsMap = copy;
      }
      save("quran_audioQuizSelectedWordsMap", s.audioQuizSelectedWordsMap);
    },
    setAudioQuizRandomWordCount: (s, a) => {
      const count = Number(a.payload);
      if (!Number.isFinite(count)) return;
      s.audioQuizRandomWordCount = Math.min(20, Math.max(1, Math.round(count)));
      save("quran_audioQuizRandomWordCount", s.audioQuizRandomWordCount);
    },
    rerollAudioQuiz: (s) => {
      s.audioQuizRandomSeed = (Number(s.audioQuizRandomSeed) || 0) + 1;
      save("quran_audioQuizRandomSeed", s.audioQuizRandomSeed);
    },
    restorePersistentPreferencesFromCloud: (s, a) => {
      const values = a.payload && typeof a.payload === "object" ? a.payload : {};
      for (const [field, storageKey] of Object.entries(PLAYER_PREFERENCE_STORAGE_KEYS)) {
        if (!Object.prototype.hasOwnProperty.call(values, field)) continue;
        const value = values[field];
        if (field === "silenceMode" && !["mute", "skip"].includes(value)) continue;
        if (field === "audioQuizMode" && !["off", "selected", "random"].includes(value)) continue;
        if (field === "audioQuizRandomWordCount" && (!Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > 20)) continue;
        if (field === "audioQuizRandomSeed" && (!Number.isFinite(Number(value)) || Number(value) < 0)) continue;
        if (field === "playbackRate" && (!Number.isFinite(Number(value)) || Number(value) < 0.5 || Number(value) > 2)) continue;
        if (["customSilencedWordsMap", "audioQuizSelectedWordsMap", "tajweedCoachRulesEnabled"].includes(field) && (!value || typeof value !== "object" || Array.isArray(value))) continue;
        if (typeof s[field] === "boolean" && typeof value !== "boolean") continue;
        s[field] = value;
        save(storageKey, value);
      }
    },
    setTajweedCoachEnabled: (s, a) => {
      s.tajweedCoachEnabled = Boolean(a.payload);
      save("quran_tajweedCoachEnabled", s.tajweedCoachEnabled);
    },
    setTajweedCoachLang: (s, a) => {
      s.tajweedCoachLang = a.payload;
      save("quran_tajweedCoachLang", s.tajweedCoachLang);
    },
    setTajweedCoachAutoResume: (s, a) => {
      s.tajweedCoachAutoResume = Boolean(a.payload);
      save("quran_tajweedCoachAutoResume", s.tajweedCoachAutoResume);
    },
    setTajweedCoachDelay: (s, a) => {
      s.tajweedCoachDelay = Number(a.payload);
      save("quran_tajweedCoachDelay", s.tajweedCoachDelay);
    },
    setTajweedCoachSound: (s, a) => {
      s.tajweedCoachSound = Boolean(a.payload);
      save("quran_tajweedCoachSound", s.tajweedCoachSound);
    },
    toggleTajweedCoachRule: (s, a) => {
      const ruleKey = a.payload;
      if (!ruleKey) return;
      const current = s.tajweedCoachRulesEnabled?.[ruleKey] ?? true;
      s.tajweedCoachRulesEnabled = {
        ...(s.tajweedCoachRulesEnabled || {}),
        [ruleKey]: !current
      };
      save("quran_tajweedCoachRulesEnabled", s.tajweedCoachRulesEnabled);
    },
    setPlaybackRate: (s, a) => {
      const next = clampPlaybackRate(a.payload);
      s.playbackRate = next;
      save("quran_playbackRate", next);
    },
    cyclePlaybackRate: (s) => {
      const next = getNextPlaybackRate(s.playbackRate);
      s.playbackRate = next;
      save("quran_playbackRate", next);
    },
    resetPlaybackRate: (s) => {
      s.playbackRate = DEFAULT_PLAYBACK_RATE;
      save("quran_playbackRate", DEFAULT_PLAYBACK_RATE);
    },
  },
});

// ─── Slice : apprentissage (learnData) ───────────────────────────────────────
const learnSlice = createSlice({
  name: "learn",
  initialState: {
    data: load("quran_learnData", {}),
    // Part selection UI
    partSelectAyat:  null,
    partSelectStep:  null,
    partSelectStart: null,
  },
  reducers: {
    setLearnEntry: (s, a) => {
      // a.payload = { key: "surahNum:ayatNum", value: {...} }
      const prev = s.data[a.payload.key] || {};
      const nextVal = a.payload.value || {};
      const now  = new Date().toISOString();

      // Track read dates history & milestones
      const prevReadDates = Array.isArray(prev.readDates) ? prev.readDates : [];
      const readCountIncreased = (nextVal.readCount || 0) > (prev.readCount || 0);
      const readDates = readCountIncreased ? [...prevReadDates.slice(-49), now] : (nextVal.readDates || prevReadDates);
      // Only create timestamps when this reducer observes the corresponding transition.
      // Existing records without historical dates remain intentionally undated.
      const hadPreviousReads = (Number(prev.readCount) || 0) > 0;
      const firstReadAt = prev.firstReadAt || nextVal.firstReadAt || (!hadPreviousReads && readCountIncreased ? now : undefined);
      const lastReadAt = readCountIncreased ? now : (nextVal.lastReadAt || prev.lastReadAt);

      // Track learning milestones (first vs last)
      const justLearned = nextVal.learned && !prev.learned;
      const firstLearnedAt = prev.firstLearnedAt || nextVal.firstLearnedAt || (justLearned ? now : undefined);
      const lastLearnedAt = justLearned ? now : (nextVal.lastLearnedAt || prev.lastLearnedAt);
      const learnedAt = justLearned ? now : (nextVal.learnedAt || prev.learnedAt);

      // Track part cut milestones
      const prevPartsCount = (prev.parts || []).length;
      const nextPartsCount = (nextVal.parts || []).length;
      const partsIncreased = nextPartsCount > prevPartsCount;
      const firstCutAt = prev.firstCutAt || nextVal.firstCutAt || (prevPartsCount === 0 && nextPartsCount > 0 ? now : undefined);
      const lastCutAt = partsIncreased ? now : (nextVal.lastCutAt || prev.lastCutAt);

      // Track words learned milestones
      const prevWCount = Object.keys(prev.wordsLearned || {}).filter(k => prev.wordsLearned[k]).length;
      const nextWCount = Object.keys(nextVal.wordsLearned || {}).filter(k => nextVal.wordsLearned[k]).length;
      const wordsIncreased = nextWCount > prevWCount;
      const firstWordLearnedAt = prev.firstWordLearnedAt || nextVal.firstWordLearnedAt || (prevWCount === 0 && nextWCount > 0 ? now : undefined);
      const lastWordLearnedAt = wordsIncreased ? now : (nextVal.lastWordLearnedAt || prev.lastWordLearnedAt);

      // Track toRevise milestones
      const justToRevise = !prev.toRevise && !!nextVal.toRevise;
      const firstRevisedAt = prev.firstRevisedAt || nextVal.firstRevisedAt || (justToRevise ? now : undefined);
      const lastRevisedAt = justToRevise ? now : (nextVal.lastRevisedAt || prev.lastRevisedAt);

      // Track recitation, writing & memorization attempts increases
      const recitIncreased = (nextVal.recitAttempts?.length || 0) > (prev.recitAttempts?.length || 0);
      const writeIncreased = (nextVal.writingAttempts?.length || 0) > (prev.writingAttempts?.length || 0);
      const memIncreased = (nextVal.memScores?.length || 0) > (prev.memScores?.length || 0);
      const studyActivityOccurred =
        readCountIncreased ||
        justLearned ||
        partsIncreased ||
        wordsIncreased ||
        justToRevise ||
        recitIncreased ||
        writeIncreased ||
        memIncreased;

      const resolvedPrevStudy = resolveAyatStudyInfo({
        ...nextVal,
        lastReadAt,
        lastLearnedAt,
        lastCutAt,
        lastWordLearnedAt,
        lastRevisedAt,
      }).lastStudiedAt;
      const lastStudiedAt = studyActivityOccurred
        ? now
        : (nextVal.lastStudiedAt || prev.lastStudiedAt || resolvedPrevStudy || undefined);

      const value = stripUndefinedDeep({
        ...nextVal,
        updatedAt: now,
        createdAt: prev.createdAt || now,
        learnedAt,
        firstLearnedAt,
        lastLearnedAt,
        readDates,
        firstReadAt,
        lastReadAt,
        firstCutAt,
        lastCutAt,
        firstWordLearnedAt,
        lastWordLearnedAt,
        firstRevisedAt,
        lastRevisedAt,
        lastStudiedAt,
      });
      s.data = { ...s.data, [a.payload.key]: value };
      save("quran_learnData", s.data);
    },
    setPartSelectAyat:  (s, a) => { s.partSelectAyat  = a.payload; },
    setPartSelectStep:  (s, a) => { s.partSelectStep  = a.payload; },
    setPartSelectStart: (s, a) => { s.partSelectStart = a.payload; },
    clearPartSelect:    (s)    => { s.partSelectAyat = null; s.partSelectStep = null; s.partSelectStart = null; },
    restoreFromCloud:   (s, a) => { s.data = a.payload; },
  },
});

// ─── Slice : collections d'ayats ─────────────────────────────────────────────
const collectionsSlice = createSlice({
  name: "collections",
  initialState: {
    list:      load("quran_collections", []),
    collModal: null,  // { surahNum, surahEn, ayatNum, text, number } | null
  },
  reducers: {
    createCollection: (s, a) => {
      // a.payload = name string OR { name, color }
      const rawName = typeof a.payload === "string" ? a.payload : a.payload?.name;
      const color = typeof a.payload === "object" && /^#[0-9a-f]{6}$/i.test(a.payload?.color) ? a.payload.color : null;
      if (!rawName?.trim()) return;
      const now = new Date().toISOString();
      const entry = { id: Date.now(), name: rawName.trim(), ayats: [], createdAt: now, updatedAt: now };
      if (color) entry.color = color;
      s.list = [...s.list, entry];
      save("quran_collections", s.list);
    },
    updateCollection: (s, a) => {
      // a.payload = { id, name?, color? }
      const { id, name, color } = a.payload || {};
      const now = new Date().toISOString();
      s.list = s.list.map(c => {
        if (c.id !== id) return c;
        const next = { ...c, updatedAt: now };
        if (typeof name === "string" && name.trim()) next.name = name.trim();
        if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) next.color = color;
        return next;
      });
      save("quran_collections", s.list);
    },
    deleteCollection: (s, a) => {
      // a.payload = id
      const targetId = a.payload;
      s.list = s.list.filter(c => c.id !== targetId);
      save("quran_collections", s.list);
      recordLocalTombstone(TOMBSTONE_SCOPES.COLLECTIONS, String(targetId));
    },
    toggleAyatInCollection: (s, a) => {
      // a.payload = { collId, ayatEntry }
      const { collId, ayatEntry } = a.payload;
      const key = `${ayatEntry.surahNum}:${ayatEntry.ayatNum}`;
      const now = new Date().toISOString();
      const deviceId = typeof window !== "undefined" ? (window.localStorage?.getItem("quran_device_id") || "local") : "local";
      s.list = s.list.map(c => {
        if (c.id !== collId) return c;
        const exists = c.ayats.some(item => `${item.surahNum}:${item.ayatNum}` === key);
        if (exists) {
          const prevTs = c.ayatTombstones || {};
          const existingTs = prevTs[key];
          const version = existingTs ? (Number(existingTs.version) || 1) + 1 : 1;
          recordLocalTombstone(TOMBSTONE_SCOPES.COLLECTION_AYATS, `${collId}:${key}`, { deletedAt: now });
          return {
            ...c,
            updatedAt: now,
            ayats: c.ayats.filter(item => `${item.surahNum}:${item.ayatNum}` !== key),
            ayatTombstones: {
              ...prevTs,
              [key]: { id: key, deletedAt: now, deletedBy: deviceId, version },
            },
          };
        }
        return {
          ...c,
          updatedAt: now,
          ayats: [...c.ayats, { ...ayatEntry, updatedAt: ayatEntry.updatedAt || now }],
        };
      });
      save("quran_collections", s.list);
    },
    createCollectionWithAyat: (s, a) => {
      // a.payload = { name, ayatEntry, color? }
      const { name, ayatEntry, color } = a.payload;
      if (!name?.trim()) return;
      const now = new Date().toISOString();
      const entry = { id: Date.now(), name: name.trim(), ayats: [ayatEntry], createdAt: now, updatedAt: now };
      if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) entry.color = color;
      s.list = [...s.list, entry];
      save("quran_collections", s.list);
    },
    createCollectionWithMultipleAyats: (s, a) => {
      // a.payload = { name, ayats, color? }
      const { name, ayats, color } = a.payload || {};
      if (!name?.trim() || !Array.isArray(ayats) || ayats.length === 0) return;
      const now = new Date().toISOString();
      const entry = {
        id: Date.now(),
        name: name.trim(),
        ayats,
        createdAt: now,
        updatedAt: now,
      };
      if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) entry.color = color;
      s.list = [...s.list, entry];
      save("quran_collections", s.list);
    },
    setCollModal: (s, a) => { s.collModal = a.payload; },
    restoreFromCloud: (s, a) => { s.list = a.payload; },
  },
});

// ─── Slice : voix ─────────────────────────────────────────────────────────────
const voiceSlice = createSlice({
  name: "voice",
  initialState: {
    listening:      false,
    voiceToast:     null,   // { text, type } | null
    showVoiceInput: false,
    voiceInputText: "",
  },
  reducers: {
    setListening:      (s, a) => { s.listening      = a.payload; },
    setVoiceToast:     (s, a) => { s.voiceToast     = a.payload; },
    clearVoiceToast:   (s)    => { s.voiceToast     = null; },
    setShowVoiceInput: (s, a) => { s.showVoiceInput = a.payload; },
    setVoiceInputText: (s, a) => { s.voiceInputText = a.payload; },
  },
});

// ─── Slice : objectifs & activité quotidienne ────────────────────────────────
const goalsSlice = createSlice({
  name: "goals",
  initialState: {
    // Objectifs configurables
    dailyAyats:   load("quran_goal_dailyAyats",   3),   // nb ayats à lire/jour
    dailyParts:   load("quran_goal_dailyParts",   1),   // nb parties à apprendre/jour
    weeklyAyats:  load("quran_goal_weeklyAyats",  20),  // nb ayats/semaine
    targetSurah:  load("quran_goal_targetSurah",  null),// sourate cible
    targetDate:   load("quran_goal_targetDate",   null),// date limite ISO string
    // Activité journalière — clé = "YYYY-MM-DD", valeur = { ayatsRead, partsLearned, ayatsLearned }
    activity:     load("quran_activity",          {}),
  },
  reducers: {
    setGoal: (s, a) => {
      // a.payload = { key, value }  key ∈ dailyAyats | dailyParts | weeklyAyats | targetSurah | targetDate
      s[a.payload.key] = a.payload.value;
      save(`quran_goal_${a.payload.key}`, a.payload.value);
    },
    recordActivity: (s, a) => {
      // a.payload = { date:"YYYY-MM-DD", ayatsRead?, partsLearned?, ayatsLearned? }
      const { date, ...delta } = a.payload;
      const prev = s.activity[date] || { ayatsRead: 0, partsLearned: 0, ayatsLearned: 0 };
      s.activity[date] = {
        ayatsRead:     (prev.ayatsRead    || 0) + (delta.ayatsRead    || 0),
        partsLearned:  (prev.partsLearned || 0) + (delta.partsLearned || 0),
        ayatsLearned:  (prev.ayatsLearned || 0) + (delta.ayatsLearned || 0),
        updatedAt:     new Date().toISOString(),
        createdAt:     prev.createdAt || new Date().toISOString(),
      };
      save("quran_activity", s.activity);
    },
    setActivityDay: (s, a) => {
      // override a full day (used for corrections)
      s.activity[a.payload.date] = a.payload.data;
      save("quran_activity", s.activity);
    },
    restoreActivityFromCloud: (s, a) => { s.activity = a.payload; },
  },
});

// ─── Slice : Révision & Maîtrise des Questions ──────────────────────────────────
const revisionSlice = createSlice({
  name: "revision",
  initialState: {
    mastery: load("quran_revision_mastery", {}) // structure: { "surahNum:ayatNum": { correct: 0, total: 0 } }
  },
  reducers: {
    submitQuestionAnswer: (state, action) => {
      const { surahNum, ayatNum, isCorrect } = action.payload;
      const key = `${surahNum}:${ayatNum}`;
      if (!state.mastery[key]) {
        state.mastery[key] = { correct: 0, total: 0 };
      }
      state.mastery[key].total += 1;
      if (isCorrect) {
        state.mastery[key].correct += 1;
      }
      save("quran_revision_mastery", state.mastery);
    },
    resetSurahMastery: (state, action) => {
      const surahNum = action.payload;
      const now = new Date().toISOString();
      recordLocalTombstone(TOMBSTONE_SCOPES.REVISION, `surah:${surahNum}`, { deletedAt: now });
      Object.keys(state.mastery).forEach(key => {
        if (key.startsWith(`${surahNum}:`)) {
          delete state.mastery[key];
          recordLocalTombstone(TOMBSTONE_SCOPES.REVISION, key, { deletedAt: now });
        }
      });
      save("quran_revision_mastery", state.mastery);
    },
    restoreFromCloud: (state, a) => { state.mastery = a.payload; },
  }
});
export const revisionActions = revisionSlice.actions;

// ─── Slice : Error Manager ───────────────────────────────────────────────────
const errorsSlice = createSlice({
  name: "errors",
  initialState: {
    lastError: null,
    history: [],
  },
  reducers: {
    reportError: (state, action) => {
      const err = action.payload;
      if (!err) return;
      state.lastError = err;
      state.history = [err, ...state.history].slice(0, 25);
    },
    clearError: (state) => {
      state.lastError = null;
    },
    clearErrorHistory: (state) => {
      state.lastError = null;
      state.history = [];
    },
  },
});
export const errorActions = errorsSlice.actions;

// ─── Slice : Offline Manager ─────────────────────────────────────────────────
const offlineSlice = createSlice({
  name: "offline",
  initialState: {
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    cachedSurahsMap: {}, // { [surahNum]: { hasText: bool, audioCount: number, totalCount: number, isComplete: bool } }
    downloadTask: {
      active: false,
      surahNum: null,
      phase: "",
      done: 0,
      total: 0,
      message: "",
    },
    storageEstimate: {
      usedBytes: 0,
      quotaBytes: 0,
      percentUsed: 0,
      formattedUsed: "0 MB",
      formattedQuota: "0 MB",
    },
  },
  reducers: {
    setOnline: (s, a) => {
      s.isOnline = !!a.payload;
    },
    setDownloadTask: (s, a) => {
      s.downloadTask = { ...s.downloadTask, ...a.payload };
    },
    resetDownloadTask: (s) => {
      s.downloadTask = { active: false, surahNum: null, phase: "", done: 0, total: 0, message: "" };
    },
    setCachedSurahsMap: (s, a) => {
      s.cachedSurahsMap = a.payload || {};
    },
    updateCachedSurah: (s, a) => {
      if (a.payload?.surahNum != null) {
        s.cachedSurahsMap = {
          ...s.cachedSurahsMap,
          [a.payload.surahNum]: a.payload.status,
        };
      }
    },
    setStorageEstimate: (s, a) => {
      s.storageEstimate = a.payload || {
        usedBytes: 0,
        quotaBytes: 0,
        percentUsed: 0,
        formattedUsed: "0 MB",
        formattedQuota: "0 MB",
      };
    },
  },
});
export const offlineActions = offlineSlice.actions;

// ─── Slice : Quiz / Questions Engine ─────────────────────────────────────────
const quizSlice = createSlice({
  name: "quiz",
  initialState: {
    streak: 0,
    bestStreak: 0,
    score: 0,
    timerMode: "off", // "off" | "15s" | "30s" | "60s"
    timeRemaining: 0,
    isTimerRunning: false,
    soundEffects: true,
    answerMode: load("quran_quiz_answerMode", "choice"), // "choice" (QCM) | "free" (libre)
    hapticFeedback: load("quran_quiz_haptic", true),
    arabicFontSize: load("quran_quiz_arabicFontSize", "md"), // "sm" | "md" | "lg" | "xl"
    showTajweedInQuiz: load("quran_quiz_showTajweed", true),
    selectedPreset: "all",
    mistakes: Array.isArray(storedQuizMistakes)
      ? storedQuizMistakes.filter(entry => entry && typeof entry === "object")
      : [], // Saved review queue survives quiz sessions and reloads.
    sessionCount: 0,
    lastSummary: null,
  },
  reducers: {
    recordQuizAnswer: (state, action) => {
      const {
        isCorrect, sn, ayatNum, qId, type, question, answer, userAnswer,
        items = [], multiSns = [], attempts = 1, timeBonus = 0,
      } = action.payload || {};
      state.sessionCount += 1;
      if (isCorrect) {
        state.streak += 1;
        if (state.streak > state.bestStreak) {
          state.bestStreak = state.streak;
        }
        const streakBonus = Math.min(100, state.streak * 15);
        state.score += (100 + streakBonus + Number(timeBonus || 0));
      } else {
        state.streak = 0;
        const now = new Date().toISOString();
        const key = entry => `${entry.sn ?? ""}:${entry.ayatNum ?? ""}:${entry.qId ?? entry.question ?? ""}`;
        const nextMistake = {
          sn,
          ayatNum,
          qId,
          type,
          question,
          answer,
          userAnswer: userAnswer || "",
          items: Array.isArray(items) ? items : [],
          multiSns: Array.isArray(multiSns) ? multiSns : [],
          attempts: Math.max(1, Number(attempts) || 1),
          timestamp: now,
        };
        const existingIndex = state.mistakes.findIndex(entry => key(entry) === key(nextMistake));
        if (existingIndex >= 0) {
          const previous = state.mistakes[existingIndex];
          state.mistakes[existingIndex] = {
            ...previous,
            ...nextMistake,
            attempts: Math.max((Number(previous.attempts) || 1) + 1, nextMistake.attempts),
          };
        } else {
          state.mistakes.push(nextMistake);
        }
        // Keep the most recent saved mistakes while preventing unbounded storage growth.
        state.mistakes = state.mistakes.slice(-500);
        save(QUIZ_MISTAKES_STORAGE_KEY, state.mistakes);
      }
    },
    resetQuizSession: (state) => {
      // A new quiz resets its live streak and score, not the saved review queue.
      state.streak = 0;
      state.score = 0;
      state.sessionCount = 0;
      state.timeRemaining = 0;
      state.isTimerRunning = false;
    },
    resolveQuizMistake: (state, action) => {
      const { sn, ayatNum, qId } = action.payload || {};
      state.mistakes = state.mistakes.filter(entry =>
        !(entry.qId === qId && (sn == null || entry.sn === sn) && (ayatNum == null || entry.ayatNum === ayatNum))
      );
      save(QUIZ_MISTAKES_STORAGE_KEY, state.mistakes);
    },
    setQuizTimerMode: (state, action) => {
      state.timerMode = action.payload || "off";
      if (action.payload === "15s") state.timeRemaining = 15;
      else if (action.payload === "30s") state.timeRemaining = 30;
      else if (action.payload === "60s") state.timeRemaining = 60;
      else state.timeRemaining = 0;
    },
    setTimeRemaining: (state, action) => {
      state.timeRemaining = Math.max(0, action.payload);
    },
    decrementTimeRemaining: (state) => {
      if (state.timeRemaining > 0) state.timeRemaining -= 1;
    },
    setIsTimerRunning: (state, action) => {
      state.isTimerRunning = !!action.payload;
    },
    toggleQuizSound: (state) => {
      state.soundEffects = !state.soundEffects;
    },
    setQuizAnswerMode: (state, action) => {
      const mode = action.payload === "free" ? "free" : "choice";
      state.answerMode = mode;
      save("quran_quiz_answerMode", mode);
    },
    toggleQuizHaptic: (state) => {
      state.hapticFeedback = !state.hapticFeedback;
      save("quran_quiz_haptic", state.hapticFeedback);
    },
    setQuizPreset: (state, action) => {
      state.selectedPreset = action.payload || "all";
    },
    setQuizArabicFontSize: (state, action) => {
      const allowed = ["sm", "md", "lg", "xl"];
      const size = allowed.includes(action.payload) ? action.payload : "md";
      state.arabicFontSize = size;
      save("quran_quiz_arabicFontSize", size);
    },
    toggleQuizTajweed: (state) => {
      state.showTajweedInQuiz = !state.showTajweedInQuiz;
      save("quran_quiz_showTajweed", state.showTajweedInQuiz);
    },
    saveQuizSummary: (state, action) => {
      state.lastSummary = action.payload;
    },
    clearQuizMistakes: (state) => {
      state.mistakes = [];
      save(QUIZ_MISTAKES_STORAGE_KEY, state.mistakes);
    },
    restorePersistentPreferencesFromCloud: (state, action) => {
      const payload = action.payload || {};
      if (payload.answerMode === "choice" || payload.answerMode === "free") state.answerMode = payload.answerMode;
      if (typeof payload.hapticFeedback === "boolean") state.hapticFeedback = payload.hapticFeedback;
      if (["sm", "md", "lg", "xl"].includes(payload.arabicFontSize)) state.arabicFontSize = payload.arabicFontSize;
      if (typeof payload.showTajweedInQuiz === "boolean") state.showTajweedInQuiz = payload.showTajweedInQuiz;
      if (Array.isArray(payload.mistakes)) {
        state.mistakes = payload.mistakes.filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry));
      }
    },
  },
});
export const quizActions = quizSlice.actions;

// ─── Slice : Glossaire Technique Tajweed & Phonétique ────────────────────────
const glossarySlice = createSlice({
  name: "glossary",
  initialState: {
    searchQuery: "",
    category: load("quran_glossary_category", "all"),
    activeTermId: null,
    recentTermIds: load("quran_glossary_recent", []),
  },
  reducers: {
    setSearchQuery: (state, action) => {
      state.searchQuery = String(action.payload || "");
    },
    setCategory: (state, action) => {
      const cat = String(action.payload || "all").trim() || "all";
      state.category = cat;
      save("quran_glossary_category", cat);
    },
    setActiveTermId: (state, action) => {
      const id = action.payload ? String(action.payload).trim() : null;
      state.activeTermId = id;
      if (id) {
        const nextRecent = [id, ...(state.recentTermIds || []).filter((x) => x !== id)].slice(0, 8);
        state.recentTermIds = nextRecent;
        save("quran_glossary_recent", nextRecent);
      }
    },
    clearFilters: (state) => {
      state.searchQuery = "";
      state.category = "all";
      save("quran_glossary_category", "all");
    },
    restorePersistentPreferencesFromCloud: (state, action) => {
      const payload = action.payload || {};
      if (typeof payload.category === "string" && payload.category.trim()) state.category = payload.category.trim();
      if (Array.isArray(payload.recentTermIds)) {
        state.recentTermIds = payload.recentTermIds.filter((id) => typeof id === "string").slice(0, 8);
      }
    },
  },
});
export const glossaryActions = glossarySlice.actions;

export const REHYDRATE_ACCOUNT_STATE = "app/rehydrateAccountState";
export const rehydrateAccountState = () => ({ type: REHYDRATE_ACCOUNT_STATE });

const buildRehydratedAccountState = (prevState) => {
  const freshUi = { ...uiSlice.getInitialState() };
  for (const [field, storageKey] of Object.entries(UI_PREFERENCE_STORAGE_KEYS)) {
    const raw = load(storageKey, undefined);
    if (raw !== undefined) {
      freshUi[field] = raw;
    } else if (field === "uiElementsVisibility") {
      freshUi[field] = { ...getDefaultUiVisibility() };
    } else if (field === "ayatFontSize") {
      freshUi[field] = DEFAULT_AYAT_FONT_SIZE;
    } else if (field === "versePresentationMode") {
      freshUi[field] = DEFAULT_VERSE_PRESENTATION_MODE;
    } else if (field === "versePresentationOverrides") {
      freshUi[field] = {};
    } else if (field === "uiElementPositions" || field === "tajweedCustomColors" || field === "dashboardRevisionCollapsedGroups") {
      freshUi[field] = {};
    } else if (field === "validatedLetters") {
      freshUi[field] = [];
    } else if (field === "masteryFilterRange") {
      freshUi[field] = [0, 100];
    } else if (field === "masteryFilterActive" || field === "tajweedMode" || field === "compactMode" || field === "pageMode" || field === "hizbMode" || field === "quarterHizbMode" || field === "juzMode") {
      freshUi[field] = false;
    } else if (field === "showShadda" || field === "tajweedColorsEnabled" || field === "showParts" || field === "spellCheck" || field === "enableTimestamps" || field === "enableLetterByLetter" || field === "enableAnimations" || field === "submenuAnimationEnabled" || field === "enableHeavyCompute" || field === "autoPageFollow" || field === "showStudyRecency" || field === "showBeginnerGuides") {
      freshUi[field] = true;
    } else if (field === "uxMode") {
      freshUi[field] = "standard";
    } else if (field === "tajweedPalette") {
      freshUi[field] = "classic";
    } else if (field === "glowIntensity") {
      freshUi[field] = 1.0;
    } else if (field === "activePageCoran" || field === "activeHizbCoran" || field === "activeQuarterHizbCoran" || field === "activeJuzCoran") {
      freshUi[field] = null;
    }
  }
  const freshPlayer = { ...playerSlice.getInitialState(), loopBySurah: load("quran_loopBySurah", {}) };
  for (const [field, storageKey] of Object.entries(PLAYER_PREFERENCE_STORAGE_KEYS)) {
    const raw = load(storageKey, undefined);
    if (raw !== undefined) freshPlayer[field] = raw;
  }
  const freshQuizMistakes = load(QUIZ_MISTAKES_STORAGE_KEY, []);
  return {
    ...prevState,
    revision: { mastery: load("quran_revision_mastery", {}) },
    ui: freshUi,
    quran: {
      ...(prevState?.quran || quranSlice.getInitialState()),
      lastSelectedSurah: load("quran_lastSelectedSurah", null),
      lastAyatBySurah: load("quran_lastAyatBySurah", {}),
    },
    player: freshPlayer,
    learn: {
      ...(prevState?.learn || learnSlice.getInitialState()),
      data: load("quran_learnData", {}),
      partSelectAyat: null,
      partSelectStep: null,
      partSelectStart: null,
    },
    collections: {
      list: load("quran_collections", []),
      collModal: null,
    },
    goals: {
      dailyAyats: load("quran_goal_dailyAyats", 3),
      dailyParts: load("quran_goal_dailyParts", 1),
      weeklyAyats: load("quran_goal_weeklyAyats", 20),
      targetSurah: load("quran_goal_targetSurah", null),
      targetDate: load("quran_goal_targetDate", null),
      activity: load("quran_activity", {}),
    },
    quiz: {
      ...(prevState?.quiz || quizSlice.getInitialState()),
      mistakes: Array.isArray(freshQuizMistakes)
        ? freshQuizMistakes.filter(entry => entry && typeof entry === "object")
        : [],
      answerMode: load("quran_quiz_answerMode", "choice"),
      hapticFeedback: load("quran_quiz_haptic", true),
      arabicFontSize: load("quran_quiz_arabicFontSize", "md"),
      showTajweedInQuiz: load("quran_quiz_showTajweed", true),
    },
    glossary: {
      ...(prevState?.glossary || glossarySlice.getInitialState()),
      category: load("quran_glossary_category", "all"),
      recentTermIds: load("quran_glossary_recent", []),
    },
  };
};

const appReducer = combineReducers({
  revision:    revisionSlice.reducer,
  ui:          uiSlice.reducer,
  quran:       quranSlice.reducer,
  player:      playerSlice.reducer,
  learn:       learnSlice.reducer,
  collections: collectionsSlice.reducer,
  voice:       voiceSlice.reducer,
  goals:       goalsSlice.reducer,
  errors:      errorsSlice.reducer,
  offline:     offlineSlice.reducer,
  quiz:        quizSlice.reducer,
  glossary:    glossarySlice.reducer,
});

const rootReducer = (state, action) => {
  if (action?.type === REHYDRATE_ACCOUNT_STATE) {
    return buildRehydratedAccountState(state);
  }
  return appReducer(state, action);
};

export const store = configureStore({
  reducer: rootReducer,
  // Les timestamps et learnData peuvent être grands — désactiver le check de sérialisation sur ces champs
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredPaths: ["player.timestampsMap", "learn.data", "quran.crossSurahAyatsBySurah", "offline.cachedSurahsMap"],
        ignoredActionPaths: ["payload.value", "payload"],
      },
    }),
});

// ─── Exports des actions ──────────────────────────────────────────────────────
export const uiActions          = uiSlice.actions;
export const quranActions       = quranSlice.actions;
export const playerActions      = playerSlice.actions;
export const learnActions       = learnSlice.actions;
export const collectionsActions = collectionsSlice.actions;
export const voiceActions       = voiceSlice.actions;
export const goalsActions       = goalsSlice.actions;

// ─── Selectors ────────────────────────────────────────────────────────────────
const rawSel = {
  // ui
  options:         (s) => s.ui,
  activePage:      (s) => s.ui.activePage,
  sidebarOpen:     (s) => s.ui.sidebarOpen,
  showTsBar:       (s) => s.ui.showTsBar,
  enableTimestamps:    (s) => s.ui.enableTimestamps,
  enableLetterByLetter:(s) => s.ui.enableLetterByLetter,
  enableAnimations:    (s) => s.ui.enableAnimations,
  submenuAnimationEnabled: (s) => s.ui?.submenuAnimationEnabled !== false,
  enableHeavyCompute:  (s) => s.ui.enableHeavyCompute,
  showLoopBar:     (s) => s.ui.showLoopBar,
  showVoiceHelp:   (s) => s.ui.showVoiceHelp,
  showQalqala:     (s) => s.ui.showQalqala,
  showMadd:        (s) => s.ui.showMadd,
  showIzhar:       (s) => s.ui.showIzhar,
  showIdgham:      (s) => s.ui.showIdgham,
  showIkhfa:       (s) => s.ui.showIkhfa,
  showIqlab:       (s) => s.ui.showIqlab,
  showGhunnah:     (s) => s.ui.showGhunnah,
  showShadda:      (s) => s.ui.showShadda,
  showTajweedTone: (s) => s.ui.showTajweedTone,
  tajweedColorsEnabled: (s) => s.ui.tajweedColorsEnabled !== false,
  tajweedMode:     (s) => s.ui.tajweedMode === true,
  tajweedPalette:  (s) => s.ui.tajweedPalette || 'classic',
  tajweedCustomColors: (s) => s.ui.tajweedCustomColors || {},
  announceNum:     (s) => s.ui.announceNum,
  spellCheck:      (s) => s.ui.spellCheck,
  showParts:       (s) => s.ui.showParts,
  fullScreenSelectedAyat: (s) => s.ui.fullScreenSelectedAyat,
  ayatFontSize:    (s) => s.ui.ayatFontSize || DEFAULT_AYAT_FONT_SIZE,
  versePresentationMode: (s) => resolveVersePresentationModeId(s.ui?.versePresentationMode),
  versePresentationOverrides: (s) => s.ui?.versePresentationOverrides || EMPTY_VERSE_OVERRIDES,
  pageMode:              (s) => !!s.ui.pageMode,
  hizbMode:              (s) => !!s.ui.hizbMode,
  quarterHizbMode:       (s) => !!s.ui.quarterHizbMode,
  juzMode:               (s) => !!s.ui.juzMode,
  activePageCoran:       (s) => s.ui.activePageCoran,
  activeHizbCoran:       (s) => s.ui.activeHizbCoran,
  activeQuarterHizbCoran:(s) => s.ui.activeQuarterHizbCoran,
  activeJuzCoran:        (s) => s.ui.activeJuzCoran,
  autoPageFollow:        (s) => s.ui.autoPageFollow !== false,
  showStudyRecency:      (s) => s.ui.showStudyRecency !== false,
  studyRecencyFilter:    (s) => s.ui.studyRecencyFilter || "all",
  masteryFilterRange:    (s) => s.ui.masteryFilterRange || [0, 100],
  masteryFilterActive:   (s) => !!s.ui.masteryFilterActive,
  masteryFilterPreset:   (s) => s.ui.masteryFilterPreset || "all",
  ayatFilterRange:       (s) => s.ui.ayatFilterRange || null,
  ayatFilterActive:      (s) => !!s.ui.ayatFilterActive,
  isAnyFilterActive:     (s) => !!s.ui.masteryFilterActive || !!s.ui.ayatFilterActive || ((s.ui.studyRecencyFilter || "all") !== "all"),
  dashboardRevisionGroupBy: (s) => s.ui.dashboardRevisionGroupBy || "surah",
  dashboardRevisionCollapsedGroups: (s) => s.ui.dashboardRevisionCollapsedGroups || {},
  uxMode:              (s) => s.ui.uxMode || "standard",
  isBeginnerUx:        (s) => (s.ui.uxMode || "standard") === "beginner",
  isExpertUx:          (s) => (s.ui.uxMode || "standard") === "expert",
  isChildUx:           (s) => (s.ui.uxMode || "standard") === "child",
  isLowVisionUx:       (s) => (s.ui.uxMode || "standard") === "low_vision",
  showUxModeModal:     (s) => Boolean(s.ui.showUxModeModal),
  showBeginnerGuides:  (s) => s.ui.showBeginnerGuides !== false,
  showUxWizard:        (s) => Boolean(s.ui.showUxWizard),
  uxWizardStep:        (s) => Number(s.ui.uxWizardStep || 0),
  validatedLetters:    (s) => s.ui.validatedLetters || [],
  validatedLettersCount:(s) => (s.ui.validatedLetters || []).length,
  allLettersValidated: (s) => (s.ui.validatedLetters || []).length >= 28,
  isQuranUnlockedForChild:(s) => (s.ui.uxMode !== "child") || ((s.ui.validatedLetters || []).length >= 28),
  childWizardSeen:     (s) => Boolean(s.ui.childWizardSeen),
  showChildCelebrationModal:(s) => Boolean(s.ui.showChildCelebrationModal),
  voiceCompressionPreset:(s) => s.ui.voiceCompressionPreset || "balanced",
  storagePersisted:    (s) => Boolean(s.ui.storagePersisted),
  similarLettersFilter:(s) => s.ui.similarLettersFilter || "all",
  childQuestBannerState:(s) => s.ui.childQuestBannerState || "expanded",
  compactMode:         (s) => Boolean(s.ui.compactMode),
  uiElementsVisibility:(s) => s.ui.uiElementsVisibility || getDefaultUiVisibility(),
  isUiElementVisible:  (s, id) => (s?.ui?.uiElementsVisibility ? s.ui.uiElementsVisibility[id] !== false : true),
  showUiVisibilityModal:(s) => Boolean(s.ui.showUiVisibilityModal),
  uiEditMode:          (s) => Boolean(s.ui.uiEditMode),
  quranReadingTier:    (s) => s.ui.quranReadingTier || QURAN_READING_TIERS.LIST,
  glowIntensity:       (s) => s.ui?.glowIntensity ?? 1.0,
  // quran
  surahs:          (s) => s.quran.surahs,
  selectedSurah:   (s) => s.quran.selectedSurah,
  ayats:           (s) => s.quran.ayats,
  loadingSurahs:   (s) => s.quran.loadingSurahs,
  loadingAyats:    (s) => s.quran.loadingAyats,
  search:          (s) => s.quran.search,
  openAyatNum:     (s) => s.quran.openAyatNum,
  openCrossAyatKey:(s) => s.quran.openCrossAyatKey,
  submenuMode:     (s) => s.quran.submenuMode,
  lastAyatBySurah: (s) => s.quran.lastAyatBySurah,
  crossSurahAyatsBySurah: (s) => s.quran.crossSurahAyatsBySurah || {},
  loadingCrossHizb:(s) => !!s.quran.loadingCrossHizb,
  // errors
  lastError:       (s) => s.errors?.lastError || null,
  errorHistory:    (s) => s.errors?.history || [],
  // player
  isMainPlaying:   (s) => s.player.isMainPlaying,
  mainAyatIdx:     (s) => s.player.mainAyatIdx,
  playingAyatNum:  (s) => s.player.playingAyatNum,
  mainCurrentMs:   (s) => s.player.mainCurrentMs,
  timestampsMap:   (s) => s.player.timestampsMap,
  loopActive:      (s) => s.player.loopActive,
  loopStart:       (s) => s.player.loopStart,
  loopEnd:         (s) => s.player.loopEnd,
  loopMax:         (s) => s.player.loopMax,
  loopCount:       (s) => s.player.loopCount,
  loopStartInput:  (s) => s.player.loopStartInput,
  loopEndInput:    (s) => s.player.loopEndInput,
  loopBySurah:     (s) => s.player.loopBySurah,
  playingPart:     (s) => s.player.playingPart,
  partCurrentMs:   (s) => s.player.partCurrentMs,
  localPlaying:    (s) => s.player.localPlaying,
  silenceWordsToRevise: (s) => !!s.player.silenceWordsToRevise,
  silenceMode:          (s) => s.player.silenceMode || "mute",
  customSilencedWordsMap: (s) => s.player.customSilencedWordsMap || {},
  tajweedCoachEnabled: (s) => !!s.player.tajweedCoachEnabled,
  tajweedCoachLang: (s) => s.player.tajweedCoachLang || "fr",
  tajweedCoachAutoResume: (s) => s.player.tajweedCoachAutoResume ?? true,
  tajweedCoachDelay: (s) => s.player.tajweedCoachDelay ?? 1.5,
  tajweedCoachSound: (s) => s.player.tajweedCoachSound ?? true,
  tajweedCoachRulesEnabled: (s) => s.player.tajweedCoachRulesEnabled || {
    qalqala: true,
    iqlab: true,
    ikhfa: true,
    izhar: true,
    idgham: true,
    ghunnah: true,
    madd: true
  },
  playbackRate: (s) => s.player?.playbackRate ?? DEFAULT_PLAYBACK_RATE,
  playerPreferences: (s) => ({
    silenceWordsToRevise: s.player.silenceWordsToRevise,
    silenceMode: s.player.silenceMode,
    customSilencedWordsMap: s.player.customSilencedWordsMap,
    tajweedCoachEnabled: s.player.tajweedCoachEnabled,
    tajweedCoachLang: s.player.tajweedCoachLang,
    tajweedCoachAutoResume: s.player.tajweedCoachAutoResume,
    tajweedCoachDelay: s.player.tajweedCoachDelay,
    tajweedCoachSound: s.player.tajweedCoachSound,
    tajweedCoachRulesEnabled: s.player.tajweedCoachRulesEnabled,
    playbackRate: s.player.playbackRate,
  }),
  selectedSurah: (s) => s.quran.selectedSurah,
  lastSelectedSurah: (s) => s.quran.lastSelectedSurah || null,
  // learn
  learnData:       (s) => s.learn.data,
  partSelectAyat:  (s) => s.learn.partSelectAyat,
  partSelectStep:  (s) => s.learn.partSelectStep,
  partSelectStart: (s) => s.learn.partSelectStart,
  // collections
  collections:     (s) => s.collections.list,
  collModal:       (s) => s.collections.collModal,
  // voice
  listening:       (s) => s.voice.listening,
  voiceToast:      (s) => s.voice.voiceToast,
  showVoiceInput:  (s) => s.voice.showVoiceInput,
  voiceInputText:  (s) => s.voice.voiceInputText,
  // offline
  isOnline:        (s) => s.offline?.isOnline ?? true,
  downloadTask:    (s) => s.offline?.downloadTask || { active: false, surahNum: null, phase: "", done: 0, total: 0, message: "" },
  cachedSurahsMap: (s) => s.offline?.cachedSurahsMap || {},
  storageEstimate: (s) => s.offline?.storageEstimate || { usedBytes: 0, quotaBytes: 0, percentUsed: 0, formattedUsed: "0 MB", formattedQuota: "0 MB" },
  // quiz
  quizStreak:         (s) => s.quiz?.streak ?? 0,
  quizBestStreak:     (s) => s.quiz?.bestStreak ?? 0,
  quizScore:          (s) => s.quiz?.score ?? 0,
  quizTimerMode:      (s) => s.quiz?.timerMode ?? "off",
  quizTimeRemaining:  (s) => s.quiz?.timeRemaining ?? 0,
  quizIsTimerRunning: (s) => s.quiz?.isTimerRunning ?? false,
  quizSoundEffects:   (s) => s.quiz?.soundEffects ?? true,
  quizAnswerMode:     (s) => s.quiz?.answerMode ?? "choice",
  quizHapticFeedback: (s) => s.quiz?.hapticFeedback ?? true,
  quizArabicFontSize: (s) => s.quiz?.arabicFontSize ?? "md",
  quizShowTajweed:    (s) => s.quiz?.showTajweedInQuiz ?? true,
  quizSelectedPreset: (s) => s.quiz?.selectedPreset ?? "all",
  quizMistakes:       (s) => s.quiz?.mistakes ?? [],
  quizLastSummary:    (s) => s.quiz?.lastSummary ?? null,
  // goals
  goals:           (s) => s.goals,
  activity:        (s) => s.goals.activity,
  revision:        (s) => s.revision?.mastery || {},
  // glossary
  glossaryQuery:       (s) => s.glossary?.searchQuery || "",
  glossaryCategory:    (s) => s.glossary?.category || "all",
  glossaryActiveTermId:(s) => s.glossary?.activeTermId || null,
  glossaryRecentIds:   (s) => s.glossary?.recentTermIds || [],
  // ─── Sélecteur de Maîtrise de la Sourate ───
  revisionMastery: (state, surahNum, totalVerses) => {
    if (!state.revision?.mastery) return 0;
    let masteredCount = 0;
    for (let i = 1; i <= totalVerses; i++) {
      const stats = state.revision.mastery[`${surahNum}:${i}`];
      // Un verset est considéré maîtrisé si le taux de réussite est >= 75% sur au moins 1 essai
      if (stats && stats.total > 0 && (stats.correct / stats.total) >= 0.75) {
        masteredCount++;
      }
    }
    return totalVerses > 0 ? Math.round((masteredCount / totalVerses) * 100) : 0;
  },
};

// Defensive proxy ensuring any selector lookup always returns a callable selector function
export const sel = new Proxy(rawSel, {
  get(target, prop) {
    if (prop in target) return target[prop];
    if (typeof prop === "string" && prop !== "then" && prop !== "inspect") {
      return (state) => state?.ui?.[prop] ?? state?.quran?.[prop] ?? state?.player?.[prop] ?? null;
    }
    return undefined;
  }
});

export const selectors = sel;

// ─── Thunk : setLData (met à jour un ayat dans learnData) ────────────────────
// Usage : dispatch(setLDataThunk(surahNum, ayatNum, fn))
export const setLDataThunk = (surahNum, ayatNum, fn) => (dispatch, getState) => {
  const key   = `${surahNum}:${ayatNum}`;
  const prev  = getState().learn.data[key] || { learned: false, readCount: 0, parts: [], wordsLearned: {} };
  const value = fn(prev);
  // Stamp new parts with createdAt
  if (value.parts) {
    const prevIds = new Set((prev.parts || []).map(p => p.id));
    value.parts = value.parts.map(p => prevIds.has(p.id) ? p : { ...p, createdAt: p.createdAt || new Date().toISOString() });
  }
  dispatch(learnActions.setLearnEntry({ key, value }));
  // Auto-record activity
  const today = new Date().toISOString().slice(0, 10);
  if (!prev.learned && value.learned) {
    dispatch(goalsActions.recordActivity({ date: today, ayatsLearned: 1 }));
  }
  const prevLP = (prev.parts || []).filter(p => p.learned).length;
  const newLP  = (value.parts || []).filter(p => p.learned).length;
  if (newLP > prevLP) {
    dispatch(goalsActions.recordActivity({ date: today, partsLearned: newLP - prevLP }));
  }
};

export const act = {
  ...uiActions,
  ...quranActions,
  ...playerActions,
  ...learnActions,
  ...collectionsActions,
  ...voiceActions,
  ...goalsActions,
  ...revisionActions,
  ...errorActions,
  ...offlineActions,
  ...quizActions,
  ...glossaryActions,
  setLDataThunk,
  rehydrateAccountState,
};
