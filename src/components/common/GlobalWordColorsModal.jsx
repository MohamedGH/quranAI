import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_GLOBAL_WORD_TYPES,
  DEFAULT_SERVER_WORD_TYPE_FILES,
  DEFAULT_WORD_STYLE,
  ROOT_HIGHLIGHT_SCOPES,
  WORD_BG_MODES,
  WORD_BORDER_STYLES,
  WORD_HIDE_MODES,
  WORD_ICON_OPTIONS,
  WORD_MATCH_TYPES,
  WORD_SCALE_OPTIONS,
  WORD_UNDERLINE_STYLES,
  buildGlobalWordVisualStyle,
  buildWordTypeLookupMap,
  computeSavedWordOccurrences,
  fetchServerWordTypeCatalog,
  fetchWordTypesFromServerFile,
  formatWordStyleSummary,
  hasExtraWordStyle,
  normalizeWordStyle,
  parseWordTypeWordsInput,
} from "../../utils/partGroupSelection.js";
import { SURAH_INFO } from "../../utils/arabicUtils.js";

const defaultNormalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

const GLOBAL_WORD_COLOR_PRESETS = [
  "#ffd166",
  "#5bc8f5",
  "#6fcf9a",
  "#ff7eb3",
  "#c878ff",
  "#f59e0b",
  "#e05a5a",
  "#2dd4bf",
];

const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};
const splitAyatWords = (text) => (text ? String(text).split(/\s+/).filter(Boolean) : []);
const getAyahNumber = (ayah) => Number(ayah?.numberInSurah ?? ayah?.num ?? 0);

