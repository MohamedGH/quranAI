// ─── Sync & Storage Merge Utilities ─────────────────────────────────────────
import { safeGetItem, safeSetItem } from "./safeStorage.js";
import {
  TOMBSTONE_STORAGE_KEY,
  TOMBSTONE_SCOPES,
  mergeTombstones,
  isDeletedByTombstone,
} from "./syncTombstones.js";
export { TOMBSTONE_STORAGE_KEY };

export const DATA_KEYS = [
  "quran_learnData",
  "quran_collections",
  "quran_activity",
  "quran_loopBySurah",
  "quran_lastAyatBySurah",
  "quran_goal_dailyAyats",
  "quran_goal_dailyParts",
  "quran_goal_weeklyAyats",
  "quran_goal_targetSurah",
  "quran_goal_targetDate",
  "quran_revision_mastery",
  // Global learning configuration: locally persisted and shared across devices.
  "quran_global_part_groups",
  "quran_global_word_colors",
  "quran_global_word_styles",
  "quran_global_word_rules",
  "quran_root_highlight_scope",
  "quran_global_phrase_patterns",
  "quran_global_part_templates",
];
DATA_KEYS.LEARN       = "quran_learnData";
DATA_KEYS.COLLECTIONS = "quran_collections";
DATA_KEYS.ACTIVITY    = "quran_activity";
DATA_KEYS.GOALS       = "quran_goal_dailyAyats";
DATA_KEYS.OPTIONS     = "quran_options";
DATA_KEYS.REVISION    = "quran_revision_mastery";
DATA_KEYS.LOOP_BY_SURAH = "quran_loopBySurah";
DATA_KEYS.LAST_AYAT_BY_SURAH = "quran_lastAyatBySurah";
DATA_KEYS.GOAL_DAILY_PARTS = "quran_goal_dailyParts";
DATA_KEYS.GOAL_WEEKLY_AYATS = "quran_goal_weeklyAyats";
DATA_KEYS.GOAL_TARGET_SURAH = "quran_goal_targetSurah";
DATA_KEYS.GOAL_TARGET_DATE = "quran_goal_targetDate";

// Full set of account-scoped app data shared across devices.
export const CLOUD_SYNC_KEYS = Object.freeze([...new Set([...DATA_KEYS, DATA_KEYS.OPTIONS])]);
 
