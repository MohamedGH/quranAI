import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ArabicHighlighted, PlayingArabicHighlighted } from "./ArabicHighlighted.jsx";
import { Submenu } from "../modes/Submenu.jsx";
import { isQalqala, getMaddType, isIzhar, isIdgham, isTafkhim, isTarqiq, getTajweedStyleForChar, resolveTajweedRenderOptions, buildAyatTajweedContext, getTajweedWordCharEntries } from "../../utils/tajweedRules.js";
import { uiActions, sel } from "../../store.js";
import { arabicRoot } from "../../utils/arabicUtils.js";
import { segmentAyatTranslation } from "../../utils/translationUtils.js";
import { TajweedColorPickerModal } from "./TajweedColorPickerModal.jsx";
import { masteryColor } from "./Mastery.jsx";
import { SilenceReviseControl } from "../audio/SilenceReviseControl.jsx";
import { TajweedAudioCoachControl } from "../audio/TajweedAudioCoachControl.jsx";
import { resolveHighlightedSilencedWords } from "../../utils/audioSilenceManager.js";
import { isSimplifiedUxMode, getUxProfile } from "../../utils/uxProfileManager.js";
import { DEFAULT_AYAT_FONT_SIZE, MAX_AYAT_FONT_SIZE } from "../../utils/readingPerformance.js";
import {
  calculateTouchDistance,
  detectPinchGesture,
  detectSheetDismissGesture,
  computeFullscreenSwipePreview,
} from "../../utils/swipeNavigation.js";
import { SwipeActionIndicator } from "./SwipeActionIndicator.jsx";
import { getQuarterHizbForSurahAyah, getQuarterFractionMeta } from "../../utils/quarterHizbUtils.js";
import { getStudyRecencyInfo } from "../../utils/studyRecency.js";
import { getReviseTimeColor, getWordReviseDate } from "../../utils/reviseColorGradient.js";
import { PlaybackSpeedControl } from "../audio/PlaybackSpeedControl.jsx";
import { EditableUiSlot } from "./EditableUiSlot.jsx";
import { InlineWordDiscovery } from "./InlineWordDiscovery.jsx";
import {
  AnimatedCollapsible,
  AnimatedSubmenu,
  INLINE_COLLAPSIBLE_CLOSE_MS,
  getPostAnimationScrollBehavior,
  getSubmenuAnimationDelayMs,
  prefersReducedMotion,
} from "./AnimatedWrappers.jsx";
import { buildFullscreenPartGroups, buildFullscreenPartIndex, buildFullscreenPartSegments } from "../../utils/fullscreenLearning.js";
import {
  isFreshTransitionOrigin,
  playFullscreenEnterFlip,
  playFullscreenAyatChangeTransition,
} from "../../utils/fullscreenTransition.js";
import {
  ROOT_HIGHLIGHT_SCOPES,
  buildGlobalPhraseWordMap,
  buildGlobalWordVisualStyle,
  buildWordTypeLookupMap,
  computeRootHighlightMap,
  getAyatsForRootHighlightScope,
  removeLearningPartFromEntry,
  resolveEffectivePartColor,
  resolveGlobalWordStyle,
  resolveWordRootHighlight,
  restoreDeletedLearningPartToEntry,
} from "../../utils/partGroupSelection.js";
import { TOMBSTONE_SCOPES, recordLocalTombstone } from "../../utils/syncTombstones.js";

// Helper for Arabic Eastern digits: e.g. 108 -> ۱۰۸
function toArabicDigits(num) {
  if (num == null) return "";
  const arDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(num).replace(/\d/g, d => arDigits[d]);
}

const normalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

const PART_COLORS  = ["rgba(201,168,76,.22)","rgba(62,184,160,.18)","rgba(111,207,154,.18)","rgba(224,90,90,.15)","rgba(200,120,255,.15)"];
const PART_BORDERS = ["var(--gold)","var(--teal)","var(--green)","var(--red)","#c878ff"];

const FullscreenPartGroups = React.memo(function FullscreenPartGroups({ groups = [], ayatWords = [], partTemplates = [], onDeletePart = null }) {
  if (!groups.length) return null;
  const templateById = new Map(
    (Array.isArray(partTemplates) ? partTemplates : []).filter(t => t && t.id).map(t => [t.id, t])
  );
  return (
    <section id="fs-part-groups" data-testid="fullscreen-part-groups" aria-label="Blocs d’apprentissage de l’ayat"
      style={{ width:"100%", maxWidth:960, display:"flex", flexDirection:"column", gap:8, padding:"2px 0", contain:"layout paint" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, color:"var(--gold2)", fontFamily:"'Cinzel',serif", fontSize:10, fontWeight:700, letterSpacing:1.2 }}>
        <span>▦ BLOCS D’APPRENTISSAGE</span>
        <span style={{ color:"var(--text3)", fontSize:9 }}>{groups.length} bloc{groups.length > 1 ? "s" : ""}</span>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
        {groups.map(group => (
          <section key={group.id} data-testid={"fullscreen-part-group-" + group.id} aria-label={"Bloc " + (group.name || "sans nom")}
            style={{ width:"100%", minWidth:0, boxSizing:"border-box", border:"1px solid " + (group.color || "#5bc8f5"), borderRadius:10, padding:"9px 11px", background:"rgba(91,200,245,0.045)", display:"flex", flexDirection:"column", gap:7, contain:"layout paint" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8 }}>
              <span style={{ color:group.color || "#5bc8f5", fontSize:10, fontFamily:"'Cinzel',serif", fontWeight:700, letterSpacing:0.8, minWidth:0, overflowWrap:"anywhere" }}>▦ {group.name || "Bloc sans nom"}</span>
              <span style={{ color:"var(--text3)", fontSize:9, flexShrink:0 }}>{group.parts.length} partie{group.parts.length > 1 ? "s" : ""}</span>
            </div>
            {group.parts.length > 0 ? (
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {group.parts.map(({ part, index }) => {
                  const partText = part.text || (Array.isArray(part.wordIndices) ? part.wordIndices.map(wordIndex => ayatWords[wordIndex]).filter(Boolean).join(" ") : "");
                  const assignedTemplate = part?.templateId ? templateById.get(part.templateId) || null : null;
                  const partColor = resolveEffectivePartColor(part, { template: assignedTemplate, group });
                  return (
                    <div key={part.id ?? index} data-testid={"fullscreen-group-part-" + part.id}
                      style={{ minWidth:0, padding:"7px 9px", borderRadius:7, border:"1px solid " + (partColor || "rgba(255,255,255,0.09)"), background:partColor ? partColor + "12" : "rgba(255,255,255,0.035)" }}>
                      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, color:"var(--text2)", fontSize:9, marginBottom:partText ? 3 : 0 }}>
                        <span>{part.name || ("Partie " + (index + 1))}</span>
                        <span style={{ display:"inline-flex", alignItems:"center", gap:6, flexShrink:0 }}>
                          {part.learned && <span style={{ color:"var(--green)", flexShrink:0 }}>✓ APPRISE</span>}
                          {onDeletePart && part?.id != null && (
                            <EditableUiSlot elementId="ayatInlinePartDelete" inline={true}>
                              <button
                                type="button"
                                data-testid={"fs-group-delete-part-btn-" + part.id}
                                aria-label={"Supprimer la partie " + (part.name || (index + 1))}
                                title="Supprimer cette partie"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeletePart(part);
                                }}
                                style={{
                                  padding: "1px 6px",
                                  borderRadius: 4,
                                  border: "1px solid rgba(224,90,90,0.42)",
                                  background: "rgba(224,90,90,0.14)",
                                  color: "var(--red, #e05a5a)",
                                  fontSize: 9.5,
                                  cursor: "pointer",
                                  lineHeight: 1.3,
                                }}
                              >🗑</button>
                            </EditableUiSlot>
                          )}
                        </span>
                      </div>
                      {partText && <div dir="rtl" style={{ fontFamily:"'Amiri Quran',serif", fontSize:19, lineHeight:1.8, color:"#f8f5ed", overflowWrap:"anywhere" }}>{partText}</div>}
                    </div>
                  );
                })}
              </div>
            ) : <div style={{ color:"var(--text3)", fontSize:9, fontStyle:"italic" }}>Bloc vide — ajoutez une partie depuis le mode Apprentissage.</div>}
          </section>
        ))}
      </div>
    </section>
  );
});

