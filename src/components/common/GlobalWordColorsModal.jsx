import React, { useEffect, useMemo, useRef, useState } from "react";
import {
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
  formatWordStyleSummary,
  hasExtraWordStyle,
  normalizeWordStyle,
} from "../../utils/partGroupSelection.js";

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
}) {
  const resolveInitialTab = (tab) => (tab === "groups" || tab === "parts" ? tab : "colors");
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
  const hasInitializedSelectionRef = useRef(false);

  // Common groups management state
  const [groupSearch, setGroupSearch] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupColor, setNewGroupColor] = useState("#5bc8f5");
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [groupDraftNames, setGroupDraftNames] = useState({});
  const [groupFeedback, setGroupFeedback] = useState(null);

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

  const safeColors = globalWordColors && typeof globalWordColors === "object" ? globalWordColors : {};
  const safeWordStyles = globalWordStyles && typeof globalWordStyles === "object" ? globalWordStyles : {};
  const safeWordRules = useMemo(
    () => (Array.isArray(globalWordRules) ? globalWordRules : EMPTY_ARRAY),
    [globalWordRules]
  );
  const totalCount = Object.keys(safeColors).length;
  const activeHex = /^#[0-9a-f]{6}$/i.test(selectedColor) ? selectedColor : "#ffd166";

  const safeGroups = useMemo(
    () => (Array.isArray(globalPartGroups) ? globalPartGroups : EMPTY_ARRAY),
    [globalPartGroups]
  );
  const groupsCount = safeGroups.length;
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

  useEffect(() => {
    if (!isOpen) {
      hasInitializedSelectionRef.current = false;
      setConfirmClearAll(false);
      setSearch("");
      setGroupSearch("");
      setNewGroupName("");
      setConfirmDeleteGroupId(null);
      setGroupDraftNames({});
      setGroupFeedback(null);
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

  if (!isOpen) return null;

  const hasAyatTarget = Boolean(ayatTarget?.surahNum && ayatTarget?.ayatNum);
  const showAyatSelector = safeSurahs.length > 0;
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
            ▦ Groupes ({groupsCount})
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
                      <div style={{ fontSize: 9.5, color: "var(--text3)" }}>
                        Cliquez un mot pour appliquer la couleur globale partout (re-cliquez avec la même couleur pour retirer).
                      </div>
                      <div dir="rtl" data-testid="modal-ayat-words-list" style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-start" }}>
                        {displayedAyatWords.map((word, index) => {
                          const normalized = normalizeWord(word);
                          const currentColor = normalized ? safeColors[normalized] || null : null;
                          const sameColor = Boolean(currentColor && currentColor.toLowerCase() === activeHex.toLowerCase());
                          return (
                            <button
                              key={`${selectedSurahNum || "t"}-${selectedAyatNum || 0}-${normalized}-${index}`}
                              type="button"
                              lang="ar"
                              data-testid={`modal-ayat-word-${index}`}
                              aria-pressed={Boolean(currentColor)}
                              title={sameColor
                                ? "Cliquer pour retirer la couleur globale"
                                : `Appliquer ${activeHex} à toutes les occurrences de « ${word} »`}
                              onClick={() => {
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
                              }}
                            >
                              {word}
                            </button>
                          );
                        })}
                      </div>
                    </>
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
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    {managedEntries.length} affiché{managedEntries.length > 1 ? "s" : ""} / {totalCount}
                  </span>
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
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 230, overflowY: "auto" }}>
                    {managedEntries.map(([word, color]) => {
                      const entryHex = /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffd166";
                      const encoded = encodeURIComponent(word);
                      const entryStyle = normalizeWordStyle(safeWordStyles[word] || entryHex, entryHex);
                      const summaryTags = formatWordStyleSummary(entryStyle);
                      const isEditingStyle = editingWordStyleKey === word;
                      return (
                        <div
                          key={word}
                          data-testid={`modal-managed-global-word-color-${encoded}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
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

          {activeTab === "groups" && (
            <div
              id="modal-panel-global-groups"
              role="tabpanel"
              aria-labelledby="modal-tab-global-groups"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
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
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 190, overflowY: "auto" }}>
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
                            gap: 5,
                            padding: "7px 9px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${templateHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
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