// Durable user preferences, shared by local persistence, cloud serialization and restore.
export const UI_PREFERENCE_STORAGE_KEYS = Object.freeze({
  showQalqala: "quran_showQalqala", showMadd: "quran_showMadd", showIzhar: "quran_showIzhar",
  showIdgham: "quran_showIdgham", showIkhfa: "quran_showIkhfa", showIqlab: "quran_showIqlab",
  showGhunnah: "quran_showGhunnah", showShadda: "quran_showShadda", showTajweedTone: "quran_showTajweedTone",
  tajweedColorsEnabled: "quran_tajweedColorsEnabled", tajweedPalette: "quran_tajweedPalette",
  tajweedCustomColors: "quran_tajweedCustomColors", announceNum: "quran_announceNum", showParts: "quran_showParts",
  spellCheck: "quran_spellCheck", enableTimestamps: "quran_enableTimestamps", enableLetterByLetter: "quran_enableLetterByLetter",
  enableAnimations: "quran_enableAnimations", enableHeavyCompute: "quran_enableHeavyCompute",
  fullScreenSelectedAyat: "quran_fullScreenSelectedAyat", ayatFontSize: "quran_ayatFontSize",
  pageMode: "quran_page_mode", hizbMode: "quran_hizb_mode", quarterHizbMode: "quran_quarter_hizb_mode",
  juzMode: "quran_juz_mode", activePageCoran: "quran_activePageCoran", activeHizbCoran: "quran_activeHizbCoran",
  activeQuarterHizbCoran: "quran_activeQuarterHizbCoran", activeJuzCoran: "quran_activeJuzCoran",
  autoPageFollow: "quran_autoPageFollow", showStudyRecency: "quran_show_study_recency",
  studyRecencyFilter: "quran_study_recency_filter", masteryFilterRange: "quran_masteryFilterRange",
  masteryFilterActive: "quran_masteryFilterActive", masteryFilterPreset: "quran_masteryFilterPreset",
  dashboardRevisionGroupBy: "quran_dashboardRevisionGroupBy", dashboardRevisionCollapsedGroups: "quran_dashboardRevisionCollapsedGroups",
  uxMode: "quran_uxMode", quranReadingTier: "quran_quranReadingTier", showBeginnerGuides: "quran_showBeginnerGuides",
  validatedLetters: "quran_validatedLetters", childWizardSeen: "quran_child_wizard_seen",
  voiceCompressionPreset: "quran_voiceCompressionPreset", similarLettersFilter: "quran_similarLettersFilter",
  childQuestBannerState: "quran_childQuestBannerState", compactMode: "quran_compactMode",
  uiElementsVisibility: "quran_uiElementsVisibility", uiElementPositions: "quran_uiElementPositions", glowIntensity: "quran_glowIntensity",
  versePresentationMode: "quran_verse_presentation_mode", versePresentationOverrides: "quran_verse_presentation_overrides",
  submenuAnimationEnabled: "quran_submenuAnimationEnabled",
  tajweedMode: "quran_tajweedMode",
});
// Reading mode and position are driven by the active /quran URL and must not
// be overwritten by stale cloud preference snapshots while reading.
export const ROUTE_OWNED_UI_FIELDS = Object.freeze([
  "pageMode", "hizbMode", "quarterHizbMode", "juzMode",
  "activePageCoran", "activeHizbCoran", "activeQuarterHizbCoran", "activeJuzCoran",
]);
export const PLAYER_PREFERENCE_STORAGE_KEYS = Object.freeze({
  silenceWordsToRevise: "quran_silenceWordsToRevise", silenceMode: "quran_silenceMode",
  customSilencedWordsMap: "quran_customSilencedWordsMap",
  audioQuizMode: "quran_audioQuizMode", audioQuizSelectedWordsMap: "quran_audioQuizSelectedWordsMap",
  audioQuizRandomWordCount: "quran_audioQuizRandomWordCount", audioQuizRandomSeed: "quran_audioQuizRandomSeed",
  tajweedCoachEnabled: "quran_tajweedCoachEnabled",
  tajweedCoachLang: "quran_tajweedCoachLang", tajweedCoachAutoResume: "quran_tajweedCoachAutoResume",
  tajweedCoachDelay: "quran_tajweedCoachDelay", tajweedCoachSound: "quran_tajweedCoachSound",
  tajweedCoachRulesEnabled: "quran_tajweedCoachRulesEnabled", playbackRate: "quran_playbackRate",
});
export const QURAN_PREFERENCE_STORAGE_KEYS = Object.freeze({
  lastSelectedSurah: "quran_lastSelectedSurah", translationLang: "quran_trans_lang",
  reciterId: "quran_recitator", book2DSpread: "quran_book2d_spread",
  book2DBookmark: "quran_book2d_bookmark", book3DSpread: "quran_book3d_spread",
  book3DBookmark: "quran_book3d_bookmark", book3DViewMode: "quran_book3d_view_mode",
  book3DReciter: "quran_book3d_reciter", book3DShowStand: "quran_book3d_show_stand",
  book3DShowDust: "quran_book3d_show_dust", book3DShowGlow: "quran_book3d_show_glow",
  disableAyatAutoScroll: "quran_disable_ayat_auto_scroll",
  showInlineGroupControls: "quran_show_inline_group_controls",
  discoveryShowParts: "quran_discovery_show_parts",
  tooltipsEnabled: "quran_tooltips_enabled",
  minimalistGroupsMode: "quran_minimalist_groups_mode",
  inlineIconsPosition: "quran_inline_icons_position",
  listFullscreen: "quran_list_fullscreen",
  dismissedInlineHints: "quran_dismissed_inline_hints",
  globalPartGroups: "quran_global_part_groups",
  globalWordColors: "quran_global_word_colors",
  globalWordStyles: "quran_global_word_styles",
  globalWordRules: "quran_global_word_rules",
  globalWordTypes: "quran_global_word_types",
  rootHighlightScope: "quran_root_highlight_scope",
  rootInfoTabOpen: "quran_root_info_tab_open",
  globalPhrasePatterns: "quran_global_phrase_patterns",
  globalPartTemplates: "quran_global_part_templates",
  partChainMode: "quran_part_chain_mode",
  recitationDebugEnabled: "quran_recitation_debug_enabled",
  fullScreenFontSize: "quran_fs_fontsize",
  arabicKeyboardOpen: "quran_arabic_keyboard",
  concordanceLinks: "quran_concordLinks",
  dashboardLayout: "quran_dash_layout",
  scheduledReminders: "quran_scheduled_reminders",
  remindersSettings: "quran_reminders_settings",
  remindersSnooze: "quran_reminders_snooze",
  quizSavedMistakes: "quran_quiz_saved_mistakes_v1",
  quizAnswerMode: "quran_quiz_answerMode",
  quizHaptic: "quran_quiz_haptic",
  quizArabicFontSize: "quran_quiz_arabicFontSize",
  quizShowTajweed: "quran_quiz_showTajweed",
  glossaryCategory: "quran_glossary_category",
  glossaryRecent: "quran_glossary_recent",
});
const ROOT_HIGHLIGHT_SCOPE_VALUES = new Set(["none", "ayat", "page", "hizb"]);
const PART_CHAIN_MODE_VALUES = new Set(["none", "prev", "all"]);
const INLINE_ICONS_POSITION_VALUES = new Set(["left", "center", "right"]);
const isPlainObject = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
export const QURAN_PREFERENCE_FALLBACKS = Object.freeze({
  book2DSpread: 0, book3DSpread: 1, book3DViewMode: "3d",
  reciterId: "ar.alafasy", book3DReciter: "alafasy",
  book3DShowStand: true, book3DShowDust: true, book3DShowGlow: true,
  disableAyatAutoScroll: false,
  showInlineGroupControls: true,
  discoveryShowParts: true,
  tooltipsEnabled: true,
  minimalistGroupsMode: false,
  inlineIconsPosition: "center",
  listFullscreen: false,
  dismissedInlineHints: {},
  globalPartGroups: [],
  globalWordColors: {},
  globalWordStyles: {},
  globalWordRules: [],
  globalWordTypes: [],
  rootHighlightScope: "none",
  rootInfoTabOpen: true,
  globalPhrasePatterns: [],
  globalPartTemplates: [],
  partChainMode: "none",
  recitationDebugEnabled: false,
  fullScreenFontSize: null,
  arabicKeyboardOpen: 0,
  concordanceLinks: [],
  dashboardLayout: null,
  scheduledReminders: null,
  remindersSettings: null,
  remindersSnooze: {},
  quizSavedMistakes: [],
  quizAnswerMode: "choice",
  quizHaptic: true,
  quizArabicFontSize: "md",
  quizShowTajweed: true,
  glossaryCategory: "all",
  glossaryRecent: [],
});
export function normalizeQuranPreferenceValue(field, value) {
  switch (field) {
    case "globalWordColors":
    case "globalWordStyles":
    case "remindersSnooze":
      return isPlainObject(value) ? value : undefined;
    case "dismissedInlineHints":
      return isPlainObject(value)
        ? Object.fromEntries(Object.entries(value).filter(([key, dismissed]) => key.trim() && dismissed === true))
        : undefined;
    case "remindersSettings":
      return value === null || isPlainObject(value) ? value : undefined;
    case "quizSavedMistakes":
      return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === "object" && !Array.isArray(entry)) : undefined;
    case "glossaryRecent":
      return Array.isArray(value) ? value.filter((entry) => typeof entry === "string").slice(0, 8) : undefined;
    case "globalPartGroups":
    case "globalWordRules":
    case "globalWordTypes":
    case "globalPhrasePatterns":
    case "globalPartTemplates":
    case "concordanceLinks":
      return Array.isArray(value) ? value : undefined;
    case "dashboardLayout":
    case "scheduledReminders":
      return value === null || Array.isArray(value) ? value : undefined;
    case "listFullscreen":
    case "quizHaptic":
    case "quizShowTajweed":
    case "disableAyatAutoScroll":
    case "showInlineGroupControls":
    case "discoveryShowParts":
    case "tooltipsEnabled":
    case "minimalistGroupsMode":
    case "recitationDebugEnabled":
    case "rootInfoTabOpen":
      return typeof value === "boolean" ? value : undefined;
    case "inlineIconsPosition":
      return typeof value === "string" && INLINE_ICONS_POSITION_VALUES.has(value) ? value : undefined;
    case "rootHighlightScope":
      return typeof value === "string" && ROOT_HIGHLIGHT_SCOPE_VALUES.has(value) ? value : undefined;
    case "partChainMode":
      return typeof value === "string" && PART_CHAIN_MODE_VALUES.has(value) ? value : undefined;
    case "quizAnswerMode":
      return value === "choice" || value === "free" ? value : undefined;
    case "quizArabicFontSize":
      return ["sm", "md", "lg", "xl"].includes(value) ? value : undefined;
    case "glossaryCategory":
      return typeof value === "string" && value.trim() ? value.trim() : undefined;
    case "arabicKeyboardOpen":
      if (value === 1 || value === "1" || value === true) return 1;
      if (value === 0 || value === "0" || value === false) return 0;
      return undefined;
    case "fullScreenFontSize": {
      if (value === null || value === "") return null;
      const num = Number(value);
      return Number.isFinite(num) && num > 0 ? num : undefined;
    }
    default:
      return value;
  }
}
const pickPreferences = (source, mapping) => Object.fromEntries(
  Object.keys(mapping).filter((field) => source && Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined)
    .map((field) => [field, source[field]])
);
export function serializeCloudPreferences({ ui = {}, player = {}, quran = {} } = {}) {
  const quranPreferences = Object.fromEntries(
    Object.entries(QURAN_PREFERENCE_STORAGE_KEYS).map(([field, key]) => {
      const fallback = QURAN_PREFERENCE_FALLBACKS[field] ?? null;
      const raw = safeGetItem(key, fallback);
      const normalized = normalizeQuranPreferenceValue(field, raw);
      return [field, normalized !== undefined ? normalized : fallback];
    })
  );
  const lastSelectedSurah = safeGetItem(
    QURAN_PREFERENCE_STORAGE_KEYS.lastSelectedSurah,
    Number(quran?.selectedSurah?.number) || null
  );
  return {
    schemaVersion: 1,
    ui: pickPreferences(ui, UI_PREFERENCE_STORAGE_KEYS),
    player: pickPreferences(player, PLAYER_PREFERENCE_STORAGE_KEYS),
    quran: { ...quranPreferences, ...(lastSelectedSurah ? { lastSelectedSurah } : {}) },
  };
}

