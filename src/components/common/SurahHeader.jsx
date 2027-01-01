import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { sel, uiActions, playerActions } from "../../store.js";
import { masteryColor, computeMastery, computeDisplayedPartMastery } from "./Mastery.jsx";
import { getActiveTajweedColors } from "../../utils/tajweedRules.js";
import { TajweedColorPickerModal } from "./TajweedColorPickerModal.jsx";
import { UX_MODES, getUxProfile, isSimplifiedUxMode, getSimplifiedLayoutConfig, getCompactLayoutConfig } from "../../utils/uxProfileManager.js";
import { DEFAULT_AYAT_FONT_SIZE, MIN_AYAT_FONT_SIZE, MAX_AYAT_FONT_SIZE } from "../../utils/readingPerformance.js";
import { SurahAllOptionsModal } from "./SurahAllOptionsModal.jsx";
import { EditableUiSlot } from "./EditableUiSlot.jsx";
import { AnimatedCollapsible, useAnimatedPresence } from "./AnimatedWrappers.jsx";
import { getQuarterHizbForSurahAyah, getQuarterFractionMeta } from "../../utils/quarterHizbUtils.js";
import {
  STUDY_RECENCY_TIER_LIST,
  STUDY_RECENCY_FILTERS,
  getStudyRecencyInfo,
  matchesStudyRecencyFilter,
} from "../../utils/studyRecency.js";
import {
  ROOT_HIGHLIGHT_SCOPES,
  buildRootInfoEntries,
  getAyatsForRootHighlightScope,
} from "../../utils/partGroupSelection.js";
import { arabicRoot, wordTranslit, ARABIC_ROOTS } from "../../utils/arabicUtils.js";

const normalizeRootAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