function WordStyleFields({
  value,
  color,
  groups = EMPTY_ARRAY,
  prefix = "style",
  onChange,
  showLabel = true,
  showGroup = true,
  previewText = "بِسْمِ",
}) {
  const style = normalizeWordStyle({ ...value, color });
  const visual = buildGlobalWordVisualStyle({ color: style.color, style });
  const selectStyle = {
    background: "var(--surface)",
    color: "var(--text)",
    border: "1px solid var(--border2)",
    borderRadius: 6,
    padding: "4px 6px",
    fontSize: 10,
    minWidth: 0,
  };
  const labelStyle = {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    fontSize: 9,
    color: "var(--text3)",
    flex: "1 1 110px",
    minWidth: 0,
  };
  const toggleChipStyle = (active) => ({
    padding: "3px 7px",
    borderRadius: 6,
    fontSize: 9.5,
    cursor: "pointer",
    border: active ? `1px solid ${style.color}` : "1px solid var(--border2)",
    background: active ? `${style.color}24` : "var(--surface)",
    color: active ? style.color : "var(--text2)",
    fontWeight: active ? 700 : 500,
  });

  return (
    <div data-testid={`${prefix}-fields`} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <label style={labelStyle}>
          <span>Fond</span>
          <select
            data-testid={`${prefix}-bg-mode`}
            aria-label="Style de fond"
            value={style.bgMode}
            onChange={(event) => onChange({ ...style, bgMode: event.target.value })}
            style={selectStyle}
          >
            {WORD_BG_MODES.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>
        <label style={labelStyle}>
          <span>Soulignement</span>
          <select
            data-testid={`${prefix}-underline`}
            aria-label="Style de soulignement"
            value={style.underline}
            onChange={(event) => onChange({ ...style, underline: event.target.value })}
            style={selectStyle}
          >
            {WORD_UNDERLINE_STYLES.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>
        <label style={labelStyle}>
          <span>Contour</span>
          <select
            data-testid={`${prefix}-border`}
            aria-label="Style de contour"
            value={style.border}
            onChange={(event) => onChange({ ...style, border: event.target.value })}
            style={selectStyle}
          >
            {WORD_BORDER_STYLES.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>
        <label style={labelStyle}>
          <span>Taille</span>
          <select
            data-testid={`${prefix}-scale`}
            aria-label="Taille du mot"
            value={style.scale}
            onChange={(event) => onChange({ ...style, scale: event.target.value })}
            style={selectStyle}
          >
            {WORD_SCALE_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>
        <label style={labelStyle}>
          <span>Révision</span>
          <select
            data-testid={`${prefix}-hide-mode`}
            aria-label="Mode de masquage pour la révision"
            value={style.hideMode}
            onChange={(event) => onChange({ ...style, hideMode: event.target.value })}
            style={selectStyle}
          >
            {WORD_HIDE_MODES.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
          </select>
        </label>
        <label style={labelStyle}>
          <span>Icône</span>
          <select
            data-testid={`${prefix}-icon`}
            aria-label="Icône ou pastille"
            value={style.icon}
            onChange={(event) => onChange({ ...style, icon: event.target.value })}
            style={selectStyle}
          >
            {WORD_ICON_OPTIONS.map((ic) => <option key={ic || "none"} value={ic}>{ic || "Aucune"}</option>)}
          </select>
        </label>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        <button type="button" data-testid={`${prefix}-bold`} aria-pressed={style.bold} onClick={() => onChange({ ...style, bold: !style.bold })} style={toggleChipStyle(style.bold)}>
          <strong>B</strong> Gras
        </button>
        <button type="button" data-testid={`${prefix}-glow`} aria-pressed={style.glow} onClick={() => onChange({ ...style, glow: !style.glow })} style={toggleChipStyle(style.glow)}>
          ✦ Halo
        </button>
        <button type="button" data-testid={`${prefix}-dim`} aria-pressed={style.dim} onClick={() => onChange({ ...style, dim: !style.dim })} style={toggleChipStyle(style.dim)}>
          ◌ Atténuer
        </button>
        <span
          data-testid={`${prefix}-preview`}
          lang="ar"
          dir="rtl"
          style={{
            marginLeft: "auto",
            fontFamily: "'Amiri Quran', serif",
            fontSize: 18,
            lineHeight: 1.5,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            background: "var(--surface)",
            padding: "2px 8px",
            borderRadius: 6,
            border: "1px solid var(--border)",
          }}
        >
          <span style={{ fontSize: 9, fontFamily: "inherit", color: "var(--text3)" }}>Aperçu :</span>
          <span
            style={{
              color: visual.color,
              textShadow: visual.textShadow,
              textDecoration: visual.textDecoration,
              background: visual.background,
              borderTop: visual.borderTop,
              borderRight: visual.borderRight,
              borderLeft: visual.borderLeft,
              borderRadius: visual.borderRadius,
              padding: visual.padding,
              borderBottom: visual.borderBottom,
              fontWeight: visual.fontWeight,
              fontSize: visual.fontSize,
              opacity: visual.opacity,
              filter: visual.filter,
            }}
          >
            {style.icon ? `${style.icon} ` : ""}{visual.isMasked ? "•••" : previewText}
          </span>
        </span>
      </div>

      {(showLabel || (showGroup && groups.length > 0)) && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {showLabel && (
            <input
              type="text"
              data-testid={`${prefix}-label`}
              aria-label="Étiquette ou infobulle"
              value={style.label}
              onChange={(event) => onChange({ ...style, label: event.target.value })}
              placeholder="Étiquette (ex: Nom divin, Promesse…)"
              style={{
                flex: "1 1 160px",
                minWidth: 0,
                background: "var(--surface)",
                color: "var(--text)",
                border: "1px solid var(--border2)",
                borderRadius: 6,
                padding: "5px 8px",
                fontSize: 10.5,
              }}
            />
          )}
          {showGroup && groups.length > 0 && (
            <select
              data-testid={`${prefix}-group`}
              aria-label="Groupe commun associé"
              value={style.groupId || ""}
              onChange={(event) => onChange({ ...style, groupId: event.target.value || null })}
              style={{ ...selectStyle, flex: "0 1 160px", padding: "5px 7px" }}
            >
              <option value="">Sans groupe</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>{group.name || "Bloc"}</option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Modal unifié de gestion des couleurs globales des mots et des groupes communs à tous les ayats.
 * Accessible depuis la barre d'actions d'un Ayat sélectionné ainsi que depuis le menu Outils.
 */
export function GlobalWordColorsModal({
  isOpen,
  onClose,
  ayatTarget = null,
  initialTab = "colors",
  globalWordColors = {},
  globalWordStyles = EMPTY_OBJECT,
  onUpdateWordStyle,
  globalWordRules = EMPTY_ARRAY,
  onCreateWordRule,
  onUpdateWordRule,
  onDeleteWordRule,
  rootHighlightScope = "none",
  onRootHighlightScopeChange,
  selectedHighlightRoot = null,
  onSelectedHighlightRootChange,
  selectedColor = "#ffd166",
  onSelectedColorChange,
  onUpdateWordColor,
  onClearAllWordColors,
  isWordColorModeActive = false,
  onToggleWordColorMode,
  globalPartGroups = EMPTY_ARRAY,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
  onStartGroupSelection,
  globalPhrasePatterns = EMPTY_ARRAY,
  onCreatePhrasePattern,
  onUpdatePhrasePattern,
  onDeletePhrasePattern,
  globalPartTemplates = EMPTY_ARRAY,
  onCreatePartTemplate,
  onUpdatePartTemplate,
  onDeletePartTemplate,
  normalizeWord = defaultNormalizeAr,
  surahs = EMPTY_ARRAY,
  defaultSurahNum = null,
  defaultAyatNum = 1,
  loadedSurahNum = null,
  loadedAyats = EMPTY_ARRAY,
  loadSurahAyats = null,
  loadSurahText = null,
  showSavedWordOccurrences = true,
  showVerseGroups = true,
  showWordTypes = true,
  globalWordTypes = EMPTY_ARRAY,
  selectedWordTypeId = null,
  onSelectedWordTypeIdChange,
  onCreateWordType,
  onUpdateWordType,
  onDeleteWordType,
  onAddWordsToWordType,
  onRemoveWordFromWordType,
  onToggleWordInWordType,
  onRestoreDefaultWordTypes,
  onImportWordTypes,
  serverFilesFetcher,
  verseGroups = EMPTY_ARRAY,
  onCreateVerseGroup,
  onUpdateVerseGroup,
  onDeleteVerseGroup,
  onToggleAyatInVerseGroup,
}) {
  const resolveInitialTab = (tab) => {
    if (tab === "groups" || tab === "parts") return tab;
    if (tab === "types" && showWordTypes) return "types";
    return "colors";
  };
  const [activeTab, setActiveTab] = useState(resolveInitialTab(initialTab));
  const [search, setSearch] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Selected Ayat state inside "Couleurs globales" tab
  const [selectedSurahNum, setSelectedSurahNum] = useState(null);
  const [selectedAyatNum, setSelectedAyatNum] = useState(1);
  const [fetchedAyahs, setFetchedAyahs] = useState(EMPTY_ARRAY);
  const [isLoadingAyat, setIsLoadingAyat] = useState(false);
  const [ayatLoadError, setAyatLoadError] = useState(null);
  const surahAyahsCacheRef = useRef(new Map());
  const ayatSelectorRef = useRef(null);
  const scanTokenRef = useRef(0);
  const hasInitializedSelectionRef = useRef(false);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [expandedOccurrenceWords, setExpandedOccurrenceWords] = useState(EMPTY_OBJECT);
  const [isScanningAllSurahs, setIsScanningAllSurahs] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanTotal, setScanTotal] = useState(0);
  const [scanCompleted, setScanCompleted] = useState(false);

  // Common groups management state
  const [groupSearch, setGroupSearch] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupColor, setNewGroupColor] = useState("#5bc8f5");
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [groupDraftNames, setGroupDraftNames] = useState({});
  const [groupFeedback, setGroupFeedback] = useState(null);

  // Verse groups (collections) management state
  const [newVerseGroupName, setNewVerseGroupName] = useState("");
  const [newVerseGroupColor, setNewVerseGroupColor] = useState("#c878ff");
  const [verseGroupSearch, setVerseGroupSearch] = useState("");
  const [expandedVerseGroupId, setExpandedVerseGroupId] = useState(null);
  const [confirmDeleteVerseGroupId, setConfirmDeleteVerseGroupId] = useState(null);
  const [verseGroupDraftNames, setVerseGroupDraftNames] = useState({});
  const [verseGroupPickSurah, setVerseGroupPickSurah] = useState({});
  const [verseGroupPickAyat, setVerseGroupPickAyat] = useState({});
  const [verseGroupFeedback, setVerseGroupFeedback] = useState(null);
  const [addingVerseToGroupId, setAddingVerseToGroupId] = useState(null);

  // Common parts (phrases + templates) management state
  const [newPhraseText, setNewPhraseText] = useState("");
  const [newPhraseLabel, setNewPhraseLabel] = useState("");
  const [newPhraseColor, setNewPhraseColor] = useState("#6fcf9a");
  const [newPhraseGroupId, setNewPhraseGroupId] = useState("");
  const [confirmDeletePhraseId, setConfirmDeletePhraseId] = useState(null);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateColor, setNewTemplateColor] = useState("#c878ff");
  const [newTemplateGroupId, setNewTemplateGroupId] = useState("");
  const [confirmDeleteTemplateId, setConfirmDeleteTemplateId] = useState(null);
  // Visual & functional style presets + smart word identification rules
  const [showWordStyleOptions, setShowWordStyleOptions] = useState(false);
  const [activeStyleDraft, setActiveStyleDraft] = useState(() => ({ ...DEFAULT_WORD_STYLE }));
  const [editingWordStyleKey, setEditingWordStyleKey] = useState(null);
  const [newRuleMatchType, setNewRuleMatchType] = useState("root");
  const [newRulePattern, setNewRulePattern] = useState("");
  const [newRuleStyle, setNewRuleStyle] = useState(() => ({ ...DEFAULT_WORD_STYLE, color: "#5bc8f5" }));
  const [confirmDeleteRuleId, setConfirmDeleteRuleId] = useState(null);
  const [newPhraseStyle, setNewPhraseStyle] = useState(() => ({ ...DEFAULT_WORD_STYLE, color: "#6fcf9a" }));
  const [showPhraseStyleOptions, setShowPhraseStyleOptions] = useState(false);
  const [partsFeedback, setPartsFeedback] = useState(null);

  // Word types (Sujet, Verbe, Liaison, ...) management state
  const [localSelectedWordTypeId, setLocalSelectedWordTypeId] = useState(null);
  const [wordTypeSearch, setWordTypeSearch] = useState("");
  const [newWordTypeName, setNewWordTypeName] = useState("");
  const [newWordTypeColor, setNewWordTypeColor] = useState("#5bc8f5");
  const [newWordTypeWords, setNewWordTypeWords] = useState("");
  const [wordTypeDraftNames, setWordTypeDraftNames] = useState({});
  const [wordTypeAddInputs, setWordTypeAddInputs] = useState({});
  const [editingWordTypeStyleId, setEditingWordTypeStyleId] = useState(null);
  const [pickingAyatWordsTypeId, setPickingAyatWordsTypeId] = useState(null);
  const [confirmDeleteWordTypeId, setConfirmDeleteWordTypeId] = useState(null);
  const [wordTypeFeedback, setWordTypeFeedback] = useState(null);
  const [serverWordTypeFiles, setServerWordTypeFiles] = useState(() => DEFAULT_SERVER_WORD_TYPE_FILES.map((item) => ({ ...item })));
  const [selectedServerFilePath, setSelectedServerFilePath] = useState(DEFAULT_SERVER_WORD_TYPE_FILES[0]?.path || "/word-types/grammaire-arabe-base.json");
  const [serverImportMode, setServerImportMode] = useState("merge");
  const [isLoadingServerWordTypes, setIsLoadingServerWordTypes] = useState(false);
  const [serverWordTypeError, setServerWordTypeError] = useState(null);

  const safeColors = globalWordColors && typeof globalWordColors === "object" ? globalWordColors : {};
  const safeWordStyles = globalWordStyles && typeof globalWordStyles === "object" ? globalWordStyles : {};
  const safeWordRules = useMemo(
    () => (Array.isArray(globalWordRules) ? globalWordRules : EMPTY_ARRAY),
    [globalWordRules]
  );
  const safeWordTypes = useMemo(
    () => (Array.isArray(globalWordTypes) ? globalWordTypes.filter((t) => t && t.id) : EMPTY_ARRAY),
    [globalWordTypes]
  );
  const effectiveSelectedWordTypeId = onSelectedWordTypeIdChange ? selectedWordTypeId : localSelectedWordTypeId;
  const setEffectiveSelectedWordTypeId = (nextId) => {
    if (onSelectedWordTypeIdChange) onSelectedWordTypeIdChange(nextId || null);
    else setLocalSelectedWordTypeId(nextId || null);
  };
  const selectedWordType = useMemo(
    () => (effectiveSelectedWordTypeId ? safeWordTypes.find((t) => t.id === effectiveSelectedWordTypeId) || null : null),
    [safeWordTypes, effectiveSelectedWordTypeId]
  );
  const activeNewWordTypeHex = /^#[0-9a-f]{6}$/i.test(newWordTypeColor) ? newWordTypeColor : "#5bc8f5";
  const totalCount = Object.keys(safeColors).length;
  const activeHex = /^#[0-9a-f]{6}$/i.test(selectedColor) ? selectedColor : "#ffd166";

  const safeGroups = useMemo(
    () => (Array.isArray(globalPartGroups) ? globalPartGroups : EMPTY_ARRAY),
    [globalPartGroups]
  );
  const groupsCount = safeGroups.length;
  const safeVerseGroups = useMemo(
    () => (Array.isArray(verseGroups) ? verseGroups : EMPTY_ARRAY),
    [verseGroups]
  );
  const verseGroupsCount = safeVerseGroups.length;
  const filteredVerseGroups = useMemo(() => {
    const query = verseGroupSearch.trim().toLocaleLowerCase();
    return safeVerseGroups.filter((group) => {
      if (!query) return true;
      return String(group?.name || "").toLocaleLowerCase().includes(query);
    });
  }, [safeVerseGroups, verseGroupSearch]);
  const totalVersesInGroups = useMemo(
    () => safeVerseGroups.reduce((sum, group) => sum + (Array.isArray(group?.ayats) ? group.ayats.length : 0), 0),
    [safeVerseGroups]
  );
  const activeNewVerseGroupHex = /^#[0-9a-f]{6}$/i.test(newVerseGroupColor) ? newVerseGroupColor : "#c878ff";
  const safePhrases = useMemo(
    () => (Array.isArray(globalPhrasePatterns) ? globalPhrasePatterns : EMPTY_ARRAY),
    [globalPhrasePatterns]
  );
  const safeTemplates = useMemo(
    () => (Array.isArray(globalPartTemplates) ? globalPartTemplates : EMPTY_ARRAY),
    [globalPartTemplates]
  );
  const commonPartsCount = safePhrases.length + safeTemplates.length;
  const activeNewGroupHex = /^#[0-9a-f]{6}$/i.test(newGroupColor) ? newGroupColor : "#5bc8f5";
  const activeNewPhraseHex = /^#[0-9a-f]{6}$/i.test(newPhraseColor) ? newPhraseColor : "#6fcf9a";
  const activeNewTemplateHex = /^#[0-9a-f]{6}$/i.test(newTemplateColor) ? newTemplateColor : "#c878ff";

  const managedEntries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return Object.entries(safeColors)
      .filter(([word]) => !query || word.toLocaleLowerCase().includes(query))
      .sort(([a], [b]) => a.localeCompare(b, "ar"));
  }, [safeColors, search]);

  const filteredGroups = useMemo(() => {
    const query = groupSearch.trim().toLocaleLowerCase();
    return safeGroups.filter((group) => {
      if (!query) return true;
      return String(group?.name || "").toLocaleLowerCase().includes(query);
    });
  }, [safeGroups, groupSearch]);

  const safeSurahs = useMemo(() => (Array.isArray(surahs) ? surahs : EMPTY_ARRAY), [surahs]);
  const safeLoadedAyats = useMemo(() => (Array.isArray(loadedAyats) ? loadedAyats : EMPTY_ARRAY), [loadedAyats]);
  const matchingLoadedAyats = Number(loadedSurahNum) === Number(selectedSurahNum) && safeLoadedAyats.length > 0
    ? safeLoadedAyats
    : null;

  const wordTypeLookupMap = useMemo(
    () => buildWordTypeLookupMap(safeWordTypes, normalizeWord),
    [safeWordTypes, normalizeWord]
  );
  const filteredWordTypes = useMemo(() => {
    const rawQuery = wordTypeSearch.trim();
    if (!rawQuery) return safeWordTypes;
    const lower = rawQuery.toLocaleLowerCase();
    const normQuery = normalizeWord(rawQuery);
    return safeWordTypes.filter((wordType) => {
      if (String(wordType?.name || "").toLocaleLowerCase().includes(lower)) return true;
      return Array.isArray(wordType?.words) && wordType.words.some((word) => {
        const wLower = String(word || "").toLocaleLowerCase();
        const wNorm = normalizeWord(word);
        return wLower.includes(lower) || (normQuery && wNorm.includes(normQuery));
      });
    });
  }, [safeWordTypes, wordTypeSearch, normalizeWord]);
  const hasMissingDefaultWordTypes = useMemo(() => {
    const existingIds = new Set(safeWordTypes.map((t) => String(t.id)));
    return DEFAULT_GLOBAL_WORD_TYPES.some((def) => !existingIds.has(def.id));
  }, [safeWordTypes]);

  const savedWordKeys = useMemo(() => Object.keys(safeColors), [safeColors]);

  const occurrenceData = useMemo(() => {
    if (!isOpen || !showSavedWordOccurrences || savedWordKeys.length === 0) {
      return { byWord: new Map(), scannedSurahNums: [] };
    }
    const ayatsBySurah = new Map();
    if (Number(loadedSurahNum) > 0 && safeLoadedAyats.length > 0) {
      ayatsBySurah.set(Number(loadedSurahNum), safeLoadedAyats);
    }
    for (const [surahKey, ayahsList] of surahAyahsCacheRef.current.entries()) {
      if (!ayatsBySurah.has(Number(surahKey)) && Array.isArray(ayahsList) && ayahsList.length > 0) {
        ayatsBySurah.set(Number(surahKey), ayahsList);
      }
    }
    if (
      ayatTarget?.surahNum &&
      ayatTarget?.ayatNum &&
      Array.isArray(ayatTarget.words) &&
      ayatTarget.words.length > 0
    ) {
      const targetSurahNum = Number(ayatTarget.surahNum);
      const existing = ayatsBySurah.get(targetSurahNum);
      const targetEntry = { numberInSurah: Number(ayatTarget.ayatNum), words: ayatTarget.words };
      ayatsBySurah.set(targetSurahNum, existing ? [targetEntry, ...existing] : [targetEntry]);
    }
    return computeSavedWordOccurrences({
      words: savedWordKeys,
      ayatsBySurah,
      surahs: safeSurahs,
      normalizeWord,
    });
  }, [
    isOpen,
    showSavedWordOccurrences,
    savedWordKeys,
    loadedSurahNum,
    safeLoadedAyats,
    safeSurahs,
    normalizeWord,
    ayatTarget?.surahNum,
    ayatTarget?.ayatNum,
    ayatTarget?.words,
    cacheVersion,
  ]);

  useEffect(() => {
    if (!isOpen) {
      hasInitializedSelectionRef.current = false;
      scanTokenRef.current += 1;
      setIsScanningAllSurahs(false);
      setScanProgress(0);
      setScanTotal(0);
      setScanCompleted(false);
      setExpandedOccurrenceWords(EMPTY_OBJECT);
      setConfirmClearAll(false);
      setSearch("");
      setGroupSearch("");
      setNewGroupName("");
      setConfirmDeleteGroupId(null);
      setGroupDraftNames({});
      setGroupFeedback(null);
      setNewVerseGroupName("");
      setVerseGroupSearch("");
      setExpandedVerseGroupId(null);
      setConfirmDeleteVerseGroupId(null);
      setVerseGroupDraftNames({});
      setVerseGroupPickSurah({});
      setVerseGroupPickAyat({});
      setVerseGroupFeedback(null);
      setAddingVerseToGroupId(null);
      setNewPhraseText("");
      setNewPhraseLabel("");
      setNewPhraseGroupId("");
      setConfirmDeletePhraseId(null);
      setNewTemplateName("");
      setNewTemplateGroupId("");
      setConfirmDeleteTemplateId(null);
      setPartsFeedback(null);
      setEditingWordStyleKey(null);
      setConfirmDeleteRuleId(null);
      setNewRulePattern("");
      setWordTypeSearch("");
      setNewWordTypeName("");
      setNewWordTypeWords("");
      setWordTypeDraftNames({});
      setWordTypeAddInputs({});
      setEditingWordTypeStyleId(null);
      setPickingAyatWordsTypeId(null);
      setConfirmDeleteWordTypeId(null);
      setWordTypeFeedback(null);
      setIsLoadingServerWordTypes(false);
      setServerWordTypeError(null);
      setAyatLoadError(null);
      setIsLoadingAyat(false);
      return undefined;
    }
    if (!hasInitializedSelectionRef.current) {
      hasInitializedSelectionRef.current = true;
      setActiveTab(resolveInitialTab(initialTab));
      if (ayatTarget?.surahNum) {
        setSelectedSurahNum(Number(ayatTarget.surahNum));
        setSelectedAyatNum(Number(ayatTarget.ayatNum) || 1);
      } else if (defaultSurahNum) {
        setSelectedSurahNum(Number(defaultSurahNum));
        setSelectedAyatNum(Number(defaultAyatNum) || 1);
      } else if (safeSurahs.length > 0) {
        setSelectedSurahNum(Number(safeSurahs[0].number));
        setSelectedAyatNum(1);
      } else {
        setSelectedSurahNum(null);
        setSelectedAyatNum(1);
      }
      setAyatLoadError(null);
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, initialTab, ayatTarget?.surahNum, ayatTarget?.ayatNum, defaultSurahNum, defaultAyatNum, safeSurahs, onClose]);

  const isTargetAyatSelected = Boolean(
    ayatTarget?.surahNum &&
    ayatTarget?.ayatNum &&
    Number(ayatTarget.surahNum) === Number(selectedSurahNum) &&
    Number(ayatTarget.ayatNum) === Number(selectedAyatNum) &&
    Array.isArray(ayatTarget.words) &&
    ayatTarget.words.length > 0
  );

  useEffect(() => {
    if (!isOpen || !selectedSurahNum) {
      setFetchedAyahs(EMPTY_ARRAY);
      setIsLoadingAyat(false);
      setAyatLoadError(null);
      return undefined;
    }
    if (isTargetAyatSelected) {
      setIsLoadingAyat(false);
      setAyatLoadError(null);
      return undefined;
    }
    if (matchingLoadedAyats) {
      setFetchedAyahs(matchingLoadedAyats);
      setIsLoadingAyat(false);
      setAyatLoadError(null);
      return undefined;
    }
    const cached = surahAyahsCacheRef.current.get(Number(selectedSurahNum));
    if (cached && cached.length > 0) {
      setFetchedAyahs(cached);
      setIsLoadingAyat(false);
      setAyatLoadError(null);
      return undefined;
    }
    if (typeof loadSurahAyats !== "function") {
      setFetchedAyahs(EMPTY_ARRAY);
      setIsLoadingAyat(false);
      setAyatLoadError(null);
      return undefined;
    }

    let cancelled = false;
    setIsLoadingAyat(true);
    setAyatLoadError(null);
    setFetchedAyahs(EMPTY_ARRAY);
    Promise.resolve(loadSurahAyats(Number(selectedSurahNum)))
      .then((result) => {
        if (cancelled) return;
        const ayahsList = Array.isArray(result) ? result : (Array.isArray(result?.ayahs) ? result.ayahs : EMPTY_ARRAY);
        if (ayahsList.length > 0) {
          surahAyahsCacheRef.current.set(Number(selectedSurahNum), ayahsList);
          setCacheVersion((v) => v + 1);
          setFetchedAyahs(ayahsList);
          setAyatLoadError(null);
        } else {
          setFetchedAyahs(EMPTY_ARRAY);
          setAyatLoadError("Impossible de charger les versets de cette sourate.");
        }
        setIsLoadingAyat(false);
      })
      .catch(() => {
        if (cancelled) return;
        setFetchedAyahs(EMPTY_ARRAY);
        setAyatLoadError("Impossible de charger les versets de cette sourate.");
        setIsLoadingAyat(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedSurahNum, isTargetAyatSelected, matchingLoadedAyats, loadSurahAyats]);

  const activeSurahMeta = useMemo(
    () => safeSurahs.find((s) => Number(s.number) === Number(selectedSurahNum)) || null,
    [safeSurahs, selectedSurahNum]
  );

  const selectedAyatObj = useMemo(() => {
    if (!selectedSurahNum || !selectedAyatNum) return null;
    return fetchedAyahs.find((a) => getAyahNumber(a) === Number(selectedAyatNum)) || null;
  }, [fetchedAyahs, selectedSurahNum, selectedAyatNum]);

  const totalAyatsInSurah = useMemo(() => {
    if (activeSurahMeta?.numberOfAyahs) return Number(activeSurahMeta.numberOfAyahs);
    if (fetchedAyahs.length > 0) return fetchedAyahs.length;
    if (isTargetAyatSelected) return Number(ayatTarget.ayatNum);
    return 0;
  }, [activeSurahMeta, fetchedAyahs.length, isTargetAyatSelected, ayatTarget?.ayatNum]);

  const displayedAyatWords = useMemo(() => {
    if (isTargetAyatSelected) return ayatTarget.words;
    if (selectedAyatObj?.text) return splitAyatWords(selectedAyatObj.text);
    return EMPTY_ARRAY;
  }, [isTargetAyatSelected, ayatTarget?.words, selectedAyatObj?.text]);

  const canScanAllSurahs = Boolean(
    safeSurahs.length > 0 && (typeof loadSurahText === "function" || typeof loadSurahAyats === "function")
  );

  const handleStopScan = () => {
    scanTokenRef.current += 1;
    setIsScanningAllSurahs(false);
  };

  const handleScanAllSurahs = async () => {
    if (!canScanAllSurahs || isScanningAllSurahs) return;
    const fetcher = typeof loadSurahText === "function" ? loadSurahText : loadSurahAyats;
    const targetSurahNums = safeSurahs
      .map((s) => Number(s?.number))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (targetSurahNums.length === 0) return;

    const token = ++scanTokenRef.current;
    setIsScanningAllSurahs(true);
    setScanCompleted(false);
    setScanProgress(0);
    setScanTotal(targetSurahNums.length);

    let done = 0;
    const BATCH_SIZE = 6;
    for (let i = 0; i < targetSurahNums.length; i += BATCH_SIZE) {
      if (scanTokenRef.current !== token) return;
      const batch = targetSurahNums.slice(i, i + BATCH_SIZE);
      let updatedCache = false;
      await Promise.all(batch.map(async (surahNum) => {
        try {
          if (surahNum === Number(loadedSurahNum) && safeLoadedAyats.length > 0) {
            return;
          }
          const existing = surahAyahsCacheRef.current.get(surahNum);
          if (Array.isArray(existing) && existing.length > 0) {
            return;
          }
          const result = await Promise.resolve(fetcher(surahNum));
          if (scanTokenRef.current !== token) return;
          const ayahsList = Array.isArray(result)
            ? result
            : (Array.isArray(result?.ayahs) ? result.ayahs : EMPTY_ARRAY);
          if (ayahsList.length > 0) {
            surahAyahsCacheRef.current.set(surahNum, ayahsList);
            updatedCache = true;
          }
        } catch {
          // Ignore individual surah fetch errors during background scan
        }
      }));
      if (scanTokenRef.current !== token) return;
      done = Math.min(targetSurahNums.length, i + batch.length);
      setScanProgress(done);
      if (updatedCache) {
        setCacheVersion((v) => v + 1);
      }
    }

    if (scanTokenRef.current === token) {
      setIsScanningAllSurahs(false);
      setScanCompleted(true);
    }
  };

  const handleJumpToOccurrence = (surahNum, ayatNum) => {
    if (!Number.isFinite(Number(surahNum)) || !Number.isFinite(Number(ayatNum))) return;
    setSelectedSurahNum(Number(surahNum));
    setSelectedAyatNum(Number(ayatNum));
    ayatSelectorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  };

  const resolveSurahInfo = (surahNum) => {
    const n = Number(surahNum);
    const meta = safeSurahs.find((s) => Number(s?.number) === n) || null;
    const fallback = SURAH_INFO[n - 1] || null;
    return {
      surahNum: n,
      surahEn: meta?.englishName || meta?.frenchName || fallback?.en || `Sourate ${n}`,
      surahAr: meta?.name || fallback?.ar || "",
      numberOfAyahs: Number(meta?.numberOfAyahs || fallback?.count || 0),
    };
  };

  const buildCurrentAyatEntry = () => {
    const targetSurah = Number(selectedSurahNum || ayatTarget?.surahNum || 0);
    const targetAyat = Number(selectedAyatNum || ayatTarget?.ayatNum || 0);
    if (!targetSurah || !targetAyat) return null;
    const info = resolveSurahInfo(targetSurah);
    const text = isTargetAyatSelected
      ? (ayatTarget.words || []).join(" ")
      : (selectedAyatObj?.text || "");
    return {
      surahNum: targetSurah,
      surahEn: info.surahEn,
      ayatNum: targetAyat,
      text,
      number: selectedAyatObj?.number || null,
    };
  };

  const resolveAyatEntryForAdd = async (rawSurahNum, rawAyatNum) => {
    const sNum = Number(rawSurahNum);
    const aNum = Number(rawAyatNum);
    if (!Number.isFinite(sNum) || sNum <= 0 || !Number.isFinite(aNum) || aNum <= 0) return null;
    const info = resolveSurahInfo(sNum);
    let text = "";
    let globalNumber = null;

    if (Number(ayatTarget?.surahNum) === sNum && Number(ayatTarget?.ayatNum) === aNum && Array.isArray(ayatTarget?.words)) {
      text = ayatTarget.words.join(" ");
    }

    const fromLoaded = Number(loadedSurahNum) === sNum
      ? safeLoadedAyats.find((a) => getAyahNumber(a) === aNum)
      : null;
    const fromCache = surahAyahsCacheRef.current.get(sNum)?.find?.((a) => getAyahNumber(a) === aNum) || null;
    const match = fromLoaded || fromCache;
    if (match) {
      if (!text && match.text) text = match.text;
      if (match.number) globalNumber = match.number;
    } else if (!text) {
      const fetcher = typeof loadSurahText === "function" ? loadSurahText : loadSurahAyats;
      if (typeof fetcher === "function") {
        try {
          const result = await Promise.resolve(fetcher(sNum));
          const list = Array.isArray(result) ? result : (Array.isArray(result?.ayahs) ? result.ayahs : EMPTY_ARRAY);
          if (list.length > 0) {
            surahAyahsCacheRef.current.set(sNum, list);
            setCacheVersion((v) => v + 1);
            const found = list.find((a) => getAyahNumber(a) === aNum);
            if (found?.text) text = found.text;
            if (found?.number) globalNumber = found.number;
          }
        } catch {
          // Allow adding the verse reference even if text fetch fails offline
        }
      }
    }

    return {
      surahNum: sNum,
      surahEn: info.surahEn,
      ayatNum: aNum,
      text,
      number: globalNumber,
    };
  };

  const isAyatInVerseGroup = (group, surahNum, ayatNum) => {
    const key = `${Number(surahNum)}:${Number(ayatNum)}`;
    return Array.isArray(group?.ayats) && group.ayats.some((a) => `${Number(a.surahNum)}:${Number(a.ayatNum)}` === key);
  };

  const handleCreateVerseGroupSubmit = (event) => {
    event.preventDefault();
    const trimmed = newVerseGroupName.trim();
    if (!trimmed) return;
    onCreateVerseGroup?.(trimmed, activeNewVerseGroupHex);
    setNewVerseGroupName("");
    setVerseGroupFeedback(`Groupe de versets « ${trimmed} » créé.`);
  };

  const handleVerseGroupNameChange = (groupId, value) => {
    setVerseGroupDraftNames((prev) => ({ ...prev, [groupId]: value }));
    const trimmed = value.trim();
    if (trimmed) {
      onUpdateVerseGroup?.(groupId, { name: trimmed });
    }
  };

  const handleVerseGroupNameBlur = (groupId) => {
    setVerseGroupDraftNames((prev) => {
      if (!(groupId in prev)) return prev;
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
  };

  const handleAddPickedVerseToGroup = async (group) => {
    if (!onToggleAyatInVerseGroup) return;
    const defaultPickSurah = selectedSurahNum || ayatTarget?.surahNum || (safeSurahs[0] ? Number(safeSurahs[0].number) : 1);
    const sNum = Number(verseGroupPickSurah[group.id] ?? defaultPickSurah);
    const aNum = Number(verseGroupPickAyat[group.id] ?? 1);
    if (!sNum || !aNum) return;
    if (isAyatInVerseGroup(group, sNum, aNum)) {
      setVerseGroupFeedback(`S.${sNum} · V.${aNum} est déjà dans « ${group.name} ».`);
      return;
    }
    setAddingVerseToGroupId(group.id);
    try {
      const entry = await resolveAyatEntryForAdd(sNum, aNum);
      if (!entry) return;
      onToggleAyatInVerseGroup(group.id, entry);
      setVerseGroupFeedback(`S.${entry.surahNum} ${entry.surahEn} · v.${entry.ayatNum} ajouté à « ${group.name} ».`);
    } finally {
      setAddingVerseToGroupId(null);
    }
  };

  if (!isOpen) return null;

  const hasAyatTarget = Boolean(ayatTarget?.surahNum && ayatTarget?.ayatNum);
  const showAyatSelector = safeSurahs.length > 0;
  const currentVerseEntry = buildCurrentAyatEntry();
  const canManageVerseGroups = Boolean(
    showVerseGroups && (typeof onCreateVerseGroup === "function" || verseGroupsCount > 0)
  );
  const coloredWordsInAyatCount = displayedAyatWords.reduce((count, word) => {
    const normalized = normalizeWord(word);
    return normalized && safeColors[normalized] ? count + 1 : count;
  }, 0);
  const ayatLabel = selectedSurahNum && selectedAyatNum
    ? `S.${selectedSurahNum} · V.${selectedAyatNum}`
    : (hasAyatTarget ? `S.${ayatTarget.surahNum} · V.${ayatTarget.ayatNum}` : null);

  const handleCreateGroupSubmit = (event) => {
    event.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    onCreateGroup?.(trimmed, activeNewGroupHex);
    setNewGroupName("");
    setGroupFeedback(`Groupe « ${trimmed} » créé.`);
  };

  const handleGroupNameChange = (groupId, value) => {
    setGroupDraftNames((prev) => ({ ...prev, [groupId]: value }));
    const trimmed = value.trim();
    if (trimmed) {
      onUpdateGroup?.(groupId, { name: trimmed });
    }
  };

  const handleGroupNameBlur = (groupId) => {
    setGroupDraftNames((prev) => {
      if (!(groupId in prev)) return prev;
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
  };

  const handleCreateRuleSubmit = (event) => {
    event.preventDefault();
    const pattern = newRulePattern.trim();
    if (!pattern) return;
    onCreateWordRule?.({
      ...normalizeWordStyle(newRuleStyle, newRuleStyle.color || "#5bc8f5"),
      matchType: newRuleMatchType,
      pattern,
    });
    setNewRulePattern("");
  };

  const handleCreatePhraseSubmit = (event) => {
    event.preventDefault();
    const text = newPhraseText.trim();
    if (!text) return;
    const stylePayload = showPhraseStyleOptions || hasExtraWordStyle(newPhraseStyle)
      ? {
        bgMode: newPhraseStyle.bgMode,
        underline: newPhraseStyle.underline,
        border: newPhraseStyle.border,
        bold: newPhraseStyle.bold,
        scale: newPhraseStyle.scale,
        dim: newPhraseStyle.dim,
        glow: newPhraseStyle.glow,
        icon: newPhraseStyle.icon,
        hideMode: newPhraseStyle.hideMode,
      }
      : {};
    onCreatePhrasePattern?.({
      text,
      label: newPhraseLabel.trim(),
      color: activeNewPhraseHex,
      groupId: newPhraseGroupId || null,
      ...stylePayload,
    });
    setNewPhraseText("");
    setNewPhraseLabel("");
    setPartsFeedback(`Expression « ${text} » enregistrée.`);
  };

  const handleCreateTemplateSubmit = (event) => {
    event.preventDefault();
    const name = newTemplateName.trim();
    if (!name) return;
    onCreatePartTemplate?.({
      name,
      color: activeNewTemplateHex,
      groupId: newTemplateGroupId || null,
    });
    setNewTemplateName("");
    setPartsFeedback(`Modèle de partie « ${name} » créé.`);
  };

  const handleCreateWordTypeSubmit = (event) => {
    event.preventDefault();
    const trimmedName = newWordTypeName.trim();
    if (!trimmedName) return;
    const initialWords = parseWordTypeWordsInput(newWordTypeWords, normalizeWord);
    onCreateWordType?.({
      name: trimmedName,
      color: activeNewWordTypeHex,
      words: initialWords,
    });
    setNewWordTypeName("");
    setNewWordTypeWords("");
    setWordTypeFeedback(
      initialWords.length > 0
        ? `Type « ${trimmedName} » créé avec ${initialWords.length} mot${initialWords.length > 1 ? "s" : ""}.`
        : `Type « ${trimmedName} » créé.`
    );
  };

  const handleWordTypeNameChange = (typeId, value) => {
    setWordTypeDraftNames((prev) => ({ ...prev, [typeId]: value }));
    const trimmed = value.trim();
    if (trimmed) {
      onUpdateWordType?.(typeId, { name: trimmed });
    }
  };

  const handleWordTypeNameBlur = (typeId) => {
    setWordTypeDraftNames((prev) => {
      if (!(typeId in prev)) return prev;
      const next = { ...prev };
      delete next[typeId];
      return next;
    });
  };

  const handleAddWordsToTypeSubmit = (event, wordType) => {
    event.preventDefault();
    const rawText = String(wordTypeAddInputs[wordType.id] || "");
    const parsed = parseWordTypeWordsInput(rawText, normalizeWord);
    if (parsed.length === 0) return;
    onAddWordsToWordType?.(wordType.id, parsed);
    setWordTypeAddInputs((prev) => ({ ...prev, [wordType.id]: "" }));
    setWordTypeFeedback(`${parsed.length} mot${parsed.length > 1 ? "s ajoutés" : " ajouté"} à « ${wordType.name} ».`);
  };

  useEffect(() => {
    if (!isOpen || !showWordTypes || activeTab !== "types") return undefined;
    let cancelled = false;
    fetchServerWordTypeCatalog({
      ...(serverFilesFetcher ? { fetcher: serverFilesFetcher } : {}),
    }).then((result) => {
      if (cancelled || !Array.isArray(result?.files) || result.files.length === 0) return;
      setServerWordTypeFiles(result.files);
      setSelectedServerFilePath((prev) => (prev && prev.trim() ? prev : result.files[0].path));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [isOpen, showWordTypes, activeTab, serverFilesFetcher]);

  const handleLoadWordTypesFromServerSubmit = async (event) => {
    event.preventDefault();
    if (isLoadingServerWordTypes) return;
    setIsLoadingServerWordTypes(true);
    setServerWordTypeError(null);
    try {
      const loaded = await fetchWordTypesFromServerFile(selectedServerFilePath, {
        ...(serverFilesFetcher ? { fetcher: serverFilesFetcher } : {}),
        normalizeWord,
      });
      const summary = onImportWordTypes?.(loaded.wordTypes, {
        mode: serverImportMode,
        path: loaded.path,
        title: loaded.title,
      });
      const typesCount = loaded.wordTypes.length;
      const totalWordsCount = loaded.wordTypes.reduce(
        (acc, t) => acc + (Array.isArray(t.words) ? t.words.length : 0),
        0
      );
      const addedCount = Number(summary?.addedTypesCount ?? typesCount);
      const label = loaded.title || loaded.path;
      setWordTypeFeedback(
        serverImportMode === "replace"
          ? `Fichier serveur « ${label} » chargé : ${typesCount} type(s) et ${totalWordsCount} mot(s) appliqués.`
          : `Fichier serveur « ${label} » importé : ${typesCount} type(s) (${addedCount} nouveau(x)) et ${totalWordsCount} mot(s).`
      );
    } catch (error) {
      setServerWordTypeError(error?.message || "Impossible de charger le fichier serveur.");
    } finally {
      setIsLoadingServerWordTypes(false);
    }
  };

  const tabButtonStyle = (isSelected) => ({
    flex: "1 1 0",
    padding: "8px 8px",
    borderRadius: 8,
    border: isSelected ? "1.5px solid var(--gold)" : "1px solid var(--border)",
    background: isSelected ? "rgba(201, 168, 76, 0.2)" : "var(--surface)",
    color: isSelected ? "var(--gold2)" : "var(--text2)",
    fontSize: 9.5,
    fontWeight: isSelected ? 700 : 600,
    fontFamily: "'Cinzel', serif",
    letterSpacing: 0.4,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    whiteSpace: "nowrap",
    transition: "all .15s",
  });

  return (
    <div
      data-testid="global-word-colors-modal-backdrop"
      onClick={() => onClose?.()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9500,
        background: "rgba(5, 8, 15, 0.78)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-word-colors-modal-title"
        data-testid="global-word-colors-modal"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: "min(580px, 100%)",
          maxHeight: "min(88vh, 740px)",
          display: "flex",
          flexDirection: "column",
          borderRadius: 14,
          border: "1px solid var(--border2)",
          background: "var(--surface)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.65)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "14px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--surface2)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              id="global-word-colors-modal-title"
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: 1,
                color: "var(--gold2)",
              }}
            >
              🎨 COULEURS & GROUPES GLOBAUX
            </h2>
            <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 3 }}>
              {ayatLabel ? `${ayatLabel} · ` : ""}
              {totalCount} mot{totalCount > 1 ? "s" : ""} coloré{totalCount > 1 ? "s" : ""} · {groupsCount} groupe{groupsCount > 1 ? "s" : ""} commun{groupsCount > 1 ? "s" : ""}
            </div>
          </div>
          <button
            type="button"
            className="btn-small"
            data-testid="close-global-word-colors-modal"
            aria-label="Fermer la fenêtre des couleurs et groupes globaux"
            onClick={() => onClose?.()}
            style={{ minWidth: 34, minHeight: 34, padding: "4px 8px", fontSize: 12 }}
          >
            ✕
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Navigation couleurs globales et groupes communs"
          style={{
            display: "flex",
            gap: 8,
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--surface2)",
          }}
        >
          <button
            type="button"
            role="tab"
            id="modal-tab-global-colors"
            data-testid="modal-tab-global-colors"
            aria-selected={activeTab === "colors"}
            aria-controls="modal-panel-global-colors"
            onClick={() => setActiveTab("colors")}
            style={tabButtonStyle(activeTab === "colors")}
          >
            🎨 Couleurs globales ({totalCount})
          </button>
          {showWordTypes && (
            <button
              type="button"
              role="tab"
              id="modal-tab-global-word-types"
              data-testid="modal-tab-global-word-types"
              aria-selected={activeTab === "types"}
              aria-controls="modal-panel-global-word-types"
              onClick={() => setActiveTab("types")}
              style={tabButtonStyle(activeTab === "types")}
            >
              🏷️ Types ({safeWordTypes.length})
            </button>
          )}
          <button
            type="button"
            role="tab"
            id="modal-tab-global-groups"
            data-testid="modal-tab-global-groups"
            aria-selected={activeTab === "groups"}
            aria-controls="modal-panel-global-groups"
            onClick={() => setActiveTab("groups")}
            style={tabButtonStyle(activeTab === "groups")}
          >
            ▦ Groupes ({showVerseGroups ? groupsCount + verseGroupsCount : groupsCount})
          </button>
          <button
            type="button"
            role="tab"
            id="modal-tab-global-parts"
            data-testid="modal-tab-global-parts"
            aria-selected={activeTab === "parts"}
            aria-controls="modal-panel-global-parts"
            onClick={() => setActiveTab("parts")}
            style={tabButtonStyle(activeTab === "parts")}
          >
            ✦ Parties ({commonPartsCount})
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ padding: 16, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
          {activeTab === "colors" && (
            <div
              id="modal-panel-global-colors"
              role="tabpanel"
              aria-labelledby="modal-tab-global-colors"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Shared Root Highlight Scope */}
              {onRootHighlightScopeChange && (
                <section
                  data-testid="modal-root-highlight-section"
                  aria-label="Mise en avant des mots de même racine"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                    padding: "9px 12px",
                    borderRadius: 10,
                    border: rootHighlightScope !== "none" ? "1px solid rgba(91,200,245,0.45)" : "1px solid var(--border)",
                    background: rootHighlightScope !== "none" ? "rgba(91,200,245,0.08)" : "var(--surface2)",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                      MÊME RACINE
                    </strong>
                    <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                      Met en avant les mots partageant la même racine arabe
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                    {ROOT_HIGHLIGHT_SCOPES.map((scopeOpt) => {
                      const isActive = rootHighlightScope === scopeOpt.id;
                      return (
                        <button
                          key={scopeOpt.id}
                          type="button"
                          className="btn-small"
                          data-testid={`modal-root-scope-${scopeOpt.id}`}
                          aria-pressed={isActive}
                          onClick={() => onRootHighlightScopeChange(scopeOpt.id)}
                          style={{
                            fontSize: 9.5,
                            padding: "4px 9px",
                            borderColor: isActive ? "#5bc8f5" : "var(--border2)",
                            background: isActive ? "rgba(91,200,245,0.2)" : "var(--surface)",
                            color: isActive ? "#5bc8f5" : "var(--text2)",
                            fontWeight: isActive ? 700 : 500,
                          }}
                        >
                          {scopeOpt.label}
                        </button>
                      );
                    })}
                    {selectedHighlightRoot && onSelectedHighlightRootChange && (
                      <button
                        type="button"
                        className="btn-small"
                        data-testid="modal-clear-focused-root"
                        onClick={() => onSelectedHighlightRootChange(null)}
                        title="Afficher toutes les racines répétées"
                        style={{ fontSize: 9.5, padding: "4px 8px", borderColor: "var(--gold)", color: "var(--gold2)" }}
                      >
                        ✕ {selectedHighlightRoot}
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Active Color & Direct Click Mode */}
              <section
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <label
                    htmlFor="modal-global-word-color-picker"
                    style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 600, color: "var(--text)" }}
                  >
                    <span>Couleur active</span>
                    <input
                      id="modal-global-word-color-picker"
                      data-testid="modal-global-word-color-picker"
                      aria-label="Couleur globale active des mots"
                      type="color"
                      value={activeHex}
                      onChange={(event) => onSelectedColorChange?.(event.target.value)}
                      style={{ width: 34, height: 26, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                    />
                    <span style={{ fontSize: 10, color: "var(--text3)", fontFamily: "monospace" }}>{activeHex}</span>
                  </label>

                  {hasAyatTarget && (
                    <button
                      type="button"
                      className="btn-small"
                      data-testid="modal-toggle-word-color-mode"
                      aria-pressed={isWordColorModeActive}
                      onClick={() => onToggleWordColorMode?.(!isWordColorModeActive)}
                      style={{
                        fontSize: 10,
                        padding: "6px 10px",
                        borderColor: isWordColorModeActive ? activeHex : "var(--gold)",
                        background: isWordColorModeActive ? `${activeHex}28` : "transparent",
                        color: isWordColorModeActive ? activeHex : "var(--gold2)",
                        fontWeight: 700,
                      }}
                    >
                      {isWordColorModeActive ? "✓ Arrêter le mode clic" : "🎨 Cliquer les mots sur l’ayat"}
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                    const isSelected = activeHex.toLowerCase() === swatch.toLowerCase();
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Choisir la couleur ${swatch}`}
                        data-testid={`modal-global-word-swatch-${swatch.replace("#", "")}`}
                        onClick={() => onSelectedColorChange?.(swatch)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 6,
                          border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                          background: swatch,
                          boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      />
                    );
                  })}
                  <button
                    type="button"
                    className="btn-small"
                    data-testid="modal-toggle-word-style-options"
                    aria-expanded={showWordStyleOptions}
                    onClick={() => setShowWordStyleOptions((prev) => !prev)}
                    style={{
                      marginLeft: "auto",
                      fontSize: 9.5,
                      padding: "4px 9px",
                      borderColor: showWordStyleOptions || hasExtraWordStyle(activeStyleDraft) ? activeHex : "var(--border2)",
                      color: showWordStyleOptions || hasExtraWordStyle(activeStyleDraft) ? activeHex : "var(--text2)",
                    }}
                  >
                    ⚙ Paramètres visuels & fonctionnels {showWordStyleOptions ? "▲" : "▼"}
                  </button>
                </div>
                {showWordStyleOptions && (
                  <div style={{ paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                    <WordStyleFields
                      value={activeStyleDraft}
                      color={activeHex}
                      groups={safeGroups}
                      prefix="modal-word-preset"
                      onChange={setActiveStyleDraft}
                    />
                  </div>
                )}
              </section>

              {/* Ayat Selector & Word Picker */}
              {(showAyatSelector || displayedAyatWords.length > 0) && (
                <section
                  aria-label="Mots de l'ayat sélectionné"
                  data-testid="modal-ayat-words-picker"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    padding: 12,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface2)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                      {showAyatSelector ? "SÉLECTIONNER UN AYAT" : "CLIQUEZ UN MOT POUR LE COLORER PARTOUT"}
                    </strong>
                    {displayedAyatWords.length > 0 && (
                      <span data-testid="modal-ayat-words-count" style={{ fontSize: 9.5, color: "var(--text3)" }}>
                        {displayedAyatWords.length} mot{displayedAyatWords.length > 1 ? "s" : ""} · {coloredWordsInAyatCount} coloré{coloredWordsInAyatCount > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>

                  {showAyatSelector && (
                    <div
                      ref={ayatSelectorRef}
                      data-testid="modal-ayat-selector"
                      style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                    >
                      <select
                        aria-label="Sélectionner une sourate"
                        data-testid="modal-select-surah"
                        value={selectedSurahNum || ""}
                        onChange={(event) => {
                          const nextSurah = Number(event.target.value);
                          if (!nextSurah) {
                            setSelectedSurahNum(null);
                            setSelectedAyatNum(1);
                            return;
                          }
                          setSelectedSurahNum(nextSurah);
                          setSelectedAyatNum(1);
                        }}
                        style={{
                          flex: "1 1 190px",
                          minWidth: 0,
                          boxSizing: "border-box",
                          background: "var(--surface)",
                          color: "var(--text)",
                          border: "1px solid var(--border2)",
                          borderRadius: 7,
                          padding: "6px 8px",
                          fontSize: 11.5,
                        }}
                      >
                        <option value="">Choisir une sourate…</option>
                        {safeSurahs.map((surah) => (
                          <option key={surah.number} value={surah.number}>
                            {surah.number}. {surah.englishName || `Sourate ${surah.number}`}{surah.name ? ` — ${surah.name}` : ""}
                          </option>
                        ))}
                      </select>

                      <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-prev-ayat"
                          aria-label="Ayat précédent"
                          disabled={!selectedSurahNum || selectedAyatNum <= 1}
                          onClick={() => setSelectedAyatNum((curr) => Math.max(1, curr - 1))}
                          style={{ padding: "5px 8px", fontSize: 10, opacity: (!selectedSurahNum || selectedAyatNum <= 1) ? 0.45 : 1 }}
                        >
                          ◀
                        </button>
                        <select
                          aria-label="Sélectionner un ayat"
                          data-testid="modal-select-ayat"
                          value={selectedSurahNum ? selectedAyatNum : ""}
                          disabled={!selectedSurahNum || totalAyatsInSurah <= 0}
                          onChange={(event) => {
                            const nextAyat = Number(event.target.value);
                            if (nextAyat > 0) setSelectedAyatNum(nextAyat);
                          }}
                          style={{
                            minWidth: 92,
                            boxSizing: "border-box",
                            background: "var(--surface)",
                            color: "var(--text)",
                            border: "1px solid var(--border2)",
                            borderRadius: 7,
                            padding: "6px 8px",
                            fontSize: 11.5,
                          }}
                        >
                          {!selectedSurahNum || totalAyatsInSurah <= 0 ? (
                            <option value="">Ayat…</option>
                          ) : (
                            Array.from({ length: totalAyatsInSurah }, (_, idx) => idx + 1).map((num) => (
                              <option key={num} value={num}>
                                Ayat {num}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-next-ayat"
                          aria-label="Ayat suivant"
                          disabled={!selectedSurahNum || totalAyatsInSurah <= 0 || selectedAyatNum >= totalAyatsInSurah}
                          onClick={() => setSelectedAyatNum((curr) => Math.min(totalAyatsInSurah, curr + 1))}
                          style={{ padding: "5px 8px", fontSize: 10, opacity: (!selectedSurahNum || totalAyatsInSurah <= 0 || selectedAyatNum >= totalAyatsInSurah) ? 0.45 : 1 }}
                        >
                          ▶
                        </button>
                      </div>
                    </div>
                  )}

                  {isLoadingAyat && (
                    <div role="status" data-testid="modal-ayat-words-loading" style={{ fontSize: 10.5, color: "var(--text3)", padding: "10px 4px", textAlign: "center" }}>
                      Chargement des mots de l’ayat…
                    </div>
                  )}

                  {!isLoadingAyat && ayatLoadError && (
                    <div role="alert" data-testid="modal-ayat-words-error" style={{ fontSize: 10.5, color: "var(--red)", padding: "8px 4px", textAlign: "center" }}>
                      {ayatLoadError}
                    </div>
                  )}

                  {!isLoadingAyat && !ayatLoadError && !selectedSurahNum && displayedAyatWords.length === 0 && (
                    <div style={{ fontSize: 10.5, color: "var(--text3)", padding: "8px 4px", textAlign: "center" }}>
                      Sélectionnez une sourate et un ayat pour afficher et colorer ses mots.
                    </div>
                  )}

                  {!isLoadingAyat && !ayatLoadError && displayedAyatWords.length > 0 && (
                    <>
                      {showWordTypes && safeWordTypes.length > 0 && (
                        <div
                          data-testid="modal-ayat-word-type-selector"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 5,
                            flexWrap: "wrap",
                            padding: "6px 8px",
                            borderRadius: 7,
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                          }}
                        >
                          <span style={{ fontSize: 9, color: "var(--text3)", letterSpacing: 0.4 }}>
                            Appliquer au clic :
                          </span>
                          <button
                            type="button"
                            className="btn-small"
                            data-testid="modal-pick-word-type-none"
                            aria-pressed={!selectedWordType}
                            onClick={() => setEffectiveSelectedWordTypeId(null)}
                            style={{
                              fontSize: 9.5,
                              padding: "3px 8px",
                              borderColor: !selectedWordType ? activeHex : "var(--border2)",
                              background: !selectedWordType ? `${activeHex}24` : "transparent",
                              color: !selectedWordType ? activeHex : "var(--text2)",
                              fontWeight: !selectedWordType ? 700 : 500,
                            }}
                          >
                            🎨 Couleur libre
                          </button>
                          {safeWordTypes.map((wt) => {
                            const isPicked = selectedWordType?.id === wt.id;
                            const wtHex = /^#[0-9a-f]{6}$/i.test(wt.color) ? wt.color : "#5bc8f5";
                            return (
                              <button
                                key={wt.id}
                                type="button"
                                className="btn-small"
                                data-testid={`modal-pick-word-type-${wt.id}`}
                                aria-pressed={isPicked}
                                onClick={() => setEffectiveSelectedWordTypeId(wt.id)}
                                style={{
                                  fontSize: 9.5,
                                  padding: "3px 8px",
                                  borderColor: isPicked ? wtHex : "var(--border2)",
                                  background: isPicked ? `${wtHex}28` : "transparent",
                                  color: isPicked ? wtHex : "var(--text2)",
                                  fontWeight: isPicked ? 700 : 500,
                                }}
                              >
                                {wt.icon ? `${wt.icon} ` : ""}{wt.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div style={{ fontSize: 9.5, color: "var(--text3)" }}>
                        {selectedWordType
                          ? `Cliquez un mot pour l’ajouter ou le retirer du type « ${selectedWordType.name} ».`
                          : "Cliquez un mot pour appliquer la couleur globale partout (re-cliquez avec la même couleur pour retirer)."}
                      </div>
                      <div dir="rtl" data-testid="modal-ayat-words-list" style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-start" }}>
                        {displayedAyatWords.map((word, index) => {
                          const normalized = normalizeWord(word);
                          const directColor = normalized ? safeColors[normalized] || null : null;
                          const matchedType = normalized ? wordTypeLookupMap.get(normalized) || null : null;
                          const currentColor = directColor || matchedType?.color || null;
                          const inSelectedType = Boolean(selectedWordType && matchedType?.id === selectedWordType.id);
                          const sameColor = Boolean(!selectedWordType && directColor && directColor.toLowerCase() === activeHex.toLowerCase());
                          return (
                            <button
                              key={`${selectedSurahNum || "t"}-${selectedAyatNum || 0}-${normalized}-${index}`}
                              type="button"
                              lang="ar"
                              data-testid={`modal-ayat-word-${index}`}
                              data-word-type-id={matchedType?.id || undefined}
                              aria-pressed={selectedWordType ? inSelectedType : Boolean(currentColor)}
                              title={selectedWordType
                                ? (inSelectedType
                                  ? `Retirer « ${word} » du type « ${selectedWordType.name} »`
                                  : `Classer « ${word} » comme « ${selectedWordType.name} »`)
                                : (sameColor
                                  ? "Cliquer pour retirer la couleur globale"
                                  : matchedType
                                    ? `Type « ${matchedType.name} » — cliquer pour appliquer ${activeHex}`
                                    : `Appliquer ${activeHex} à toutes les occurrences de « ${word} »`)}
                              onClick={() => {
                                if (selectedWordType && onToggleWordInWordType) {
                                  if (directColor) onUpdateWordColor?.(word, null);
                                  onToggleWordInWordType(selectedWordType.id, word);
                                  return;
                                }
                                const nextColor = sameColor ? null : activeHex;
                                onUpdateWordColor?.(word, nextColor);
                                if (onUpdateWordStyle) {
                                  if (!nextColor) {
                                    onUpdateWordStyle(word, null);
                                  } else if (hasExtraWordStyle(activeStyleDraft)) {
                                    onUpdateWordStyle(word, { ...activeStyleDraft, color: nextColor });
                                  }
                                }
                              }}
                              style={{
                                fontFamily: "'Amiri Quran', serif",
                                fontSize: 20,
                                lineHeight: 1.6,
                                padding: "3px 9px",
                                borderRadius: 7,
                                cursor: "pointer",
                                border: currentColor ? `2px solid ${currentColor}` : "1px solid var(--border2)",
                                background: currentColor ? `${currentColor}24` : "var(--surface)",
                                color: currentColor || "var(--text)",
                                transition: "border-color .15s, background .15s",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                              }}
                            >
                              <span>{word}</span>
                              {matchedType && !directColor && (
                                <span
                                  style={{
                                    fontFamily: "system-ui, sans-serif",
                                    fontSize: 8.5,
                                    padding: "1px 5px",
                                    borderRadius: 4,
                                    background: `${matchedType.color || "#5bc8f5"}30`,
                                    color: matchedType.color || "#5bc8f5",
                                  }}
                                >
                                  {matchedType.name}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {showVerseGroups && currentVerseEntry && onToggleAyatInVerseGroup && (
                    <div
                      data-testid="modal-ayat-verse-group-bar"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                        paddingTop: 6,
                        borderTop: "1px solid var(--border)",
                        fontSize: 10,
                        color: "var(--text3)",
                      }}
                    >
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>
                        Groupe de versets ({currentVerseEntry.surahNum}:{currentVerseEntry.ayatNum})
                      </span>
                      {safeVerseGroups.length === 0 ? (
                        <button
                          type="button"
                          data-testid="modal-open-create-verse-group"
                          onClick={() => setActiveTab("groups")}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            color: "#c878ff",
                            fontSize: 10,
                            textDecoration: "underline",
                            textUnderlineOffset: 2,
                          }}
                        >
                          ＋ Créer un groupe de versets
                        </button>
                      ) : (
                        <select
                          aria-label={`Ajouter S.${currentVerseEntry.surahNum} V.${currentVerseEntry.ayatNum} à un groupe de versets`}
                          data-testid="modal-ayat-add-to-verse-group"
                          value=""
                          onChange={(event) => {
                            const rawId = event.target.value;
                            if (!rawId) return;
                            const targetGroup = safeVerseGroups.find((g) => String(g.id) === String(rawId));
                            if (targetGroup) {
                              onToggleAyatInVerseGroup(targetGroup.id, currentVerseEntry);
                            }
                          }}
                          style={{
                            flex: "0 1 200px",
                            minWidth: 140,
                            background: "var(--surface)",
                            color: "var(--text)",
                            border: "1px solid var(--border2)",
                            borderRadius: 6,
                            padding: "4px 7px",
                            fontSize: 10.5,
                          }}
                        >
                          <option value="">＋ Ajouter / retirer d’un groupe…</option>
                          {safeVerseGroups.map((group) => {
                            const inGroup = isAyatInVerseGroup(group, currentVerseEntry.surahNum, currentVerseEntry.ayatNum);
                            return (
                              <option key={group.id} value={String(group.id)}>
                                {inGroup ? "✓ " : ""}{group.name} ({Array.isArray(group.ayats) ? group.ayats.length : 0})
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Registered Global Word Colors Manager */}
              <section
                data-testid="modal-global-word-colors-manager"
                aria-label="Gestion des couleurs globales enregistrées"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    MOTS ENREGISTRÉS
                  </strong>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    {showSavedWordOccurrences && totalCount > 0 && canScanAllSurahs && (
                      isScanningAllSurahs ? (
                        <button
                          type="button"
                          data-testid="modal-stop-scan-surahs-occurrences"
                          onClick={handleStopScan}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            fontSize: 9.5,
                            color: "var(--gold2)",
                            fontVariantNumeric: "tabular-nums",
                            textDecoration: "underline",
                            textUnderlineOffset: 2,
                          }}
                        >
                          {scanProgress}/{scanTotal} sourates · Arrêter
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="modal-scan-all-surahs-occurrences"
                          onClick={handleScanAllSurahs}
                          style={{
                            background: "transparent",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                            fontSize: 9.5,
                            color: scanCompleted ? "var(--green, #6fcf9a)" : "var(--gold2)",
                            fontVariantNumeric: "tabular-nums",
                            textDecoration: "underline",
                            textUnderlineOffset: 2,
                          }}
                        >
                          {scanCompleted
                            ? `✓ ${occurrenceData.scannedSurahNums.length} sourates analysées`
                            : "Rechercher dans tout le Coran"}
                        </button>
                      )
                    )}
                    <span style={{ fontSize: 9.5, color: "var(--text3)", fontVariantNumeric: "tabular-nums" }}>
                      {managedEntries.length} affiché{managedEntries.length > 1 ? "s" : ""} / {totalCount}
                    </span>
                  </div>
                </div>

                <input
                  type="search"
                  data-testid="modal-global-word-color-search"
                  aria-label="Rechercher un mot coloré"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Rechercher un mot arabe…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 11.5,
                  }}
                />

                {managedEntries.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "12px 8px", textAlign: "center" }}>
                    {totalCount > 0
                      ? "Aucun mot ne correspond à la recherche."
                      : "Aucune couleur globale enregistrée pour le moment."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 300, overflowY: "auto" }}>
                    {managedEntries.map(([word, color]) => {
                      const entryHex = /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffd166";
                      const encoded = encodeURIComponent(word);
                      const entryStyle = normalizeWordStyle(safeWordStyles[word] || entryHex, entryHex);
                      const summaryTags = formatWordStyleSummary(entryStyle);
                      const isEditingStyle = editingWordStyleKey === word;
                      const wordOcc = showSavedWordOccurrences
                        ? (occurrenceData.byWord.get(word) || { totalOccurrences: 0, totalVerses: 0, surahs: [] })
                        : null;
                      const isOccExpanded = Boolean(expandedOccurrenceWords[word]);
                      const MAX_VISIBLE_SURAHS = 3;
                      const MAX_VISIBLE_AYATS_PER_SURAH = 6;
                      const visibleSurahs = wordOcc
                        ? (isOccExpanded ? wordOcc.surahs : wordOcc.surahs.slice(0, MAX_VISIBLE_SURAHS))
                        : EMPTY_ARRAY;
                      const hasHiddenOccurrences = Boolean(
                        wordOcc && (
                          wordOcc.surahs.length > MAX_VISIBLE_SURAHS
                          || wordOcc.surahs.some((s) => s.ayats.length > MAX_VISIBLE_AYATS_PER_SURAH)
                        )
                      );
                      const hiddenVerseCount = wordOcc && hasHiddenOccurrences
                        ? Math.max(
                          0,
                          wordOcc.totalVerses - visibleSurahs.reduce(
                            (sum, s) => sum + Math.min(s.ayats.length, MAX_VISIBLE_AYATS_PER_SURAH),
                            0
                          )
                        )
                        : 0;
                      const scannedCount = occurrenceData.scannedSurahNums.length;
                      return (
                        <div
                          key={word}
                          data-testid={`modal-managed-global-word-color-${encoded}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 5,
                            padding: "6px 10px",
                            borderRadius: 7,
                            background: "var(--surface)",
                            border: `1px solid ${entryHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span
                              lang="ar"
                              dir="rtl"
                              style={{
                                flex: 1,
                                minWidth: 0,
                                fontFamily: "'Amiri Quran', serif",
                                color: entryHex,
                                fontSize: 20,
                                textAlign: "right",
                              }}
                            >
                              {entryStyle.icon ? `${entryStyle.icon} ` : ""}{word}
                            </span>
                            {summaryTags.length > 0 && (
                              <span style={{ fontSize: 9, color: "var(--text3)" }}>
                                {summaryTags.join(" · ")}
                              </span>
                            )}
                            {onUpdateWordStyle && (
                              <button
                                type="button"
                                className="btn-small"
                                aria-label={`Paramètres visuels et fonctionnels de ${word}`}
                                aria-expanded={isEditingStyle}
                                data-testid={`modal-edit-word-style-${encoded}`}
                                onClick={() => setEditingWordStyleKey(isEditingStyle ? null : word)}
                                style={{ padding: "3px 7px", fontSize: 10, color: isEditingStyle ? entryHex : "var(--text2)" }}
                              >
                                ⚙
                              </button>
                            )}
                            <input
                              type="color"
                              aria-label={`Modifier la couleur de ${word}`}
                              data-testid={`modal-edit-global-word-color-${encoded}`}
                              value={entryHex}
                              onChange={(event) => {
                                onUpdateWordColor?.(word, event.target.value);
                                if (safeWordStyles[word]) {
                                  onUpdateWordStyle?.(word, { ...safeWordStyles[word], color: event.target.value });
                                }
                              }}
                              style={{ width: 32, height: 24, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            <button
                              type="button"
                              className="btn-small"
                              aria-label={`Supprimer la couleur de ${word}`}
                              data-testid={`modal-delete-global-word-color-${encoded}`}
                              onClick={() => {
                                onUpdateWordColor?.(word, null);
                                onUpdateWordStyle?.(word, null);
                              }}
                              style={{ padding: "4px 8px", fontSize: 10, color: "var(--red)" }}
                            >
                              ✕
                            </button>
                          </div>
                          {showSavedWordOccurrences && wordOcc && (
                            <div
                              data-testid={`modal-word-occurrences-${encoded}`}
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "baseline",
                                gap: "2px 6px",
                                paddingTop: 4,
                                borderTop: "1px solid var(--border)",
                                fontSize: 10,
                                lineHeight: 1.45,
                                color: "var(--text3)",
                                fontVariantNumeric: "tabular-nums",
                              }}
                            >
                              {wordOcc.surahs.length === 0 ? (
                                <span>
                                  {scannedCount === 0
                                    ? "Chargez une sourate pour afficher les occurrences."
                                    : scannedCount === 1
                                      ? `Aucune occurrence dans S.${occurrenceData.scannedSurahNums[0]}`
                                      : `Aucune occurrence dans les ${scannedCount} sourates chargées`}
                                </span>
                              ) : (
                                <>
                                  <span style={{ color: "var(--text2)", fontWeight: 600 }}>
                                    {wordOcc.totalOccurrences} occ.
                                  </span>
                                  {visibleSurahs.map((surahGroup, sIdx) => {
                                    const visibleAyats = isOccExpanded
                                      ? surahGroup.ayats
                                      : surahGroup.ayats.slice(0, MAX_VISIBLE_AYATS_PER_SURAH);
                                    const hiddenInSurah = surahGroup.ayats.length - visibleAyats.length;
                                    return (
                                      <React.Fragment key={surahGroup.surahNum}>
                                        <span aria-hidden="true" style={{ opacity: 0.45 }}>
                                          {sIdx === 0 ? "·" : "│"}
                                        </span>
                                        <span style={{ color: "var(--text2)" }}>
                                          S.{surahGroup.surahNum} {surahGroup.surahName}
                                        </span>
                                        <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 4px" }}>
                                          {visibleAyats.map((occ, aIdx) => (
                                            <React.Fragment key={occ.ayatNum}>
                                              {aIdx > 0 && (
                                                <span aria-hidden="true" style={{ opacity: 0.45 }}>,</span>
                                              )}
                                              {showAyatSelector ? (
                                                <button
                                                  type="button"
                                                  data-testid={`modal-word-occurrence-${encoded}-${surahGroup.surahNum}-${occ.ayatNum}`}
                                                  aria-label={`Voir sourate ${surahGroup.surahNum} ${surahGroup.surahName}, verset ${occ.ayatNum}`}
                                                  title={`Afficher S.${surahGroup.surahNum} ${surahGroup.surahName} · v.${occ.ayatNum}`}
                                                  onClick={() => handleJumpToOccurrence(surahGroup.surahNum, occ.ayatNum)}
                                                  style={{
                                                    background: "transparent",
                                                    border: "none",
                                                    padding: 0,
                                                    cursor: "pointer",
                                                    color: entryHex,
                                                    fontSize: 10,
                                                    fontVariantNumeric: "tabular-nums",
                                                    textDecoration: "underline",
                                                    textDecorationColor: `${entryHex}88`,
                                                    textUnderlineOffset: 2,
                                                  }}
                                                >
                                                  v.{occ.ayatNum}{occ.count > 1 ? ` ×${occ.count}` : ""}
                                                </button>
                                              ) : (
                                                <span
                                                  data-testid={`modal-word-occurrence-${encoded}-${surahGroup.surahNum}-${occ.ayatNum}`}
                                                  style={{ color: entryHex, fontVariantNumeric: "tabular-nums" }}
                                                >
                                                  v.{occ.ayatNum}{occ.count > 1 ? ` ×${occ.count}` : ""}
                                                </span>
                                              )}
                                            </React.Fragment>
                                          ))}
                                          {hiddenInSurah > 0 && (
                                            <span style={{ opacity: 0.65 }}>+{hiddenInSurah}</span>
                                          )}
                                        </span>
                                      </React.Fragment>
                                    );
                                  })}
                                  {hasHiddenOccurrences && (
                                    <button
                                      type="button"
                                      data-testid={`modal-word-occurrences-toggle-${encoded}`}
                                      onClick={() => setExpandedOccurrenceWords((prev) => ({
                                        ...prev,
                                        [word]: !isOccExpanded,
                                      }))}
                                      style={{
                                        background: "transparent",
                                        border: "none",
                                        padding: 0,
                                        cursor: "pointer",
                                        color: "var(--gold2)",
                                        fontSize: 9.5,
                                        marginLeft: 2,
                                        textDecoration: "underline",
                                        textUnderlineOffset: 2,
                                      }}
                                    >
                                      {isOccExpanded
                                        ? "Réduire"
                                        : (hiddenVerseCount > 0 ? `Voir tout (+${hiddenVerseCount})` : "Voir tout")}
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                          {isEditingStyle && onUpdateWordStyle && (
                            <div style={{ paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                              <WordStyleFields
                                value={entryStyle}
                                color={entryHex}
                                groups={safeGroups}
                                prefix={`modal-word-style-${encoded}`}
                                previewText={word}
                                onChange={(nextStyle) => onUpdateWordStyle(word, { ...nextStyle, color: entryHex })}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalCount > 0 && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingTop: 4 }}>
                    {confirmClearAll ? (
                      <>
                        <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                          Effacer les {totalCount} couleur{totalCount > 1 ? "s" : ""} ?
                        </span>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-cancel-clear-global-word-colors"
                          onClick={() => setConfirmClearAll(false)}
                          style={{ fontSize: 9.5, padding: "4px 9px" }}
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-confirm-clear-global-word-colors"
                          onClick={() => {
                            onClearAllWordColors?.();
                            setConfirmClearAll(false);
                          }}
                          style={{ fontSize: 9.5, padding: "4px 9px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                        >
                          Confirmer
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn-small"
                        data-testid="modal-clear-global-word-colors"
                        onClick={() => setConfirmClearAll(true)}
                        style={{ fontSize: 9.5, padding: "5px 10px" }}
                      >
                        🗑 Effacer toutes les couleurs
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Smart Word Rules (root, prefix, suffix, contains, exact tashkil, translation) */}
              {onCreateWordRule && (
                <section
                  data-testid="modal-word-rules-section"
                  aria-label="Règles intelligentes d'identification des mots"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 9,
                    padding: 12,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface2)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                      RÈGLES INTELLIGENTES ({safeWordRules.length})
                    </strong>
                    <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                      Racine, préfixe, suffixe, voyelles ou traduction
                    </span>
                  </div>

                  <form
                    data-testid="modal-create-word-rule-form"
                    onSubmit={handleCreateRuleSubmit}
                    style={{ display: "flex", flexDirection: "column", gap: 8 }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <select
                        data-testid="modal-rule-match-type"
                        aria-label="Critère d'identification du mot"
                        value={newRuleMatchType}
                        onChange={(event) => setNewRuleMatchType(event.target.value)}
                        style={{
                          flex: "1 1 180px",
                          minWidth: 0,
                          background: "var(--surface)",
                          color: "var(--text)",
                          border: "1px solid var(--border2)",
                          borderRadius: 7,
                          padding: "6px 8px",
                          fontSize: 11,
                        }}
                      >
                        {WORD_MATCH_TYPES.map((mt) => (
                          <option key={mt.id} value={mt.id}>{mt.label}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        dir={newRuleMatchType === "translation" ? "ltr" : "rtl"}
                        data-testid="modal-rule-pattern-input"
                        aria-label="Motif à détecter"
                        value={newRulePattern}
                        onChange={(event) => setNewRulePattern(event.target.value)}
                        placeholder={
                          newRuleMatchType === "translation"
                            ? "Mot-clé (ex: miséricorde)"
                            : newRuleMatchType === "root"
                              ? "Racine (ex: رحم)"
                              : "Motif arabe…"
                        }
                        style={{
                          flex: "1 1 150px",
                          minWidth: 0,
                          background: "var(--surface)",
                          color: "var(--text)",
                          border: "1px solid var(--border2)",
                          borderRadius: 7,
                          padding: "6px 9px",
                          fontSize: newRuleMatchType === "translation" ? 11 : 15,
                          fontFamily: newRuleMatchType === "translation" ? "inherit" : "'Amiri Quran', serif",
                        }}
                      />
                      <input
                        type="color"
                        data-testid="modal-rule-color-picker"
                        aria-label="Couleur de la règle"
                        value={newRuleStyle.color}
                        onChange={(event) => setNewRuleStyle((prev) => ({ ...prev, color: event.target.value }))}
                        style={{ width: 32, height: 26, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                      />
                      <button
                        type="submit"
                        className="btn-small"
                        data-testid="modal-create-word-rule-submit"
                        disabled={!newRulePattern.trim()}
                        style={{
                          padding: "6px 11px",
                          fontSize: 10,
                          fontWeight: 700,
                          borderColor: newRuleStyle.color,
                          color: newRuleStyle.color,
                          background: `${newRuleStyle.color}1c`,
                          opacity: newRulePattern.trim() ? 1 : 0.5,
                        }}
                      >
                        ＋ Règle
                      </button>
                    </div>

                    <WordStyleFields
                      value={newRuleStyle}
                      color={newRuleStyle.color}
                      groups={safeGroups}
                      prefix="modal-rule"
                      previewText={newRuleMatchType === "translation" ? "رَحْمَةٍ" : (newRulePattern.trim() || "رَحِمَ")}
                      onChange={setNewRuleStyle}
                    />
                  </form>

                  <div data-testid="modal-word-rules-manager" style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 200, overflowY: "auto" }}>
                    {safeWordRules.length === 0 ? (
                      <div role="status" style={{ color: "var(--text3)", fontSize: 10, textAlign: "center", padding: "6px 4px" }}>
                        Aucune règle intelligente enregistrée.
                      </div>
                    ) : (
                      safeWordRules.map((rule) => {
                        const rStyle = normalizeWordStyle(rule, rule.color || "#5bc8f5");
                        const typeLabel = WORD_MATCH_TYPES.find((mt) => mt.id === rule.matchType)?.label || rule.matchType;
                        const summary = formatWordStyleSummary(rStyle);
                        const isConfirming = confirmDeleteRuleId === rule.id;
                        return (
                          <div
                            key={rule.id}
                            data-testid={`modal-word-rule-${rule.id}`}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 5,
                              padding: "7px 9px",
                              borderRadius: 7,
                              background: "var(--surface)",
                              border: `1px solid ${rStyle.color}66`,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                              <span style={{ fontSize: 9, color: "var(--text3)", background: "var(--surface2)", padding: "2px 6px", borderRadius: 4 }}>
                                {typeLabel}
                              </span>
                              <span
                                lang={rule.matchType === "translation" ? undefined : "ar"}
                                dir={rule.matchType === "translation" ? "ltr" : "rtl"}
                                style={{
                                  flex: "1 1 80px",
                                  color: rStyle.color,
                                  fontFamily: rule.matchType === "translation" ? "inherit" : "'Amiri Quran', serif",
                                  fontSize: rule.matchType === "translation" ? 11.5 : 17,
                                  fontWeight: rStyle.bold ? 700 : 500,
                                }}
                              >
                                {rStyle.icon ? `${rStyle.icon} ` : ""}{rule.pattern}
                              </span>
                              {summary.length > 0 && (
                                <span style={{ fontSize: 9, color: "var(--text3)" }}>{summary.join(" · ")}</span>
                              )}
                              <input
                                type="color"
                                data-testid={`modal-edit-rule-color-${rule.id}`}
                                aria-label={`Modifier la couleur de la règle ${rule.pattern}`}
                                value={rStyle.color}
                                onChange={(event) => onUpdateWordRule?.(rule.id, { color: event.target.value })}
                                style={{ width: 26, height: 22, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                              />
                              <select
                                data-testid={`modal-edit-rule-hide-${rule.id}`}
                                aria-label={`Mode de révision de la règle ${rule.pattern}`}
                                value={rStyle.hideMode}
                                onChange={(event) => onUpdateWordRule?.(rule.id, { hideMode: event.target.value })}
                                style={{ background: "var(--surface2)", color: "var(--text2)", border: "1px solid var(--border2)", borderRadius: 5, fontSize: 9.5, padding: "2px 4px" }}
                              >
                                {WORD_HIDE_MODES.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
                              </select>
                              {!isConfirming && (
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-delete-rule-${rule.id}`}
                                  aria-label={`Supprimer la règle ${rule.pattern}`}
                                  onClick={() => setConfirmDeleteRuleId(rule.id)}
                                  style={{ padding: "3px 7px", fontSize: 10, color: "var(--red)" }}
                                >
                                  🗑
                                </button>
                              )}
                            </div>
                            {isConfirming && (
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                                <span style={{ fontSize: 9.5, color: "var(--red)", marginRight: "auto" }}>Supprimer cette règle ?</span>
                                <button type="button" className="btn-small" onClick={() => setConfirmDeleteRuleId(null)} style={{ fontSize: 9, padding: "3px 7px" }}>Annuler</button>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-confirm-delete-rule-${rule.id}`}
                                  onClick={() => {
                                    onDeleteWordRule?.(rule.id);
                                    setConfirmDeleteRuleId(null);
                                  }}
                                  style={{ fontSize: 9, padding: "3px 7px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                                >
                                  Confirmer
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === "types" && showWordTypes && (
            <div
              id="modal-panel-global-word-types"
              data-testid="modal-panel-global-word-types"
              role="tabpanel"
              aria-labelledby="modal-tab-global-word-types"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Create New Word Type */}
              <section
                aria-label="Créer un type de mot"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    CRÉER UN TYPE DE MOT
                  </strong>
                  {hasMissingDefaultWordTypes && onRestoreDefaultWordTypes && (
                    <button
                      type="button"
                      className="btn-small"
                      data-testid="modal-restore-default-word-types"
                      onClick={() => {
                        onRestoreDefaultWordTypes();
                        setWordTypeFeedback("Types de base (Sujet, Verbe, Liaison, Nom) restaurés.");
                      }}
                      style={{ fontSize: 9.5, padding: "4px 8px", borderColor: "var(--border2)", color: "var(--text2)" }}
                    >
                      ↺ Types de base
                    </button>
                  )}
                </div>

                <form
                  data-testid="modal-create-word-type-form"
                  onSubmit={handleCreateWordTypeSubmit}
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      maxLength={60}
                      data-testid="modal-create-word-type-name-input"
                      aria-label="Nom du nouveau type de mot"
                      value={newWordTypeName}
                      onChange={(event) => setNewWordTypeName(event.target.value)}
                      placeholder="Nom du type (ex : Complément, Négation, Préposition…)"
                      style={{
                        flex: "1 1 200px",
                        minWidth: 0,
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "7px 10px",
                        fontSize: 11.5,
                      }}
                    />
                    <input
                      type="color"
                      aria-label="Couleur du nouveau type de mot"
                      data-testid="modal-create-word-type-color"
                      value={activeNewWordTypeHex}
                      onChange={(event) => setNewWordTypeColor(event.target.value)}
                      style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                    />
                    <button
                      type="submit"
                      className="btn-small"
                      data-testid="modal-create-word-type-submit"
                      disabled={!newWordTypeName.trim()}
                      style={{
                        padding: "7px 12px",
                        fontSize: 10.5,
                        fontWeight: 700,
                        borderColor: activeNewWordTypeHex,
                        color: activeNewWordTypeHex,
                        background: `${activeNewWordTypeHex}1f`,
                        opacity: newWordTypeName.trim() ? 1 : 0.5,
                      }}
                    >
                      ＋ Créer le type
                    </button>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                      const isSelected = activeNewWordTypeHex.toLowerCase() === swatch.toLowerCase();
                      return (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Choisir la couleur ${swatch} pour le nouveau type`}
                          data-testid={`modal-create-word-type-swatch-${swatch.replace("#", "")}`}
                          onClick={() => setNewWordTypeColor(swatch)}
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 6,
                            border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                            background: swatch,
                            boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        />
                      );
                    })}
                    <input
                      type="text"
                      dir="rtl"
                      data-testid="modal-create-word-type-words-input"
                      aria-label="Mots arabes initiaux optionnels"
                      value={newWordTypeWords}
                      onChange={(event) => setNewWordTypeWords(event.target.value)}
                      placeholder="Mots initiaux (ex : الله، قال، في)…"
                      style={{
                        flex: "1 1 180px",
                        minWidth: 0,
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "5px 9px",
                        fontSize: 13,
                        fontFamily: "'Amiri Quran', serif",
                      }}
                    />
                  </div>
                </form>

                {wordTypeFeedback && (
                  <div
                    role="status"
                    data-testid="modal-word-type-feedback"
                    style={{
                      fontSize: 10,
                      color: "var(--gold2)",
                      padding: "4px 8px",
                      borderRadius: 6,
                      background: "rgba(201,168,76,0.12)",
                      border: "1px solid rgba(201,168,76,0.3)",
                    }}
                  >
                    {wordTypeFeedback}
                  </div>
                )}
              </section>

              {/* Load Word Types From Server File */}
              <section
                data-testid="modal-load-word-types-server-section"
                aria-label="Charger des types de mots depuis un fichier sur le serveur"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    📂 CHARGER DEPUIS UN FICHIER SERVEUR
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    JSON hébergé dans <code style={{ fontSize: 9 }}>/word-types/</code> ou chemin personnalisé
                  </span>
                </div>

                <form
                  data-testid="modal-load-word-types-server-form"
                  onSubmit={handleLoadWordTypesFromServerSubmit}
                  style={{ display: "flex", flexDirection: "column", gap: 8 }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <select
                      data-testid="modal-server-word-types-select"
                      aria-label="Choisir un fichier de types présent sur le serveur"
                      value={
                        serverWordTypeFiles.some((item) => item.path === selectedServerFilePath)
                          ? selectedServerFilePath
                          : "__custom__"
                      }
                      onChange={(event) => {
                        const val = event.target.value;
                        setServerWordTypeError(null);
                        if (val !== "__custom__") {
                          setSelectedServerFilePath(val);
                        }
                      }}
                      style={{
                        flex: "1 1 220px",
                        minWidth: 0,
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 9px",
                        fontSize: 11,
                      }}
                    >
                      {serverWordTypeFiles.map((fileItem) => (
                        <option key={fileItem.id || fileItem.path} value={fileItem.path}>
                          {fileItem.name} ({fileItem.path})
                        </option>
                      ))}
                      <option value="__custom__">Chemin personnalisé sur le serveur…</option>
                    </select>

                    <select
                      data-testid="modal-server-word-types-mode"
                      aria-label="Mode d’importation des types"
                      value={serverImportMode}
                      onChange={(event) => setServerImportMode(event.target.value)}
                      style={{
                        flex: "0 1 190px",
                        minWidth: 0,
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 8px",
                        fontSize: 10.5,
                      }}
                    >
                      <option value="merge">Fusionner avec l’existant</option>
                      <option value="replace">Remplacer les types actuels</option>
                    </select>
                  </div>

                  {(() => {
                    const matchedCatalog = serverWordTypeFiles.find((item) => item.path === selectedServerFilePath);
                    return matchedCatalog?.description ? (
                      <div style={{ fontSize: 9.5, color: "var(--text3)", lineHeight: 1.35 }}>
                        {matchedCatalog.description}
                      </div>
                    ) : null;
                  })()}

                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      data-testid="modal-server-word-types-path"
                      aria-label="Chemin du fichier serveur JSON"
                      value={selectedServerFilePath}
                      onChange={(event) => {
                        setSelectedServerFilePath(event.target.value);
                        if (serverWordTypeError) setServerWordTypeError(null);
                      }}
                      placeholder="/word-types/mon-fichier.json"
                      style={{
                        flex: "1 1 220px",
                        minWidth: 0,
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 10px",
                        fontSize: 11,
                        fontFamily: "monospace",
                      }}
                    />
                    <button
                      type="submit"
                      className="btn-small"
                      data-testid="modal-load-word-types-server-btn"
                      disabled={isLoadingServerWordTypes || !selectedServerFilePath.trim()}
                      style={{
                        padding: "7px 12px",
                        fontSize: 10.5,
                        fontWeight: 700,
                        borderColor: "var(--gold)",
                        color: "var(--gold2)",
                        background: "rgba(201,168,76,0.16)",
                        opacity: isLoadingServerWordTypes || !selectedServerFilePath.trim() ? 0.55 : 1,
                      }}
                    >
                      {isLoadingServerWordTypes ? "⏳ Chargement…" : "📥 Charger le fichier"}
                    </button>
                  </div>
                </form>

                {serverWordTypeError && (
                  <div
                    role="alert"
                    data-testid="modal-server-word-types-error"
                    style={{
                      fontSize: 10,
                      color: "var(--red)",
                      padding: "5px 8px",
                      borderRadius: 6,
                      background: "rgba(224,90,90,0.12)",
                      border: "1px solid rgba(224,90,90,0.35)",
                    }}
                  >
                    {serverWordTypeError}
                  </div>
                )}
              </section>

              {/* Word Types Manager */}
              <section
                data-testid="modal-word-types-manager"
                aria-label="Gestion des types de mots et de leurs mots"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    TYPES DE MOTS ({safeWordTypes.length})
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    {filteredWordTypes.length} affiché{filteredWordTypes.length > 1 ? "s" : ""} / {safeWordTypes.length}
                  </span>
                </div>

                <input
                  type="search"
                  data-testid="modal-word-types-search"
                  aria-label="Rechercher un type de mot ou un mot arabe"
                  value={wordTypeSearch}
                  onChange={(event) => setWordTypeSearch(event.target.value)}
                  placeholder="Rechercher un type ou un mot arabe…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 11.5,
                  }}
                />

                {filteredWordTypes.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "14px 8px", textAlign: "center" }}>
                    {safeWordTypes.length > 0
                      ? "Aucun type ne correspond à la recherche."
                      : "Aucun type de mot configuré. Créez-en un ci-dessus (Sujet, Verbe, Liaison…)."}
                  </div>
                ) : (
                  <div data-testid="modal-word-types-list" style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 370, overflowY: "auto" }}>
                    {filteredWordTypes.map((wordType) => {
                      const typeHex = /^#[0-9a-f]{6}$/i.test(wordType.color) ? wordType.color : "#5bc8f5";
                      const wordsList = Array.isArray(wordType.words) ? wordType.words : [];
                      const isConfirming = confirmDeleteWordTypeId === wordType.id;
                      const isEditingStyle = editingWordTypeStyleId === wordType.id;
                      const isPickingAyat = pickingAyatWordsTypeId === wordType.id;
                      const draftName = wordTypeDraftNames[wordType.id] ?? (wordType.name || "");
                      const typeStyle = normalizeWordStyle({ ...wordType, color: typeHex, label: wordType.name }, typeHex);
                      const addValue = wordTypeAddInputs[wordType.id] || "";

                      return (
                        <div
                          key={wordType.id}
                          data-testid={`modal-word-type-${wordType.id}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                            padding: "9px 10px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${typeHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                            <input
                              type="color"
                              data-testid={`modal-edit-word-type-color-${wordType.id}`}
                              aria-label={`Modifier la couleur du type ${wordType.name}`}
                              value={typeHex}
                              onChange={(event) => onUpdateWordType?.(wordType.id, { color: event.target.value })}
                              style={{ width: 28, height: 24, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            <input
                              type="text"
                              maxLength={60}
                              data-testid={`modal-edit-word-type-name-${wordType.id}`}
                              aria-label={`Modifier le nom du type ${wordType.name}`}
                              value={draftName}
                              onChange={(event) => handleWordTypeNameChange(wordType.id, event.target.value)}
                              onBlur={() => handleWordTypeNameBlur(wordType.id)}
                              style={{
                                flex: "1 1 130px",
                                minWidth: 0,
                                boxSizing: "border-box",
                                background: "var(--surface2)",
                                color: typeHex,
                                fontWeight: 700,
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                padding: "5px 8px",
                                fontSize: 11.5,
                              }}
                            />
                            <span style={{ fontSize: 9.5, color: "var(--text3)", fontVariantNumeric: "tabular-nums" }}>
                              {wordsList.length} mot{wordsList.length > 1 ? "s" : ""}
                            </span>
                            <button
                              type="button"
                              className="btn-small"
                              data-testid={`modal-edit-word-type-style-${wordType.id}`}
                              aria-label={`Style avancé du type ${wordType.name}`}
                              aria-expanded={isEditingStyle}
                              onClick={() => setEditingWordTypeStyleId(isEditingStyle ? null : wordType.id)}
                              style={{ padding: "3px 7px", fontSize: 10, color: isEditingStyle ? typeHex : "var(--text2)" }}
                            >
                              ⚙
                            </button>
                            {displayedAyatWords.length > 0 && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-word-type-pick-ayat-${wordType.id}`}
                                aria-expanded={isPickingAyat}
                                onClick={() => setPickingAyatWordsTypeId(isPickingAyat ? null : wordType.id)}
                                style={{
                                  padding: "3px 7px",
                                  fontSize: 9.5,
                                  borderColor: isPickingAyat ? typeHex : "var(--border2)",
                                  color: isPickingAyat ? typeHex : "var(--text2)",
                                }}
                              >
                                ＋ Ayat
                              </button>
                            )}
                            {hasAyatTarget && onToggleWordColorMode && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-activate-word-type-mode-${wordType.id}`}
                                onClick={() => {
                                  setEffectiveSelectedWordTypeId(wordType.id);
                                  onToggleWordColorMode(true);
                                }}
                                style={{
                                  fontSize: 9.5,
                                  padding: "4px 8px",
                                  borderColor: typeHex,
                                  color: typeHex,
                                  background: `${typeHex}18`,
                                  fontWeight: 600,
                                }}
                              >
                                🎨 Cliquer sur l’ayat
                              </button>
                            )}
                            {!isConfirming && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-delete-word-type-${wordType.id}`}
                                aria-label={`Supprimer le type ${wordType.name}`}
                                onClick={() => setConfirmDeleteWordTypeId(wordType.id)}
                                style={{ padding: "4px 8px", fontSize: 10, color: "var(--red)" }}
                              >
                                🗑
                              </button>
                            )}
                          </div>

                          {isConfirming && (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                              <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                                Supprimer « {wordType.name} » et décolorer ses {wordsList.length} mot{wordsList.length > 1 ? "s" : ""} ?
                              </span>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-cancel-delete-word-type-${wordType.id}`}
                                onClick={() => setConfirmDeleteWordTypeId(null)}
                                style={{ fontSize: 9.5, padding: "3px 8px" }}
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-confirm-delete-word-type-${wordType.id}`}
                                onClick={() => {
                                  if (effectiveSelectedWordTypeId === wordType.id) {
                                    setEffectiveSelectedWordTypeId(null);
                                  }
                                  onDeleteWordType?.(wordType.id);
                                  setConfirmDeleteWordTypeId(null);
                                  setWordTypeFeedback(`Type « ${wordType.name} » supprimé.`);
                                }}
                                style={{ fontSize: 9.5, padding: "3px 8px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                              >
                                Confirmer
                              </button>
                            </div>
                          )}

                          {isEditingStyle && (
                            <div style={{ paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                              <WordStyleFields
                                value={typeStyle}
                                color={typeHex}
                                groups={safeGroups}
                                prefix={`modal-word-type-style-${wordType.id}`}
                                showLabel={false}
                                previewText={wordsList[0] || "بِسْمِ"}
                                onChange={(nextStyle) => onUpdateWordType?.(wordType.id, {
                                  bgMode: nextStyle.bgMode,
                                  underline: nextStyle.underline,
                                  border: nextStyle.border,
                                  bold: nextStyle.bold,
                                  scale: nextStyle.scale,
                                  dim: nextStyle.dim,
                                  glow: nextStyle.glow,
                                  icon: nextStyle.icon,
                                  hideMode: nextStyle.hideMode,
                                  groupId: nextStyle.groupId,
                                })}
                              />
                            </div>
                          )}

                          {/* Assigned Words List */}
                          {wordsList.length > 0 ? (
                            <div
                              dir="rtl"
                              data-testid={`modal-word-type-words-${wordType.id}`}
                              style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingTop: 4 }}
                            >
                              {wordsList.map((word) => {
                                const enc = encodeURIComponent(word);
                                return (
                                  <span
                                    key={word}
                                    data-testid={`modal-word-type-word-${wordType.id}-${enc}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 5,
                                      padding: "2px 7px",
                                      borderRadius: 6,
                                      border: `1px solid ${typeHex}88`,
                                      background: `${typeHex}20`,
                                      color: typeHex,
                                      fontFamily: "'Amiri Quran', serif",
                                      fontSize: 16,
                                    }}
                                  >
                                    <span lang="ar">{word}</span>
                                    <button
                                      type="button"
                                      data-testid={`modal-word-type-remove-word-${wordType.id}-${enc}`}
                                      aria-label={`Retirer ${word} du type ${wordType.name}`}
                                      onClick={() => onRemoveWordFromWordType?.(wordType.id, word)}
                                      style={{
                                        border: "none",
                                        background: "transparent",
                                        color: "var(--text2)",
                                        cursor: "pointer",
                                        fontSize: 11,
                                        padding: "0 2px",
                                        lineHeight: 1,
                                        fontFamily: "system-ui, sans-serif",
                                      }}
                                    >
                                      ✕
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <div style={{ fontSize: 10, color: "var(--text3)" }}>
                              Aucun mot associé pour le moment.
                            </div>
                          )}

                          {/* Quick Ayat Word Picker for this Type */}
                          {isPickingAyat && displayedAyatWords.length > 0 && (
                            <div
                              data-testid={`modal-word-type-ayat-picker-${wordType.id}`}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 5,
                                padding: 7,
                                borderRadius: 7,
                                background: "var(--surface2)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                                Cliquer un mot de {ayatLabel || "l’ayat"} pour l’ajouter ou le retirer de « {wordType.name} » :
                              </span>
                              <div dir="rtl" style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                                {displayedAyatWords.map((w, idx) => {
                                  const normW = normalizeWord(w);
                                  const inThisType = Boolean(normW && wordsList.includes(normW));
                                  return (
                                    <button
                                      key={`${wordType.id}-ayat-${idx}`}
                                      type="button"
                                      lang="ar"
                                      data-testid={`modal-word-type-ayat-word-${wordType.id}-${idx}`}
                                      aria-pressed={inThisType}
                                      onClick={() => onToggleWordInWordType?.(wordType.id, w)}
                                      style={{
                                        fontFamily: "'Amiri Quran', serif",
                                        fontSize: 17,
                                        padding: "2px 8px",
                                        borderRadius: 6,
                                        cursor: "pointer",
                                        border: inThisType ? `1.5px solid ${typeHex}` : "1px solid var(--border2)",
                                        background: inThisType ? `${typeHex}24` : "var(--surface)",
                                        color: inThisType ? typeHex : "var(--text)",
                                      }}
                                    >
                                      {inThisType ? "✓ " : ""}{w}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Add Word(s) Form */}
                          <form
                            data-testid={`modal-word-type-add-word-form-${wordType.id}`}
                            onSubmit={(event) => handleAddWordsToTypeSubmit(event, wordType)}
                            style={{ display: "flex", alignItems: "center", gap: 6, paddingTop: 2 }}
                          >
                            <input
                              type="text"
                              dir="rtl"
                              data-testid={`modal-word-type-add-word-input-${wordType.id}`}
                              aria-label={`Ajouter des mots au type ${wordType.name}`}
                              value={addValue}
                              onChange={(event) => setWordTypeAddInputs((prev) => ({ ...prev, [wordType.id]: event.target.value }))}
                              placeholder={`Ajouter un mot dans « ${wordType.name} »…`}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                boxSizing: "border-box",
                                background: "var(--surface2)",
                                color: "var(--text)",
                                border: "1px solid var(--border2)",
                                borderRadius: 6,
                                padding: "5px 9px",
                                fontSize: 13.5,
                                fontFamily: "'Amiri Quran', serif",
                              }}
                            />
                            <button
                              type="submit"
                              className="btn-small"
                              data-testid={`modal-word-type-add-word-submit-${wordType.id}`}
                              disabled={!addValue.trim()}
                              style={{
                                padding: "5px 10px",
                                fontSize: 10,
                                fontWeight: 700,
                                borderColor: typeHex,
                                color: typeHex,
                                background: `${typeHex}1c`,
                                opacity: addValue.trim() ? 1 : 0.5,
                                whiteSpace: "nowrap",
                              }}
                            >
                              ＋ Ajouter
                            </button>
                          </form>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "groups" && (
            <div
              id="modal-panel-global-groups"
              role="tabpanel"
              aria-labelledby="modal-tab-global-groups"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Verse Groups (Collections — cloud synced via quran_collections) */}
              {canManageVerseGroups && (
                <section
                  data-testid="modal-verse-groups-section"
                  aria-label="Groupes de versets"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    padding: 12,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface2)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "#c878ff", fontFamily: "'Cinzel', serif" }}>
                      GROUPES DE VERSETS
                    </strong>
                    <span style={{ fontSize: 9.5, color: "var(--text3)", fontVariantNumeric: "tabular-nums" }}>
                      {verseGroupsCount} groupe{verseGroupsCount > 1 ? "s" : ""} · {totalVersesInGroups} verset{totalVersesInGroups > 1 ? "s" : ""}
                    </span>
                  </div>

                  {onCreateVerseGroup && (
                    <form
                      data-testid="modal-create-verse-group-form"
                      onSubmit={handleCreateVerseGroupSubmit}
                      style={{ display: "flex", flexDirection: "column", gap: 8 }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="text"
                          data-testid="modal-create-verse-group-name-input"
                          aria-label="Nom du nouveau groupe de versets"
                          value={newVerseGroupName}
                          onChange={(event) => setNewVerseGroupName(event.target.value)}
                          placeholder="Ex: Douas, Patience, Miséricorde…"
                          style={{
                            flex: "1 1 180px",
                            minWidth: 0,
                            boxSizing: "border-box",
                            background: "var(--surface)",
                            color: "var(--text)",
                            border: "1px solid var(--border2)",
                            borderRadius: 7,
                            padding: "7px 10px",
                            fontSize: 11.5,
                          }}
                        />
                        <input
                          type="color"
                          data-testid="modal-create-verse-group-color-picker"
                          aria-label="Couleur du groupe de versets"
                          value={activeNewVerseGroupHex}
                          onChange={(event) => setNewVerseGroupColor(event.target.value)}
                          style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                        />
                        <button
                          type="submit"
                          className="btn-small"
                          data-testid="modal-create-verse-group-submit"
                          disabled={!newVerseGroupName.trim()}
                          style={{
                            padding: "7px 12px",
                            fontSize: 10.5,
                            fontWeight: 700,
                            borderColor: activeNewVerseGroupHex,
                            color: activeNewVerseGroupHex,
                            background: `${activeNewVerseGroupHex}1c`,
                            opacity: newVerseGroupName.trim() ? 1 : 0.5,
                          }}
                        >
                          ＋ Créer
                        </button>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                          const isSelected = activeNewVerseGroupHex.toLowerCase() === swatch.toLowerCase();
                          return (
                            <button
                              key={swatch}
                              type="button"
                              aria-label={`Choisir la couleur de groupe de versets ${swatch}`}
                              data-testid={`modal-create-verse-group-swatch-${swatch.replace("#", "")}`}
                              onClick={() => setNewVerseGroupColor(swatch)}
                              style={{
                                width: 20,
                                height: 20,
                                borderRadius: 5,
                                border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                                background: swatch,
                                boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                                cursor: "pointer",
                                padding: 0,
                              }}
                            />
                          );
                        })}
                      </div>
                    </form>
                  )}

                  {verseGroupFeedback && (
                    <div
                      role="status"
                      data-testid="modal-verse-group-feedback"
                      style={{
                        fontSize: 10,
                        padding: "6px 9px",
                        borderRadius: 7,
                        border: "1px solid rgba(111, 207, 154, 0.45)",
                        background: "rgba(111, 207, 154, 0.12)",
                        color: "#6fcf9a",
                      }}
                    >
                      ✓ {verseGroupFeedback}
                    </div>
                  )}

                  {verseGroupsCount > 3 && (
                    <input
                      type="search"
                      data-testid="modal-verse-group-search"
                      aria-label="Rechercher un groupe de versets"
                      value={verseGroupSearch}
                      onChange={(event) => setVerseGroupSearch(event.target.value)}
                      placeholder="Rechercher un groupe de versets…"
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 9px",
                        fontSize: 11,
                      }}
                    />
                  )}

                  {filteredVerseGroups.length === 0 ? (
                    <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "8px 4px", textAlign: "center" }}>
                      {verseGroupsCount > 0
                        ? "Aucun groupe de versets ne correspond à la recherche."
                        : "Aucun groupe de versets créé. Créez-en un ci-dessus pour y ranger des versets."}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 290, overflowY: "auto" }}>
                      {filteredVerseGroups.map((group) => {
                        const groupHex = /^#[0-9a-f]{6}$/i.test(group?.color) ? group.color : "#c878ff";
                        const ayatsList = Array.isArray(group?.ayats) ? group.ayats : EMPTY_ARRAY;
                        const isExpanded = expandedVerseGroupId === group.id;
                        const isConfirmingDelete = confirmDeleteVerseGroupId === group.id;
                        const inputValue = group.id in verseGroupDraftNames ? verseGroupDraftNames[group.id] : (group.name || "");
                        const currentInGroup = Boolean(
                          currentVerseEntry && isAyatInVerseGroup(group, currentVerseEntry.surahNum, currentVerseEntry.ayatNum)
                        );
                        const defaultPickSurah = selectedSurahNum || ayatTarget?.surahNum || (safeSurahs[0] ? Number(safeSurahs[0].number) : 1);
                        const pickedSurahNum = Number(verseGroupPickSurah[group.id] ?? defaultPickSurah);
                        const pickedSurahInfo = resolveSurahInfo(pickedSurahNum);
                        const pickedAyatNum = Number(verseGroupPickAyat[group.id] ?? 1);
                        const isAddingThisGroup = addingVerseToGroupId === group.id;
                        return (
                          <div
                            key={group.id}
                            data-testid={`modal-verse-group-${group.id}`}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                              padding: "8px 10px",
                              borderRadius: 8,
                              background: "var(--surface)",
                              border: `1px solid ${groupHex}66`,
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                              {onUpdateVerseGroup ? (
                                <input
                                  type="color"
                                  data-testid={`modal-edit-verse-group-color-${group.id}`}
                                  aria-label={`Modifier la couleur du groupe ${group.name}`}
                                  value={groupHex}
                                  onChange={(event) => onUpdateVerseGroup(group.id, { color: event.target.value })}
                                  style={{ width: 26, height: 22, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                                />
                              ) : (
                                <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: groupHex, flexShrink: 0 }} />
                              )}
                              {onUpdateVerseGroup ? (
                                <input
                                  type="text"
                                  data-testid={`modal-edit-verse-group-name-${group.id}`}
                                  aria-label={`Renommer le groupe ${group.name}`}
                                  value={inputValue}
                                  onChange={(event) => handleVerseGroupNameChange(group.id, event.target.value)}
                                  onBlur={() => handleVerseGroupNameBlur(group.id)}
                                  style={{
                                    flex: "1 1 130px",
                                    minWidth: 0,
                                    boxSizing: "border-box",
                                    background: "var(--surface2)",
                                    color: groupHex,
                                    fontWeight: 600,
                                    border: "1px solid var(--border)",
                                    borderRadius: 6,
                                    padding: "4px 8px",
                                    fontSize: 11.5,
                                  }}
                                />
                              ) : (
                                <span style={{ flex: "1 1 130px", minWidth: 0, color: groupHex, fontWeight: 600, fontSize: 11.5 }}>
                                  {group.name}
                                </span>
                              )}
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-toggle-verse-group-${group.id}`}
                                aria-expanded={isExpanded}
                                onClick={() => setExpandedVerseGroupId(isExpanded ? null : group.id)}
                                style={{
                                  fontSize: 9.5,
                                  padding: "4px 8px",
                                  color: isExpanded ? groupHex : "var(--text2)",
                                  borderColor: isExpanded ? groupHex : "var(--border2)",
                                  fontVariantNumeric: "tabular-nums",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {ayatsList.length} verset{ayatsList.length > 1 ? "s" : ""} {isExpanded ? "▾" : "▸"}
                              </button>
                              {currentVerseEntry && onToggleAyatInVerseGroup && (
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-verse-group-toggle-current-${group.id}`}
                                  aria-pressed={currentInGroup}
                                  title={currentInGroup
                                    ? `Retirer S.${currentVerseEntry.surahNum}:${currentVerseEntry.ayatNum} de « ${group.name} »`
                                    : `Ajouter S.${currentVerseEntry.surahNum}:${currentVerseEntry.ayatNum} à « ${group.name} »`}
                                  onClick={() => {
                                    onToggleAyatInVerseGroup(group.id, currentVerseEntry);
                                    setVerseGroupFeedback(
                                      currentInGroup
                                        ? `S.${currentVerseEntry.surahNum} · V.${currentVerseEntry.ayatNum} retiré de « ${group.name} ».`
                                        : `S.${currentVerseEntry.surahNum} · V.${currentVerseEntry.ayatNum} ajouté à « ${group.name} ».`
                                    );
                                  }}
                                  style={{
                                    fontSize: 9.5,
                                    padding: "4px 8px",
                                    borderColor: currentInGroup ? groupHex : "var(--border2)",
                                    color: currentInGroup ? groupHex : "var(--text2)",
                                    background: currentInGroup ? `${groupHex}1f` : "transparent",
                                    fontVariantNumeric: "tabular-nums",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {currentInGroup ? `✓ ${currentVerseEntry.surahNum}:${currentVerseEntry.ayatNum}` : `＋ ${currentVerseEntry.surahNum}:${currentVerseEntry.ayatNum}`}
                                </button>
                              )}
                              {onDeleteVerseGroup && !isConfirmingDelete && (
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-delete-verse-group-${group.id}`}
                                  aria-label={`Supprimer le groupe ${group.name}`}
                                  onClick={() => setConfirmDeleteVerseGroupId(group.id)}
                                  style={{ padding: "4px 7px", fontSize: 10, color: "var(--red)" }}
                                >
                                  🗑
                                </button>
                              )}
                            </div>

                            {isConfirmingDelete && (
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingTop: 2 }}>
                                <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                                  Supprimer « {group.name} » ({ayatsList.length} verset{ayatsList.length > 1 ? "s" : ""}) ?
                                </span>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-cancel-delete-verse-group-${group.id}`}
                                  onClick={() => setConfirmDeleteVerseGroupId(null)}
                                  style={{ fontSize: 9.5, padding: "4px 8px" }}
                                >
                                  Annuler
                                </button>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`modal-confirm-delete-verse-group-${group.id}`}
                                  onClick={() => {
                                    onDeleteVerseGroup(group.id);
                                    setConfirmDeleteVerseGroupId(null);
                                    if (expandedVerseGroupId === group.id) setExpandedVerseGroupId(null);
                                    setVerseGroupFeedback(`Groupe « ${group.name} » supprimé.`);
                                  }}
                                  style={{ fontSize: 9.5, padding: "4px 8px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                                >
                                  Confirmer
                                </button>
                              </div>
                            )}

                            {isExpanded && (
                              <div
                                data-testid={`modal-verse-group-content-${group.id}`}
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 6,
                                  paddingTop: 6,
                                  borderTop: "1px solid var(--border)",
                                }}
                              >
                                {showAyatSelector && onToggleAyatInVerseGroup && (
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                    <select
                                      aria-label={`Choisir une sourate à ajouter dans ${group.name}`}
                                      data-testid={`modal-verse-group-pick-surah-${group.id}`}
                                      value={pickedSurahNum}
                                      onChange={(event) => {
                                        const nextS = Number(event.target.value);
                                        setVerseGroupPickSurah((prev) => ({ ...prev, [group.id]: nextS }));
                                        setVerseGroupPickAyat((prev) => ({ ...prev, [group.id]: 1 }));
                                      }}
                                      style={{
                                        flex: "1 1 150px",
                                        minWidth: 0,
                                        background: "var(--surface2)",
                                        color: "var(--text)",
                                        border: "1px solid var(--border2)",
                                        borderRadius: 6,
                                        padding: "4px 7px",
                                        fontSize: 10.5,
                                      }}
                                    >
                                      {safeSurahs.map((surah) => (
                                        <option key={surah.number} value={surah.number}>
                                          {surah.number}. {surah.englishName || `Sourate ${surah.number}`}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      aria-label={`Choisir un verset à ajouter dans ${group.name}`}
                                      data-testid={`modal-verse-group-pick-ayat-${group.id}`}
                                      value={pickedAyatNum}
                                      onChange={(event) => {
                                        setVerseGroupPickAyat((prev) => ({ ...prev, [group.id]: Number(event.target.value) || 1 }));
                                      }}
                                      style={{
                                        minWidth: 78,
                                        background: "var(--surface2)",
                                        color: "var(--text)",
                                        border: "1px solid var(--border2)",
                                        borderRadius: 6,
                                        padding: "4px 6px",
                                        fontSize: 10.5,
                                        fontVariantNumeric: "tabular-nums",
                                      }}
                                    >
                                      {Array.from({ length: Math.max(1, pickedSurahInfo.numberOfAyahs || 1) }, (_, idx) => idx + 1).map((num) => (
                                        <option key={num} value={num}>
                                          v.{num}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      className="btn-small"
                                      data-testid={`modal-verse-group-add-ayat-${group.id}`}
                                      disabled={isAddingThisGroup}
                                      onClick={() => handleAddPickedVerseToGroup(group)}
                                      style={{
                                        fontSize: 9.5,
                                        padding: "4px 9px",
                                        borderColor: groupHex,
                                        color: groupHex,
                                        background: `${groupHex}1a`,
                                        whiteSpace: "nowrap",
                                      }}
                                    >
                                      {isAddingThisGroup ? "Ajout…" : "＋ Ajouter"}
                                    </button>
                                  </div>
                                )}

                                <div data-testid={`modal-verse-group-ayats-${group.id}`} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                  {ayatsList.length === 0 ? (
                                    <span style={{ fontSize: 10, color: "var(--text3)", padding: "2px 0" }}>
                                      Aucun verset dans ce groupe.
                                    </span>
                                  ) : (
                                    ayatsList.map((entry) => {
                                      const info = resolveSurahInfo(entry.surahNum);
                                      const label = `S.${entry.surahNum} ${entry.surahEn || info.surahEn} · v.${entry.ayatNum}`;
                                      return (
                                        <div
                                          key={`${entry.surahNum}:${entry.ayatNum}`}
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 8,
                                            padding: "3px 0",
                                            borderBottom: "1px solid rgba(255,255,255,0.05)",
                                            fontSize: 10.5,
                                          }}
                                        >
                                          {showAyatSelector ? (
                                            <button
                                              type="button"
                                              data-testid={`modal-verse-group-jump-${group.id}-${entry.surahNum}-${entry.ayatNum}`}
                                              onClick={() => {
                                                setActiveTab("colors");
                                                setSelectedSurahNum(Number(entry.surahNum));
                                                setSelectedAyatNum(Number(entry.ayatNum));
                                              }}
                                              style={{
                                                background: "transparent",
                                                border: "none",
                                                padding: 0,
                                                cursor: "pointer",
                                                color: groupHex,
                                                fontSize: 10.5,
                                                fontVariantNumeric: "tabular-nums",
                                                textDecoration: "underline",
                                                textDecorationColor: `${groupHex}88`,
                                                textUnderlineOffset: 2,
                                                whiteSpace: "nowrap",
                                              }}
                                            >
                                              {label}
                                            </button>
                                          ) : (
                                            <span style={{ color: groupHex, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                                              {label}
                                            </span>
                                          )}
                                          {entry.text && (
                                            <span
                                              lang="ar"
                                              dir="rtl"
                                              style={{
                                                flex: 1,
                                                minWidth: 0,
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                                fontFamily: "'Amiri Quran', serif",
                                                fontSize: 14,
                                                color: "var(--text2)",
                                              }}
                                            >
                                              {entry.text}
                                            </span>
                                          )}
                                          {onToggleAyatInVerseGroup && (
                                            <button
                                              type="button"
                                              data-testid={`modal-verse-group-remove-${group.id}-${entry.surahNum}-${entry.ayatNum}`}
                                              aria-label={`Retirer ${label} de ${group.name}`}
                                              onClick={() => onToggleAyatInVerseGroup(group.id, entry)}
                                              style={{
                                                marginLeft: entry.text ? 0 : "auto",
                                                background: "transparent",
                                                border: "none",
                                                padding: "2px 4px",
                                                cursor: "pointer",
                                                color: "var(--text3)",
                                                fontSize: 10,
                                              }}
                                            >
                                              ✕
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Create Shared Group */}
              <form
                data-testid="modal-create-group-form"
                onSubmit={handleCreateGroupSubmit}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    NOUVEAU GROUPE COMMUN
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    Disponible sur tous les ayats
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    data-testid="modal-create-group-name-input"
                    aria-label="Nom du nouveau groupe commun"
                    value={newGroupName}
                    onChange={(event) => setNewGroupName(event.target.value)}
                    placeholder="Ex: Promesse, Récit, Rappel…"
                    style={{
                      flex: "1 1 180px",
                      minWidth: 0,
                      boxSizing: "border-box",
                      background: "var(--surface)",
                      color: "var(--text)",
                      border: "1px solid var(--border2)",
                      borderRadius: 7,
                      padding: "7px 10px",
                      fontSize: 11.5,
                    }}
                  />
                  <input
                    type="color"
                    data-testid="modal-create-group-color-picker"
                    aria-label="Couleur du nouveau groupe commun"
                    value={activeNewGroupHex}
                    onChange={(event) => setNewGroupColor(event.target.value)}
                    style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  />
                  <button
                    type="submit"
                    className="btn-small"
                    data-testid="modal-create-group-submit"
                    disabled={!newGroupName.trim()}
                    style={{
                      padding: "7px 12px",
                      fontSize: 10.5,
                      fontWeight: 700,
                      borderColor: activeNewGroupHex,
                      color: activeNewGroupHex,
                      background: `${activeNewGroupHex}1c`,
                      opacity: newGroupName.trim() ? 1 : 0.5,
                    }}
                  >
                    ＋ Créer
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                    const isSelected = activeNewGroupHex.toLowerCase() === swatch.toLowerCase();
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Choisir la couleur de groupe ${swatch}`}
                        data-testid={`modal-create-group-swatch-${swatch.replace("#", "")}`}
                        onClick={() => setNewGroupColor(swatch)}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                          background: swatch,
                          boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      />
                    );
                  })}
                </div>
              </form>

              {groupFeedback && (
                <div
                  role="status"
                  data-testid="modal-group-feedback"
                  style={{
                    fontSize: 10.5,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(111, 207, 154, 0.45)",
                    background: "rgba(111, 207, 154, 0.12)",
                    color: "#6fcf9a",
                  }}
                >
                  ✓ {groupFeedback}
                </div>
              )}

              {/* Existing Shared Groups Manager */}
              <section
                data-testid="modal-global-groups-manager"
                aria-label="Catalogue des groupes communs"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    GROUPES COMMUNS ENREGISTRÉS
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    {filteredGroups.length} affiché{filteredGroups.length > 1 ? "s" : ""} / {groupsCount}
                  </span>
                </div>

                <input
                  type="search"
                  data-testid="modal-global-group-search"
                  aria-label="Rechercher un groupe commun"
                  value={groupSearch}
                  onChange={(event) => setGroupSearch(event.target.value)}
                  placeholder="Rechercher un groupe…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 11.5,
                  }}
                />

                {filteredGroups.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "12px 8px", textAlign: "center" }}>
                    {groupsCount > 0
                      ? "Aucun groupe ne correspond à la recherche."
                      : "Aucun groupe commun créé pour le moment."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
                    {filteredGroups.map((group) => {
                      const groupHex = /^#[0-9a-f]{6}$/i.test(group?.color) ? group.color : "#5bc8f5";
                      const isConfirmingDelete = confirmDeleteGroupId === group.id;
                      const inputValue = group.id in groupDraftNames ? groupDraftNames[group.id] : (group.name || "");
                      return (
                        <div
                          key={group.id}
                          data-testid={`modal-global-group-${group.id}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                            padding: "8px 10px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${groupHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <input
                              type="color"
                              data-testid={`modal-edit-group-color-${group.id}`}
                              aria-label={`Modifier la couleur du groupe ${group.name}`}
                              value={groupHex}
                              onChange={(event) => onUpdateGroup?.(group.id, { color: event.target.value })}
                              style={{ width: 30, height: 24, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            <input
                              type="text"
                              data-testid={`modal-edit-group-name-${group.id}`}
                              aria-label={`Renommer le groupe ${group.name}`}
                              value={inputValue}
                              onChange={(event) => handleGroupNameChange(group.id, event.target.value)}
                              onBlur={() => handleGroupNameBlur(group.id)}
                              style={{
                                flex: "1 1 140px",
                                minWidth: 0,
                                boxSizing: "border-box",
                                background: "var(--surface2)",
                                color: groupHex,
                                fontWeight: 600,
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                padding: "5px 8px",
                                fontSize: 11.5,
                              }}
                            />
                            {hasAyatTarget && onStartGroupSelection && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-assign-group-${group.id}`}
                                onClick={() => onStartGroupSelection(group.id)}
                                style={{
                                  fontSize: 9.5,
                                  padding: "4px 8px",
                                  borderColor: groupHex,
                                  color: groupHex,
                                  background: `${groupHex}1a`,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ＋ Assigner
                              </button>
                            )}
                            {!isConfirmingDelete && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-delete-group-${group.id}`}
                                aria-label={`Supprimer le groupe ${group.name}`}
                                onClick={() => setConfirmDeleteGroupId(group.id)}
                                style={{ padding: "4px 8px", fontSize: 10, color: "var(--red)" }}
                              >
                                🗑
                              </button>
                            )}
                          </div>

                          {isConfirmingDelete && (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingTop: 2 }}>
                              <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                                Supprimer « {group.name} » de tous les ayats ?
                              </span>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-cancel-delete-group-${group.id}`}
                                onClick={() => setConfirmDeleteGroupId(null)}
                                style={{ fontSize: 9.5, padding: "4px 8px" }}
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-confirm-delete-group-${group.id}`}
                                onClick={() => {
                                  onDeleteGroup?.(group.id);
                                  setConfirmDeleteGroupId(null);
                                  setGroupFeedback(`Groupe « ${group.name} » supprimé.`);
                                }}
                                style={{ fontSize: 9.5, padding: "4px 8px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                              >
                                Confirmer
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "parts" && (
            <div
              id="modal-panel-global-parts"
              role="tabpanel"
              aria-labelledby="modal-tab-global-parts"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {partsFeedback && (
                <div
                  role="status"
                  data-testid="modal-parts-feedback"
                  style={{
                    fontSize: 10.5,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(111, 207, 154, 0.45)",
                    background: "rgba(111, 207, 154, 0.12)",
                    color: "#6fcf9a",
                  }}
                >
                  ✓ {partsFeedback}
                </div>
              )}

              {/* 1. Expressions / séquences de mots communes */}
              <form
                data-testid="modal-create-phrase-form"
                onSubmit={handleCreatePhraseSubmit}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    EXPRESSIONS COMMUNES (MULTI-MOTS)
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    Surlignées dans tous les ayats
                  </span>
                </div>

                <input
                  type="text"
                  dir="rtl"
                  lang="ar"
                  data-testid="modal-create-phrase-text-input"
                  aria-label="Expression arabe commune"
                  value={newPhraseText}
                  onChange={(event) => setNewPhraseText(event.target.value)}
                  placeholder="Ex: يَا أَيُّهَا الَّذِينَ آمَنُوا"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 16,
                    fontFamily: "'Amiri Quran', serif",
                  }}
                />

                {displayedAyatWords.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 9, color: "var(--text3)" }}>
                      Astuce : cliquez des mots de {ayatLabel || "l’ayat"} pour composer l’expression
                    </span>
                    <div dir="rtl" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {displayedAyatWords.map((word, index) => (
                        <button
                          key={`phrase-pick-${index}`}
                          type="button"
                          lang="ar"
                          className="btn-small"
                          data-testid={`modal-phrase-pick-word-${index}`}
                          onClick={() => setNewPhraseText((curr) => (curr.trim() ? `${curr.trim()} ${word}` : word))}
                          style={{ fontFamily: "'Amiri Quran', serif", fontSize: 15, padding: "2px 7px" }}
                        >
                          {word}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    data-testid="modal-create-phrase-label-input"
                    aria-label="Libellé de l'expression (optionnel)"
                    value={newPhraseLabel}
                    onChange={(event) => setNewPhraseLabel(event.target.value)}
                    placeholder="Libellé (ex: Appel aux croyants)"
                    style={{
                      flex: "1 1 150px",
                      minWidth: 0,
                      boxSizing: "border-box",
                      background: "var(--surface)",
                      color: "var(--text)",
                      border: "1px solid var(--border2)",
                      borderRadius: 7,
                      padding: "6px 9px",
                      fontSize: 11,
                    }}
                  />
                  {safeGroups.length > 0 && (
                    <select
                      data-testid="modal-create-phrase-group-select"
                      aria-label="Groupe commun associé à l'expression"
                      value={newPhraseGroupId}
                      onChange={(event) => setNewPhraseGroupId(event.target.value)}
                      style={{
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 8px",
                        fontSize: 11,
                      }}
                    >
                      <option value="">Sans groupe</option>
                      {safeGroups.map((group) => (
                        <option key={group.id} value={group.id}>{group.name || "Bloc"}</option>
                      ))}
                    </select>
                  )}
                  <input
                    type="color"
                    data-testid="modal-create-phrase-color-picker"
                    aria-label="Couleur de l'expression commune"
                    value={activeNewPhraseHex}
                    onChange={(event) => setNewPhraseColor(event.target.value)}
                    style={{ width: 32, height: 26, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  />
                  <button
                    type="button"
                    className="btn-small"
                    data-testid="modal-toggle-phrase-style-options"
                    aria-expanded={showPhraseStyleOptions}
                    onClick={() => setShowPhraseStyleOptions((prev) => !prev)}
                    style={{ fontSize: 9.5, padding: "5px 8px", color: showPhraseStyleOptions ? activeNewPhraseHex : "var(--text2)" }}
                  >
                    ⚙ Style
                  </button>
                  <button
                    type="submit"
                    className="btn-small"
                    data-testid="modal-create-phrase-submit"
                    disabled={!newPhraseText.trim()}
                    style={{
                      padding: "6px 11px",
                      fontSize: 10,
                      fontWeight: 700,
                      borderColor: activeNewPhraseHex,
                      color: activeNewPhraseHex,
                      background: `${activeNewPhraseHex}1c`,
                      opacity: newPhraseText.trim() ? 1 : 0.5,
                    }}
                  >
                    ＋ Ajouter
                  </button>
                </div>
                {showPhraseStyleOptions && (
                  <div style={{ paddingTop: 6, borderTop: "1px solid var(--border)" }}>
                    <WordStyleFields
                      value={newPhraseStyle}
                      color={activeNewPhraseHex}
                      groups={safeGroups}
                      prefix="modal-phrase-style"
                      showLabel={false}
                      showGroup={false}
                      previewText={newPhraseText.trim() || "بِسْمِ اللَّهِ"}
                      onChange={setNewPhraseStyle}
                    />
                  </div>
                )}
              </form>

              <section
                data-testid="modal-global-phrases-manager"
                aria-label="Expressions communes enregistrées"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    EXPRESSIONS ENREGISTRÉES ({safePhrases.length})
                  </strong>
                </div>
                {safePhrases.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "8px 4px", textAlign: "center" }}>
                    Aucune expression commune enregistrée.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
                    {safePhrases.map((phrase) => {
                      const phraseHex = /^#[0-9a-f]{6}$/i.test(phrase?.color) ? phrase.color : "#6fcf9a";
                      const isConfirming = confirmDeletePhraseId === phrase.id;
                      return (
                        <div
                          key={phrase.id}
                          data-testid={`modal-global-phrase-${phrase.id}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 5,
                            padding: "7px 9px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${phraseHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                            <span lang="ar" dir="rtl" style={{ flex: "1 1 130px", fontFamily: "'Amiri Quran', serif", fontSize: 18, color: phraseHex, textAlign: "right" }}>
                              {phrase.text}
                            </span>
                            {phrase.label && (
                              <span style={{ fontSize: 9.5, color: "var(--text3)" }}>{phrase.label}</span>
                            )}
                            <input
                              type="color"
                              data-testid={`modal-edit-phrase-color-${phrase.id}`}
                              aria-label={`Modifier la couleur de l'expression ${phrase.label || phrase.text}`}
                              value={phraseHex}
                              onChange={(event) => onUpdatePhrasePattern?.(phrase.id, { color: event.target.value })}
                              style={{ width: 28, height: 22, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            {!isConfirming && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-delete-phrase-${phrase.id}`}
                                aria-label={`Supprimer l'expression ${phrase.label || phrase.text}`}
                                onClick={() => setConfirmDeletePhraseId(phrase.id)}
                                style={{ padding: "3px 7px", fontSize: 10, color: "var(--red)" }}
                              >
                                🗑
                              </button>
                            )}
                          </div>
                          {isConfirming && (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                              <span style={{ fontSize: 9.5, color: "var(--red)", marginRight: "auto" }}>Supprimer cette expression ?</span>
                              <button type="button" className="btn-small" onClick={() => setConfirmDeletePhraseId(null)} style={{ fontSize: 9, padding: "3px 7px" }}>Annuler</button>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-confirm-delete-phrase-${phrase.id}`}
                                onClick={() => {
                                  onDeletePhrasePattern?.(phrase.id);
                                  setConfirmDeletePhraseId(null);
                                  setPartsFeedback(`Expression supprimée.`);
                                }}
                                style={{ fontSize: 9, padding: "3px 7px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                              >
                                Confirmer
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 2. Modèles / noms de parties communs */}
              <form
                data-testid="modal-create-template-form"
                onSubmit={handleCreateTemplateSubmit}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 9,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    MODÈLES / NOMS DE PARTIES COMMUNS
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    Applicables en 1 clic sur toute partie
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    data-testid="modal-create-template-name-input"
                    aria-label="Nom du modèle de partie"
                    value={newTemplateName}
                    onChange={(event) => setNewTemplateName(event.target.value)}
                    placeholder="Ex: Introduction, Rappel, Promesse…"
                    style={{
                      flex: "1 1 160px",
                      minWidth: 0,
                      boxSizing: "border-box",
                      background: "var(--surface)",
                      color: "var(--text)",
                      border: "1px solid var(--border2)",
                      borderRadius: 7,
                      padding: "6px 9px",
                      fontSize: 11.5,
                    }}
                  />
                  {safeGroups.length > 0 && (
                    <select
                      data-testid="modal-create-template-group-select"
                      aria-label="Groupe commun associé au modèle"
                      value={newTemplateGroupId}
                      onChange={(event) => setNewTemplateGroupId(event.target.value)}
                      style={{
                        background: "var(--surface)",
                        color: "var(--text)",
                        border: "1px solid var(--border2)",
                        borderRadius: 7,
                        padding: "6px 8px",
                        fontSize: 11,
                      }}
                    >
                      <option value="">Sans groupe</option>
                      {safeGroups.map((group) => (
                        <option key={group.id} value={group.id}>{group.name || "Bloc"}</option>
                      ))}
                    </select>
                  )}
                  <input
                    type="color"
                    data-testid="modal-create-template-color-picker"
                    aria-label="Couleur du modèle de partie"
                    value={activeNewTemplateHex}
                    onChange={(event) => setNewTemplateColor(event.target.value)}
                    style={{ width: 32, height: 26, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  />
                  <button
                    type="submit"
                    className="btn-small"
                    data-testid="modal-create-template-submit"
                    disabled={!newTemplateName.trim()}
                    style={{
                      padding: "6px 11px",
                      fontSize: 10,
                      fontWeight: 700,
                      borderColor: activeNewTemplateHex,
                      color: activeNewTemplateHex,
                      background: `${activeNewTemplateHex}1c`,
                      opacity: newTemplateName.trim() ? 1 : 0.5,
                    }}
                  >
                    ＋ Créer
                  </button>
                </div>
                {newTemplateName.trim() && (() => {
                  const previewGroup = safeGroups.find((g) => g.id === newTemplateGroupId);
                  return (
                    <div
                      data-testid="modal-create-template-preview"
                      style={{
                        display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
                        paddingTop: 6, borderTop: "1px solid var(--border)",
                        fontSize: 10.5, color: "var(--text3)",
                      }}
                    >
                      <span>Aperçu :</span>
                      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: activeNewTemplateHex, flexShrink: 0 }} />
                      <span style={{ color: activeNewTemplateHex, fontWeight: 600 }}>{newTemplateName.trim()}</span>
                      {previewGroup && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Groupe : {previewGroup.name || "Bloc"}</span>
                        </>
                      )}
                    </div>
                  );
                })()}
              </form>

              <section
                data-testid="modal-global-templates-manager"
                aria-label="Modèles de parties communs enregistrés"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                  MODÈLES ENREGISTRÉS ({safeTemplates.length})
                </strong>
                {safeTemplates.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "8px 4px", textAlign: "center" }}>
                    Aucun modèle de partie enregistré.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 7, maxHeight: 260, overflowY: "auto" }}>
                    {safeTemplates.map((template) => {
                      const templateHex = /^#[0-9a-f]{6}$/i.test(template?.color) ? template.color : "#c878ff";
                      const isConfirming = confirmDeleteTemplateId === template.id;
                      return (
                        <div
                          key={template.id}
                          data-testid={`modal-global-template-${template.id}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                            padding: "9px 11px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${templateHex}55`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <input
                              type="color"
                              data-testid={`modal-edit-template-color-${template.id}`}
                              aria-label={`Modifier la couleur du modèle ${template.name}`}
                              value={templateHex}
                              onChange={(event) => onUpdatePartTemplate?.(template.id, { color: event.target.value })}
                              style={{ width: 28, height: 22, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            <input
                              type="text"
                              data-testid={`modal-edit-template-name-${template.id}`}
                              aria-label={`Modifier le nom du modèle ${template.name}`}
                              value={template.name || ""}
                              onChange={(event) => onUpdatePartTemplate?.(template.id, { name: event.target.value })}
                              style={{
                                flex: "1 1 130px",
                                minWidth: 0,
                                boxSizing: "border-box",
                                background: "var(--surface2)",
                                color: templateHex,
                                fontWeight: 600,
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                padding: "5px 8px",
                                fontSize: 11.5,
                              }}
                            />
                            {safeGroups.length > 0 && (
                              <select
                                data-testid={`modal-edit-template-group-${template.id}`}
                                aria-label={`Groupe associé au modèle ${template.name}`}
                                value={template.groupId || ""}
                                onChange={(event) => onUpdatePartTemplate?.(template.id, { groupId: event.target.value || null })}
                                style={{
                                  background: "var(--surface2)",
                                  color: "var(--text2)",
                                  border: "1px solid var(--border)",
                                  borderRadius: 6,
                                  padding: "4px 6px",
                                  fontSize: 10,
                                  maxWidth: 140,
                                }}
                              >
                                <option value="">Sans groupe</option>
                                {safeGroups.map((group) => (
                                  <option key={group.id} value={group.id}>{group.name || "Bloc"}</option>
                                ))}
                              </select>
                            )}
                            {!isConfirming && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-delete-template-${template.id}`}
                                aria-label={`Supprimer le modèle ${template.name}`}
                                onClick={() => setConfirmDeleteTemplateId(template.id)}
                                style={{ padding: "3px 7px", fontSize: 10, color: "var(--red)" }}
                              >
                                🗑
                              </button>
                            )}
                          </div>
                          {isConfirming && (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6 }}>
                              <span style={{ fontSize: 9.5, color: "var(--red)", marginRight: "auto" }}>Supprimer ce modèle ?</span>
                              <button type="button" className="btn-small" onClick={() => setConfirmDeleteTemplateId(null)} style={{ fontSize: 9, padding: "3px 7px" }}>Annuler</button>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-confirm-delete-template-${template.id}`}
                                onClick={() => {
                                  onDeletePartTemplate?.(template.id);
                                  setConfirmDeleteTemplateId(null);
                                  setPartsFeedback(`Modèle supprimé.`);
                                }}
                                style={{ fontSize: 9, padding: "3px 7px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                              >
                                Confirmer
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