export const GOAL_STORAGE_TO_STATE = Object.freeze({
  [DATA_KEYS.GOALS]: "dailyAyats",
  [DATA_KEYS.GOAL_DAILY_PARTS]: "dailyParts",
  [DATA_KEYS.GOAL_WEEKLY_AYATS]: "weeklyAyats",
  [DATA_KEYS.GOAL_TARGET_SURAH]: "targetSurah",
  [DATA_KEYS.GOAL_TARGET_DATE]: "targetDate",
});

export const INITIAL_CLOUD_RESTORE_VERSION = 1;
export const getInitialCloudRestoreKey = (uid, deviceId = getDeviceId()) => {
  const accountId = String(uid || "").trim();
  const device = String(deviceId || "").trim();
  if (!accountId || !device) return null;
  return `quran_cloud_initial_restore_v${INITIAL_CLOUD_RESTORE_VERSION}:${encodeURIComponent(accountId)}:${encodeURIComponent(device)}`;
};

export function hasCompletedInitialCloudRestore(uid, deviceId = getDeviceId()) {
  const key = getInitialCloudRestoreKey(uid, deviceId);
  const marker = key ? safeGetItem(key, null) : null;
  return marker?.version === INITIAL_CLOUD_RESTORE_VERSION && typeof marker.completedAt === "string";
}