export function AyatFullScreenModal({
  isOpen,
  onClose,
  onExitToNormalMode,
  ayat,
  selectedSurah,
  ayats = [],
  translationLang,
  translationText,
  timestamps,
  enableTimestamps = true,
  enableLetterByLetter = true,
  showQalqala = false,
  showMadd = false,
  showIzhar = false,
  showIdgham = false,
  showIkhfa = false,
  showIqlab = false,
  showGhunnah = false,
  showShadda,
  showTajweedTone = false,
  toggleQalqala,
  toggleMadd,
  toggleIzhar,
  toggleIdgham,
  toggleIkhfa,
  toggleIqlab,
  toggleGhunnah,
  toggleShadda,
  toggleTajweedTone,
  isPlaying = false,
  onTogglePlay,
  onSelectAyat,
  ld = {},
  setLData,
  fullScreenOption = false,
  onToggleFullScreenOption,
  masteryPercent = 0,
  loopActive = false,
  onToggleLoop,
  onFastBackward,
  reciterName = "",
  recitators = [],
  recitatorId = "",
  onSelectReciter,
  showParts = true,
  playingPart = null,
  onPlayPartInline,
  partSelectAyat = null,
  partSelectStep = null,
  partSelectStart = null,
  partGroupSelectionId = null,
  globalPartGroups = [],
  globalWordColors = {},
  globalWordStyles = {},
  globalWordRules = [],
  globalWordTypes = [],
  selectedGlobalWordColor = "#ffd166",
  selectedGlobalWordTypeId = null,
  onSetGlobalWordColor,
  onSelectedGlobalWordColorChange,
  onSelectedGlobalWordTypeIdChange,
  onToggleWordInGlobalWordType,
  onOpenGlobalWordColorsModal,
  onCreateGlobalPartGroup,
  onUpdateGlobalPartGroup,
  onDeleteGlobalPartGroup,
  globalPhrasePatterns = [],
  globalPartTemplates = [],
  rootHighlightScope = "none",
  onRootHighlightScopeChange,
  selectedHighlightRoot = null,
  onSelectedHighlightRootChange,
  hizbCrossAyats = [],


  onStartPartGroupSelection,
  setPartSelectStart,
  setPartSelectStep,
  setPartSelectAyat,
  onStartPartCreate,
  translations = {},
  wbwTranslations = {},
  // Submenu specific props:
  submenuMode,
  setSubmenuMode,
  audioUrl = "",
  onLoadTimestamps,
  onFetchTimestamps = null,
  onUpdateTimestamps,
  onLocalPlay,
  collections,
  ayatInCollections,
  onOpenCollModal,
  aideMemoireClickMode = null,
  setAideMemoireClickMode,
  spellCheck,
  wbwWords,
  onOpenBook3D,
  isDiscoveryActive = false,
  discoveryRevealedIndices = null,
  discoveryShowParts = true,
  onToggleDiscoveryShowParts = null,
  minimalistGroupsMode = false,
  isInlineReviseMode = false,
  onToggleInlineReviseMode,
  onToggleInlineReviseWord,
  onToggleDiscovery,
  onDiscoveryToggleWord,
  onDiscoveryRevealNext,
  onDiscoveryHideLast,
  onDiscoveryRevealAll,
  onDiscoveryHideAll,
  onDiscoveryClose,
  transitionOrigin = null,
  onDeletePart = null,
  onRestoreDeletedPart = null,
  inlineIconsPosition = "center",
  onChangeInlineIconsPosition = null,
  isInlineAudioMuteActive = false,
}) {
  // Detect mobile screen width
  const [isMobile, setIsMobile] = useState(() => (typeof window !== "undefined" ? window.innerWidth <= 640 : false));
  const uxMode = useSelector(sel.uxMode || ((s) => s?.ui?.uxMode || "standard"));
  const enableAnimations = useSelector(sel.enableAnimations || ((s) => s?.ui?.enableAnimations !== false));
  const uiElementsVisibility = useSelector(sel.uiElementsVisibility || ((s) => s?.ui?.uiElementsVisibility || {}));
  const fsSilenceWordsToRevise = useSelector(sel.silenceWordsToRevise || ((s) => Boolean(s?.player?.silenceWordsToRevise)));
  const fsSilenceMode = useSelector(sel.silenceMode || ((s) => s?.player?.silenceMode || "mute"));
  const fsCustomSilencedWordsMap = useSelector(sel.customSilencedWordsMap || ((s) => s?.player?.customSilencedWordsMap || {}));
  const isChild = uxMode === "child";
  const isBeginner = uxMode === "beginner";
  const isLowVision = uxMode === "low_vision";
  const isPriorityListLabels = isChild || isBeginner;
  const fsModalRef = useRef(null);
  const ayatTextFrameRef = useRef(null);
  const prevAyatNumRef = useRef(ayat?.numberInSurah ?? null);
  const prevAyatFrameHeightRef = useRef(0);
  const cancelAyatChangeRef = useRef(null);
  const completedOriginRef = useRef(null);
  const activeAyatNumForAnim = ayat?.numberInSurah ?? null;
  const shouldPlayEnterFlip = !isLowVision && enableAnimations !== false && isFreshTransitionOrigin(transitionOrigin);

  useLayoutEffect(() => {
    if (!shouldPlayEnterFlip || !fsModalRef.current) return undefined;
    if (completedOriginRef.current === transitionOrigin) return undefined;
    return playFullscreenEnterFlip({
      modalEl: fsModalRef.current,
      origin: transitionOrigin,
      enabled: true,
      onComplete: () => {
        completedOriginRef.current = transitionOrigin;
      },
    });
  }, [shouldPlayEnterFlip, transitionOrigin]);

  useLayoutEffect(() => {
    const frameEl = ayatTextFrameRef.current;
    const prevNum = prevAyatNumRef.current;
    prevAyatNumRef.current = activeAyatNumForAnim;

    if (!frameEl || activeAyatNumForAnim == null) return undefined;
    const nextHeight = frameEl.offsetHeight || 0;
    const prevHeight = prevAyatFrameHeightRef.current;
    prevAyatFrameHeightRef.current = nextHeight;

    if (prevNum == null || prevNum === activeAyatNumForAnim) {
      return undefined;
    }

    if (typeof cancelAyatChangeRef.current === "function") {
      cancelAyatChangeRef.current();
      cancelAyatChangeRef.current = null;
    }

    const modalEl = fsModalRef.current;
    const direction = activeAyatNumForAnim > prevNum ? 1 : -1;
    const cancel = playFullscreenAyatChangeTransition({
      frameEl,
      arabicEl: modalEl?.querySelector?.("#fs-arabic-text") || null,
      badgeEl: modalEl?.querySelector?.('[data-fs-ayat-badge="true"]') || null,
      translationEl: modalEl?.querySelector?.("#fs-translation-text") || null,
      prevHeight,
      nextHeight,
      direction,
      enabled: !isLowVision && enableAnimations !== false,
    });
    cancelAyatChangeRef.current = cancel;

    const scrollEl = scrollContainerRef.current;
    if (scrollEl && scrollEl.scrollTop > 40) {
      try {
        scrollEl.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      } catch {
        scrollEl.scrollTop = 0;
      }
    }

    return () => {
      if (cancelAyatChangeRef.current === cancel) {
        cancel();
        cancelAyatChangeRef.current = null;
      }
      if (ayatTextFrameRef.current) {
        prevAyatFrameHeightRef.current = ayatTextFrameRef.current.offsetHeight || nextHeight;
      }
    };
  }, [activeAyatNumForAnim, isLowVision, enableAnimations]);
  const wordTypeMap = useMemo(() => buildWordTypeLookupMap(globalWordTypes, normalizeAr), [globalWordTypes]);
  const activeGlobalWordType = useMemo(
    () => (Array.isArray(globalWordTypes) ? globalWordTypes.find((item) => item && item.id === selectedGlobalWordTypeId) || null : null),
    [globalWordTypes, selectedGlobalWordTypeId]
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 640);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Font scale (stored in localStorage)
  const [fontSize, setFontSize] = useState(() => {
    try {
      const saved = localStorage.getItem("quran_fs_fontsize");
      if (saved) return Math.max(18, Math.min(MAX_AYAT_FONT_SIZE, parseInt(saved, 10)));
      if (uxMode === "low_vision") return typeof window !== "undefined" && window.innerWidth <= 640 ? 42 : 52;
      return typeof window !== "undefined" && window.innerWidth <= 640 ? DEFAULT_AYAT_FONT_SIZE : 40;
    } catch {
      return DEFAULT_AYAT_FONT_SIZE;
    }
  });

  const [showTranslation, setShowTranslation] = useState(true);
  const [revealedGlobalWords, setRevealedGlobalWords] = useState({});
  const [showSubmenu, setShowSubmenu] = useState(true);
  const [isNativeFs, setIsNativeFs] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [showTajweedBar, setShowTajweedBar] = useState(false);
  const [showTajweedGuide, setShowTajweedGuide] = useState(false);
  const [showColorPickerModal, setShowColorPickerModal] = useState(false);
  const [showReciterModal, setShowReciterModal] = useState(false);
  const [reciterSearch, setReciterSearch] = useState("");
  const [fsPartDeleteMode, setFsPartDeleteMode] = useState(false);
  const [fsPartDeleteFeedback, setFsPartDeleteFeedback] = useState(null);
  const fsPartDeleteTimerRef = useRef(null);
  const scrollContainerRef = useRef(null);

  useEffect(() => () => {
    if (fsPartDeleteTimerRef.current) clearTimeout(fsPartDeleteTimerRef.current);
  }, []);

  useEffect(() => {
    setFsPartDeleteMode(false);
    setFsPartDeleteFeedback(null);
  }, [ayat?.numberInSurah]);

  // Memoize the fullscreen word and group projections instead of rebuilding them on every control update.
  const ayatWords = useMemo(() => ayat?.text ? ayat.text.split(" ").filter(Boolean) : [], [ayat?.text]);
  const partIndex = useMemo(() => buildFullscreenPartIndex(ld?.parts), [ld?.parts]);
  const { wordPartMap, wordsInParts, nextAvailableIndex: nextAvail } = partIndex;
  const allWordsAssigned = useMemo(() => ayatWords.length === 0 || ayatWords.every((_, index) => wordsInParts.has(index)), [ayatWords, wordsInParts]);
  const fullscreenPartGroups = useMemo(() => {
    const groupsById = new Map();
    [...(Array.isArray(ld?.partGroups) ? ld.partGroups : []), ...(Array.isArray(globalPartGroups) ? globalPartGroups : [])].forEach(group => groupsById.set(group.id, group));
    return buildFullscreenPartGroups([...groupsById.values()], ld?.parts);
  }, [globalPartGroups, ld?.partGroups, ld?.parts]);
  const fullscreenPartSegments = useMemo(() => buildFullscreenPartSegments(ayatWords, wordPartMap), [ayatWords, wordPartMap]);
  const highlightWordSet = useMemo(() => {
    const highlightWords = new Set(String(ld?.highlight || "").trim().split(/\s+/).filter(Boolean).map(normalizeAr));
    const indexes = new Set();
    if (highlightWords.size) ayatWords.forEach((word, index) => { if (highlightWords.has(normalizeAr(word))) indexes.add(index); });
    return indexes;
  }, [ld?.highlight, ayatWords]);
  const unknownWordSet = useMemo(() => new Set(ld?.unknownWords || []), [ld?.unknownWords]);
  const reviseData = ld?.toRevise;
  const revWordSet = useMemo(() => reviseData && typeof reviseData === "object" ? new Set(reviseData.words || []) : (reviseData === true ? "all" : null), [reviseData]);
  const revChars = useMemo(() => reviseData && typeof reviseData === "object" ? (reviseData.chars || {}) : {}, [reviseData]);
  const fsAyatCompositeKey = (ayat?.surahNumber ?? ayat?.surah?.number ?? selectedSurah?.number) != null && ayat?.numberInSurah != null
    ? `${ayat?.surahNumber ?? ayat?.surah?.number ?? selectedSurah?.number}:${ayat.numberInSurah}`
    : "";
  const fsCustomSilenced = useMemo(
    () => (fsAyatCompositeKey && Array.isArray(fsCustomSilencedWordsMap?.[fsAyatCompositeKey]) ? fsCustomSilencedWordsMap[fsAyatCompositeKey] : []),
    [fsCustomSilencedWordsMap, fsAyatCompositeKey]
  );
  const fsHighlightedSilence = useMemo(
    () => resolveHighlightedSilencedWords({
      ld,
      customIndices: fsCustomSilenced,
      totalWords: ayatWords.length,
      inlineMuteActive: Boolean(isInlineAudioMuteActive),
      globalSilenceActive: Boolean(fsSilenceWordsToRevise),
    }),
    [ld, fsCustomSilenced, ayatWords.length, isInlineAudioMuteActive, fsSilenceWordsToRevise]
  );
  const fsEffectiveSilencedSet = fsHighlightedSilence.combinedSet;

  const dispatch = useDispatch();
  const storeShowIkhfa = useSelector(sel.showIkhfa);
  const storeShowIqlab = useSelector(sel.showIqlab);
  const storeShowGhunnah = useSelector(sel.showGhunnah);
  const storeShowShadda = useSelector(sel.showShadda);
  const storeShowQalqala = useSelector(sel.showQalqala);
  const storeShowMadd = useSelector(sel.showMadd);
  const storeShowIzhar = useSelector(sel.showIzhar);
  const storeShowIdgham = useSelector(sel.showIdgham);
  const storeShowTajweedTone = useSelector(sel.showTajweedTone);
  const storeTajweedColorsEnabled = useSelector(sel.tajweedColorsEnabled);
  const storeTajweedMode = useSelector(sel.tajweedMode);
  const storeTajweedPalette = useSelector(sel.tajweedPalette);
  const storeTajweedCustomColors = useSelector(sel.tajweedCustomColors);
  const storeSubmenuAnimEnabled = useSelector(sel.submenuAnimationEnabled);
  const [closingDiscoveryIndices, setClosingDiscoveryIndices] = useState(null);
  const prevDiscoveryActiveRef = useRef(Boolean(isDiscoveryActive));
  const lastDiscoveryIndicesRef = useRef(discoveryRevealedIndices);
  if (isDiscoveryActive) {
    lastDiscoveryIndicesRef.current = discoveryRevealedIndices;
  }
  useEffect(() => {
    setClosingDiscoveryIndices(null);
  }, [ayat?.numberInSurah]);
  useEffect(() => {
    const wasActive = prevDiscoveryActiveRef.current;
    prevDiscoveryActiveRef.current = Boolean(isDiscoveryActive);
    if (isDiscoveryActive) {
      setClosingDiscoveryIndices(null);
      return undefined;
    }
    if (wasActive && storeSubmenuAnimEnabled && !prefersReducedMotion()) {
      setClosingDiscoveryIndices(Array.isArray(lastDiscoveryIndicesRef.current) ? lastDiscoveryIndicesRef.current : []);
      const timer = setTimeout(() => {
        setClosingDiscoveryIndices(null);
      }, INLINE_COLLAPSIBLE_CLOSE_MS);
      return () => clearTimeout(timer);
    }
    setClosingDiscoveryIndices(null);
    return undefined;
  }, [isDiscoveryActive, storeSubmenuAnimEnabled]);

  const tjQalqala = showQalqala !== undefined ? showQalqala : storeShowQalqala;
  const tjMadd = showMadd !== undefined ? showMadd : storeShowMadd;
  const tjIzhar = showIzhar !== undefined ? showIzhar : storeShowIzhar;
  const tjIdgham = showIdgham !== undefined ? showIdgham : storeShowIdgham;
  const tjIkhfa = showIkhfa !== undefined ? showIkhfa : storeShowIkhfa;
  const tjIqlab = showIqlab !== undefined ? showIqlab : storeShowIqlab;
  const tjGhunnah = showGhunnah !== undefined ? showGhunnah : storeShowGhunnah;
  const tjShadda = showShadda !== undefined ? showShadda : storeShowShadda;
  const tjTone = showTajweedTone !== undefined ? showTajweedTone : storeShowTajweedTone;

  const tjToggleQalqala = toggleQalqala || (() => dispatch(uiActions.toggleQalqala()));
  const tjToggleMadd = toggleMadd || (() => dispatch(uiActions.toggleMadd()));
  const tjToggleIzhar = toggleIzhar || (() => dispatch(uiActions.toggleIzhar()));
  const tjToggleIdgham = toggleIdgham || (() => dispatch(uiActions.toggleIdgham()));
  const tjToggleIkhfa = toggleIkhfa || (() => dispatch(uiActions.toggleIkhfa()));
  const tjToggleIqlab = toggleIqlab || (() => dispatch(uiActions.toggleIqlab()));
  const tjToggleGhunnah = toggleGhunnah || (() => dispatch(uiActions.toggleGhunnah()));
  const tjToggleShadda = toggleShadda || (() => dispatch(uiActions.toggleShadda()));
  const tjToggleTone = toggleTajweedTone || (() => dispatch(uiActions.toggleTajweedTone()));

  const fsAyatSurahNum = ayat?.surahNumber ?? ayat?.surah?.number ?? selectedSurah?.number;
  const isAyatTajweedModeHere = Boolean(ld?.tajweedMode);
  const toggleAyatTajweedMode = () => {
    if (typeof setLData === "function" && fsAyatSurahNum && ayat?.numberInSurah != null) {
      setLData(fsAyatSurahNum, ayat.numberInSurah, (d) => ({
        ...d,
        tajweedMode: !d?.tajweedMode,
      }));
      return;
    }
    dispatch(uiActions.toggleTajweedMode());
  };

  const effectiveTajweed = resolveTajweedRenderOptions({
    tajweedMode: Boolean(storeTajweedMode || isAyatTajweedModeHere),
    tajweedColorsEnabled: storeTajweedColorsEnabled,
    showQalqala: tjQalqala,
    showMadd: tjMadd,
    showIzhar: tjIzhar,
    showIdgham: tjIdgham,
    showIkhfa: tjIkhfa,
    showIqlab: tjIqlab,
    showGhunnah: tjGhunnah,
    showShadda: tjShadda,
    showTajweedTone: tjTone,
    palette: storeTajweedPalette,
    customColors: storeTajweedCustomColors,
  });
  const activeTajweedCount = [
    effectiveTajweed.showQalqala,
    effectiveTajweed.showMadd,
    effectiveTajweed.showIzhar,
    effectiveTajweed.showIdgham,
    effectiveTajweed.showIkhfa,
    effectiveTajweed.showIqlab,
    effectiveTajweed.showGhunnah,
    effectiveTajweed.showShadda,
    effectiveTajweed.showTajweedTone,
  ].filter(Boolean).length;
  const anyTajweedActive = effectiveTajweed.active;
  const fsAyatTajweedCtx = useMemo(
    () => (anyTajweedActive ? buildAyatTajweedContext((ayat?.text || "").split(" ").filter(Boolean)) : null),
    [anyTajweedActive, ayat?.text]
  );

  // Touch swipe & pinch handling for mobile / tablet
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const touchPeakAbsXRef = useRef(0);
  const touchPeakAbsYRef = useRef(0);
  const touchCancelledRef = useRef(false);
  const touchIsIgnored = useRef(false);
  const pinchStartRef = useRef(null);
  const fsSwipePreviewTimerRef = useRef(null);
  const [fsSwipePreview, setFsSwipePreview] = useState(null);

  const clearFsSwipePreviewSoon = useCallback((delayMs = 550) => {
    if (fsSwipePreviewTimerRef.current) clearTimeout(fsSwipePreviewTimerRef.current);
    fsSwipePreviewTimerRef.current = setTimeout(() => {
      fsSwipePreviewTimerRef.current = null;
      setFsSwipePreview(null);
    }, delayMs);
  }, []);

  useEffect(() => () => {
    if (fsSwipePreviewTimerRef.current) clearTimeout(fsSwipePreviewTimerRef.current);
  }, []);

  const handleCancelFsSwipe = useCallback(() => {
    touchCancelledRef.current = true;
    setFsSwipePreview((prev) => ({
      visible: true,
      cancelled: true,
      armed: false,
      action: "cancelled",
      badge: "ANNULÉ",
      direction: prev?.direction || "left",
      title: "Swipe annulé",
      subtitle: "Aucune action effectuée",
      progress: 0,
      peakAbsX: prev?.peakAbsX || 0,
      peakAbsY: prev?.peakAbsY || 0,
    }));
    clearFsSwipePreviewSoon(650);
  }, [clearFsSwipePreviewSoon]);

  const isSwipeIgnoredTarget = (target) => {
    if (!target) return false;
    return !!(
      target.closest &&
      target.closest(
        '#fs-submenu-section, .submenu, .submenu-header, .mode-btn, .submenu-content, .inline-discovery-wrap, button, input, textarea, select, [data-no-swipe], .horizontal-scroll, audio, .scrubber, .tajweed-badge, .word-badge, .swipe-action-indicator'
      )
    );
  };

  const handleTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    if (fsSwipePreviewTimerRef.current) {
      clearTimeout(fsSwipePreviewTimerRef.current);
      fsSwipePreviewTimerRef.current = null;
    }
    // 2-finger touch -> Pinch to zoom font size (and cancel any active swipe)
    if (e.touches.length === 2) {
      const dist = calculateTouchDistance(e.touches[0], e.touches[1]);
      pinchStartRef.current = {
        initialDist: dist,
        initialFontSize: fontSize,
      };
      touchCancelledRef.current = true;
      touchStartX.current = null;
      touchStartY.current = null;
      setFsSwipePreview(null);
      return;
    }
    if (isSwipeIgnoredTarget(e.target)) {
      touchIsIgnored.current = true;
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }
    touchIsIgnored.current = false;
    touchCancelledRef.current = false;
    touchPeakAbsXRef.current = 0;
    touchPeakAbsYRef.current = 0;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e) => {
    if (e.touches && e.touches.length === 2 && pinchStartRef.current) {
      const currentDist = calculateTouchDistance(e.touches[0], e.touches[1]);
      const pinch = detectPinchGesture({
        initialDistance: pinchStartRef.current.initialDist,
        currentDistance: currentDist,
        initialFontSize: pinchStartRef.current.initialFontSize,
        minFontSize: 18,
        maxFontSize: MAX_AYAT_FONT_SIZE,
      });
      if (pinch.isPinching && pinch.newFontSize !== fontSize) {
        setFontSize(pinch.newFontSize);
      }
      return;
    }
    if (
      !e.touches ||
      e.touches.length !== 1 ||
      touchIsIgnored.current ||
      touchStartX.current == null ||
      touchStartY.current == null
    ) {
      return;
    }

    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    const preview = computeFullscreenSwipePreview({
      deltaX: dx,
      deltaY: dy,
      peakAbsX: touchPeakAbsXRef.current,
      peakAbsY: touchPeakAbsYRef.current,
      cancelled: touchCancelledRef.current,
      currentAyatNum: ayat?.numberInSurah || 1,
      totalAyats: selectedSurah?.numberOfAyahs || ayats.length || 1,
    });
    touchPeakAbsXRef.current = preview.peakAbsX;
    touchPeakAbsYRef.current = preview.peakAbsY;
    if (preview.cancelled) {
      touchCancelledRef.current = true;
    }
    setFsSwipePreview((prev) => {
      if (!preview.visible) return prev ? null : prev;
      if (
        prev &&
        prev.action === preview.action &&
        prev.armed === preview.armed &&
        prev.cancelled === preview.cancelled &&
        prev.direction === preview.direction &&
        prev.title === preview.title &&
        Math.abs((prev.progress || 0) - (preview.progress || 0)) < 0.03
      ) {
        return prev;
      }
      return preview;
    });
  };

  const handleTouchCancel = () => {
    touchIsIgnored.current = false;
    touchCancelledRef.current = false;
    touchPeakAbsXRef.current = 0;
    touchPeakAbsYRef.current = 0;
    touchStartX.current = null;
    touchStartY.current = null;
    pinchStartRef.current = null;
    if (fsSwipePreviewTimerRef.current) {
      clearTimeout(fsSwipePreviewTimerRef.current);
      fsSwipePreviewTimerRef.current = null;
    }
    setFsSwipePreview(null);
  };

  const handleTouchEnd = (e) => {
    if (pinchStartRef.current) {
      if (!e.touches || e.touches.length < 2) {
        pinchStartRef.current = null;
      }
    }
    const wasCancelled = touchCancelledRef.current;
    const peakAbsX = touchPeakAbsXRef.current;
    const peakAbsY = touchPeakAbsYRef.current;
    touchCancelledRef.current = false;
    touchPeakAbsXRef.current = 0;
    touchPeakAbsYRef.current = 0;
    if (touchIsIgnored.current || touchStartX.current == null || touchStartY.current == null) {
      touchIsIgnored.current = false;
      touchStartX.current = null;
      touchStartY.current = null;
      setFsSwipePreview(null);
      return;
    }
    if (wasCancelled) {
      touchStartX.current = null;
      touchStartY.current = null;
      clearFsSwipePreviewSoon(500);
      return;
    }
    if (!e.changedTouches || e.changedTouches.length === 0) {
      setFsSwipePreview(null);
      return;
    }
    if (isSwipeIgnoredTarget(e.target)) {
      touchStartX.current = null;
      touchStartY.current = null;
      setFsSwipePreview(null);
      return;
    }

    const startX = touchStartX.current;
    const startY = touchStartY.current;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - startX;
    const dy = endY - startY;
    touchStartX.current = null;
    touchStartY.current = null;

    const absX = Math.abs(dx);
    const posY = Math.max(0, dy);
    const retreatedH = peakAbsX >= 45 && peakAbsX - absX >= 28 && peakAbsX >= peakAbsY;
    const retreatedV = peakAbsY >= 45 && peakAbsY - posY >= 28 && peakAbsY > peakAbsX;
    if (retreatedH || retreatedV) {
      setFsSwipePreview({
        visible: true,
        cancelled: true,
        armed: false,
        action: "cancelled",
        badge: "ANNULÉ",
        direction: retreatedV ? "down" : dx < 0 ? "left" : "right",
        title: "Swipe annulé",
        subtitle: "Aucune action effectuée",
        progress: 0,
        peakAbsX,
        peakAbsY,
      });
      clearFsSwipePreviewSoon(550);
      return;
    }

    setFsSwipePreview(null);

    // 1. Pull down downward gesture to exit fullscreen / dismiss
    const dismissRes = detectSheetDismissGesture({
      startY,
      endY,
      startX,
      endX,
      minDismissDistance: 80,
    });
    if (dismissRes.shouldDismiss) {
      if (typeof onExitToNormalMode === "function") {
        onExitToNormalMode();
      } else if (typeof onClose === "function") {
        onClose();
      }
      return;
    }

    // 2. Horizontal swipe must dominate vertical scroll and exceed threshold
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < -70 && ayat && ayat.numberInSurah < (selectedSurah?.numberOfAyahs || ayats.length)) {
        // Swipe left -> Next verse
        onSelectAyat?.(ayat.numberInSurah + 1);
      } else if (dx > 70 && ayat && ayat.numberInSurah > 1) {
        // Swipe right -> Previous verse
        onSelectAyat?.(ayat.numberInSurah - 1);
      }
    }
  };

  // Sync native fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      setIsNativeFs(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Update font size helper
  useEffect(() => {
    const restoreFontSize = () => {
      try {
        const saved = localStorage.getItem("quran_fs_fontsize");
        if (saved) setFontSize(Math.max(18, Math.min(MAX_AYAT_FONT_SIZE, parseInt(saved, 10))));
      } catch {}
    };
    window.addEventListener("quran:preferences-restored", restoreFontSize);
    return () => window.removeEventListener("quran:preferences-restored", restoreFontSize);
  }, []);
  const updateFontSize = (delta) => {
    setFontSize((prev) => {
      const next = Math.max(18, Math.min(MAX_AYAT_FONT_SIZE, prev + delta));
      try { localStorage.setItem("quran_fs_fontsize", String(next)); } catch {}
      if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
      return next;
    });
  };

  // Toggle browser fullscreen
  const toggleNativeFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
  }, []);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;

      if (e.key === "Escape") {
        e.preventDefault();
        if (showQuickSettings) {
          setShowQuickSettings(false);
        } else if (showReciterModal) {
          setShowReciterModal(false);
        } else if (showTajweedGuide) {
          setShowTajweedGuide(false);
        } else if (showColorPickerModal) {
          setShowColorPickerModal(false);
        } else if (fsPartDeleteMode) {
          setFsPartDeleteMode(false);
        } else {
          if (onExitToNormalMode) onExitToNormalMode();
          else onClose();
        }
      } else if (e.key === "ArrowRight") {
        if (ayat && ayat.numberInSurah < ayats.length) {
          e.preventDefault();
          onSelectAyat?.(ayat.numberInSurah + 1);
        }
      } else if (e.key === "ArrowLeft") {
        if (ayat && ayat.numberInSurah > 1) {
          e.preventDefault();
          onSelectAyat?.(ayat.numberInSurah - 1);
        }
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        onTogglePlay?.();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleNativeFullscreen();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, ayat, ayats.length, onClose, onExitToNormalMode, onSelectAyat, onTogglePlay, toggleNativeFullscreen, showReciterModal, showQuickSettings, showTajweedGuide, showColorPickerModal, fsPartDeleteMode]);

  // Scroll to top when ayat changes
  useEffect(() => {
    if (scrollContainerRef.current && typeof scrollContainerRef.current.scrollTo === 'function') {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: getPostAnimationScrollBehavior() });
    }
  }, [ayat?.numberInSurah]);

  if (!isOpen || !ayat || !selectedSurah) return null;

  const currentAyatNum = ayat.numberInSurah;
  const totalAyats = selectedSurah.numberOfAyahs || ayats.length;
  const hasPrev = currentAyatNum > 1;
  const hasNext = currentAyatNum < totalAyats;

  const isLearned = !!ld?.learned;
  const isToRevise = !!ld?.toRevise;

  const toggleLearned = () => {
    if (setLData) {
      setLData(selectedSurah.number, currentAyatNum, (d) => ({
        ...d,
        learned: !d.learned,
      }));
    }
  };

  const toggleToRevise = () => {
    if (setLData) {
      setLData(selectedSurah.number, currentAyatNum, (d) => ({
        ...d,
        toRevise: !d.toRevise,
      }));
    }
  };

  const showFsPartDeleteBanner = (feedback, durationMs = 9000) => {
    if (fsPartDeleteTimerRef.current) {
      clearTimeout(fsPartDeleteTimerRef.current);
      fsPartDeleteTimerRef.current = null;
    }
    setFsPartDeleteFeedback(feedback);
    if (feedback && durationMs > 0) {
      fsPartDeleteTimerRef.current = setTimeout(() => {
        setFsPartDeleteFeedback(null);
      }, durationMs);
    }
  };

  const handleDeleteFsPart = (part) => {
    if (!part || part.id == null) return;
    const partIdStr = String(part.id);
    const prevParts = Array.isArray(ld?.parts) ? ld.parts : [];
    const prevPartTombstones = ld?.partTombstones || null;
    let undoSnapshot = null;
    if (typeof onDeletePart === "function") {
      undoSnapshot = onDeletePart(part, { silentBanner: true });
    }
    if (!undoSnapshot && typeof setLData === "function") {
      const tombstone = recordLocalTombstone(
        TOMBSTONE_SCOPES.LEARN_PARTS,
        `${selectedSurah.number}:${currentAyatNum}:${partIdStr}`
      );
      setLData(selectedSurah.number, currentAyatNum, (d) => removeLearningPartFromEntry(d, partIdStr, tombstone));
      undoSnapshot = {
        kind: "part",
        surahNum: selectedSurah.number,
        ayatNum: currentAyatNum,
        part,
        prevParts,
        prevPartTombstones,
        deletedAt: tombstone?.deletedAt || new Date().toISOString(),
      };
    }
    const remainingCount = prevParts.filter((p) => String(p?.id ?? "") !== partIdStr).length;
    if (remainingCount === 0) {
      setFsPartDeleteMode(false);
    }
    const partLabel = part.name || (part.text ? `« ${part.text.slice(0, 26)}${part.text.length > 26 ? "…" : ""} »` : "cette partie");
    showFsPartDeleteBanner({
      icon: "🗑",
      message: `Partie ${partLabel} supprimée.`,
      color: "#e05a5a",
      undoSnapshot,
    }, 9000);
  };

  const handleUndoFsPartDelete = () => {
    const snap = fsPartDeleteFeedback?.undoSnapshot;
    if (!snap) return;
    if (typeof onRestoreDeletedPart === "function") {
      onRestoreDeletedPart(snap);
    } else if (typeof setLData === "function") {
      setLData(snap.surahNum, snap.ayatNum, (d) =>
        restoreDeletedLearningPartToEntry(d, {
          part: snap.part,
          prevParts: snap.prevParts,
          prevPartTombstones: snap.prevPartTombstones,
          deletedAt: snap.deletedAt,
        })
      );
    }
    const partLabel = snap.part?.name || (snap.part?.text ? `« ${snap.part.text.slice(0, 26)}${snap.part.text.length > 26 ? "…" : ""} »` : "cette partie");
    showFsPartDeleteBanner({
      icon: "↺",
      message: `Partie ${partLabel} restaurée.`,
      color: "#3eb8a0",
    }, 5000);
  };

  // Reciters lookup
  const activeReciterObj = (recitators || []).find(r => r.id === (recitatorId || 'ar.alafasy')) || {
    id: recitatorId,
    label: reciterName || recitatorId || "Récitateur",
    flag: '🎙️'
  };
  const visibleReciters = (recitators || []).filter(r =>
    (r.label || '').toLowerCase().includes(reciterSearch.trim().toLowerCase())
  );

  const isSelecting = partSelectAyat === currentAyatNum;

  // Word click handler for selection or aide-mémoire
  const handleInlineWordClick = (e, wi) => {
    e.stopPropagation();
    if (aideMemoireClickMode === "wordColor") {
      if (selectedGlobalWordTypeId && onToggleWordInGlobalWordType) {
        onToggleWordInGlobalWordType(selectedGlobalWordTypeId, ayatWords[wi]);
        return;
      }
      onSetGlobalWordColor?.(ayatWords[wi], selectedGlobalWordColor);
      return;
    }
    if (aideMemoireClickMode === 'highlight') {
      const normW = normalizeAr(ayatWords[wi] || '');
      const currentHl = (ld?.highlight || '').trim();
      const hlWords = currentHl ? currentHl.split(/\s+/) : [];
      const isRemoving = hlWords.some(hw => normalizeAr(hw) === normW);
      const nextHl = isRemoving
        ? hlWords.filter(hw => normalizeAr(hw) !== normW).join(' ')
        : [...hlWords, ayatWords[wi]].join(' ');
      setLData?.(selectedSurah.number, currentAyatNum, d => ({ ...d, highlight: nextHl }));
      return;
    }
    if (aideMemoireClickMode === 'unknown') {
      const rootClicked = arabicRoot(ayatWords[wi] || '');
      const prev = ld?.unknownWords || [];
      const isRemoving = prev.includes(wi);
      const sameForm = ayatWords.reduce((acc, w, i) => { if (arabicRoot(w) === rootClicked) acc.push(i); return acc; }, []);
      const next = isRemoving
        ? prev.filter(x => !sameForm.includes(x))
        : [...new Set([...prev, ...sameForm])];
      setLData?.(selectedSurah.number, currentAyatNum, d => ({ ...d, unknownWords: next }));
      return;
    }
    if (!isSelecting) return;
    if (partSelectStep === 'start') {
      if (wi < nextAvail) return;
      setPartSelectStart?.(wi);
      setPartSelectStep?.('end');
    } else if (partSelectStep === 'end') {
      if (partSelectStart === null) return;
      const from = Math.min(partSelectStart, wi);
      const to = Math.max(partSelectStart, wi);
      const clampedFrom = Math.max(from, nextAvail);
      const indices = [];
      for (let i = clampedFrom; i <= to; i++) indices.push(i);
      if (indices.length === 0) return;

      const ayatTransText = translationLang && translations[`${translationLang}:${selectedSurah.number}`]
        ? (translations[`${translationLang}:${selectedSurah.number}`].find(t => t.numberInSurah === currentAyatNum)?.text || "")
        : (translationText || "");
      const curWbw = wbwWords || wbwTranslations[`${translationLang}:${selectedSurah.number}`]?.[currentAyatNum];
      const newPartObj = {
        id: Date.now(),
        wordIndices: indices,
        text: indices.map(i => ayatWords[i]).join(" "),
        learned: !!ld?.learned,
      };
      const allPartsSimulated = [...(ld?.parts || []), newPartObj];
      const autoTrans = ayatTransText
        ? segmentAyatTranslation(ayatTransText, indices, ayatWords.length, allPartsSimulated, curWbw, ayatWords, translationLang || 'fr')
        : (curWbw ? indices.map(i => curWbw[i]).filter(Boolean).join(" ") : "");

      setLData?.(selectedSurah.number, currentAyatNum, d => ({
        ...d,
        parts: [...(d.parts || []), {
          ...newPartObj,
          translations: translationLang && autoTrans ? { [translationLang]: autoTrans } : {},
        }]
      }));
      const newNext = to + 1;
      if (newNext < ayatWords.length) {
        setPartSelectStart?.(null);
        setPartSelectStep?.('start');
      } else {
        setPartSelectAyat?.(null);
        setPartSelectStep?.(null);
        setPartSelectStart?.(null);
      }
    }
  };

  // Tajweed character rendering helper
  const renderTajweedChar = (ch, ci, arr2, wordIndex = null) => {
    const sourceChars = (wordIndex !== null && fsAyatTajweedCtx) ? fsAyatTajweedCtx.fullChars : arr2;
    const sourceIdx = (wordIndex !== null && fsAyatTajweedCtx) ? (fsAyatTajweedCtx.wordOffsets[wordIndex] ?? 0) + ci : ci;
    const tajStyle = anyTajweedActive
      ? getTajweedStyleForChar(sourceChars, sourceIdx, effectiveTajweed)
      : null;
    return <span key={ci} style={tajStyle || undefined}>{ch}</span>;
  };

  // Full Arabic Text Renderer with all display modes
  const renderFullAyatText = () => {
    if (isPlaying && timestamps && enableLetterByLetter) {
      return (
        <PlayingArabicHighlighted
          text={ayat.text}
          timestamps={timestamps}
          mode="main"
          silencedWordIndices={fsHighlightedSilence.combinedIndices}
          silenceMode={fsSilenceMode}
          isGlobalSilence={Boolean(fsSilenceWordsToRevise)}
          showQalqala={effectiveTajweed.showQalqala}
          showMadd={effectiveTajweed.showMadd}
          showIzhar={effectiveTajweed.showIzhar}
          showIdgham={effectiveTajweed.showIdgham}
          showIkhfa={effectiveTajweed.showIkhfa}
          showIqlab={effectiveTajweed.showIqlab}
          showGhunnah={effectiveTajweed.showGhunnah}
          showShadda={effectiveTajweed.showShadda}
          showTajweedTone={effectiveTajweed.showTajweedTone}
          palette={effectiveTajweed.palette}
          customColors={effectiveTajweed.customColors}
          colors={effectiveTajweed.colors}
        />
      );
    }

    if (playingPart?.ayatNum === currentAyatNum && timestamps && enableLetterByLetter) {
      return (
        <PlayingArabicHighlighted
          text={ayat.text}
          timestamps={timestamps}
          mode="part"
          playingPart={playingPart}
          ld={ld}
          silencedWordIndices={fsHighlightedSilence.combinedIndices}
          silenceMode={fsSilenceMode}
          isGlobalSilence={Boolean(fsSilenceWordsToRevise)}
          showQalqala={effectiveTajweed.showQalqala}
          showMadd={effectiveTajweed.showMadd}
          showIzhar={effectiveTajweed.showIzhar}
          showIdgham={effectiveTajweed.showIdgham}
          showIkhfa={effectiveTajweed.showIkhfa}
          showIqlab={effectiveTajweed.showIqlab}
          showGhunnah={effectiveTajweed.showGhunnah}
          showShadda={effectiveTajweed.showShadda}
          showTajweedTone={effectiveTajweed.showTajweedTone}
          palette={effectiveTajweed.palette}
          customColors={effectiveTajweed.customColors}
          colors={effectiveTajweed.colors}
        />
      );
    }



    const hasPartsInline = showParts && Object.keys(wordPartMap).length > 0;
    const hasInteractiveAideMemoire = !isSelecting && (aideMemoireClickMode === 'highlight' || aideMemoireClickMode === 'unknown');
    const isWordColorClickMode = !isSelecting && aideMemoireClickMode === 'wordColor';
    const hasAnyInteractiveAideMemoire = hasInteractiveAideMemoire || isWordColorClickMode;
    const showWordButtons = isSelecting || aideMemoireClickMode !== null;
    const phraseWordMap = !isSelecting && globalPhrasePatterns.length > 0
      ? buildGlobalPhraseWordMap(ayatWords, globalPhrasePatterns, normalizeAr)
      : null;
    const rootScopeAyats = !isSelecting && rootHighlightScope && rootHighlightScope !== "none"
      ? getAyatsForRootHighlightScope({
        scope: rootHighlightScope,
        targetAyat: ayat,
        allAyats: ayats,
        hizbCrossAyats,
      })
      : [];
    const rootHighlightMap = !isSelecting && rootScopeAyats.length > 0
      ? computeRootHighlightMap(rootScopeAyats, {
        getRoot: arabicRoot,
        normalizeWord: normalizeAr,
        scope: rootHighlightScope,
        focusRoot: selectedHighlightRoot,
      })
      : null;
    const hasWordTypeMatch = !isSelecting && wordTypeMap.size > 0 && ayatWords.some(word => wordTypeMap.has(normalizeAr(word)));
    const hasWordRuleMatch = !isSelecting && globalWordRules.length > 0 && ayatWords.some((word, idx) => Boolean(
      resolveGlobalWordStyle({
        word,
        wbwWord: Array.isArray(wbwWords) ? wbwWords[idx] : wbwWords?.[idx],
        globalWordColors,
        globalWordStyles,
        globalWordRules,
        globalWordTypes,
        wordTypeMap,
        normalizeWord: normalizeAr,
        getRoot: arabicRoot,
      })
    ));
    const showPartColors  = !isSelecting && (hasPartsInline || ayatWords.some(word => globalWordColors[normalizeAr(word)]) || hasWordTypeMatch || Boolean(phraseWordMap && phraseWordMap.size > 0) || hasWordRuleMatch || Boolean(rootHighlightMap && rootHighlightMap.size > 0));
    const isDiscoveryClosingHere = !isDiscoveryActive && closingDiscoveryIndices !== null;
    if ((isDiscoveryActive || isDiscoveryClosingHere) && onDiscoveryToggleWord) {
      const revealedSet = new Set(
        isDiscoveryActive
          ? (Array.isArray(discoveryRevealedIndices) ? discoveryRevealedIndices : [])
          : (Array.isArray(closingDiscoveryIndices) ? closingDiscoveryIndices : [])
      );
      const localPartGroupsForAyat = Array.isArray(ld?.partGroups) ? ld.partGroups.filter((g) => g && g.id) : [];
      const partGroupCatalog = new Map(
        [
          ...(Array.isArray(ld?.partGroups) ? ld.partGroups : []),
          ...(Array.isArray(globalPartGroups) ? globalPartGroups : []),
        ].map((group) => [group.id, group])
      );
      const partTemplateCatalog = new Map(
        (Array.isArray(globalPartTemplates) ? globalPartTemplates : [])
          .filter((tpl) => tpl && tpl.id)
          .map((tpl) => [tpl.id, tpl])
      );
      const discoveryWordDecorations = ayatWords.map((w, wi) => {
        const isUnk = unknownWordSet.has(wi);
        const isHl = highlightWordSet.has(wi);
        const isRevW = revWordSet === "all" || Boolean(revWordSet && revWordSet.has(wi));
        const wRevChars = isRevW ? revChars[wi] : null;
        const wRevDate = isRevW ? getWordReviseDate(ld, wi) : null;
        const timeColor = isRevW ? getReviseTimeColor(wRevDate) : null;
        const globalWordColor = globalWordColors[normalizeAr(w)] || null;
        const phraseMatch = phraseWordMap?.get(wi) || null;
        const rootHighlight = resolveWordRootHighlight({ word: w, rootMap: rootHighlightMap, getRoot: arabicRoot });
        const resolvedStyle = resolveGlobalWordStyle({
          word: w,
          wbwWord: Array.isArray(wbwWords) ? wbwWords[wi] : wbwWords?.[wi],
          globalWordColors,
          globalWordStyles,
          globalWordRules,
          globalWordTypes,
          wordTypeMap,
          phraseMatch,
          rootHighlight,
          normalizeWord: normalizeAr,
          getRoot: arabicRoot,
        });
        const visual = buildGlobalWordVisualStyle(resolvedStyle, {
          isUnk,
          isHl,
          isRevW,
          hasRevChars: Boolean(wRevChars?.length),
          timeColor,
          isRevealed: true,
        });
        const accentColor = resolvedStyle?.color || null;
        const tajweedChars = anyTajweedActive && (effectiveTajweed.priority || (!isUnk && !isHl && !accentColor))
          ? getTajweedWordCharEntries(w, wi, fsAyatTajweedCtx, effectiveTajweed)
          : null;
        const pi = wordPartMap[wi];
        const partObj = pi !== undefined ? (ld?.parts || [])[pi] : null;
        const groupObj = partObj?.groupId ? partGroupCatalog.get(partObj.groupId) : null;
        const tplObj = partObj?.templateId ? partTemplateCatalog.get(partObj.templateId) || null : null;
        const effectivePartColor = resolveEffectivePartColor(partObj, { template: tplObj, group: groupObj });
        const partMeta = partObj ? {
          index: pi,
          id: partObj.id ?? pi,
          name: partObj.name || null,
          learned: Boolean(partObj.learned),
          color: effectivePartColor,
          bg: partObj.learned
            ? "rgba(76,175,129,.18)"
            : (effectivePartColor ? `${effectivePartColor}24` : PART_COLORS[pi % PART_COLORS.length]),
          borderColor: partObj.learned
            ? "var(--green)"
            : (effectivePartColor || PART_BORDERS[pi % PART_BORDERS.length]),
          groupId: partObj.groupId || null,
          groupName: groupObj?.name || null,
          groupColor: groupObj?.color || null,
          templateName: tplObj?.name || null,
          templateColor: tplObj?.color || null,
        } : null;
        return {
          wbwHint: Array.isArray(wbwWords) ? wbwWords[wi] : wbwWords?.[wi],
          isUnk,
          isHl,
          isRevW,
          timeColor,
          globalWordColor,
          resolvedStyle,
          visual,
          tajweedChars,
          part: partMeta,
        };
      });
      return (
        <InlineWordDiscovery
          ayatNum={currentAyatNum}
          words={ayatWords}
          revealedSet={revealedSet}
          wbwWords={wbwWords}
          wordDecorations={discoveryWordDecorations}
          partGroups={localPartGroupsForAyat}
          groupCatalog={[...partGroupCatalog.values()]}
          showParts={showParts}
          discoveryShowParts={discoveryShowParts}
          onToggleDiscoveryShowParts={onToggleDiscoveryShowParts}
          minimalistGroupsMode={minimalistGroupsMode}
          animEnabled={storeSubmenuAnimEnabled}
          isClosing={isDiscoveryClosingHere}
          reviseMode={isInlineReviseMode}
          onToggleReviseMode={onToggleInlineReviseMode}
          onToggleReviseWord={onToggleInlineReviseWord}
          onToggleWord={onDiscoveryToggleWord}
          onRevealNext={onDiscoveryRevealNext}
          onHideLast={onDiscoveryHideLast}
          onRevealAll={onDiscoveryRevealAll}
          onHideAll={onDiscoveryHideAll}
          onClose={onDiscoveryClose}
          selectedGlobalWordColor={selectedGlobalWordColor}
          activeWordType={activeGlobalWordType}
          onDeletePart={(setLData || onDeletePart) ? (partMetaOrId) => {
            const targetId = typeof partMetaOrId === "object" ? partMetaOrId?.id : partMetaOrId;
            const targetPart = (ld?.parts || []).find(p => String(p?.id ?? "") === String(targetId ?? ""));
            if (targetPart) handleDeleteFsPart(targetPart);
          } : null}
          canDeletePartsInline={Boolean(!minimalistGroupsMode && (setLData || onDeletePart) && uiElementsVisibility?.ayatInlinePartDelete !== false)}
          isPartDeleteMode={fsPartDeleteMode}
          controlsPlacement={inlineIconsPosition}
          globalSilencedSet={fsHighlightedSilence.hasAny ? fsEffectiveSilencedSet : null}
          globalSilenceMode={fsSilenceMode}
        />
      );
    }

    const renderFsInteractiveAideMemoireWord = (w, wi, trailingSpace = '') => {
      const isFsSilencedW = fsEffectiveSilencedSet.has(wi);
      const fsSilenceClass = isFsSilencedW ? "is-silenced-word is-global-silenced-word" : undefined;
      const fsSilenceProps = isFsSilencedW ? {
        "data-silenced": "true",
        "data-global-silenced": fsSilenceWordsToRevise ? "true" : undefined,
        "data-silence-mode": fsSilenceMode,
      } : {};
      const fsSilenceBadge = isFsSilencedW ? (
        <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
      ) : null;
      const fsSilenceSuffix = isFsSilencedW
        ? (fsSilenceMode === "skip" ? " · 🔇 Sauté pendant la lecture" : " · 🔇 Passé sous silence pendant la lecture")
        : "";

      if (aideMemoireClickMode === 'wordColor') {
        const normKey = normalizeAr(w);
        const directColor = globalWordColors[normKey] || null;
        const matchedType = wordTypeMap.get(normKey) || null;
        const appliedColor = directColor || matchedType?.color || null;
        const activeAccent = activeGlobalWordType?.color || selectedGlobalWordColor;
        return (
          <span
            key={wi}
            className={fsSilenceClass}
            data-ayat-word-index={wi}
            data-testid={`fullscreen-word-color-word-${wi}`}
            data-global-word-type-id={(!directColor && matchedType?.id) || undefined}
            data-global-word-type-name={(!directColor && matchedType?.name) || undefined}
            {...fsSilenceProps}
            title={`${appliedColor
              ? ((!directColor && matchedType)
                ? `Type « ${matchedType.name} »`
                : `Couleur globale appliquée : ${appliedColor}`)
              : (activeGlobalWordType
                ? `Cliquer pour classer dans « ${activeGlobalWordType.name} »`
                : "Cliquer pour colorer toutes les occurrences de ce mot")}${fsSilenceSuffix}`}
            onClick={(e) => handleInlineWordClick(e, wi)}
            style={{
              display: 'inline-block',
              cursor: 'pointer',
              padding: '1px 6px',
              margin: '2px',
              borderRadius: 6,
              transition: 'background-color .15s ease, border-color .15s ease, color .15s ease',
              userSelect: 'none',
              background: appliedColor ? `${appliedColor}28` : `${activeAccent}12`,
              border: appliedColor ? `2px solid ${appliedColor}` : `1px dashed ${activeAccent}`,
              color: appliedColor || 'var(--text2)',
              boxShadow: appliedColor ? `0 0 0 2px ${appliedColor}22` : 'none',
            }}
          >
            {w}
            {fsSilenceBadge}
            {trailingSpace}
          </span>
        );
      }

      if (aideMemoireClickMode === 'highlight') {
        const normW = normalizeAr(w);
        const isHl = ld?.highlight?.trim()?.split(/\s+/).some(hw => normalizeAr(hw) === normW);
        return (
          <span
            key={wi}
            className={fsSilenceClass}
            data-ayat-word-index={wi}
            {...fsSilenceProps}
            title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
            onClick={(e) => handleInlineWordClick(e, wi)}
            style={{
              display: 'inline-block',
              cursor: 'pointer',
              padding: '1px 6px',
              margin: '2px',
              borderRadius: 6,
              transition: 'background-color .15s ease, border-color .15s ease, color .15s ease',
              userSelect: 'none',
              background: isHl ? 'rgba(255,209,102,.25)' : 'transparent',
              border: `1px solid ${isHl ? 'var(--gold)' : 'rgba(255,255,255,0.1)'}`,
              color: isHl ? '#ffd166' : undefined,
              textShadow: isHl ? '0 0 10px rgba(255,209,102,.6)' : 'none',
            }}
          >
            {w}
            {fsSilenceBadge}
            {trailingSpace}
          </span>
        );
      }

      if (aideMemoireClickMode === 'unknown') {
        const isUnk = (ld?.unknownWords || []).includes(wi);
        return (
          <span
            key={wi}
            className={fsSilenceClass}
            data-ayat-word-index={wi}
            {...fsSilenceProps}
            title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
            onClick={(e) => handleInlineWordClick(e, wi)}
            style={{
              display: 'inline-block',
              cursor: 'pointer',
              padding: '1px 6px',
              margin: '2px',
              borderRadius: 6,
              transition: 'background-color .15s ease, border-color .15s ease, color .15s ease',
              userSelect: 'none',
              background: isUnk ? 'rgba(255,126,179,.22)' : 'transparent',
              border: `1px solid ${isUnk ? '#ff7eb3' : 'rgba(255,255,255,0.1)'}`,
              color: isUnk ? '#ff7eb3' : undefined,
              textDecoration: isUnk ? 'underline dotted #ff7eb3' : 'none',
            }}
          >
            {w}
            {fsSilenceBadge}
            {trailingSpace}
          </span>
        );
      }
      return null;
    };

    if (showWordButtons && (isSelecting || !hasPartsInline)) {
      return (
        <div
          className={storeSubmenuAnimEnabled ? "inline-mode-transition" : undefined}
          style={{ cursor: aideMemoireClickMode ? "pointer" : "default", display: "inline" }}
        >
          {ayatWords.map((w, wi) => {
            if (aideMemoireClickMode === 'highlight' || aideMemoireClickMode === 'unknown' || aideMemoireClickMode === 'wordColor') {
              return renderFsInteractiveAideMemoireWord(w, wi, wi < ayatWords.length - 1 ? ' ' : '');
            }


            const inExistingPart = wordsInParts.has(wi);
            const pi             = wordPartMap[wi];
            const isLearnedPart  = pi !== undefined && (ld?.parts || [])[pi]?.learned;
            const isPast         = wi < nextAvail;
            const isStart        = partSelectStep === 'end' && wi === partSelectStart;
            let bg = "transparent", border = "rgba(255,255,255,0.15)", color = "var(--text)", cursor = "pointer";
            const globalWordColor = globalWordColors[normalizeAr(w)] || null;
            if (globalWordColor) { bg = globalWordColor + "24"; border = globalWordColor; color = globalWordColor; }

            if (isPast || inExistingPart) {
              bg = isLearnedPart ? "rgba(76,175,129,.18)" : PART_COLORS[pi % PART_COLORS.length] ?? "rgba(62,184,160,.12)";
              border = isLearnedPart ? "var(--green)" : PART_BORDERS[pi % PART_BORDERS.length] ?? "var(--teal)";
              color = globalWordColor || "var(--text2)";
              cursor = "default";
            } else if (isStart) {
              bg = "rgba(201,168,76,.35)";
              border = "var(--gold2)";
              color = "var(--gold2)";
            } else if (partSelectStep === 'start') {
              bg = "rgba(201,168,76,.08)";
              border = "rgba(201,168,76,.5)";
              color = "var(--gold)";
            } else if (partSelectStep === 'end') {
              bg = "rgba(62,184,160,.08)";
              border = "rgba(62,184,160,.5)";
              color = "var(--teal2)";
            }

            const isFsSilencedW = fsEffectiveSilencedSet.has(wi);
            return (
              <span
                key={wi}
                className={isFsSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                data-ayat-word-index={wi}
                data-silenced={isFsSilencedW ? "true" : undefined}
                data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
                onClick={(e) => handleInlineWordClick(e, wi)}
                style={{
                  display: "inline-block",
                  margin: "3px 4px",
                  padding: "2px 8px",
                  borderRadius: 6,
                  border: `1px solid ${border}`,
                  background: bg,
                  color,
                  cursor,
                  transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                  fontFamily: "'Amiri Quran',serif",
                }}
              >
                {w}
                {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
              </span>
            );
          })}
        </div>
      );
    }

    if (showPartColors) {
      const segments = fullscreenPartSegments;

      return (
        <div className={storeSubmenuAnimEnabled ? "inline-mode-transition" : undefined} style={{ display: "inline" }}>
          {segments.map((seg, si) => {
            const pi            = seg.pi;
            const hasPart       = pi !== undefined;
            const part          = hasPart ? (ld?.parts || [])[pi] : null;
            const isLearnedPart = part?.learned;
            const isPartPlaying = hasPart && playingPart?.ayatNum === currentAyatNum && playingPart?.partId === part?.id;
            const canPlay       = hasPart && (!!timestamps?.words || !!onPlayPartInline);
            const segBg         = hasPart
              ? (isPartPlaying ? "rgba(62,184,160,.3)" : isLearnedPart ? "rgba(76,175,129,.18)" : PART_COLORS[pi % PART_COLORS.length])
              : "transparent";
            const segBorder     = hasPart
              ? `1px solid ${isPartPlaying ? "var(--teal2)" : isLearnedPart ? "var(--green)" : PART_BORDERS[pi % PART_BORDERS.length]}`
              : "none";

            return (
              <span
                key={si}
                data-testid={part ? "fullscreen-part-" + part.id : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  if (fsPartDeleteMode && part) {
                    handleDeleteFsPart(part);
                    return;
                  }
                  if (partGroupSelectionId && part) {
                    setLData?.(selectedSurah.number, currentAyatNum, d => ({
                      ...d,
                      parts: (d.parts || []).map(p => p.id === part.id ? { ...p, groupId: partGroupSelectionId } : p),
                    }));
                    return;
                  }
                  if (hasAnyInteractiveAideMemoire) return;
                  if (canPlay && part) onPlayPartInline?.(part, false);
                }}
                title={fsPartDeleteMode && part
                  ? "Cliquer pour supprimer cette partie"
                  : (partGroupSelectionId
                    ? (part ? (part.groupId === partGroupSelectionId ? "Déjà dans ce bloc" : "Ajouter cette partie au bloc") : "Aucune partie")
                    : (hasAnyInteractiveAideMemoire ? undefined : (canPlay ? (isPartPlaying ? "Arrêter" : "Écouter cette partie") : undefined)))}
                style={{
                  display: "inline-block",
                  background: fsPartDeleteMode && part ? "rgba(224,90,90,0.16)" : (partGroupSelectionId && part ? "rgba(201,168,76,.12)" : segBg),
                  border: fsPartDeleteMode && part ? "2px dashed #e05a5a" : (partGroupSelectionId && part ? "2px dashed var(--gold2)" : segBorder),
                  borderRadius: 8,
                  padding: "2px 8px",
                  margin: "3px 4px",
                  cursor: (fsPartDeleteMode || partGroupSelectionId) && part ? "pointer" : (hasAnyInteractiveAideMemoire ? "pointer" : (canPlay ? "pointer" : "default")),
                  outline: partGroupSelectionId && part?.groupId === partGroupSelectionId ? "2px solid rgba(201,168,76,.35)" : "none",
                  transition: "background .12s, border-color .12s",
                  boxShadow: isPartPlaying ? "0 0 14px rgba(62,184,160,0.4)" : "none",
                }}
              >
                {seg.words.map(({ w, wi }, wii) => {
                  if (hasInteractiveAideMemoire && !partGroupSelectionId) {
                    return renderFsInteractiveAideMemoireWord(w, wi, wii < seg.words.length - 1 ? ' ' : '');
                  }
                  if (isWordColorClickMode && !partGroupSelectionId) {
                    return renderFsInteractiveAideMemoireWord(w, wi, wii < seg.words.length - 1 ? ' ' : '');
                  }
                  const isUnk     = unknownWordSet.has(wi);
                  const isHl      = highlightWordSet.has(wi);
                  const isRevW    = revWordSet === 'all' || (revWordSet && revWordSet.has(wi));
                  const wRevChars = isRevW ? revChars[wi] : null;
                  const globalWordColor = globalWordColors[normalizeAr(w)] || null;
                  const phraseMatch = phraseWordMap?.get(wi) || null;
                  const rootHighlight = resolveWordRootHighlight({ word: w, rootMap: rootHighlightMap, getRoot: arabicRoot });
                  const resolvedStyle = resolveGlobalWordStyle({
                    word: w,
                    wbwWord: Array.isArray(wbwWords) ? wbwWords[wi] : wbwWords?.[wi],
                    globalWordColors,
                    globalWordStyles,
                    globalWordRules,
                    globalWordTypes,
                    wordTypeMap,
                    phraseMatch,
                    rootHighlight,
                    normalizeWord: normalizeAr,
                    getRoot: arabicRoot,
                  });
                  const accentColor = resolvedStyle?.color || null;
                  const revealKey = `${selectedSurah?.number || 0}:${ayat?.numberInSurah || 0}:${wi}`;
                  const isRevealed = Boolean(revealedGlobalWords[revealKey]);
                  const visual = buildGlobalWordVisualStyle(resolvedStyle, {
                    isUnk,
                    isHl,
                    isRevW,
                    hasRevChars: Boolean(wRevChars?.length),
                    isRevealed,
                  });
                  const baseTitleText = !isRevW && resolvedStyle?.hideMode && resolvedStyle.hideMode !== "none" && !isRevealed
                    ? `${resolvedStyle.label ? `${resolvedStyle.label} — ` : ""}Cliquer pour révéler`
                    : (!isRevW && resolvedStyle?.label ? resolvedStyle.label : undefined);
                  const isFsSilencedW = fsEffectiveSilencedSet.has(wi);
                  const titleText = isFsSilencedW
                    ? `${baseTitleText ? `${baseTitleText} · ` : ""}🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}`
                    : baseTitleText;

                  return (
                    <React.Fragment key={wii}>
                      <span
                        className={isFsSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                        data-ayat-word-index={wi}
                        data-silenced={isFsSilencedW ? "true" : undefined}
                        data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                        data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                        data-global-word-color={globalWordColor || undefined}
                        data-global-word-type-id={resolvedStyle?.typeId || undefined}
                        data-global-word-type-name={resolvedStyle?.typeName || undefined}
                        data-global-phrase-id={resolvedStyle?.phraseId || undefined}
                        data-global-rule-id={resolvedStyle?.ruleId || undefined}
                        data-shared-root={resolvedStyle?.sharedRoot || undefined}
                        data-shared-root-count={resolvedStyle?.sharedRootCount || undefined}
                        data-global-hide-mode={visual.hideMode !== "none" ? visual.hideMode : undefined}
                        title={titleText}
                        onClick={resolvedStyle?.hideMode && resolvedStyle.hideMode !== "none" ? (e) => {
                          e.stopPropagation();
                          setRevealedGlobalWords(prev => ({ ...prev, [revealKey]: !prev[revealKey] }));
                        } : undefined}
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
                          display: visual.display,
                          cursor: visual.cursor,
                        }}
                      >
                        {!isUnk && !isHl && resolvedStyle?.icon ? `${resolvedStyle.icon} ` : ""}
                        {visual.isMasked
                          ? "•••"
                          : (anyTajweedActive && (effectiveTajweed.priority || (!isUnk && !isHl && !accentColor))
                            ? (() => { const arr2 = [...w]; return arr2.map((ch, ci) => renderTajweedChar(ch, ci, arr2, wi)); })()
                            : w)}
                        {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
                      </span>
                      {wii < seg.words.length - 1 ? " " : ""}
                    </React.Fragment>
                  );
                })}
              </span>
            );
          })}
        </div>
      );
    }

    const hlIndices = highlightWordSet;
    const unkIndices = unknownWordSet;
    const hasRevise = !!reviseData;
    const hasAnnotations = (ld?.highlight?.trim() && hlIndices.size > 0) || unkIndices.size > 0 || hasRevise;

    if (hasAnnotations) {
      return (
        <div style={{ display: "inline" }}>
          {ayatWords.map((w, wi) => {
            const hit = hlIndices.has(wi);
            const unk = unkIndices.has(wi);
            const isRevWord = revWordSet === 'all' || (revWordSet && revWordSet.has(wi));
            const wordChars = isRevWord ? revChars[wi] : null;
            const isFsSilencedW = fsEffectiveSilencedSet.has(wi);

            const baseStyle = {
              color: unk ? '#ff7eb3' : hit ? '#ffd166' : isRevWord ? 'var(--gold2)' : undefined,
              textShadow: unk ? '0 0 8px rgba(255,126,179,.5)' : hit ? '0 0 8px rgba(255,209,102,.6)' : 'none',
              background: unk ? 'rgba(255,126,179,.14)' : hit ? 'rgba(255,209,102,.15)' : isRevWord && !wordChars?.length ? 'rgba(201,168,76,.15)' : 'transparent',
              textDecoration: unk ? 'underline dotted #ff7eb3' : isRevWord && !wordChars?.length ? 'underline wavy var(--gold)' : 'none',
              borderRadius: (hit || unk || isRevWord) ? 4 : 0,
              padding: (hit || unk || isRevWord) ? '0 3px' : 0,
              border: isRevWord && !wordChars?.length ? '1px solid rgba(201,168,76,.4)' : 'none',
              display: 'inline',
            };

            if (isRevWord && wordChars?.length) {
              return (
                <React.Fragment key={wi}>
                  <span
                    className={isFsSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                    data-ayat-word-index={wi}
                    data-silenced={isFsSilencedW ? "true" : undefined}
                    data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                    data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                    title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
                    style={{
                      display: 'inline',
                      padding: '0 3px',
                      background: 'rgba(91,200,245,.15)',
                      borderBottom: '2px solid #5bc8f5',
                      borderRadius: 4,
                      color: '#5bc8f5',
                      textShadow: '0 0 6px rgba(91,200,245,.5)',
                      position: 'relative',
                    }}
                  >
                    {w}
                    <sup style={{ fontSize: '0.45em', color: '#5bc8f5', marginRight: 2, verticalAlign: 'super', fontWeight: 700 }}>
                      {wordChars.length}
                    </sup>
                    {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
                  </span>
                  {wi < ayatWords.length - 1 ? ' ' : ''}
                </React.Fragment>
              );
            }

            return (
              <React.Fragment key={wi}>
                <span
                  className={isFsSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                  data-ayat-word-index={wi}
                  data-silenced={isFsSilencedW ? "true" : undefined}
                  data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                  data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                  title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
                  style={baseStyle}
                >
                  {anyTajweedActive && (effectiveTajweed.priority || (!hit && !unk))
                    ? (() => { const arr2 = [...w]; return arr2.map((ch, ci) => renderTajweedChar(ch, ci, arr2, wi)); })()
                    : w}
                  {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
                </span>
                {wi < ayatWords.length - 1 ? ' ' : ''}
              </React.Fragment>
            );
          })}
        </div>
      );
    }

    if (timestamps && enableTimestamps) {
      return (
        <ArabicHighlighted
          text={ayat.text}
          timestamps={timestamps}
          currentMs={-1}
          silencedWordIndices={fsHighlightedSilence.combinedIndices}
          silenceMode={fsSilenceMode}
          isGlobalSilence={Boolean(fsSilenceWordsToRevise)}
          showQalqala={effectiveTajweed.showQalqala}
          showMadd={effectiveTajweed.showMadd}
          showIzhar={effectiveTajweed.showIzhar}
          showIdgham={effectiveTajweed.showIdgham}
          showIkhfa={effectiveTajweed.showIkhfa}
          showIqlab={effectiveTajweed.showIqlab}
          showGhunnah={effectiveTajweed.showGhunnah}
          showShadda={effectiveTajweed.showShadda}
          showTajweedTone={effectiveTajweed.showTajweedTone}
          palette={effectiveTajweed.palette}
          customColors={effectiveTajweed.customColors}
          colors={effectiveTajweed.colors}
          tajweedColorsEnabled={effectiveTajweed.enabled}
          wrapWordsWithIndex
        />
      );
    }

    if (anyTajweedActive) {
      return (
        <>
          {ayatWords.map((w, wi) => {
            const arr2 = [...w];
            const isFsSilencedW = fsEffectiveSilencedSet.has(wi);
            return (
              <React.Fragment key={wi}>
                <span
                  data-ayat-word-index={wi}
                  className={isFsSilencedW ? "is-silenced-word is-global-silenced-word ayat-word-silenced" : undefined}
                  data-silenced={isFsSilencedW ? "true" : undefined}
                  data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                  data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                  title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
                >
                  {arr2.map((ch, ci) => renderTajweedChar(ch, ci, arr2, wi))}
                  {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
                </span>
                {wi < ayatWords.length - 1 ? " " : ""}
              </React.Fragment>
            );
          })}
        </>
      );
    }

    return (
      <>
        {ayatWords.map((w, wi) => {
          const isFsSilencedW = fsEffectiveSilencedSet.has(wi);
          return (
            <React.Fragment key={wi}>
              <span
                data-ayat-word-index={wi}
                className={isFsSilencedW ? "is-silenced-word is-global-silenced-word ayat-word-silenced" : undefined}
                data-silenced={isFsSilencedW ? "true" : undefined}
                data-global-silenced={isFsSilencedW && fsSilenceWordsToRevise ? "true" : undefined}
                data-silence-mode={isFsSilencedW ? fsSilenceMode : undefined}
                title={isFsSilencedW ? `🔇 ${fsSilenceMode === "skip" ? "Sauté pendant la lecture" : "Passé sous silence pendant la lecture"}` : undefined}
              >
                {w}
                {isFsSilencedW && <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>}
              </span>
              {wi < ayatWords.length - 1 ? " " : ""}
            </React.Fragment>
          );
        })}
      </>
    );
  };

  // Adjust display font size: low-vision & child modes get prominent readable typography up to 72px
  const effectiveFontSize = isLowVision
    ? Math.min(MAX_AYAT_FONT_SIZE, Math.max(fontSize, isMobile ? 42 : 52))
    : isChild
      ? Math.max(fontSize, isMobile ? 36 : 42)
      : (isMobile ? Math.min(fontSize, 56) : fontSize);

  const modalBackground = isLowVision
    ? "#020306"
    : isChild
      ? "radial-gradient(ellipse at 50% 20%, #222a3d 0%, #161b28 60%, #0f131d 100%)"
      : "radial-gradient(ellipse at center, #131724 0%, #0a0d14 70%, #06080e 100%)";

  return (
    <div
      ref={fsModalRef}
      id="ayat-fullscreen-modal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2500,
        background: shouldPlayEnterFlip ? "transparent" : modalBackground,
        color: isLowVision ? "#ffffff" : "var(--text)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        animation: (isLowVision || shouldPlayEnterFlip) ? "none" : "fadeIn .2s ease-out",
        userSelect: "text",
      }}
    >
      <div
        className="fs-backdrop"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          background: modalBackground,
        }}
      />
      {/* ── Top Header Bar ────────────────────────────────────────────── */}
      <EditableUiSlot elementId="fsHeader" inline={false} className="ui-edit-header-container">
        <header
          className="fs-header"
          style={{
            display: "flex",
            flexDirection: "column",
            padding: isMobile ? "max(env(safe-area-inset-top, 0px), 6px) 10px 8px" : "10px 16px",
            borderBottom: "1px solid rgba(201,168,76,0.18)",
            background: "rgba(12,15,22,0.95)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            zIndex: 20,
            flexShrink: 0,
            gap: isMobile ? 6 : 8,
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          {/* ROW 1: Return to Normal Mode + Surah Info + Quick Controls */}
          <div
            className="fs-header-row-1"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              gap: 6,
              flexShrink: 0,
            }}
          >
            {/* Left: Prominent Back to Normal Mode Button */}
            <EditableUiSlot elementId="fsHeaderReturn" inline={true}>
              <button
                id="btn-fs-return-normal"
                onClick={onExitToNormalMode || onClose}
                title={
                  isPriorityListLabels
                    ? "Passer à la liste des versets (Échap)"
                    : "Revenir au mode normal du Coran (Échap)"
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: isMobile ? "5px 10px" : "6px 12px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid rgba(201,168,76,0.55)",
                  background: "linear-gradient(135deg, rgba(201,168,76,0.22) 0%, rgba(201,168,76,0.08) 100%)",
                  color: "var(--gold2)",
                  fontFamily: "'Cinzel',serif",
                  fontSize: isMobile ? 11 : 11,
                  fontWeight: 700,
                  letterSpacing: 0.6,
                  cursor: "pointer",
                  flexShrink: 0,
                  minHeight: isMobile ? 34 : 32,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                  transition: "all .15s ease",
                }}
              >
                <span style={{ fontSize: 13, lineHeight: 1 }}>←</span>
                <span>
                  {isPriorityListLabels
                    ? (isMobile ? "Liste" : "LISTE AYATS")
                    : (isMobile ? "Normal" : "MODE NORMAL")}
                </span>
              </button>
            </EditableUiSlot>

            {/* Center: Surah Title Badge */}
            <EditableUiSlot elementId="fsHeaderTitle" inline={true} className="ui-edit-fs-title-slot">
              <div
                className="fs-header-title-badge"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  background: "rgba(201,168,76,0.1)",
                  border: "1px solid rgba(201,168,76,0.28)",
                  padding: "4px 8px",
                  borderRadius: "var(--radius-sm)",
                  minWidth: 0,
                  flex: "1 1 auto",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                <span style={{ fontSize: 11, color: "var(--gold)", flexShrink: 0 }}>⛶</span>
                <span
                  style={{
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 700,
                    fontSize: isMobile ? 10.5 : 11.5,
                    letterSpacing: 0.8,
                    color: "var(--gold2)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {isChild ? `🌟 ${selectedSurah.name} · ${selectedSurah.englishName}` : `${selectedSurah.number}. ${selectedSurah.englishName}`}
                </span>
                <span
                  style={{
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 700,
                    fontSize: isMobile ? 9.5 : 10.5,
                    color: "#ffd166",
                    flexShrink: 0,
                  }}
                >
                  {isChild ? ` · Verset ${currentAyatNum}/${totalAyats}` : ` · V.${currentAyatNum}`}
                </span>
              </div>
            </EditableUiSlot>

            {/* Right Action Buttons (close button kept outside EditableUiSlot so user is never trapped) */}
            <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
              <EditableUiSlot elementId="fsHeaderActions" inline={true}>
                <div style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
                  {typeof onOpenBook3D === "function" && (
                    <button
                      id="btn-fs-open-book3d"
                      type="button"
                      onClick={onOpenBook3D}
                      title="Revenir au Saint Coran 3D (Priorité 1)"
                      aria-label="Ouvrir le Coran 3D"
                      style={{
                        height: isMobile ? 34 : 32,
                        padding: "0 8px",
                        borderRadius: 6,
                        border: "1px solid rgba(212,175,55,0.45)",
                        background: "rgba(212,175,55,0.14)",
                        color: "var(--gold2)",
                        fontSize: 11,
                        fontFamily: "'Cinzel',serif",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      <span>🧊</span>
                      <span className="hide-mobile">3D</span>
                    </button>
                  )}
                  {/* Per-ayat Priority Tajweed Toggle Button */}
                  <EditableUiSlot elementId="ayatInlineTajweedToggle" inline={true}>
                    <button
                      id="btn-fs-header-tajweed-mode"
                      type="button"
                      data-testid="fullscreen-inline-tajweed-toggle"
                      aria-label={isAyatTajweedModeHere
                        ? "Désactiver le mode Tajwid prioritaire sur ce verset"
                        : "Activer le mode Tajwid prioritaire sur ce verset uniquement"}
                      aria-pressed={isAyatTajweedModeHere}
                      onClick={toggleAyatTajweedMode}
                      title={isAyatTajweedModeHere
                        ? "Quitter le mode Tajwid sur ce verset"
                        : (storeTajweedMode
                          ? "Mode Tajwid global actif — activer/mémoriser aussi sur ce verset"
                          : "Activer le mode Tajwid sur ce verset uniquement : colore les lettres selon les règles (prioritaire sur les autres couleurs)")}
                      style={{
                        height: isMobile ? 34 : 32,
                        minWidth: 32,
                        padding: "0 8px",
                        borderRadius: 6,
                        fontFamily: "'Amiri Quran',serif",
                        fontSize: 15,
                        fontWeight: 700,
                        border: `1px solid ${isAyatTajweedModeHere ? "rgba(56,189,248,0.85)" : (storeTajweedMode ? "rgba(56,189,248,0.4)" : "rgba(255,255,255,0.15)")}`,
                        background: isAyatTajweedModeHere ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.05)",
                        color: isAyatTajweedModeHere ? "#38bdf8" : (storeTajweedMode ? "rgba(56,189,248,0.75)" : "var(--text2)"),
                        boxShadow: isAyatTajweedModeHere ? "0 0 8px rgba(56,189,248,0.28)" : "none",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <span aria-hidden="true">ت</span>
                    </button>
                  </EditableUiSlot>
                  {/* Tajweed Toggle Button */}
                  <button
                    id={isMobile ? "btn-fs-mobile-tajweed" : "btn-fs-tajweed"}
                    onClick={() => setShowTajweedBar((v) => !v)}
                    title="Options Tajweed (Graves/Aiguës, Qalqala, Madd, Idh-har, Idgham)"
                    style={{
                      height: isMobile ? 34 : 32,
                      padding: "0 8px",
                      borderRadius: 6,
                      border: `1px solid ${anyTajweedActive ? "var(--gold)" : "rgba(255,255,255,0.15)"}`,
                      background: anyTajweedActive ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.05)",
                      color: anyTajweedActive ? "var(--gold2)" : "var(--text2)",
                      fontSize: 11,
                      fontFamily: "'Cinzel',serif",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      flexShrink: 0,
                    }}
                  >
                    <span>🎨</span>
                    <span className="hide-mobile">TAJWEED</span>
                    {activeTajweedCount > 0 && <span style={{ fontSize: 10, fontWeight: 700 }}>{activeTajweedCount}</span>}
                  </button>

                  {/* Quick Settings Gear (Mobile) */}
                  {isMobile && (
                    <button
                      id="btn-fs-mobile-settings"
                      onClick={() => setShowQuickSettings((v) => !v)}
                      title="Options d'affichage et mode normal"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 6,
                        border: `1px solid ${showQuickSettings ? "var(--gold)" : "rgba(255,255,255,0.15)"}`,
                        background: showQuickSettings ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.05)",
                        color: showQuickSettings ? "var(--gold2)" : "var(--text2)",
                        fontSize: 14,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      ⚙
                    </button>
                  )}
                </div>
              </EditableUiSlot>

              {/* Close / Return Button */}
              <button
                id={isMobile ? "btn-fs-mobile-close" : "btn-fs-close"}
                onClick={onClose}
                title="Fermer la vue agrandie (Échap)"
                style={{
                  width: isMobile ? 34 : 32,
                  height: isMobile ? 34 : 32,
                  borderRadius: 6,
                  border: "1px solid rgba(224,90,90,0.45)",
                  background: "rgba(224,90,90,0.18)",
                  color: "#ff8282",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* ROW 2: Ayat Stepper + Reciter Selector + Desktop Options */}
          <div
            className="fs-header-row-2"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              gap: 6,
              flexWrap: isMobile ? "nowrap" : "wrap",
            }}
          >
            {/* Ayat Stepper with Direct Select */}
            <EditableUiSlot elementId="fsHeaderStepper" inline={true} className="ui-edit-fs-stepper-slot">
              <div style={{ display: "flex", alignItems: "center", gap: 3, minWidth: 0, flex: "1 1 auto" }}>
                <button
                  id="btn-fs-prev-ayat"
                  disabled={!hasPrev}
                  onClick={() => onSelectAyat?.(currentAyatNum - 1)}
                  title="Verset précédent (Flèche gauche)"
                  style={{
                    background: hasPrev ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.03)",
                    border: `1px solid ${hasPrev ? "rgba(201,168,76,0.35)" : "rgba(255,255,255,0.06)"}`,
                    color: hasPrev ? "var(--gold2)" : "rgba(255,255,255,0.2)",
                    borderRadius: 4,
                    padding: isMobile ? "5px 8px" : "4px 8px",
                    cursor: hasPrev ? "pointer" : "default",
                    fontSize: 11,
                    transition: "all .15s",
                    minWidth: 28,
                    minHeight: 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  ◀
                </button>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    background: "rgba(201,168,76,0.12)",
                    border: "1px solid rgba(201,168,76,0.35)",
                    borderRadius: "var(--radius-sm)",
                    padding: "2px 6px",
                    minWidth: 0,
                  }}
                >
                  <select
                    id="select-fs-ayat-num"
                    value={currentAyatNum}
                    onChange={(e) => onSelectAyat?.(Number(e.target.value))}
                    style={{
                      background: "#0d1017",
                      border: "1px solid rgba(201,168,76,0.5)",
                      color: "#ffd166",
                      borderRadius: 4,
                      padding: "2px 4px",
                      fontSize: 11,
                      fontFamily: "'Cinzel',serif",
                      fontWeight: 700,
                      cursor: "pointer",
                      outline: "none",
                      maxWidth: isMobile ? 86 : 110,
                    }}
                    title="Sélectionner directement le numéro de verset"
                  >
                    {Array.from({ length: totalAyats }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num} style={{ background: "#10141e", color: "#f8f5ed" }}>
                        V.{num} ﴾{toArabicDigits(num)}﴿
                      </option>
                    ))}
                  </select>
                  <span style={{ fontSize: 9, fontFamily: "'Cinzel',serif", color: "var(--text3)", flexShrink: 0 }}>
                    / {totalAyats}
                  </span>
                  {ayat.page != null && (
                    <span
                      style={{
                        fontSize: 8.5,
                        fontFamily: "'Cinzel',serif",
                        color: "#c878ff",
                        fontWeight: 700,
                        padding: "1px 5px",
                        borderRadius: 4,
                        background: "rgba(200,120,255,.14)",
                        border: "1px solid rgba(200,120,255,.35)",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                      title={`Mushaf : Page ${ayat.page}`}
                    >
                      P.{ayat.page}
                    </span>
                  )}
                  {(() => {
                    const qNum = ayat.hizbQuarter ?? getQuarterHizbForSurahAyah(selectedSurah?.number, currentAyatNum);
                    const qMeta = qNum ? getQuarterFractionMeta(qNum) : null;
                    if (!qMeta) return null;
                    return (
                      <span
                        className="hide-mobile"
                        style={{
                          fontSize: 8.5,
                          fontFamily: "'Cinzel',serif",
                          color: "#38bdf8",
                          fontWeight: 700,
                          padding: "1px 5px",
                          borderRadius: 4,
                          background: "rgba(56,189,248,.14)",
                          border: "1px solid rgba(56,189,248,.35)",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                        title={qMeta.fullLabel}
                      >
                        {qMeta.shortLabel}
                      </span>
                    );
                  })()}
                  {(() => {
                    const rec = getStudyRecencyInfo(ld);
                    return (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: 8.5,
                          fontFamily: "'Cinzel',serif",
                          color: rec.textColor,
                          fontWeight: 700,
                          padding: "1px 6px",
                          borderRadius: 4,
                          background: rec.rgbaBg,
                          border: `1px solid ${rec.rgbaBorder}`,
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                          fontVariantNumeric: "tabular-nums",
                        }}
                        title={rec.tooltip}
                      >
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: rec.hex, flexShrink: 0 }} />
                        <span>{rec.shortLabel}</span>
                      </span>
                    );
                  })()}
                </div>

                <button
                  id="btn-fs-next-ayat"
                  disabled={!hasNext}
                  onClick={() => onSelectAyat?.(currentAyatNum + 1)}
                  title="Verset suivant (Flèche droite)"
                  style={{
                    background: hasNext ? "rgba(201,168,76,0.15)" : "rgba(255,255,255,0.03)",
                    border: `1px solid ${hasNext ? "rgba(201,168,76,0.35)" : "rgba(255,255,255,0.06)"}`,
                    color: hasNext ? "var(--gold2)" : "rgba(255,255,255,0.2)",
                    borderRadius: 4,
                    padding: isMobile ? "5px 8px" : "4px 8px",
                    cursor: hasNext ? "pointer" : "default",
                    fontSize: 11,
                    transition: "all .15s",
                    minWidth: 28,
                    minHeight: 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  ▶
                </button>
              </div>
            </EditableUiSlot>

            {/* Reciter Selector Button */}
            <EditableUiSlot elementId="fsHeaderReciter" inline={true}>
              <button
                id="btn-fs-reciter"
                onClick={() => {
                  setReciterSearch("");
                  setShowReciterModal(true);
                }}
                title="Changer de récitateur"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(201,168,76,0.35)",
                  borderRadius: "var(--radius-sm)",
                  padding: "4px 8px",
                  color: "var(--gold2)",
                  fontSize: 10,
                  fontFamily: "'Cinzel',serif",
                  letterSpacing: 0.5,
                  cursor: "pointer",
                  transition: "all .15s",
                  maxWidth: isMobile ? 150 : 160,
                  flexShrink: 0,
                }}
              >
                <span>{activeReciterObj?.flag || "🎙️"}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {activeReciterObj?.label || reciterName || recitatorId || "Récitateur"}
                </span>
                <span style={{ fontSize: 8, opacity: 0.7 }}>▼</span>
              </button>
            </EditableUiSlot>

            {/* Desktop-only Quick Controls */}
            <EditableUiSlot elementId="fsHeaderQuickOpts" inline={true} className="hide-mobile">
              <div className="hide-mobile" style={{ alignItems: "center", gap: 6 }}>
                {/* Font Size Adjusters */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    background: "rgba(255,255,255,0.05)",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    padding: "2px",
                  }}
                >
                  <button
                    id="btn-fs-font-minus"
                    onClick={() => updateFontSize(-3)}
                    title="Diminuer la police"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--text2)",
                      width: 26,
                      height: 24,
                      cursor: "pointer",
                      fontSize: 12,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    A-
                  </button>
                  <span style={{ fontSize: 10, color: "var(--text3)", padding: "0 4px", fontFamily: "monospace" }}>
                    {fontSize}
                  </span>
                  <button
                    id="btn-fs-font-plus"
                    onClick={() => updateFontSize(3)}
                    title="Agrandir la police"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "var(--text2)",
                      width: 26,
                      height: 24,
                      cursor: "pointer",
                      fontSize: 12,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    A+
                  </button>
                </div>

                {/* Toggle Translation Button */}
                {translationText && (
                  <button
                    id="btn-fs-toggle-trans"
                    onClick={() => setShowTranslation((v) => !v)}
                    title={showTranslation ? "Masquer la traduction" : "Afficher la traduction"}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "var(--radius-sm)",
                      border: `1px solid ${showTranslation ? "rgba(91,200,245,0.4)" : "rgba(255,255,255,0.1)"}`,
                      background: showTranslation ? "rgba(91,200,245,0.12)" : "rgba(255,255,255,0.03)",
                      color: showTranslation ? "var(--teal2)" : "var(--text3)",
                      fontSize: 10,
                      fontFamily: "'Cinzel',serif",
                      cursor: "pointer",
                      letterSpacing: 0.5,
                    }}
                  >
                    TRAD {showTranslation ? "ON" : "OFF"}
                  </button>
                )}

                {/* Auto Open Fullscreen Preference */}
                {onToggleFullScreenOption && (
                  <button
                    id="btn-fs-toggle-auto-open"
                    onClick={onToggleFullScreenOption}
                    title="Ouvrir automatiquement en grand au clic sur un verset"
                    style={{
                      padding: "4px 8px",
                      borderRadius: "var(--radius-sm)",
                      border: `1px solid ${fullScreenOption ? "var(--gold)" : "rgba(255,255,255,0.1)"}`,
                      background: fullScreenOption ? "rgba(201,168,76,0.15)" : "transparent",
                      color: fullScreenOption ? "var(--gold2)" : "var(--text3)",
                      fontSize: 10,
                      fontFamily: "'Cinzel',serif",
                      cursor: "pointer",
                    }}
                  >
                    AUTO {fullScreenOption ? "✓" : "○"}
                  </button>
                )}

                {/* Inline Icons Position Selector */}
                {onChangeInlineIconsPosition && (
                  <EditableUiSlot elementId="inlineIconsPositionControl" inline={true}>
                    <div
                      data-testid="fs-header-inline-icons-position"
                      role="group"
                      aria-label="Position des icônes inline"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        background: "rgba(255,255,255,0.04)",
                        borderRadius: "var(--radius-sm)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        padding: 2,
                        gap: 2,
                      }}
                    >
                      {[
                        { value: "left", icon: "⬅", title: "Icônes inline à gauche" },
                        { value: "center", icon: "⌖", title: "Icônes inline au centre" },
                        { value: "right", icon: "➡", title: "Icônes inline à droite" },
                      ].map((opt) => {
                        const active = inlineIconsPosition === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            data-testid={`fs-header-inline-icons-position-${opt.value}`}
                            aria-pressed={active}
                            title={opt.title}
                            onClick={() => onChangeInlineIconsPosition(opt.value)}
                            style={{
                              background: active ? "rgba(201,168,76,0.22)" : "transparent",
                              border: active ? "1px solid rgba(201,168,76,0.65)" : "1px solid transparent",
                              borderRadius: 4,
                              color: active ? "var(--gold2)" : "var(--text3)",
                              fontSize: 10,
                              minWidth: 22,
                              height: 22,
                              padding: "0 4px",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {opt.icon}
                          </button>
                        );
                      })}
                    </div>
                  </EditableUiSlot>
                )}

                {/* Browser Fullscreen Trigger */}
                <button
                  id="btn-fs-native"
                  onClick={toggleNativeFullscreen}
                  title={isNativeFs ? "Quitter le plein écran (F)" : "Plein écran navigateur (F)"}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(255,255,255,0.03)",
                    color: "var(--text2)",
                    fontSize: 12,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {isNativeFs ? "⤓" : "⛶"}
                </button>
              </div>
            </EditableUiSlot>
          </div>
        </header>
      </EditableUiSlot>

      {/* ── Mobile Quick Settings Popover Modal ──────────────────────── */}
      {showQuickSettings && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3400,
            background: "rgba(0,0,0,0.65)",
            backdropFilter: "blur(6px)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            padding: 10,
          }}
          onClick={() => setShowQuickSettings(false)}
        >
          <div
            style={{
              background: "#10141f",
              border: "1px solid rgba(201,168,76,0.35)",
              borderRadius: "16px 16px 12px 12px",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              boxShadow: "0 -10px 30px rgba(0,0,0,0.8)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontFamily: "'Cinzel',serif", fontSize: 12, fontWeight: 700, letterSpacing: 1.2, color: "var(--gold2)" }}>
                ⚙ OPTIONS D'AFFICHAGE & NAVIGATION
              </span>
              <button
                onClick={() => setShowQuickSettings(false)}
                style={{ background: "transparent", border: "none", color: "var(--text2)", fontSize: 18, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {/* Action Directe: Retour au Mode Normal */}
            <button
              id="btn-fs-settings-exit-normal"
              onClick={() => {
                setShowQuickSettings(false);
                if (onExitToNormalMode) onExitToNormalMode();
                else onClose();
              }}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "10px 14px",
                borderRadius: 8,
                border: "1px solid rgba(201,168,76,0.65)",
                background: "linear-gradient(135deg, rgba(201,168,76,0.25) 0%, rgba(201,168,76,0.08) 100%)",
                color: "var(--gold2)",
                fontFamily: "'Cinzel',serif",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: 1,
                cursor: "pointer",
                width: "100%",
                boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
              }}
            >
              <span>←</span>
              <span>RETOURNER AU MODE DE LECTURE NORMAL</span>
            </button>

            {/* Font Size Row */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <span style={{ fontSize: 12, color: "var(--text)" }}>Taille du texte arabe</span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  onClick={() => updateFontSize(-3)}
                  style={{ width: 34, height: 32, borderRadius: 6, border: "1px solid var(--border)", background: "rgba(255,255,255,0.05)", color: "var(--text)", fontSize: 13, cursor: "pointer" }}
                >
                  A-
                </button>
                <span style={{ fontFamily: "monospace", fontSize: 12, minWidth: 26, textAlign: "center", color: "var(--gold2)" }}>
                  {fontSize}px
                </span>
                <button
                  onClick={() => updateFontSize(3)}
                  style={{ width: 34, height: 32, borderRadius: 6, border: "1px solid var(--border)", background: "rgba(255,255,255,0.05)", color: "var(--text)", fontSize: 13, cursor: "pointer" }}
                >
                  A+
                </button>
              </div>
            </div>

            {/* Toggle Translation */}
            {translationText && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ fontSize: 12, color: "var(--text)" }}>Afficher la traduction</span>
                <button
                  onClick={() => setShowTranslation((v) => !v)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 16,
                    border: `1px solid ${showTranslation ? "var(--teal)" : "rgba(255,255,255,0.15)"}`,
                    background: showTranslation ? "rgba(62,184,160,0.2)" : "rgba(255,255,255,0.04)",
                    color: showTranslation ? "var(--teal2)" : "var(--text3)",
                    fontSize: 11,
                    fontFamily: "'Cinzel',serif",
                    cursor: "pointer",
                  }}
                >
                  {showTranslation ? "ACTIVÉ ✓" : "DÉSACTIVÉ"}
                </button>
              </div>
            )}

            {/* Auto Open Fullscreen */}
            {onToggleFullScreenOption && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <span style={{ fontSize: 12, color: "var(--text)" }}>Ouvrir en grand au clic</span>
                <button
                  onClick={onToggleFullScreenOption}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 16,
                    border: `1px solid ${fullScreenOption ? "var(--gold)" : "rgba(255,255,255,0.15)"}`,
                    background: fullScreenOption ? "rgba(201,168,76,0.2)" : "rgba(255,255,255,0.04)",
                    color: fullScreenOption ? "var(--gold2)" : "var(--text3)",
                    fontSize: 11,
                    fontFamily: "'Cinzel',serif",
                    cursor: "pointer",
                  }}
                >
                  {fullScreenOption ? "ACTIVÉ ✓" : "DÉSACTIVÉ"}
                </button>
              </div>
            )}

            {/* Inline Icons Placement */}
            {onChangeInlineIconsPosition && (
              <EditableUiSlot elementId="inlineIconsPositionControl" inline={false}>
                <div
                  data-testid="fs-settings-inline-icons-position"
                  style={{ display: "flex", flexDirection: "column", gap: 8, padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
                >
                  <span style={{ fontSize: 12, color: "var(--text)" }}>Position des icônes inline</span>
                  <div className="inline-icons-position-selector" role="group" aria-label="Position des icônes inline">
                    {[
                      { value: "left", icon: "⬅", label: "Gauche" },
                      { value: "center", icon: "⌖", label: "Centre" },
                      { value: "right", icon: "➡", label: "Droite" },
                    ].map((opt) => {
                      const active = inlineIconsPosition === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`inline-icons-position-btn${active ? " is-active" : ""}`}
                          data-testid={`fs-settings-inline-icons-position-${opt.value}`}
                          aria-pressed={active}
                          onClick={() => onChangeInlineIconsPosition(opt.value)}
                        >
                          <span aria-hidden="true">{opt.icon}</span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </EditableUiSlot>
            )}

            {/* Native Fullscreen */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <span style={{ fontSize: 12, color: "var(--text)" }}>Plein écran navigateur</span>
              <button
                onClick={toggleNativeFullscreen}
                style={{
                  padding: "6px 14px",
                  borderRadius: 16,
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "rgba(255,255,255,0.06)",
                  color: "var(--text)",
                  fontSize: 11,
                  fontFamily: "'Cinzel',serif",
                  cursor: "pointer",
                }}
              >
                {isNativeFs ? "QUITTER ⤓" : "ACTIVER ⛶"}
              </button>
            </div>

            {/* Mobile Tajweed Section */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 11, fontFamily: "'Cinzel',serif", fontWeight: 700, color: "var(--gold2)", letterSpacing: 0.8 }}>
                  🎨 RÈGLES TAJWEED ({activeTajweedCount}/9)
                </span>
                <button
                  onClick={() => setShowTajweedGuide(true)}
                  style={{ background: "transparent", border: "none", color: "var(--gold)", fontSize: 11, cursor: "pointer", textDecoration: "underline" }}
                >
                  Guide couleurs
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <button
                  onClick={tjToggleTone}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjTone ? "#06b6d4" : "rgba(255,255,255,0.12)"}`,
                    background: tjTone ? "rgba(6,182,212,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjTone ? "#22d3ee" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Graves / Aiguës {tjTone ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleQalqala}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjQalqala ? "#38bdf8" : "rgba(255,255,255,0.12)"}`,
                    background: tjQalqala ? "rgba(56,189,248,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjQalqala ? "#7dd3fc" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Qalqala {tjQalqala ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleMadd}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjMadd ? "#fb923c" : "rgba(255,255,255,0.12)"}`,
                    background: tjMadd ? "rgba(251,146,60,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjMadd ? "#fdba74" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Madd {tjMadd ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleIzhar}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjIzhar ? "#34d399" : "rgba(255,255,255,0.12)"}`,
                    background: tjIzhar ? "rgba(52,211,153,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjIzhar ? "#6ee7b7" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Idh-hâr {tjIzhar ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleIdgham}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjIdgham ? "#fbbf24" : "rgba(255,255,255,0.12)"}`,
                    background: tjIdgham ? "rgba(251,191,36,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjIdgham ? "#fde68a" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Idghâm {tjIdgham ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleIkhfa}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjIkhfa ? "#22d3ee" : "rgba(255,255,255,0.12)"}`,
                    background: tjIkhfa ? "rgba(34,211,238,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjIkhfa ? "#67e8f9" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Ikhfâ {tjIkhfa ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleIqlab}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjIqlab ? "#f472b6" : "rgba(255,255,255,0.12)"}`,
                    background: tjIqlab ? "rgba(244,114,182,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjIqlab ? "#f9a8d4" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Iqlâb {tjIqlab ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleGhunnah}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjGhunnah ? "#4ade80" : "rgba(255,255,255,0.12)"}`,
                    background: tjGhunnah ? "rgba(74,222,128,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjGhunnah ? "#86efac" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Ghunnah {tjGhunnah ? "✓" : ""}
                </button>

                <button
                  onClick={tjToggleShadda}
                  style={{
                    padding: "6px 8px",
                    borderRadius: 8,
                    border: `1px solid ${tjShadda ? "#ef4444" : "rgba(255,255,255,0.12)"}`,
                    background: tjShadda ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.04)",
                    color: tjShadda ? "#fca5a5" : "var(--text2)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                >
                  Chaddah {tjShadda ? "✓" : ""}
                </button>
              </div>
            </div>
            {onRootHighlightScopeChange && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: "var(--gold2)" }}>Même racine</span>
                <select
                  data-testid="fullscreen-root-highlight-scope"
                  aria-label="Mettre en avant les mots ayant la même racine"
                  value={rootHighlightScope}
                  onChange={(event) => onRootHighlightScopeChange(event.target.value)}
                  style={{ background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border2)", borderRadius: 6, padding: "4px 8px", fontSize: 10 }}
                >
                  {ROOT_HIGHLIGHT_SCOPES.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
                {selectedHighlightRoot && onSelectedHighlightRootChange && (
                  <button
                    type="button"
                    className="btn-small"
                    data-testid="fullscreen-clear-focused-root"
                    onClick={() => onSelectedHighlightRootChange(null)}
                    style={{ fontSize: 9.5, padding: "3px 7px", color: "var(--gold2)", borderColor: "var(--gold)" }}
                  >
                    ✕ {selectedHighlightRoot}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tajweed Interactive Toolbar in Fullscreen ─────────────────── */}
      {showTajweedBar && (
        <div
          id="fs-tajweed-toolbar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            padding: "8px 16px",
            background: "linear-gradient(180deg, rgba(16,21,33,0.98) 0%, rgba(10,13,20,0.95) 100%)",
            borderBottom: "1px solid rgba(201,168,76,0.25)",
            zIndex: 19,
            animation: "fadeIn .15s ease-out",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontSize: 10, fontFamily: "'Cinzel',serif", fontWeight: 700, color: "var(--gold2)", letterSpacing: 0.8, marginRight: 2 }}>
              TAJWEED :
            </span>

            <EditableUiSlot elementId="ayatInlineTajweedToggle" inline={true}>
              <button
                id="btn-fs-tajweed-mode"
                type="button"
                aria-pressed={isAyatTajweedModeHere}
                onClick={toggleAyatTajweedMode}
                title={isAyatTajweedModeHere
                  ? "Quitter le mode Tajwid sur ce verset"
                  : "Activer le mode Tajwid sur ce verset uniquement : colore les lettres selon les règles (prioritaire sur les autres couleurs)"}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 9px",
                  borderRadius: 6,
                  border: `1px solid ${isAyatTajweedModeHere ? "#38bdf8" : (storeTajweedMode ? "rgba(56,189,248,0.4)" : "rgba(255,255,255,0.16)")}`,
                  background: isAyatTajweedModeHere ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.04)",
                  color: isAyatTajweedModeHere ? "#7dd3fc" : (storeTajweedMode ? "rgba(125,211,252,0.75)" : "var(--text2)"),
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all .15s",
                }}
              >
                <span aria-hidden="true" style={{ fontFamily: "'Amiri Quran',serif", fontSize: 13 }}>ت</span>
                <span>Ce verset</span>
                {isAyatTajweedModeHere && <span style={{ fontSize: 10 }}>✓</span>}
              </button>
            </EditableUiSlot>

            {/* Graves & Aiguës (Tafkhim / Tarqiq) */}
            <button
              id="btn-fs-tajweed-tone"
              onClick={tjToggleTone}
              title="Colorer selon le son Grave (Cyan) ou Aigu (Rose)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjTone ? "#06b6d4" : "rgba(255,255,255,0.12)"}`,
                background: tjTone ? "rgba(6,182,212,0.18)" : "rgba(255,255,255,0.04)",
                color: tjTone ? "#22d3ee" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#06b6d4", display: "inline-block" }} />
              <span>Graves / Aiguës (Tafkhīm/Tarqīq)</span>
              {tjTone && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Qalqala */}
            <button
              id="btn-fs-tajweed-qalqala"
              onClick={tjToggleQalqala}
              title="Qalqala (Rebond sur قطبجد)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjQalqala ? "#38bdf8" : "rgba(255,255,255,0.12)"}`,
                background: tjQalqala ? "rgba(56,189,248,0.18)" : "rgba(255,255,255,0.04)",
                color: tjQalqala ? "#7dd3fc" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#38bdf8", display: "inline-block" }} />
              <span>Qalqala</span>
              {tjQalqala && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Madd */}
            <button
              id="btn-fs-tajweed-madd"
              onClick={tjToggleMadd}
              title="Madd (Allongements)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjMadd ? "#fb923c" : "rgba(255,255,255,0.12)"}`,
                background: tjMadd ? "rgba(251,146,60,0.18)" : "rgba(255,255,255,0.04)",
                color: tjMadd ? "#fdba74" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fb923c", display: "inline-block" }} />
              <span>Madd</span>
              {tjMadd && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Idh-har */}
            <button
              id="btn-fs-tajweed-izhar"
              onClick={tjToggleIzhar}
              title="Idh-hâr (Clarté)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjIzhar ? "#34d399" : "rgba(255,255,255,0.12)"}`,
                background: tjIzhar ? "rgba(52,211,153,0.18)" : "rgba(255,255,255,0.04)",
                color: tjIzhar ? "#6ee7b7" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#34d399", display: "inline-block" }} />
              <span>Idh-hâr</span>
              {tjIzhar && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Idgham */}
            <button
              id="btn-fs-tajweed-idgham"
              onClick={tjToggleIdgham}
              title="Idghâm (Assimilation)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjIdgham ? "#fbbf24" : "rgba(255,255,255,0.12)"}`,
                background: tjIdgham ? "rgba(251,191,36,0.18)" : "rgba(255,255,255,0.04)",
                color: tjIdgham ? "#fde68a" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fbbf24", display: "inline-block" }} />
              <span>Idghâm</span>
              {tjIdgham && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Ikhfa */}
            <button
              id="btn-fs-tajweed-ikhfa"
              onClick={tjToggleIkhfa}
              title="Ikhfâ (Dissimulation voilée)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjIkhfa ? "#22d3ee" : "rgba(255,255,255,0.12)"}`,
                background: tjIkhfa ? "rgba(34,211,238,0.18)" : "rgba(255,255,255,0.04)",
                color: tjIkhfa ? "#67e8f9" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#22d3ee", display: "inline-block" }} />
              <span>Ikhfâ</span>
              {tjIkhfa && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Iqlab */}
            <button
              id="btn-fs-tajweed-iqlab"
              onClick={tjToggleIqlab}
              title="Iqlâb (Conversion en Mīm)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjIqlab ? "#f472b6" : "rgba(255,255,255,0.12)"}`,
                background: tjIqlab ? "rgba(244,114,182,0.18)" : "rgba(255,255,255,0.04)",
                color: tjIqlab ? "#f9a8d4" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f472b6", display: "inline-block" }} />
              <span>Iqlâb</span>
              {tjIqlab && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Ghunnah */}
            <button
              id="btn-fs-tajweed-ghunnah"
              onClick={tjToggleGhunnah}
              title="Ghunnah (Nasalisation)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjGhunnah ? "#4ade80" : "rgba(255,255,255,0.12)"}`,
                background: tjGhunnah ? "rgba(74,222,128,0.18)" : "rgba(255,255,255,0.04)",
                color: tjGhunnah ? "#86efac" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#4ade80", display: "inline-block" }} />
              <span>Ghunnah</span>
              {tjGhunnah && <span style={{ fontSize: 10 }}>✓</span>}
            </button>

            {/* Chaddah */}
            <button
              id="btn-fs-tajweed-shadda"
              onClick={tjToggleShadda}
              title="Chaddah (Doublement sur ّ)"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "4px 9px",
                borderRadius: 6,
                border: `1px solid ${tjShadda ? "#ef4444" : "rgba(255,255,255,0.12)"}`,
                background: tjShadda ? "rgba(239,68,68,0.18)" : "rgba(255,255,255,0.04)",
                color: tjShadda ? "#fca5a5" : "var(--text2)",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444", display: "inline-block" }} />
              <span>Chaddah</span>
              {tjShadda && <span style={{ fontSize: 10 }}>✓</span>}
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {/* Palette & Custom Colors Button */}
            <button
              id="btn-fs-tajweed-palette"
              onClick={() => setShowColorPickerModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "3px 8px",
                borderRadius: 4,
                border: "1px solid rgba(212,175,55,0.4)",
                background: "rgba(212,175,55,0.15)",
                color: "#ffd700",
                fontSize: 10,
                fontFamily: "'Cinzel',serif",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              <span>🎨</span>
              <span>Couleurs</span>
            </button>

            {/* Guide Button */}
            <button
              id="btn-fs-tajweed-guide"
              onClick={() => setShowTajweedGuide(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                padding: "3px 8px",
                borderRadius: 4,
                border: "1px solid rgba(201,168,76,0.4)",
                background: "rgba(201,168,76,0.1)",
                color: "var(--gold2)",
                fontSize: 10,
                fontFamily: "'Cinzel',serif",
                cursor: "pointer",
              }}
            >
              <span>📖</span>
              <span>Guide</span>
            </button>

            <button
              onClick={() => setShowTajweedBar(false)}
              style={{ background: "transparent", border: "none", color: "var(--text3)", fontSize: 14, cursor: "pointer", padding: "0 4px" }}
              title="Fermer la barre Tajweed"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ── Tajweed Color Guide Modal Dialog ─────────────────────────── */}
      {showTajweedGuide && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3600,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setShowTajweedGuide(false)}
        >
          <div
            style={{
              background: "#10141f",
              border: "1px solid rgba(201,168,76,0.4)",
              borderRadius: 12,
              width: "100%",
              maxWidth: 520,
              maxHeight: "85vh",
              overflowY: "auto",
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              boxShadow: "0 16px 48px rgba(0,0,0,0.9)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(201,168,76,0.2)", paddingBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 18 }}>🎨</span>
                <span style={{ fontFamily: "'Cinzel',serif", fontSize: 14, fontWeight: 700, letterSpacing: 1.2, color: "var(--gold2)" }}>
                  GUIDE DES COULEURS DU TAJWEED
                </span>
              </div>
              <button
                onClick={() => setShowTajweedGuide(false)}
                style={{ background: "transparent", border: "none", color: "var(--text2)", fontSize: 18, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {/* Tafkhim */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(6,182,212,0.1)", borderRadius: 8, border: "1px solid rgba(6,182,212,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#06b6d4", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#22d3ee", fontWeight: 700, fontSize: 13 }}>Tafkhīm / Lettres Graves (تَفْخِيم)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Son lourd et emphase sur les 7 lettres : <strong>خ, ص, ض, غ, ط, ق, ظ</strong> (خص ضغط قظ), ainsi que le <strong>Lam</strong> du nom d'Allah (selon la voyelle) et le <strong>Râ</strong> avec Fatha/Damma.
                  </div>
                </div>
              </div>

              {/* Tarqiq */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(244,114,182,0.1)", borderRadius: 8, border: "1px solid rgba(244,114,182,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#f472b6", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#f472b6", fontWeight: 700, fontSize: 13 }}>Tarqīq / Lettres Aiguës (تَرْقِيق)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Prononciation fine et amincie de toutes les autres lettres de l'alphabet arabe, ainsi que le <strong>Râ</strong> avec Kasra.
                  </div>
                </div>
              </div>

              {/* Qalqala */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(56,189,248,0.1)", borderRadius: 8, border: "1px solid rgba(56,189,248,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#38bdf8", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#7dd3fc", fontWeight: 700, fontSize: 13 }}>Qalqala / Rebond (قَلْقَلَة)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Rebond vocalique lors de l'arrêt ou Soukoun sur les 5 lettres : <strong>ق, ط, ب, ج, د</strong> (قطب جد).
                  </div>
                </div>
              </div>

              {/* Madd */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(251,146,60,0.1)", borderRadius: 8, border: "1px solid rgba(251,146,60,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#fb923c", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#fdba74", fontWeight: 700, fontSize: 13 }}>Madd / Prolongations (مَدّ)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Allongement des voyelles longues : Rouge (6 temps / Lâzim), Rose (4-5 temps / Muttasil/Munfasil), Jaune/Orange (2 temps naturel).
                  </div>
                </div>
              </div>

              {/* Izhar */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(52,211,153,0.1)", borderRadius: 8, border: "1px solid rgba(52,211,153,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#34d399", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#6ee7b7", fontWeight: 700, fontSize: 13 }}>Idh-hâr / Clarté (إِظْهَار)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Prononciation nette et distincte du Noun Sakin ou Tanwin devant les lettres de la gorge : <strong>ء, هـ, ع, ح, غ, خ</strong>.
                  </div>
                </div>
              </div>

              {/* Idgham */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(251,191,36,0.1)", borderRadius: 8, border: "1px solid rgba(251,191,36,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#fbbf24", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#fde68a", fontWeight: 700, fontSize: 13 }}>Idghâm / Assimilation (إِدْغَام)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Fusion du Noun Sakin ou Tanwin dans les lettres de <strong>ي, ر, م, ل, و, ن</strong> (يرملون) avec ou sans grésillement (Ghunna).
                  </div>
                </div>
              </div>

              {/* Chaddah */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: 8, background: "rgba(239,68,68,0.1)", borderRadius: 8, border: "1px solid rgba(239,68,68,0.3)" }}>
                <span style={{ width: 14, height: 14, borderRadius: "50%", background: "#ef4444", marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div style={{ color: "#fca5a5", fontWeight: 700, fontSize: 13 }}>Chaddah / Doublement (شَدَّة)</div>
                  <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 2 }}>
                    Gémination et appui marqué sur la lettre portant le signe <strong>ّ</strong> (deux lettres identiques fusionnées).
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 6 }}>
              <button
                onClick={() => setShowTajweedGuide(false)}
                style={{
                  padding: "6px 16px",
                  borderRadius: 6,
                  border: "1px solid var(--gold)",
                  background: "var(--gold)",
                  color: "#0c0f16",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Compris ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reciter Selector Modal Dialog / Bottom Sheet on Mobile ─────── */}
      {showReciterModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3500,
            background: "rgba(0,0,0,0.75)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: isMobile ? "flex-end" : "center",
            justifyContent: "center",
            padding: isMobile ? "0" : 16,
          }}
          onClick={() => setShowReciterModal(false)}
        >
          <div
            className="fs-reciter-dialog"
            style={{
              background: "#10141e",
              border: "1px solid rgba(201,168,76,0.35)",
              borderRadius: isMobile ? "18px 18px 0 0" : 12,
              width: "100%",
              maxWidth: 480,
              maxHeight: isMobile ? "80vh" : "80vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 14px 44px rgba(0,0,0,0.85)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Sheet Handle */}
            {isMobile && (
              <div style={{ display: "flex", justifyContent: "center", padding: "8px 0 2px" }}>
                <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.25)" }} />
              </div>
            )}

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
              <div>
                <div style={{ fontFamily: "'Cinzel',serif", fontSize: 13, fontWeight: 700, letterSpacing: 1.5, color: "var(--gold2)" }}>
                  CHOISIR UN RÉCITATEUR
                </div>
                <div style={{ fontSize: 11, color: "var(--text3)", marginTop: 2 }}>
                  Actuel · {activeReciterObj?.label || reciterName || recitatorId}
                </div>
              </div>
              <button
                onClick={() => setShowReciterModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text2)", fontSize: 20, cursor: "pointer", padding: "4px 8px" }}
              >
                ×
              </button>
            </div>
            <div style={{ padding: "10px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <input
                autoFocus
                type="search"
                value={reciterSearch}
                onChange={(e) => setReciterSearch(e.target.value)}
                placeholder="Rechercher un récitateur (ex: Alafasy, Ghamadi...)"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: 8,
                  padding: "10px 14px",
                  color: "#fff",
                  fontSize: 13,
                  outline: "none",
                }}
              />
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "8px 12px", display: "flex", flexDirection: "column", gap: 4, WebkitOverflowScrolling: "touch" }}>
              {visibleReciters.map((r) => {
                const isSelected = r.id === (recitatorId || activeReciterObj?.id);
                return (
                  <button
                    key={r.id}
                    onClick={() => {
                      onSelectReciter?.(r.id);
                      setShowReciterModal(false);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 14px",
                      borderRadius: 8,
                      background: isSelected ? "rgba(201,168,76,0.18)" : "transparent",
                      border: `1px solid ${isSelected ? "var(--gold)" : "transparent"}`,
                      color: isSelected ? "var(--gold2)" : "var(--text)",
                      cursor: "pointer",
                      textAlign: "left",
                      minHeight: 44,
                      transition: "all .12s",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span style={{ fontSize: 18 }}>{r.flag || "🎙️"}</span>
                      <span style={{ fontSize: 13, fontWeight: isSelected ? 600 : 400 }}>{r.label}</span>
                    </div>
                    {isSelected && <span style={{ color: "var(--gold2)", fontWeight: 700 }}>✓</span>}
                  </button>
                );
              })}
              {visibleReciters.length === 0 && (
                <div style={{ padding: 24, textAlign: "center", color: "var(--text3)", fontSize: 12 }}>
                  Aucun récitateur correspondant trouvé.
                </div>
              )}
            </div>
            <div style={{ padding: "10px 18px", borderTop: "1px solid rgba(255,255,255,0.06)", fontSize: 11, color: "var(--text3)", display: "flex", justifyContent: "space-between" }}>
              <span>{visibleReciters.length} récitateur(s)</span>
              <span>Appuyer pour appliquer</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Scrollable Body with Touch Gestures ──────────────────── */}
      <div
        ref={scrollContainerRef}
        className="fs-body"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden",
          padding: isMobile ? "14px 10px calc(86px + env(safe-area-inset-bottom, 0px))" : "20px 20px calc(110px + env(safe-area-inset-bottom, 0px))",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {/* Floating Side Arrow Buttons — STRICTLY FOR DESKTOP ONLY */}
        <button
          id="btn-fs-float-prev"
          className="fs-float-nav hide-mobile"
          disabled={!hasPrev}
          onClick={() => hasPrev && onSelectAyat?.(currentAyatNum - 1)}
          title="Verset précédent (Flèche gauche)"
          style={{
            position: "fixed",
            left: 16,
            top: "50%",
            transform: "translateY(-50%)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: hasPrev ? "rgba(18,22,34,0.85)" : "rgba(18,22,34,0.3)",
            border: `1px solid ${hasPrev ? "rgba(201,168,76,0.4)" : "rgba(255,255,255,0.05)"}`,
            color: hasPrev ? "var(--gold2)" : "rgba(255,255,255,0.15)",
            fontSize: 16,
            cursor: hasPrev ? "pointer" : "default",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 15,
            backdropFilter: "blur(8px)",
            transition: "all .15s",
          }}
        >
          ◀
        </button>

        <button
          id="btn-fs-float-next"
          className="fs-float-nav hide-mobile"
          disabled={!hasNext}
          onClick={() => hasNext && onSelectAyat?.(currentAyatNum + 1)}
          title="Verset suivant (Flèche droite)"
          style={{
            position: "fixed",
            right: 16,
            top: "50%",
            transform: "translateY(-50%)",
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: hasNext ? "rgba(18,22,34,0.85)" : "rgba(18,22,34,0.3)",
            border: `1px solid ${hasNext ? "rgba(201,168,76,0.4)" : "rgba(255,255,255,0.05)"}`,
            color: hasNext ? "var(--gold2)" : "rgba(255,255,255,0.15)",
            fontSize: 16,
            cursor: hasNext ? "pointer" : "default",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 15,
            backdropFilter: "blur(8px)",
            transition: "all .15s",
          }}
        >
          ▶
        </button>

        {/* Inner Content Box */}
        <div
          style={{
            maxWidth: 1000,
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            margin: "0 auto",
            gap: isMobile ? 14 : 20,
          }}
        >
          {/* Prominent Center Stage Verse Badge */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div
              data-fs-ayat-badge="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: isMobile ? 8 : 12,
                padding: isMobile ? "4px 14px" : "6px 20px",
                borderRadius: 24,
                background: isChild
                  ? "radial-gradient(ellipse at center, rgba(255,183,3,0.26) 0%, rgba(255,183,3,0.06) 100%)"
                  : "radial-gradient(ellipse at center, rgba(201,168,76,0.18) 0%, rgba(201,168,76,0.04) 100%)",
                border: isChild ? "1.5px solid rgba(255,183,3,0.6)" : "1px solid rgba(201,168,76,0.4)",
                boxShadow: isChild ? "0 0 20px rgba(255,183,3,0.25)" : "0 0 20px rgba(201,168,76,0.12)",
                maxWidth: "96%",
              }}
            >
              <span
                style={{
                  fontFamily: "'Amiri Quran', serif",
                  fontSize: isMobile ? 18 : 22,
                  color: isChild ? "#ffe082" : "var(--gold2)",
                  textShadow: isChild ? "0 0 10px rgba(255,183,3,0.6)" : "0 0 10px rgba(201,168,76,0.5)",
                }}
              >
                {isChild ? "🌟" : `﴿ ${toArabicDigits(currentAyatNum)} ﴾`}
              </span>
              <span
                style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: isMobile ? 11 : 13,
                  fontWeight: 700,
                  letterSpacing: 1.5,
                  color: isChild ? "#fff8db" : "var(--gold2)",
                }}
              >
                {isChild
                  ? `Verset ${currentAyatNum} sur ${totalAyats}`
                  : `VERSET ${currentAyatNum} `}
                {!isChild && <span style={{ color: "var(--text3)", fontWeight: 400 }}>/ {totalAyats}</span>}
              </span>
              {(() => {
                if (isChild) return null;
                const ayatHizb = ayat.hizb ?? (ayat.hizbQuarter != null ? Math.ceil(ayat.hizbQuarter / 4) : null);
                if (!ayat.page && !ayatHizb && !ayat.juz) return null;
                return (
                  <span
                    style={{
                      fontSize: 9,
                      fontFamily: "'Cinzel', serif",
                      letterSpacing: 0.8,
                      color: "var(--teal2)",
                      borderLeft: "1px solid rgba(255,255,255,0.15)",
                      paddingLeft: 8,
                    }}
                  >
                    {[
                      ayat.page ? `P.${ayat.page}` : null,
                      ayatHizb ? `H.${ayatHizb}` : null,
                      ayat.juz ? `J.${ayat.juz}` : null,
                    ].filter(Boolean).join(" · ")}
                  </span>
                );
              })()}
            </div>

            {/* Mobile swipe hint */}
            {isMobile && (
              <span style={{ fontSize: 9, color: "var(--text3)", opacity: 0.6, letterSpacing: 0.5 }}>
                Glisser vers la gauche ou droite pour changer de verset
              </span>
            )}
          </div>

          {/* Active Selection / Aide-Mémoire / Part Delete Mode Banner */}
          <AnimatedCollapsible isOpen={Boolean(isSelecting || partGroupSelectionId || fsPartDeleteMode)} testId="fullscreen-selection-collapsible">
          {(isSelecting || partGroupSelectionId || fsPartDeleteMode) ? (
            <div
              data-testid="fullscreen-selection-banner"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                maxWidth: 750,
                padding: "8px 12px",
                borderRadius: 8,
                background: fsPartDeleteMode
                  ? "rgba(224,90,90,0.16)"
                  : (partSelectStep === 'start' ? "rgba(201,168,76,0.15)" : "rgba(62,184,160,0.15)"),
                border: `1px solid ${fsPartDeleteMode ? "#e05a5a" : (partSelectStep === 'start' ? "var(--gold)" : "var(--teal)")}`,
                color: fsPartDeleteMode ? "#ff9b9b" : (partSelectStep === 'start' ? "var(--gold2)" : "var(--teal2)"),
                fontSize: 10,
                fontFamily: "'Cinzel',serif",
                letterSpacing: 0.5,
                fontWeight: 700,
                gap: 6,
              }}
            >
              <span>
                {fsPartDeleteMode
                  ? "SUPPRESSION PARTIE — CLIQUEZ SUR UNE PARTIE DANS L’AYAT POUR LA SUPPRIMER"
                  : partGroupSelectionId
                    ? "AJOUT AU BLOC — CLIQUEZ SUR UNE PARTIE EXISTANTE DANS L’AYAT"
                    : partSelectStep === 'start'
                      ? "① CLIQUEZ SUR LE PREMIER MOT DE LA PARTIE"
                      : `② CLIQUEZ SUR LE DERNIER MOT — DÉBUT : "${ayatWords[partSelectStart]}"`}
              </span>
              <button
                onClick={() => {
                  setFsPartDeleteMode(false);
                  if (partGroupSelectionId) onStartPartGroupSelection?.(null);
                  setPartSelectAyat?.(null);
                  setPartSelectStep?.(null);
                  setPartSelectStart?.(null);
                }}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "none",
                  color: "#fff",
                  borderRadius: 4,
                  padding: "4px 8px",
                  cursor: "pointer",
                  fontSize: 9,
                  fontFamily: "'Cinzel',serif",
                  flexShrink: 0,
                }}
              >
                {fsPartDeleteMode ? "TERMINER" : "ANNULER"}
              </button>
            </div>
          ) : null}
          </AnimatedCollapsible>

          {fsPartDeleteFeedback && (
            <div
              data-testid="fs-part-delete-feedback"
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                width: "100%",
                maxWidth: 750,
                padding: "7px 12px",
                borderRadius: 8,
                border: `1px solid ${(fsPartDeleteFeedback.color || "#e05a5a")}88`,
                background: `linear-gradient(90deg, ${(fsPartDeleteFeedback.color || "#e05a5a")}22 0%, rgba(18,22,34,0.92) 100%)`,
                color: "var(--text)",
                fontSize: 10,
                fontFamily: "'Cinzel',serif",
              }}
            >
              <span>{fsPartDeleteFeedback.icon || "🗑"} {fsPartDeleteFeedback.message}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                {fsPartDeleteFeedback.undoSnapshot && (
                  <button
                    type="button"
                    data-testid="fs-part-delete-undo"
                    onClick={handleUndoFsPartDelete}
                    style={{
                      background: "rgba(224,90,90,0.16)",
                      border: `1px solid ${fsPartDeleteFeedback.color || "#e05a5a"}`,
                      color: fsPartDeleteFeedback.color || "#e05a5a",
                      borderRadius: 5,
                      padding: "3px 8px",
                      cursor: "pointer",
                      fontSize: 9,
                      fontFamily: "'Cinzel',serif",
                    }}
                  >↺ Annuler</button>
                )}
                <button
                  type="button"
                  aria-label="Fermer le message"
                  onClick={() => setFsPartDeleteFeedback(null)}
                  style={{
                    background: "transparent",
                    border: "1px solid rgba(255,255,255,0.16)",
                    color: "var(--text3)",
                    borderRadius: 5,
                    padding: "2px 6px",
                    cursor: "pointer",
                    fontSize: 9,
                  }}
                >✕</button>
              </span>
            </div>
          )}

          <AnimatedCollapsible isOpen={Boolean(aideMemoireClickMode)} testId="fullscreen-aidememoire-collapsible">
          {aideMemoireClickMode ? (() => {
            const activeTypeAccent = activeGlobalWordType?.color || selectedGlobalWordColor;
            const bannerColor = aideMemoireClickMode === 'highlight'
              ? "#ffd166"
              : (aideMemoireClickMode === 'wordColor' ? activeTypeAccent : "#ff7eb3");
            const bannerBorder = aideMemoireClickMode === 'highlight'
              ? "var(--gold)"
              : (aideMemoireClickMode === 'wordColor' ? activeTypeAccent : "#ff7eb3");
            return (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                maxWidth: 750,
                padding: "8px 12px",
                borderRadius: 8,
                background: `${bannerColor}22`,
                border: `1px solid ${bannerBorder}`,
                color: bannerColor,
                fontSize: 10,
                fontFamily: "'Cinzel',serif",
                letterSpacing: 0.5,
                fontWeight: 700,
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <span>
                  {aideMemoireClickMode === 'highlight'
                    ? "CLIQUEZ SUR UN MOT POUR MODIFIER LE SURLIGNAGE"
                    : (aideMemoireClickMode === 'wordColor'
                      ? (activeGlobalWordType
                        ? `TYPE « ${activeGlobalWordType.name.toUpperCase()} » — CLIQUEZ UN MOT POUR L’AJOUTER OU LE RETIRER`
                        : "CLIQUEZ SUR UN MOT POUR LUI APPLIQUER LA COULEUR GLOBALE")
                      : "CLIQUEZ SUR UN MOT POUR MARQUER LE RADICAL")}
                </span>
                <button
                  onClick={() => setAideMemoireClickMode?.(null)}
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    border: "none",
                    color: "#fff",
                    borderRadius: 4,
                    padding: "4px 8px",
                    cursor: "pointer",
                    fontSize: 9,
                    fontFamily: "'Cinzel',serif",
                    flexShrink: 0,
                  }}
                >
                  FERMER
                </button>
              </div>
              {aideMemoireClickMode === 'wordColor' && (
                <EditableUiSlot elementId="wordTypesColoring" inline={true}>
                  <div
                    data-testid="fullscreen-word-types-bar"
                    style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontFamily: "inherit" }}
                  >
                    <button
                      type="button"
                      data-testid="fs-word-type-chip-free"
                      aria-pressed={!selectedGlobalWordTypeId}
                      onClick={() => onSelectedGlobalWordTypeIdChange?.(null)}
                      style={{
                        fontSize: 9.5, padding: "3px 8px", borderRadius: 5, cursor: "pointer",
                        border: `1px solid ${!selectedGlobalWordTypeId ? selectedGlobalWordColor : "rgba(255,255,255,0.2)"}`,
                        background: !selectedGlobalWordTypeId ? `${selectedGlobalWordColor}28` : "rgba(0,0,0,0.25)",
                        color: !selectedGlobalWordTypeId ? selectedGlobalWordColor : "var(--text2)",
                        fontWeight: !selectedGlobalWordTypeId ? 700 : 500,
                      }}
                    >🎨 Libre</button>
                    {(Array.isArray(globalWordTypes) ? globalWordTypes : []).map((typeItem) => {
                      const activeChip = selectedGlobalWordTypeId === typeItem.id;
                      return (
                        <button
                          key={typeItem.id}
                          type="button"
                          data-testid={`fs-word-type-chip-${typeItem.id}`}
                          aria-pressed={activeChip}
                          onClick={() => onSelectedGlobalWordTypeIdChange?.(typeItem.id)}
                          style={{
                            display: "inline-flex", alignItems: "center", gap: 5,
                            fontSize: 9.5, padding: "3px 8px", borderRadius: 5, cursor: "pointer",
                            border: `1px solid ${activeChip ? typeItem.color : `${typeItem.color}55`}`,
                            background: activeChip ? `${typeItem.color}38` : `${typeItem.color}14`,
                            color: activeChip ? "#fff" : typeItem.color,
                            fontWeight: activeChip ? 700 : 500,
                          }}
                        >
                          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: typeItem.color }} />
                          <span>{typeItem.name}</span>
                          <span style={{ opacity: 0.75, fontSize: 8.5 }}>{Array.isArray(typeItem.words) ? typeItem.words.length : 0}</span>
                        </button>
                      );
                    })}
                    {onOpenGlobalWordColorsModal && (
                      <>
                        <button
                          type="button"
                          data-testid="fs-manage-word-types-btn"
                          onClick={() => onOpenGlobalWordColorsModal("types")}
                          style={{
                            fontSize: 9.5, padding: "3px 8px", borderRadius: 5, cursor: "pointer",
                            border: "1px solid rgba(255,255,255,0.22)",
                            background: "rgba(0,0,0,0.28)", color: "var(--text2)",
                          }}
                        >⚙ Gérer les types</button>
                        <button
                          type="button"
                          data-testid="fs-load-word-types-server-btn"
                          onClick={() => onOpenGlobalWordColorsModal("types")}
                          style={{
                            fontSize: 9.5, padding: "3px 8px", borderRadius: 5, cursor: "pointer",
                            border: "1px solid rgba(201,168,76,0.35)",
                            background: "rgba(201,168,76,0.12)", color: "var(--gold2)",
                          }}
                        >📂 Charger fichier</button>
                      </>
                    )}
                  </div>
                </EditableUiSlot>
              )}
            </div>
            );
          })() : null}
          </AnimatedCollapsible>

          <div
            className="fs-study-stage"
            data-testid="fs-study-stage"
            data-icons-position={inlineIconsPosition}
          >
            <div className="fs-study-center">
          {/* Arabic Text Display with Complete Rendering */}
          <div ref={ayatTextFrameRef} className="fs-ayat-text-frame" style={{ width: "100%" }}>
          <div
            id="fs-arabic-text"
            className="fs-arabic-text"
            style={{
              fontFamily: "'Amiri Quran', serif",
              fontSize: `${effectiveFontSize}px`,
              lineHeight: isLowVision ? 2.45 : isChild ? 2.5 : (isMobile ? 2.1 : 2.3),
              direction: "rtl",
              color: isLowVision ? "#ffffff" : isChild ? "#fffbee" : "#f8f5ed",
              padding: isChild ? (isMobile ? "10px 4px" : "18px 20px") : (isMobile ? "0 4px" : "0 20px"),
              textAlign: "center",
              textShadow: isLowVision ? "none" : isChild ? "0 2px 20px rgba(255,183,3,0.45)" : "0 2px 18px rgba(0,0,0,0.65)",
              transition: isLowVision ? "none" : "font-size .2s ease",
              width: "100%",
              wordBreak: "break-word",
              overflowWrap: "break-word",
            }}
          >
            {renderFullAyatText()}

            {/* End of Ayah Quranic Ornament Medallion with Eastern Arabic verse number */}
            {!(isDiscoveryActive || closingDiscoveryIndices !== null) && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                marginRight: isMobile ? "8px" : "14px",
                marginLeft: isMobile ? "4px" : "8px",
                color: "var(--gold2)",
                fontSize: `${Math.round(effectiveFontSize * 0.85)}px`,
                verticalAlign: "middle",
                fontFamily: "'Amiri Quran', serif",
                userSelect: "none",
              }}
            >
              <span style={{ fontSize: `${Math.round(effectiveFontSize * 1.05)}px`, position: "relative" }}>
                ۝
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: `${Math.round(effectiveFontSize * 0.42)}px`,
                    fontFamily: "'Amiri', serif",
                    color: "var(--gold3)",
                    top: "-2px",
                  }}
                >
                  {toArabicDigits(currentAyatNum)}
                </span>
              </span>
            </span>
            )}
          </div>
          </div>

          {/* Keep learning blocks visible even when the fullscreen submenu is on another tab. */}
          <FullscreenPartGroups
            groups={fullscreenPartGroups}
            ayatWords={ayatWords}
            partTemplates={globalPartTemplates}
            onDeletePart={(setLData || onDeletePart) ? handleDeleteFsPart : null}
          />

          {/* Translation Display */}
          {showTranslation && translationText && (
            <div
              id="fs-translation-text"
              style={{
                maxWidth: 840,
                width: isMobile ? "96%" : "92%",
                padding: isMobile ? "12px 14px" : "16px 24px",
                background: isLowVision ? "#070a10" : isChild ? "rgba(255, 183, 3, 0.12)" : "rgba(91,200,245,0.04)",
                border: isLowVision ? "2px solid #facc15" : isChild ? "1.5px solid rgba(255, 183, 3, 0.45)" : "1px solid rgba(91,200,245,0.18)",
                borderRadius: 14,
                fontSize: isLowVision ? (isMobile ? 19 : 22) : isChild ? (isMobile ? 16 : 18) : (isMobile ? 14 : 16),
                lineHeight: isLowVision ? 1.85 : isChild ? 1.75 : (isMobile ? 1.65 : 1.8),
                color: isLowVision ? "#fef9c3" : isChild ? "#ffe082" : "var(--text)",
                textAlign: "center",
                fontStyle: isLowVision ? "normal" : "italic",
                fontWeight: isLowVision ? 600 : undefined,
                position: "relative",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: -9,
                  left: "50%",
                  transform: "translateX(-50%)",
                  fontSize: 8,
                  letterSpacing: 1.5,
                  color: isChild ? "#ffb703" : "var(--teal2)",
                  background: isChild ? "#1b2130" : "#10141e",
                  padding: "0 8px",
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 600,
                  borderRadius: 4,
                  border: isChild ? "1px solid rgba(255, 183, 3, 0.5)" : "1px solid rgba(91,200,245,0.25)",
                }}
              >
                TRADUCTION ({(translationLang || "FR").toUpperCase()})
              </span>
              "{translationText}"
            </div>
          )}
            </div>

          {/* Study & Quick Actions Row */}
          {isChild ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                padding: "8px 0 4px",
                width: "100%",
              }}
            >
              {/* Single cheerful kid action button */}
              <button
                id="btn-fs-toggle-learned"
                onClick={toggleLearned}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: isMobile ? "10px 20px" : "12px 28px",
                  borderRadius: 24,
                  border: isLearned ? "2px solid #52b788" : "2px solid #ffb703",
                  background: isLearned
                    ? "linear-gradient(135deg, rgba(82,183,136,0.35) 0%, rgba(82,183,136,0.18) 100%)"
                    : "linear-gradient(135deg, rgba(255,183,3,0.30) 0%, rgba(251,133,0,0.18) 100%)",
                  color: isLearned ? "#b7e4c7" : "#ffe082",
                  fontSize: isMobile ? 13 : 15,
                  fontFamily: "'Cinzel', serif",
                  fontWeight: 800,
                  letterSpacing: 0.8,
                  cursor: "pointer",
                  boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
                  transition: "all .2s ease",
                }}
              >
                <span>{isLearned ? "⭐ C'EST APPRIS ! BRAVO !" : "🌟 J'AI APPRIS CE VERSET"}</span>
              </button>
            </div>
          ) : (
            <div
              className={`fs-study-actions${inlineIconsPosition === "left" ? " is-side-left" : inlineIconsPosition === "right" ? " is-side-right" : ""}`}
              data-testid="fs-study-actions"
              data-icons-position={inlineIconsPosition}
              style={{
                gap: isMobile ? 6 : 8,
              }}
            >
              {/* Mark Learned Button */}
              <button
                id="btn-fs-toggle-learned"
                onClick={toggleLearned}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: isMobile ? "6px 11px" : "6px 14px",
                  borderRadius: 20,
                  border: `1px solid ${isLearned ? "var(--green)" : "rgba(255,255,255,0.1)"}`,
                  background: isLearned ? "rgba(76,175,129,0.18)" : "rgba(255,255,255,0.03)",
                  color: isLearned ? "var(--green2)" : "var(--text3)",
                  fontSize: isMobile ? 9 : 10,
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  cursor: "pointer",
                  transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                  minHeight: 34,
                }}
              >
                <span>{isLearned ? "✓ APPRIS" : "○ MARQUER APPRIS"}</span>
              </button>

              {/* To Revise Button (Opens Reviser panel in Submenu) */}
              <button
                id="btn-fs-toggle-revise"
                onClick={() => {
                  if (!isToRevise) toggleToRevise();
                  if (setSubmenuMode) {
                    const wasClosed = !showSubmenu;
                    setSubmenuMode("reviser");
                    setShowSubmenu(true);
                    const delayMs = wasClosed ? getSubmenuAnimationDelayMs(storeSubmenuAnimEnabled) : 0;
                    setTimeout(() => {
                      document.getElementById("fs-submenu-section")?.scrollIntoView({
                        behavior: getPostAnimationScrollBehavior(),
                        block: "start",
                      });
                    }, delayMs);
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: isMobile ? "6px 11px" : "6px 14px",
                  borderRadius: 20,
                  border: `1px solid ${isToRevise ? "var(--gold)" : "rgba(255,255,255,0.1)"}`,
                  background: isToRevise ? "rgba(201,168,76,0.18)" : "rgba(255,255,255,0.03)",
                  color: isToRevise ? "var(--gold2)" : "var(--text3)",
                  fontSize: isMobile ? 9 : 10,
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 600,
                  letterSpacing: 0.5,
                  cursor: "pointer",
                  transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                  minHeight: 34,
                }}
                title="Ouvrir le panneau À Réviser pour cibler mots ou lettres"
              >
                <span>🔖 {isToRevise ? "À RÉVISER (ACTIF)" : "MARQUER À RÉVISER"}</span>
              </button>

              {isToRevise && (
                <button
                  id="btn-fs-untoggle-revise"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleToRevise();
                  }}
                  style={{
                    background: "transparent",
                    border: "1px solid rgba(255,255,255,0.15)",
                    borderRadius: 16,
                    color: "var(--text3)",
                    fontSize: 9,
                    fontFamily: "'Cinzel',serif",
                    padding: "4px 8px",
                    cursor: "pointer",
                    minHeight: 34,
                  }}
                  title="Retirer complètement des révisions"
                >
                  ✕ RETIRER
                </button>
              )}

              {/* Create Part Button */}
              {onStartPartCreate && (
                <button
                  id="btn-fs-create-part"
                  disabled={allWordsAssigned}
                  onClick={() => {
                    setFsPartDeleteMode(false);
                    onStartPartCreate();
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: isMobile ? "6px 11px" : "6px 14px",
                    borderRadius: 20,
                    border: "1px solid rgba(62,184,160,0.35)",
                    background: "rgba(62,184,160,0.1)",
                    color: "var(--teal2)",
                    fontSize: isMobile ? 9 : 10,
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 600,
                    letterSpacing: 0.5,
                    cursor: allWordsAssigned ? "not-allowed" : "pointer",
                    opacity: allWordsAssigned ? 0.38 : 1,
                    filter: allWordsAssigned ? "grayscale(1)" : "none",
                    transition: "background .12s, color .12s, border-color .12s",
                    minHeight: 34,
                  }}
                  title={allWordsAssigned ? "Tous les mots sont déjà découpés" : "Découper ce verset en parties"}
                >
                  <span>✂ DÉCOUPER</span>
                </button>
              )}

              {(ld?.parts || []).length > 0 && (setLData || onDeletePart) && (
                <EditableUiSlot elementId="ayatInlinePartDelete" inline={true}>
                  <button
                    id="btn-fs-delete-part"
                    type="button"
                    data-testid={`fs-delete-part-mode-btn-${currentAyatNum}`}
                    aria-pressed={fsPartDeleteMode}
                    onClick={() => {
                      setFsPartDeleteMode((v) => !v);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      padding: isMobile ? "6px 11px" : "6px 14px",
                      borderRadius: 20,
                      border: `1px solid ${fsPartDeleteMode ? "#e05a5a" : "rgba(224,90,90,0.42)"}`,
                      background: fsPartDeleteMode ? "rgba(224,90,90,0.24)" : "rgba(224,90,90,0.08)",
                      color: fsPartDeleteMode ? "#fff" : "#ff8f8f",
                      fontSize: isMobile ? 9 : 10,
                      fontFamily: "'Cinzel',serif",
                      fontWeight: 600,
                      letterSpacing: 0.5,
                      cursor: "pointer",
                      transition: "background .12s, color .12s, border-color .12s",
                      minHeight: 34,
                    }}
                    title={fsPartDeleteMode ? "Quitter la suppression de parties" : "Supprimer une partie directement dans le verset"}
                  >
                    <span>🗑 {fsPartDeleteMode ? "FIN SUPPR. PARTIE" : "SUPPR. PARTIE"}</span>
                  </button>
                </EditableUiSlot>
              )}

              {/* Inline Word Discovery Toggle Button (Parity with main Ayat view) */}
              {onToggleDiscovery && (
                <EditableUiSlot elementId="ayatInlineDiscoveryToggle" inline={true}>
                  <button
                    id="btn-fs-inline-discovery"
                    type="button"
                    data-testid={`fs-inline-discovery-toggle-${currentAyatNum}`}
                    aria-pressed={Boolean(isDiscoveryActive)}
                    onClick={onToggleDiscovery}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      padding: isMobile ? "6px 11px" : "6px 14px",
                      borderRadius: 20,
                      border: `1px solid ${isDiscoveryActive ? "rgba(62,184,160,0.75)" : "rgba(62,184,160,0.35)"}`,
                      background: isDiscoveryActive ? "rgba(62,184,160,0.22)" : "rgba(62,184,160,0.08)",
                      color: isDiscoveryActive ? "var(--teal,#56d4bc)" : "var(--teal2)",
                      fontSize: isMobile ? 9 : 10,
                      fontFamily: "'Cinzel',serif",
                      fontWeight: 600,
                      letterSpacing: 0.5,
                      cursor: "pointer",
                      transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                      minHeight: 34,
                    }}
                    title={isDiscoveryActive ? "Quitter la découverte mot à mot" : "Découvrir ce verset mot à mot"}
                  >
                    <span>👁 {isDiscoveryActive ? "DÉCOUVERTE ACTIVE" : "DÉCOUVRIR"}</span>
                  </button>
                </EditableUiSlot>
              )}

              {setAideMemoireClickMode && (
                <EditableUiSlot elementId="wordTypesColoring" inline={true}>
                  <button
                    id="btn-fs-word-types"
                    type="button"
                    data-testid={`fs-word-types-toggle-${currentAyatNum}`}
                    aria-pressed={aideMemoireClickMode === "wordColor"}
                    onClick={() => {
                      const nextMode = aideMemoireClickMode === "wordColor" ? null : "wordColor";
                      if (nextMode === "wordColor" && !selectedGlobalWordTypeId && Array.isArray(globalWordTypes) && globalWordTypes.length > 0) {
                        onSelectedGlobalWordTypeIdChange?.(globalWordTypes[0].id);
                      }
                      setAideMemoireClickMode(nextMode);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      padding: isMobile ? "6px 11px" : "6px 14px",
                      borderRadius: 20,
                      border: `1px solid ${aideMemoireClickMode === "wordColor" ? (activeGlobalWordType?.color || selectedGlobalWordColor) : "rgba(91,200,245,0.38)"}`,
                      background: aideMemoireClickMode === "wordColor" ? `${activeGlobalWordType?.color || selectedGlobalWordColor}28` : "rgba(91,200,245,0.08)",
                      color: aideMemoireClickMode === "wordColor" ? (activeGlobalWordType?.color || selectedGlobalWordColor) : "#5bc8f5",
                      fontSize: isMobile ? 9 : 10,
                      fontFamily: "'Cinzel',serif",
                      fontWeight: 600,
                      letterSpacing: 0.5,
                      cursor: "pointer",
                      transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                      minHeight: 34,
                    }}
                    title={aideMemoireClickMode === "wordColor" ? "Quitter le mode coloration par type" : "Colorer les mots selon leur type (Sujet, Verbe, Liaison, Nom…)"}
                  >
                    <span>🏷️ {aideMemoireClickMode === "wordColor" ? "TYPES ACTIF" : "TYPES"}</span>
                  </button>
                </EditableUiSlot>
              )}

              {masteryPercent != null && (
                <div
                  style={{
                    fontSize: 9,
                    letterSpacing: 0.8,
                    padding: "5px 10px",
                    borderRadius: 20,
                    border: `1px solid ${masteryColor(masteryPercent)}`,
                    color: masteryColor(masteryPercent),
                    fontFamily: "'Cinzel',serif",
                    background: masteryPercent > 0 ? "rgba(201,168,76,0.08)" : "rgba(255,255,255,0.03)",
                    display: "flex",
                    alignItems: "center",
                    minHeight: 34,
                    fontWeight: 700,
                  }}
                  title={`Maîtrise du verset : ${masteryPercent}%`}
                >
                  MAÎTRISE: {masteryPercent}%
                </div>
              )}

              {/* Jump to Submenu Button */}
              {setSubmenuMode && (
                <button
                  id="btn-fs-jump-submenu"
                  onClick={() => {
                    const wasClosed = !showSubmenu;
                    setShowSubmenu(true);
                    const delayMs = wasClosed ? getSubmenuAnimationDelayMs(storeSubmenuAnimEnabled) : 0;
                    setTimeout(() => {
                      document.getElementById("fs-submenu-section")?.scrollIntoView({
                        behavior: getPostAnimationScrollBehavior(),
                        block: "start",
                      });
                    }, delayMs);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: isMobile ? "6px 11px" : "6px 14px",
                    borderRadius: 20,
                    border: "1px solid rgba(201,168,76,0.35)",
                    background: "rgba(201,168,76,0.1)",
                    color: "var(--gold2)",
                    fontSize: isMobile ? 9 : 10,
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 600,
                    letterSpacing: 0.5,
                    cursor: "pointer",
                    transition: "background-color .15s ease, border-color .15s ease, color .15s ease",
                    minHeight: 34,
                  }}
                >
                  <span>📋 SOUS-MENU · {(submenuMode || "LECTURE").toUpperCase()}</span>
                </button>
              )}
            </div>
          )}
          </div>

          {/* ── Submenu Section in Full Screen (Big View - Hidden in Child mode) ── */}
          {!isChild && setSubmenuMode && (
            <section
              id="fs-submenu-section"
              data-no-swipe="true"
              onTouchStart={(e) => e.stopPropagation()}
              onTouchEnd={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: 960,
                background: "rgba(18, 22, 34, 0.92)",
                border: "1px solid rgba(201,168,76,0.25)",
                borderRadius: 14,
                overflow: "hidden",
                boxShadow: "0 10px 36px rgba(0,0,0,0.55)",
                textAlign: "left",
                marginTop: 6,
                marginBottom: 20,
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                transition: "border-color .2s ease, background-color .2s ease, box-shadow .2s ease",
              }}
            >
              {/* Submenu Top Header Bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  background: "rgba(10, 13, 20, 0.8)",
                  borderBottom: "1px solid rgba(201,168,76,0.18)",
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ color: "var(--gold)", fontSize: 12 }}>📋</span>
                  <span
                    style={{
                      fontFamily: "'Cinzel', serif",
                      fontSize: isMobile ? 10 : 11,
                      fontWeight: 700,
                      letterSpacing: 1.2,
                      color: "var(--gold2)",
                    }}
                  >
                    SOUS-MENU V.{currentAyatNum}
                  </span>
                  <span
                    style={{
                      fontSize: 9,
                      fontFamily: "'Cinzel', serif",
                      letterSpacing: 0.5,
                      color: "var(--teal2)",
                      background: "rgba(62,184,160,0.12)",
                      padding: "2px 6px",
                      borderRadius: 10,
                      border: "1px solid rgba(62,184,160,0.25)",
                    }}
                  >
                    {(submenuMode || "LECTURE").toUpperCase()}
                  </span>
                </div>

                <button
                  id="btn-fs-toggle-submenu-collapse"
                  onClick={() => setShowSubmenu((v) => !v)}
                  title={showSubmenu ? "Masquer le contenu" : "Déplier le sous-menu"}
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "var(--text2)",
                    fontSize: 9,
                    fontFamily: "'Cinzel', serif",
                    letterSpacing: 0.5,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "4px 8px",
                    borderRadius: 6,
                  }}
                >
                  <span>{showSubmenu ? "▲ MASQUER" : "▼ DÉPLIER"}</span>
                </button>
              </div>

              {/* Submenu Tabs and Active Mode Content */}
              <AnimatedSubmenu isOpen={showSubmenu}>
                {showSubmenu ? (
                  <div style={{ width: "100%", overflowX: "hidden" }}>
                    <Submenu
                    key={currentAyatNum}
                    ayat={ayat}
                    surahNum={selectedSurah.number}
                    ld={ld}
                    setLData={setLData}
                    submenuMode={submenuMode}
                    setSubmenuMode={setSubmenuMode}
                    audioUrl={audioUrl}
                    isMainPlaying={isPlaying}
                    timestamps={timestamps}
                    onLoadTimestamps={onLoadTimestamps}
                    onUpdateTimestamps={onUpdateTimestamps}
                    onLocalPlay={onLocalPlay}
                    partSelectAyat={partSelectAyat}
                    partSelectStep={partSelectStep}
                    onStartPartCreate={onStartPartCreate}
                    globalPartGroups={globalPartGroups}
                    globalWordColors={globalWordColors}
                    selectedGlobalWordColor={selectedGlobalWordColor}
                    onSelectedGlobalWordColorChange={onSelectedGlobalWordColorChange}
                    onCreateGlobalPartGroup={onCreateGlobalPartGroup}
                    onUpdateGlobalPartGroup={onUpdateGlobalPartGroup}
                    onDeleteGlobalPartGroup={onDeleteGlobalPartGroup}
                    globalPartTemplates={globalPartTemplates}
                    onStartPartGroupSelection={onStartPartGroupSelection}
                    collections={collections}
                    ayatInCollections={ayatInCollections}
                    onOpenCollModal={onOpenCollModal}
                    aideMemoireClickMode={aideMemoireClickMode}
                    setAideMemoireClickMode={setAideMemoireClickMode}
                    spellCheck={spellCheck}
                    onSetLoop={onToggleLoop}
                    ayatLoopActive={loopActive}
                    translationLang={translationLang}
                    ayatTranslation={translationText}
                    wbwWords={wbwWords}
                    />
                  </div>
                ) : null}
              </AnimatedSubmenu>
            </section>
          )}
        </div>
      </div>

      {/* ── Bottom Floating Player & Navigation Bar ───────────────────── */}
      <footer
        className="fs-footer"
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          background: "linear-gradient(180deg, rgba(16,20,30,0.92) 0%, rgba(10,13,20,0.98) 100%)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderTop: "1px solid rgba(201,168,76,0.2)",
          padding: isMobile ? "8px 12px calc(8px + env(safe-area-inset-bottom, 0px))" : "12px 24px calc(12px + env(safe-area-inset-bottom, 0px))",
          display: "flex",
          flexWrap: isMobile ? "wrap" : "nowrap",
          alignItems: "center",
          justifyContent: isMobile ? "center" : "space-between",
          zIndex: 25,
          boxShadow: "0 -8px 32px rgba(0,0,0,0.5)",
          gap: 6,
        }}
      >
        {/* Left: Previous Ayat button */}
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            id="btn-fs-footer-prev"
            disabled={!hasPrev}
            onClick={() => hasPrev && onSelectAyat?.(currentAyatNum - 1)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              padding: isMobile ? "8px 12px" : "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(255,255,255,0.1)",
              background: hasPrev ? "rgba(255,255,255,0.06)" : "transparent",
              color: hasPrev ? "var(--text)" : "rgba(255,255,255,0.15)",
              fontSize: isMobile ? 13 : 10,
              fontFamily: "'Cinzel',serif",
              letterSpacing: 0.5,
              cursor: hasPrev ? "pointer" : "default",
              minHeight: isMobile ? 40 : 34,
              minWidth: isMobile ? 42 : "auto",
            }}
          >
            <span>⏮</span>
            <span className="hide-mobile">PRÉCÉDENT</span>
          </button>
        </div>

        {/* Center: Loop + Main Play/Pause Button */}
        <div style={{ display: "flex", flexWrap: isMobile ? "wrap" : "nowrap", alignItems: "center", justifyContent: "center", gap: isMobile ? 8 : 14, minWidth: 0 }}>
          {/* Loop Button */}
          {onToggleLoop && (
            <button
              id="btn-fs-toggle-loop"
              onClick={onToggleLoop}
              title={loopActive ? "Désactiver la boucle sur ce verset" : "Répéter ce verset en boucle"}
              style={{
                width: isMobile ? 38 : 36,
                height: isMobile ? 38 : 36,
                borderRadius: "50%",
                border: `1px solid ${loopActive ? "var(--teal)" : "rgba(255,255,255,0.15)"}`,
                background: loopActive ? "rgba(62,184,160,0.22)" : "rgba(255,255,255,0.04)",
                color: loopActive ? "var(--teal2)" : "var(--text3)",
                fontSize: 14,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all .15s",
              }}
            >
              ↺
            </button>
          )}

          {/* Fast Backward button (Retour rapide 5s) */}
          {onFastBackward && (
            <button
              id="btn-fs-fast-backward"
              onClick={onFastBackward}
              title="Reculer de 5 secondes (Retour rapide / Fast backward)"
              style={{
                width: isMobile ? 38 : 36,
                height: isMobile ? 38 : 36,
                borderRadius: "50%",
                border: "1px solid rgba(255,255,255,0.15)",
                background: "rgba(255,255,255,0.04)",
                color: "var(--text2)",
                fontSize: 13,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all .15s",
              }}
            >
              ⏪
            </button>
          )}

          {/* Silence mots à réviser & Coach Tajwid (uniquement pour profils standards et experts) */}
          {!isSimplifiedUxMode(uxMode) && (
            <>
              <SilenceReviseControl
                compact={true}
                buttonSize={isMobile ? 38 : 36}
                timestamps={timestamps}
                ld={ld}
                ayatText={ayat?.text || ""}
                surahNum={selectedSurah?.number}
                ayatNum={currentAyatNum}
                isPlaying={isPlaying}
                onLoadTimestamps={onFetchTimestamps || onLoadTimestamps}
              />

              <TajweedAudioCoachControl
                compact={true}
                timestamps={timestamps}
                ayatText={ayat?.text || ""}
                surahNum={selectedSurah?.number}
                ayatNum={currentAyatNum}
                onLoadTimestamps={onFetchTimestamps || onLoadTimestamps}
              />
            </>
          )}

          {/* Main Play / Pause Trigger */}
          <button
            id="btn-fs-play-pause"
            onClick={onTogglePlay}
            title={isPlaying ? "Mettre en pause (Espace)" : "Écouter la récitation (Espace)"}
            style={{
              minWidth: isChild ? 130 : isBeginner ? 110 : (isMobile ? 48 : 52),
              height: isMobile ? 48 : 52,
              borderRadius: (isChild || isBeginner) ? 24 : "50%",
              padding: (isChild || isBeginner) ? "0 18px" : 0,
              gap: 6,
              border: `2px solid ${isPlaying ? "var(--teal)" : isChild ? "#ffb703" : "var(--gold)"}`,
              background: isPlaying ? "var(--teal)" : isChild ? "linear-gradient(135deg, #ffb703 0%, #fb8500 100%)" : "linear-gradient(135deg, var(--gold) 0%, #b8933b 100%)",
              color: "#fff",
              fontSize: (isChild || isBeginner) ? 13 : (isMobile ? 16 : 18),
              fontWeight: 700,
              fontFamily: (isChild || isBeginner) ? "'Cinzel', sans-serif" : "inherit",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              boxShadow: isPlaying ? "0 0 24px rgba(62,184,160,0.5)" : "0 0 20px rgba(201,168,76,0.35)",
              transition: "background-color .2s ease, border-color .2s ease, color .2s ease, transform .18s ease, box-shadow .2s ease",
            }}
          >
            {isChild ? (isPlaying ? "⏸ PAUSE" : "▶ ÉCOUTER") : isBeginner ? (isPlaying ? "⏸ Pause" : "▶ Écouter") : (isPlaying ? "❚❚" : "▶")}
          </button>

          <PlaybackSpeedControl
            variant="select"
            compact={true}
            testId="fs-playback-rate-select"
            style={{
              height: isMobile ? 36 : 34,
              borderRadius: 16,
              padding: isMobile ? "0 8px" : "0 10px",
            }}
          />
        </div>

        {/* Right: Next Ayat button + Exit */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
          <button
            id="btn-fs-footer-next"
            disabled={!hasNext}
            onClick={() => hasNext && onSelectAyat?.(currentAyatNum + 1)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              padding: isMobile ? "8px 12px" : "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(255,255,255,0.1)",
              background: hasNext ? "rgba(255,255,255,0.06)" : "transparent",
              color: hasNext ? "var(--text)" : "rgba(255,255,255,0.15)",
              fontSize: isMobile ? 13 : 10,
              fontFamily: "'Cinzel',serif",
              letterSpacing: 0.5,
              cursor: hasNext ? "pointer" : "default",
              minHeight: isMobile ? 40 : 34,
              minWidth: isMobile ? 42 : "auto",
            }}
          >
            <span className="hide-mobile">SUIVANT</span>
            <span>⏭</span>
          </button>

          <button
            id="btn-fs-footer-exit"
            onClick={onExitToNormalMode || onClose}
            title="Revenir au mode normal du Coran (Échap)"
            style={{
              padding: isMobile ? "8px 10px" : "7px 14px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid rgba(201,168,76,0.55)",
              background: "linear-gradient(135deg, rgba(201,168,76,0.2) 0%, rgba(201,168,76,0.08) 100%)",
              color: "var(--gold2)",
              fontSize: isMobile ? 10 : 10,
              fontFamily: "'Cinzel',serif",
              letterSpacing: 0.5,
              cursor: "pointer",
              fontWeight: 700,
              transition: "all .15s",
              minHeight: isMobile ? 40 : 34,
              flexShrink: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <span style={{ fontSize: 11 }}>←</span>
            <span>
              {isPriorityListLabels
                ? (isMobile ? "Liste" : "LISTE AYATS")
                : (isMobile ? "Normal" : "MODE NORMAL")}
            </span>
          </button>
        </div>
      </footer>

      {/* ── Mobile Floating Pill: Always visible exit to normal mode ── */}
      {isMobile && (
        <button
          id="btn-fs-floating-back-normal"
          onClick={onExitToNormalMode || onClose}
          className="fs-floating-back-btn"
          title={isPriorityListLabels ? "Passer à la liste des versets" : "Retour au mode de lecture normal"}
          style={{
            position: "fixed",
            bottom: "calc(64px + env(safe-area-inset-bottom, 0px))",
            left: 10,
            zIndex: 35,
            background: "rgba(16, 20, 30, 0.95)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            border: "1px solid rgba(201, 168, 76, 0.6)",
            borderRadius: 20,
            padding: "6px 12px",
            color: "var(--gold2)",
            fontSize: 11,
            fontFamily: "'Cinzel', serif",
            fontWeight: 700,
            letterSpacing: 0.6,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            boxShadow: "0 6px 18px rgba(0,0,0,0.6)",
          }}
        >
          <span style={{ fontSize: 13, lineHeight: 1 }}>←</span>
          <span>{isPriorityListLabels ? "Liste Ayats" : "Mode Normal"}</span>
        </button>
      )}

      {/* ── Live Swipe Action Indicator & Cancel Button ── */}
      <SwipeActionIndicator
        preview={fsSwipePreview}
        onCancel={handleCancelFsSwipe}
      />

      {/* ── Tajweed Color Customizer Modal ── */}
      <TajweedColorPickerModal
        isOpen={showColorPickerModal}
        onClose={() => setShowColorPickerModal(false)}
      />
    </div>
  );
}