export function SurahHeader({
  selectedSurah,
  surahs,
  setSelectedSurah,
  setSidebarOpen,
  ayats,
  getLData,
  setLData,
  surahStats,
  pageMode,
  setPageMode,
  activePageCoran,
  setactivePageCoran,
  hizbMode = false,
  setHizbMode = () => {},
  activeHizbCoran = null,
  setActiveHizbCoran = () => {},
  quarterHizbMode = false,
  setQuarterHizbMode = () => {},
  activeQuarterHizbCoran = null,
  setActiveQuarterHizbCoran = () => {},
  juzMode = false,
  setJuzMode = () => {},
  activeJuzCoran = null,
  setActiveJuzCoran = () => {},
  currentHizbCrossAyats = [],
  resolvedActiveHizb = null,
  currentQuarterCrossAyats = [],
  resolvedActiveQuarterHizb = null,
  mainAyatIdx,
  learnData,
  lkey,
  pageMeta,
  surahMeta,
  jumpToAyatNumber,
  // Tajweed
  showQalqala,
  toggleQalqala,
  showMadd,
  toggleMadd,
  showIzhar,
  toggleIzhar,
  showIdgham,
  toggleIdgham,
  showIkhfa,
  toggleIkhfa,
  showIqlab,
  toggleIqlab,
  showGhunnah,
  toggleGhunnah,
  showShadda,
  toggleShadda,
  showTajweedTone,
  toggleTajweedTone,
  // Options
  fullScreenSelectedAyat,
  toggleFullScreen,
  announceNum,
  toggleAnnounceNum,
  spellCheck,
  toggleSpellCheck,
  showParts,
  toggleShowParts,
  autoPageFollow,
  setAutoPageFollow,
  // Translation
  translationLang,
  setTranslationLang,
  TRANS_LABELS,
  // Timestamps
  showTsBar,
  setShowTsBar,
  loadedCount,
  recitatorId,
  RECITATORS,
  handleTimestampsFiles,
  timestampsMap,
  setTimestampsMap,
  navigate,
  onNavigateSurah,
  // Same-root highlighting
  rootHighlightScope = "none",
  onRootHighlightScopeChange,
  selectedHighlightRoot = null,
  onSelectedHighlightRootChange,
  rootInfoTabOpen,
  onToggleRootInfoTab,
  wbwTranslations = null,
  inlineIconsPosition = "center",
  onChangeInlineIconsPosition = null,
}) {
  const [showSurahInfo, setShowSurahInfo] = useState(false);
  const [showAyatJump, setShowAyatJump] = useState(false);
  const [ayatSearchInput, setAyatSearchInput] = useState("");
  const [showTajweedDrawer, setShowTajweedDrawer] = useState(false);
  const [showOptionsDrawer, setShowOptionsDrawer] = useState(false);
  const [showLangDrawer, setShowLangDrawer] = useState(false);
  const anyDrawerOpen = showTajweedDrawer || showOptionsDrawer || showLangDrawer;
  const drawerBackdropPresence = useAnimatedPresence(anyDrawerOpen, 180);
  const tajweedDrawerPresence = useAnimatedPresence(showTajweedDrawer, 200);
  const optionsDrawerPresence = useAnimatedPresence(showOptionsDrawer, 200);
  const langDrawerPresence = useAnimatedPresence(showLangDrawer, 200);
  const [showColorPickerModal, setShowColorPickerModal] = useState(false);
  const [showMasteryFilter, setShowMasteryFilter] = useState(false);
  const [showRootPanel, setShowRootPanel] = useState(false);
  const [localRootInfoTabOpen, setLocalRootInfoTabOpen] = useState(true);
  const [rootInfoFilterMode, setRootInfoFilterMode] = useState("auto");
  const [showAllOptionsModal, setShowAllOptionsModal] = useState(false);

  const dispatch = useDispatch();
  const ayatFontSize = useSelector(sel.ayatFontSize) || DEFAULT_AYAT_FONT_SIZE;
  const tajweedPalette = useSelector(sel.tajweedPalette) || "classic";
  const tajweedCustomColors = useSelector(sel.tajweedCustomColors) || {};
  const activeTjColors = getActiveTajweedColors(tajweedPalette, tajweedCustomColors);
  const isCoachEnabled = useSelector(sel.tajweedCoachEnabled);
  const tajweedColorsEnabled = useSelector(sel.tajweedColorsEnabled) !== false;
  const tajweedMode = useSelector(sel.tajweedMode);
  const cachedSurahsMap = useSelector(sel.cachedSurahsMap);
  const uxMode = useSelector(sel.uxMode);
  const compactMode = useSelector(sel.compactMode);
  const uiElementsVisibility = useSelector(sel.uiElementsVisibility);
  const currentUx = getUxProfile(uxMode);
  const layoutCfg = getSimplifiedLayoutConfig(uxMode);
  const compactCfg = getCompactLayoutConfig(compactMode, uxMode);

  // Redux Tajweed selectors with fallback for robust activation
  const storeShowQalqala     = useSelector(sel.showQalqala);
  const storeShowMadd        = useSelector(sel.showMadd);
  const storeShowIzhar       = useSelector(sel.showIzhar);
  const storeShowIdgham      = useSelector(sel.showIdgham);
  const storeShowIkhfa       = useSelector(sel.showIkhfa);
  const storeShowIqlab       = useSelector(sel.showIqlab);
  const storeShowGhunnah     = useSelector(sel.showGhunnah);
  const storeShowShadda      = useSelector(sel.showShadda);
  const storeShowTajweedTone = useSelector(sel.showTajweedTone);

  const tjQalqala     = showQalqala !== undefined ? showQalqala : storeShowQalqala;
  const tjToggleQalqala = toggleQalqala || (() => dispatch(uiActions.toggleQalqala()));
  const tjMadd        = showMadd !== undefined ? showMadd : storeShowMadd;
  const tjToggleMadd  = toggleMadd || (() => dispatch(uiActions.toggleMadd()));
  const tjIzhar       = showIzhar !== undefined ? showIzhar : storeShowIzhar;
  const tjToggleIzhar = toggleIzhar || (() => dispatch(uiActions.toggleIzhar()));
  const tjIdgham      = showIdgham !== undefined ? showIdgham : storeShowIdgham;
  const tjToggleIdgham = toggleIdgham || (() => dispatch(uiActions.toggleIdgham()));
  const tjIkhfa       = showIkhfa !== undefined ? showIkhfa : storeShowIkhfa;
  const tjToggleIkhfa = toggleIkhfa || (() => dispatch(uiActions.toggleIkhfa()));
  const tjIqlab       = showIqlab !== undefined ? showIqlab : storeShowIqlab;
  const tjToggleIqlab = toggleIqlab || (() => dispatch(uiActions.toggleIqlab()));
  const tjGhunnah     = showGhunnah !== undefined ? showGhunnah : storeShowGhunnah;
  const tjToggleGhunnah = toggleGhunnah || (() => dispatch(uiActions.toggleGhunnah()));
  const tjShadda      = showShadda !== undefined ? showShadda : storeShowShadda;
  const tjToggleShadda = toggleShadda || (() => dispatch(uiActions.toggleShadda()));
  const tjTajweedTone = showTajweedTone !== undefined ? showTajweedTone : storeShowTajweedTone;
  const tjToggleTajweedTone = toggleTajweedTone || (() => dispatch(uiActions.toggleTajweedTone()));

  const masteryFilterRange  = useSelector(sel.masteryFilterRange);
  const masteryFilterActive = useSelector(sel.masteryFilterActive);
  const masteryFilterPreset = useSelector(sel.masteryFilterPreset);
  const ayatFilterRange     = useSelector(sel.ayatFilterRange);
  const ayatFilterActive    = useSelector(sel.ayatFilterActive);
  const showStudyRecency    = useSelector(sel.showStudyRecency);
  const studyRecencyFilter  = useSelector(sel.studyRecencyFilter);
  const isAnyFilterActive   = useSelector(sel.isAnyFilterActive);

  const totalAyahsInSurah = selectedSurah?.numberOfAyahs || ayats?.length || 1;
  const currentAyatRange = ayatFilterRange || [1, totalAyahsInSurah];

  const matchingAyatsCount = React.useMemo(() => {
    if (!ayats || !ayats.length) return 0;
    const [minM, maxM] = masteryFilterRange || [0, 100];
    const [fromA, toA] = ayatFilterRange || [1, totalAyahsInSurah];
    const now = new Date();
    return ayats.filter(a => {
      const snNum = Number(a.surahNumber ?? a.surah?.number ?? selectedSurah?.number ?? 1);
      const anNum = Number(a.numberInSurah);
      if (ayatFilterActive && (anNum < fromA || anNum > toA)) return false;
      const ldVal = learnData?.[`${snNum}:${anNum}`];
      if (masteryFilterActive) {
        const m = computeMastery(ldVal, a.text);
        if (m < minM || m > maxM) return false;
      }
      if (studyRecencyFilter && studyRecencyFilter !== "all") {
        const recencyInfo = getStudyRecencyInfo(ldVal, now);
        if (!matchesStudyRecencyFilter(recencyInfo, studyRecencyFilter)) return false;
      }
      return true;
    }).length;
  }, [ayats, learnData, selectedSurah?.number, masteryFilterRange, masteryFilterActive, ayatFilterRange, ayatFilterActive, studyRecencyFilter, totalAyahsInSurah]);

  const effectiveRootInfoTabOpen = rootInfoTabOpen !== undefined ? Boolean(rootInfoTabOpen) : localRootInfoTabOpen;
  const handleToggleRootInfoTab = () => {
    if (typeof onToggleRootInfoTab === "function") onToggleRootInfoTab();
    else setLocalRootInfoTabOpen((v) => !v);
  };

  const rootInfoSummary = React.useMemo(() => {
    if (!showRootPanel || !effectiveRootInfoTabOpen || !Array.isArray(ayats) || ayats.length === 0) {
      return null;
    }
    const targetAyat = ayats[mainAyatIdx] || ayats[0];
    const effectiveScope = rootHighlightScope !== "none" ? rootHighlightScope : "ayat";
    const resolveHizb = (a) => (a?.hizb != null ? a.hizb : (a?.hizbQuarter != null ? Math.ceil(Number(a.hizbQuarter) / 4) : null));
    const scopeAyats = getAyatsForRootHighlightScope({
      scope: effectiveScope,
      targetAyat,
      allAyats: ayats,
      hizbCrossAyats: currentHizbCrossAyats,
      getAyatHizb: resolveHizb,
    });
    const snFallback = selectedSurah?.number || 1;
    const getMeaning = (root, forms, verses) => {
      if (ARABIC_ROOTS && ARABIC_ROOTS[root]) return ARABIC_ROOTS[root];
      const formWord = forms?.[0]?.word;
      const fromTranslit = wordTranslit(root) || (formWord ? wordTranslit(formWord) : null);
      if (fromTranslit) return fromTranslit;
      if (wbwTranslations && translationLang && Array.isArray(verses)) {
        for (const v of verses) {
          const vSurah = v.surahNumber || snFallback;
          const wbwList = wbwTranslations[`${translationLang}:${vSurah}`]?.[v.numberInSurah];
          if (wbwList && Array.isArray(v.wordIndices)) {
            for (const wi of v.wordIndices) {
              const rawWbw = Array.isArray(wbwList) ? wbwList[wi] : wbwList?.[wi];
              const txt = typeof rawWbw === "string"
                ? rawWbw.trim()
                : String(rawWbw?.text || rawWbw?.translation || rawWbw?.meaning || "").trim();
              if (txt) return txt;
            }
          }
        }
      }
      return "";
    };
    return buildRootInfoEntries(scopeAyats, {
      getRoot: arabicRoot,
      normalizeWord: normalizeRootAr,
      getMeaning,
      scope: effectiveScope,
      focusRoot: null,
    });
  }, [
    showRootPanel,
    effectiveRootInfoTabOpen,
    ayats,
    mainAyatIdx,
    rootHighlightScope,
    currentHizbCrossAyats,
    selectedSurah?.number,
    wbwTranslations,
    translationLang,
  ]);

  if (!selectedSurah) return null;

  const sn = selectedSurah.number;
  const getAyatHizb = (a) => a?.hizb != null ? a.hizb : (a?.hizbQuarter != null ? Math.ceil(a.hizbQuarter / 4) : null);
  const getAyatQuarterHizb = (a) => {
    if (!a) return null;
    if (a.hizbQuarter != null) return a.hizbQuarter;
    const aSn = Number(a.surahNumber ?? a.surah?.number ?? sn);
    return getQuarterHizbForSurahAyah(aSn, a.numberInSurah);
  };
  const activeAyat = ayats[mainAyatIdx] || ayats[0];
  const curPage    = pageMode        ? (activePageCoran ?? activeAyat?.page ?? null) : null;
  const curHizb    = hizbMode        ? (resolvedActiveHizb ?? activeHizbCoran ?? getAyatHizb(activeAyat)) : null;
  const curQuarter = quarterHizbMode ? (resolvedActiveQuarterHizb ?? activeQuarterHizbCoran ?? getAyatQuarterHizb(activeAyat)) : null;
  const curJuz     = juzMode         ? (activeJuzCoran  ?? activeAyat?.juz ?? null) : null;
  const displayPage    = curPage ?? activeAyat?.page ?? surahMeta?.page ?? null;
  const displayHizb    = curHizb ?? getAyatHizb(activeAyat) ?? pageMeta?.hizb ?? surahMeta?.hizb ?? null;
  const displayQuarter = curQuarter ?? getAyatQuarterHizb(activeAyat) ?? null;
  const displayQuarterMeta = displayQuarter ? getQuarterFractionMeta(displayQuarter) : null;
  const displayJuz     = curJuz  ?? activeAyat?.juz  ?? pageMeta?.juz  ?? surahMeta?.juz  ?? null;

  const displayPageAyats = displayPage != null ? ayats.filter(a => a.page === displayPage) : [];
  const displayHizbAyats = displayHizb != null
    ? (hizbMode && currentHizbCrossAyats?.length > 0
        ? currentHizbCrossAyats
        : ayats.filter(a => getAyatHizb(a) === displayHizb))
    : [];
  const displayQuarterAyats = displayQuarter != null
    ? (quarterHizbMode && currentQuarterCrossAyats?.length > 0
        ? currentQuarterCrossAyats
        : ayats.filter(a => getAyatQuarterHizb(a) === displayQuarter))
    : [];
  const displayJuzAyats = displayJuz != null ? ayats.filter(a => a.juz === displayJuz) : [];

  const displayPageMastery    = computeDisplayedPartMastery(displayPageAyats, learnData, sn);
  const displayHizbMastery    = computeDisplayedPartMastery(displayHizbAyats, learnData, sn);
  const displayQuarterMastery = computeDisplayedPartMastery(displayQuarterAyats, learnData, sn);
  const displayJuzMastery     = computeDisplayedPartMastery(displayJuzAyats, learnData, sn);

  const pageAyats = curPage
    ? displayPageAyats
    : curQuarter
    ? displayQuarterAyats
    : curHizb
    ? displayHizbAyats
    : curJuz
    ? displayJuzAyats
    : ayats;

  const displayedPartMastery = computeDisplayedPartMastery(pageAyats, learnData, sn);
  const curQuarterMeta = curQuarter ? getQuarterFractionMeta(curQuarter) : null;
  const activePartModeLabel = curPage
    ? `P.${curPage}`
    : curQuarter
    ? (curQuarterMeta ? `${curQuarterMeta.shortLabel}` : `Q.${curQuarter}`)
    : curHizb
    ? `H.${curHizb}`
    : curJuz
    ? `J.${curJuz}`
    : null;
  const activePartFullTitle = curPage
    ? `LA PAGE ${curPage}`
    : curQuarter
    ? `LE QUART ${curQuarter}/240 (${curQuarterMeta?.shortLabel || ''})`
    : curHizb
    ? `LE HIZB ${curHizb}`
    : curJuz
    ? `LE JUZ ${curJuz}`
    : `TOUTE LA SOURATE`;

  const isSurahFullyLearned = ayats.length > 0 && ayats.every(a => getLData(selectedSurah.number, a.numberInSurah)?.learned);
  const isDisplayedPartFullyLearned = activePartModeLabel ? displayedPartMastery.isFullyLearned : isSurahFullyLearned;
  const markDisplayedPartLearned = () => pageAyats.forEach(a => {
    const aSn = a.surahNumber ?? a.surah?.number ?? selectedSurah.number;
    setLData(aSn, a.numberInSurah, d => ({ ...d, learned: true }));
  });
  const unmarkDisplayedPartLearned = () => pageAyats.forEach(a => {
    const aSn = a.surahNumber ?? a.surah?.number ?? selectedSurah.number;
    setLData(aSn, a.numberInSurah, d => ({ ...d, learned: false }));
  });

  const st = surahStats[selectedSurah.number];
  const totalAyahs = selectedSurah.numberOfAyahs || 0;
  const totalMasteryPct = totalAyahs > 0 ? Math.round((st?.mastery || 0) / totalAyahs) : 0;
  const headerMasteryPct = activePartModeLabel ? displayedPartMastery.masteryPct : totalMasteryPct;

  const totalParts = pageAyats.reduce((s, a) => {
    const aSn = a.surahNumber ?? a.surah?.number ?? sn;
    return s + (learnData[lkey(aSn, a.numberInSurah)]?.parts?.length || 0);
  }, 0);
  const totalUnk = pageAyats.reduce((s, a) => {
    const aSn = a.surahNumber ?? a.surah?.number ?? sn;
    return s + (learnData[lkey(aSn, a.numberInSurah)]?.unknownWords?.length || 0);
  }, 0);
  const meta = pageMode && pageMeta ? pageMeta : surahMeta;

  const anyTj = tjQalqala || tjMadd || tjIzhar || tjIdgham || tjIkhfa || tjIqlab || tjGhunnah || tjShadda || tjTajweedTone;
  const activeTjCount = [tjQalqala, tjMadd, tjIzhar, tjIdgham, tjIkhfa, tjIqlab, tjGhunnah, tjShadda, tjTajweedTone].filter(Boolean).length;
  const anyOpt = announceNum || spellCheck || showParts || pageMode || hizbMode || quarterHizbMode || juzMode || fullScreenSelectedAyat;
  const activeOptCount = [announceNum, spellCheck, showParts, pageMode, hizbMode, quarterHizbMode, juzMode, fullScreenSelectedAyat].filter(Boolean).length;
  const langLabel = translationLang ? (TRANS_LABELS[translationLang] || translationLang.toUpperCase()) : "OFF";

  // Prev / Next Surah
  const prevSurah = surahs?.find(s => s.number === selectedSurah.number - 1);
  const nextSurah = surahs?.find(s => s.number === selectedSurah.number + 1);

  const handleJumpSubmit = (val) => {
    const n = parseInt(val || ayatSearchInput, 10);
    if (!isNaN(n) && n >= 1 && n <= totalAyahs) {
      jumpToAyatNumber(n);
      setAyatSearchInput("");
      setShowAyatJump(false);
    }
  };

  const handleStepJump = (delta) => {
    const current = parseInt(ayatSearchInput || (mainAyatIdx >= 0 ? ayats[mainAyatIdx]?.numberInSurah : 1), 10);
    const nextVal = Math.min(Math.max(1, current + delta), totalAyahs);
    setAyatSearchInput(String(nextVal));
  };

  const isMeccan = selectedSurah.revelationType === "Meccan";

  return (
    <div
      className="m-surah-header-container"
      id="surah-header-mobile"
      data-compact-mode={compactMode ? "true" : "false"}
    >
      {/* Backdrop for mobile bottom sheets */}
      {drawerBackdropPresence.shouldRender && (
        <div
          className={`m-surah-drawer-backdrop${drawerBackdropPresence.isClosing ? " is-closing" : ""}${drawerBackdropPresence.effectiveAnim ? "" : " no-anim"}`}
          aria-hidden="true"
          onClick={() => {
            setShowTajweedDrawer(false);
            setShowOptionsDrawer(false);
            setShowLangDrawer(false);
          }}
        />
      )}

      {/* ── Ultra-Compact Surah Header (Height / 2) ── */}
      <EditableUiSlot elementId="surahHeaderCard" inline={false} className="ui-edit-header-container" animatePresence="vertical">
        <div className="m-surah-card-compact">
        {/* Row 1: Navigation + Surah Identity + Quick Status */}
        <div className="m-surah-compact-row">
          {/* Prev Surah */}
          <EditableUiSlot elementId="surahNavigation" inline={true} showPlaceholder={true}>
            <button
              className={`m-compact-nav-btn ${!prevSurah ? 'disabled' : ''}`}
              disabled={!prevSurah}
              onClick={() => {
                if (onNavigateSurah) onNavigateSurah('prev');
                else if (prevSurah) setSelectedSurah(prevSurah);
              }}
              title={prevSurah ? `Sourate précédente : ${prevSurah.englishName} (même verset)` : "Première sourate"}
            >
              ‹
            </button>
          </EditableUiSlot>

          {/* Center clickable surah title */}
          <EditableUiSlot elementId="surahTitle" inline={true} className="m-surah-title-edit-slot">
            <div
              className="m-surah-compact-title"
              onClick={() => setSidebarOpen(true)}
              title="Changer de sourate (ouvrir la liste)"
            >
              <span className="m-compact-num">№ {selectedSurah.number}</span>
              <span className="m-compact-ar">{selectedSurah.name}</span>
              <span className="m-compact-en">{selectedSurah.englishName}</span>
              <EditableUiSlot elementId="surahMeta" inline={true}>
                <span className="m-compact-meta">
                  {compactCfg.showHeaderMetrics ? (
                    <>
                      {selectedSurah.numberOfAyahs}v · {isMeccan ? 'Mecq' : 'Méd'}
                      {displayPage ? ` · P.${displayPage}${pageMode || displayPageMastery.masteryPct > 0 ? ` (${displayPageMastery.masteryPct}%)` : ''}` : ''}
                      {displayHizb ? ` · H.${displayHizb}${hizbMode || displayHizbMastery.masteryPct > 0 ? ` (${displayHizbMastery.masteryPct}%)` : ''}` : ''}
                      {displayQuarterMeta ? ` · Q.${displayQuarter} (${displayQuarterMeta.symbol})${quarterHizbMode || displayQuarterMastery.masteryPct > 0 ? ` (${displayQuarterMastery.masteryPct}%)` : ''}` : ''}
                      {displayJuz ? ` · J.${displayJuz}${juzMode || displayJuzMastery.masteryPct > 0 ? ` (${displayJuzMastery.masteryPct}%)` : ''}` : ''}
                      {cachedSurahsMap?.[selectedSurah.number]?.isComplete ? ' · 💾 ✓' : cachedSurahsMap?.[selectedSurah.number]?.audioCount > 0 ? ` · 💾 ${cachedSurahsMap[selectedSurah.number].audioCount}/${cachedSurahsMap[selectedSurah.number].totalCount}` : ''}
                    </>
                  ) : (
                    compactMode ? `${selectedSurah.numberOfAyahs}v` : `${selectedSurah.numberOfAyahs} versets`
                  )}
                </span>
              </EditableUiSlot>
              <span className="m-compact-chevron">▾</span>
            </div>
          </EditableUiSlot>

          {/* Quick status & Next Surah */}
          <div className="m-surah-compact-actions">
            {/* Mastery Pill — hidden in simplified child & beginner modes */}
            <EditableUiSlot
              elementId="surahMastery"
              condition={layoutCfg.showHeaderMetrics}
              inline={true}
            >
              <button
                type="button"
                onClick={() => setShowSurahInfo(v => !v)}
                className={`m-compact-mastery ${showSurahInfo ? 'active' : ''}`}
                style={{
                  borderColor: masteryColor(headerMasteryPct),
                  color: masteryColor(headerMasteryPct),
                  cursor: 'pointer',
                }}
                title={
                  activePartModeLabel
                    ? `Maîtrise ${activePartModeLabel} : ${displayedPartMastery.masteryPct}% (${displayedPartMastery.learnedCount}/${displayedPartMastery.totalCount} v.) · Sourate : ${totalMasteryPct}%`
                    : "Voir les statistiques et options de la sourate"
                }
              >
                {activePartModeLabel ? `${activePartModeLabel} · ${headerMasteryPct}%` : `${headerMasteryPct}%`} {isDisplayedPartFullyLearned ? '✓' : '▾'}
              </button>
            </EditableUiSlot>

            {/* Word-timestamp coverage for the currently selected reciter and surah. */}
            <EditableUiSlot elementId="surahTimestampsIndicator" inline={true}>
            {(() => {
              const timestampTotal = totalAyahs || ayats.length || 0;
              const timestampComplete = timestampTotal > 0 && loadedCount >= timestampTotal;
              const timestampPartial = loadedCount > 0 && !timestampComplete;
              const timestampColor = timestampComplete ? "#55c78a" : timestampPartial ? "#f0b45a" : "var(--text3)";
              const timestampStatus = timestampComplete ? "loaded" : timestampPartial ? "partial" : "empty";
              const timestampMessage = timestampComplete
                ? `Tous les timestamps sont chargés pour cette sourate : ${loadedCount}/${timestampTotal} ayats.`
                : timestampPartial
                ? `Timestamps partiellement chargés : ${loadedCount}/${timestampTotal} ayats pour cette sourate.`
                : "Aucun timestamp chargé pour cette sourate et ce récitateur.";
              return (
                <button
                  type="button"
                  data-testid="surah-timestamps-status"
                  data-status={timestampStatus}
                  aria-label={timestampMessage}
                  title={`${timestampMessage} Cliquer pour ouvrir le panneau de chargement.`}
                  onClick={() => setShowTsBar?.(true)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 4,
                    minHeight: 28,
                    padding: "3px 7px",
                    borderRadius: 8,
                    border: `1px solid ${timestampColor}66`,
                    background: timestampComplete ? "rgba(85,199,138,.12)" : timestampPartial ? "rgba(240,180,90,.10)" : "rgba(255,255,255,.035)",
                    color: timestampColor,
                    fontSize: 9,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  <span aria-hidden="true" style={{ fontSize: 14, lineHeight: 1 }}>⏱</span>
                  <span aria-hidden="true" style={{ fontSize: 10 }}>{timestampComplete ? "✓" : timestampPartial ? "◔" : "—"}</span>
                  <span>{loadedCount}/{timestampTotal}</span>
                </button>
              );
            })()}
            </EditableUiSlot>

            {/* Next Surah */}
            <EditableUiSlot elementId="surahNavigation" inline={true} showPlaceholder={false}>
              <button
                className={`m-compact-nav-btn ${!nextSurah ? 'disabled' : ''}`}
                disabled={!nextSurah}
                onClick={() => {
                  if (onNavigateSurah) onNavigateSurah('next');
                  else if (nextSurah) setSelectedSurah(nextSurah);
                }}
                title={nextSurah ? `Sourate suivante : ${nextSurah.englishName} (même verset)` : "Dernière sourate"}
              >
                ›
              </button>
            </EditableUiSlot>
          </div>
        </div>

        {/* Row 2: Slim Bismillah line (except Surah 9 At-Tawbah) */}
        <EditableUiSlot
          elementId="surahBismillah"
          condition={selectedSurah.number !== 9}
          inline={false}
        >
          <div className="m-compact-bismillah-bar">
            <span className="m-bism-ornament">❖</span>
            <span className="m-compact-bism-text">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
            <span className="m-bism-ornament">❖</span>
          </div>
        </EditableUiSlot>

        {/* Expandable Detailed Stats Grid + Mark All Learned */}
        <AnimatedCollapsible isOpen={showSurahInfo} className="m-surah-info-collapse">
          <div className="m-surah-info-grid">
            <div
              className="m-info-stat-card page"
              style={pageMode ? { borderColor: '#c878ff', background: 'rgba(200,120,255,0.12)' } : undefined}
            >
              <div className="m-stat-num" style={{ color: '#c878ff' }}>
                {displayPage ?? '—'}
                {displayPage != null && (
                  <span style={{ fontSize: 10, marginLeft: 5, color: masteryColor(displayPageMastery.masteryPct) }}>
                    · {displayPageMastery.masteryPct}%
                  </span>
                )}
              </div>
              <div className="m-stat-tag">
                PAGE {displayPage != null ? `(${displayPageMastery.learnedCount}/${displayPageMastery.totalCount} v.)` : 'DU MUSHAF'}
              </div>
            </div>
            <div
              className="m-info-stat-card hizb"
              style={hizbMode ? { borderColor: '#ffd166', background: 'rgba(255,209,102,0.12)' } : undefined}
            >
              <div className="m-stat-num" style={{ color: '#ffd166' }}>
                {displayHizb ?? '—'}
                {displayHizb != null && (
                  <span style={{ fontSize: 10, marginLeft: 5, color: masteryColor(displayHizbMastery.masteryPct) }}>
                    · {displayHizbMastery.masteryPct}%
                  </span>
                )}
              </div>
              <div className="m-stat-tag">
                HIZB {displayHizb != null ? `(${displayHizbMastery.learnedCount}/${displayHizbMastery.totalCount} v.)` : ''}
              </div>
            </div>
            <div
              className="m-info-stat-card quarter"
              style={quarterHizbMode ? { borderColor: '#38bdf8', background: 'rgba(56,189,248,0.12)' } : undefined}
            >
              <div className="m-stat-num" style={{ color: '#38bdf8' }}>
                {displayQuarterMeta ? `${displayQuarterMeta.shortLabel}` : '—'}
                {displayQuarter != null && (
                  <span style={{ fontSize: 10, marginLeft: 5, color: masteryColor(displayQuarterMastery.masteryPct) }}>
                    · {displayQuarterMastery.masteryPct}%
                  </span>
                )}
              </div>
              <div className="m-stat-tag">
                QUART {displayQuarter != null ? `#${displayQuarter} (${displayQuarterMastery.learnedCount}/${displayQuarterMastery.totalCount} v.)` : 'DE HIZB'}
              </div>
            </div>
            <div
              className="m-info-stat-card juz"
              style={juzMode ? { borderColor: '#56d4bc', background: 'rgba(86,212,188,0.12)' } : undefined}
            >
              <div className="m-stat-num" style={{ color: '#a8edea' }}>
                {displayJuz ?? '—'}
                {displayJuz != null && (
                  <span style={{ fontSize: 10, marginLeft: 5, color: masteryColor(displayJuzMastery.masteryPct) }}>
                    · {displayJuzMastery.masteryPct}%
                  </span>
                )}
              </div>
              <div className="m-stat-tag">
                JUZ {displayJuz != null ? `(${displayJuzMastery.learnedCount}/${displayJuzMastery.totalCount} v.)` : ''}
              </div>
            </div>
            <div className="m-info-stat-card">
              <div className="m-stat-num" style={{ color: 'var(--gold2)' }}>
                {activePartModeLabel ? `${displayedPartMastery.learnedCount}/${displayedPartMastery.totalCount}` : selectedSurah.numberOfAyahs}
              </div>
              <div className="m-stat-tag">
                {activePartModeLabel ? `APPRIS (${activePartModeLabel})` : `VERSETS (${totalMasteryPct}%)`}
              </div>
            </div>
            <div className="m-info-stat-card">
              <div className="m-stat-num" style={{ color: '#5bc8f5' }}>{meta?.wordCount ?? '—'}</div>
              <div className="m-stat-tag">MOTS</div>
            </div>
            <div className="m-info-stat-card">
              <div className="m-stat-num" style={{ color: '#c878ff' }}>{totalParts}</div>
              <div className="m-stat-tag">PARTIES DÉCOUPÉES</div>
            </div>
            <div className="m-info-stat-card">
              <div className="m-stat-num" style={{ color: totalUnk > 0 ? '#ff9f43' : 'var(--text3)' }}>{totalUnk}</div>
              <div className="m-stat-tag">MOTS À REVOIR</div>
            </div>
            {pageAyats.length > 0 && (
              <button
                type="button"
                onClick={isDisplayedPartFullyLearned ? unmarkDisplayedPartLearned : markDisplayedPartLearned}
                className="m-info-stat-card"
                style={{
                  cursor: 'pointer',
                  borderColor: isDisplayedPartFullyLearned ? 'var(--green)' : 'rgba(255,255,255,0.12)',
                  background: isDisplayedPartFullyLearned ? 'rgba(76,175,129,0.14)' : 'rgba(255,255,255,0.03)',
                }}
              >
                <div className="m-stat-num" style={{ color: isDisplayedPartFullyLearned ? 'var(--green)' : 'var(--text2)', fontSize: 13 }}>
                  {isDisplayedPartFullyLearned ? '✓ APPRISE' : '✓ MARQUER'}
                </div>
                <div className="m-stat-tag">{isDisplayedPartFullyLearned ? 'DÉMARQUER TOUT' : activePartFullTitle}</div>
              </button>
            )}
          </div>
        </AnimatedCollapsible>
        </div>
      </EditableUiSlot>

      {/* ── Reading Actions Bar (Simplified for Child/Beginner, Full for Standard/Expert) ── */}
      <EditableUiSlot elementId="surahActionsBar" inline={false} className="ui-edit-header-container" animatePresence="vertical">
        <div className="m-surah-actions-bar">
          {isSimplifiedUxMode(uxMode) ? (
            <>
              {/* Quick Translation Toggle for Beginner / Child */}
              <EditableUiSlot elementId="surahActLang" inline={true}>
                <button
                  type="button"
                  onClick={() => {
                    setShowLangDrawer(v => !v);
                    setShowTajweedDrawer(false);
                    setShowOptionsDrawer(false);
                    setShowRootPanel(false);
                  }}
                  className={`m-action-btn lang ${translationLang ? 'active' : ''}`}
                >
                  <span className="m-act-icon">🌐</span>
                  <span className="m-act-label">{translationLang ? langLabel : "TRADUCTION"}</span>
                </button>
              </EditableUiSlot>

              {/* UX Mode Interactive Badge shown only if configured (top navbar already has it) */}
              <EditableUiSlot
                elementId="surahActUx"
                condition={layoutCfg.showDuplicateUxBadge}
                inline={true}
              >
                <button
                  type="button"
                  id="surah-header-ux-badge"
                  onClick={() => dispatch(uiActions.setShowUxModeModal(true))}
                  className={`m-action-btn ux-mode-btn ${uxMode}`}
                  title={`Mode d'interface : ${currentUx.name} (Cliquez pour changer)`}
                >
                  <span className="m-act-icon">{currentUx.icon}</span>
                  <span className="m-act-label">{currentUx.shortLabel.toUpperCase()}</span>
                </button>
              </EditableUiSlot>

              {/* All Options Modal Trigger for Child & Beginner Mode */}
              <EditableUiSlot elementId="surahActOptions" inline={true}>
                <button
                  id="surah-header-all-options-btn"
                  onClick={() => setShowAllOptionsModal(true)}
                  className={`m-action-btn all-options-btn ${(showAllOptionsModal || activeTjCount > 0 || anyOpt || isAnyFilterActive) ? 'active' : ''}`}
                  title="Toutes les options de lecture (Tajweed, affichage, versets, filtres)"
                  style={{
                    borderColor: 'var(--gold)',
                    background: 'rgba(201, 168, 76, 0.16)',
                    color: 'var(--gold2)',
                    fontWeight: 700,
                  }}
                >
                  <span className="m-act-icon">⚙️</span>
                  <span className="m-act-label">{uxMode === 'child' ? 'OPTIONS & TAJWID' : 'TOUTES LES OPTIONS'}</span>
                  <span style={{ fontSize: 8, opacity: 0.7, marginLeft: 1 }}>▾</span>
                  {(activeTjCount > 0 || activeOptCount > 0 || isAnyFilterActive) && (
                    <span className="m-act-badge" style={{ background: 'var(--gold)', color: '#000' }}>
                      {(activeTjCount > 0 ? 1 : 0) + (activeOptCount > 0 ? 1 : 0) + (isAnyFilterActive ? 1 : 0)}
                    </span>
                  )}
                </button>
              </EditableUiSlot>

              {/* Same-Root Highlighting Trigger for Child & Beginner Mode */}
              <EditableUiSlot elementId="surahActRoot" inline={true}>
                <button
                  type="button"
                  data-testid="surah-header-root-btn"
                  onClick={() => {
                    setShowRootPanel(v => !v);
                    setShowLangDrawer(false);
                    setShowTajweedDrawer(false);
                    setShowOptionsDrawer(false);
                    setShowAyatJump(false);
                    setShowMasteryFilter(false);
                  }}
                  className={`m-action-btn root-highlight ${rootHighlightScope !== "none" || showRootPanel ? "active" : ""}`}
                  title="Mettre en avant les mots partageant la même racine arabe"
                  style={rootHighlightScope !== "none" ? { borderColor: "#4ecdc4", color: "#80efe6", background: "rgba(78,205,196,0.16)" } : undefined}
                >
                  <span className="m-act-icon">🌿</span>
                  <span className="m-act-label">
                    {rootHighlightScope === "ayat"
                      ? "RACINE · V"
                      : rootHighlightScope === "page"
                      ? "RACINE · P"
                      : rootHighlightScope === "hizb"
                      ? "RACINE · H"
                      : "RACINE"}
                  </span>
                </button>
              </EditableUiSlot>
            </>
          ) : (
            <>
              {/* 1. Jump to Verse */}
              <EditableUiSlot elementId="surahActJump" inline={true}>
                <button
                  onClick={() => {
                    setShowAyatJump(v => !v);
                    setShowRootPanel(false);
                    setShowMasteryFilter(false);
                  }}
                  className={`m-action-btn jump ${showAyatJump ? 'active' : ''}`}
                >
                  <span className="m-act-icon">🔎</span>
                  <span className="m-act-label">VERSET</span>
                </button>
              </EditableUiSlot>

              {/* 2. Tajweed */}
              <EditableUiSlot elementId="surahActTajweed" inline={true}>
                <button
                  onClick={() => {
                    setShowTajweedDrawer(v => !v);
                    setShowOptionsDrawer(false);
                    setShowLangDrawer(false);
                    setShowRootPanel(false);
                  }}
                  className={`m-action-btn tajweed ${activeTjCount > 0 ? 'active' : ''}`}
                >
                  <span className="m-act-icon">🎨</span>
                  <span className="m-act-label">تجويد</span>
                  {activeTjCount > 0 && <span className="m-act-badge">{activeTjCount}</span>}
                </button>
              </EditableUiSlot>

              {/* 3. Translation */}
              <EditableUiSlot elementId="surahActLang" inline={true}>
                <button
                  onClick={() => {
                    setShowLangDrawer(v => !v);
                    setShowTajweedDrawer(false);
                    setShowOptionsDrawer(false);
                    setShowRootPanel(false);
                  }}
                  className={`m-action-btn lang ${translationLang ? 'active' : ''}`}
                >
                  <span className="m-act-icon">🌐</span>
                  <span className="m-act-label">{translationLang ? langLabel : "TRAD."}</span>
                </button>
              </EditableUiSlot>

              {/* 3b. UX Mode Interactive Badge */}
              <EditableUiSlot elementId="surahActUx" inline={true}>
                <button
                  id="surah-header-ux-badge"
                  onClick={() => dispatch(uiActions.setShowUxModeModal(true))}
                  className={`m-action-btn ux-mode-btn ${uxMode}`}
                  title={`Mode d'interface : ${currentUx.name} (Cliquez pour changer)`}
                  style={{
                    borderColor: uxMode === 'low_vision' ? '#facc15' : uxMode === 'beginner' ? 'var(--teal2)' : uxMode === 'child' ? '#ffb703' : uxMode === 'expert' ? '#c878ff' : 'rgba(201,168,76,.4)',
                    background: uxMode === 'low_vision' ? 'rgba(250,204,21,0.22)' : uxMode === 'beginner' ? 'rgba(46,196,182,0.18)' : uxMode === 'child' ? 'rgba(255,183,3,0.18)' : uxMode === 'expert' ? 'rgba(200,120,255,0.18)' : 'rgba(201,168,76,0.12)',
                    color: uxMode === 'low_vision' ? '#fef08a' : uxMode === 'beginner' ? 'var(--teal2)' : uxMode === 'child' ? '#ffb703' : uxMode === 'expert' ? '#c878ff' : 'var(--gold2)',
                    fontWeight: 700,
                  }}
                >
                  <span className="m-act-icon">{currentUx.icon}</span>
                  <span className="m-act-label">{currentUx.shortLabel.toUpperCase()}</span>
                  <span style={{ fontSize: 8, opacity: 0.7, marginLeft: 1 }}>▾</span>
                </button>
              </EditableUiSlot>

              {/* 4. Reading Modes & Display Options */}
              <EditableUiSlot elementId="surahActOptions" inline={true}>
                <button
                  onClick={() => {
                    setShowOptionsDrawer(v => !v);
                    setShowTajweedDrawer(false);
                    setShowLangDrawer(false);
                    setShowRootPanel(false);
                  }}
                  className={`m-action-btn options ${anyOpt || showTsBar ? 'active' : ''}`}
                >
                  <span className="m-act-icon">⚙</span>
                  <span className="m-act-label">
                    {pageMode
                      ? `PAGE · ${displayPageMastery.masteryPct}%`
                      : quarterHizbMode
                      ? `QUART · ${displayQuarterMastery.masteryPct}%`
                      : hizbMode
                      ? `HIZB · ${displayHizbMastery.masteryPct}%`
                      : juzMode
                      ? `JUZ · ${displayJuzMastery.masteryPct}%`
                      : "AFFICHAGE"}
                  </span>
                  {activeOptCount > 0 && <span className="m-act-badge">{activeOptCount}</span>}
                </button>
              </EditableUiSlot>

              {/* 4b. Same-Root Highlighting */}
              <EditableUiSlot elementId="surahActRoot" inline={true}>
                <button
                  type="button"
                  data-testid="surah-header-root-btn"
                  onClick={() => {
                    setShowRootPanel(v => !v);
                    setShowTajweedDrawer(false);
                    setShowOptionsDrawer(false);
                    setShowLangDrawer(false);
                    setShowAyatJump(false);
                    setShowMasteryFilter(false);
                  }}
                  className={`m-action-btn root-highlight ${rootHighlightScope !== "none" || showRootPanel ? "active" : ""}`}
                  title="Mettre en avant les mots partageant la même racine arabe (verset, page ou hizb)"
                  style={rootHighlightScope !== "none" ? { borderColor: "#4ecdc4", color: "#80efe6", background: "rgba(78,205,196,0.16)" } : undefined}
                >
                  <span className="m-act-icon">🌿</span>
                  <span className="m-act-label">
                    {rootHighlightScope === "ayat"
                      ? "RACINE · V"
                      : rootHighlightScope === "page"
                      ? "RACINE · P"
                      : rootHighlightScope === "hizb"
                      ? "RACINE · H"
                      : "RACINE"}
                  </span>
                </button>
              </EditableUiSlot>

              {/* 5. Filter Action Button (Custom Ayat Range, Mastery Level & Study Recency) */}
              <EditableUiSlot elementId="surahActFilter" inline={true}>
                <button
                  onClick={() => {
                    setShowMasteryFilter(v => !v);
                    setShowTajweedDrawer(false);
                    setShowOptionsDrawer(false);
                    setShowLangDrawer(false);
                    setShowAyatJump(false);
                    setShowRootPanel(false);
                  }}
                  className={`m-action-btn mastery-filter ${isAnyFilterActive || showMasteryFilter ? 'active' : ''}`}
                  title={
                    isAnyFilterActive
                      ? `Filtre actif : ${ayatFilterActive ? `v. ${currentAyatRange[0]}–${currentAyatRange[1]}` : ''}${ayatFilterActive && masteryFilterActive ? ' · ' : ''}${masteryFilterActive ? `${masteryFilterRange[0]}–${masteryFilterRange[1]}%` : ''}${studyRecencyFilter !== 'all' ? ` · Ancienneté: ${studyRecencyFilter}` : ''} (${matchingAyatsCount} versets)`
                      : "Filtrer les versets par plage, maîtrise ou ancienneté d'étude"
                  }
                  style={isAnyFilterActive ? { borderColor: 'var(--teal)', color: 'var(--teal2)', background: 'rgba(62,184,160,0.18)' } : undefined}
                >
                  <span className="m-act-icon">🎯</span>
                  <span className="m-act-label">
                    {ayatFilterActive && masteryFilterActive
                      ? `v.${currentAyatRange[0]}–${currentAyatRange[1]} · ${masteryFilterRange[0]}–${masteryFilterRange[1]}%`
                      : ayatFilterActive
                      ? `v. ${currentAyatRange[0]}–${currentAyatRange[1]}`
                      : masteryFilterActive
                      ? `${masteryFilterRange[0]}–${masteryFilterRange[1]}%`
                      : studyRecencyFilter !== 'all'
                      ? `ÉTUDE: ${STUDY_RECENCY_FILTERS.find(f => f.id === studyRecencyFilter)?.shortLabel || studyRecencyFilter}`
                      : "FILTRER"}
                  </span>
                  {isAnyFilterActive && (
                    <span className="m-act-badge" style={{ background: 'var(--teal)', color: '#000', fontWeight: 'bold' }}>
                      {matchingAyatsCount}
                    </span>
                  )}
                </button>
              </EditableUiSlot>
            </>
          )}
        </div>
      </EditableUiSlot>

      {/* ── Same-Root Highlight Inline Panel ── */}
      <AnimatedCollapsible isOpen={showRootPanel} className="m-inline-panel-collapse">
        <div
          className="m-jump-panel"
          data-testid="surah-header-root-panel"
          style={{
            background: "var(--surface2)",
            borderBottom: "1px solid var(--border)",
            padding: "10px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 10, letterSpacing: 1.1, fontFamily: "'Cinzel',serif", color: "#80efe6", fontWeight: 600 }}>
              🌿 MÊMES RACINES ARABES
            </span>
            <button
              type="button"
              className="m-close-inline-btn"
              onClick={() => setShowRootPanel(false)}
              aria-label="Fermer"
            >
              ✕
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {ROOT_HIGHLIGHT_SCOPES.map((scope) => {
              const isSelected = rootHighlightScope === scope.id;
              return (
                <button
                  key={scope.id}
                  type="button"
                  data-testid={`surah-header-root-scope-${scope.id}`}
                  aria-pressed={isSelected}
                  onClick={() => onRootHighlightScopeChange?.(scope.id)}
                  style={{
                    fontSize: 10,
                    padding: "5px 10px",
                    borderRadius: 6,
                    border: isSelected ? "1px solid #4ecdc4" : "1px solid var(--border2)",
                    background: isSelected ? "rgba(78,205,196,0.22)" : "rgba(255,255,255,0.03)",
                    color: isSelected ? "#80efe6" : "var(--text2)",
                    fontWeight: isSelected ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {scope.label}
                </button>
              );
            })}
            {selectedHighlightRoot && (
              <button
                type="button"
                data-testid="surah-header-clear-focused-root"
                onClick={() => onSelectedHighlightRootChange?.(null)}
                style={{
                  fontSize: 10,
                  padding: "5px 10px",
                  borderRadius: 6,
                  border: "1px solid rgba(255,209,102,0.5)",
                  background: "rgba(255,209,102,0.14)",
                  color: "#ffd166",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Racine : « {selectedHighlightRoot} » ×
              </button>
            )}
          </div>
          <div style={{ fontSize: 9, color: "var(--text3)" }}>
            Met en évidence les mots partageant la même racine (hors mots-outils courants).
          </div>

          <EditableUiSlot elementId="surahRootInfoTab" inline={false}>
            <div data-testid="surah-header-root-info-tab" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 2 }}>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveRootInfoTabOpen}
                aria-expanded={effectiveRootInfoTabOpen}
                aria-controls="surah-header-root-info-tab-panel"
                data-testid="surah-header-root-info-tab-toggle"
                onClick={handleToggleRootInfoTab}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  width: "100%",
                  padding: "6px 10px",
                  borderRadius: 7,
                  border: effectiveRootInfoTabOpen ? "1px solid rgba(78,205,196,0.45)" : "1px solid var(--border2)",
                  background: effectiveRootInfoTabOpen ? "rgba(78,205,196,0.12)" : "rgba(255,255,255,0.03)",
                  color: effectiveRootInfoTabOpen ? "#80efe6" : "var(--text2)",
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span>
                  📊 Informations mots &amp; récurrences
                  {rootInfoSummary ? ` (${rootInfoSummary.repeatedRootsCount} répétée${rootInfoSummary.repeatedRootsCount > 1 ? "s" : ""} / ${rootInfoSummary.distinctRootsCount} racines)` : ""}
                </span>
                <span style={{ fontSize: 9, opacity: 0.9 }}>
                  {effectiveRootInfoTabOpen ? "▾ Masquer" : "▸ Afficher"}
                </span>
              </button>

              {effectiveRootInfoTabOpen && (
                <div
                  id="surah-header-root-info-tab-panel"
                  role="tabpanel"
                  data-testid="surah-header-root-info-tab-panel"
                  style={{
                    background: "var(--surface3)",
                    borderRadius: 8,
                    border: "1px solid var(--border2)",
                    padding: "8px 10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {(() => {
                    if (!rootInfoSummary || rootInfoSummary.allEntries.length === 0) {
                      return (
                        <div style={{ fontSize: 9.5, color: "var(--text3)" }}>
                          Aucune racine détectée pour ce segment.
                        </div>
                      );
                    }
                    const effectiveFilterMode = rootInfoFilterMode === "auto"
                      ? (rootInfoSummary.repeatedEntries.length > 0 ? "repeated" : "all")
                      : rootInfoFilterMode;
                    const visibleEntries = effectiveFilterMode === "repeated"
                      ? rootInfoSummary.repeatedEntries
                      : rootInfoSummary.allEntries;
                    const scopeTitle = rootHighlightScope === "none"
                      ? `Aperçu verset ${activeAyat?.numberInSurah ?? 1}`
                      : rootHighlightScope === "ayat"
                      ? `Verset ${activeAyat?.numberInSurah ?? 1}`
                      : rootHighlightScope === "page"
                      ? `Page ${displayPage ?? "—"}`
                      : `Hizb ${displayHizb ?? "—"}`;

                    return (
                      <>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                          <div style={{ fontSize: 9.5, color: "var(--text2)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <strong style={{ color: "#80efe6" }}>{scopeTitle}</strong>
                            <span>· {rootInfoSummary.totalWords} mots</span>
                            <span>· {rootInfoSummary.distinctRootsCount} racines</span>
                            <span>· {rootInfoSummary.repeatedRootsCount} récurrente(s)</span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <button
                              type="button"
                              data-testid="root-info-filter-repeated"
                              aria-pressed={effectiveFilterMode === "repeated"}
                              onClick={() => setRootInfoFilterMode("repeated")}
                              style={{
                                fontSize: 9,
                                padding: "3px 8px",
                                borderRadius: 5,
                                border: effectiveFilterMode === "repeated" ? "1px solid #4ecdc4" : "1px solid var(--border2)",
                                background: effectiveFilterMode === "repeated" ? "rgba(78,205,196,0.2)" : "rgba(255,255,255,0.03)",
                                color: effectiveFilterMode === "repeated" ? "#80efe6" : "var(--text2)",
                                cursor: "pointer",
                                fontWeight: effectiveFilterMode === "repeated" ? 700 : 500,
                              }}
                            >
                              Récurrentes ({rootInfoSummary.repeatedRootsCount})
                            </button>
                            <button
                              type="button"
                              data-testid="root-info-filter-all"
                              aria-pressed={effectiveFilterMode === "all"}
                              onClick={() => setRootInfoFilterMode("all")}
                              style={{
                                fontSize: 9,
                                padding: "3px 8px",
                                borderRadius: 5,
                                border: effectiveFilterMode === "all" ? "1px solid #4ecdc4" : "1px solid var(--border2)",
                                background: effectiveFilterMode === "all" ? "rgba(78,205,196,0.2)" : "rgba(255,255,255,0.03)",
                                color: effectiveFilterMode === "all" ? "#80efe6" : "var(--text2)",
                                cursor: "pointer",
                                fontWeight: effectiveFilterMode === "all" ? 700 : 500,
                              }}
                            >
                              Tous les mots ({rootInfoSummary.distinctRootsCount})
                            </button>
                          </div>
                        </div>

                        {visibleEntries.length === 0 ? (
                          <div style={{ fontSize: 9.5, color: "var(--text3)" }}>
                            Aucune racine ne se répète 2+ fois sur cette portée. Passez sur « Tous les mots » pour voir chaque mot.
                          </div>
                        ) : (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 230, overflowY: "auto", paddingRight: 2 }}>
                            {visibleEntries.slice(0, 40).map((entry) => {
                              const isFocused = selectedHighlightRoot === entry.root;
                              const accent = entry.color || "#5bc8f5";
                              return (
                                <div
                                  key={entry.root}
                                  data-testid="root-info-entry"
                                  data-root={entry.root}
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 4,
                                    padding: "7px 9px",
                                    borderRadius: 7,
                                    border: isFocused ? "1px solid #ffd166" : "1px solid rgba(255,255,255,0.08)",
                                    background: isFocused ? "rgba(255,209,102,0.10)" : "rgba(255,255,255,0.025)",
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                                      <span
                                        style={{
                                          display: "inline-block",
                                          width: 8,
                                          height: 8,
                                          borderRadius: "50%",
                                          background: accent,
                                          boxShadow: `0 0 6px ${accent}`,
                                          flexShrink: 0,
                                        }}
                                      />
                                      <span
                                        dir="rtl"
                                        style={{
                                          fontFamily: "'Amiri Quran', 'Scheherazade New', serif",
                                          fontSize: 16,
                                          fontWeight: 700,
                                          color: accent,
                                          lineHeight: 1.2,
                                        }}
                                      >
                                        {entry.root}
                                      </span>
                                      <span style={{ fontSize: 9, color: "var(--text3)" }}>
                                        {entry.letterCount} lettres
                                      </span>
                                      {entry.meaning && (
                                        <span
                                          style={{
                                            fontSize: 9.5,
                                            color: "var(--gold2)",
                                            background: "rgba(201,168,76,0.12)",
                                            border: "1px solid rgba(201,168,76,0.28)",
                                            borderRadius: 4,
                                            padding: "1px 6px",
                                          }}
                                        >
                                          {entry.meaning}
                                        </span>
                                      )}
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                      <span
                                        data-testid="root-info-recurrence-count"
                                        style={{
                                          fontSize: 9.5,
                                          fontWeight: 700,
                                          color: accent,
                                          background: `${accent}1f`,
                                          border: `1px solid ${accent}55`,
                                          borderRadius: 999,
                                          padding: "2px 8px",
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {entry.count} récurrence{entry.count > 1 ? "s" : ""} · {entry.verseCount} v.
                                      </span>
                                      <button
                                        type="button"
                                        data-testid={`root-info-focus-${entry.root}`}
                                        onClick={() => {
                                          if (isFocused) {
                                            onSelectedHighlightRootChange?.(null);
                                          } else {
                                            onSelectedHighlightRootChange?.(entry.root);
                                            if (rootHighlightScope === "none") {
                                              onRootHighlightScopeChange?.("ayat");
                                            }
                                          }
                                        }}
                                        style={{
                                          fontSize: 8.5,
                                          padding: "2px 7px",
                                          borderRadius: 5,
                                          border: isFocused ? "1px solid #ffd166" : "1px solid var(--border2)",
                                          background: isFocused ? "rgba(255,209,102,0.18)" : "rgba(255,255,255,0.04)",
                                          color: isFocused ? "#ffd166" : "var(--text2)",
                                          cursor: "pointer",
                                          fontWeight: 600,
                                        }}
                                      >
                                        {isFocused ? "Ciblée ✓" : "Cibler"}
                                      </button>
                                    </div>
                                  </div>

                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6, fontSize: 9.5, color: "var(--text2)" }}>
                                    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5 }}>
                                      <span style={{ color: "var(--text3)" }}>Formes :</span>
                                      {entry.forms.slice(0, 6).map((f) => (
                                        <span
                                          key={f.word}
                                          dir="rtl"
                                          style={{
                                            fontFamily: "'Amiri Quran', serif",
                                            fontSize: 13,
                                            color: "var(--text)",
                                            background: "rgba(255,255,255,0.04)",
                                            borderRadius: 4,
                                            padding: "0 5px",
                                          }}
                                        >
                                          {f.word}{f.count > 1 ? ` (${f.count}×)` : ""}
                                        </span>
                                      ))}
                                    </div>

                                    {entry.verses.length > 0 && (
                                      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
                                        <span style={{ color: "var(--text3)" }}>Versets :</span>
                                        {entry.verses.slice(0, 8).map((v) => {
                                          const sameSurah = !v.surahNumber || v.surahNumber === sn;
                                          const refLabel = sameSurah ? `v.${v.numberInSurah}` : `${v.surahNumber}:${v.numberInSurah}`;
                                          return (
                                            <button
                                              key={`${v.surahNumber || sn}:${v.numberInSurah}`}
                                              type="button"
                                              disabled={!sameSurah || !jumpToAyatNumber}
                                              onClick={() => sameSurah && v.numberInSurah && jumpToAyatNumber?.(v.numberInSurah)}
                                              title={sameSurah ? `Aller au verset ${v.numberInSurah} (${v.count}×)` : `Sourate ${v.surahNumber}, verset ${v.numberInSurah} (${v.count}×)`}
                                              style={{
                                                fontSize: 8.5,
                                                padding: "1px 5px",
                                                borderRadius: 4,
                                                border: "1px solid var(--border2)",
                                                background: "rgba(255,255,255,0.03)",
                                                color: sameSurah ? "var(--teal2)" : "var(--text3)",
                                                cursor: sameSurah && jumpToAyatNumber ? "pointer" : "default",
                                              }}
                                            >
                                              {refLabel}{v.count > 1 ? ` (${v.count}×)` : ""}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </EditableUiSlot>
        </div>
      </AnimatedCollapsible>

      {/* ── Custom Ayat Range & Mastery Filter Inline Panel ── */}
      <AnimatedCollapsible isOpen={showMasteryFilter} className="m-inline-panel-collapse">
        <div className="m-mastery-panel" style={{
          background: 'var(--surface2)',
          borderBottom: '1px solid var(--border)',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13 }}>🎯</span>
              <span style={{ fontSize: 10, letterSpacing: 1.2, fontFamily: "'Cinzel',serif", color: 'var(--gold2)', fontWeight: 600 }}>
                FILTRER LES VERSETS (PLAGE & MAÎTRISE)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {isAnyFilterActive && (
                <button
                  onClick={() => dispatch(uiActions.resetAllFilters())}
                  style={{
                    fontSize: 8, letterSpacing: 0.8, padding: '3px 8px', borderRadius: 4,
                    background: 'rgba(224,90,90,0.15)', border: '1px solid rgba(224,90,90,0.4)',
                    color: '#ff7e7e', cursor: 'pointer', fontFamily: "'Cinzel',serif"
                  }}
                  title="Réinitialiser tous les filtres et afficher tous les versets"
                >
                  ✕ TOUT RÉINITIALISER
                </button>
              )}
              <button
                className="m-close-inline-btn"
                onClick={() => setShowMasteryFilter(false)}
                aria-label="Fermer"
              >✕</button>
            </div>
          </div>

          {/* ── Section 1: Custom Ayat Range ── */}
          <div style={{
            background: 'var(--surface3)',
            borderRadius: 8,
            border: '1px solid var(--border2)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11 }}>📖</span>
                <span style={{ fontSize: 8.5, fontFamily: "'Cinzel',serif", letterSpacing: 1, color: 'var(--gold)', fontWeight: 600 }}>
                  PLAGE DE VERSETS : {ayatFilterActive ? `VERSETS ${currentAyatRange[0]} À ${currentAyatRange[1]}` : `TOUS (1 À ${totalAyahsInSurah})`}
                </span>
              </div>
              {ayatFilterActive && (
                <button
                  onClick={() => dispatch(uiActions.resetAyatFilter())}
                  style={{
                    fontSize: 7.5, letterSpacing: 0.5, padding: '2px 6px', borderRadius: 4,
                    background: 'transparent', border: '1px solid var(--border2)', color: 'var(--text3)', cursor: 'pointer'
                  }}
                  title="Afficher tous les versets de la sourate"
                >
                  ✕ Réinitialiser plage
                </button>
              )}
            </div>

            {/* Quick ayat range shortcuts */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
              <span style={{ fontSize: 8, color: 'var(--text3)', letterSpacing: 0.5 }}>RACCOURCIS :</span>
              {[
                { label: `Tous (1 à ${totalAyahsInSurah})`, range: [1, totalAyahsInSurah], isAll: true },
                ...(totalAyahsInSurah > 10 ? [{ label: `1 à 10`, range: [1, 10] }] : []),
                ...(totalAyahsInSurah > 2 ? [
                  { label: `1ère moitié (1–${Math.ceil(totalAyahsInSurah / 2)})`, range: [1, Math.ceil(totalAyahsInSurah / 2)] },
                  { label: `2ème moitié (${Math.ceil(totalAyahsInSurah / 2) + 1}–${totalAyahsInSurah})`, range: [Math.ceil(totalAyahsInSurah / 2) + 1, totalAyahsInSurah] }
                ] : []),
                ...(totalAyahsInSurah > 10 ? [{ label: `10 derniers`, range: [Math.max(1, totalAyahsInSurah - 9), totalAyahsInSurah] }] : []),
              ].map((sc, idx) => {
                const isSelected = (!ayatFilterActive && sc.isAll) ||
                  (ayatFilterActive && currentAyatRange[0] === sc.range[0] && currentAyatRange[1] === sc.range[1]);
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (sc.isAll) dispatch(uiActions.resetAyatFilter());
                      else dispatch(uiActions.setAyatFilterRange(sc.range));
                    }}
                    style={{
                      fontSize: 8,
                      padding: '3px 7px',
                      borderRadius: 5,
                      border: isSelected ? '1px solid var(--teal)' : '1px solid var(--border2)',
                      background: isSelected ? 'rgba(62,184,160,0.22)' : 'rgba(255,255,255,0.02)',
                      color: isSelected ? 'var(--teal2)' : 'var(--text2)',
                      cursor: 'pointer',
                      fontWeight: isSelected ? 600 : 400,
                    }}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>

            {/* Steppers & Sliders for Ayat From and Ayat To */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 2 }}>
              {/* From Ayat */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 8 }}>
                  <span style={{ color: 'var(--text3)', letterSpacing: 0.5 }}>DU VERSET :</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      onClick={() => {
                        const newFrom = Math.max(1, currentAyatRange[0] - 1);
                        dispatch(uiActions.setAyatFilterRange([newFrom, currentAyatRange[1]]));
                      }}
                      style={{ width: 20, height: 20, borderRadius: 4, background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >−</button>
                    <input
                      type="number"
                      min={1}
                      max={currentAyatRange[1]}
                      value={currentAyatRange[0]}
                      onChange={e => {
                        const val = Math.max(1, Math.min(Number(e.target.value) || 1, currentAyatRange[1]));
                        dispatch(uiActions.setAyatFilterRange([val, currentAyatRange[1]]));
                      }}
                      style={{ width: 44, textAlign: 'center', background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--gold)', borderRadius: 4, padding: '2px 4px', fontSize: 9, fontFamily: "'Cinzel',serif", fontWeight: 600 }}
                    />
                    <button
                      onClick={() => {
                        const newFrom = Math.min(currentAyatRange[1], currentAyatRange[0] + 1);
                        dispatch(uiActions.setAyatFilterRange([newFrom, currentAyatRange[1]]));
                      }}
                      style={{ width: 20, height: 20, borderRadius: 4, background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >+</button>
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={totalAyahsInSurah}
                  value={currentAyatRange[0]}
                  onChange={e => {
                    const val = Number(e.target.value);
                    dispatch(uiActions.setAyatFilterRange([Math.min(val, currentAyatRange[1]), currentAyatRange[1]]));
                  }}
                  style={{ width: '100%', accentColor: 'var(--teal)', cursor: 'pointer' }}
                />
              </div>

              {/* To Ayat */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 8 }}>
                  <span style={{ color: 'var(--text3)', letterSpacing: 0.5 }}>AU VERSET :</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      onClick={() => {
                        const newTo = Math.max(currentAyatRange[0], currentAyatRange[1] - 1);
                        dispatch(uiActions.setAyatFilterRange([currentAyatRange[0], newTo]));
                      }}
                      style={{ width: 20, height: 20, borderRadius: 4, background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >−</button>
                    <input
                      type="number"
                      min={currentAyatRange[0]}
                      max={totalAyahsInSurah}
                      value={currentAyatRange[1]}
                      onChange={e => {
                        const val = Math.max(currentAyatRange[0], Math.min(Number(e.target.value) || totalAyahsInSurah, totalAyahsInSurah));
                        dispatch(uiActions.setAyatFilterRange([currentAyatRange[0], val]));
                      }}
                      style={{ width: 44, textAlign: 'center', background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--gold)', borderRadius: 4, padding: '2px 4px', fontSize: 9, fontFamily: "'Cinzel',serif", fontWeight: 600 }}
                    />
                    <button
                      onClick={() => {
                        const newTo = Math.min(totalAyahsInSurah, currentAyatRange[1] + 1);
                        dispatch(uiActions.setAyatFilterRange([currentAyatRange[0], newTo]));
                      }}
                      style={{ width: 20, height: 20, borderRadius: 4, background: 'var(--surface2)', border: '1px solid var(--border2)', color: 'var(--text)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >+</button>
                  </div>
                </div>
                <input
                  type="range"
                  min={1}
                  max={totalAyahsInSurah}
                  value={currentAyatRange[1]}
                  onChange={e => {
                    const val = Number(e.target.value);
                    dispatch(uiActions.setAyatFilterRange([currentAyatRange[0], Math.max(val, currentAyatRange[0])]));
                  }}
                  style={{ width: '100%', accentColor: 'var(--teal)', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>

          {/* ── Section 2: Mastery Level Filter ── */}
          <div style={{
            background: 'var(--surface3)',
            borderRadius: 8,
            border: '1px solid var(--border2)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11 }}>🎯</span>
                <span style={{ fontSize: 8.5, fontFamily: "'Cinzel',serif", letterSpacing: 1, color: 'var(--gold)', fontWeight: 600 }}>
                  NIVEAU DE MAÎTRISE : {masteryFilterActive ? `${masteryFilterRange[0]}% À ${masteryFilterRange[1]}%` : "TOUS (0% À 100%)"}
                </span>
              </div>
              {masteryFilterActive && (
                <button
                  onClick={() => dispatch(uiActions.resetMasteryFilter())}
                  style={{
                    fontSize: 7.5, letterSpacing: 0.5, padding: '2px 6px', borderRadius: 4,
                    background: 'transparent', border: '1px solid var(--border2)', color: 'var(--text3)', cursor: 'pointer'
                  }}
                  title="Réinitialiser le filtre de maîtrise"
                >
                  ✕ Réinitialiser maîtrise
                </button>
              )}
            </div>

            {/* Quick preset chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
              <span style={{ fontSize: 8, color: 'var(--text3)', letterSpacing: 0.5 }}>PRÉSÉLECTIONS :</span>
              {[
                { id: 'all', label: 'Tous (0–100%)', range: [0, 100] },
                { id: 'unstarted', label: 'Non commencés (0%)', range: [0, 0] },
                { id: 'toLearn', label: 'À réviser (0–49%)', range: [0, 49] },
                { id: 'inProgress', label: 'En cours (50–79%)', range: [50, 79] },
                { id: 'mastered', label: 'Maîtrisés (80–100%)', range: [80, 100] },
                { id: 'perfect', label: 'Parfaits (100%)', range: [100, 100] },
              ].map(p => {
                const isSelected = (masteryFilterPreset === p.id) ||
                  (masteryFilterRange[0] === p.range[0] && masteryFilterRange[1] === p.range[1]);
                return (
                  <button
                    key={p.id}
                    onClick={() => dispatch(uiActions.setMasteryFilterPreset(p.id))}
                    style={{
                      fontSize: 8,
                      padding: '3px 7px',
                      borderRadius: 5,
                      border: isSelected ? '1px solid var(--teal)' : '1px solid var(--border2)',
                      background: isSelected ? 'rgba(62,184,160,0.22)' : 'rgba(255,255,255,0.02)',
                      color: isSelected ? 'var(--teal2)' : 'var(--text2)',
                      cursor: 'pointer',
                      fontWeight: isSelected ? 600 : 400,
                      transition: 'all .15s',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Dual Range Sliders & Inputs for custom interval */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 2 }}>
              {/* Min Range Slider */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 8 }}>
                  <span style={{ color: 'var(--text3)', letterSpacing: 0.5 }}>MINIMUM :</span>
                  <span style={{ fontSize: 9, fontFamily: "'Cinzel',serif", color: 'var(--gold)', fontWeight: 600 }}>
                    {masteryFilterRange[0]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={masteryFilterRange[0]}
                  onChange={e => {
                    const val = Number(e.target.value);
                    dispatch(uiActions.setMasteryFilterRange([Math.min(val, masteryFilterRange[1]), masteryFilterRange[1]]));
                  }}
                  style={{ width: '100%', accentColor: 'var(--teal)', cursor: 'pointer' }}
                />
              </div>

              {/* Max Range Slider */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 8 }}>
                  <span style={{ color: 'var(--text3)', letterSpacing: 0.5 }}>MAXIMUM :</span>
                  <span style={{ fontSize: 9, fontFamily: "'Cinzel',serif", color: 'var(--gold)', fontWeight: 600 }}>
                    {masteryFilterRange[1]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={masteryFilterRange[1]}
                  onChange={e => {
                    const val = Number(e.target.value);
                    dispatch(uiActions.setMasteryFilterRange([masteryFilterRange[0], Math.max(val, masteryFilterRange[0])]));
                  }}
                  style={{ width: '100%', accentColor: 'var(--teal)', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>

          {/* ── Section 3: Study Recency Filter (Code Couleurs) ── */}
          <div style={{
            background: 'var(--surface3)',
            borderRadius: 8,
            border: '1px solid var(--border2)',
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 11 }}>🕒</span>
                <span style={{ fontSize: 8.5, fontFamily: "'Cinzel',serif", letterSpacing: 1, color: 'var(--gold)', fontWeight: 600 }}>
                  ANCIENNETÉ D'ÉTUDE : {STUDY_RECENCY_FILTERS.find(f => f.id === studyRecencyFilter)?.label.toUpperCase() || 'TOUS'}
                </span>
              </div>
              {studyRecencyFilter !== 'all' && (
                <button
                  onClick={() => dispatch(uiActions.resetStudyRecencyFilter())}
                  style={{
                    fontSize: 7.5, letterSpacing: 0.5, padding: '2px 6px', borderRadius: 4,
                    background: 'transparent', border: '1px solid var(--border2)', color: 'var(--text3)', cursor: 'pointer'
                  }}
                >
                  ✕ Tous
                </button>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
              {STUDY_RECENCY_FILTERS.map((f) => {
                const isSelected = studyRecencyFilter === f.id;
                const tierObj = STUDY_RECENCY_TIER_LIST.find(t => t.id === f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => dispatch(uiActions.setStudyRecencyFilter(f.id))}
                    style={{
                      fontSize: 8,
                      padding: '3px 8px',
                      borderRadius: 6,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      border: isSelected ? `1px solid ${tierObj?.hex || 'var(--teal)'}` : '1px solid var(--border2)',
                      background: isSelected ? (tierObj?.rgbaBg || 'rgba(62,184,160,0.22)') : 'rgba(255,255,255,0.02)',
                      color: isSelected ? (tierObj?.textColor || 'var(--teal2)') : 'var(--text2)',
                      cursor: 'pointer',
                      fontWeight: isSelected ? 700 : 400,
                    }}
                  >
                    {tierObj && <span className="study-recency-dot" style={{ background: tierObj.hex }} />}
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status summary */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 8.5,
            color: 'var(--text3)',
            padding: '2px 4px',
            flexWrap: 'wrap',
            gap: 6,
          }}>
            <span>
              {isAnyFilterActive ? (
                <>Filtre actif : {ayatFilterActive ? <strong style={{ color: 'var(--teal2)' }}>Versets {currentAyatRange[0]} à {currentAyatRange[1]}</strong> : ''}{ayatFilterActive && masteryFilterActive ? ' · ' : ''}{masteryFilterActive ? <strong style={{ color: 'var(--teal2)' }}>Maîtrise {masteryFilterRange[0]}% à {masteryFilterRange[1]}%</strong> : ''}{studyRecencyFilter !== 'all' ? <strong style={{ color: 'var(--teal2)' }}> · {STUDY_RECENCY_FILTERS.find(f => f.id === studyRecencyFilter)?.label}</strong> : ''} · <strong style={{ color: matchingAyatsCount > 0 ? 'var(--gold)' : '#ff7e7e' }}>{matchingAyatsCount} verset(s)</strong> affiché(s) sur {ayats?.length || totalAyahsInSurah}</>
              ) : (
                <>Aucun filtre · Tous les versets sont affichés ({ayats?.length || totalAyahsInSurah} versets)</>
              )}
            </span>
            {isAnyFilterActive && (
              <span style={{ color: 'var(--teal)', fontSize: 8, letterSpacing: 0.5, fontWeight: 600 }}>FILTRE ACTIF ✓</span>
            )}
          </div>
        </div>
      </AnimatedCollapsible>

      {/* ── Jump to Verse Inline Stepper ── */}
      <AnimatedCollapsible isOpen={showAyatJump} className="m-inline-panel-collapse">
        <div className="m-jump-panel">
          <div className="m-jump-header">
            <span>ALLER AU VERSET (1 à {totalAyahs})</span>
            <button className="m-close-inline-btn" onClick={() => setShowAyatJump(false)}>✕</button>
          </div>
          <div className="m-jump-controls-row">
            <button className="m-jump-step-btn" onClick={() => handleStepJump(-1)}>−</button>
            <input
              type="number"
              min={1}
              max={totalAyahs}
              autoFocus
              value={ayatSearchInput}
              onChange={e => setAyatSearchInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleJumpSubmit();
              }}
              placeholder={mainAyatIdx >= 0 && ayats[mainAyatIdx] ? String(ayats[mainAyatIdx].numberInSurah) : "N°"}
              className="m-jump-input"
            />
            <button className="m-jump-step-btn" onClick={() => handleStepJump(1)}>+</button>
            <button className="m-jump-confirm-btn" onClick={() => handleJumpSubmit()}>
              ALLER ➔
            </button>
          </div>
          <div className="m-jump-shortcuts">
            <button onClick={() => handleJumpSubmit(1)}>1er (Début)</button>
            <button onClick={() => handleJumpSubmit(Math.ceil(totalAyahs / 2))}>Milieu ({Math.ceil(totalAyahs / 2)})</button>
            <button onClick={() => handleJumpSubmit(totalAyahs)}>Dernier ({totalAyahs})</button>
          </div>
        </div>
      </AnimatedCollapsible>

      {/* ── Timestamps Sync Sub-Bar ── */}
      <AnimatedCollapsible isOpen={showTsBar} className="m-inline-panel-collapse">
        {showTsBar && (
        <div className="m-ts-sub-bar">
          <div className="m-ts-reciter-info">
            <span>{RECITATORS?.find?.(r => r.id === recitatorId)?.flag}</span>
            <span className="m-ts-reciter-name">
              {RECITATORS?.find?.(r => r.id === recitatorId)?.label?.toUpperCase()}
            </span>
          </div>

          <div className="m-ts-progress-container">
            <div
              className="m-ts-progress-fill"
              style={{ width: `${ayats.length ? (loadedCount / ayats.length) * 100 : 0}%` }}
            />
          </div>

          <div className="m-ts-actions">
            <label className="m-ts-upload-btn">
              <input type="file" accept=".json" multiple onChange={e => handleTimestampsFiles([...e.target.files])} />
              <span>📂 CHARGER JSON</span>
            </label>

            {loadedCount > 0 && (
              <button
                className="m-ts-clear-btn"
                title={`Effacer les timestamps de ${RECITATORS?.find?.(r => r.id === recitatorId)?.label || recitatorId}`}
                onClick={() => {
                  const kept = {};
                  for (const [k, v] of Object.entries(timestampsMap)) {
                    if (!k.startsWith(`${recitatorId}:`)) kept[k] = v;
                  }
                  setTimestampsMap(kept);
                }}
              >
                ✕ EFFACER
              </button>
            )}
          </div>
        </div>
        )}
      </AnimatedCollapsible>

      {/* ── Tajweed Bottom Drawer / Popover ── */}
      {tajweedDrawerPresence.shouldRender && (
        <div className={`m-bottom-drawer tajweed${tajweedDrawerPresence.isClosing ? " is-closing" : ""}${tajweedDrawerPresence.effectiveAnim ? "" : " no-anim"}`}>
          <div className="m-drawer-handle" />
          <div className="m-drawer-header">
            <div className="m-drawer-title-group">
              <span className="m-drawer-icon">🎨</span>
              <span className="m-drawer-title">RÈGLES DE TAJWEED</span>
              <span className="m-drawer-count">{activeTjCount}/9 ACTIVES</span>
            </div>
            <button className="m-drawer-close" onClick={() => setShowTajweedDrawer(false)}>✕</button>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={tajweedMode}
            data-testid="surah-header-toggle-tajweed-mode"
            aria-label="Activer le mode Tajwid prioritaire"
            onClick={() => dispatch(uiActions.toggleTajweedMode())}
            className={`m-tajweed-rule-row ${tajweedMode ? 'active' : ''}`}
            style={{
              margin: "8px 0 6px",
              background: tajweedMode ? "rgba(56,189,248,.16)" : "rgba(255,255,255,.03)",
              borderColor: tajweedMode ? "#38bdf8" : "rgba(255,255,255,.1)",
            }}
          >
            <div className="m-tajweed-rule-left">
              <span className="m-tajweed-rule-dot" style={{ background: tajweedMode ? "#38bdf8" : "var(--text3)", boxShadow: tajweedMode ? "0 0 8px rgba(56,189,248,.7)" : "none" }} />
              <span className="m-tajweed-rule-arabic" style={{ color: tajweedMode ? "#38bdf8" : undefined }}>Mode Tajwid (prioritaire)</span>
              <span className="m-tajweed-rule-sub">{tajweedMode ? "Prioritaire" : "Désactivé"}</span>
            </div>
            <div className={`m-toggle-switch ${tajweedMode ? "on" : ""}`} style={{ borderColor: tajweedMode ? "#38bdf8" : undefined }}>
              <div className="m-toggle-knob" style={{ background: tajweedMode ? "#38bdf8" : undefined }} />
            </div>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={tajweedColorsEnabled}
            aria-label="Afficher les couleurs Tajwid"
            onClick={() => dispatch(uiActions.setTajweedColorsEnabled(!tajweedColorsEnabled))}
            className={`m-tajweed-rule-row ${tajweedColorsEnabled ? 'active' : ''}`}
            style={{
              margin: "8px 0 10px",
              background: tajweedColorsEnabled ? "rgba(62,184,160,.14)" : "rgba(255,255,255,.03)",
              borderColor: tajweedColorsEnabled ? "var(--teal)" : "rgba(255,255,255,.1)",
            }}
          >
            <div className="m-tajweed-rule-left">
              <span className="m-tajweed-rule-dot" style={{ background: tajweedColorsEnabled ? "var(--teal)" : "var(--text3)" }} />
              <span className="m-tajweed-rule-arabic">Couleurs Tajwid</span>
              <span className="m-tajweed-rule-sub">{tajweedColorsEnabled ? "Affichées" : "Masquées"}</span>
            </div>
            <div className={`m-toggle-switch ${tajweedColorsEnabled ? "on" : ""}`}>
              <div className="m-toggle-knob" />
            </div>
          </button>

          <div className="m-tajweed-rules-list">
            {[
              { toggle: tjToggleTajweedTone, on: tjTajweedTone, label: "تفخيم / ترقيق", sub: "Graves & Aiguës (Tafkhīm / Tarqīq)", color: activeTjColors.tafkhim || "#06b6d4", bg: `${activeTjColors.tafkhim || "#06b6d4"}2e` },
              { toggle: tjToggleQalqala, on: tjQalqala, label: "قلقلة", sub: "Qalqala (Rebond)", color: activeTjColors.qalqala || "#38bdf8", bg: `${activeTjColors.qalqala || "#38bdf8"}2e` },
              { toggle: tjToggleMadd,    on: tjMadd,    label: "مَدّ",   sub: "Madd (Prolongation)", color: activeTjColors.madd_munfasil || "#fb923c", bg: `${activeTjColors.madd_munfasil || "#fb923c"}2e` },
              { toggle: tjToggleIzhar,   on: tjIzhar,   label: "إظهار", sub: "Idh-har (Clarté)",   color: activeTjColors.izhar || "#34d399", bg: `${activeTjColors.izhar || "#34d399"}2e` },
              { toggle: tjToggleIdgham,  on: tjIdgham,  label: "إدغام", sub: "Idgham (Assimilation)", color: activeTjColors.idgham || "#fbbf24", bg: `${activeTjColors.idgham || "#fbbf24"}2e` },
              { toggle: tjToggleIkhfa,   on: tjIkhfa,   label: "إخفاء", sub: "Ikhfâ (Dissimulation)", color: activeTjColors.ikhfa || "#c084fc", bg: `${activeTjColors.ikhfa || "#c084fc"}2e` },
              { toggle: tjToggleIqlab,   on: tjIqlab,   label: "إقلاب", sub: "Iqlâb (Transformation)", color: activeTjColors.iqlab || "#2dd4bf", bg: `${activeTjColors.iqlab || "#2dd4bf"}2e` },
              { toggle: tjToggleGhunnah, on: tjGhunnah, label: "غنة",   sub: "Ghunnah (Nasalisation)", color: activeTjColors.ghunnah || "#10b981", bg: `${activeTjColors.ghunnah || "#10b981"}2e` },
              { toggle: tjToggleShadda,  on: tjShadda,  label: "شَدَّة",  sub: "Chaddah (Doublement)", color: activeTjColors.shadda || "#ef4444", bg: `${activeTjColors.shadda || "#ef4444"}2e` },
            ].map(({ toggle, on, label, sub, color, bg }) => (
              <button
                key={label}
                onClick={toggle}
                className={`m-tajweed-rule-row ${on ? 'active' : ''}`}
                style={{
                  background: on ? bg : 'rgba(255,255,255,.03)',
                  borderColor: on ? color : 'rgba(255,255,255,.1)',
                }}
              >
                <div className="m-tajweed-rule-left">
                  <span className="m-tajweed-rule-dot" style={{ background: on ? color : 'var(--text3)', boxShadow: on ? `0 0 8px ${color}88` : 'none' }} />
                  <span className="m-tajweed-rule-arabic" style={{ color: on ? color : undefined }}>{label}</span>
                  <span className="m-tajweed-rule-sub">({sub})</span>
                </div>
                <div className={`m-toggle-switch ${on ? 'on' : ''}`} style={{ borderColor: on ? color : undefined }}>
                  <div className="m-toggle-knob" style={{ background: on ? color : undefined }} />
                </div>
              </button>
            ))}
          </div>

          {/* Coach Vocal & Pause Prédictive Tajwid */}
          <div style={{ margin: "4px 0", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 8 }}>
            <button
              onClick={() => dispatch(playerActions.setTajweedCoachEnabled(!isCoachEnabled))}
              className={`m-tajweed-rule-row ${isCoachEnabled ? 'active' : ''}`}
              style={{
                background: isCoachEnabled ? 'rgba(45, 212, 191, 0.16)' : 'rgba(255,255,255,.03)',
                borderColor: isCoachEnabled ? '#2dd4bf' : 'rgba(255,255,255,.1)',
              }}
            >
              <div className="m-tajweed-rule-left">
                <span className="m-tajweed-rule-dot" style={{ background: isCoachEnabled ? '#2dd4bf' : 'var(--text3)', boxShadow: isCoachEnabled ? '0 0 8px #2dd4bf88' : 'none' }} />
                <span className="m-tajweed-rule-arabic" style={{ color: isCoachEnabled ? '#2dd4bf' : undefined }}>🎙 ☪</span>
                <span className="m-tajweed-rule-sub" style={{ fontWeight: 600 }}>Coach Vocal Tajwid (Pause & Annonce audio)</span>
              </div>
              <div className={`m-toggle-switch ${isCoachEnabled ? 'on' : ''}`} style={{ borderColor: isCoachEnabled ? '#2dd4bf' : undefined }}>
                <div className="m-toggle-knob" style={{ background: isCoachEnabled ? '#2dd4bf' : undefined }} />
              </div>
            </button>
          </div>

          <div className="m-drawer-footer-actions" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              className="m-btn-choose-colors"
              onClick={() => {
                setShowTajweedDrawer(false);
                setShowColorPickerModal(true);
              }}
              style={{
                width: "100%",
                padding: "9px 12px",
                background: "rgba(212, 175, 55, 0.15)",
                border: "1px solid rgba(212, 175, 55, 0.4)",
                borderRadius: 8,
                color: "#ffd700",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <span>🎨</span>
              <span>PERSONNALISER LES COULEURS DE TAJWEED</span>
            </button>

            <button
              className="m-btn-toggle-all"
              onClick={() => {
                if (anyTj) {
                  if (tjTajweedTone) tjToggleTajweedTone?.();
                  if (tjQalqala) tjToggleQalqala?.();
                  if (tjMadd) tjToggleMadd?.();
                  if (tjIzhar) tjToggleIzhar?.();
                  if (tjIdgham) tjToggleIdgham?.();
                  if (tjIkhfa) tjToggleIkhfa?.();
                  if (tjIqlab) tjToggleIqlab?.();
                  if (tjGhunnah) tjToggleGhunnah?.();
                  if (tjShadda) tjToggleShadda?.();
                } else {
                  if (!tjTajweedTone) tjToggleTajweedTone?.();
                  if (!tjQalqala) tjToggleQalqala?.();
                  if (!tjMadd) tjToggleMadd?.();
                  if (!tjIzhar) tjToggleIzhar?.();
                  if (!tjIdgham) tjToggleIdgham?.();
                  if (!tjIkhfa) tjToggleIkhfa?.();
                  if (!tjIqlab) tjToggleIqlab?.();
                  if (!tjGhunnah) tjToggleGhunnah?.();
                  if (!tjShadda) tjToggleShadda?.();
                }
              }}
            >
              {anyTj ? '✕ DÉSACTIVER TOUT' : '✓ TOUT ACTIVER'}
            </button>
          </div>
        </div>
      )}

      {/* ── Reading Options Bottom Drawer / Popover ── */}
      {optionsDrawerPresence.shouldRender && (
        <div className={`m-bottom-drawer options${optionsDrawerPresence.isClosing ? " is-closing" : ""}${optionsDrawerPresence.effectiveAnim ? "" : " no-anim"}`}>
          <div className="m-drawer-handle" />
          <div className="m-drawer-header">
            <div className="m-drawer-title-group">
              <span className="m-drawer-icon">⚙</span>
              <span className="m-drawer-title">OPTIONS DE LECTURE & AFFICHAGE</span>
            </div>
            <button className="m-drawer-close" onClick={() => setShowOptionsDrawer(false)}>✕</button>
          </div>

          {/* ── Mode & Profil UX Quick Card ── */}
          <div
            id="options-drawer-ux-mode-card"
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              background: uxMode === 'low_vision' ? 'rgba(250,204,21,0.16)' : uxMode === 'beginner' ? 'rgba(46,196,182,0.1)' : uxMode === 'child' ? 'rgba(255,183,3,0.1)' : uxMode === 'expert' ? 'rgba(200,120,255,0.1)' : 'rgba(201,168,76,0.08)',
              border: `1px solid ${uxMode === 'low_vision' ? '#facc15' : uxMode === 'beginner' ? 'rgba(46,196,182,0.3)' : uxMode === 'child' ? 'rgba(255,183,3,0.3)' : uxMode === 'expert' ? 'rgba(200,120,255,0.3)' : 'rgba(201,168,76,0.3)'}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 18 }}>{currentUx.icon}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                  MODE : {currentUx.name.toUpperCase()}
                </div>
                <div style={{ fontSize: 8.5, color: "var(--textSub)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {currentUx.tagline}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowOptionsDrawer(false);
                dispatch(uiActions.setShowUxModeModal(true));
              }}
              style={{
                fontSize: 8.5,
                fontWeight: 700,
                padding: "4px 8px",
                borderRadius: 6,
                background: "rgba(201,168,76,0.16)",
                border: "1px solid rgba(201,168,76,0.35)",
                color: "var(--gold2)",
                cursor: "pointer",
                whiteSpace: "nowrap",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              🧭 CHANGER
            </button>
          </div>

          {/* ── Verse Text Size Adjuster ── */}
          <div
            style={{
              padding: "10px 12px",
              borderRadius: 10,
              background: "rgba(201, 168, 76, 0.06)",
              border: "1px solid rgba(201, 168, 76, 0.25)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 0.8, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                🔤 TAILLE DU TEXTE DES VERSETS
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: "var(--text)", fontFamily: "'Cinzel', serif" }}>
                  {ayatFontSize} px
                </span>
                {ayatFontSize !== DEFAULT_AYAT_FONT_SIZE && (
                  <button
                    type="button"
                    onClick={() => dispatch(uiActions.resetAyatFontSize())}
                    style={{
                      fontSize: 7.5,
                      padding: "2px 6px",
                      borderRadius: 5,
                      border: "1px solid rgba(201, 168, 76, 0.4)",
                      background: "rgba(201, 168, 76, 0.12)",
                      color: "var(--gold2)",
                      fontFamily: "'Cinzel', serif",
                      cursor: "pointer",
                    }}
                  >
                    RÉINITIALISER ({DEFAULT_AYAT_FONT_SIZE}px)
                  </button>
                )}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                onClick={() => dispatch(uiActions.decreaseAyatFontSize())}
                disabled={ayatFontSize <= MIN_AYAT_FONT_SIZE}
                aria-label="Réduire la taille du texte"
                style={{
                  width: 34,
                  height: 30,
                  borderRadius: 6,
                  border: "1px solid rgba(201, 168, 76, 0.35)",
                  background: "rgba(255, 255, 255, 0.04)",
                  color: ayatFontSize <= MIN_AYAT_FONT_SIZE ? "var(--text3)" : "var(--gold2)",
                  fontFamily: "'Cinzel', serif",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: ayatFontSize <= MIN_AYAT_FONT_SIZE ? "not-allowed" : "pointer",
                }}
              >
                A−
              </button>
              <input
                type="range"
                min={MIN_AYAT_FONT_SIZE}
                max={MAX_AYAT_FONT_SIZE}
                step={2}
                value={ayatFontSize}
                onChange={e => dispatch(uiActions.setAyatFontSize(Number(e.target.value)))}
                aria-label="Curseur de taille du texte des versets"
                style={{ flex: 1, accentColor: "var(--gold)", cursor: "pointer" }}
              />
              <button
                type="button"
                onClick={() => dispatch(uiActions.increaseAyatFontSize())}
                disabled={ayatFontSize >= MAX_AYAT_FONT_SIZE}
                aria-label="Augmenter la taille du texte"
                style={{
                  width: 34,
                  height: 30,
                  borderRadius: 6,
                  border: "1px solid rgba(201, 168, 76, 0.35)",
                  background: "rgba(255, 255, 255, 0.04)",
                  color: ayatFontSize >= MAX_AYAT_FONT_SIZE ? "var(--text3)" : "var(--gold2)",
                  fontFamily: "'Cinzel', serif",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: ayatFontSize >= MAX_AYAT_FONT_SIZE ? "not-allowed" : "pointer",
                }}
              >
                A+
              </button>
            </div>
          </div>

          <div className="m-options-grid">
            <button
              type="button"
              data-testid="surah-drawer-toggle-low-vision"
              onClick={() => dispatch(uiActions.setUxMode(uxMode === UX_MODES.LOW_VISION ? UX_MODES.STANDARD : UX_MODES.LOW_VISION))}
              className={`m-option-card ${uxMode === UX_MODES.LOW_VISION ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">👁️</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">MODE MALVOYANT</span>
                <span className="m-opt-card-desc">Contraste maximal & 48px+</span>
              </div>
              <span className="m-opt-indicator">{uxMode === UX_MODES.LOW_VISION ? 'ON' : 'OFF'}</span>
            </button>
            <button
              onClick={() => toggleFullScreen()}
              className={`m-option-card ${fullScreenSelectedAyat ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">⛶</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">PLEIN ÉCRAN</span>
                <span className="m-opt-card-desc">Vue de concentration par verset</span>
              </div>
              <span className="m-opt-indicator">{fullScreenSelectedAyat ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={toggleAnnounceNum}
              className={`m-option-card ${announceNum ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">🔢</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">ANNONCE DU N°</span>
                <span className="m-opt-card-desc">Vocale avant chaque verset</span>
              </div>
              <span className="m-opt-indicator">{announceNum ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={toggleSpellCheck}
              className={`m-option-card ${spellCheck ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">✔</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">ORTHOGRAPHE</span>
                <span className="m-opt-card-desc">Aide à la mémorisation</span>
              </div>
              <span className="m-opt-indicator">{spellCheck ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={toggleShowParts}
              className={`m-option-card ${showParts ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">✂</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">DÉCOUPAGE PARTIES</span>
                <span className="m-opt-card-desc">Découper les longs versets</span>
              </div>
              <span className="m-opt-indicator">{showParts ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => {
                const next = !pageMode;
                setPageMode(next);
                setactivePageCoran(null);
                if (next && hizbMode) { setHizbMode(false); setActiveHizbCoran(null); }
                if (next && quarterHizbMode) { setQuarterHizbMode(false); setActiveQuarterHizbCoran(null); }
                if (next && juzMode) { setJuzMode(false); setActiveJuzCoran(null); }
              }}
              className={`m-option-card ${pageMode ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">📖</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">MODE PAGE MUSHAF</span>
                <span className="m-opt-card-desc">Disposition du Mushaf par page</span>
              </div>
              <span className="m-opt-indicator">{pageMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => {
                const next = !hizbMode;
                setHizbMode(next);
                setActiveHizbCoran(null);
                if (next && pageMode) { setPageMode(false); setactivePageCoran(null); }
                if (next && quarterHizbMode) { setQuarterHizbMode(false); setActiveQuarterHizbCoran(null); }
                if (next && juzMode) { setJuzMode(false); setActiveJuzCoran(null); }
              }}
              className={`m-option-card ${hizbMode ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">۞</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">MODE HIZB</span>
                <span className="m-opt-card-desc">Afficher et naviguer par Hizb (1 à 60)</span>
              </div>
              <span className="m-opt-indicator">{hizbMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => {
                const next = !quarterHizbMode;
                setQuarterHizbMode(next);
                setActiveQuarterHizbCoran(null);
                if (next && pageMode) { setPageMode(false); setactivePageCoran(null); }
                if (next && hizbMode) { setHizbMode(false); setActiveHizbCoran(null); }
                if (next && juzMode) { setJuzMode(false); setActiveJuzCoran(null); }
              }}
              className={`m-option-card ${quarterHizbMode ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">◔</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">QUART DE HIZB (¼)</span>
                <span className="m-opt-card-desc">Naviguer par quart de Hizb (1 à 240)</span>
              </div>
              <span className="m-opt-indicator">{quarterHizbMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => {
                const next = !juzMode;
                setJuzMode(next);
                setActiveJuzCoran(null);
                if (next && pageMode) { setPageMode(false); setactivePageCoran(null); }
                if (next && hizbMode) { setHizbMode(false); setActiveHizbCoran(null); }
                if (next && quarterHizbMode) { setQuarterHizbMode(false); setActiveQuarterHizbCoran(null); }
              }}
              className={`m-option-card ${juzMode ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">🧭</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">MODE JUZ</span>
                <span className="m-opt-card-desc">Afficher et naviguer par Juz (1 à 30)</span>
              </div>
              <span className="m-opt-indicator">{juzMode ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => dispatch(uiActions.toggleShowStudyRecency())}
              className={`m-option-card ${showStudyRecency ? 'active' : ''}`}
            >
              <span className="m-opt-card-icon">🕒</span>
              <div className="m-opt-card-text">
                <span className="m-opt-card-title">ANCIENNETÉ D'ÉTUDE</span>
                <span className="m-opt-card-desc">Code couleurs par délai depuis révision</span>
              </div>
              <span className="m-opt-indicator">{showStudyRecency ? 'ON' : 'OFF'}</span>
            </button>

            {(pageMode || hizbMode || quarterHizbMode || juzMode) && (
              <button
                onClick={() => setAutoPageFollow(v => !v)}
                className={`m-option-card ${autoPageFollow ? 'active' : ''}`}
              >
                <span className="m-opt-card-icon">⇄</span>
                <div className="m-opt-card-text">
                  <span className="m-opt-card-title">
                    {juzMode ? 'SUIVI AUTO DE JUZ' : quarterHizbMode ? 'SUIVI AUTO DE QUART' : hizbMode ? 'SUIVI AUTO DE HIZB' : 'SUIVI AUTO DE PAGE'}
                  </span>
                  <span className="m-opt-card-desc">
                    {juzMode ? 'Changer de Juz automatiquement' : quarterHizbMode ? 'Changer de Quart automatiquement' : hizbMode ? 'Changer de Hizb automatiquement' : 'Tourner la page automatiquement'}
                  </span>
                </div>
                <span className="m-opt-indicator">{autoPageFollow ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          <div className="m-drawer-extra-views">
            <span className="m-extra-label">AUTRES MODES DE LECTURE :</span>
            <div className="m-extra-btns-row">
              <button
                onClick={() => { setShowOptionsDrawer(false); navigate('/quran/book'); }}
                className="m-extra-view-btn"
              >
                📖 LIVRE CSS
              </button>
              <EditableUiSlot elementId="quran3dAccess" inline={true}>
                <button
                  id="btn-surah-open-book3d"
                  onClick={() => { setShowOptionsDrawer(false); navigate('/quran/book3d'); }}
                  className="m-extra-view-btn gold"
                >
                  ✨ LIVRE 3D
                </button>
              </EditableUiSlot>
            </div>
          </div>
        </div>
      )}

      {/* ── Translation Language Bottom Drawer / Popover ── */}
      {langDrawerPresence.shouldRender && (
        <div className={`m-bottom-drawer languages${langDrawerPresence.isClosing ? " is-closing" : ""}${langDrawerPresence.effectiveAnim ? "" : " no-anim"}`}>
          <div className="m-drawer-handle" />
          <div className="m-drawer-header">
            <div className="m-drawer-title-group">
              <span className="m-drawer-icon">🌐</span>
              <span className="m-drawer-title">TRADUCTION DU CORAN</span>
            </div>
            <button className="m-drawer-close" onClick={() => setShowLangDrawer(false)}>✕</button>
          </div>

          <div className="m-languages-grid">
            {Object.entries(TRANS_LABELS).map(([lang, label]) => {
              const isActive = translationLang === lang;
              return (
                <button
                  key={lang}
                  onClick={() => {
                    setTranslationLang(isActive ? null : lang);
                    setShowLangDrawer(false);
                  }}
                  className={`m-lang-btn ${isActive ? 'active' : ''}`}
                >
                  <span className="m-lang-label">{label}</span>
                  {isActive && <span className="m-lang-check">✓</span>}
                </button>
              );
            })}
          </div>

          {translationLang && (
            <div className="m-drawer-footer-actions">
              <button
                className="m-btn-disable-trans"
                onClick={() => {
                  setTranslationLang(null);
                  setShowLangDrawer(false);
                }}
              >
                ✕ DÉSACTIVER LA TRADUCTION
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Surah All Options Modal (accessible for all UX modes, especially Child & Beginner) ── */}
      {showAllOptionsModal && (
        <SurahAllOptionsModal
          isOpen={showAllOptionsModal}
          onClose={() => setShowAllOptionsModal(false)}
          selectedSurah={selectedSurah}
          ayats={ayats}
          jumpToAyatNumber={jumpToAyatNumber}
          tjToggleTajweedTone={tjToggleTajweedTone}
          tjTajweedTone={tjTajweedTone}
          tjToggleQalqala={tjToggleQalqala}
          tjQalqala={tjQalqala}
          tjToggleMadd={tjToggleMadd}
          tjMadd={tjMadd}
          tjToggleIzhar={tjToggleIzhar}
          tjIzhar={tjIzhar}
          tjToggleIdgham={tjToggleIdgham}
          tjIdgham={tjIdgham}
          tjToggleIkhfa={tjToggleIkhfa}
          tjIkhfa={tjIkhfa}
          tjToggleIqlab={tjToggleIqlab}
          tjIqlab={tjIqlab}
          tjToggleGhunnah={tjToggleGhunnah}
          tjGhunnah={tjGhunnah}
          tjToggleShadda={tjToggleShadda}
          tjShadda={tjShadda}
          onOpenColorPicker={() => setShowColorPickerModal(true)}
          pageMode={pageMode}
          setPageMode={setPageMode}
          hizbMode={hizbMode}
          setHizbMode={setHizbMode}
          quarterHizbMode={quarterHizbMode}
          setQuarterHizbMode={setQuarterHizbMode}
          juzMode={juzMode}
          setJuzMode={setJuzMode}
          fullScreenSelectedAyat={fullScreenSelectedAyat}
          toggleFullScreen={toggleFullScreen}
          announceNum={announceNum}
          toggleAnnounceNum={toggleAnnounceNum}
          spellCheck={spellCheck}
          toggleSpellCheck={toggleSpellCheck}
          showParts={showParts}
          toggleShowParts={toggleShowParts}
          translationLang={translationLang}
          setTranslationLang={setTranslationLang}
          TRANS_LABELS={TRANS_LABELS}
          inlineIconsPosition={inlineIconsPosition}
          onChangeInlineIconsPosition={onChangeInlineIconsPosition}
        />
      )}

      {/* ── Tajweed Color Customizer Modal ── */}
      {showColorPickerModal && (
        <TajweedColorPickerModal
          isOpen={showColorPickerModal}
          onClose={() => setShowColorPickerModal(false)}
        />
      )}
    </div>
  );
}