export function markInitialCloudRestoreCompleted(uid, deviceId = getDeviceId()) {
  const key = getInitialCloudRestoreKey(uid, deviceId);
  if (!key) return false;
  safeSetItem(key, {
    version: INITIAL_CLOUD_RESTORE_VERSION,
    completedAt: new Date().toISOString(),
  });
  return hasCompletedInitialCloudRestore(uid, deviceId);
}


export function getDeviceId() {
  let id = localStorage.getItem("quran_device_id");
  if (!id) {
    id = "dev_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
    localStorage.setItem("quran_device_id", id);
  }
  return id;
}

/**
 * Remove undefined values from Firestore payloads without changing meaningful data.
 * Undefined object properties are omitted; undefined array slots become null so
 * array positions remain stable. Firebase values (Timestamp, FieldValue, Date, etc.)
 * are left intact.
 */
export function stripUndefinedDeep(value) {
  if (Array.isArray(value)) {
    return Array.from(value, (item) =>
      item === undefined ? null : stripUndefinedDeep(item)
    );
  }
  if (!value || typeof value !== "object") return value;

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;

  const cleaned = prototype === null ? Object.create(null) : {};
  for (const [key, nested] of Object.entries(value)) {
    if (nested !== undefined) cleaned[key] = stripUndefinedDeep(nested);
  }
  return cleaned;
}

const mergeWordRevisionHistory = (local = [], remote = []) => {
  if (!Array.isArray(local) && !Array.isArray(remote)) return undefined;
  const byId = new Map();
  [...(Array.isArray(local) ? local : []), ...(Array.isArray(remote) ? remote : [])]
    .filter((event) => event && typeof event === "object")
    .forEach((event) => {
      const fallbackId = [
        event.wordIndex,
        event.action,
        event.date,
        event.cycle ?? "",
        event.source ?? "",
      ].join("|");
      const key = event.id ? "id:" + event.id : "event:" + fallbackId;
      if (!byId.has(key)) byId.set(key, { ...event });
    });
  return [...byId.values()].sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || ""))
    || Number(a.wordIndex) - Number(b.wordIndex)
  );
};

// Deep merge two learnData objects using updatedAt timestamps and versioned tombstones
export function mergeLearnData(base, incoming, options = {}) {
  // Legacy/local/cloud records may contain explicit undefined values.
  // Normalize both sides before merging so missing timestamps stay missing.
  const cleanBase = stripUndefinedDeep(base || {});
  const cleanIncoming = stripUndefinedDeep(incoming || {});
  const globalPartTombstones = options?.tombstones?.[TOMBSTONE_SCOPES.LEARN_PARTS] || {};
  const globalGroupTombstones = options?.tombstones?.[TOMBSTONE_SCOPES.LEARN_PART_GROUPS] || {};
  const out = {};

  const allKeys = new Set([...Object.keys(cleanBase), ...Object.keys(cleanIncoming)]);
  for (const key of allKeys) {
    const b = cleanBase[key];
    const val = cleanIncoming[key];
    if (!b || !val) {
      const single = val || b;
      const partTs = mergeTombstones(single.partTombstones, globalPartTombstones);
      const groupTs = mergeTombstones(single.groupTombstones, globalGroupTombstones);
      const next = { ...single };
      if (Array.isArray(single.parts)) {
        next.parts = single.parts.filter((p) => {
          if (!p) return false;
          const ts = partTs[String(p.id)] || partTs[`${key}:${p.id}`];
          return !ts || !isDeletedByTombstone(p, ts);
        });
      }
      if (Array.isArray(single.partGroups)) {
        next.partGroups = single.partGroups.filter((g) => {
          if (!g || !g.id) return false;
          const ts = groupTs[String(g.id)] || groupTs[`${key}:${g.id}`];
          return !ts || !isDeletedByTombstone(g, ts);
        });
      }
      if (Object.keys(single.partTombstones || {}).length > 0) {
        next.partTombstones = mergeTombstones(single.partTombstones, {});
      }
      if (Object.keys(single.groupTombstones || {}).length > 0) {
        next.groupTombstones = mergeTombstones(single.groupTombstones, {});
      }
      out[key] = next;
      continue;
    }

    // Newer updatedAt wins for scalar fields
    const bNewer = (b.updatedAt || "") >= (val.updatedAt || "");
    const winner = bNewer ? b : val;
    const loser = bNewer ? val : b;

    const mergedPartTombstones = mergeTombstones(b.partTombstones, val.partTombstones);
    const effectivePartTombstones = mergeTombstones(mergedPartTombstones, globalPartTombstones);
    const mergedGroupTombstones = mergeTombstones(b.groupTombstones, val.groupTombstones);
    const effectiveGroupTombstones = mergeTombstones(mergedGroupTombstones, globalGroupTombstones);

    // Merge parts: union of both sides respecting tombstones — never drop a live part
    // For each id: newer createdAt/updatedAt wins for data, learned=true always wins
    const partsMap = {};
    for (const p of [...(b.parts || []), ...(val.parts || [])]) {
      if (!p) continue;
      if (!partsMap[p.id]) {
        partsMap[p.id] = p;
      } else {
        const existing = partsMap[p.id];
        const pNewer = (p.updatedAt || p.createdAt || "") >= (existing.updatedAt || existing.createdAt || "");
        const pw = pNewer ? p : existing;
        partsMap[p.id] = { ...existing, ...pw, learned: !!(p.learned || existing.learned) };
      }
    }
    const filteredParts = Object.values(partsMap).filter((p) => {
      const ts = effectivePartTombstones[String(p.id)] || effectivePartTombstones[`${key}:${p.id}`];
      return !ts || !isDeletedByTombstone(p, ts);
    });

    // Merge partGroups: union by id respecting groupTombstones
    const hasPartGroups = Array.isArray(b.partGroups) || Array.isArray(val.partGroups);
    const groupsMap = {};
    if (hasPartGroups) {
      // Iterate loser first, winner second so winner's rename/color wins on equal/newer updatedAt.
      for (const g of [...(loser.partGroups || []), ...(winner.partGroups || [])]) {
        if (!g || !g.id) continue;
        if (!groupsMap[g.id]) {
          groupsMap[g.id] = g;
        } else {
          const existing = groupsMap[g.id];
          const gNewer = (g.updatedAt || "") >= (existing.updatedAt || "");
          groupsMap[g.id] = gNewer ? { ...existing, ...g } : { ...g, ...existing };
        }
      }
    }
    const filteredGroups = Object.values(groupsMap).filter((g) => {
      const ts = effectiveGroupTombstones[String(g.id)] || effectiveGroupTombstones[`${key}:${g.id}`];
      return !ts || !isDeletedByTombstone(g, ts);
    });

    // Merge recitAttempts: concat + dedupe by date
    const attemptsMap = {};
    for (const a of [...(b.recitAttempts || []), ...(val.recitAttempts || [])]) {
      attemptsMap[a.date] = a;
    }

    // Merge wordsLearned: true wins
    const wl = { ...(b.wordsLearned || {}), ...(val.wordsLearned || {}) };
    const wordRevisionHistory = mergeWordRevisionHistory(b.wordRevisionHistory, val.wordRevisionHistory);
    for (const k of Object.keys(b.wordsLearned || {})) {
      if (b.wordsLearned[k]) wl[k] = true;
    }

    out[key] = {
      ...loser,
      ...winner,
      learned: b.learned || val.learned,
      learnedAt: b.learnedAt || val.learnedAt,
      createdAt:
        b.createdAt && val.createdAt
          ? b.createdAt < val.createdAt
            ? b.createdAt
            : val.createdAt
          : b.createdAt || val.createdAt,
      updatedAt:
        b.updatedAt && val.updatedAt
          ? b.updatedAt > val.updatedAt
            ? b.updatedAt
            : val.updatedAt
          : b.updatedAt || val.updatedAt,
      readCount: Math.max(b.readCount || 0, val.readCount || 0),
      firstReadAt: b.firstReadAt && val.firstReadAt ? (b.firstReadAt < val.firstReadAt ? b.firstReadAt : val.firstReadAt) : (b.firstReadAt || val.firstReadAt),
      lastReadAt: b.lastReadAt && val.lastReadAt ? (b.lastReadAt > val.lastReadAt ? b.lastReadAt : val.lastReadAt) : (b.lastReadAt || val.lastReadAt),
      readDates: Array.from(new Set([...(b.readDates || []), ...(val.readDates || [])])).sort().slice(-50),
      ...(wordRevisionHistory ? { wordRevisionHistory } : {}),
      firstLearnedAt: b.firstLearnedAt && val.firstLearnedAt ? (b.firstLearnedAt < val.firstLearnedAt ? b.firstLearnedAt : val.firstLearnedAt) : (b.firstLearnedAt || val.firstLearnedAt),
      lastLearnedAt: b.lastLearnedAt && val.lastLearnedAt ? (b.lastLearnedAt > val.lastLearnedAt ? b.lastLearnedAt : val.lastLearnedAt) : (b.lastLearnedAt || val.lastLearnedAt),
      firstCutAt: b.firstCutAt && val.firstCutAt ? (b.firstCutAt < val.firstCutAt ? b.firstCutAt : val.firstCutAt) : (b.firstCutAt || val.firstCutAt),
      lastCutAt: b.lastCutAt && val.lastCutAt ? (b.lastCutAt > val.lastCutAt ? b.lastCutAt : val.lastCutAt) : (b.lastCutAt || val.lastCutAt),
      firstWordLearnedAt: b.firstWordLearnedAt && val.firstWordLearnedAt ? (b.firstWordLearnedAt < val.firstWordLearnedAt ? b.firstWordLearnedAt : val.firstWordLearnedAt) : (b.firstWordLearnedAt || val.firstWordLearnedAt),
      lastWordLearnedAt: b.lastWordLearnedAt && val.lastWordLearnedAt ? (b.lastWordLearnedAt > val.lastWordLearnedAt ? b.lastWordLearnedAt : val.lastWordLearnedAt) : (b.lastWordLearnedAt || val.lastWordLearnedAt),
      firstRevisedAt: b.firstRevisedAt && val.firstRevisedAt ? (b.firstRevisedAt < val.firstRevisedAt ? b.firstRevisedAt : val.firstRevisedAt) : (b.firstRevisedAt || val.firstRevisedAt),
      lastRevisedAt: b.lastRevisedAt && val.lastRevisedAt ? (b.lastRevisedAt > val.lastRevisedAt ? b.lastRevisedAt : val.lastRevisedAt) : (b.lastRevisedAt || val.lastRevisedAt),
      ...(hasPartGroups ? { partGroups: filteredGroups } : {}),
      ...(Object.keys(mergedPartTombstones).length > 0 ? { partTombstones: mergedPartTombstones } : {}),
      ...(Object.keys(mergedGroupTombstones).length > 0 ? { groupTombstones: mergedGroupTombstones } : {}),
      parts: filteredParts,
      recitAttempts: Object.values(attemptsMap)
        .sort((a, z) => (a.date < z.date ? -1 : 1))
        .slice(-50),
      wordsLearned: wl,
    };
  }
  return stripUndefinedDeep(out);
}

export function mergeActivity(base, incoming) {
  const out = { ...base };
  for (const [date, v] of Object.entries(incoming)) {
    if (!out[date]) {
      out[date] = v;
      continue;
    }
    const bNewer = (out[date].updatedAt || "") >= (v.updatedAt || "");
    out[date] = {
      ayatsRead: Math.max(out[date].ayatsRead || 0, v.ayatsRead || 0),
      partsLearned: Math.max(out[date].partsLearned || 0, v.partsLearned || 0),
      ayatsLearned: Math.max(out[date].ayatsLearned || 0, v.ayatsLearned || 0),
      createdAt: out[date].createdAt || v.createdAt,
      updatedAt: bNewer ? out[date].updatedAt : v.updatedAt,
    };
  }
  return out;
}

export function mergeCollections(base, incoming, options = {}) {
  const safeBase = Array.isArray(base) ? base : [];
  const safeIncoming = Array.isArray(incoming) ? incoming : [];
  const collectionTombstones = options?.tombstones?.[TOMBSTONE_SCOPES.COLLECTIONS] || {};
  const globalAyatTombstones = options?.tombstones?.[TOMBSTONE_SCOPES.COLLECTION_AYATS] || {};

  const byId = new Map();
  const order = [];
  const ingest = (list) => {
    for (const col of list) {
      if (!col || typeof col !== "object") continue;
      const cid = String(col.id);
      const incomingAyats = Array.isArray(col.ayats) ? col.ayats : [];
      if (!byId.has(cid)) {
        const clone = {
          ...col,
          ayats: [...incomingAyats],
          ...(col.ayatTombstones ? { ayatTombstones: mergeTombstones(col.ayatTombstones, {}) } : {}),
        };
        byId.set(cid, clone);
        order.push(cid);
        continue;
      }
      const existing = byId.get(cid);
      const existingNewer = (existing.updatedAt || "") >= (col.updatedAt || "");
      const winner = existingNewer ? existing : col;
      const loser = existingNewer ? col : existing;
      const mergedAyatTs = mergeTombstones(existing.ayatTombstones, col.ayatTombstones);
      const ayatMap = new Map();
      for (const a of [...(existing.ayats || []), ...incomingAyats]) {
        if (!a || typeof a !== "object") continue;
        const k = `${a.surahNum}:${a.ayatNum}`;
        const prevA = ayatMap.get(k);
        if (!prevA || (a.updatedAt || a.addedAt || "") >= (prevA.updatedAt || prevA.addedAt || "")) {
          ayatMap.set(k, a);
        }
      }
      const next = {
        ...existing,
        name: winner.name ?? loser.name,
        ayats: [...ayatMap.values()],
      };
      const nextColor = winner.color || loser.color;
      if (nextColor) next.color = nextColor;
      if (winner.updatedAt || loser.updatedAt) {
        next.updatedAt = winner.updatedAt || loser.updatedAt;
      }
      if (Object.keys(mergedAyatTs).length > 0) {
        next.ayatTombstones = mergedAyatTs;
      }
      byId.set(cid, next);
    }
  };
  ingest(safeBase);
  ingest(safeIncoming);

  const out = [];
  for (const cid of order) {
    const col = byId.get(cid);
    if (!col) continue;
    const colTs = collectionTombstones[cid];
    if (colTs && isDeletedByTombstone(col, colTs)) continue;
    const effectiveAyatTs = mergeTombstones(col.ayatTombstones, globalAyatTombstones);
    const filteredAyats = col.ayats.filter((a) => {
      if (!a || typeof a !== "object") return false;
      const k = `${a.surahNum}:${a.ayatNum}`;
      const ts = effectiveAyatTs[`${cid}:${k}`] || effectiveAyatTs[k];
      return !ts || !isDeletedByTombstone(a, ts);
    });
    const finalCol = { ...col, ayats: filteredAyats };
    if (col.ayatTombstones && Object.keys(col.ayatTombstones).length > 0) {
      finalCol.ayatTombstones = col.ayatTombstones;
    }
    out.push(finalCol);
  }
  return out;
}


export const syncLogEntries = [];

export function addSyncLog(type, msg) {
  const time = new Date().toLocaleTimeString();
  const entry = { date: time, time, type, msg };
  syncLogEntries.unshift(entry);
  if (syncLogEntries.length > 50) syncLogEntries.length = 50;
  window.__syncLogListeners?.forEach(fn => fn([...syncLogEntries]));
}
