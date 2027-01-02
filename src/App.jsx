import { isQalqala, getMaddType, isIzhar, isIdgham, getTajweedStyleForChar, resolveTajweedRenderOptions, buildAyatTajweedContext, getTajweedWordCharEntries } from "./utils/tajweedRules.js";
import { persistCurrentRoute } from "./utils/startupRoute.js";
import { createPortal } from "react-dom";
const normalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

import { masteryColor } from "./components/common/Mastery.jsx";
import { stopQuranAudioForFullscreen } from "./utils/fullScreenAudio.js";
import {
  addWordsToGlobalWordType,
  applyPartTemplate,
  assignPartToGroup,
  buildGlobalPhraseWordMap,
  buildGlobalWordVisualStyle,
  buildWordTypeLookupMap,
  clearPartTemplate,
  computeRootHighlightMap,
  createDefaultGlobalWordTypes,
  createGlobalWordTypeEntry,
  deleteGlobalWordTypeEntry,
  getAyatSelectionKey,
  importGlobalWordTypesFromServerData,
  isPartGroupSelectionForAyat,
  removeLearningPartFromEntry,
  removeWordFromGlobalWordType,
  resolveEffectivePartColor,
  resolveGlobalWordStyle,
  resolveWordRootHighlight,
  restoreDefaultGlobalWordTypes,
  restoreDeletedLearningPartToEntry,
  toggleWordInGlobalWordType,
  unassignGroupParts,
  unassignPartFromGroup,
  updateGlobalWordTypeEntry,
} from "./utils/partGroupSelection.js";
const INLINE_GROUP_PALETTE = ["#5bc8f5", "#ffd166", "#4caf81", "#ff7eb3", "#c878ff", "#f4a261"];
const DISMISSED_INLINE_HINTS_PREFERENCE = "dismissedInlineHints";
import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense, lazy } from "react";
import { Provider, useSelector, useDispatch, shallowEqual } from "react-redux";
import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation, useNavigationType } from "react-router-dom";
import { getRedirectResult, onAuthStateChanged, signOut } from "firebase/auth";

import { store, sel, act, uiActions, quranActions, playerActions, learnActions, collectionsActions, voiceActions, goalsActions, revisionActions, errorActions, offlineActions, setLDataThunk, rehydrateAccountState } from "./store.js";
import { TOMBSTONE_SCOPES, recordLocalTombstone } from "./utils/syncTombstones.js";
import { activateAccountStorageScope, deactivateAccountStorageScope, getActiveStorageUid } from "./utils/accountStorageIsolation.js";
import { firebaseAuth, browserPopupRedirectResolver } from "./firebase.js";
import { StyleTag } from "./components/common/StyleTag.jsx";
import { ArabicKeyboard, ArabicKeyboardContext, useArabicKeyboard } from "./components/common/ArabicKeyboard.jsx";
import {
  AnimatedPage,
  PageTransitionProgressBar,
  AnimatedSubmenu,
  AnimatedCollapsible,
  INLINE_COLLAPSIBLE_CLOSE_MS,
  SUBMENU_OPEN_DURATION_MS,
  getPostAnimationScrollBehavior,
  getSubmenuAnimationDelayMs,
  prefersReducedMotion,
  smoothScrollElementToContainerTop,
  useAnimatedPresence,
} from "./components/common/AnimatedWrappers.jsx";
import {
  captureAyatTransitionOrigin,
  captureFullscreenTransitionOrigin,
  playFullscreenExitFlip,
} from "./utils/fullscreenTransition.js";
import { InlineWordDiscovery } from "./components/common/InlineWordDiscovery.jsx";
import {
  isDiscoveryActive,
  toggleDiscoveryForAyat,
  closeDiscoveryForAyat,
  revealNextDiscoveryWord,
  hideLastDiscoveryWord,
  toggleDiscoveryWordIndex,
  revealAllDiscoveryWords,
  hideAllDiscoveryWords,
  getDiscoverySnapshot,
} from "./utils/inlineWordDiscovery.js";
import { applyTooltipsEnabled } from "./utils/tooltipManager.js";
import { ArabicHighlightedStatic, PlayingArabicHighlighted } from "./components/common/ArabicHighlighted.jsx";
import { MasteryBar, MasteryBadge, MasteryDebug, computeMastery, computeDisplayedPartMastery } from "./components/common/Mastery.jsx";
import { BeginnerGuideBanner } from "./components/common/BeginnerGuideBanner.jsx";
import { SwipeActionIndicator } from "./components/common/SwipeActionIndicator.jsx";
import {
  getUxProfile,
  getUxModeClassName,
  getAppRootClassNames,
  isSimplifiedUxMode,
  getNavigationTabs,
  getPlayerConfig,
  getSidebarConfig,
  isPriority3DProfile,
  resolveQuranEntryNavigation,
  QURAN_READING_TIERS,
} from "./utils/uxProfileManager.js";
import { initNotificationScheduler } from "./utils/scheduledNotifications.js";
import { OfflineLoader } from "./components/common/OfflineLoader.jsx";
import { PWAInstallButton } from "./components/common/PWAInstallButton.jsx";
import { NavigationHistory } from "./components/common/NavigationHistory.jsx";
import { OfflineIndicator } from "./components/common/OfflineIndicator.jsx";
import { getPlayableAudioUrl, getStorageUsage, getAllSurahsOfflineStatus } from "./utils/offlineManager.js";
const ArchitecturePdfModal = lazy(() => import("./components/common/ArchitecturePdfModal.jsx").then(m => ({ default: m.ArchitecturePdfModal })));
import { SurahHeader } from "./components/common/SurahHeader.jsx";
import { VersePresentationPicker } from "./components/common/VersePresentationPicker.jsx";
import { EditableUiSlot, FastUiSlot } from "./components/common/EditableUiSlot.jsx";
import { UiElementPositionRestorer } from "./components/common/UiElementPositionRestorer.jsx";
import { isElementVisible } from "./utils/uiVisibilityManager.js";
import { buildVersePresentationStyle, resolveVersePresentation } from "./utils/versePresentationModes.js";
import { ErrorBoundary } from "./components/common/ErrorBoundary.jsx";
import { safeGetItem, safeSetItem, safeRemoveItem } from "./utils/safeStorage.js";
import { QURAN_PREFERENCE_STORAGE_KEYS } from "./utils/syncUtils.js";
import {
  DEFAULT_AYAT_FONT_SIZE,
  MIN_AYAT_FONT_SIZE,
  MAX_AYAT_FONT_SIZE,
  buildAyatIndexByNumber,
  estimateAyatVirtualItemHeight,
  buildAyatVirtualLayout,
  findAyatVirtualIndexAtOffset,
  getAyatVirtualRange,
  getAyatVirtualRangeAroundIndex,
} from "./utils/readingPerformance.js";
import { getSavedSessionUser, saveSessionUser, clearSessionUser, shouldRestoreSavedSession, isCloudSyncEligible, consumeGoogleRedirectRoute, hasPendingGoogleRedirect, clearPendingGoogleRedirect } from "./utils/authManager.js";
import { startFirebaseAuthBootstrap, AUTH_BOOTSTRAP_TIMEOUT_MS } from "./utils/authBootstrap.js";
import { logGoogleAuthDiagnostic, getGoogleAuthErrorDetails } from "./utils/googleAuthDiagnostics.js";
import { nativeSignOut } from "./utils/nativeAuth.js";

import { LoginScreen } from "./components/sync/LoginScreen.jsx";
import { SyncConsole } from "./components/sync/SyncConsole.jsx";

const CollectionsPage = lazy(() => import("./components/pages/CollectionsPage.jsx").then((m) => ({ default: m.CollectionsPage })));
const DashboardPage = lazy(() => import("./components/pages/DashboardPage.jsx").then((m) => ({ default: m.DashboardPage })));
const RevisionMetadataPage = lazy(() => import("./components/pages/RevisionMetadataPage.jsx").then((m) => ({ default: m.RevisionMetadataPage })));
const AyatMasteryGuidePage = lazy(() => import("./components/pages/AyatMasteryGuidePage.jsx").then((m) => ({ default: m.AyatMasteryGuidePage })));
const TrainingPage = lazy(() => import("./components/pages/TrainingPage.jsx").then((m) => ({ default: m.TrainingPage })));
const RevisionPage = lazy(() => import("./components/pages/RevisionPage.jsx").then((m) => ({ default: m.RevisionPage })));



const QuranBookPage = lazy(() => import("./components/pages/QuranBookPage.jsx").then((m) => ({ default: m.QuranBookPage })));
const QuranBook3DPage = lazy(() => import("./components/pages/QuranBook3DPage.jsx").then((m) => ({ default: m.QuranBook3DPage })));
const PrononciationPage = lazy(() => import("./components/pages/PrononciationPage.jsx").then((m) => ({ default: m.PrononciationPage })));
const GlossairePage = lazy(() => import("./components/pages/GlossairePage.jsx").then((m) => ({ default: m.GlossairePage })));
const RecordingsPage = lazy(() => import("./components/pages/RecordingsPage.jsx").then((m) => ({ default: m.RecordingsPage })));
const OfflinePage = lazy(() => import("./components/pages/OfflinePage.jsx").then((m) => ({ default: m.OfflinePage })));

const AyatFullScreenModal = lazy(() => import("./components/common/AyatFullScreenModal.jsx").then((m) => ({ default: m.AyatFullScreenModal })));
const HeaderToolsModal = lazy(() => import("./components/common/HeaderToolsModal.jsx").then((m) => ({ default: m.HeaderToolsModal })));
const ScheduledRemindersModal = lazy(() => import("./components/common/ScheduledRemindersModal.jsx").then((m) => ({ default: m.ScheduledRemindersModal })));
const UxModeSelectorModal = lazy(() => import("./components/common/UxModeSelectorModal.jsx").then((m) => ({ default: m.UxModeSelectorModal })));
const UxLevelWizardModal = lazy(() => import("./components/common/UxLevelWizardModal.jsx").then((m) => ({ default: m.UxLevelWizardModal })));
const ChildUnlockQuranCelebrationModal = lazy(() => import("./components/common/ChildUnlockQuranCelebrationModal.jsx").then((m) => ({ default: m.ChildUnlockQuranCelebrationModal })));
const PlayerAudioOptionsModal = lazy(() => import("./components/common/PlayerAudioOptionsModal.jsx").then((m) => ({ default: m.PlayerAudioOptionsModal })));
const UiElementsVisibilityModal = lazy(() => import("./components/common/UiElementsVisibilityModal.jsx").then((m) => ({ default: m.UiElementsVisibilityModal })));
const UiEditToolbar = lazy(() => import("./components/common/UiEditToolbar.jsx").then((m) => ({ default: m.UiEditToolbar })));
const RappelWidget = lazy(() => import("./components/common/RappelWidget.jsx").then((m) => ({ default: m.RappelWidget })));
const NotificationToast = lazy(() => import("./components/common/NotificationToast.jsx").then((m) => ({ default: m.NotificationToast })));
const OptionsModal = lazy(() => import("./components/sync/OptionsModal.jsx").then((m) => ({ default: m.OptionsModal })));
const CloudSyncManager = lazy(() => import("./components/sync/CloudSyncManager.jsx").then((m) => ({ default: m.CloudSyncManager })));
const CollectionModal = lazy(() => import("./components/collections/CollectionModal.jsx").then((m) => ({ default: m.CollectionModal })));
const GlobalWordColorsModal = lazy(() => import("./components/common/GlobalWordColorsModal.jsx").then((m) => ({ default: m.GlobalWordColorsModal })));


function QuranPerformanceSwitch({ id, label, description, checked, onToggle }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16,
      padding: "13px 0", borderBottom: "1px solid var(--border)",
    }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ color: "var(--text)", fontSize: 11, fontWeight: 700, letterSpacing: ".7px" }}>{label}</div>
        <div style={{ color: "var(--text3)", fontSize: 10, lineHeight: 1.5, marginTop: 4 }}>{description}</div>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={Boolean(checked)}
        onClick={onToggle}
        style={{
          width: 46, height: 26, padding: 3, border: 0, borderRadius: 20,
          flexShrink: 0, cursor: "pointer", position: "relative",
          background: checked ? "var(--teal)" : "var(--surface3)",
          transition: "background .18s ease",
        }}
      >
        <span style={{
          display: "block", width: 20, height: 20, borderRadius: "50%",
          background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.25)",
          transform: checked ? "translateX(20px)" : "translateX(0)",
          transition: "transform .18s ease",
        }} />
      </button>
    </div>
  );
}

function QuranPerformanceModal({ isOpen, onClose }) {
  const dispatch = useDispatch();
  const enableTimestamps = useSelector(sel.enableTimestamps);
  const enableLetterByLetter = useSelector(sel.enableLetterByLetter);
  const enableAnimations = useSelector(sel.enableAnimations);
  const enableHeavyCompute = useSelector(sel.enableHeavyCompute);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const values = [enableTimestamps, enableLetterByLetter, enableAnimations, enableHeavyCompute];
  const performanceModeActive = values.every(value => !value);
  const fullQualityActive = values.every(Boolean);
  const statusLabel = performanceModeActive
    ? "Mode performance actif"
    : fullQualityActive
      ? "Qualité complète active"
      : "Configuration personnalisée";

  const applyPreset = (enabled) => {
    if (enableTimestamps !== enabled) dispatch(uiActions.toggleEnableTimestamps());
    if (enableLetterByLetter !== enabled) dispatch(uiActions.toggleEnableLetterByLetter());
    if (enableAnimations !== enabled) dispatch(uiActions.toggleEnableAnimations());
    if (enableHeavyCompute !== enabled) dispatch(uiActions.toggleEnableHeavyCompute());
  };

  return (
    <div
      data-testid="quran-performance-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: "fixed", inset: 0, zIndex: 2600, padding: 16,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(0,0,0,.72)", boxSizing: "border-box",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quran-performance-title"
        style={{
          width: "100%", maxWidth: 560, maxHeight: "min(88dvh, 760px)",
          overflowY: "auto", overscrollBehavior: "contain",
          borderRadius: 16, background: "var(--surface)",
          border: "1px solid var(--border2)",
          boxShadow: "0 18px 60px rgba(0,0,0,.5)",
          padding: "18px 20px 22px", boxSizing: "border-box",
        }}
      >
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 12, paddingBottom: 14, borderBottom: "1px solid var(--border)",
        }}>
          <div>
            <div id="quran-performance-title" style={{
              color: "var(--gold2)", fontFamily: "'Cinzel',serif",
              fontSize: 13, fontWeight: 700, letterSpacing: 1.2,
            }}>Performance de la page Coran</div>
            <div style={{ color: "var(--text3)", fontSize: 10, marginTop: 4 }}>
              Contrôle des traitements qui sollicitent le plus le lecteur.
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les options de performance"
            style={{
              width: 34, height: 34, borderRadius: 9, flexShrink: 0,
              border: "1px solid var(--border2)", background: "var(--surface2)",
              color: "var(--text)", cursor: "pointer", fontSize: 18,
            }}
          >×</button>
        </div>

        <div style={{
          display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap",
          padding: "14px 0 10px",
        }}>
          <span style={{ color: "var(--text3)", fontSize: 10 }}>ÉTAT ACTUEL</span>
          <span
            data-testid="quran-performance-status"
            style={{
              padding: "5px 9px", borderRadius: 20,
              background: performanceModeActive ? "rgba(45,180,145,.14)" : "var(--surface2)",
              border: "1px solid var(--border2)",
              color: performanceModeActive ? "var(--teal2)" : "var(--text)",
              fontSize: 10, fontWeight: 700,
            }}
          >{statusLabel}</span>
        </div>

        <div style={{ color: "var(--text2)", fontSize: 11, lineHeight: 1.6, marginBottom: 12 }}>
          Le mode performance coupe les effets et calculs facultatifs. La lecture, la navigation,
          les données d’apprentissage et les progressions enregistrées sont conservées.
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
          <button
            id="quran-performance-enable-preset"
            type="button"
            onClick={() => applyPreset(false)}
            style={{
              minHeight: 42, padding: "10px 12px", border: "1px solid var(--teal)",
              borderRadius: 9, background: "rgba(45,180,145,.13)",
              color: "var(--teal2)", fontSize: 10, fontWeight: 800,
              letterSpacing: ".5px", cursor: "pointer",
            }}
          >ACTIVER LE MODE PERFORMANCE</button>
          <button
            id="quran-performance-full-quality-preset"
            type="button"
            onClick={() => applyPreset(true)}
            style={{
              minHeight: 42, padding: "10px 12px", border: "1px solid var(--border2)",
              borderRadius: 9, background: "var(--surface2)",
              color: "var(--text)", fontSize: 10, fontWeight: 800,
              letterSpacing: ".5px", cursor: "pointer",
            }}
          >RÉTABLIR LA QUALITÉ COMPLÈTE</button>
        </div>

        <div style={{
          marginTop: 18, color: "var(--gold2)", fontFamily: "'Cinzel',serif",
          fontSize: 10, letterSpacing: 1.3,
        }}>RÉGLAGES INDIVIDUELS</div>
        <QuranPerformanceSwitch
          id="quran-performance-timestamps"
          label="TIMESTAMPS AUDIO"
          description="Désactive le chargement automatique des repères audio synchronisés."
          checked={enableTimestamps}
          onToggle={() => dispatch(uiActions.toggleEnableTimestamps())}
        />
        <QuranPerformanceSwitch
          id="quran-performance-letter-by-letter"
          label="LETTRE PAR LETTRE"
          description="Désactive le surlignage animé de chaque caractère pendant la récitation."
          checked={enableLetterByLetter}
          onToggle={() => dispatch(uiActions.toggleEnableLetterByLetter())}
        />
        <QuranPerformanceSwitch
          id="quran-performance-animations"
          label="ANIMATIONS DE TRANSITION"
          description="Supprime les animations entre les pages pour une navigation plus directe."
          checked={enableAnimations}
          onToggle={() => dispatch(uiActions.toggleEnableAnimations())}
        />
        <QuranPerformanceSwitch
          id="quran-performance-heavy-compute"
          label="CALCULS AVANCÉS"
          description="Désactive les calculs de maîtrise et les statistiques coûteuses des sourates."
          checked={enableHeavyCompute}
          onToggle={() => dispatch(uiActions.toggleEnableHeavyCompute())}
        />
        <div style={{ color: "var(--text3)", fontSize: 9, lineHeight: 1.5, marginTop: 14 }}>
          Chaque réglage est mémorisé sur cet appareil et synchronisé avec les préférences du compte.
        </div>
      </section>
    </div>
  );
}


import { Submenu } from "./components/modes/Submenu.jsx";

import { parseVoiceCommand, SURAH_NAMES } from "./utils/voiceCommand.js";
import { normalizeArabic, diffRecitation } from "./utils/recitationDiff.js";
import { splitArabicWords, splitArabicChars, splitArabicClusters, stripDiacritics, stripBasmalaFromAyah, wordTranslit, calcDifficulty, calcPhase, arabicRoot, ARABIC_ROOTS, SURAH_INFO } from "./utils/arabicUtils.js";
import { segmentAyatTranslation } from "./utils/translationUtils.js";
import { ERROR_CODES, withErrorRecovery } from "./utils/errorManager.js";
import { safePlayAudio, safePauseAudio, safeLoadAudio, playWhenAudioReady, isAudioAbortError, applyAudioPlaybackRate } from "./utils/safeAudioPlayer.js";
import { useSyncedAudioPlaybackRate } from "./hooks/useSyncedAudioPlaybackRate.js";
import { PlaybackSpeedControl } from "./components/audio/PlaybackSpeedControl.jsx";
import { parseQuranRoute, buildQuranRoute } from "./utils/routeManager.js";
import {
  resolveMenuSurahSelection,
  resolveFullScreenAyatSelection,
  resolveReduxToUrlSync,
  resolveQuranReadingStateFromRoute,
  isQuranReadingStateAligned,
  isModePositionConsistentWithSurah,
  isQuranRouteConsistent,
} from "./utils/fullScreenNavigation.js";
import {
  clampHizbNumber,
  getHizbForSurahAyah,
  getHizbBounds,
  getHizbPages,
  getHizbSegments,
  getSurahsForHizb,
  isCrossSurahHizb,
  getHizbsForSurah,
  buildCrossSurahHizbAyats,
  fetchCrossSurahHizbAyats,
  ayahsBelongToSurah,
} from "./utils/hizbUtils.js";
import {
  clampQuarterHizbNumber,
  getQuarterHizbForSurahAyah,
  getQuarterFractionMeta,
  getQuarterHizbBounds,
  getQuarterHizbSegments,
  getSurahsForQuarterHizb,
  getQuarterHizbsForSurah,
  buildCrossSurahQuarterHizbAyats,
  fetchCrossSurahQuarterHizbAyats,
} from "./utils/quarterHizbUtils.js";
import {
  STUDY_RECENCY_TIER_LIST,
  STUDY_RECENCY_FILTERS,
  getStudyRecencyInfo,
  matchesStudyRecencyFilter,
  computeStudyRecencySummary,
} from "./utils/studyRecency.js";
import {
  API, AUDIO_CDN_ROOT, RECITATORS, TRANS_EDITIONS, TRANS_LABELS,
  fetchSurahs, fetchSurahTranslation, fetchSurahWbw, fetchAyats, fetchSurahSimple, fetchSurahDefault,
  fetchSurahMeta, fetchAyahMeta, fetchQuranPage, fetchPageMeta,
  loadTimestampsForSurah, fixChars, getAudioBase, getReciterBitrate, getGlobalRecitator, setGlobalRecitator,
  fetchOfficialBitrates, markBitrateBad, setReciterBitrate, bitrateOrderFor, quranMemCache, parseTimestampsFile, importAyatTimestampsFile
} from "./utils/reciterAudio.js";
import { DATA_KEYS, getDeviceId, mergeLearnData, mergeActivity, mergeCollections } from "./utils/syncUtils.js";
import { useToRevise, toggleWordInRevision } from "./utils/toRevise.js";
import { getReviseTimeColor, getWordReviseDate } from "./utils/reviseColorGradient.js";
import { SilenceReviseControl } from "./components/audio/SilenceReviseControl.jsx";
import { TajweedAudioCoachControl } from "./components/audio/TajweedAudioCoachControl.jsx";
import { TajweedCoachAnnouncementHUD } from "./components/audio/TajweedCoachAnnouncementHUD.jsx";
import {
  extractAyatTajweedTimestamps,
  speakTajweedAnnouncement,
  stopTajweedSpeech
} from "./utils/tajweedAudioCoach.js";
import {
  hasAyatTimestamps,
  extractWordTimings,
  resolveSilencedWordIndices,
  resolveHighlightedSilencedWords,
  computeSilenceIntervals,
  findActiveSilenceInterval,
  calculateNextPlaybackTime,
  generateRandomPassageWordIndices,
} from "./utils/audioSilenceManager.js";
import {
  detectSwipeGesture,
  resolveQuranSwipeNavigation,
  computeQuranSwipePreview,
  isInteractiveElement,
  resolveActiveAyatNumber,
  computeSurahSwipeNavigation,
  computeSurahNavigationByDirection,
  calculateTouchDistance,
  detectPinchGesture,
  detectPlayerGesture,
  detectEdgeSwipeGesture,
  createPendingSwipeScrollTarget,
  resolvePendingSwipeAyatForSurah,
  shouldResetVirtualWindowForSurah,
  resolveSettledSwipeScrollElement,
} from "./utils/swipeNavigation.js";

function StartupLoadingScreen({ "data-testid": testId = "app-startup-loading", overlay = false }) {
  return (
    <div
      data-testid={testId}
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        ...(overlay
          ? { position: "fixed", inset: 0, zIndex: 99999 }
          : { minHeight: "100vh" }),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: 24,
        background: "#0c0e14",
        color: "#e8e4d8",
        fontFamily: "Georgia,serif",
        textAlign: "center",
        boxSizing: "border-box",
      }}
    >
      <div aria-hidden="true" style={{ fontSize: 42, lineHeight: 1, color: "#c9a84c" }}>☽</div>
      <div style={{ fontFamily: "Georgia,serif", fontSize: 12, fontWeight: 700, letterSpacing: 5, color: "#e8c96e" }}>QURANAI</div>
      <div style={{ width: 148, height: 2, overflow: "hidden", borderRadius: 2, background: "#2a2f40" }}>
        <div style={{ width: "45%", height: "100%", borderRadius: 2, background: "#c9a84c", animation: "quranai-startup-progress 1.2s ease-in-out infinite alternate" }} />
      </div>
      <div style={{ fontFamily: "Georgia,serif", fontSize: 9, letterSpacing: 2, color: "#6e6659" }}>CHARGEMENT DU LECTEUR…</div>
    </div>
  );
}

function StartupRouteReady({ onReady }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}

function AppInner({ currentUser, onSignOut }) {
  const dispatch = useDispatch();
  const [settledSurahNum, setSettledSurahNum] = useState(null);
  const settledSurahNumRef = useRef(settledSurahNum);
  settledSurahNumRef.current = settledSurahNum;
  const [initialRouteReady, setInitialRouteReady] = useState(false);
  const [book3dReady, setBook3dReady] = useState(false);
  const [initialScreenReady, setInitialScreenReady] = useState(false);
  const markInitialRouteReady = useCallback(() => setInitialRouteReady(true), []);
  const markBook3dReady = useCallback(() => setBook3dReady(true), []);
  const [partSelectGroupId, setPartSelectGroupId] = useState(null); // sélection de plages de mots (création de partie)
  const [partSelectTemplateId, setPartSelectTemplateId] = useState("");
  const [partTemplateAssignTarget, setPartTemplateAssignTarget] = useState(null);
  useEffect(() => {
    if (!partTemplateAssignTarget) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPartTemplateAssignTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [partTemplateAssignTarget]);
  const [partDeleteAyatKey, setPartDeleteAyatKey] = useState(null);
  useEffect(() => {
    if (!partDeleteAyatKey) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPartDeleteAyatKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [partDeleteAyatKey]);
  const [partGroupSelectionId, setPartGroupSelectionId] = useState(null);
  const [partGroupSelectionAyat, setPartGroupSelectionAyat] = useState(null);
  const [disableAyatAutoScroll, setDisableAyatAutoScroll] = useState(() => safeGetItem("quran_disable_ayat_auto_scroll", false) === true);
  useEffect(() => { safeSetItem("quran_disable_ayat_auto_scroll", disableAyatAutoScroll); }, [disableAyatAutoScroll]);
  const [globalPartGroups, setGlobalPartGroups] = useState(() => { const value = safeGetItem("quran_global_part_groups", []); return Array.isArray(value) ? value : []; });
  const [globalWordColors, setGlobalWordColors] = useState(() => { const value = safeGetItem("quran_global_word_colors", {}); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; });
  const [globalWordStyles, setGlobalWordStyles] = useState(() => { const value = safeGetItem("quran_global_word_styles", {}); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; });
  const [globalWordRules, setGlobalWordRules] = useState(() => { const value = safeGetItem("quran_global_word_rules", []); return Array.isArray(value) ? value : []; });
  const [globalWordTypes, setGlobalWordTypes] = useState(() => {
    const value = safeGetItem("quran_global_word_types", null);
    return Array.isArray(value) ? value : createDefaultGlobalWordTypes();
  });
  const [rootHighlightScope, setRootHighlightScope] = useState(() => {
    const value = safeGetItem("quran_root_highlight_scope", "none");
    return ["none", "ayat", "page", "hizb"].includes(value) ? value : "none";
  });
  const [rootInfoTabOpen, setRootInfoTabOpen] = useState(() => safeGetItem("quran_root_info_tab_open", true) !== false);
  const [selectedHighlightRoot, setSelectedHighlightRoot] = useState(null);
  const [revealedGlobalWords, setRevealedGlobalWords] = useState({});
  const [globalPhrasePatterns, setGlobalPhrasePatterns] = useState(() => { const value = safeGetItem("quran_global_phrase_patterns", []); return Array.isArray(value) ? value : []; });
  const [globalPartTemplates, setGlobalPartTemplates] = useState(() => { const value = safeGetItem("quran_global_part_templates", []); return Array.isArray(value) ? value : []; });
  const [selectedGlobalWordColor, setSelectedGlobalWordColor] = useState("#ffd166");
  const [selectedGlobalWordTypeId, setSelectedGlobalWordTypeId] = useState(null);
  const globalWordTypeMap = useMemo(() => buildWordTypeLookupMap(globalWordTypes, normalizeAr), [globalWordTypes]);
  const activeGlobalWordType = useMemo(
    () => (Array.isArray(globalWordTypes) ? globalWordTypes.find((item) => item && item.id === selectedGlobalWordTypeId) || null : null),
    [globalWordTypes, selectedGlobalWordTypeId]
  );
  const [globalWordColorsModalTarget, setGlobalWordColorsModalTarget] = useState(null);
  const [inlineGroupCreate, setInlineGroupCreate] = useState(null);
  const [inlineGroupEdit, setInlineGroupEdit] = useState(null);
  const [showInlineGroupControls, setShowInlineGroupControls] = useState(() => safeGetItem("quran_show_inline_group_controls", true) !== false);
  useEffect(() => { safeSetItem("quran_show_inline_group_controls", showInlineGroupControls); }, [showInlineGroupControls]);
  const [discoveryShowParts, setDiscoveryShowParts] = useState(() => safeGetItem("quran_discovery_show_parts", true) !== false);
  useEffect(() => { safeSetItem("quran_discovery_show_parts", discoveryShowParts); }, [discoveryShowParts]);
  const [tooltipsEnabled, setTooltipsEnabled] = useState(() => safeGetItem("quran_tooltips_enabled", true) !== false);
  const tooltipsEnabledRef = useRef(tooltipsEnabled);
  useEffect(() => {
    tooltipsEnabledRef.current = tooltipsEnabled;
    safeSetItem("quran_tooltips_enabled", tooltipsEnabled);
    return applyTooltipsEnabled(tooltipsEnabled);
  }, [tooltipsEnabled]);
  const [minimalistGroupsMode, setMinimalistGroupsMode] = useState(() => safeGetItem("quran_minimalist_groups_mode", false) === true);
  useEffect(() => { safeSetItem("quran_minimalist_groups_mode", minimalistGroupsMode); }, [minimalistGroupsMode]);
  const [inlineIconsPosition, setInlineIconsPosition] = useState(() => {
    const saved = safeGetItem("quran_inline_icons_position", "center");
    return saved === "left" || saved === "center" || saved === "right" ? saved : "center";
  });
  useEffect(() => { safeSetItem("quran_inline_icons_position", inlineIconsPosition); }, [inlineIconsPosition]);
  const [listFullscreen, setListFullscreen] = useState(() => safeGetItem("quran_list_fullscreen", false) === true);
  useEffect(() => { safeSetItem("quran_list_fullscreen", listFullscreen); }, [listFullscreen]);
  const toggleListFullscreen = useCallback(() => {
    setListFullscreen((prev) => {
      const next = !prev;
      if (next) setShowHeaderBarsMenu(false);
      return next;
    });
  }, []);
  const [dismissedInlineHints, setDismissedInlineHints] = useState(() => {
    const saved = safeGetItem(QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints, {});
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  });
  const dismissedInlineHintsRef = useRef(dismissedInlineHints);
  useEffect(() => {
    dismissedInlineHintsRef.current = dismissedInlineHints;
    safeSetItem(QURAN_PREFERENCE_STORAGE_KEYS[DISMISSED_INLINE_HINTS_PREFERENCE], dismissedInlineHints);
  }, [dismissedInlineHints]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const restoreDismissedInlineHints = () => {
      const saved = safeGetItem(QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints, {});
      const restored = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
      dismissedInlineHintsRef.current = restored;
      setDismissedInlineHints(restored);
    };
    window.addEventListener("quran:preferences-restored", restoreDismissedInlineHints);
    return () => window.removeEventListener("quran:preferences-restored", restoreDismissedInlineHints);
  }, []);
  const [inlineGroupFeedback, setInlineGroupFeedback] = useState(null);
  const inlineGroupFeedbackTimerRef = useRef(null);
  useEffect(() => () => {
    if (inlineGroupFeedbackTimerRef.current) clearTimeout(inlineGroupFeedbackTimerRef.current);
  }, []);
  const showInlineGroupFeedback = useCallback((ayatKey, feedback, durationMs = 6000) => {
    if (inlineGroupFeedbackTimerRef.current) {
      clearTimeout(inlineGroupFeedbackTimerRef.current);
      inlineGroupFeedbackTimerRef.current = null;
    }
    if (!feedback || (feedback.dismissKey && dismissedInlineHintsRef.current?.[feedback.dismissKey]) || (feedback.dismissKey && !tooltipsEnabledRef.current)) {
      setInlineGroupFeedback(null);
      return;
    }
    setInlineGroupFeedback({ ayatKey, ...feedback });
    if (durationMs > 0) {
      inlineGroupFeedbackTimerRef.current = setTimeout(() => {
        setInlineGroupFeedback(curr => (curr?.ayatKey === ayatKey && curr?.message === feedback.message ? null : curr));
      }, durationMs);
    }
  }, []);
  const dismissInlineHint = useCallback((dismissKey, ayatKey) => {
    if (!dismissKey || dismissedInlineHintsRef.current?.[dismissKey] === true) return;
    const nextDismissedInlineHints = { ...dismissedInlineHintsRef.current, [dismissKey]: true };
    dismissedInlineHintsRef.current = nextDismissedInlineHints;
    safeSetItem(QURAN_PREFERENCE_STORAGE_KEYS[DISMISSED_INLINE_HINTS_PREFERENCE], nextDismissedInlineHints);
    setDismissedInlineHints(nextDismissedInlineHints);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("quran:preferences-updated"));
    }
    if (inlineGroupFeedbackTimerRef.current) {
      clearTimeout(inlineGroupFeedbackTimerRef.current);
      inlineGroupFeedbackTimerRef.current = null;
    }
    setInlineGroupFeedback(curr => (curr?.ayatKey === ayatKey && curr?.dismissKey === dismissKey ? null : curr));
  }, []);
  useEffect(() => { safeSetItem("quran_global_part_groups", globalPartGroups); }, [globalPartGroups]);
  useEffect(() => { safeSetItem("quran_global_word_colors", globalWordColors); }, [globalWordColors]);
  useEffect(() => { safeSetItem("quran_global_word_styles", globalWordStyles); }, [globalWordStyles]);
  useEffect(() => { safeSetItem("quran_global_word_rules", globalWordRules); }, [globalWordRules]);
  useEffect(() => { safeSetItem("quran_global_word_types", globalWordTypes); }, [globalWordTypes]);
  useEffect(() => { safeSetItem("quran_root_highlight_scope", rootHighlightScope); }, [rootHighlightScope]);
  useEffect(() => { safeSetItem("quran_root_info_tab_open", rootInfoTabOpen); }, [rootInfoTabOpen]);
  useEffect(() => { safeSetItem("quran_global_phrase_patterns", globalPhrasePatterns); }, [globalPhrasePatterns]);
  useEffect(() => { safeSetItem("quran_global_part_templates", globalPartTemplates); }, [globalPartTemplates]);
  const lastGlobalPrefsSnapshotRef = useRef(null);
  useEffect(() => {
    const snapshot = JSON.stringify({
      disableAyatAutoScroll,
      showInlineGroupControls,
      discoveryShowParts,
      tooltipsEnabled,
      minimalistGroupsMode,
      inlineIconsPosition,
      listFullscreen,
      globalPartGroups,
      globalWordColors,
      globalWordStyles,
      globalWordRules,
      globalWordTypes,
      rootHighlightScope,
      rootInfoTabOpen,
      globalPhrasePatterns,
      globalPartTemplates,
    });
    if (lastGlobalPrefsSnapshotRef.current === null) {
      lastGlobalPrefsSnapshotRef.current = snapshot;
      return;
    }
    if (lastGlobalPrefsSnapshotRef.current === snapshot) return;
    lastGlobalPrefsSnapshotRef.current = snapshot;
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, [
    disableAyatAutoScroll,
    showInlineGroupControls,
    discoveryShowParts,
    tooltipsEnabled,
    minimalistGroupsMode,
    inlineIconsPosition,
    listFullscreen,
    globalPartGroups,
    globalWordColors,
    globalWordStyles,
    globalWordRules,
    globalWordTypes,
    rootHighlightScope,
    rootInfoTabOpen,
    globalPhrasePatterns,
    globalPartTemplates,
  ]);
  useEffect(() => {
    const restoreGlobalPreferences = () => {
      const nextDisableAutoScroll = safeGetItem("quran_disable_ayat_auto_scroll", false) === true;
      const nextShowInlineGroupControls = safeGetItem("quran_show_inline_group_controls", true) !== false;
      const nextDiscoveryShowParts = safeGetItem("quran_discovery_show_parts", true) !== false;
      const nextTooltipsEnabled = safeGetItem("quran_tooltips_enabled", true) !== false;
      const nextMinimalistGroupsMode = safeGetItem("quran_minimalist_groups_mode", false) === true;
      const rawInlineIconsPosition = safeGetItem("quran_inline_icons_position", "center");
      const nextListFullscreen = safeGetItem("quran_list_fullscreen", false) === true;
      const nextInlineIconsPosition = (rawInlineIconsPosition === "left" || rawInlineIconsPosition === "center" || rawInlineIconsPosition === "right")
        ? rawInlineIconsPosition
        : "center";
      const rawGroups = safeGetItem("quran_global_part_groups", []);
      const nextGroups = Array.isArray(rawGroups) ? rawGroups : [];
      const rawColors = safeGetItem("quran_global_word_colors", {});
      const nextColors = rawColors && typeof rawColors === "object" && !Array.isArray(rawColors) ? rawColors : {};
      const rawStyles = safeGetItem("quran_global_word_styles", {});
      const nextStyles = rawStyles && typeof rawStyles === "object" && !Array.isArray(rawStyles) ? rawStyles : {};
      const rawRules = safeGetItem("quran_global_word_rules", []);
      const nextRules = Array.isArray(rawRules) ? rawRules : [];
      const rawTypes = safeGetItem("quran_global_word_types", []);
      const nextTypes = Array.isArray(rawTypes) ? rawTypes : [];
      const rawScope = safeGetItem("quran_root_highlight_scope", "none");
      const nextScope = ["none", "ayat", "page", "hizb"].includes(rawScope) ? rawScope : "none";
      const nextRootInfoTabOpen = safeGetItem("quran_root_info_tab_open", true) !== false;
      const rawPhrases = safeGetItem("quran_global_phrase_patterns", []);
      const nextPhrases = Array.isArray(rawPhrases) ? rawPhrases : [];
      const rawTemplates = safeGetItem("quran_global_part_templates", []);
      const nextTemplates = Array.isArray(rawTemplates) ? rawTemplates : [];
      lastGlobalPrefsSnapshotRef.current = JSON.stringify({
        disableAyatAutoScroll: nextDisableAutoScroll,
        showInlineGroupControls: nextShowInlineGroupControls,
        discoveryShowParts: nextDiscoveryShowParts,
        tooltipsEnabled: nextTooltipsEnabled,
        minimalistGroupsMode: nextMinimalistGroupsMode,
        inlineIconsPosition: nextInlineIconsPosition,
        listFullscreen: nextListFullscreen,
        globalPartGroups: nextGroups,
        globalWordColors: nextColors,
        globalWordStyles: nextStyles,
        globalWordRules: nextRules,
        globalWordTypes: nextTypes,
        rootHighlightScope: nextScope,
        rootInfoTabOpen: nextRootInfoTabOpen,
        globalPhrasePatterns: nextPhrases,
        globalPartTemplates: nextTemplates,
      });
      setDisableAyatAutoScroll(nextDisableAutoScroll);
      setShowInlineGroupControls(nextShowInlineGroupControls);
      setDiscoveryShowParts(nextDiscoveryShowParts);
      setTooltipsEnabled(nextTooltipsEnabled);
      setMinimalistGroupsMode(nextMinimalistGroupsMode);
      setInlineIconsPosition(nextInlineIconsPosition);
      setListFullscreen(nextListFullscreen);
      setGlobalPartGroups(nextGroups);
      setGlobalWordColors(nextColors);
      setGlobalWordStyles(nextStyles);
      setGlobalWordRules(nextRules);
      setGlobalWordTypes(nextTypes);
      setRootHighlightScope(nextScope);
      setRootInfoTabOpen(nextRootInfoTabOpen);
      setGlobalPhrasePatterns(nextPhrases);
      setGlobalPartTemplates(nextTemplates);
      try {
        setShowArabicKeyboard(localStorage.getItem("quran_arabic_keyboard") === "1");
      } catch {}
    };
    window.addEventListener("quran:preferences-restored", restoreGlobalPreferences);
    window.addEventListener("quran:cloud-restored", restoreGlobalPreferences);
    return () => {
      window.removeEventListener("quran:preferences-restored", restoreGlobalPreferences);
      window.removeEventListener("quran:cloud-restored", restoreGlobalPreferences);
    };
  }, []);
 // sélection de parties existantes dans l'ayat

  // ── Selectors ──────────────────────────────────────────────────────
  const surahs          = useSelector(sel.surahs);
  const selectedSurah   = useSelector(sel.selectedSurah);
  const selectedSurahNumRef = useRef(selectedSurah?.number ?? null);
  selectedSurahNumRef.current = selectedSurah?.number ?? null;
  const ayats           = useSelector(sel.ayats);
  const loadingSurahs   = useSelector(sel.loadingSurahs);
  const loadingAyats    = useSelector(sel.loadingAyats);
  const search          = useSelector(sel.search);
  const openAyatNum     = useSelector(sel.openAyatNum);
  const openCrossAyatKey = useSelector(sel.openCrossAyatKey);
  const submenuMode     = useSelector(sel.submenuMode);
  const lastAyatBySurah = useSelector(sel.lastAyatBySurah, shallowEqual);
  const crossSurahAyatsBySurah = useSelector(sel.crossSurahAyatsBySurah, shallowEqual);
  const loadingCrossHizb = useSelector(sel.loadingCrossHizb);
  const partSelectAyat  = useSelector(sel.partSelectAyat);
  const partSelectStep  = useSelector(sel.partSelectStep);
  const partSelectStart = useSelector(sel.partSelectStart);
  const learnData       = useSelector(sel.learnData, shallowEqual);
  const collections     = useSelector(sel.collections, shallowEqual);
  const collModal       = useSelector(sel.collModal);
  const uxMode          = useSelector(sel.uxMode || ((s) => s?.ui?.uxMode || "standard"));
  const compactMode     = useSelector(sel.compactMode || ((s) => Boolean(s?.ui?.compactMode)));
  const isBeginner      = useSelector(sel.isBeginnerUx || ((s) => (s?.ui?.uxMode || "standard") === "beginner"));
  const isChild         = useSelector(sel.isChildUx || ((s) => (s?.ui?.uxMode || "standard") === "child"));
  const isQuranUnlocked = useSelector(sel.isQuranUnlockedForChild);
  const validatedLettersCount = useSelector(sel.validatedLettersCount);
  const allLettersValidated = useSelector(sel.allLettersValidated);
  const childWizardSeen = useSelector(sel.childWizardSeen);
  const showUxModeModal = useSelector(sel.showUxModeModal);
  const showUxWizard = useSelector(sel.showUxWizard);
  const showChildCelebrationModal = useSelector(sel.showChildCelebrationModal);
  const uiElementsVisibility = useSelector(sel.uiElementsVisibility);
  const showUiVisibilityModal = useSelector(sel.showUiVisibilityModal);
  const uiEditMode      = useSelector(sel.uiEditMode);
  const quranReadingTier = useSelector(sel.quranReadingTier || ((s) => s?.ui?.quranReadingTier || QURAN_READING_TIERS.LIST));
  const currentUxProfile = useMemo(() => getUxProfile(uxMode), [uxMode]);
  const navTabs          = useMemo(() => getNavigationTabs(uxMode, isQuranUnlocked), [uxMode, isQuranUnlocked]);
  const playerConfig     = useMemo(() => getPlayerConfig(uxMode), [uxMode]);
  const sidebarConfig    = useMemo(() => getSidebarConfig(uxMode), [uxMode]);
  // ── High-frequency play state → refs + version counter (avoids full re-render) ──
  const playingAyatNumRef = useRef(null);
  const isMainPlayingRef  = useRef(false);
  const mainAyatIdxRef    = useRef(0);
  const localPlayingRef   = useRef(null);
  const [playStateVer, setPlayStateVer] = useState(0);
  useEffect(() => {
    const unsub = store.subscribe(() => {
      const s = store.getState();
      mainCurrentMsRef.current = sel.mainCurrentMs(s);
      const pan = sel.playingAyatNum(s);
      const imp = sel.isMainPlaying(s);
      const mai = sel.mainAyatIdx(s);
      const lp  = sel.localPlaying(s);
      if (pan !== playingAyatNumRef.current || imp !== isMainPlayingRef.current ||
          mai !== mainAyatIdxRef.current || lp?.ayatNum !== localPlayingRef.current?.ayatNum) {
        playingAyatNumRef.current = pan;
        isMainPlayingRef.current  = imp;
        mainAyatIdxRef.current    = mai;
        localPlayingRef.current   = lp;
        setPlayStateVer(v => v + 1);
      }
    });
    return unsub;
  }, []);
  const playingAyatNum = playingAyatNumRef.current;
  const isMainPlaying  = isMainPlayingRef.current;
  const mainAyatIdx    = mainAyatIdxRef.current;
  const localPlaying   = localPlayingRef.current;
  const timestampsMapRef = useRef({});
  const tsVersionRef = useRef(0);
  const [tsVersion, setTsVersion] = useState(0);
  const timestampsMap = timestampsMapRef.current;
  const mainCurrentMsRef = useRef(0);

  const sidebarOpen     = useSelector(sel.sidebarOpen);
  const location        = useLocation();
  const navigate        = useNavigate();
  const navigationType  = useNavigationType();
  const [selMenu, setSelMenu] = useState(null); // {x,y,text} — custom context menu on ayat text selection
  const lastSelMenuRef = useRef(null);
  if (selMenu) lastSelMenuRef.current = selMenu;
  const selMenuPresence = useAnimatedPresence(Boolean(selMenu), 150);
  const [pendingSearchQuery, setPendingSearchQuery] = useState(null);
  const handleAyatContextMenu = (e) => {
    const winSel = window.getSelection ? window.getSelection() : null;
    const text = winSel ? winSel.toString().trim() : "";
    if (!text) { setSelMenu(null); return; } // no selection → let native menu show
    e.preventDefault();
    setSelMenu({ x: e.clientX, y: e.clientY, text });
  };
  const searchSelectionInCollections = () => {
    if (!selMenu?.text) return;
    setPendingSearchQuery(selMenu.text);
    setSelMenu(null);
    navigate("/collections");
  };
  const parsedRoute     = useMemo(() => parseQuranRoute(location.pathname, location.search), [location.pathname, location.search]);
  const urlSegs         = location.pathname.replace(/^\//, '').split('/');
  const activePage      = parsedRoute.activePage || urlSegs[0] || 'quran';

  // Persist the authenticated destination before the next browser startup,
  // skipping transient Quran URLs whose mode position contradicts the Surah.
  useEffect(() => {
    if (location.pathname !== "/" && isQuranRouteConsistent(location.pathname, location.search)) {
      persistCurrentRoute(location.pathname, location.search, window.localStorage);
    }
  }, [location.pathname, location.search]);
  const isBookRoute     = Boolean(parsedRoute.isBook3D || parsedRoute.isBook2D);
  const allow3D         = isElementVisible(uiElementsVisibility, "quran3dAccess");
  const urlSurahNum     = isBookRoute ? NaN : (parsedRoute.surahNum ?? parseInt(urlSegs[1]));
  const urlAyatNum      = isBookRoute ? NaN : (parsedRoute.ayatNum ?? parseInt(urlSegs[2]));
  const pendingNavTargetRef = useRef(null);
  const lastRouteLocationKeyRef = useRef(null);
  const routeNeedsRestoreRef = useRef(true);
  const routeRestorePendingKeyRef = useRef(null);
  const routeNavigationIntentRef = useRef("push");
  const pendingExplicitAyatRef = useRef(null);
  const prevPlayingAyatRef = useRef(null);

  const fullScreenSelectedAyat = useSelector(sel.fullScreenSelectedAyat);

  // ── Sync URL ux, compact, uiPreset, uiEdit & view params → Redux ──
  useEffect(() => {
    if (parsedRoute.uxMode) {
      dispatch(uiActions.setUxMode(parsedRoute.uxMode));
    }
    if (typeof parsedRoute.compactMode === "boolean") {
      dispatch(uiActions.setCompactMode(parsedRoute.compactMode));
    }
    if (parsedRoute.uiPreset) {
      dispatch(uiActions.applyUiVisibilityPreset(parsedRoute.uiPreset));
    }
    if (typeof parsedRoute.uiEditMode === "boolean") {
      dispatch(uiActions.setUiEditMode(parsedRoute.uiEditMode));
    }
    if (parsedRoute.isBook3D) {
      dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.BOOK3D));
      if (mainAudioRef.current && !mainAudioRef.current.paused) {
        safePauseAudio(mainAudioRef.current);
      }
      if (isPlayingRef.current) {
        setIsMainPlaying(false);
        setPlayingAyatNum(null);
      }
    } else if (parsedRoute.view === QURAN_READING_TIERS.FULLSCREEN) {
      dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.FULLSCREEN));
      dispatch(uiActions.setFullScreenSelectedAyat(true));
    } else if (parsedRoute.view === QURAN_READING_TIERS.LIST) {
      dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.LIST));
      dispatch(uiActions.setFullScreenSelectedAyat(false));
      setExplicitFullScreen(false);
    } else if (parsedRoute.view === QURAN_READING_TIERS.BOOK3D) {
      dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.BOOK3D));
    } else if (activePage === "quran" && !isBookRoute && !parsedRoute.view) {
      // Standard / Expert routes without a view parameter are ordinary list views.
      // Beginner / Child keep their profile-priority tier for the bare Quran route.
      if (!isPriority3DProfile(uxMode)) {
        dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.LIST));
        dispatch(uiActions.setFullScreenSelectedAyat(false));
      }
      setExplicitFullScreen(false);
    }
  }, [parsedRoute.uxMode, parsedRoute.compactMode, parsedRoute.uiPreset, parsedRoute.uiEditMode, parsedRoute.isBook3D, parsedRoute.view, activePage, isBookRoute, uxMode, dispatch]);

  // ── Child Mode First Connection: Launch Wizard & direct to letters (/prononciation) ──
  useEffect(() => {
    if (isChild && !isQuranUnlocked) {
      const seen = localStorage.getItem("quran_child_wizard_seen");
      if (!seen && !childWizardSeen) {
        dispatch(uiActions.setShowUxWizard(true));
        dispatch(uiActions.setUxWizardStep(0));
        dispatch(uiActions.setChildWizardSeen(true));
        if (activePage === "quran") {
          setActivePage("prononciation");
        }
      }
    }
  }, [isChild, isQuranUnlocked, childWizardSeen, activePage, dispatch]);

  // ── Sync URL → Redux (Surah / Ayat) ──
  useEffect(() => {
    // Hash changes made by browser navigation can update pathname/search while
    // retaining the same history key. Treat the complete route location as the
    // identity so direct verse links always restore their requested Ayat.
    const routeLocationSignature = JSON.stringify([location.key, location.pathname, location.search]);
    const locationChanged = lastRouteLocationKeyRef.current !== routeLocationSignature;
    if (locationChanged) {
      lastRouteLocationKeyRef.current = routeLocationSignature;
      routeNeedsRestoreRef.current = true;
      routeRestorePendingKeyRef.current = activePage === "quran" ? location.key : null;
      // Back / Forward and direct links always win over an older pending
      // in-app navigation guard.
      pendingNavTargetRef.current = null;
      if (navigationType === "POP") {
        selectionDrivenRouteRef.current = null;
      }
    }

    if (activePage !== "quran") {
      routeNeedsRestoreRef.current = false;
      routeRestorePendingKeyRef.current = null;
      return;
    }
    if (!routeNeedsRestoreRef.current || isBookRoute || surahs.length === 0) return;
    if (!Number.isFinite(Number(urlSurahNum))) {
      routeNeedsRestoreRef.current = false;
      return;
    }

    const surah = surahs.find((item) => item.number === Number(urlSurahNum));
    if (!surah) return;

    const currentState = store.getState();
    const currentSurah = sel.selectedSurah(currentState);
    const currentAyat = sel.openAyatNum(currentState);
    const hasExplicitModePosition =
      (parsedRoute.mode === "page" && parsedRoute.page != null) ||
      (parsedRoute.mode === "hizb" && parsedRoute.hizb != null) ||
      (parsedRoute.mode === "quarter" && parsedRoute.quarter != null) ||
      (parsedRoute.mode === "juz" && parsedRoute.juz != null);
    const targetAyat = Number.isFinite(Number(urlAyatNum))
      ? Number(urlAyatNum)
      : parsedRoute.view === QURAN_READING_TIERS.LIST
        ? null
        : hasExplicitModePosition
          ? null
          : (lastAyatBySurah[urlSurahNum] ?? (fullScreenSelectedAyat ? 1 : null));

    if (surah.number !== currentSurah?.number) {
      pendingExplicitAyatRef.current = targetAyat == null
        ? null
        : { surahNum: surah.number, ayatNum: targetAyat };
      setSelectedSurah(surah);
      setOpenAyatNum(targetAyat);
    } else if (currentAyat !== targetAyat) {
      pendingExplicitAyatRef.current = targetAyat == null
        ? null
        : { surahNum: surah.number, ayatNum: targetAyat };
      setOpenAyatNum(targetAyat);
    }

    const isSelectionDrivenRoute =
      navigationType !== "POP" &&
      selectionDrivenRouteRef.current &&
      Date.now() < selectionDrivenRouteRef.current.expiresAt &&
      selectionDrivenRouteRef.current.surahNum === surah.number &&
      selectionDrivenRouteRef.current.ayatNum === targetAyat;
    let routeScrollCancelled = false;
    if (targetAyat != null && !isSelectionDrivenRoute) {
      const tryScroll = (attempts = 0) => {
        if (routeScrollCancelled) return;
        const element = resolveSettledSwipeScrollElement({
          settledSurahNum: settledSurahNumRef.current,
          targetSurahNum: surah.number,
          targetAyatNum: targetAyat,
          ayatRefs: ayatRefs.current,
        });
        if (element) {
          element.scrollIntoView({ behavior: "instant", block: "start" });
        } else if (attempts < 45) {
          requestAnimationFrame(() => tryScroll(attempts + 1));
        }
      };
      requestAnimationFrame(() => tryScroll());
    }
    routeNeedsRestoreRef.current = false;
    return () => { routeScrollCancelled = true; };
  }, [
    location.key, location.pathname, location.search, navigationType,
    activePage, isBookRoute, urlSurahNum, urlAyatNum, surahs.length,
    parsedRoute.view, lastAyatBySurah, fullScreenSelectedAyat,
  ]);

  // ── Sync Route → Redux (silenceRevise & silenceMode) ──
  useEffect(() => {
    if (parsedRoute.silenceRevise) {
      dispatch(playerActions.setSilenceWordsToRevise(true));
    }
    if (parsedRoute.silenceMode) {
      dispatch(playerActions.setSilenceMode(parsedRoute.silenceMode));
    }
  }, [parsedRoute.silenceRevise, parsedRoute.silenceMode, dispatch]);

  const showTsBar           = useSelector(sel.showTsBar);
  const enableTimestamps     = useSelector(sel.enableTimestamps);
  const enableLetterByLetter = useSelector(sel.enableLetterByLetter);
  const enableAnimations     = useSelector(sel.enableAnimations);
  const enableHeavyCompute   = useSelector(sel.enableHeavyCompute);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showQuranPerformanceModal, setShowQuranPerformanceModal] = useState(false);
  const [showPlayerAudioModal, setShowPlayerAudioModal] = useState(false);
  const [showHeaderToolsModal, setShowHeaderToolsModal] = useState(false);
  const [headerToolsInitialTab, setHeaderToolsInitialTab] = useState('tools');
  const [showUserMenu, setShowUserMenu]         = useState(false);
  const userMenuRef                             = useRef(null);
  const [showHeaderBarsMenu, setShowHeaderBarsMenu] = useState(false);
  const headerBarsMenuPresence = useAnimatedPresence(showHeaderBarsMenu, 150);
  const headerBarsMenuRef                       = useRef(null);

  // Close user menu on outside click or page change
  useEffect(() => {
    const handleOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) {
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("touchstart", handleOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [showUserMenu]);

  // Close header bars popover on outside click or Escape
  useEffect(() => {
    if (!showHeaderBarsMenu) return undefined;
    const handleOutside = (e) => {
      if (headerBarsMenuRef.current && !headerBarsMenuRef.current.contains(e.target)) {
        setShowHeaderBarsMenu(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setShowHeaderBarsMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [showHeaderBarsMenu]);

  useEffect(() => {
    setShowUserMenu(false);
    setShowHeaderBarsMenu(false);
  }, [activePage]);

  const loopActiveRef   = useRef(false);
  const loopStartRef    = useRef(0);
  const loopEndRef      = useRef(0);
  const [loopStateVer, setLoopStateVer] = useState(0);
  useEffect(() => {
    const unsub = store.subscribe(() => {
      const s = store.getState();
      const la = sel.loopActive(s), ls = sel.loopStart(s), le = sel.loopEnd(s);
      if (la !== loopActiveRef.current || ls !== loopStartRef.current || le !== loopEndRef.current) {
        loopActiveRef.current = la; loopStartRef.current = ls; loopEndRef.current = le;
        setLoopStateVer(v => v + 1);
      }
    });
    return unsub;
  }, []);
  const loopActive = loopActiveRef.current;
  const loopStart  = loopStartRef.current;
  const loopEnd    = loopEndRef.current;
  const loopMax         = useSelector(sel.loopMax);
  const loopCount       = useSelector(sel.loopCount);
  const showLoopBar     = useSelector(sel.showLoopBar);
  const loopStartInput  = useSelector(sel.loopStartInput);
  const loopEndInput    = useSelector(sel.loopEndInput);
  const loopBySurah     = useSelector(sel.loopBySurah);
  const playingPartRef  = useRef(null);
  useEffect(() => {
    const unsub = store.subscribe(() => {
      const pp = sel.playingPart(store.getState());
      if (pp?.ayatNum !== playingPartRef.current?.ayatNum || pp?.partId !== playingPartRef.current?.partId) {
        playingPartRef.current = pp;
        setPlayStateVer(v => v + 1);
      }
    });
    return unsub;
  }, []);
  const playingPart = playingPartRef.current;
  const listening       = useSelector(sel.listening);
  const voiceToast      = useSelector(sel.voiceToast);
  const showVoiceHelp   = useSelector(sel.showVoiceHelp);
  const showQalqala     = useSelector(sel.showQalqala);
  const showMadd        = useSelector(sel.showMadd);
  const showIzhar       = useSelector(sel.showIzhar);
  const showIdgham      = useSelector(sel.showIdgham);
  const showIkhfa       = useSelector(sel.showIkhfa);
  const showIqlab       = useSelector(sel.showIqlab);
  const showGhunnah     = useSelector(sel.showGhunnah);
  const showTajweedTone = useSelector(sel.showTajweedTone);
  const tajweedPalette = useSelector(sel.tajweedPalette);
  const tajweedCustomColors = useSelector(sel.tajweedCustomColors, shallowEqual);
  const showShadda = useSelector(sel.showShadda);
  const tajweedColorsEnabled = useSelector(sel.tajweedColorsEnabled);
  const tajweedMode = useSelector(sel.tajweedMode);
  const announceNum     = useSelector(sel.announceNum);
  const spellCheck      = useSelector(sel.spellCheck);
  const showParts       = useSelector(sel.showParts);
  const ayatFontSize    = useSelector(sel.ayatFontSize) || DEFAULT_AYAT_FONT_SIZE;
  const versePresentationMode = useSelector(sel.versePresentationMode);
  const versePresentationOverrides = useSelector(sel.versePresentationOverrides);
  const resolvedVersePresentation = useMemo(
    () => resolveVersePresentation(versePresentationMode, versePresentationOverrides),
    [versePresentationMode, versePresentationOverrides]
  );
  const versePresentationStyle = useMemo(
    () => buildVersePresentationStyle(resolvedVersePresentation),
    [resolvedVersePresentation]
  );
  const [explicitFullScreen, setExplicitFullScreen] = useState(false);
  const [fsExitAyatKey, setFsExitAyatKey] = useState(null);
  const fsExitTimerRef = useRef(null);
  const showVoiceInput  = useSelector(sel.showVoiceInput);
  const voiceInputText  = useSelector(sel.voiceInputText);
  const isHeaderBarShownForRecovery = isElementVisible(uiElementsVisibility, "headerBar");
  const isHeaderActionsShownForRecovery = isElementVisible(uiElementsVisibility, "headerActions");
  const shouldShowUiRecovery = !uiEditMode && (!isHeaderBarShownForRecovery || !isHeaderActionsShownForRecovery);
  const lastRecoveryHeaderShownRef = useRef(isHeaderBarShownForRecovery);
  if (shouldShowUiRecovery) lastRecoveryHeaderShownRef.current = isHeaderBarShownForRecovery;
  const uiRecoveryPresence = useAnimatedPresence(shouldShowUiRecovery, 180);
  const goals           = useSelector(sel.goals, shallowEqual);
  const activity        = useSelector(sel.activity, shallowEqual);
  const lastSelectedSurah = useSelector(sel.lastSelectedSurah);
  const masteryFilterRange  = useSelector(sel.masteryFilterRange);
  const masteryFilterActive = useSelector(sel.masteryFilterActive);
  const masteryFilterPreset = useSelector(sel.masteryFilterPreset);
  const ayatFilterRange     = useSelector(sel.ayatFilterRange);
  const ayatFilterActive    = useSelector(sel.ayatFilterActive);

  // ── Dispatch shims (drop-in replacements for old setState calls) ───
  const setSurahs          = (v) => dispatch(quranActions.setSurahs(v));
  const setSelectedSurah   = (v) => dispatch(quranActions.setSelectedSurah(v));
  const setAyats           = (v) => dispatch(quranActions.setAyats(v));
  const setLoadingAyats    = (v) => dispatch(quranActions.setLoadingAyats(v));
  const setSearch          = (v) => dispatch(quranActions.setSearch(v));
  const setOpenAyatNum     = (v) => {
    dispatch(quranActions.setOpenAyatNum(v));
    if (v == null) setAideMemoireClickModes({});
  };
  const setOpenCrossAyatKey = (v) => {
    dispatch(quranActions.setOpenCrossAyatKey(v));
    if (v == null) setAideMemoireClickModes({});
  };
  const setSubmenuMode     = useCallback((v) => dispatch(quranActions.setSubmenuMode(v)), [dispatch]);
  const setLastAyatForSurah = (surahNum, ayatNum) => dispatch(quranActions.setLastAyatForSurah({ surahNum, ayatNum }));
  const setPartSelectAyat  = (v) => dispatch(learnActions.setPartSelectAyat(v));
  const setPartSelectStep  = (v) => dispatch(learnActions.setPartSelectStep(v));
  const setPartSelectStart = (v) => dispatch(learnActions.setPartSelectStart(v));
  const setPlayingPart     = (v) => dispatch(playerActions.setPlayingPart(v));
  const setPartCurrentMs   = (v) => dispatch(playerActions.setPartCurrentMs(v));
  const setLocalPlaying    = (v) => dispatch(playerActions.setLocalPlaying(v));
  const setCollModal       = (v) => dispatch(collectionsActions.setCollModal(v));
  const setPlayingAyatNum  = (v) => dispatch(playerActions.setPlayingAyatNum(v));
  const setIsMainPlaying   = (v) => dispatch(playerActions.setIsMainPlaying(v));
  const setMainAyatIdx     = (v) => dispatch(playerActions.setMainAyatIdx(v));
  const setTimestampsMap = useCallback((value) => {
    timestampsMapRef.current = value;
    tsVersionRef.current++;
    setTsVersion(n => n + 1);
  }, []);
  const updateTimestamps = useCallback((value) => {
    Object.assign(timestampsMapRef.current, value);
    tsVersionRef.current++;
    // Use startTransition so timestamp rendering does not block user interactions.
    if (typeof React.startTransition === "function") {
      React.startTransition(() => setTsVersion(n => n + 1));
    } else {
      setTsVersion(n => n + 1);
    }
  }, []);

  const setMainCurrentMs   = (v) => dispatch(playerActions.setMainCurrentMs(v));
  const setSidebarOpen     = (v) => dispatch(uiActions.setSidebarOpen(v));
  const setActivePage      = (v) => navigate("/" + v);
  const setShowTsBar       = (v) => dispatch(uiActions.setShowTsBar(v));
  const setLoopActive      = (v) => dispatch(playerActions.setLoopActive(v));
  const setLoopStart       = (v) => dispatch(playerActions.setLoopStart(v));
  const setLoopEnd         = (v) => dispatch(playerActions.setLoopEnd(v));
  const setLoopMax         = (v) => dispatch(playerActions.setLoopMax(v));
  const saveLoopForSurah   = (surahNum, data) => dispatch(playerActions.saveLoopForSurah({ surahNum, ...data }));
  const setLoopCount       = (v) => dispatch(playerActions.setLoopCount(v));
  const setShowLoopBar     = (v) => dispatch(uiActions.setShowLoopBar(v));
  const setLoopStartInput  = (v) => dispatch(playerActions.setLoopStartInput(v));
  const setLoopEndInput    = (v) => dispatch(playerActions.setLoopEndInput(v));
  const setListening       = (v) => dispatch(voiceActions.setListening(v));
  const setVoiceToast      = (v) => dispatch(voiceActions.setVoiceToast(v));
  const setShowVoiceHelp   = (v) => dispatch(uiActions.setShowVoiceHelp(v));
  const [showTajweedPanel, setShowTajweedPanel] = React.useState(false);
  const [showArabicKeyboard, setShowArabicKeyboard] = React.useState(() => { try { return localStorage.getItem('quran_arabic_keyboard') === '1'; } catch { return false; } });
  const activeArabicInput = React.useRef(null);
  const [showOptionsPanel, setShowOptionsPanel] = React.useState(false);
  const [showLangPanel,    setShowLangPanel]    = React.useState(false);
  const [recitatorId,      setRecitatorId]      = useState(() => safeGetItem('quran_recitator', 'ar.alafasy') || 'ar.alafasy');
  const handleLocalPlayback = useCallback((ayatNum, isPlaying) => {
    dispatch(playerActions.setLocalPlaying(isPlaying ? { ayatNum } : null));
  }, [dispatch]);
  const handleLoadAyatTimestamps = useCallback(async (data, file, surahNum, ayatNum) => {
    const imported = await importAyatTimestampsFile(data, surahNum, ayatNum, recitatorId);
    updateTimestamps(imported.allTimestamps);
    console.info("[QuranAI][LectureMode][Timestamps] File imported.", {
      filename: file?.name || data?.name || null,
      surahNum,
      ayatNum,
      recitatorId,
      wordCount: imported.wordCount,
      loadedAyats: imported.loadedAyats,
    });
    return imported;
  }, [recitatorId, updateTimestamps]);
  const handleUpdateAyatTimestamps = useCallback((data, surahNum, ayatNum) => {
    setTimestampsMap({ ...timestampsMapRef.current, [tskey(surahNum, ayatNum)]: data });
  }, [setTimestampsMap]);
  useEffect(() => {
    safeSetItem("quran_recitator", recitatorId);
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, [recitatorId]);
  const [showRecitPanel,   setShowRecitPanel]   = useState(false);
  const [recitatorSearch,  setRecitatorSearch]  = useState("");
  // Bumped whenever a reciter's bitrate self-heals (markBitrateBad) so components
  // re-render and pick up the newly-known-good bitrate for that reciter.
  const [bitrateVersion,   setBitrateVersion]   = useState(0);

  // Keep global in sync with state
  useEffect(() => { setGlobalRecitator(recitatorId); }, [recitatorId]);

  // Fetch the official bitrate list (from the API's own audio/audioSecondary fields) for the
  // currently selected reciter as soon as it's chosen — this is the "real" data, so it takes
  // over from the generic guess order the moment it arrives.
  useEffect(() => {
    let cancelled = false;
    fetchOfficialBitrates(recitatorId).then(() => { if (!cancelled) setBitrateVersion(v => v + 1); });
    return () => { cancelled = true; };
  }, [recitatorId]);

  // Priority 1 -> 2 -> 3 for Child & Beginner:
  // 1) Coran 3D (/quran/book3d) on bare /quran or UX switch to child/beginner
  // 2) Fullscreen Verset if 3D is unavailable or after stepping out of 3D
  // 3) Liste Ayats after exiting Fullscreen
  const prevUxModeRef = useRef(uxMode);
  useEffect(() => {
    const prevUx = prevUxModeRef.current;
    prevUxModeRef.current = uxMode;

    if (isBookRoute || activePage !== 'quran' || !isPriority3DProfile(uxMode) || !isQuranUnlocked) {
      return;
    }

    const enteredPriorityProfile = !isPriority3DProfile(prevUx) && isPriority3DProfile(uxMode);
    const isBareQuranEntry = isNaN(urlSurahNum) && !parsedRoute.view;

    if ((isBareQuranEntry || enteredPriorityProfile) && parsedRoute.view !== QURAN_READING_TIERS.LIST && parsedRoute.view !== QURAN_READING_TIERS.FULLSCREEN) {
      const target = resolveQuranEntryNavigation({
        uxMode,
        isQuranUnlocked,
        currentTier: quranReadingTier,
        allow3D,
      });
      if (target.tier === QURAN_READING_TIERS.BOOK3D) {
        navigate(target.route, { replace: true });
        return;
      }
      if (target.tier === QURAN_READING_TIERS.FULLSCREEN && !fullScreenSelectedAyat) {
        dispatch(uiActions.setFullScreenSelectedAyat(true));
      }
    }

    if (!selectedSurah && surahs && surahs.length > 0) {
      const requestedSurahNum = Number(urlSurahNum);
      const lastSurahNum = Number(safeGetItem("quran_lastSelectedSurah", 1)) || 1;
      const preferredSurahNum = Number.isFinite(requestedSurahNum) ? requestedSurahNum : lastSurahNum;
      const s1 = surahs.find((surah) => surah.number === preferredSurahNum) || surahs[0];
      setSelectedSurah(s1);
      if (quranReadingTier !== QURAN_READING_TIERS.LIST && parsedRoute.view !== QURAN_READING_TIERS.LIST) {
        setOpenAyatNum(lastAyatBySurah?.[s1.number] || 1);
      }
    }
  }, [uxMode, isQuranUnlocked, activePage, isBookRoute, urlSurahNum, parsedRoute.view, quranReadingTier, allow3D, selectedSurah, surahs, fullScreenSelectedAyat, lastAyatBySurah, dispatch]);

  useEffect(() => {
    if (activePage !== "quran" || isBookRoute || Number.isFinite(urlSurahNum) || !lastSelectedSurah || !surahs?.length) return;
    if (selectedSurah?.number === Number(lastSelectedSurah)) return;
    const restoredSurah = surahs.find((surah) => surah.number === Number(lastSelectedSurah));
    if (!restoredSurah) return;
    setSelectedSurah(restoredSurah);
    if (quranReadingTier !== QURAN_READING_TIERS.LIST && parsedRoute.view !== QURAN_READING_TIERS.LIST) {
      setOpenAyatNum(lastAyatBySurah?.[restoredSurah.number] || 1);
    }
  }, [activePage, isBookRoute, urlSurahNum, lastSelectedSurah, surahs, selectedSurah?.number, quranReadingTier, parsedRoute.view, lastAyatBySurah, dispatch]);

  // When fullScreenSelectedAyat is active (Priority 2 in child/beginner), auto-open Ayat 1 or last read verse
  useEffect(() => {
    if (activePage !== 'quran' || isBookRoute || quranReadingTier === QURAN_READING_TIERS.LIST || parsedRoute.view === QURAN_READING_TIERS.LIST) return;
    if (fullScreenSelectedAyat && selectedSurah && openAyatNum == null && ayats && ayats.length > 0) {
      const pending = pendingExplicitAyatRef.current?.surahNum === selectedSurah.number
        ? pendingExplicitAyatRef.current.ayatNum
        : null;
      const defaultAyat = pending
        ?? ((!isNaN(urlAyatNum) && urlAyatNum >= 1 && urlAyatNum <= ayats.length)
          ? urlAyatNum
          : (lastAyatBySurah[selectedSurah.number] || 1));
      setOpenAyatNum(defaultAyat);
    }
  }, [activePage, isBookRoute, quranReadingTier, parsedRoute.view, fullScreenSelectedAyat, selectedSurah?.number, openAyatNum, ayats?.length, urlAyatNum, lastAyatBySurah]);

  // Warm the same cache for every other reciter in the background (staggered, one at a time)
  // so the picker panel can show everyone's real bitrate without waiting for each to be selected.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const r of RECITATORS) {
        if (cancelled) return;
        await fetchOfficialBitrates(r.id);
        if (cancelled) return;
        setBitrateVersion(v => v + 1);
        await new Promise(res => setTimeout(res, 250));
      }
    })();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const bitrate   = getReciterBitrate(recitatorId); // eslint-disable-line react-hooks/exhaustive-deps
  const audioBase = `${AUDIO_CDN_ROOT}/${bitrate}/${recitatorId}`;
  const activeRecitator = RECITATORS.find(r => r.id === recitatorId);
  const visibleRecitators = RECITATORS.filter(r =>
    r.label.toLowerCase().includes(recitatorSearch.trim().toLowerCase())
  );
  const toggleQalqala      = () => dispatch(uiActions.toggleQalqala());
  const toggleMadd         = () => dispatch(uiActions.toggleMadd());
  const toggleIzhar        = () => dispatch(uiActions.toggleIzhar());
  const toggleIdgham       = () => dispatch(uiActions.toggleIdgham());
  const toggleIkhfa        = () => dispatch(uiActions.toggleIkhfa());
  const toggleIqlab        = () => dispatch(uiActions.toggleIqlab());
  const toggleGhunnah      = () => dispatch(uiActions.toggleGhunnah());
  const toggleShadda       = () => dispatch(uiActions.toggleShadda());
  const toggleTajweedTone  = () => dispatch(uiActions.toggleTajweedTone());
  const toggleAnnounceNum  = () => dispatch(uiActions.toggleAnnounceNum());
  const toggleSpellCheck   = () => dispatch(uiActions.toggleSpellCheck());
  const toggleShowParts    = () => dispatch(uiActions.toggleShowParts());
  const toggleEnableTimestamps     = () => dispatch(uiActions.toggleEnableTimestamps());
  const toggleEnableLetterByLetter = () => dispatch(uiActions.toggleEnableLetterByLetter());
  const toggleEnableAnimations     = () => dispatch(uiActions.toggleEnableAnimations());
  const toggleEnableHeavyCompute   = () => dispatch(uiActions.toggleEnableHeavyCompute());
  const setShowVoiceInput  = (v) => dispatch(voiceActions.setShowVoiceInput(v));
  const setVoiceInputText  = (v) => dispatch(voiceActions.setVoiceInputText(v));

  // Part audio refs (not in Redux — updated 60fps, no need to re-render)
  const partAudioRef  = useRef(null);
  const partRafRef    = useRef(null);
  const lastPartDispatchRef = useRef(0);

  const stopPartRaf = useCallback(() => { if (partRafRef.current) { cancelAnimationFrame(partRafRef.current); partRafRef.current = null; } }, []);
  const startPartRaf = () => {
    stopPartRaf();
    const tick = () => {
      if (partAudioRef.current) {
        const ms = partAudioRef.current.currentTime * 1000;
        window.__quranPartMs = ms;
        const now = performance.now();
        if (now - lastPartDispatchRef.current >= 250) {
          lastPartDispatchRef.current = now;
          setPartCurrentMs(ms);
        }
      }
      partRafRef.current = requestAnimationFrame(tick);
    };
    partRafRef.current = requestAnimationFrame(tick);
  };

  // ── setLData shim ──────────────────────────────────────────────────
  const setLData = useCallback((surahNum, ayatNum, fn) => {
    dispatch(setLDataThunk(surahNum, ayatNum, fn));
  }, [dispatch]);

  // ── Collections helpers ────────────────────────────────────────────
  const saveCollections    = null; // no longer needed — Redux handles persistence
  const createCollection   = (name)            => dispatch(collectionsActions.createCollection(name));
  const deleteCollection   = (id)              => dispatch(collectionsActions.deleteCollection(id));
  const toggleAyatInCollection = (collId, ayatEntry) => dispatch(collectionsActions.toggleAyatInCollection({ collId, ayatEntry }));
  // Memoized per-surah collection lookup — O(1) instead of O(collections×ayats) per row
  const collectionsByAyat = useMemo(() => {
    const map = {};
    for (const c of collections) {
      for (const a of (c.ayats || [])) {
        const k = `${a.surahNum}:${a.ayatNum}`;
        if (!map[k]) map[k] = [];
        map[k].push(c.id);
      }
    }
    return map;
  }, [collections]);
  const ayatInCollections = (surahNum, ayatNum) => collectionsByAyat[`${surahNum}:${ayatNum}`] || [];

  const recognitionRef = useRef(null);
  const toastTimerRef  = useRef(null);

  const ayatRefs     = useRef({});
  const ayatBodyRefs = useRef({});
  const ayatScrollRef = useRef(null);
  const scrollSyncedPageRef = useRef(null);
  const scrollSyncedHizbRef = useRef(null);
  const programmaticPageTargetRef = useRef(null);
  const programmaticHizbTargetRef = useRef(null);
  const scrollSyncRafRef = useRef(0);
  const touchStartRef = useRef(null);
  const pinchStartRef = useRef(null);
  const playerTouchStartRef = useRef(null);
  const lastPlayerTapRef = useRef(0);
  const pendingSwipeScrollRef = useRef(null);
  const pendingSelectionScrollRef = useRef(null);
  const selectionDrivenRouteRef = useRef(null);
  const selectionSmoothScrollUntilRef = useRef(0);
  const selectionScrollCancelRef = useRef(null);
  const selectionScrollTimerRef = useRef(null);
  const cancelSelectionScrollAnimation = useCallback(() => {
    if (typeof selectionScrollCancelRef.current === "function") {
      selectionScrollCancelRef.current();
      selectionScrollCancelRef.current = null;
    }
    selectionSmoothScrollUntilRef.current = 0;
  }, []);
  const swipeHudTimerRef = useRef(null);
  const swipePreviewTimerRef = useRef(null);
  const submenuAnimationEnabled = useSelector(sel.submenuAnimationEnabled);
  const [swipeHud, setSwipeHud] = useState(null);
  const lastSwipeHudRef = useRef(null);
  if (swipeHud) lastSwipeHudRef.current = swipeHud;
  const swipeHudPresence = useAnimatedPresence(Boolean(swipeHud), 180);
  const [swipePreview, setSwipePreview] = useState(null);
  const mainAudioRef = useRef(null);
  const playbackRate = useSyncedAudioPlaybackRate(mainAudioRef);
  useSyncedAudioPlaybackRate(partAudioRef);
  const tsLoadGenRef = useRef(0); // incremented on each surah change to cancel stale ts loads
  const [audioQuizTimestampLoadStatus, setAudioQuizTimestampLoadStatus] = useState({ status: "idle", message: "" });

  // Re-run timestamp auto-load when the reciter changes (without redoing the whole
  // surah-load effect below, which also restores scroll position, loop, etc.)
  useEffect(() => {
    if (!selectedSurah || !sel.enableTimestamps(store.getState())) return;
    const gen = ++tsLoadGenRef.current;
    loadTimestampsForSurah(selectedSurah.number, recitatorId).then(parsed => {
      if (gen !== tsLoadGenRef.current) return;
      if (parsed && Object.keys(parsed).length > 0) updateTimestamps(parsed);
    });
  }, [recitatorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const [virtualWindow, setVirtualWindow] = useState({ startIndex: 0, endIndex: 18 });
  const virtualWindowRef = useRef(virtualWindow);
  virtualWindowRef.current = virtualWindow;
  const [virtualMetricsVersion, setVirtualMetricsVersion] = useState(0);
  const [virtualViewportWidth, setVirtualViewportWidth] = useState(() => typeof window !== "undefined" ? window.innerWidth : 390);
  const virtualHeightsRef = useRef({});
  const virtualLayoutRef = useRef(null);
  const virtualResizeObserverRef = useRef(null);
  const virtualObservedRowsRef = useRef(new Map());
  const virtualRowRefCallbacksRef = useRef(new Map());
  const scrollIndicatorTimerRef = useRef(0);
  const virtualMetricsTimerRef = useRef(0);
  const virtualMetricsRafRef = useRef(0);
  const virtualListStartOffsetRef = useRef(0);
  const virtualListOffsetMeasuredRef = useRef(false);
  const lastVirtualRouteScrollRef = useRef(null);
  // Current verse under the reader viewport; independent from the audio/selected verse.
  const [scrollCurrentHizbAyatKey, setScrollCurrentHizbAyatKey] = useState(null);
  const [hizbNavigatorUnit, setHizbNavigatorUnit] = useState("page");
  const preservePageRef = useRef(null);
  const preserveHizbRef = useRef(null);
  const preserveQuarterHizbRef = useRef(null);
  const preserveJuzRef = useRef(null);
  const prevMainAyatIdxRef = useRef(0);
  const pageMode               = useSelector(sel.pageMode);
  const hizbMode               = useSelector(sel.hizbMode);
  const quarterHizbMode        = useSelector(sel.quarterHizbMode);
  const juzMode                = useSelector(sel.juzMode);
  const activePageCoran        = useSelector(sel.activePageCoran);
  const activeHizbCoran        = useSelector(sel.activeHizbCoran);
  const activeQuarterHizbCoran = useSelector(sel.activeQuarterHizbCoran);
  const activeJuzCoran         = useSelector(sel.activeJuzCoran);
  const showStudyRecency       = useSelector(sel.showStudyRecency);
  const studyRecencyFilter     = useSelector(sel.studyRecencyFilter);

  const baseEstimatedHeights = useMemo(
    () => (ayats || []).map((ayat, index) => estimateAyatVirtualItemHeight(ayat, {
      viewportWidth: virtualViewportWidth,
      fontSize: ayatFontSize,
      fallbackSurahNum: selectedSurah?.number,
      index,
    })),
    [ayats, virtualViewportWidth, ayatFontSize, selectedSurah?.number]
  );

  const virtualLayout = useMemo(() => buildAyatVirtualLayout(ayats || [], {
    heightByKey: virtualHeightsRef.current,
    baseHeights: baseEstimatedHeights,
    viewportWidth: virtualViewportWidth,
    fontSize: ayatFontSize,
    fallbackSurahNum: selectedSurah?.number,
  }), [ayats, baseEstimatedHeights, virtualMetricsVersion, virtualViewportWidth, ayatFontSize, selectedSurah?.number]);
  virtualLayoutRef.current = virtualLayout;

  // Keep the verse-number lookup stable across unrelated App renders.
  // Audio, selection and UI-state updates must not rebuild this Map.
  const ayatIndexByNumber = useMemo(
    () => buildAyatIndexByNumber(ayats),
    [ayats]
  );

  useEffect(() => {
    const handleResize = () => {
      virtualHeightsRef.current = {};
      virtualListOffsetMeasuredRef.current = false;
      setVirtualViewportWidth(window.innerWidth);
      setVirtualMetricsVersion(version => version + 1);
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const updateAyatVirtualWindow = useCallback((container = ayatScrollRef.current, forceMeasure = false) => {
    const layout = virtualLayoutRef.current;
    if (!container || !layout?.itemCount ||
        pageMode || hizbMode || quarterHizbMode || juzMode) return;
    // Do not snap the virtual window back to verse 1 while a surah-change
    // scroll is pending and the scroller is momentarily collapsed at top 0.
    const activeSurahNum = selectedSurahNumRef.current;
    if (
      container.scrollTop < 8 &&
      !shouldResetVirtualWindowForSurah({
        surahNum: activeSurahNum,
        pendingSwipeScroll: pendingSwipeScrollRef.current,
        pendingExplicitAyat: pendingExplicitAyatRef.current,
      })
    ) {
      return;
    }
    let listStartOffset = virtualListStartOffsetRef.current;
    if (forceMeasure || !virtualListOffsetMeasuredRef.current) {
      const topSpacer = container.querySelector('[data-quran-virtual-spacer="top"]');
      const containerRect = container.getBoundingClientRect();
      listStartOffset = topSpacer
        ? container.scrollTop + topSpacer.getBoundingClientRect().top - containerRect.top
        : 0;
      virtualListStartOffsetRef.current = listStartOffset;
      virtualListOffsetMeasuredRef.current = Boolean(topSpacer);
    }
    const clientHeight = container.clientHeight;
    const viewStart = Math.max(0, container.scrollTop - listStartOffset);
    const viewEnd = viewStart + clientHeight;
    const buffer = 550;
    const prevWin = virtualWindowRef.current;
    if (
      prevWin &&
      prevWin.startIndex >= 0 &&
      prevWin.endIndex > prevWin.startIndex &&
      prevWin.endIndex <= layout.itemCount &&
      (prevWin.endIndex - prevWin.startIndex) <= 60
    ) {
      const coveredStart = layout.offsets[prevWin.startIndex];
      const coveredEnd = layout.offsets[prevWin.endIndex];
      const topSafe = prevWin.startIndex === 0 || coveredStart <= viewStart - buffer;
      const bottomSafe = prevWin.endIndex === layout.itemCount || coveredEnd >= viewEnd + buffer;
      if (topSafe && bottomSafe) return;
    }
    const overscan = Math.max(1500, Math.min(2200, clientHeight * 2.6));
    const range = getAyatVirtualRange(layout, viewStart, clientHeight, overscan);
    const nextRange = { startIndex: range.startIndex, endIndex: range.endIndex };
    if (prevWin && prevWin.startIndex === nextRange.startIndex && prevWin.endIndex === nextRange.endIndex) return;
    virtualWindowRef.current = nextRange;
    setVirtualWindow(previous => (
      previous.startIndex === nextRange.startIndex && previous.endIndex === nextRange.endIndex
        ? previous
        : nextRange
    ));
  }, [pageMode, hizbMode, quarterHizbMode, juzMode]);

  // Re-measure virtual window whenever the scroll container height changes
  // (e.g., when a control bar above .ayat-scroll is hidden or restored).
  useEffect(() => {
    const scrollEl = ayatScrollRef.current;
    if (!scrollEl || typeof ResizeObserver !== "function") return undefined;
    let rafId = 0;
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        virtualListOffsetMeasuredRef.current = false;
        updateAyatVirtualWindow(scrollEl, true);
      });
    });
    ro.observe(scrollEl);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [updateAyatVirtualWindow, selectedSurah?.number, loadingAyats]);

  // Existing navigation refs remain usable even when the target row is not mounted.
  const createVirtualAyatAnchor = useCallback((index, ayatNumber) => ({
    scrollIntoView: (options = {}) => {
      const container = ayatScrollRef.current;
      const layout = virtualLayoutRef.current;
      if (!container || !layout?.itemCount || index < 0 || index >= layout.itemCount) return;
      const range = getAyatVirtualRangeAroundIndex(layout, index, 10);

      // Move the scroller to the target estimate before mounting the new
      // window. This prevents a pending scroll event from recalculating the
      // range around the old viewport and immediately unmounting the target.
      const currentTopSpacer = container.querySelector('[data-quran-virtual-spacer="top"]');
      const currentContainerRect = container.getBoundingClientRect();
      const listStartOffset = currentTopSpacer
        ? container.scrollTop + currentTopSpacer.getBoundingClientRect().top - currentContainerRect.top
        : 0;
      const block = options.block || "center";
      const estimatedRowHeight = layout.heights[index] || 120;
      let estimatedTargetTop = listStartOffset + layout.offsets[index];
      if (block === "center") estimatedTargetTop += estimatedRowHeight / 2 - container.clientHeight / 2;
      else if (block === "end") estimatedTargetTop += estimatedRowHeight - container.clientHeight;
      container.scrollTo({ top: Math.max(0, estimatedTargetTop), behavior: "auto" });

      setVirtualWindow(previous => (
        previous.startIndex === range.startIndex && previous.endIndex === range.endIndex
          ? previous
          : { startIndex: range.startIndex, endIndex: range.endIndex }
      ));

      const alignMountedRow = row => {
        if (!row?.nodeType || !container) return;
        const containerRect = container.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();
        const viewportTop = containerRect.top + container.clientTop;
        const viewportBottom = viewportTop + container.clientHeight;
        const viewportCenter = (viewportTop + viewportBottom) / 2;
        const block = options.block || "center";
        let delta = 0;
        if (block === "start") delta = rowRect.top - viewportTop;
        else if (block === "end") delta = rowRect.bottom - viewportBottom;
        else if (block === "nearest") {
          if (rowRect.top < viewportTop) delta = rowRect.top - viewportTop;
          else if (rowRect.bottom > viewportBottom) delta = rowRect.bottom - viewportBottom;
        } else {
          delta = rowRect.top + rowRect.height / 2 - viewportCenter;
        }
        if (Math.abs(delta) <= 1) return;
        container.scrollTo({
          top: Math.max(0, container.scrollTop + delta),
          behavior: options.behavior === "smooth" ? "smooth" : "auto",
        });
      };

      requestAnimationFrame(() => requestAnimationFrame(() => {
        const mounted = ayatRefs.current[ayatNumber];
        if (mounted?.nodeType === 1) {
          alignMountedRow(mounted);
          return;
        }
        const retryAlignment = (attempt = 0) => {
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const newlyMounted = ayatRefs.current[ayatNumber];
            if (newlyMounted?.nodeType === 1) alignMountedRow(newlyMounted);
            else if (attempt < 3) retryAlignment(attempt + 1);
          }));
        };
        retryAlignment();
      }));
    },
  }), []);

  const getVirtualRowRef = useCallback((ayatCompositeKey, ayatNumber, globalIdx, isOtherSurah, isVirtualized) => {
    const cache = virtualRowRefCallbacksRef.current;
    const existing = cache.get(ayatCompositeKey);
    if (
      existing &&
      existing.globalIdx === globalIdx &&
      existing.isOtherSurah === isOtherSurah &&
      existing.isVirtualized === isVirtualized
    ) {
      return existing.fn;
    }
    const fn = el => {
      const previousObserved = virtualObservedRowsRef.current.get(ayatCompositeKey);
      if (previousObserved && previousObserved !== el) {
        virtualResizeObserverRef.current?.unobserve(previousObserved);
        virtualObservedRowsRef.current.delete(ayatCompositeKey);
      }
      if (el) {
        ayatRefs.current[ayatCompositeKey] = el;
        if (!isOtherSurah) ayatRefs.current[ayatNumber] = el;
        if (!isOtherSurah && virtualResizeObserverRef.current) {
          virtualObservedRowsRef.current.set(ayatCompositeKey, el);
          virtualResizeObserverRef.current.observe(el);
        }
      } else {
        const observed = virtualObservedRowsRef.current.get(ayatCompositeKey);
        if (observed) virtualResizeObserverRef.current?.unobserve(observed);
        virtualObservedRowsRef.current.delete(ayatCompositeKey);
        const anchor = isVirtualized && !isOtherSurah
          ? createVirtualAyatAnchor(globalIdx, Number(ayatNumber))
          : null;
        ayatRefs.current[ayatCompositeKey] = anchor;
        if (!isOtherSurah) {
          if (anchor) ayatRefs.current[ayatNumber] = anchor;
          else delete ayatRefs.current[ayatNumber];
        }
      }
    };
    cache.set(ayatCompositeKey, { globalIdx, isOtherSurah, isVirtualized, fn });
    return fn;
  }, [createVirtualAyatAnchor]);

  useEffect(() => {
    if (!ayats?.length) return;
    ayats.forEach((ayat, index) => {
      const number = Number(ayat.numberInSurah);
      if (!Number.isFinite(number) || number < 1) return;
      const current = ayatRefs.current[number];
      if (!current?.nodeType) ayatRefs.current[number] = createVirtualAyatAnchor(index, number);
    });
  }, [ayats, createVirtualAyatAnchor]);

  useEffect(() => {
    const targetSurahNum = Number(urlSurahNum);
    const targetAyatNum = Number(urlAyatNum);
    if (activePage !== "quran" || isBookRoute ||
        !Number.isInteger(targetSurahNum) || targetSurahNum < 1 ||
        !Number.isInteger(targetAyatNum) || targetAyatNum < 1 ||
        selectedSurah?.number !== targetSurahNum ||
        Number(openAyatNum) !== targetAyatNum ||
        pageMode || hizbMode || quarterHizbMode || juzMode ||
        masteryFilterActive || ayatFilterActive || studyRecencyFilter !== "all" ||
        !Array.isArray(ayats) || ayats.length === 0) return;

    const targetIndex = ayats.findIndex(ayat => Number(ayat.numberInSurah) === targetAyatNum);
    if (targetIndex < 0) return;

    // Route restoration can run before the ref-mapping passive effect on a
    // busy page. Resolve the Ayat directly from the loaded surah data instead
    // of depending on a ref becoming available within a fixed retry window.
    const routeSignature = JSON.stringify([
      location.key,
      location.pathname,
      location.search,
      targetSurahNum,
      targetAyatNum,
    ]);
    if (lastVirtualRouteScrollRef.current === routeSignature) return;
    lastVirtualRouteScrollRef.current = routeSignature;

    const isSelectionDrivenRoute =
      navigationType !== "POP" &&
      selectionDrivenRouteRef.current &&
      Date.now() < selectionDrivenRouteRef.current.expiresAt &&
      selectionDrivenRouteRef.current.surahNum === targetSurahNum &&
      selectionDrivenRouteRef.current.ayatNum === targetAyatNum;
    if (isSelectionDrivenRoute) return;

    const anchor = createVirtualAyatAnchor(targetIndex, targetAyatNum);
    if (!ayatRefs.current[targetAyatNum]?.nodeType) {
      ayatRefs.current[targetAyatNum] = anchor;
    }
    anchor.scrollIntoView({ behavior: "auto", block: "start" });
  }, [
    activePage, isBookRoute, urlSurahNum, urlAyatNum, selectedSurah?.number,
    openAyatNum, pageMode, hizbMode, quarterHizbMode, juzMode,
    masteryFilterActive, ayatFilterActive, studyRecencyFilter, ayats,
    location.key, location.pathname, location.search, navigationType, createVirtualAyatAnchor,
  ]);

  useEffect(() => {
    virtualHeightsRef.current = {};
    virtualListOffsetMeasuredRef.current = false;
    setVirtualMetricsVersion(version => version + 1);
    if (
      shouldResetVirtualWindowForSurah({
        surahNum: selectedSurah?.number,
        pendingSwipeScroll: pendingSwipeScrollRef.current,
        pendingExplicitAyat: pendingExplicitAyatRef.current,
      })
    ) {
      setVirtualWindow({ startIndex: 0, endIndex: 18 });
    }
  }, [
    selectedSurah?.number,
    ayatFontSize,
    resolvedVersePresentation.id,
    resolvedVersePresentation.fontId,
    resolvedVersePresentation.lineHeight,
    resolvedVersePresentation.verseGap,
    resolvedVersePresentation.numberSize,
    resolvedVersePresentation.borderStyle,
  ]);

  // Reconcile estimates with the actual row height; preserve the visible anchor
  // if a measured row above the viewport changes its height.
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(entries => {
      const container = ayatScrollRef.current;
      const layout = virtualLayoutRef.current;
      const listOffset = virtualListStartOffsetRef.current || 0;
      const scrollTop = container?.scrollTop || 0;
      let containerRect = null;
      let changed = false;
      let scrollAdjustment = 0;
      for (const entry of entries) {
        const row = entry.target;
        const key = row.dataset.ayatKey;
        const index = Number(row.dataset.ayatIndex);
        if (!key || !Number.isInteger(index) || index < 0) continue;
        const measuredHeight = Math.ceil(
          entry.borderBoxSize?.[0]?.blockSize || entry.contentRect.height || 0
        );
        if (measuredHeight <= 0) continue;
        const previousHeight = virtualHeightsRef.current[key] ||
          layout?.heights?.[index] || measuredHeight;
        const delta = measuredHeight - previousHeight;
        if (Math.abs(delta) <= 3) continue;
        virtualHeightsRef.current[key] = measuredHeight;
        changed = true;
        // Avoid calling getBoundingClientRect() on rows below the viewport.
        if (container && layout && (listOffset + layout.offsets[index]) <= scrollTop + 120) {
          if (!containerRect) containerRect = container.getBoundingClientRect();
          const rowRect = row.getBoundingClientRect();
          const viewportTop = containerRect.top + (container.clientTop || 0);
          if (rowRect.bottom <= viewportTop + 2) {
            scrollAdjustment += delta;
          } else if (delta < 0 && rowRect.top < viewportTop && rowRect.bottom <= viewportTop + 48) {
            // Preserve alignment when a previous submenu collapses right above a row with scroll-margin-top.
            scrollAdjustment += delta;
          }
        }
      }
      if (container && scrollAdjustment && Date.now() >= selectionSmoothScrollUntilRef.current) {
        container.scrollTop = Math.max(0, container.scrollTop + scrollAdjustment);
      }
      if (changed && layout) {
        // Update cumulative offsets in-place so scroll calculations stay exact without forcing a synchronous AppInner render mid-scroll.
        let runningOffset = 0;
        const { keys, heights, offsets, itemCount } = layout;
        const measured = virtualHeightsRef.current;
        for (let i = 0; i < itemCount; i += 1) {
          const h = measured[keys[i]];
          if (Number.isFinite(h) && h > 0) heights[i] = Math.max(72, Math.ceil(h));
          offsets[i] = runningOffset;
          runningOffset += heights[i];
        }
        offsets[itemCount] = runningOffset;
        layout.totalHeight = runningOffset;
        if (virtualMetricsTimerRef.current) clearTimeout(virtualMetricsTimerRef.current);
        const smoothRemaining = Math.max(0, selectionSmoothScrollUntilRef.current - Date.now());
        virtualMetricsTimerRef.current = setTimeout(() => {
          virtualMetricsTimerRef.current = 0;
          setVirtualMetricsVersion(version => version + 1);
        }, Math.max(180, smoothRemaining + 60));
      }
    });
    virtualResizeObserverRef.current = observer;
    ayatScrollRef.current?.querySelectorAll(".ayat-row").forEach(row => {
      virtualObservedRowsRef.current.set(row.dataset.ayatKey, row);
      observer.observe(row);
    });
    return () => {
      observer.disconnect();
      virtualResizeObserverRef.current = null;
      virtualObservedRowsRef.current.clear();
      virtualRowRefCallbacksRef.current.clear();
      if (virtualMetricsRafRef.current) cancelAnimationFrame(virtualMetricsRafRef.current);
      virtualMetricsRafRef.current = 0;
      if (virtualMetricsTimerRef.current) clearTimeout(virtualMetricsTimerRef.current);
      virtualMetricsTimerRef.current = 0;
      if (scrollIndicatorTimerRef.current) clearTimeout(scrollIndicatorTimerRef.current);
      scrollIndicatorTimerRef.current = 0;
    };
  }, [selectedSurah?.number]);

  useEffect(() => {
    if (ayatScrollRef.current) updateAyatVirtualWindow(ayatScrollRef.current);
  }, [virtualLayout, updateAyatVirtualWindow, ayats?.length]);

  const markNavigationIntent = (intent) => { if (intent === "replace") routeNavigationIntentRef.current = "replace"; else if (routeNavigationIntentRef.current !== "replace") routeNavigationIntentRef.current = "push"; };
  const setPageMode               = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setPageMode(typeof v === 'function' ? v(store.getState().ui.pageMode) : v)); }, [dispatch]);
  const setHizbMode               = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setHizbMode(typeof v === 'function' ? v(store.getState().ui.hizbMode) : v)); }, [dispatch]);
  const setQuarterHizbMode        = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setQuarterHizbMode(typeof v === 'function' ? v(store.getState().ui.quarterHizbMode) : v)); }, [dispatch]);
  const setJuzMode                = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setJuzMode(typeof v === 'function' ? v(store.getState().ui.juzMode) : v)); }, [dispatch]);
  const setactivePageCoran        = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setActivePageCoran(typeof v === 'function' ? v(store.getState().ui.activePageCoran) : v)); }, [dispatch]);
  const autoPageFollow            = useSelector(sel.autoPageFollow);
  const setAutoPageFollow         = useCallback((v) => dispatch(uiActions.setAutoPageFollow(typeof v === "function" ? v(store.getState().ui.autoPageFollow) : v)), [dispatch]);
  const setActiveHizbCoran        = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setActiveHizbCoran(typeof v === 'function' ? v(store.getState().ui.activeHizbCoran) : v)); }, [dispatch]);
  const setActiveQuarterHizbCoran = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setActiveQuarterHizbCoran(typeof v === 'function' ? v(store.getState().ui.activeQuarterHizbCoran) : v)); }, [dispatch]);
  const setActiveJuzCoran         = useCallback((v) => { markNavigationIntent("push"); dispatch(uiActions.setActiveJuzCoran(typeof v === 'function' ? v(store.getState().ui.activeJuzCoran) : v)); }, [dispatch]);
  const [crossPlayingAyat, setCrossPlayingAyat] = useState(null);
  const currentMainAyat = crossPlayingAyat || ayats[mainAyatIdx];
  const [surahMeta,   setSurahMeta]   = useState(null); // { hizb, juz, page, wordCount }
  const prevSurah = useMemo(() => surahs?.find(s => s.number === (selectedSurah?.number ?? 1) - 1), [surahs, selectedSurah?.number]);
  const nextSurah = useMemo(() => surahs?.find(s => s.number === (selectedSurah?.number ?? 1) + 1), [surahs, selectedSurah?.number]);
  const [pageMeta,    setPageMeta]    = useState(null); // { hizb, juz, ayatCount, wordCount } for current page
  const getAyatHizb = useCallback((a) => {
    if (!a) return null;
    if (a.hizb != null) return a.hizb;
    if (a.hizbQuarter != null) return Math.ceil(a.hizbQuarter / 4);
    const sn = a.surahNumber ?? a.surah?.number ?? selectedSurah?.number;
    return sn ? getHizbForSurahAyah(sn, a.numberInSurah) : null;
  }, [selectedSurah?.number]);
  const getAyatQuarterHizb = useCallback((a) => {
    if (!a) return null;
    if (a.hizbQuarter != null) return clampQuarterHizbNumber(a.hizbQuarter);
    const sn = a.surahNumber ?? a.surah?.number ?? selectedSurah?.number;
    return sn ? getQuarterHizbForSurahAyah(sn, a.numberInSurah) : null;
  }, [selectedSurah?.number]);
  const getAyatJuz  = useCallback((a) => a?.juz ?? null, []);

  // Restore mutually-exclusive reading mode and its exact active position
  // whenever the browser navigates to another Quran history entry.
  useEffect(() => {
    if (activePage !== "quran" || isBookRoute) return;
    const routeState = resolveQuranReadingStateFromRoute(parsedRoute);

    // Disable the previously active mode first; enabling a mode clears its peers.
    dispatch(uiActions.setPageMode(false));
    dispatch(uiActions.setHizbMode(false));
    dispatch(uiActions.setQuarterHizbMode(false));
    dispatch(uiActions.setJuzMode(false));
    if (routeState.pageMode) dispatch(uiActions.setPageMode(true));
    else if (routeState.hizbMode) dispatch(uiActions.setHizbMode(true));
    else if (routeState.quarterHizbMode) dispatch(uiActions.setQuarterHizbMode(true));
    else if (routeState.juzMode) dispatch(uiActions.setJuzMode(true));

    dispatch(uiActions.setActivePageCoran(routeState.activePageCoran));
    dispatch(uiActions.setActiveHizbCoran(routeState.activeHizbCoran));
    dispatch(uiActions.setActiveQuarterHizbCoran(routeState.activeQuarterHizbCoran));
    dispatch(uiActions.setActiveJuzCoran(routeState.activeJuzCoran));
    preservePageRef.current = routeState.activePageCoran;
    preserveHizbRef.current = routeState.activeHizbCoran;
    preserveQuarterHizbRef.current = routeState.activeQuarterHizbCoran;
    preserveJuzRef.current = routeState.activeJuzCoran;
  }, [activePage, isBookRoute, location.key, location.pathname, location.search, parsedRoute, dispatch]);

  // Keep the full Quran route synchronized with the selected verse and reading position.
  // A restored browser-history entry is never overwritten until Redux matches it exactly.
  useEffect(() => {
    if (activePage !== "quran" || isBookRoute) {
      routeRestorePendingKeyRef.current = null;
      routeNavigationIntentRef.current = "push";
      return;
    }

    if (routeRestorePendingKeyRef.current === location.key) {
      const modeAligned = isQuranReadingStateAligned({
        route: parsedRoute,
        pageMode,
        hizbMode,
        quarterHizbMode,
        juzMode,
        activePageCoran,
        activeHizbCoran,
        activeQuarterHizbCoran,
        activeJuzCoran,
      });
      const surahAligned = parsedRoute.surahNum == null || selectedSurah?.number === parsedRoute.surahNum;
      const ayatAligned = parsedRoute.ayatNum == null || openAyatNum === parsedRoute.ayatNum;
      if (!modeAligned || !surahAligned || !ayatAligned) return;
      routeRestorePendingKeyRef.current = null;
      routeNavigationIntentRef.current = "push";
      return;
    }

    const ayatsBelongToSurah =
      Boolean(selectedSurah) &&
      settledSurahNum === selectedSurah.number &&
      Array.isArray(ayats) &&
      ayats.length > 0;
    const settledMainAyat = ayatsBelongToSurah ? ayats[mainAyatIdx] : null;
    const syncTarget = resolveReduxToUrlSync({
      activePage,
      isBookRoute,
      selectedSurah,
      openAyatNum,
      uxMode,
      quranReadingTier,
      isQuranUnlocked,
      allow3D,
      urlSurahNum,
      urlAyatNum,
      currentRouteParams: parsedRoute,
      pendingNavTarget: pendingNavTargetRef.current,
      currentPathname: location.pathname,
      currentSearch: location.search,
      pageMode,
      hizbMode,
      quarterHizbMode,
      juzMode,
      activePageCoran: activePageCoran ?? settledMainAyat?.page ?? null,
      activeHizbCoran: activeHizbCoran ?? getAyatHizb(settledMainAyat),
      activeQuarterHizbCoran: activeQuarterHizbCoran ?? getAyatQuarterHizb(settledMainAyat),
      activeJuzCoran: activeJuzCoran ?? getAyatJuz(settledMainAyat),
      ayats: ayatsBelongToSurah ? ayats : null,
      ayatsSurahNum: ayatsBelongToSurah ? selectedSurah.number : null,
    });
    if (!syncTarget) {
      routeNavigationIntentRef.current = "push";
      return;
    }

    const currentRouteInconsistent = !isQuranRouteConsistent(location.pathname, location.search);
    const replace = routeNavigationIntentRef.current === "replace" || currentRouteInconsistent;
    routeNavigationIntentRef.current = "push";
    const isSelectionDrivenAyatSync =
      Boolean(selectionDrivenRouteRef.current) &&
      Date.now() < selectionDrivenRouteRef.current.expiresAt &&
      selectionDrivenRouteRef.current.surahNum === selectedSurah?.number &&
      selectionDrivenRouteRef.current.ayatNum === openAyatNum;
    const navDelayMs = isSelectionDrivenAyatSync ? getSubmenuAnimationDelayMs(submenuAnimationEnabled) : 0;
    pendingNavTargetRef.current = { path: syncTarget.targetPath, expiresAt: Date.now() + 1000 + navDelayMs };
    if (navDelayMs > 0) {
      const navTimer = setTimeout(() => {
        navigate(syncTarget.targetRoute, { replace });
      }, navDelayMs);
      return () => clearTimeout(navTimer);
    }
    navigate(syncTarget.targetRoute, { replace });
  }, [
    activePage, isBookRoute, selectedSurah?.number, settledSurahNum, openAyatNum,
    uxMode, quranReadingTier, isQuranUnlocked, allow3D, urlSurahNum, urlAyatNum,
    currentUser?.uid, parsedRoute, location.key, location.pathname, location.search, navigate,
    pageMode, hizbMode, quarterHizbMode, juzMode,
    activePageCoran, activeHizbCoran, activeQuarterHizbCoran, activeJuzCoran,
    ayats, mainAyatIdx, getAyatHizb, getAyatQuarterHizb, getAyatJuz, submenuAnimationEnabled,
  ]);
  const [showSurahInfo, setShowSurahInfo] = useState(false);
  const [showAyatJump, setShowAyatJump] = useState(false);
  const [surahTextCache, setSurahTextCache] = useState({}); // surahNum → { numberInSurah: text } — feeds mastery calc

  // Escape key listener to close floating panels & quick actions
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowTajweedPanel(false);
        setShowOptionsPanel(false);
        setShowLangPanel(false);
        setShowAyatJump(false);
        setShowSurahInfo(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  const [ayatSearchInput, setAyatSearchInput] = useState("");
  const [translationLang, setTranslationLang] = useState(() => safeGetItem('quran_trans_lang', null)); // null | 'fr'|'en'|'tr'…
  useEffect(() => {
    if (translationLang) safeSetItem('quran_trans_lang', translationLang);
    else safeRemoveItem('quran_trans_lang');
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, [translationLang]);
  useEffect(() => {
    const restoreTranslationPreference = () => {
      setTranslationLang(safeGetItem("quran_trans_lang", null));
      setRecitatorId(safeGetItem("quran_recitator", "ar.alafasy") || "ar.alafasy");
    };
    window.addEventListener("quran:preferences-restored", restoreTranslationPreference);
    return () => window.removeEventListener("quran:preferences-restored", restoreTranslationPreference);
  }, []);
  const [translations, setTranslations] = useState({}); // { 'fr:2': [{numberInSurah, text}] }
  const [wbwTranslations, setWbwTranslations] = useState({}); // { 'fr:2': { [ayahNum]: [word1, word2] } }
  const wakeLockRef  = useRef(null);

  const [showRappel, setShowRappel] = useState(false);
  const [showScheduledReminders, setShowScheduledReminders] = useState(false);
  const [showArchitectureModal, setShowArchitectureModal] = useState(false);
  const [activeReminderToast, setActiveReminderToast] = useState(null);
  const [aideMemoireClickModes, setAideMemoireClickModes] = useState({});
  const [inlineDiscoveryByAyat, setInlineDiscoveryByAyat] = useState({});
  const [closingDiscoveryByAyat, setClosingDiscoveryByAyat] = useState({});
  const closingDiscoveryTimersRef = useRef({});
  const inlineDiscoveryByAyatRef = useRef(inlineDiscoveryByAyat);
  inlineDiscoveryByAyatRef.current = inlineDiscoveryByAyat;
  const [inlineReviseModeByAyat, setInlineReviseModeByAyat] = useState({});
  const [inlineAudioMuteByAyat, setInlineAudioMuteByAyat] = useState({});
  const [inlineAudioMuteLoadingKey, setInlineAudioMuteLoadingKey] = useState(null);
  const inlineAudioMuteByAyatRef = useRef(inlineAudioMuteByAyat);
  inlineAudioMuteByAyatRef.current = inlineAudioMuteByAyat;
  const currentMainAyatKeyRef = useRef(null);
  const currentInlineMuteIntervalsRef = useRef([]);
  const [inlineRightDockEl, setInlineRightDockEl] = useState(null);
  const isNarrowInlineDock = virtualViewportWidth <= 768;
  const isInlineDockActive = isNarrowInlineDock && !explicitFullScreen && !fullScreenSelectedAyat && Boolean(selectedSurah);

  const activeInlineDockState = useMemo(() => {
    if (!isInlineDockActive || !selectedSurah) {
      return { ayatKey: null, ayatNum: null, hasControls: false };
    }
    const discoveryKeys = Object.keys(inlineDiscoveryByAyat || {}).filter((key) =>
      isDiscoveryActive(inlineDiscoveryByAyat, key)
    );
    const audioMuteKeys = Object.keys(inlineAudioMuteByAyat || {}).filter((key) =>
      Boolean(inlineAudioMuteByAyat[key])
    );
    const wordColorAyatKey = Object.entries(aideMemoireClickModes || {}).find(
      ([, modeVal]) => modeVal === "wordColor"
    )?.[0];
    const openKey = openCrossAyatKey
      || (openAyatNum != null ? getAyatSelectionKey(selectedSurah.number, openAyatNum) : null);
    const partSelectKey = partSelectAyat != null
      ? getAyatSelectionKey(selectedSurah.number, partSelectAyat)
      : null;

    let ayatKey = null;
    if (inlineGroupCreate?.ayatKey) ayatKey = inlineGroupCreate.ayatKey;
    else if (partTemplateAssignTarget?.ayatKey) ayatKey = partTemplateAssignTarget.ayatKey;
    else if (partDeleteAyatKey) ayatKey = partDeleteAyatKey;
    else if (partGroupSelectionId && partGroupSelectionAyat) ayatKey = partGroupSelectionAyat;
    else if (partSelectKey) ayatKey = partSelectKey;
    else if (openKey) ayatKey = openKey;
    else if (audioMuteKeys.length > 0) ayatKey = audioMuteKeys[0];
    else if (discoveryKeys.length > 0) ayatKey = discoveryKeys[0];
    else if (wordColorAyatKey != null) ayatKey = getAyatSelectionKey(selectedSurah.number, wordColorAyatKey);

    if (!ayatKey) {
      return { ayatKey: null, ayatNum: null, hasControls: false };
    }

    const parsedAyatNum = String(ayatKey).includes(":")
      ? String(ayatKey).split(":")[1]
      : String(ayatKey);
    const hasWordColorHere = wordColorAyatKey != null
      && getAyatSelectionKey(selectedSurah.number, wordColorAyatKey) === ayatKey;
    const hasDiscoveryHere = isDiscoveryActive(inlineDiscoveryByAyat, ayatKey);
    const hasAudioMuteHere = Boolean(inlineAudioMuteByAyat[ayatKey]);
    const hasSelectionHere = Boolean(partGroupSelectionId && partGroupSelectionAyat === ayatKey);
    const hasTemplateHere = partTemplateAssignTarget?.ayatKey === ayatKey;
    const hasPartDeleteHere = partDeleteAyatKey === ayatKey;
    const hasCreateHere = inlineGroupCreate?.ayatKey === ayatKey;
    const hasControls = Boolean(
      hasDiscoveryHere
      || hasAudioMuteHere
      || hasWordColorHere
      || hasSelectionHere
      || hasTemplateHere
      || hasPartDeleteHere
      || hasCreateHere
      || (showInlineGroupControls && (openKey === ayatKey || partSelectKey === ayatKey || hasDiscoveryHere || hasAudioMuteHere || hasWordColorHere))
    );

    return { ayatKey, ayatNum: parsedAyatNum, hasControls };
  }, [
    isInlineDockActive,
    selectedSurah,
    inlineDiscoveryByAyat,
    inlineAudioMuteByAyat,
    aideMemoireClickModes,
    openCrossAyatKey,
    openAyatNum,
    partSelectAyat,
    inlineGroupCreate,
    partTemplateAssignTarget,
    partDeleteAyatKey,
    partGroupSelectionId,
    partGroupSelectionAyat,
    showInlineGroupControls,
  ]);

  useEffect(() => {
    if (!inlineRightDockEl || !activeInlineDockState.hasControls || !activeInlineDockState.ayatKey) {
      if (inlineRightDockEl) {
        delete inlineRightDockEl.dataset.dockOccluded;
      }
      return undefined;
    }
    let rafId = 0;
    let settleTimer = null;
    let lastTop = -1;
    let lastRight = -1;
    let lastMaxH = -1;
    let lastOccluded = null;

    let resizeObserver = null;
    let observedRowEl = null;

    const updateDockTop = () => {
      rafId = 0;
      const scrollEl = ayatScrollRef.current;
      const parentEl = inlineRightDockEl.offsetParent || scrollEl?.parentElement || scrollEl;
      const parentRect = parentEl?.getBoundingClientRect?.();
      const scrollRect = scrollEl?.getBoundingClientRect?.();
      const parentTop = parentRect ? parentRect.top : (scrollRect ? scrollRect.top : 0);
      const parentWidth = (parentRect && parentRect.width > 0) ? parentRect.width : window.innerWidth;
      const parentRight = parentRect ? parentRect.right : (parentTop >= 0 ? window.innerWidth : parentWidth);
      const parentHeight = (parentRect && parentRect.height > 0)
        ? parentRect.height
        : ((scrollRect && scrollRect.height > 0) ? scrollRect.height : (scrollEl?.clientHeight || window.innerHeight));
      const parentBottom = parentTop + parentHeight;
      const minTop = 6;
      const rootStyle = window.getComputedStyle(document.documentElement);
      const playerH = parseFloat(rootStyle.getPropertyValue("--player-h")) || 54;
      const playerLoopH = parseFloat(rootStyle.getPropertyValue("--player-loop-h")) || 0;
      const scrollbarW = scrollEl ? Math.max(0, scrollEl.offsetWidth - scrollEl.clientWidth) : 0;

      const bodyEl = ayatBodyRefs.current[activeInlineDockState.ayatKey];
      const rowEl = bodyEl?.closest?.(".ayat-row") || bodyEl || null;
      if (resizeObserver && rowEl !== observedRowEl) {
        if (observedRowEl) resizeObserver.unobserve(observedRowEl);
        observedRowEl = rowEl;
        if (observedRowEl) resizeObserver.observe(observedRowEl);
      }
      const rowRect = rowEl?.getBoundingClientRect?.();
      const hasRowRect = Boolean(rowRect && rowRect.height > 0 && rowRect.width > 0);
      const masteryEl = bodyEl?.querySelector?.(".ayat-right-col") || bodyEl?.querySelector?.(".ayat-mastery-col") || null;
      const masteryRect = masteryEl?.getBoundingClientRect?.();
      const hasVisibleMastery = Boolean(masteryRect && masteryRect.height > 0 && masteryRect.width > 0);
      const baseRight = Math.max(scrollbarW + 4, 6);
      const rawRight = hasVisibleMastery
        ? Math.max(baseRight, Math.round(parentRight - masteryRect.right))
        : (hasRowRect ? Math.max(baseRight, Math.round(parentRight - rowRect.right + 6)) : baseRight);

      const dockRect = inlineRightDockEl.getBoundingClientRect?.();
      const dockWidth = (dockRect && dockRect.width > 0) ? dockRect.width : (window.innerWidth <= 480 ? 84 : 86);
      const maxRight = Math.max(6, Math.round(parentWidth - dockWidth - 6));
      const nextRight = Math.min(rawRight, maxRight);
      const dockLeft = parentRight - nextRight - dockWidth;

      let safeBottomViewport = Math.min(parentBottom - 6, Math.round(window.innerHeight - playerH - playerLoopH - 8));
      const checkBottomObstacle = (el) => {
        if (!el) return;
        const rect = el.getBoundingClientRect?.();
        if (!rect || rect.height <= 0 || rect.width <= 0) return;
        const horizontallyOverlaps = rect.right > dockLeft - 6 && rect.left < parentRight - nextRight + 6;
        if (horizontallyOverlaps && rect.top > parentTop + minTop + 40) {
          safeBottomViewport = Math.min(safeBottomViewport, Math.round(rect.top - 8));
        }
      };
      checkBottomObstacle(document.querySelector(".player-bar"));
      checkBottomObstacle(document.querySelector(".surah-floating-nav"));
      checkBottomObstacle(document.querySelector(".reciter-trigger"));

      const maxParentBottom = Math.max(minTop, Math.round(parentHeight - 6));
      const safeBottomEdge = Math.max(minTop, Math.min(maxParentBottom, Math.round(safeBottomViewport - parentTop)));
      const rowTopInParent = hasRowRect ? Math.round(rowRect.top - parentTop) : minTop;
      const rowBottomInParent = hasRowRect ? Math.round(rowRect.bottom - parentTop) : safeBottomEdge;
      const visibleRowTop = Math.max(minTop, rowTopInParent);
      const visibleRowBottom = Math.min(safeBottomEdge, rowBottomInParent);

      const minDockH = Math.min(64, Math.max(24, safeBottomEdge - minTop));
      const masteryTopInParent = hasVisibleMastery
        ? Math.round(masteryRect.top - parentTop)
        : rowTopInParent;
      const belowMasteryTop = hasVisibleMastery
        ? Math.round(masteryRect.bottom - parentTop + 6)
        : Math.max(minTop, rowTopInParent + 6);
      const desiredTop = Math.max(visibleRowTop, belowMasteryTop);
      const availableInRow = Math.round(visibleRowBottom - desiredTop - 4);
      const isRowOutOfView = hasRowRect && (rowBottomInParent <= minTop + 4 || rowTopInParent >= safeBottomEdge - 4);
      const isOccludedByBottom = hasVisibleMastery
        && masteryTopInParent < safeBottomEdge
        && belowMasteryTop + minDockH > safeBottomEdge;
      const isOccluded = !bodyEl
        || isOccludedByBottom
        || isRowOutOfView
        || (hasRowRect && availableInRow < 28);

      if (isOccluded !== lastOccluded) {
        lastOccluded = isOccluded;
        if (isOccluded) {
          inlineRightDockEl.dataset.dockOccluded = "true";
        } else {
          delete inlineRightDockEl.dataset.dockOccluded;
        }
      }

      const maxTop = Math.max(minTop, Math.round(visibleRowBottom - 28));
      const nextTop = isOccluded
        ? Math.max(minTop, Math.min(maxParentBottom, desiredTop))
        : Math.max(visibleRowTop, Math.min(maxTop, desiredTop));
      const maxAllowedBottom = hasRowRect ? Math.min(safeBottomEdge, rowBottomInParent - 4) : safeBottomEdge;
      const nextMaxH = Math.max(
        28,
        Math.min(
          Math.max(0, Math.round(parentHeight - nextTop - 6)),
          Math.max(0, Math.round(maxAllowedBottom - nextTop))
        )
      );

      if (nextRight !== lastRight) {
        lastRight = nextRight;
        inlineRightDockEl.style.setProperty("--inline-right-dock-right", `${nextRight}px`);
      }
      if (nextTop !== lastTop) {
        lastTop = nextTop;
        inlineRightDockEl.style.setProperty("--inline-right-dock-top", `${nextTop}px`);
      }
      if (nextMaxH !== lastMaxH) {
        lastMaxH = nextMaxH;
        inlineRightDockEl.style.setProperty("--inline-right-dock-max-height", `${nextMaxH}px`);
      }
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateDockTop);
    };

    const scrollEl = ayatScrollRef.current;
    const parentEl = inlineRightDockEl.offsetParent || scrollEl?.parentElement || null;
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(scheduleUpdate);
      resizeObserver.observe(inlineRightDockEl);
      if (scrollEl) resizeObserver.observe(scrollEl);
      if (parentEl && parentEl !== scrollEl) resizeObserver.observe(parentEl);
    }
    updateDockTop();
    settleTimer = window.setTimeout(scheduleUpdate, 300);
    scrollEl?.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (settleTimer) window.clearTimeout(settleTimer);
      scrollEl?.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      resizeObserver?.disconnect();
      delete inlineRightDockEl.dataset.dockOccluded;
    };
  }, [
    inlineRightDockEl,
    activeInlineDockState.hasControls,
    activeInlineDockState.ayatKey,
    virtualViewportWidth,
    virtualMetricsVersion,
    openAyatNum,
    openCrossAyatKey,
  ]);

  useEffect(() => {
    const timersMap = closingDiscoveryTimersRef.current;
    return () => {
      Object.values(timersMap).forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  const clearClosingDiscoveryEntry = useCallback((ayatCompositeKey) => {
    const existingTimer = closingDiscoveryTimersRef.current[ayatCompositeKey];
    if (existingTimer) {
      clearTimeout(existingTimer);
      delete closingDiscoveryTimersRef.current[ayatCompositeKey];
    }
    setClosingDiscoveryByAyat((prev) => {
      if (!prev[ayatCompositeKey]) return prev;
      const next = { ...prev };
      delete next[ayatCompositeKey];
      return next;
    });
  }, []);

  const closeDiscoveryWithTransition = useCallback((ayatCompositeKey) => {
    const snap = inlineDiscoveryByAyatRef.current?.[ayatCompositeKey] || null;
    const existingTimer = closingDiscoveryTimersRef.current[ayatCompositeKey];
    if (existingTimer) {
      clearTimeout(existingTimer);
      delete closingDiscoveryTimersRef.current[ayatCompositeKey];
    }
    setInlineDiscoveryByAyat((prev) => closeDiscoveryForAyat(prev, ayatCompositeKey));
    const canAnimate = Boolean(submenuAnimationEnabled) && !prefersReducedMotion();
    if (!canAnimate || !snap) {
      setClosingDiscoveryByAyat((prev) => {
        if (!prev[ayatCompositeKey]) return prev;
        const next = { ...prev };
        delete next[ayatCompositeKey];
        return next;
      });
      return;
    }
    setClosingDiscoveryByAyat((prev) => ({ ...prev, [ayatCompositeKey]: snap }));
    closingDiscoveryTimersRef.current[ayatCompositeKey] = setTimeout(() => {
      delete closingDiscoveryTimersRef.current[ayatCompositeKey];
      setClosingDiscoveryByAyat((prev) => {
        if (!prev[ayatCompositeKey]) return prev;
        const next = { ...prev };
        delete next[ayatCompositeKey];
        return next;
      });
    }, INLINE_COLLAPSIBLE_CLOSE_MS);
  }, [submenuAnimationEnabled]);

  const toggleDiscoveryWithTransition = useCallback((ayatCompositeKey) => {
    if (isDiscoveryActive(inlineDiscoveryByAyatRef.current, ayatCompositeKey)) {
      closeDiscoveryWithTransition(ayatCompositeKey);
      return;
    }
    clearClosingDiscoveryEntry(ayatCompositeKey);
    setInlineDiscoveryByAyat((prev) => toggleDiscoveryForAyat(prev, ayatCompositeKey));
  }, [clearClosingDiscoveryEntry, closeDiscoveryWithTransition]);

  // Background Notification Scheduler loop for daily Quran revisions & memorizations
  useEffect(() => {
    const cleanup = initNotificationScheduler({
      onTrigger: (payload) => {
        setActiveReminderToast(payload);
      },
      onNavigate: (path) => {
        navigate(path);
      },
    });

    const handleToastEvent = (e) => {
      if (e.detail) {
        setActiveReminderToast(e.detail);
      }
    };
    window.addEventListener("quran_reminder_toast", handleToastEvent);

    return () => {
      cleanup();
      window.removeEventListener("quran_reminder_toast", handleToastEvent);
    };
  }, [navigate]);

  const surahs_ref    = useRef(surahs);
  const ayats_ref     = useRef(ayats);
  const handleSetAideMemoireClickMode = useCallback((ayatNum, mode) => {
    setAideMemoireClickModes(prev => ({ ...prev, [ayatNum]: mode }));
  }, []);
  const handleStartPartCreate = useCallback((ayatNum) => {
    setAideMemoireClickModes(prev => {
      const next = { ...prev };
      delete next[ayatNum];
      return next;
    });
    dispatch(quranActions.setSubmenuMode("apprentissage"));
    dispatch(quranActions.setOpenAyatNum(ayatNum));
    setPartSelectGroupId(null);
    setPartGroupSelectionId(null);
    setPartGroupSelectionAyat(null);
    setPartDeleteAyatKey(null);
    dispatch(learnActions.setPartSelectAyat(ayatNum));
    dispatch(learnActions.setPartSelectStep("start"));
    dispatch(learnActions.setPartSelectStart(null));
    if (!disableAyatAutoScroll) requestAnimationFrame(() => ayatRefs.current[ayatNum]?.scrollIntoView?.({ behavior: "smooth", block: "center" }));
  }, [dispatch, disableAyatAutoScroll]);
  const handleStartPartGroupSelection = useCallback((surahNum, ayatNum, groupId) => {
    setAideMemoireClickModes(prev => {
      const next = { ...prev };
      delete next[ayatNum];
      return next;
    });
    dispatch(quranActions.setSubmenuMode("apprentissage"));
    dispatch(quranActions.setOpenAyatNum(ayatNum));
    setPartSelectGroupId(null);
    setPartTemplateAssignTarget(null);
    setPartDeleteAyatKey(null);
    setPartGroupSelectionAyat(getAyatSelectionKey(surahNum, ayatNum));
    dispatch(learnActions.setPartSelectAyat(null));
    dispatch(learnActions.setPartSelectStep(null));
    dispatch(learnActions.setPartSelectStart(null));
    setPartGroupSelectionId(groupId);
    if (!disableAyatAutoScroll) requestAnimationFrame(() => ayatBodyRefs.current[getAyatSelectionKey(surahNum, ayatNum)]?.scrollIntoView?.({ behavior: "smooth", block: "center" }));
  }, [dispatch, disableAyatAutoScroll]);
  const createGlobalPartGroup = useCallback((name, color = "#5bc8f5") => {
    const group = { id: "global-group-" + Date.now(), name: String(name || "").trim() || "Nouveau groupe", color: color || "#5bc8f5" };
    setGlobalPartGroups(current => [...(Array.isArray(current) ? current : []), group]);
    return group.id;
  }, []);
  const updateGlobalPartGroup = useCallback((groupId, changes) => {
    setGlobalPartGroups(current => {
      const groups = Array.isArray(current) ? current : [];
      if (!groups.some(group => group.id === groupId)) return groups;
      return groups.map(group => group.id === groupId ? { ...group, ...changes } : group);
    });
  }, []);
  const deleteGlobalPartGroup = useCallback((groupId) => {
    recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS, String(groupId));
    setGlobalPartGroups(current => current.filter(group => group.id !== groupId));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
    setGlobalPhrasePatterns(current => (Array.isArray(current) ? current : []).map(item => item.groupId === groupId ? { ...item, groupId: null } : item));
    setGlobalPartTemplates(current => (Array.isArray(current) ? current : []).map(item => item.groupId === groupId ? { ...item, groupId: null } : item));
    setGlobalWordRules(current => (Array.isArray(current) ? current : []).map(item => item.groupId === groupId ? { ...item, groupId: null } : item));
    setGlobalWordStyles(current => {
      if (!current || typeof current !== "object") return {};
      let changed = false;
      const next = { ...current };
      for (const [key, entry] of Object.entries(next)) {
        if (entry?.groupId === groupId) {
          next[key] = { ...entry, groupId: null };
          changed = true;
        }
      }
      return changed ? next : current;
    });
    setPartGroupSelectionId(current => {
      if (current === groupId) {
        setPartGroupSelectionAyat(null);
        return null;
      }
      return current;
    });
    setPartSelectGroupId(current => (current === groupId ? null : current));
  }, []);
  const createGlobalPhrasePattern = useCallback(({ text, label = "", color = "#5bc8f5", groupId = null }) => {
    const cleanText = String(text || "").trim();
    if (!cleanText) return null;
    const entry = {
      id: "global-phrase-" + Date.now(),
      text: cleanText,
      label: String(label || "").trim(),
      color: color || "#5bc8f5",
      groupId: groupId || null,
    };
    setGlobalPhrasePatterns(current => [...(Array.isArray(current) ? current : []), entry]);
    return entry.id;
  }, []);
  const updateGlobalPhrasePattern = useCallback((patternId, changes) => {
    setGlobalPhrasePatterns(current => {
      const list = Array.isArray(current) ? current : [];
      if (!list.some(item => item.id === patternId)) return list;
      return list.map(item => item.id === patternId ? { ...item, ...changes } : item);
    });
  }, []);
  const deleteGlobalPhrasePattern = useCallback((patternId) => {
    recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS, String(patternId));
    setGlobalPhrasePatterns(current => (Array.isArray(current) ? current : []).filter(item => item.id !== patternId));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, []);
  const createGlobalPartTemplate = useCallback(({ name, color = "#5bc8f5", groupId = null }) => {
    const cleanName = String(name || "").trim();
    if (!cleanName) return null;
    const entry = {
      id: "global-template-" + Date.now(),
      name: cleanName,
      color: color || "#5bc8f5",
      groupId: groupId || null,
    };
    setGlobalPartTemplates(current => [...(Array.isArray(current) ? current : []), entry]);
    return entry.id;
  }, []);
  const updateGlobalPartTemplate = useCallback((templateId, changes) => {
    setGlobalPartTemplates(current => {
      const list = Array.isArray(current) ? current : [];
      if (!list.some(item => item.id === templateId)) return list;
      return list.map(item => item.id === templateId ? { ...item, ...changes } : item);
    });
  }, []);
  const deleteGlobalPartTemplate = useCallback((templateId) => {
    recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES, String(templateId));
    setGlobalPartTemplates(current => (Array.isArray(current) ? current : []).filter(item => item.id !== templateId));
    const currentLearnData = store.getState()?.learn?.data || {};
    for (const [entryKey, entry] of Object.entries(currentLearnData)) {
      if (!Array.isArray(entry?.parts) || !entry.parts.some(p => p?.templateId === templateId)) continue;
      dispatch(learnActions.setLearnEntry({
        key: entryKey,
        value: {
          ...entry,
          parts: entry.parts.map(p => (p?.templateId === templateId ? clearPartTemplate(p) : p)),
        },
      }));
    }
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, [dispatch]);
  const handleCreateInlineGroup = useCallback((surahNum, ayatNum, ayatKey, { name, color, hasParts, existingCount = 0 }) => {
    const finalColor = color || "#5bc8f5";
    const finalName = String(name || "").trim() || `Bloc ${existingCount + 1}`;
    const newGroupId = "group-" + Date.now();
    const localGroup = { id: newGroupId, name: finalName, color: finalColor };
    setLData(surahNum, ayatNum, d => ({
      ...d,
      partGroups: [...(Array.isArray(d.partGroups) ? d.partGroups : []), localGroup],
    }));
    setInlineGroupCreate(null);
    if (hasParts) {
      setPartSelectGroupId(null);
      dispatch(learnActions.setPartSelectAyat(null));
      dispatch(learnActions.setPartSelectStep(null));
      dispatch(learnActions.setPartSelectStart(null));
      setPartGroupSelectionAyat(ayatKey);
      setPartGroupSelectionId(newGroupId);
      showInlineGroupFeedback(ayatKey, {
        icon: "✓",
        message: `Groupe local « ${finalName} » créé — cliquez sur des parties de l’ayat pour les y ajouter.`,
        color: finalColor,
        dismissKey: "local_group_created_select",
      }, 7000);
    } else {
      setPartGroupSelectionId(null);
      setPartGroupSelectionAyat(null);
      setPartSelectGroupId(newGroupId);
      dispatch(learnActions.setPartSelectAyat(ayatNum));
      dispatch(learnActions.setPartSelectStep("start"));
      dispatch(learnActions.setPartSelectStart(null));
      showInlineGroupFeedback(ayatKey, {
        icon: "✓",
        message: `Groupe local « ${finalName} » créé — cliquez le 1er puis le dernier mot dans l’ayat.`,
        color: finalColor,
        dismissKey: "local_group_created_split",
      }, 7000);
    }
    return newGroupId;
  }, [dispatch, setLData, showInlineGroupFeedback]);
  const handleSaveInlineGroupEdit = useCallback((surahNum, ayatNum, ayatKey) => {
    if (!inlineGroupEdit || inlineGroupEdit.ayatKey !== ayatKey) return;
    const trimmed = String(inlineGroupEdit.name || "").trim();
    if (!trimmed) {
      setInlineGroupEdit(prev => prev ? { ...prev, error: "Le nom du groupe est requis." } : prev);
      return;
    }
    const nextColor = inlineGroupEdit.color || "#5bc8f5";
    const targetId = inlineGroupEdit.groupId;
    const isGlobalGroup = Array.isArray(globalPartGroups) && globalPartGroups.some(g => g.id === targetId);
    if (isGlobalGroup) {
      updateGlobalPartGroup(targetId, { name: trimmed, color: nextColor });
    } else {
      setLData(surahNum, ayatNum, d => ({
        ...d,
        partGroups: (d.partGroups || []).map(g => g.id === targetId ? { ...g, name: trimmed, color: nextColor } : g),
      }));
    }
    setInlineGroupEdit(null);
    showInlineGroupFeedback(ayatKey, {
      icon: "✓",
      message: `Groupe « ${trimmed} » modifié.`,
      color: nextColor,
    }, 5000);
  }, [globalPartGroups, inlineGroupEdit, setLData, updateGlobalPartGroup, showInlineGroupFeedback]);
  const handleDeleteInlineGroup = useCallback((surahNum, ayatNum, ayatKey, group, currentLd) => {
    if (!group?.id) return;
    const isGlobalGroup = Array.isArray(globalPartGroups) && globalPartGroups.some(g => g.id === group.id);
    const undoSnapshot = {
      surahNum,
      ayatNum,
      group,
      isGlobalGroup,
      prevLocalGroups: Array.isArray(currentLd?.partGroups) ? currentLd.partGroups : [],
      prevParts: Array.isArray(currentLd?.parts) ? currentLd.parts : [],
      prevGlobalGroups: isGlobalGroup && Array.isArray(globalPartGroups) ? globalPartGroups : null,
    };
    setLData(surahNum, ayatNum, d => ({
      ...d,
      partGroups: (d.partGroups || []).filter(g => g.id !== group.id),
      parts: unassignGroupParts(d.parts || [], group.id),
    }));
    if (isGlobalGroup) {
      deleteGlobalPartGroup(group.id);
    }
    setInlineGroupEdit(prev => (prev?.groupId === group.id ? null : prev));
    if (partGroupSelectionId === group.id) {
      setPartGroupSelectionId(null);
      setPartGroupSelectionAyat(null);
    }
    if (partSelectGroupId === group.id) {
      setPartSelectGroupId(null);
    }
    showInlineGroupFeedback(ayatKey, {
      icon: "🗑",
      message: `Groupe « ${group.name || "Bloc"} » supprimé (parties conservées).`,
      color: group.color || "#5bc8f5",
      undoSnapshot,
    }, 9000);
  }, [deleteGlobalPartGroup, globalPartGroups, partGroupSelectionId, partSelectGroupId, setLData, showInlineGroupFeedback]);
  const handleUndoInlineGroupDelete = useCallback((feedback) => {
    const snap = feedback?.undoSnapshot;
    if (!snap) return;
    if (snap.kind === "part") {
      setLData(snap.surahNum, snap.ayatNum, d =>
        restoreDeletedLearningPartToEntry(d, {
          part: snap.part,
          prevParts: snap.prevParts,
          prevPartTombstones: snap.prevPartTombstones,
          deletedAt: snap.deletedAt,
        })
      );
      const partLabel = snap.part?.name || (snap.part?.text ? `« ${snap.part.text.slice(0, 26)}${snap.part.text.length > 26 ? "…" : ""} »` : "cette partie");
      showInlineGroupFeedback(feedback.ayatKey, {
        icon: "↺",
        message: `Partie ${partLabel} restaurée.`,
        color: "#3eb8a0",
      }, 5000);
      return;
    }
    if (snap.isGlobalGroup && Array.isArray(snap.prevGlobalGroups)) {
      setGlobalPartGroups(snap.prevGlobalGroups);
    }
    setLData(snap.surahNum, snap.ayatNum, d => ({
      ...d,
      partGroups: snap.prevLocalGroups,
      parts: snap.prevParts,
    }));
    showInlineGroupFeedback(feedback.ayatKey, {
      icon: "↺",
      message: `Groupe « ${snap.group?.name || "Bloc"} » restauré.`,
      color: snap.group?.color || "#5bc8f5",
    }, 5000);
  }, [setLData, showInlineGroupFeedback]);
  const handleDeleteInlinePart = useCallback((surahNum, ayatNum, ayatKey, part, currentLd, { silentBanner = false } = {}) => {
    if (!part || part.id == null) return null;
    const partIdStr = String(part.id);
    const prevParts = Array.isArray(currentLd?.parts) ? currentLd.parts : [];
    const prevPartTombstones = currentLd?.partTombstones || null;
    const tombstone = recordLocalTombstone(
      TOMBSTONE_SCOPES.LEARN_PARTS,
      `${surahNum}:${ayatNum}:${partIdStr}`
    );
    setLData(surahNum, ayatNum, d => removeLearningPartFromEntry(d, partIdStr, tombstone));
    if (playingPartRef.current?.ayatNum === ayatNum && String(playingPartRef.current?.partId) === partIdStr) {
      try {
        partAudioRef.current?.pause?.();
      } catch {}
      setPlayingPart(null);
      setPartCurrentMs(0);
      stopPartRaf();
    }
    const remainingCount = prevParts.filter(p => String(p?.id ?? "") !== partIdStr).length;
    if (remainingCount === 0) {
      setPartDeleteAyatKey(prev => (prev === ayatKey ? null : prev));
    }
    const undoSnapshot = {
      kind: "part",
      surahNum,
      ayatNum,
      part,
      prevParts,
      prevPartTombstones,
      deletedAt: tombstone?.deletedAt || new Date().toISOString(),
    };
    if (!silentBanner) {
      const partLabel = part.name || (part.text ? `« ${part.text.slice(0, 26)}${part.text.length > 26 ? "…" : ""} »` : "cette partie");
      showInlineGroupFeedback(ayatKey, {
        icon: "🗑",
        message: `Partie ${partLabel} supprimée.`,
        color: "#e05a5a",
        undoSnapshot,
      }, 9000);
    }
    return undoSnapshot;
  }, [setLData, setPlayingPart, setPartCurrentMs, stopPartRaf, showInlineGroupFeedback]);
  const setGlobalWordColor = useCallback((word, color) => {
    const key = normalizeAr(word);
    if (!key) return;
    setGlobalWordColors(current => {
      const next = { ...current };
      if (color) next[key] = color;
      else delete next[key];
      return next;
    });
  }, []);
  const setGlobalWordStyle = useCallback((word, styleObj) => {
    const key = normalizeAr(word);
    if (!key) return;
    setGlobalWordStyles(current => {
      const next = { ...(current && typeof current === "object" ? current : {}) };
      if (styleObj && typeof styleObj === "object") next[key] = styleObj;
      else delete next[key];
      return next;
    });
  }, []);
  const createGlobalWordRule = useCallback((rule) => {
    const pattern = String(rule?.pattern || "").trim();
    if (!pattern) return null;
    const entry = {
      ...rule,
      id: "word-rule-" + Date.now(),
      pattern,
    };
    setGlobalWordRules(current => [...(Array.isArray(current) ? current : []), entry]);
    return entry.id;
  }, []);
  const updateGlobalWordRule = useCallback((ruleId, changes) => {
    setGlobalWordRules(current => {
      const list = Array.isArray(current) ? current : [];
      if (!list.some(item => item.id === ruleId)) return list;
      return list.map(item => item.id === ruleId ? { ...item, ...changes } : item);
    });
  }, []);
  const deleteGlobalWordRule = useCallback((ruleId) => {
    recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_WORD_RULES, String(ruleId));
    setGlobalWordRules(current => (Array.isArray(current) ? current : []).filter(item => item.id !== ruleId));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, []);
  const clearManualColorsForWordKeys = useCallback((wordsOrText) => {
    const tokens = Array.isArray(wordsOrText)
      ? wordsOrText
      : String(wordsOrText || "").split(/[\s,،;؛]+/).filter(Boolean);
    const keys = tokens.map(w => normalizeAr(w)).filter(Boolean);
    if (keys.length === 0) return;
    setGlobalWordColors(current => {
      if (!current || typeof current !== "object") return current;
      let mutated = false;
      const next = { ...current };
      for (const k of keys) {
        if (Object.prototype.hasOwnProperty.call(next, k)) {
          delete next[k];
          mutated = true;
        }
      }
      return mutated ? next : current;
    });
  }, []);
  const createGlobalWordType = useCallback((typeInput) => {
    const trimmedName = typeof typeInput?.name === "string" ? typeInput.name.trim() : "";
    if (!trimmedName) return null;
    const assignedId = typeInput?.id && String(typeInput.id).trim()
      ? String(typeInput.id).trim()
      : `word-type-${Date.now()}`;
    setGlobalWordTypes(current => createGlobalWordTypeEntry(current, { ...typeInput, id: assignedId }, normalizeAr).nextTypes);
    if (typeInput?.words) clearManualColorsForWordKeys(typeInput.words);
    return assignedId;
  }, [clearManualColorsForWordKeys]);
  const updateGlobalWordType = useCallback((typeId, changes) => {
    setGlobalWordTypes(current => updateGlobalWordTypeEntry(current, typeId, changes, normalizeAr));
  }, []);
  const deleteGlobalWordType = useCallback((typeId) => {
    if (!typeId) return;
    recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES, String(typeId));
    setGlobalWordTypes(current => deleteGlobalWordTypeEntry(current, typeId));
    setSelectedGlobalWordTypeId(curr => (curr === typeId ? null : curr));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
  }, []);
  const addWordsToGlobalWordTypeHandler = useCallback((typeId, wordsOrText) => {
    if (!typeId) return;
    clearManualColorsForWordKeys(wordsOrText);
    setGlobalWordTypes(current => addWordsToGlobalWordType(current, typeId, wordsOrText, normalizeAr));
  }, [clearManualColorsForWordKeys]);
  const removeWordFromGlobalWordTypeHandler = useCallback((typeId, word) => {
    setGlobalWordTypes(current => removeWordFromGlobalWordType(current, typeId, word, normalizeAr));
  }, []);
  const toggleWordInGlobalWordTypeHandler = useCallback((typeId, word) => {
    const key = normalizeAr(word);
    if (!key || !typeId) return;
    clearManualColorsForWordKeys([key]);
    setGlobalWordTypes(current => toggleWordInGlobalWordType(current, typeId, key, normalizeAr).nextTypes);
  }, [clearManualColorsForWordKeys]);
  const restoreDefaultGlobalWordTypesHandler = useCallback(() => {
    setGlobalWordTypes(current => restoreDefaultGlobalWordTypes(current));
  }, []);
  const importGlobalWordTypesHandler = useCallback((incomingTypes, { mode = "merge" } = {}) => {
    let summary = {
      addedTypesCount: 0,
      updatedTypesCount: 0,
      importedWordsCount: 0,
      removedIds: [],
      importedWords: [],
    };
    setGlobalWordTypes(current => {
      const result = importGlobalWordTypesFromServerData(current, incomingTypes, { mode }, normalizeAr);
      summary = result;
      return result.nextTypes;
    });
    if (Array.isArray(summary.removedIds) && summary.removedIds.length > 0) {
      for (const removedId of summary.removedIds) {
        recordLocalTombstone(TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES, String(removedId));
      }
      if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
      setSelectedGlobalWordTypeId(curr => (curr && summary.removedIds.includes(curr) ? null : curr));
    }
    if (Array.isArray(summary.importedWords) && summary.importedWords.length > 0) {
      clearManualColorsForWordKeys(summary.importedWords);
    }
    return summary;
  }, [clearManualColorsForWordKeys]);
  const handleOpenCollectionModal = useCallback((entry) => {
    dispatch(collectionsActions.setCollModal(entry));
  }, [dispatch]);
  const stopPlaybackForFullscreen = useCallback(() => {
    stopQuranAudioForFullscreen();
    dispatch(playerActions.setIsMainPlaying(false));
    dispatch(playerActions.setPlayingAyatNum(null));
    dispatch(playerActions.setPlayingPart(null));
    dispatch(playerActions.setPartCurrentMs(0));
    dispatch(playerActions.setLocalPlaying(null));
    stopPartRaf();
  }, [dispatch, stopPartRaf]);

  const fullscreenWasActiveRef = useRef(false);
  useEffect(() => {
    const isFullscreenActive = !!(fullScreenSelectedAyat || explicitFullScreen);
    if (isFullscreenActive && !fullscreenWasActiveRef.current) stopPlaybackForFullscreen();
    fullscreenWasActiveRef.current = isFullscreenActive;
  }, [fullScreenSelectedAyat, explicitFullScreen, stopPlaybackForFullscreen]);

  const fsTransitionOriginRef = useRef(null);
  const scheduleFsExitAyatKey = useCallback((ayatKey) => {
    if (fsExitTimerRef.current) {
      clearTimeout(fsExitTimerRef.current);
      fsExitTimerRef.current = null;
    }
    if (!ayatKey) {
      setFsExitAyatKey(null);
      return;
    }
    setFsExitAyatKey(ayatKey);
    fsExitTimerRef.current = setTimeout(() => {
      fsExitTimerRef.current = null;
      setFsExitAyatKey((curr) => (curr === ayatKey ? null : curr));
    }, 450);
  }, []);
  useEffect(() => () => {
    if (fsExitTimerRef.current) clearTimeout(fsExitTimerRef.current);
  }, []);
  const handleEnterAyatFullscreen = useCallback(() => {
    const sourceEl = typeof document !== "undefined"
      ? document.querySelector(".ayat-main.is-submenu-open")
      : null;
    fsTransitionOriginRef.current = sourceEl ? captureAyatTransitionOrigin(sourceEl) : null;
    setExplicitFullScreen(true);
  }, []);
  const handleSetAyatLoop = useCallback((ayatNum) => {
    const index = ayats_ref.current.findIndex(item => item.numberInSurah === ayatNum);
    if (index < 0) return;
    dispatch(playerActions.setLoopStart(index));
    dispatch(playerActions.setLoopEnd(index));
    dispatch(playerActions.setLoopStartInput(ayatNum));
    dispatch(playerActions.setLoopEndInput(ayatNum));
    dispatch(playerActions.setLoopActive(true));
  }, [dispatch]);
  const selSurah_ref  = useRef(selectedSurah);
  useEffect(() => {
    if (!selectedSurah) { setSurahMeta(null); return; }
    fetchSurahMeta(selectedSurah.number).then(setSurahMeta).catch(() => setSurahMeta(null));
  }, [selectedSurah?.number]);
  useEffect(() => {
    if (!pageMode || !ayats || ayats.length === 0) { setPageMeta(null); return; }
    const curPage = activePageCoran ?? ayats[mainAyatIdx]?.page ?? null;
    if (!curPage) { setPageMeta(null); return; }
    fetchPageMeta(curPage).then(setPageMeta).catch(() => setPageMeta(null));
  }, [pageMode, activePageCoran, mainAyatIdx, ayats]);
  useEffect(() => {
    if (!translationLang || !selectedSurah) return;
    const key = `${translationLang}:${selectedSurah.number}`;
    if (!translations[key]) {
      fetchSurahTranslation(selectedSurah.number, translationLang).then(data => {
        setTranslations(p => ({ ...p, [key]: data }));
      }).catch(() => {});
    }
    if (!wbwTranslations[key]) {
      fetchSurahWbw(selectedSurah.number, translationLang).then(data => {
        setWbwTranslations(p => ({ ...p, [key]: data }));
      }).catch(() => {});
    }
  }, [translationLang, selectedSurah?.number]);

  // pageMode: auto-change page when mainAyatIdx moves to a different page, then scroll to ayat
  useEffect(() => {
    if (!pageMode || !autoPageFollow || !ayats || ayats.length === 0) return;
    if (prevMainAyatIdxRef.current === mainAyatIdx && activePageCoran != null) return;
    prevMainAyatIdxRef.current = mainAyatIdx;
    const curAyat = ayats[mainAyatIdx];
    if (!curAyat?.page) return;
    const curPage = activePageCoran ?? ayats[0]?.page;
    if (curAyat.page !== curPage) {
      markNavigationIntent("replace");
      setactivePageCoran(curAyat.page);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ayatRefs.current[curAyat.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }
  }, [mainAyatIdx, pageMode, autoPageFollow, ayats, setactivePageCoran]);

  // pageMode: scroll only for an explicit/manual selection; scroll-derived updates must not jump back.
  useEffect(() => {
    if (!pageMode || !activePageCoran || !ayats || ayats.length === 0) return;
    if (scrollSyncedPageRef.current === activePageCoran) {
      scrollSyncedPageRef.current = null;
      return;
    }
    const firstOfPage = ayats.find(a => Number(a.page) === Number(activePageCoran));
    if (!firstOfPage) return;
    programmaticPageTargetRef.current = Number(activePageCoran);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const container = ayatScrollRef.current;
      const target = ayatRefs.current[firstOfPage.numberInSurah];
      if (!container || !target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const top = container.scrollTop + targetRect.top - containerRect.top - 14;
      container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }));
  }, [activePageCoran, pageMode, ayats]);

  // hizbMode: load all Surahs that belong to the active Hizb when the Hizb crosses multiple Surahs
  const resolvedActiveHizb = useMemo(() => {
    if (!selectedSurah) return activeHizbCoran ?? null;
    return (
      activeHizbCoran ??
      getAyatHizb(ayats?.[mainAyatIdx]) ??
      getAyatHizb(ayats?.[0]) ??
      getHizbsForSurah(selectedSurah.number)[0] ??
      1
    );
  }, [activeHizbCoran, ayats, mainAyatIdx, selectedSurah, getAyatHizb]);

  useEffect(() => {
    if (!hizbMode || !resolvedActiveHizb) return;
    const segments = getHizbSegments(resolvedActiveHizb);
    if (segments.length === 0) return;

    const missingSurahs = segments
      .map(s => s.surahNum)
      .filter(sn => sn !== selectedSurah?.number && (!crossSurahAyatsBySurah[sn] || crossSurahAyatsBySurah[sn].length === 0));

    let cancelled = false;
    if (missingSurahs.length > 0) {
      dispatch(quranActions.setLoadingCrossHizb(true));
      const validPrimaryAyats = ayahsBelongToSurah(ayats, selectedSurah?.number) ? ayats : [];
      fetchCrossSurahHizbAyats(resolvedActiveHizb, {
        primarySurahNum: selectedSurah?.number,
        primaryAyats: validPrimaryAyats,
        existingMap: crossSurahAyatsBySurah,
        fetchSurahFn: fetchAyats,
        onError: (appErr) => dispatch(errorActions.reportError(appErr)),
      }).then(({ surahMap }) => {
        if (cancelled) return;
        dispatch(quranActions.setCrossSurahAyatsBatch(surahMap));
        dispatch(quranActions.setLoadingCrossHizb(false));
      }).catch(() => {
        if (!cancelled) dispatch(quranActions.setLoadingCrossHizb(false));
      });
    }

    // Also load translations and timestamps for other surahs in this cross-surah Hizb
    const otherSurahNums = segments.map(s => s.surahNum).filter(sn => sn !== selectedSurah?.number);
    if (translationLang && otherSurahNums.length > 0) {
      otherSurahNums.forEach(sn => {
        const key = `${translationLang}:${sn}`;
        if (!translations[key]) {
          fetchSurahTranslation(sn, translationLang).then(data => {
            if (!cancelled) setTranslations(p => ({ ...p, [key]: data }));
          }).catch(() => {});
        }
        if (!wbwTranslations[key]) {
          fetchSurahWbw(sn, translationLang).then(data => {
            if (!cancelled) setWbwTranslations(p => ({ ...p, [key]: data }));
          }).catch(() => {});
        }
      });
    }
    if (sel.enableTimestamps(store.getState()) && otherSurahNums.length > 0) {
      otherSurahNums.forEach(sn => {
        loadTimestampsForSurah(sn, recitatorId).then(parsed => {
          if (!cancelled && parsed && Object.keys(parsed).length > 0) {
            updateTimestamps(parsed);
          }
        }).catch(() => {});
      });
    }

    return () => { cancelled = true; };
  }, [hizbMode, resolvedActiveHizb, selectedSurah?.number, ayats, crossSurahAyatsBySurah, translationLang, recitatorId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Memoized combined cross-surah verses for the active Hizb
  const currentHizbCrossAyats = useMemo(() => {
    if (!hizbMode || !resolvedActiveHizb) return [];
    const validPrimary = selectedSurah && ayahsBelongToSurah(ayats, selectedSurah.number);
    const combinedMap = {
      ...crossSurahAyatsBySurah,
      ...(validPrimary ? { [selectedSurah.number]: ayats } : {}),
    };
    return buildCrossSurahHizbAyats(resolvedActiveHizb, combinedMap, selectedSurah?.number);
  }, [hizbMode, resolvedActiveHizb, crossSurahAyatsBySurah, selectedSurah, ayats]);

  // Precompute shared-root highlight maps by page or hizb to keep virtual scrolling fast
  const rootHighlightScopeCache = useMemo(() => {
    if (rootHighlightScope !== "page" && rootHighlightScope !== "hizb") return null;
    const cache = new Map();
    const list = rootHighlightScope === "hizb" && currentHizbCrossAyats.length > 0 ? currentHizbCrossAyats : ayats;
    if (!Array.isArray(list) || list.length === 0) return cache;
    const buckets = new Map();
    for (const item of list) {
      const bucketKey = rootHighlightScope === "page"
        ? (Number.isFinite(Number(item?.page)) && Number(item?.page) > 0 ? `p:${Number(item.page)}` : null)
        : (getAyatHizb(item) ? `h:${getAyatHizb(item)}` : null);
      if (!bucketKey) continue;
      if (!buckets.has(bucketKey)) buckets.set(bucketKey, []);
      buckets.get(bucketKey).push(item);
    }
    for (const [bucketKey, bucketAyats] of buckets.entries()) {
      cache.set(bucketKey, computeRootHighlightMap(bucketAyats, {
        getRoot: arabicRoot,
        normalizeWord: normalizeAr,
        scope: rootHighlightScope,
        focusRoot: selectedHighlightRoot,
      }));
    }
    return cache;
  }, [rootHighlightScope, selectedHighlightRoot, ayats, currentHizbCrossAyats, getAyatHizb]);

  // hizbMode: auto-change hizb when mainAyatIdx moves to a different hizb, then scroll to ayat
  useEffect(() => {
    if (!hizbMode || !autoPageFollow || !ayats || ayats.length === 0) return;
    if (prevMainAyatIdxRef.current === mainAyatIdx && activeHizbCoran != null) return;
    prevMainAyatIdxRef.current = mainAyatIdx;
    const curAyat = ayats[mainAyatIdx];
    const targetHizb = getAyatHizb(curAyat);
    if (!targetHizb) return;
    const curHizb = activeHizbCoran ?? getAyatHizb(ayats[0]);
    if (targetHizb !== curHizb) {
      markNavigationIntent("replace");
      setActiveHizbCoran(targetHizb);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ayatRefs.current[curAyat.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }
  }, [mainAyatIdx, hizbMode, autoPageFollow, ayats, getAyatHizb, setActiveHizbCoran]);

  // hizbMode: scroll for manual changes, but never undo a value inferred from scrolling.
  useEffect(() => {
    if (!hizbMode || !activeHizbCoran) return;
    if (scrollSyncedHizbRef.current === activeHizbCoran) {
      scrollSyncedHizbRef.current = null;
      return;
    }
    const firstCross = currentHizbCrossAyats[0];
    const firstLocal = ayats?.find(a => getAyatHizb(a) === activeHizbCoran);
    const targetKey = firstCross
      ? `${firstCross.surahNumber}:${firstCross.numberInSurah}`
      : firstLocal?.numberInSurah;
    if (!targetKey) return;
    programmaticHizbTargetRef.current = Number(activeHizbCoran);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const container = ayatScrollRef.current;
      const target = ayatRefs.current[targetKey] || (firstLocal ? ayatRefs.current[firstLocal.numberInSurah] : null);
      if (!container || !target) return;
      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const top = container.scrollTop + targetRect.top - containerRect.top - 14;
      container.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }));
  }, [activeHizbCoran, hizbMode, currentHizbCrossAyats, ayats, getAyatHizb]);

  // quarterHizbMode: load all Surahs that belong to the active Quarter-of-Hizb when it crosses multiple Surahs
  const resolvedActiveQuarterHizb = useMemo(() => {
    if (!selectedSurah) return activeQuarterHizbCoran ?? null;
    return (
      activeQuarterHizbCoran ??
      getAyatQuarterHizb(ayats?.[mainAyatIdx]) ??
      getAyatQuarterHizb(ayats?.[0]) ??
      getQuarterHizbsForSurah(selectedSurah.number)[0] ??
      1
    );
  }, [activeQuarterHizbCoran, ayats, mainAyatIdx, selectedSurah, getAyatQuarterHizb]);

  useEffect(() => {
    if (!quarterHizbMode || !resolvedActiveQuarterHizb) return;
    const segments = getQuarterHizbSegments(resolvedActiveQuarterHizb);
    if (segments.length === 0) return;

    const missingSurahs = segments
      .map(s => s.surahNum)
      .filter(sn => sn !== selectedSurah?.number && (!crossSurahAyatsBySurah[sn] || crossSurahAyatsBySurah[sn].length === 0));

    let cancelled = false;
    if (missingSurahs.length > 0) {
      dispatch(quranActions.setLoadingCrossHizb(true));
      const validPrimaryAyats = ayahsBelongToSurah(ayats, selectedSurah?.number) ? ayats : [];
      fetchCrossSurahQuarterHizbAyats(resolvedActiveQuarterHizb, {
        primarySurahNum: selectedSurah?.number,
        primaryAyats: validPrimaryAyats,
        existingMap: crossSurahAyatsBySurah,
        fetchSurahFn: fetchAyats,
        onError: (appErr) => dispatch(errorActions.reportError(appErr)),
      }).then(({ surahMap }) => {
        if (cancelled) return;
        dispatch(quranActions.setCrossSurahAyatsBatch(surahMap));
        dispatch(quranActions.setLoadingCrossHizb(false));
      }).catch(() => {
        if (!cancelled) dispatch(quranActions.setLoadingCrossHizb(false));
      });
    }

    // Also load translations and timestamps for other surahs in this cross-surah Quarter
    const otherSurahNums = segments.map(s => s.surahNum).filter(sn => sn !== selectedSurah?.number);
    if (translationLang && otherSurahNums.length > 0) {
      otherSurahNums.forEach(sn => {
        const key = `${translationLang}:${sn}`;
        if (!translations[key]) {
          fetchSurahTranslation(sn, translationLang).then(data => {
            if (!cancelled) setTranslations(p => ({ ...p, [key]: data }));
          }).catch(() => {});
        }
        if (!wbwTranslations[key]) {
          fetchSurahWbw(sn, translationLang).then(data => {
            if (!cancelled) setWbwTranslations(p => ({ ...p, [key]: data }));
          }).catch(() => {});
        }
      });
    }
    if (sel.enableTimestamps(store.getState()) && otherSurahNums.length > 0) {
      otherSurahNums.forEach(sn => {
        loadTimestampsForSurah(sn, recitatorId).then(parsed => {
          if (!cancelled && parsed && Object.keys(parsed).length > 0) {
            updateTimestamps(parsed);
          }
        }).catch(() => {});
      });
    }

    return () => { cancelled = true; };
  }, [quarterHizbMode, resolvedActiveQuarterHizb, selectedSurah?.number, ayats, crossSurahAyatsBySurah, translationLang, recitatorId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Memoized combined cross-surah verses for the active Quarter-of-Hizb
  const currentQuarterCrossAyats = useMemo(() => {
    if (!quarterHizbMode || !resolvedActiveQuarterHizb) return [];
    const validPrimary = selectedSurah && ayahsBelongToSurah(ayats, selectedSurah.number);
    const combinedMap = {
      ...crossSurahAyatsBySurah,
      ...(validPrimary ? { [selectedSurah.number]: ayats } : {}),
    };
    return buildCrossSurahQuarterHizbAyats(resolvedActiveQuarterHizb, combinedMap, selectedSurah?.number);
  }, [quarterHizbMode, resolvedActiveQuarterHizb, crossSurahAyatsBySurah, selectedSurah, ayats]);

  // quarterHizbMode: auto-change quarter when mainAyatIdx moves to a different quarter, then scroll to ayat
  useEffect(() => {
    if (!quarterHizbMode || !autoPageFollow || !ayats || ayats.length === 0) return;
    if (prevMainAyatIdxRef.current === mainAyatIdx && activeQuarterHizbCoran != null) return;
    prevMainAyatIdxRef.current = mainAyatIdx;
    const curAyat = ayats[mainAyatIdx];
    const targetQuarter = getAyatQuarterHizb(curAyat);
    if (!targetQuarter) return;
    const curQuarter = activeQuarterHizbCoran ?? getAyatQuarterHizb(ayats[0]);
    if (targetQuarter !== curQuarter) {
      markNavigationIntent("replace");
      setActiveQuarterHizbCoran(targetQuarter);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ayatRefs.current[curAyat.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }
  }, [mainAyatIdx, quarterHizbMode, autoPageFollow, ayats, getAyatQuarterHizb, setActiveQuarterHizbCoran]);

  // quarterHizbMode: when quarter changes manually, scroll to first ayat of that quarter
  useEffect(() => {
    if (!quarterHizbMode || !activeQuarterHizbCoran) return;
    const firstCross = currentQuarterCrossAyats[0];
    const firstLocal = ayats?.find(a => getAyatQuarterHizb(a) === activeQuarterHizbCoran);
    const targetKey = firstCross
      ? `${firstCross.surahNumber}:${firstCross.numberInSurah}`
      : firstLocal?.numberInSurah;
    if (!targetKey) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const el = ayatRefs.current[targetKey] || (firstLocal ? ayatRefs.current[firstLocal.numberInSurah] : null);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }, [activeQuarterHizbCoran, quarterHizbMode, currentQuarterCrossAyats, ayats, getAyatQuarterHizb]);

  // juzMode: auto-change juz when mainAyatIdx moves to a different juz, then scroll to ayat
  useEffect(() => {
    if (!juzMode || !autoPageFollow || !ayats || ayats.length === 0) return;
    if (prevMainAyatIdxRef.current === mainAyatIdx && activeJuzCoran != null) return;
    prevMainAyatIdxRef.current = mainAyatIdx;
    const curAyat = ayats[mainAyatIdx];
    const targetJuz = getAyatJuz(curAyat);
    if (!targetJuz) return;
    const curJuz = activeJuzCoran ?? getAyatJuz(ayats[0]);
    if (targetJuz !== curJuz) {
      markNavigationIntent("replace");
      setActiveJuzCoran(targetJuz);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          ayatRefs.current[curAyat.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      });
    }
  }, [mainAyatIdx, juzMode, autoPageFollow, ayats, getAyatJuz, setActiveJuzCoran]);

  // juzMode: when juz changes manually, scroll to first ayat of that juz
  useEffect(() => {
    if (!juzMode || !activeJuzCoran || !ayats || !ayats.length === 0) return;
    const firstOfJuz = ayats.find(a => getAyatJuz(a) === activeJuzCoran);
    if (!firstOfJuz) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        ayatRefs.current[firstOfJuz.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }, [activeJuzCoran, juzMode, ayats, getAyatJuz]);

  useEffect(() => { ayats_ref.current = ayats; }, [ayats]);
  useEffect(() => { selSurah_ref.current = selectedSurah; }, [selectedSurah]);

  // Virtualized list scrolling: update the mounted window and keep reader indicators synchronized.
  const handleAyatScroll = useCallback((e) => {
    const container = e.currentTarget;
    if (!ayats || ayats.length === 0) return;

    // Keep page and Hizb indicators synchronized with the verse nearest the top of the reader.
    if (!scrollSyncRafRef.current) {
      scrollSyncRafRef.current = requestAnimationFrame(() => {
        scrollSyncRafRef.current = 0;
        updateAyatVirtualWindow(container);

        const isVirtualizedScroll = !pageMode && !hizbMode && !quarterHizbMode && !juzMode &&
          !masteryFilterActive && !ayatFilterActive && studyRecencyFilter === "all";
        let visiblePage = null;
        let visibleHizb = null;

        if (isVirtualizedScroll && virtualLayoutRef.current?.itemCount) {
          // Debounce non-critical page/hizb Redux indicator sync so fast scrolling doesn't trigger Redux updates on every page crossed.
          const scrollSurahNum = selSurah_ref.current?.number ?? null;
          if (scrollIndicatorTimerRef.current) clearTimeout(scrollIndicatorTimerRef.current);
          scrollIndicatorTimerRef.current = setTimeout(() => {
            scrollIndicatorTimerRef.current = 0;
            if (scrollSurahNum != null && selSurah_ref.current?.number !== scrollSurahNum) return;
            const layout = virtualLayoutRef.current;
            if (!layout?.itemCount || !container) return;
            const anchorOffset = Math.max(
              0,
              container.scrollTop - virtualListStartOffsetRef.current + Math.min(110, Math.max(48, container.clientHeight * 0.22))
            );
            const anchorIdx = findAyatVirtualIndexAtOffset(layout, anchorOffset);
            const anchorAyat = anchorIdx >= 0 ? ayats_ref.current?.[anchorIdx] : null;
            if (!anchorAyat) return;
            const nextPage = anchorAyat.page != null ? Number(anchorAyat.page) : null;
            const nextHizb = anchorAyat.hizb != null
              ? Number(anchorAyat.hizb)
              : (anchorAyat.hizbQuarter != null ? Math.ceil(Number(anchorAyat.hizbQuarter) / 4) : null);
            const liveUi = store.getState().ui;
            if (liveUi.pageMode && Number.isFinite(nextPage) && nextPage > 0) {
              if (programmaticPageTargetRef.current != null) {
                if (nextPage === programmaticPageTargetRef.current) programmaticPageTargetRef.current = null;
              } else if (nextPage !== Number(liveUi.activePageCoran)) {
                scrollSyncedPageRef.current = nextPage;
                markNavigationIntent("replace");
                dispatch(uiActions.setActivePageCoran(nextPage));
              }
            }
            if (liveUi.hizbMode && Number.isFinite(nextHizb) && nextHizb > 0) {
              if (programmaticHizbTargetRef.current != null) {
                if (nextHizb === programmaticHizbTargetRef.current) programmaticHizbTargetRef.current = null;
              } else if (nextHizb !== Number(liveUi.activeHizbCoran)) {
                scrollSyncedHizbRef.current = nextHizb;
                markNavigationIntent("replace");
                dispatch(uiActions.setActiveHizbCoran(nextHizb));
              }
            }
          }, 250);
          return;
        } else {
          const rect = container.getBoundingClientRect();
          const anchorY = rect.top + Math.min(110, Math.max(48, rect.height * 0.22));
          const anchorX = rect.left + Math.max(1, Math.min(rect.width - 1, rect.width / 2));
          const row = document.elementFromPoint(anchorX, anchorY)?.closest(".ayat-row[data-ayat-key]");
          if (!row || !container.contains(row)) return;
          const currentKey = row.dataset.ayatKey;
          if (hizbMode && currentKey) setScrollCurrentHizbAyatKey(currentKey);
          visiblePage = row.dataset.page ? Number(row.dataset.page) : null;
          visibleHizb = row.dataset.hizb ? Number(row.dataset.hizb) : null;
        }

        if (pageMode && Number.isFinite(visiblePage) && visiblePage > 0) {
          if (programmaticPageTargetRef.current != null) {
            if (visiblePage === programmaticPageTargetRef.current) programmaticPageTargetRef.current = null;
          } else if (visiblePage !== Number(activePageCoran)) {
            scrollSyncedPageRef.current = visiblePage;
            markNavigationIntent("replace");
            setactivePageCoran(visiblePage);
          }
        }

        if (hizbMode && Number.isFinite(visibleHizb) && visibleHizb > 0) {
          if (programmaticHizbTargetRef.current != null) {
            if (visibleHizb === programmaticHizbTargetRef.current) programmaticHizbTargetRef.current = null;
          } else if (visibleHizb !== Number(activeHizbCoran)) {
            scrollSyncedHizbRef.current = visibleHizb;
            markNavigationIntent("replace");
            setActiveHizbCoran(visibleHizb);
          }
        }
      });
    }

  }, [pageMode, hizbMode, quarterHizbMode, juzMode, masteryFilterActive, ayatFilterActive, studyRecencyFilter, ayats, activePageCoran, activeHizbCoran, setactivePageCoran, setActiveHizbCoran, updateAyatVirtualWindow]);

  // ── AUDIO PERSISTANCE APK / VEILLE MOBILE ────────────────────────
  // Stratégie multi-couches pour WebView Android :
  // 1. Media Session API  → contrôles écran verrouillé + signal "média actif"
  // 2. Pre-fetch audio    → l'ayat suivant est chargé à l'avance
  // 3. visibilitychange   → reprend si le WebView a suspendu l'audio
  // 4. Wake Lock API      → fallback si disponible (Chromium récent)
  // 5. Silent audio loop  → maintient le contexte audio actif en arrière-plan

  const silentAudioRef  = useRef(null);   // <audio> silencieux en boucle
  const prefetchRef     = useRef(null);   // <audio> de pré-chargement
  const isPlayingRef    = useRef(false);  // ref miroir pour closures
  const rafRef          = useRef(null);
  const lastTimeDispatchRef = useRef(0);

  // Silence sur les mots à réviser (masquage audio)
  const silenceWordsToRevise   = useSelector(sel.silenceWordsToRevise);
  const silenceMode            = useSelector(sel.silenceMode);
  const customSilencedWordsMap = useSelector(sel.customSilencedWordsMap);
  const audioQuizMode = useSelector(sel.audioQuizMode) || "off";
  const audioQuizSelectedWordsMap = useSelector(sel.audioQuizSelectedWordsMap) || {};
  const audioQuizRandomWordCount = useSelector(sel.audioQuizRandomWordCount) || 3;
  const audioQuizRandomSeed = useSelector(sel.audioQuizRandomSeed) || 1;

  const silenceWordsToReviseRef = useRef(silenceWordsToRevise);
  const silenceModeRef = useRef(silenceMode);
  const currentSilenceIntervalsRef = useRef([]);
  const audioQuizModeRef = useRef(audioQuizMode);
  const currentQuizMuteIntervalsRef = useRef([]);

  useEffect(() => { silenceWordsToReviseRef.current = silenceWordsToRevise; }, [silenceWordsToRevise]);
  useEffect(() => { silenceModeRef.current = silenceMode; }, [silenceMode]);
  useEffect(() => { audioQuizModeRef.current = audioQuizMode; }, [audioQuizMode]);

  // Tajweed Audio Coach (Pause prédictive & annonce vocale des règles)
  const isCoachEnabled        = useSelector(sel.tajweedCoachEnabled);
  const coachLang             = useSelector(sel.tajweedCoachLang);
  const autoResume            = useSelector(sel.tajweedCoachAutoResume);
  const delaySec              = useSelector(sel.tajweedCoachDelay);
  const playSound             = useSelector(sel.tajweedCoachSound);
  const coachRulesMap         = useSelector(sel.tajweedCoachRulesEnabled);

  const tajweedCoachEnabledRef    = useRef(isCoachEnabled);
  const tajweedCoachLangRef       = useRef(coachLang);
  const tajweedCoachAutoResumeRef = useRef(autoResume);
  const tajweedCoachDelayRef      = useRef(delaySec);
  const tajweedCoachSoundRef      = useRef(playSound);
  const coachRulesMapRef          = useRef(coachRulesMap);

  useEffect(() => { tajweedCoachEnabledRef.current = isCoachEnabled; }, [isCoachEnabled]);
  useEffect(() => { tajweedCoachLangRef.current = coachLang; }, [coachLang]);
  useEffect(() => { tajweedCoachAutoResumeRef.current = autoResume; }, [autoResume]);
  useEffect(() => { tajweedCoachDelayRef.current = delaySec; }, [delaySec]);
  useEffect(() => { tajweedCoachSoundRef.current = playSound; }, [playSound]);
  useEffect(() => { coachRulesMapRef.current = coachRulesMap; }, [coachRulesMap]);

  const [activeTajweedAnnouncement, setActiveTajweedAnnouncement] = useState(null);
  const [isTajweedSpeaking, setIsTajweedSpeaking]                 = useState(false);
  const isTajweedPausedRef            = useRef(false);
  const announcedTajweedRuleIdsRef    = useRef(new Set());
  const currentAyatTajweedRulesRef    = useRef([]);

  const handleResumeFromTajweedCoach = useCallback((force = false) => {
    // Prevent premature resume if speech synthesis is still actively speaking
    if (!force && typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
      return;
    }
    stopTajweedSpeech();
    setActiveTajweedAnnouncement(null);
    setIsTajweedSpeaking(false);
    isTajweedPausedRef.current = false;
    if (mainAudioRef.current && isPlayingRef.current) {
      safePlayAudio(mainAudioRef.current);
    }
  }, []);

  // Sync Tajweed rules for current playing ayat
  useEffect(() => {
    if (currentMainAyat?.text) {
      const sn = selectedSurah?.number;
      const an = currentMainAyat.numberInSurah;
      const tsKey = sn != null && an != null ? tskey(sn, an) : null;
      const ts = (tsKey && timestampsMapRef.current[tsKey]) || (tsKey && timestampsMap[tsKey]) || null;
      currentAyatTajweedRulesRef.current = extractAyatTajweedTimestamps(currentMainAyat.text, ts);
      announcedTajweedRuleIdsRef.current.clear();
      setActiveTajweedAnnouncement(null);
      setIsTajweedSpeaking(false);
      isTajweedPausedRef.current = false;
    } else {
      currentAyatTajweedRulesRef.current = [];
      announcedTajweedRuleIdsRef.current.clear();
      setActiveTajweedAnnouncement(null);
      setIsTajweedSpeaking(false);
      isTajweedPausedRef.current = false;
    }
  }, [currentMainAyat, selectedSurah, tsVersion]);

  // Maintenir ref miroir de isMainPlaying (utilisable dans les callbacks)
  useEffect(() => { isPlayingRef.current = isMainPlaying; }, [isMainPlaying]);

  const startRaf = useCallback(() => {
    const tick = () => {
      if (mainAudioRef.current) {
        // Enforce pause if Tajweed coach is active and speaking
        if (isTajweedPausedRef.current && !mainAudioRef.current.paused) {
          safePauseAudio(mainAudioRef.current);
        }

        const ms = mainAudioRef.current.currentTime * 1000;
        mainCurrentMsRef.current = ms;

        // Tajweed Audio Coach: Pause when coming near a Tajweed rule and announce it vocally
        if (
          tajweedCoachEnabledRef.current &&
          currentAyatTajweedRulesRef.current.length > 0 &&
          !isTajweedPausedRef.current
        ) {
          const upcoming = currentAyatTajweedRulesRef.current.find(r => {
            if (r.startMs == null) return false;
            if (announcedTajweedRuleIdsRef.current.has(r.id)) return false;
            // Check if user enabled this specific rule in settings
            const map = coachRulesMapRef.current || {};
            const ruleCategory = r.ruleId?.includes('madd') ? 'madd' : (r.ruleId === 'idgham_ghunnah' || r.ruleId === 'idgham_no_ghunnah' ? 'idgham' : r.ruleId);
            if (map[ruleCategory] === false) {
              announcedTajweedRuleIdsRef.current.add(r.id); // skip checking this rule again
              return false;
            }
            const diff = r.startMs - ms;
            return diff <= 420 && diff >= -150;
          });

          if (upcoming) {
            isTajweedPausedRef.current = true;
            announcedTajweedRuleIdsRef.current.add(upcoming.id);
            safePauseAudio(mainAudioRef.current);
            setActiveTajweedAnnouncement(upcoming);
            setIsTajweedSpeaking(true);

            speakTajweedAnnouncement(
              upcoming,
              tajweedCoachLangRef.current,
              tajweedCoachSoundRef.current
            ).then(() => {
              // Spoken audio of rule has completely finished!
              setIsTajweedSpeaking(false);
              if (tajweedCoachAutoResumeRef.current && tajweedCoachDelayRef.current <= 0.1) {
                handleResumeFromTajweedCoach(true);
              }
            });
          }
        }

        // Revision masking, inline audio mute mode, and audio quiz masking are independent timestamp-based layers.
        const activeInlineMuteKey = currentMainAyatKeyRef.current;
        const inlineMuteInterval = activeInlineMuteKey && inlineAudioMuteByAyatRef.current[activeInlineMuteKey]
          ? findActiveSilenceInterval(ms, currentInlineMuteIntervalsRef.current)
          : null;
        const revisionInterval = silenceWordsToReviseRef.current
          ? findActiveSilenceInterval(ms, currentSilenceIntervalsRef.current)
          : null;
        const quizInterval = audioQuizModeRef.current !== "off"
          ? findActiveSilenceInterval(ms, currentQuizMuteIntervalsRef.current)
          : null;

        if (inlineMuteInterval && silenceModeRef.current === "skip") {
          const nextTime = calculateNextPlaybackTime(ms, currentInlineMuteIntervalsRef.current, 20);
          mainAudioRef.current.currentTime = nextTime / 1000;
        } else if (revisionInterval && silenceModeRef.current === "skip") {
          const nextTime = calculateNextPlaybackTime(ms, currentSilenceIntervalsRef.current, 20);
          mainAudioRef.current.currentTime = nextTime / 1000;
        }

        // The quiz always mutes (never skips) so the listener keeps the recitation tempo.
        const shouldMute = Boolean(
          quizInterval ||
          (inlineMuteInterval && silenceModeRef.current !== "skip") ||
          (revisionInterval && silenceModeRef.current !== "skip")
        );
        if (mainAudioRef.current.muted !== shouldMute) {
          mainAudioRef.current.muted = shouldMute;
        }

        const now = performance.now();
        // Throttle Redux dispatch to 4Hz (every 250ms) to avoid high-frequency store churn
        if (now - lastTimeDispatchRef.current >= 250) {
          lastTimeDispatchRef.current = now;
          setMainCurrentMs(ms);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (mainAudioRef.current?.muted) { mainAudioRef.current.muted = false; }
  }, []);

  // Robust "resume playback" helper — tries immediately, and again as soon as the
  // audio element signals it's actually ready, safely preventing race-condition AbortErrors.
  const playWhenReady = useCallback(() => {
    const a = mainAudioRef.current;
    if (!a) return;
    playWhenAudioReady(a);
  }, []);

  const playMainAyat = useCallback((idx) => {
    if (!ayats.length) return;
    const i = Math.max(0, Math.min(idx, ayats.length - 1));
    const changed = i !== mainAyatIdx;
    setMainAyatIdx(i); setPlayingAyatNum(ayats[i]?.numberInSurah);
    if (changed) setMainCurrentMs(0); // only reset elapsed time on an actual ayat change, not on resume
    const targetAyat = ayats[i];
    // Page mode: if the target ayat lives on a different page than the one currently
    // displayed, switch page first (its DOM node doesn't exist until we do) then scroll to it.
    if (pageMode && targetAyat?.page != null) {
      const curPage = activePageCoran ?? ayats[0]?.page;
      if (targetAyat.page !== curPage) {
        setactivePageCoran(targetAyat.page);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ayatRefs.current[targetAyat.numberInSurah]?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        });
        return;
      }
    }
    if (hizbMode && getAyatHizb(targetAyat) != null) {
      const targetHizb = getAyatHizb(targetAyat);
      const curHizb = activeHizbCoran ?? getAyatHizb(ayats[0]);
      if (targetHizb !== curHizb) {
        setActiveHizbCoran(targetHizb);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ayatRefs.current[targetAyat.numberInSurah]?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        });
        return;
      }
    }
    if (quarterHizbMode && getAyatQuarterHizb(targetAyat) != null) {
      const targetQuarter = getAyatQuarterHizb(targetAyat);
      const curQuarter = activeQuarterHizbCoran ?? getAyatQuarterHizb(ayats[0]);
      if (targetQuarter !== curQuarter) {
        setActiveQuarterHizbCoran(targetQuarter);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ayatRefs.current[targetAyat.numberInSurah]?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        });
        return;
      }
    }
    if (juzMode && getAyatJuz(targetAyat) != null) {
      const targetJuz = getAyatJuz(targetAyat);
      const curJuz = activeJuzCoran ?? getAyatJuz(ayats[0]);
      if (targetJuz !== curJuz) {
        setActiveJuzCoran(targetJuz);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            ayatRefs.current[targetAyat.numberInSurah]?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
        });
        return;
      }
    }
    if (changed) ayatRefs.current[ayats[i]?.numberInSurah]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [ayats, mainAyatIdx, pageMode, activePageCoran, hizbMode, activeHizbCoran, getAyatHizb, quarterHizbMode, activeQuarterHizbCoran, getAyatQuarterHizb, juzMode, activeJuzCoran, getAyatJuz]);

  const handleFastBackward = useCallback(() => {
    if (mainAudioRef.current) {
      const ct = mainAudioRef.current.currentTime || 0;
      if (ct > 5) {
        mainAudioRef.current.currentTime = Math.max(0, ct - 5);
      } else if (mainAyatIdx > (loopActive ? loopStart : 0)) {
        const prevIdx = Math.max(loopActive ? loopStart : 0, mainAyatIdx - 1);
        playMainAyat(prevIdx);
        if (isMainPlaying) playWhenReady();
      } else {
        mainAudioRef.current.currentTime = 0;
      }
    }
  }, [mainAyatIdx, loopActive, loopStart, playMainAyat, isMainPlaying]);

  const handleMainEnded = useCallback(() => {
    const next = mainAyatIdx + 1;
    if (loopActive) {
      const end = Math.min(loopEnd, ayats.length - 1);
      if (mainAyatIdx < end) {
        playMainAyat(next); playWhenReady();
      } else {
        const nc = loopCount + 1;
        if (loopMax === 0 || nc < loopMax) {
          setLoopCount(nc); playMainAyat(loopStart); playWhenReady();
        } else {
          setLoopActive(false); setLoopCount(0);
          setIsMainPlaying(false); setPlayingAyatNum(null); setMainCurrentMs(0);
        }
      }
      return;
    }
    if (next < ayats.length) { playMainAyat(next); playWhenReady(); }
    else { setIsMainPlaying(false); setPlayingAyatNum(null); setMainCurrentMs(0); }
  }, [mainAyatIdx, ayats, playMainAyat, loopActive, loopStart, loopEnd, loopCount, loopMax, playWhenReady]);

  // ── 1. Media Session API ──────────────────────────────────────────
  const updateMediaSession = useCallback((ayat, surah) => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `Ayat ${ayat?.numberInSurah || ''}`,
        artist: surah?.englishName || 'Quran',
        album: 'القرآن الكريم',
        artwork: [{ src: 'https://cdn.islamic.network/quran/images/chapter_icon.png', sizes: '512x512', type: 'image/png' }]
      });
      navigator.mediaSession.playbackState = 'playing';
    } catch {}
  }, []);

  // Enregistrer les action handlers Media Session (hors Livre 3D qui gère ses propres contrôles)
  useEffect(() => {
    if (parsedRoute.isBook3D || !('mediaSession' in navigator)) return;
    const handlers = {
      play:         () => { setIsMainPlaying(true); playWhenReady(); },
      pause:        () => { setIsMainPlaying(false); safePauseAudio(mainAudioRef.current); },
      stop:         () => { setIsMainPlaying(false); safePauseAudio(mainAudioRef.current); },
      nexttrack:    () => {
        const a = ayats_ref.current;
        const idx = Math.min((a.findIndex(x => x.numberInSurah === (mainAudioRef.current?._ayatNum)) || 0) + 1, a.length - 1);
        playMainAyat(idx);
        playWhenReady();
      },
      previoustrack: () => {
        const a = ayats_ref.current;
        const idx = Math.max((a.findIndex(x => x.numberInSurah === (mainAudioRef.current?._ayatNum)) || 0) - 1, 0);
        playMainAyat(idx);
        playWhenReady();
      },
      seekbackward: (details) => {
        const skipTime = details?.seekOffset || 5;
        if (mainAudioRef.current) {
          mainAudioRef.current.currentTime = Math.max(0, (mainAudioRef.current.currentTime || 0) - skipTime);
        }
      },
    };
    Object.entries(handlers).forEach(([action, handler]) => {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch {}
    });
    return () => {
      Object.keys(handlers).forEach(action => {
        try { navigator.mediaSession.setActionHandler(action, null); } catch {}
      });
    };
  }, [parsedRoute.isBook3D]); // eslint-disable-line

  // Mettre à jour Media Session quand l'ayat change
  useEffect(() => {
    if (isMainPlaying && currentMainAyat) {
      updateMediaSession(currentMainAyat, selectedSurah);
    }
  }, [mainAyatIdx, isMainPlaying, updateMediaSession]); // eslint-disable-line

  // ── 2. Audio silencieux en boucle (maintient contexte audio actif) ─
  // Un fichier audio silencieux ultra-court en base64 (WAV 0.1s silence)
  const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
  useEffect(() => {
    if (!silentAudioRef.current) return;
    const s = silentAudioRef.current;
    s.loop = true;
    s.volume = 0.001; // quasi-silencieux mais non-nul pour éviter optimisations
    if (isMainPlaying) {
      s.play().catch(() => {});
    } else {
      s.pause();
    }
  }, [isMainPlaying]);

  // ── 3. visibilitychange & Focus recovery — reprend et resynchronise si suspendu ──────
  useEffect(() => {
    const syncAudioState = () => {
      const audio = mainAudioRef.current;
      if (!audio) return;

      // Resync currentTime and RAF immediately
      const ms = (audio.currentTime || 0) * 1000;
      mainCurrentMsRef.current = ms;
      window.__quranMainMs = ms;

      if (isPlayingRef.current) {
        startRaf();

        // If audio finished while in background, trigger next ayat
        if (audio.ended || (audio.duration && audio.currentTime >= audio.duration - 0.25)) {
          handleMainEnded();
          return;
        }

        // If paused or stalled while playing state is true, resume cleanly
        if (audio.paused) {
          audio.play().catch(() => {
            // If play rejected, wait for canplay or reload
            if (audio.readyState < 2) {
              audio.load();
              audio.play().catch(() => {});
            }
          });
        }

        silentAudioRef.current?.play().catch(() => {});

        if ('mediaSession' in navigator) {
          try { navigator.mediaSession.playbackState = 'playing'; } catch {}
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAudioState();
        setTimeout(syncAudioState, 200);
        setTimeout(syncAudioState, 600);
      }
    };

    const handleFocus = () => {
      syncAudioState();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('resume', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', handleFocus);
    window.addEventListener('touchstart', handleFocus, { passive: true, once: false });

    // Capacitor natif : plus fiable que 'visibilitychange' dans certaines WebView Android
    let removeCapListener = null;
    (async () => {
      try {
        const { App: CapApp } = await import('@capacitor/app');
        const sub = await CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) handleVisibility();
        });
        removeCapListener = () => sub.remove();
      } catch {} // plugin absent ou non-natif : les listeners web ci-dessus suffisent
    })();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('resume', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', handleFocus);
      window.removeEventListener('touchstart', handleFocus);
      removeCapListener?.();
    };
  }, [handleMainEnded, startRaf]);

  // ── 4. Wake Lock API (Chromium WebView récent) ────────────────────
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock = null;
    if (isMainPlaying) {
      navigator.wakeLock.request('screen').then(l => { lock = l; wakeLockRef.current = l; }).catch(() => {});
    } else {
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    }
    const reacquire = () => {
      if (isPlayingRef.current && !lock) {
        navigator.wakeLock.request('screen').then(l => { lock = l; wakeLockRef.current = l; }).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', reacquire);
    return () => {
      lock?.release().catch(() => {});
      document.removeEventListener('visibilitychange', reacquire);
    };
  }, [isMainPlaying]);

  // ── 6. Watchdog — auto-relance si l'OS a mis l'audio en pause en arrière-plan ──
  useEffect(() => {
    if (!isMainPlaying) return;
    const iv = setInterval(() => {
      const a = mainAudioRef.current;
      if (!a || !isPlayingRef.current) return;
      if (a.ended) {
        handleMainEnded();
        return;
      }
      if (a.paused && a.readyState >= 2 && !a.seeking) {
        a.play().catch(() => {});
      }
    }, 1200);
    return () => clearInterval(iv);
  }, [isMainPlaying, handleMainEnded]);

  // ── 5. Pré-chargement de l'ayat suivant ──────────────────────────
  useEffect(() => {
    if (!isMainPlaying || !ayats.length) return;
    const nextIdx = mainAyatIdx + 1;
    if (nextIdx >= ayats.length) return;
    const nextUrl = `${getAudioBase()}/${ayats[nextIdx].number}.mp3`;
    if (!prefetchRef.current) {
      prefetchRef.current = new Audio();
      prefetchRef.current.preload = 'auto';
    }
    prefetchRef.current.src = nextUrl;
    prefetchRef.current.load();
  }, [mainAyatIdx, isMainPlaying, ayats]);

  useEffect(() => {
    fetchSurahs().then(d => { setSurahs(d); }); // setSurahs already sets loadingSurahs:false in reducer
    // Register service worker only in production; in dev/preview, clean up registrations to prevent stale caching
    if ('serviceWorker' in navigator) {
      const isDevHost = window.location.hostname.includes("ais-dev") ||
                        window.location.hostname.includes("ais-pre") ||
                        window.location.hostname === "localhost" ||
                        window.location.hostname === "127.0.0.1";
      if (isDevHost) {
        navigator.serviceWorker.getRegistrations?.().then((regs) => {
          regs.forEach((r) => r.unregister().catch(() => {}));
        }).catch(() => {});
      } else {
        navigator.serviceWorker.register('/audio-sw.js', { scope: '/' }).catch(() => {});
      }
    }

    // Connectivity state listeners
    const handleOnline = () => dispatch(offlineActions.setOnline(true));
    const handleOffline = () => dispatch(offlineActions.setOnline(false));
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Non-blocking deferred check for storage usage
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => {
        getStorageUsage().then(u => dispatch(offlineActions.setStorageEstimate(u))).catch(() => {});
      });
    } else {
      setTimeout(() => {
        getStorageUsage().then(u => dispatch(offlineActions.setStorageEstimate(u))).catch(() => {});
      }, 2500);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [dispatch]);

  useEffect(() => {
    if (!selectedSurah) return;
    let cancelled = false;
    const targetSurahNum = selectedSurah.number;
    const initialUiState = store.getState().ui;
    const targetPreservedPage = preservePageRef.current ?? initialUiState.activePageCoran;
    const keepPage = initialUiState.pageMode && targetPreservedPage != null &&
      isModePositionConsistentWithSurah({ mode: "page", surahNum: targetSurahNum, page: targetPreservedPage });
    const targetPreservedHizb = preserveHizbRef.current ?? initialUiState.activeHizbCoran;
    const keepHizb = initialUiState.hizbMode && targetPreservedHizb != null &&
      getHizbsForSurah(targetSurahNum).includes(targetPreservedHizb);
    const targetPreservedQuarter = preserveQuarterHizbRef.current ?? initialUiState.activeQuarterHizbCoran;
    const keepQuarter = initialUiState.quarterHizbMode && targetPreservedQuarter != null &&
      getQuarterHizbsForSurah(targetSurahNum).includes(targetPreservedQuarter);
    const targetPreservedJuz = preserveJuzRef.current ?? initialUiState.activeJuzCoran;
    const keepJuz = initialUiState.juzMode && targetPreservedJuz != null &&
      isModePositionConsistentWithSurah({ mode: "juz", surahNum: targetSurahNum, juz: targetPreservedJuz });
    const hasPendingForThisSurah = pendingExplicitAyatRef.current?.surahNum === targetSurahNum;
    if (!hasPendingForThisSurah) {
      setOpenAyatNum(null);
    }
    setPlayingAyatNum(null); setCrossPlayingAyat(null);
    if (keepPage && preservePageRef.current != null) {
      setactivePageCoran(preservePageRef.current);
    } else if (!keepPage) {
      setactivePageCoran(null);
    }
    preservePageRef.current = null;
    if (keepHizb && preserveHizbRef.current != null) {
      setActiveHizbCoran(preserveHizbRef.current);
    } else if (!keepHizb) {
      setActiveHizbCoran(null);
    }
    preserveHizbRef.current = null;
    if (keepQuarter && preserveQuarterHizbRef.current != null) {
      setActiveQuarterHizbCoran(preserveQuarterHizbRef.current);
    } else if (!keepQuarter) {
      setActiveQuarterHizbCoran(null);
    }
    preserveQuarterHizbRef.current = null;
    if (keepJuz && preserveJuzRef.current != null) {
      setActiveJuzCoran(preserveJuzRef.current);
    } else if (!keepJuz) {
      setActiveJuzCoran(null);
    }
    preserveJuzRef.current = null;
    setIsMainPlaying(false); setMainCurrentMs(0);
    setLoopActive(false); setLoopCount(0);
    // Only show spinner if data isn't already in memory cache
    if (quranMemCache[`alafasy:${targetSurahNum}`] == null) setLoadingAyats(true);
    fetchAyats(targetSurahNum).then(d => {
      if (cancelled) return;
      const ayahList = (d.ayahs || []).map(a => {
        if (a.numberInSurah === 1 && a.text) {
          const cleaned = stripBasmalaFromAyah(a.text, targetSurahNum, a.numberInSurah);
          return cleaned !== a.text ? { ...a, text: cleaned } : a;
        }
        return a;
      });
      dispatch(quranActions.setCrossSurahAyats({ surahNum: targetSurahNum, ayahs: ayahList }));
      const liveState = store.getState();
      const liveUi = liveState.ui;
      const liveOpenAyat = sel.openAyatNum(liveState);
      const pendingTarget = pendingExplicitAyatRef.current?.surahNum === targetSurahNum
        ? pendingExplicitAyatRef.current.ayatNum
        : null;
      pendingExplicitAyatRef.current = null;
      const liveOpenValid = liveOpenAyat != null && liveOpenAyat >= 1 && liveOpenAyat <= ayahList.length
        ? liveOpenAyat
        : null;
      const pendingSwipeAyat = resolvePendingSwipeAyatForSurah(
        pendingSwipeScrollRef.current,
        targetSurahNum
      );
      const explicitTarget = pendingSwipeAyat ?? liveOpenValid ?? pendingTarget;
      const preservedPageInSurah = liveUi.pageMode && keepPage && targetPreservedPage != null
        ? ayahList.find((a) => Number(a.page) === Number(targetPreservedPage))
        : null;
      const preservedHizbInSurah = liveUi.hizbMode && keepHizb && targetPreservedHizb != null
        ? ayahList.find((a) => Number(getAyatHizb(a)) === Number(targetPreservedHizb))
        : null;
      const preservedQuarterInSurah = liveUi.quarterHizbMode && keepQuarter && targetPreservedQuarter != null
        ? ayahList.find((a) => Number(getAyatQuarterHizb(a)) === Number(targetPreservedQuarter))
        : null;
      const preservedJuzInSurah = liveUi.juzMode && keepJuz && targetPreservedJuz != null
        ? ayahList.find((a) => Number(getAyatJuz(a)) === Number(targetPreservedJuz))
        : null;
      const modeMatchedAyatNum =
        preservedPageInSurah?.numberInSurah ??
        preservedHizbInSurah?.numberInSurah ??
        preservedQuarterInSurah?.numberInSurah ??
        preservedJuzInSurah?.numberInSurah ??
        null;
      const savedAyatNum = explicitTarget ?? modeMatchedAyatNum ?? lastAyatBySurah[targetSurahNum] ?? null;
      const restoredIdx = savedAyatNum != null
        ? Math.max(0, ayahList.findIndex(a => a.numberInSurah === savedAyatNum))
        : 0;
      // Mount a small window around the restored Ayat.
      virtualHeightsRef.current = {};
      const initialLayout = buildAyatVirtualLayout(ayahList, {
        viewportWidth: virtualViewportWidth,
        fontSize: ayatFontSize,
        fallbackSurahNum: targetSurahNum,
      });
      const initialWindow = getAyatVirtualRangeAroundIndex(initialLayout, restoredIdx, 10);
      setVirtualWindow({ startIndex: initialWindow.startIndex, endIndex: initialWindow.endIndex });
      setVirtualMetricsVersion(version => version + 1);
      setAyats(ayahList); setLoadingAyats(false); setSettledSurahNum(targetSurahNum);
      setMainAyatIdx(restoredIdx);
      prevMainAyatIdxRef.current = restoredIdx;
      const activeAyatObj = savedAyatNum != null
        ? ayahList.find(a => a.numberInSurah === savedAyatNum)
        : null;
      if (liveUi.pageMode) {
        const nextPage = activeAyatObj?.page != null
          ? Number(activeAyatObj.page)
          : (preservedPageInSurah?.page != null ? Number(preservedPageInSurah.page) : null);
        if (nextPage != null && Number(liveUi.activePageCoran) !== nextPage) {
          setactivePageCoran(nextPage);
        } else if (nextPage == null && !preservedPageInSurah) {
          setactivePageCoran(null);
        }
      } else if (!keepPage) {
        setactivePageCoran(null);
      }
      if (liveUi.hizbMode) {
        const nextHizb = activeAyatObj ? getAyatHizb(activeAyatObj) : (preservedHizbInSurah ? getAyatHizb(preservedHizbInSurah) : null);
        if (nextHizb != null && Number(liveUi.activeHizbCoran) !== Number(nextHizb)) setActiveHizbCoran(nextHizb);
        else if (nextHizb == null && !keepHizb) setActiveHizbCoran(null);
      } else if (!keepHizb) {
        setActiveHizbCoran(null);
      }
      if (liveUi.quarterHizbMode) {
        const nextQuarter = activeAyatObj ? getAyatQuarterHizb(activeAyatObj) : (preservedQuarterInSurah ? getAyatQuarterHizb(preservedQuarterInSurah) : null);
        if (nextQuarter != null && Number(liveUi.activeQuarterHizbCoran) !== Number(nextQuarter)) setActiveQuarterHizbCoran(nextQuarter);
        else if (nextQuarter == null && !keepQuarter) setActiveQuarterHizbCoran(null);
      } else if (!keepQuarter) {
        setActiveQuarterHizbCoran(null);
      }
      if (liveUi.juzMode) {
        const nextJuz = activeAyatObj ? getAyatJuz(activeAyatObj) : (preservedJuzInSurah ? getAyatJuz(preservedJuzInSurah) : null);
        if (nextJuz != null && Number(liveUi.activeJuzCoran) !== Number(nextJuz)) setActiveJuzCoran(nextJuz);
        else if (nextJuz == null && !keepJuz) setActiveJuzCoran(null);
      } else if (!keepJuz) {
        setActiveJuzCoran(null);
      }
      if (savedAyatNum != null && liveOpenAyat !== savedAyatNum) {
        setOpenAyatNum(savedAyatNum);
      }
      // Restore loop
      const savedLoop = loopBySurah[targetSurahNum];
      if (savedLoop) {
        setLoopActive(savedLoop.active ?? false);
        setLoopStart(Math.min(savedLoop.start ?? 0, ayahList.length - 1));
        setLoopEnd(Math.min(savedLoop.end ?? Math.min(2, ayahList.length - 1), ayahList.length - 1));
        setLoopMax(savedLoop.max ?? 0);
        setLoopStartInput(parseInt(savedLoop.startInput) || 1);
        setLoopEndInput(parseInt(savedLoop.endInput) || Math.min(3, ayahList.length));
      } else {
        setLoopStart(0); setLoopEnd(Math.min(2, ayahList.length - 1));
        setLoopStartInput(1); setLoopEndInput(Math.min(3, ayahList.length));
      }
      // Scroll to active ayat — wait until the target surah is settled and prefer
      // its composite ref key so stale refs from the previous surah are never used.
      if (savedAyatNum != null) {
        const isSwipeTarget = pendingSwipeAyat != null && pendingSwipeAyat === savedAyatNum;
        let attempts = 0;
        const tryScroll = () => {
          if (cancelled) return;
          const el = resolveSettledSwipeScrollElement({
            settledSurahNum: settledSurahNumRef.current,
            targetSurahNum,
            targetAyatNum: savedAyatNum,
            ayatRefs: ayatRefs.current,
          });
          if (el) {
            el.scrollIntoView({
              behavior: isSwipeTarget ? "auto" : getPostAnimationScrollBehavior(),
              block: "start",
            });
            if (resolvePendingSwipeAyatForSurah(pendingSwipeScrollRef.current, targetSurahNum) === savedAyatNum) {
              pendingSwipeScrollRef.current = null;
            }
          } else if (attempts++ < 45) {
            requestAnimationFrame(tryScroll);
          } else if (resolvePendingSwipeAyatForSurah(pendingSwipeScrollRef.current, targetSurahNum) === savedAyatNum) {
            pendingSwipeScrollRef.current = null;
          }
        };
        requestAnimationFrame(tryScroll);
      }
      // Auto-load timestamps deferred — don't block first ayat render
      // Use a ref-based generation counter to discard results from previous surahs
      if (sel.enableTimestamps(store.getState())) {
        const gen = ++tsLoadGenRef.current;
        setTimeout(() => {
          if (cancelled || gen !== tsLoadGenRef.current) return; // surah changed before we ran
          loadTimestampsForSurah(targetSurahNum, recitatorId).then(parsed => {
            if (cancelled || gen !== tsLoadGenRef.current) return; // surah changed while loading
            if (parsed && Object.keys(parsed).length > 0) {
              updateTimestamps(parsed);
            }
          });
        }, 0);
      }
    }).catch(() => {
      if (!cancelled) {
        if (resolvePendingSwipeAyatForSurah(pendingSwipeScrollRef.current, targetSurahNum) != null) {
          pendingSwipeScrollRef.current = null;
        }
        setLoadingAyats(false);
        setSettledSurahNum(targetSurahNum);
      }
    });
    return () => { cancelled = true; };
  }, [selectedSurah]);

  useEffect(() => {
    if (selectedSurah && ayats.length > 0) {
      saveLoopForSurah(selectedSurah.number, {
        active: loopActive, start: loopStart, end: loopEnd, max: loopMax,
        startInput: loopStartInput, endInput: loopEndInput,
      });
    }
  }, [loopActive, loopStart, loopEnd, loopMax, loopStartInput, loopEndInput, selectedSurah?.number]);

  useEffect(() => {
    if (selectedSurah && ayats.length > 0) {
      const ayatNum = ayats[mainAyatIdx]?.numberInSurah;
      if (ayatNum != null) setLastAyatForSurah(selectedSurah.number, ayatNum);
    }
  }, [mainAyatIdx, selectedSurah?.number]);

  useEffect(() => {
    if (!selectedSurah || openAyatNum == null) return undefined;
    const surahNum = selectedSurah.number;
    const ayatNum = openAyatNum;
    if (lastAyatBySurah?.[surahNum] === ayatNum) return undefined;
    const delayMs = getSubmenuAnimationDelayMs(submenuAnimationEnabled);
    if (delayMs <= 0) {
      setLastAyatForSurah(surahNum, ayatNum);
      return undefined;
    }
    const timer = setTimeout(() => {
      setLastAyatForSurah(surahNum, ayatNum);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [openAyatNum, selectedSurah?.number, submenuAnimationEnabled]);

  // Smoothly scroll to the newly selected ayat only after its open/close animation settles.
  useEffect(() => {
    const pending = pendingSelectionScrollRef.current;
    if (!pending) return undefined;
    const isTargetOpen = pending.isOtherSurah
      ? openCrossAyatKey === pending.key
      : openAyatNum === pending.ayatNum;
    if (!isTargetOpen) return undefined;

    pendingSelectionScrollRef.current = null;
    if (selectionScrollTimerRef.current) {
      clearTimeout(selectionScrollTimerRef.current);
      selectionScrollTimerRef.current = null;
    }
    if (disableAyatAutoScroll) return undefined;

    const delayMs = getSubmenuAnimationDelayMs(submenuAnimationEnabled);
    let rafId = null;
    selectionScrollTimerRef.current = setTimeout(() => {
      selectionScrollTimerRef.current = null;
      rafId = requestAnimationFrame(() => {
        const targetEl = ayatRefs.current[pending.key] || ayatRefs.current[pending.ayatNum];
        cancelSelectionScrollAnimation();
        if (targetEl?.nodeType === 1 && ayatScrollRef.current?.contains?.(targetEl)) {
          selectionScrollCancelRef.current = smoothScrollElementToContainerTop(
            ayatScrollRef.current,
            targetEl,
            {
              behavior: getPostAnimationScrollBehavior(),
              topOffset: 16,
              onDuration: (duration) => {
                selectionSmoothScrollUntilRef.current = Date.now() + duration + 180;
              },
            }
          );
          return;
        }
        if (getPostAnimationScrollBehavior() === "smooth") {
          selectionSmoothScrollUntilRef.current = Date.now() + 700;
        }
        targetEl?.scrollIntoView?.({
          behavior: getPostAnimationScrollBehavior(),
          block: "start",
        });
      });
    }, delayMs);

    return () => {
      if (selectionScrollTimerRef.current) {
        clearTimeout(selectionScrollTimerRef.current);
        selectionScrollTimerRef.current = null;
      }
      if (rafId != null) cancelAnimationFrame(rafId);
      cancelSelectionScrollAnimation();
    };
  }, [openAyatNum, openCrossAyatKey, submenuAnimationEnabled, disableAyatAutoScroll, cancelSelectionScrollAnimation]);

  useEffect(() => {
    if (isMainPlaying) startRaf(); else stopRaf(); // keep mainCurrentMs as-is on pause so playback can resume from the same spot
    return stopRaf;
  }, [isMainPlaying, startRaf, stopRaf]);

  const lkey     = (s, a) => `${s}:${a}`;
  const getLData = (s, a) => learnData[lkey(s, a)] || { learned: false, readCount: 0, parts: [], wordsLearned: {} };
  // Forced-alignment timestamps are tied to one specific reciter's audio timing,
  // so they're stored/looked-up per reciter (unlike learnData, which stays global).
  const tskey    = (s, a) => `${recitatorId}:${s}:${a}`;

  const announceNumRef = useRef(false);
  useEffect(() => { announceNumRef.current = announceNum; }, [announceNum]);

  const speakAyatNum = useCallback((ayatNum) => {
    if (!announceNumRef.current) return Promise.resolve();
    return new Promise(resolve => {
      const ss = window.speechSynthesis;
      if (!ss) { resolve(); return; }
      ss.cancel();
      const utter = new SpeechSynthesisUtterance(String(ayatNum));
      utter.lang = 'ar-SA';
      utter.rate = 0.85;
      utter.volume = 1;
      utter.onend = resolve;
      utter.onerror = () => resolve();
      // Android Chrome fix: resume if paused
      const resumeTimer = setInterval(() => { if (ss.paused) ss.resume(); }, 250);
      utter.onend = () => { clearInterval(resumeTimer); resolve(); };
      utter.onerror = () => { clearInterval(resumeTimer); resolve(); };
      ss.speak(utter);
    });
  }, []);

  const loadedAyatIdxRef = useRef(null);
  useEffect(() => {
    if (!mainAudioRef.current) return;
    const audioEl = mainAudioRef.current;
    const ayatChanged = loadedAyatIdxRef.current !== mainAyatIdx;
    if (isMainPlaying) {
      const num = ayats[mainAyatIdx]?.numberInSurah;
      if (ayatChanged) {
        loadedAyatIdxRef.current = mainAyatIdx;
        const targetAyat = ayats[mainAyatIdx];
        const normalUrl = audioUrl(targetAyat);
        getPlayableAudioUrl(normalUrl).then((resolvedUrl) => {
          if (resolvedUrl && resolvedUrl !== normalUrl && mainAudioRef.current) {
            mainAudioRef.current.src = resolvedUrl;
          }
          safeLoadAudio(audioEl); // new ayat → safely reload its audio source from start
          applyAudioPlaybackRate(audioEl, playbackRate);
          if (announceNumRef.current && num) {
            safePauseAudio(audioEl);
            speakAyatNum(num).then(() => { if (isMainPlaying) playWhenAudioReady(mainAudioRef.current); });
          } else {
            playWhenAudioReady(audioEl);
          }
        }).catch(() => {
          safeLoadAudio(audioEl);
          applyAudioPlaybackRate(audioEl, playbackRate);
          playWhenAudioReady(audioEl);
        });
      } else {
        applyAudioPlaybackRate(audioEl, playbackRate);
        safePlayAudio(audioEl); // resume: same ayat, same audio element → keeps its currentTime
      }
    } else {
      safePauseAudio(audioEl); // pausing never touches currentTime, so resuming continues from here
    }
  }, [mainAyatIdx, isMainPlaying, playbackRate]);

  // Auto-follow playing ayat when in fullscreen focus mode (only when playingAyatNum advances)
  useEffect(() => {
    const prevPlaying = prevPlayingAyatRef.current;
    prevPlayingAyatRef.current = playingAyatNum;
    if ((fullScreenSelectedAyat || explicitFullScreen) && openAyatNum != null && isMainPlaying && playingAyatNum != null) {
      if (playingAyatNum !== prevPlaying && playingAyatNum !== openAyatNum) {
        setOpenAyatNum(playingAyatNum);
      }
    }
  }, [fullScreenSelectedAyat, explicitFullScreen, isMainPlaying, playingAyatNum]);

  useEffect(() => {
    if (openAyatNum && submenuMode === "lecture" && selectedSurah) {
      setLData(selectedSurah.number, openAyatNum, d => ({ ...d, readCount: (d.readCount || 0) + 1 }));
      // Record daily activity
      const today = new Date().toISOString().slice(0, 10);
      dispatch(goalsActions.recordActivity({ date: today, ayatsRead: 1 }));
    }
    // Stop part audio when leaving apprentissage tab
    if (submenuMode !== "apprentissage") {
      if (partAudioRef.current && !partAudioRef.current.paused) {
        partAudioRef.current.pause();
      }
      setPlayingPart(null);
      setPartCurrentMs(0);
      stopPartRaf();
    }
  }, [openAyatNum, submenuMode]);

  // ── Toast helper ──
  const showToast = useCallback((text, type = 'info') => {
    setVoiceToast({ text, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setVoiceToast(null), 3000);
  }, []);

  // ── Aller à un ayat par son numéro (sourate courante) ──
  const jumpToAyatNumber = (raw) => {
    const n = parseInt(raw, 10);
    if (!n || !selectedSurah) return;
    const target = ayats.find(a => a.numberInSurah === n);
    if (!target) { showToast(`Ayat ${n} introuvable`, 'error'); return; }
    const openTarget = () => {
      selectionScrollCancelRef.current = null;
      selectionSmoothScrollUntilRef.current = 0;
      selectionDrivenRouteRef.current = {
        surahNum: selectedSurah.number,
        ayatNum: n,
        expiresAt: Date.now() + 1500,
      };
      navigate(`/quran/${selectedSurah.number}/${n}`);
      setOpenAyatNum(n);
    };
    const isSameView =
      (!pageMode || target.page === activePageCoran) &&
      (!hizbMode || getAyatHizb(target) === activeHizbCoran) &&
      (!quarterHizbMode || getAyatQuarterHizb(target) === activeQuarterHizbCoran) &&
      (!juzMode || getAyatJuz(target) === activeJuzCoran);
    const mountedEl = ayatRefs.current[n];
    cancelSelectionScrollAnimation();
    if (isSameView && !disableAyatAutoScroll && mountedEl?.nodeType === 1 && ayatScrollRef.current?.contains?.(mountedEl)) {
      openTarget();
      selectionScrollCancelRef.current = smoothScrollElementToContainerTop(
        ayatScrollRef.current,
        mountedEl,
        {
          behavior: getPostAnimationScrollBehavior(),
          topOffset: 16,
          durationMinMs: submenuAnimationEnabled ? SUBMENU_OPEN_DURATION_MS : 200,
          onDuration: (duration) => {
            selectionSmoothScrollUntilRef.current = Date.now() + duration + 180;
          },
          onComplete: () => {
            selectionScrollCancelRef.current = null;
            selectionSmoothScrollUntilRef.current = Date.now() + 120;
          },
        }
      );
      return;
    }
    openTarget();
    if (pageMode && target.page != null) setactivePageCoran(target.page);
    if (hizbMode && getAyatHizb(target) != null) setActiveHizbCoran(getAyatHizb(target));
    if (quarterHizbMode && getAyatQuarterHizb(target) != null) setActiveQuarterHizbCoran(getAyatQuarterHizb(target));
    if (juzMode && getAyatJuz(target) != null) setActiveJuzCoran(getAyatJuz(target));
    const delayMs = Math.max(
      (pageMode || hizbMode || quarterHizbMode || juzMode) ? 250 : 50,
      getSubmenuAnimationDelayMs(submenuAnimationEnabled)
    );
    setTimeout(() => {
      const targetEl = ayatRefs.current[n];
      cancelSelectionScrollAnimation();
      if (targetEl?.nodeType === 1 && ayatScrollRef.current?.contains?.(targetEl)) {
        selectionScrollCancelRef.current = smoothScrollElementToContainerTop(
          ayatScrollRef.current,
          targetEl,
          {
            behavior: getPostAnimationScrollBehavior(),
            topOffset: 16,
            onDuration: (duration) => {
              selectionSmoothScrollUntilRef.current = Date.now() + duration + 180;
            },
          }
        );
        return;
      }
      if (getPostAnimationScrollBehavior() === "smooth") {
        selectionSmoothScrollUntilRef.current = Date.now() + 700;
      }
      targetEl?.scrollIntoView?.({
        behavior: getPostAnimationScrollBehavior(),
        block: "start",
      });
    }, delayMs);
  };

  // ── Swipe navigation entre sourates avec conservation du même numéro de verset ──
  // + Support Pinch-to-zoom sur mobile / tablette
  const clearSwipePreviewSoon = useCallback((delayMs = 550) => {
    if (swipePreviewTimerRef.current) clearTimeout(swipePreviewTimerRef.current);
    swipePreviewTimerRef.current = setTimeout(() => {
      swipePreviewTimerRef.current = null;
      setSwipePreview(null);
    }, delayMs);
  }, []);

  useEffect(() => () => {
    if (swipePreviewTimerRef.current) clearTimeout(swipePreviewTimerRef.current);
  }, []);

  const handleCancelActiveSwipe = useCallback(() => {
    if (touchStartRef.current) {
      touchStartRef.current.cancelled = true;
    }
    setSwipePreview((prev) => ({
      visible: true,
      cancelled: true,
      armed: false,
      action: "cancelled",
      badge: "ANNULÉ",
      direction: prev?.direction || "left",
      title: "Swipe annulé",
      subtitle: "Aucune navigation effectuée",
      progress: 0,
      peakAbsX: prev?.peakAbsX || 0,
      targetPage: null,
      targetSurahNum: null,
      nextTierHint: null,
    }));
    clearSwipePreviewSoon(650);
  }, [clearSwipePreviewSoon]);

  const handleAyatTouchStart = useCallback((e) => {
    cancelSelectionScrollAnimation();
    if (!e.touches) return;
    if (swipePreviewTimerRef.current) {
      clearTimeout(swipePreviewTimerRef.current);
      swipePreviewTimerRef.current = null;
    }
    if (e.touches.length === 2) {
      if (touchStartRef.current) {
        touchStartRef.current.cancelled = true;
      }
      touchStartRef.current = null;
      setSwipePreview(null);
      const dist = calculateTouchDistance(e.touches[0], e.touches[1]);
      pinchStartRef.current = {
        initialDist: dist,
        initialFontSize: ayatFontSize || DEFAULT_AYAT_FONT_SIZE,
      };
      return;
    }
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      setSwipePreview(null);
      return;
    }
    const t = e.touches[0];
    const isInteractive = isInteractiveElement(e.target);
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
      isInteractive,
      peakAbsX: 0,
      cancelled: false,
    };
  }, [ayatFontSize]);

  const handleAyatTouchMove = useCallback((e) => {
    if (e.touches && e.touches.length === 2 && pinchStartRef.current) {
      const currentDist = calculateTouchDistance(e.touches[0], e.touches[1]);
      const pinch = detectPinchGesture({
        initialDistance: pinchStartRef.current.initialDist,
        currentDistance: currentDist,
        initialFontSize: pinchStartRef.current.initialFontSize,
        minFontSize: MIN_AYAT_FONT_SIZE,
        maxFontSize: MAX_AYAT_FONT_SIZE,
      });
      if (pinch.isPinching && pinch.newFontSize !== (ayatFontSize || DEFAULT_AYAT_FONT_SIZE)) {
        dispatch(uiActions.setAyatFontSize(pinch.newFontSize));
        if (swipeHudTimerRef.current) clearTimeout(swipeHudTimerRef.current);
        setSwipeHud({
          direction: pinch.deltaFontSize > 0 ? "zoom-in" : "zoom-out",
          title: `Taille du texte`,
          subtitle: `🔍 ${pinch.newFontSize}px (Pincement)`,
        });
        swipeHudTimerRef.current = setTimeout(() => setSwipeHud(null), 1000);
      }
      return;
    }

    if (
      !e.touches ||
      e.touches.length !== 1 ||
      !touchStartRef.current ||
      touchStartRef.current.isInteractive ||
      !selectedSurah
    ) {
      return;
    }

    const t = e.touches[0];
    const deltaX = t.clientX - touchStartRef.current.x;
    const deltaY = t.clientY - touchStartRef.current.y;
    const ayatsBelongToSurah = settledSurahNum === selectedSurah.number;
    const pages = pageMode && ayatsBelongToSurah
      ? [...new Set((ayats || []).map((a) => Number(a.page)).filter((p) => Number.isFinite(p) && p > 0))].sort((a, b) => a - b)
      : [];
    const currentPage = ayatsBelongToSurah ? (activePageCoran ?? ayats?.[mainAyatIdx]?.page ?? null) : null;
    const activeAyatNum = resolveActiveAyatNumber({
      openAyatNum,
      playingAyatNum: playingAyatNumRef.current,
      mainAyatIdx: mainAyatIdxRef.current,
      ayats,
      scrollContainerEl: ayatScrollRef.current,
      ayatRefs: ayatRefs.current,
    });

    const preview = computeQuranSwipePreview({
      deltaX,
      deltaY,
      peakAbsX: touchStartRef.current.peakAbsX || 0,
      cancelled: Boolean(touchStartRef.current.cancelled),
      pageMode: pageMode && ayatsBelongToSurah,
      pages,
      currentPage,
      currentSurah: selectedSurah,
      surahs,
      currentAyatNum: activeAyatNum,
    });

    touchStartRef.current.peakAbsX = preview.peakAbsX;
    if (preview.cancelled) {
      touchStartRef.current.cancelled = true;
    }

    setSwipePreview((prev) => {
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
  }, [ayatFontSize, dispatch, selectedSurah, settledSurahNum, pageMode, ayats, activePageCoran, mainAyatIdx, openAyatNum, surahs]);

  const handleAyatTouchCancel = useCallback(() => {
    touchStartRef.current = null;
    pinchStartRef.current = null;
    if (swipePreviewTimerRef.current) {
      clearTimeout(swipePreviewTimerRef.current);
      swipePreviewTimerRef.current = null;
    }
    setSwipePreview(null);
  }, []);

  // ── Navigation entre sourates (swipe ou bouton) avec conservation du même numéro de verset ──
  const handleNavigateSurah = useCallback((direction) => {
    if (!selectedSurah) return;

    // Détermine le verset actuellement affiché ou sélectionné
    const activeAyatNum = resolveActiveAyatNumber({
      openAyatNum,
      playingAyatNum: playingAyatNumRef.current,
      mainAyatIdx: mainAyatIdxRef.current,
      ayats,
      scrollContainerEl: ayatScrollRef.current,
      ayatRefs: ayatRefs.current,
    });

    const navResult = computeSurahNavigationByDirection({
      direction,
      currentSurah: selectedSurah,
      currentAyatNum: activeAyatNum,
      surahs,
    });

    if (!navResult.canNavigate) {
      if (navResult.feedbackMessage) {
        showToast(navResult.feedbackMessage, 'info');
      }
      return;
    }

    // Affichage HUD visuel + toast
    if (swipeHudTimerRef.current) clearTimeout(swipeHudTimerRef.current);
    setSwipeHud({
      direction: navResult.direction,
      title: `${navResult.targetSurah.englishName} (${navResult.targetSurah.number})`,
      subtitle: `Verset ${navResult.targetAyatNum}${navResult.wasClamped ? ` (ajusté de v.${navResult.originalAyatNum})` : ''}`,
    });
    swipeHudTimerRef.current = setTimeout(() => setSwipeHud(null), 1200);

    if (navResult.feedbackMessage) {
      showToast(navResult.feedbackMessage, 'success');
    }

    const targetAyat = navResult.targetAyatNum;
    pendingSwipeScrollRef.current = createPendingSwipeScrollTarget(navResult.targetSurahNum, targetAyat);
    pendingExplicitAyatRef.current = { surahNum: navResult.targetSurahNum, ayatNum: targetAyat };

    // Réinitialise les positions du mode précédent pour ne pas importer le numéro de page/hizb/quart/juz de l'ancienne sourate
    preservePageRef.current = null;
    preserveHizbRef.current = null;
    preserveQuarterHizbRef.current = null;
    preserveJuzRef.current = null;
    dispatch(uiActions.setActivePageCoran(null));
    dispatch(uiActions.setActiveHizbCoran(null));
    dispatch(uiActions.setActiveQuarterHizbCoran(null));
    dispatch(uiActions.setActiveJuzCoran(null));

    // Mise à jour de l'état Redux
    if (typeof quranActions?.setLastAyat === 'function') {
      dispatch(quranActions.setLastAyat({ surahNum: navResult.targetSurahNum, ayatNum: targetAyat }));
    } else if (typeof quranActions?.setLastAyatForSurah === 'function') {
      dispatch(quranActions.setLastAyatForSurah({ surahNum: navResult.targetSurahNum, ayatNum: targetAyat }));
    }
    setSelectedSurah(navResult.targetSurah);
    setOpenAyatNum(targetAyat);

    // Mise à jour de la route sans conserver les anciens paramètres de page/hizb/quart/juz
    const newRoute = buildQuranRoute({
      ...parsedRoute,
      activePage: 'quran',
      surahNum: navResult.targetSurahNum,
      ayatNum: targetAyat,
      page: null,
      hizb: null,
      quarter: null,
      juz: null,
      isCrossSurah: false,
      view: parsedRoute.view,
    });
    pendingNavTargetRef.current = {
      path: `/quran/${navResult.targetSurahNum}/${targetAyat}`,
      expiresAt: Date.now() + 1000,
    };
    navigate(newRoute);

    // Scrolling is executed once the destination surah finishes loading and settles
    // inside the fetchAyats effect, preventing stale previous-surah DOM refs from
    // firing scrollIntoView and clearing pendingSwipeScrollRef prematurely.
  }, [selectedSurah, openAyatNum, ayats, surahs, parsedRoute, navigate, dispatch, showToast]);

  const handleAyatTouchEnd = useCallback((e) => {
    if (pinchStartRef.current) {
      if (!e.touches || e.touches.length < 2) {
        pinchStartRef.current = null;
      }
    }
    const startState = touchStartRef.current;
    touchStartRef.current = null;
    if (!startState || startState.isInteractive) {
      setSwipePreview(null);
      return;
    }
    if (startState.cancelled) {
      clearSwipePreviewSoon(500);
      return;
    }
    const t = e.changedTouches?.[0];
    if (!t || !selectedSurah) {
      setSwipePreview(null);
      return;
    }

    const ayatsBelongToSurah = settledSurahNum === selectedSurah.number;
    const deltaX = t.clientX - startState.x;
    const deltaY = t.clientY - startState.y;
    const absX = Math.abs(deltaX);
    const peakAbsX = Math.max(startState.peakAbsX || 0, absX);
    if (peakAbsX >= 45 && peakAbsX - absX >= 28) {
      setSwipePreview({
        visible: true,
        cancelled: true,
        armed: false,
        action: "cancelled",
        badge: "ANNULÉ",
        direction: deltaX < 0 ? "left" : "right",
        title: "Swipe annulé",
        subtitle: "Aucune navigation effectuée",
        progress: 0,
        peakAbsX,
        targetPage: null,
        targetSurahNum: null,
        nextTierHint: null,
      });
      clearSwipePreviewSoon(550);
      return;
    }

    setSwipePreview(null);
    const navigation = resolveQuranSwipeNavigation({
      deltaX,
      deltaY,
      pageMode: pageMode && ayatsBelongToSurah,
      pages: pageMode && ayatsBelongToSurah ? [...new Set((ayats || []).map((a) => Number(a.page)).filter((p) => Number.isFinite(p) && p > 0))].sort((a, b) => a - b) : [],
      currentPage: ayatsBelongToSurah ? (activePageCoran ?? ayats?.[mainAyatIdx]?.page ?? null) : null,
    });
    const gesture = detectSwipeGesture({
      startX: startState.x,
      startY: startState.y,
      endX: t.clientX,
      endY: t.clientY,
      startTime: startState.time,
      endTime: Date.now(),
    });

    if (navigation.action === "page") {
      setactivePageCoran(navigation.targetPage);
      return;
    }
    if (navigation.action === "surah" && gesture.isStrongSwipe) {
      handleNavigateSurah(gesture.direction);
    }
  }, [selectedSurah, settledSurahNum, handleNavigateSurah, pageMode, ayats, activePageCoran, mainAyatIdx, setactivePageCoran, clearSwipePreviewSoon]);

  // ── Gestes tactiles sur la barre de lecture (Player Bar) ──
  const handlePlayerTouchStart = useCallback((e) => {
    if (!e.touches || e.touches.length !== 1) return;
    if (isInteractiveElement(e.target)) return;
    const t = e.touches[0];
    playerTouchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
    };
  }, []);

  const handlePlayerTouchEnd = useCallback((e) => {
    if (!playerTouchStartRef.current) return;
    const t = e.changedTouches?.[0];
    if (!t) {
      playerTouchStartRef.current = null;
      return;
    }
    const gesture = detectPlayerGesture({
      startX: playerTouchStartRef.current.x,
      startY: playerTouchStartRef.current.y,
      endX: t.clientX,
      endY: t.clientY,
      startTime: playerTouchStartRef.current.time,
      endTime: Date.now(),
      lastTapTime: lastPlayerTapRef.current,
    });
    playerTouchStartRef.current = null;

    if (gesture.action === "toggle_play") {
      if (!isMainPlaying) {
        playMainAyat(loopActive ? loopStart : mainAyatIdx);
        setIsMainPlaying(true);
        playWhenReady();
        showToast("▶ Lecture", "info");
      } else {
        setIsMainPlaying(false);
        setPlayingAyatNum(null);
        safePauseAudio(mainAudioRef.current);
        showToast("⏸ Pause", "info");
      }
      lastPlayerTapRef.current = 0;
    } else if (gesture.action === "tap") {
      lastPlayerTapRef.current = Date.now();
    } else if (gesture.action === "next") {
      const nextIdx = Math.min(loopActive ? loopEnd : ayats.length - 1, mainAyatIdx + 1);
      playMainAyat(nextIdx);
      if (isMainPlaying) playWhenReady();
      showToast(`⏭ Verset ${nextIdx + 1}`, "info");
    } else if (gesture.action === "prev") {
      const prevIdx = Math.max(loopActive ? loopStart : 0, mainAyatIdx - 1);
      playMainAyat(prevIdx);
      if (isMainPlaying) playWhenReady();
      showToast(`⏮ Verset ${prevIdx + 1}`, "info");
    } else if (gesture.action === "open_options") {
      setShowPlayerAudioModal(true);
      showToast("🎨 Options audio", "info");
    }
  }, [isMainPlaying, loopActive, loopStart, loopEnd, mainAyatIdx, ayats.length, playMainAyat, playWhenReady, showToast]);

  // ── Geste de balayage latéral (Edge Swipe) pour ouvrir/fermer le tiroir latéral (Sidebar) ──
  useEffect(() => {
    let edgeTouchStart = null;

    const handleWindowTouchStart = (e) => {
      if (!e.touches || e.touches.length !== 1) {
        edgeTouchStart = null;
        return;
      }
      const t = e.touches[0];
      edgeTouchStart = {
        x: t.clientX,
        y: t.clientY,
      };
    };

    const handleWindowTouchEnd = (e) => {
      if (!edgeTouchStart) return;
      const t = e.changedTouches?.[0];
      if (!t) {
        edgeTouchStart = null;
        return;
      }

      const res = detectEdgeSwipeGesture({
        startX: edgeTouchStart.x,
        endX: t.clientX,
        startY: edgeTouchStart.y,
        endY: t.clientY,
        edgeThreshold: 35,
        minSwipeDistance: 50,
        isOpen: sidebarOpen,
      });
      edgeTouchStart = null;

      if (res.action === "open_drawer" && !sidebarOpen) {
        setSidebarOpen(true);
      } else if (res.action === "close_drawer" && sidebarOpen) {
        setSidebarOpen(false);
      }
    };

    window.addEventListener("touchstart", handleWindowTouchStart, { passive: true });
    window.addEventListener("touchend", handleWindowTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", handleWindowTouchStart);
      window.removeEventListener("touchend", handleWindowTouchEnd);
    };
  }, [sidebarOpen]);

  // ── Voice command execution ──
  const executeCommand = useCallback((cmd) => {
    if (!cmd) return false;
    const s = surahs_ref.current;
    const a = ayats_ref.current;

    if (cmd.action === 'play') {
      const startIdx = loopActive ? loopStart : mainAyatIdx;
      playMainAyat(startIdx); setIsMainPlaying(true);
      showToast('▶ Lecture', 'success'); return true;
    }
    if (cmd.action === 'pause') {
      setIsMainPlaying(false); safePauseAudio(mainAudioRef.current);
      showToast('⏸ Pause', 'success'); return true;
    }
    if (cmd.action === 'stop') {
      setIsMainPlaying(false); setPlayingAyatNum(null);
      setLoopActive(false); setLoopCount(0);
      safePauseAudio(mainAudioRef.current);
      showToast('⏹ Stop', 'success'); return true;
    }
    if (cmd.action === 'next') {
      const i = Math.min(a.length - 1, mainAyatIdx + 1);
      playMainAyat(i); if (isMainPlaying) playWhenReady();
      showToast(`→ Ayat ${a[i]?.numberInSurah}`, 'success'); return true;
    }
    if (cmd.action === 'prev') {
      const i = Math.max(0, mainAyatIdx - 1);
      playMainAyat(i); if (isMainPlaying) playWhenReady();
      showToast(`← Ayat ${a[i]?.numberInSurah}`, 'success'); return true;
    }
    if (cmd.action === 'surah') {
      const surah = s.find(x => x.number === cmd.number);
      if (surah) { setSelectedSurah(surah); showToast(`📖 ${surah.englishName}`, 'success'); return true; }
    }
    if (cmd.action === 'ayat') {
      const idx = a.findIndex(x => x.numberInSurah === cmd.number);
      if (idx >= 0) {
        playMainAyat(idx);
        if (!isMainPlaying) { setIsMainPlaying(true); }
        else playWhenReady();
        showToast(`→ Ayat ${cmd.number}`, 'success'); return true;
      }
      showToast(`Ayat ${cmd.number} introuvable`, 'error'); return true;
    }
    if (cmd.action === 'loop') {
      const fromIdx = a.findIndex(x => x.numberInSurah === cmd.from);
      const toIdx   = a.findIndex(x => x.numberInSurah === cmd.to);
      if (fromIdx >= 0 && toIdx >= 0) {
        const s = Math.min(fromIdx, toIdx);
        const e = Math.max(fromIdx, toIdx);
        setLoopStart(s); setLoopEnd(e);
        setLoopStartInput(a[s]?.numberInSurah ?? 1);
        setLoopEndInput(a[e]?.numberInSurah ?? 1);
        setLoopActive(true); setLoopCount(0); setShowLoopBar(true);
        playMainAyat(s); setIsMainPlaying(true);
        showToast(`↺ Boucle ${a[s]?.numberInSurah}–${a[e]?.numberInSurah}`, 'success'); return true;
      }
      showToast(`Range introuvable`, 'error'); return true;
    }
    if (cmd.action === 'loop_off') {
      setLoopActive(false); setLoopCount(0);
      showToast('↺ Boucle désactivée', 'success'); return true;
    }
    if (cmd.action === 'repeat') {
      setLoopMax(cmd.times); setLoopActive(true); setLoopCount(0); setShowLoopBar(true);
      showToast(`↺ × ${cmd.times}`, 'success'); return true;
    }
    return false;
  }, [mainAyatIdx, isMainPlaying, loopActive, loopStart, playMainAyat, showToast]);

  // ── Voice recognition — enregistrement continu robuste mobile ──────
  //
  // Problème Android WebView / Chrome mobile :
  //   • continuous:true → erreur "aborted" en boucle sur certains appareils
  //   • continuous:false → session courte, gap au redémarrage, overlap si deux
  //     instances se chevauchent → erreurs "aborted" en cascade
  //
  // Solution : session unique continuous:true avec watchdog.
  //   Si continuous:true échoue 2× de suite → basculer en mode session courte
  //   avec verrou isStarting pour empêcher tout overlap.
  //
  // Couche 1 : Android native bridge  → window.Android.startSpeechRecognition()
  // Couche 2 : Web Speech API continue (continuous:true + watchdog)
  // Couche 3 : Web Speech API sessions courtes (fallback si continuous crash)
  // Couche 4 : Saisie manuelle (dernier recours)

  const shouldListenRef  = useRef(false);
  const voicePausedMain  = useRef(false);   // main audio was paused for voice
  const voicePausedPart  = useRef(false);   // part audio was paused for voice
  const isStartingRef    = useRef(false); // verrou anti-overlap
  const recInstanceRef   = useRef(null);  // instance active
  const voiceLayer       = useRef('unknown');
  const continuousFails  = useRef(0);     // nb d'échecs consecutive de continuous:true
  const restartTimerRef  = useRef(null);
  // showVoiceInput and voiceInputText are now in Redux (voiceSlice)

  const clearRestartTimer = () => {
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null; }
  };

  // Callback partagé : traite un transcript quelle que soit la couche
  const handleTranscript = useCallback((transcript) => {
    if (!transcript?.trim()) return;
    showToast(transcript, 'info');
    const cmd = parseVoiceCommand(transcript, surahs_ref.current, ayats_ref.current, selSurah_ref.current);
    if (cmd) { executeCommand(cmd); }
    else { showToast(`"${transcript}" — commande inconnue`, 'error'); }
  }, [executeCommand, showToast]);

  // Exposer le callback pour le bridge Android natif
  useEffect(() => {
    window.QuranApp = window.QuranApp || {};
    window.QuranApp.onSpeechResult = (transcript) => {
      handleTranscript(transcript);
      if (shouldListenRef.current) {
        try { window.Android?.startSpeechRecognition('fr-FR'); } catch {}
      } else { setListening(false); }
    };
    window.QuranApp.onSpeechError = () => {
      if (shouldListenRef.current) {
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => {
          try { window.Android?.startSpeechRecognition('fr-FR'); } catch {}
        }, 700);
      } else { setListening(false); }
    };
    return () => {
      clearTimeout(restartTimerRef.current);
      if (window.QuranApp) { window.QuranApp.onSpeechResult = null; window.QuranApp.onSpeechError = null; }
    };
  }, [handleTranscript]);

  // ── Couche Web Speech : crée une instance et la démarre ──
  const spawnRecognition = useCallback((useContinuous) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !shouldListenRef.current || isStartingRef.current) return;

    // Détruire l'instance précédente proprement
    if (recInstanceRef.current) {
      try {
        recInstanceRef.current.onend   = null;
        recInstanceRef.current.onerror = null;
        recInstanceRef.current.onresult= null;
        recInstanceRef.current.abort();
      } catch {}
      recInstanceRef.current = null;
    }

    isStartingRef.current = true;
    const rec = new SR();
    rec.lang            = 'fr-FR';
    rec.continuous      = useContinuous;
    rec.interimResults  = false;
    rec.maxAlternatives = 1;
    recInstanceRef.current  = rec;
    recognitionRef.current  = rec;

    rec.onstart = () => {
      isStartingRef.current = false;
      continuousFails.current = useContinuous ? 0 : continuousFails.current;
      setListening(true);
    };

    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) handleTranscript(e.results[i][0].transcript.trim());
      }
    };

    rec.onerror = (e) => {
      isStartingRef.current = false;
      clearRestartTimer();

      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        shouldListenRef.current = false;
        setListening(false);
        voiceLayer.current = 'manual';
        setShowVoiceInput(true);
        showToast('Micro refusé — saisie manuelle', 'error');
        return;
      }

      if (e.error === 'aborted') {
        // aborted = on a appelé abort() nous-mêmes → ignorer si on arrête
        if (!shouldListenRef.current) { setListening(false); return; }
        // sinon : overlap ou bug WebView — courte pause puis respawn
        restartTimerRef.current = setTimeout(() => spawnRecognition(useContinuous), 400);
        return;
      }

      if (e.error === 'audio-capture') {
        restartTimerRef.current = setTimeout(() => spawnRecognition(useContinuous), 1200);
        return;
      }

      if (e.error === 'network') {
        restartTimerRef.current = setTimeout(() => spawnRecognition(useContinuous), 2500);
        return;
      }

      // no-speech et autres : redémarrer rapidement
      if (shouldListenRef.current) {
        restartTimerRef.current = setTimeout(() => spawnRecognition(useContinuous), 350);
      }
    };

    rec.onend = () => {
      isStartingRef.current = false;
      if (!shouldListenRef.current) { setListening(false); return; }

      if (useContinuous) {
        // continuous:true s'est terminé seul → probablement pas supporté
        continuousFails.current += 1;
        clearRestartTimer();
        if (continuousFails.current >= 2) {
          // Basculer définitivement en sessions courtes
          restartTimerRef.current = setTimeout(() => spawnRecognition(false), 300);
        } else {
          restartTimerRef.current = setTimeout(() => spawnRecognition(true), 300);
        }
      } else {
        // Session courte terminée normalement → redémarrer
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => spawnRecognition(false), 200);
      }
    };

    try {
      rec.start();
    } catch {
      isStartingRef.current = false;
      restartTimerRef.current = setTimeout(() => spawnRecognition(useContinuous), 600);
    }
  }, [handleTranscript, showToast]);

  const toggleVoice = useCallback(() => {
    if (shouldListenRef.current) {
      // ── ARRÊT ──
      shouldListenRef.current = false;
      clearRestartTimer();
      isStartingRef.current = false;
      if (recInstanceRef.current) {
        try {
          recInstanceRef.current.onend   = null;
          recInstanceRef.current.onerror = null;
          recInstanceRef.current.abort();
        } catch {}
        recInstanceRef.current = null;
      }
      try { window.Android?.stopSpeechRecognition(); } catch {}
      setListening(false);
      setShowVoiceInput(false);
      // ── Reprendre les audios mis en pause pour la voix ──
      if (voicePausedMain.current) {
        voicePausedMain.current = false;
        mainAudioRef.current?.play().catch(() => {});
        setIsMainPlaying(true);
      }
      if (voicePausedPart.current) {
        voicePausedPart.current = false;
        partAudioRef.current?.play().catch(() => {});
      }
    } else {
      // ── DÉMARRAGE : couper tous les audios en cours ──
      voicePausedMain.current = false;
      voicePausedPart.current = false;
      if (isPlayingRef.current) {
        mainAudioRef.current?.pause();
        setIsMainPlaying(false);
        voicePausedMain.current = true;
      }
      if (partAudioRef.current && !partAudioRef.current.paused) {
        partAudioRef.current.pause();
        voicePausedPart.current = true;
      }
      shouldListenRef.current = true;
      continuousFails.current = 0;

      if (window.Android && typeof window.Android.startSpeechRecognition === 'function') {
        voiceLayer.current = 'bridge';
        setListening(true);
        try { window.Android.startSpeechRecognition('fr-FR'); } catch {
          voiceLayer.current = 'webspeech';
          spawnRecognition(true);
        }
      } else if (window.SpeechRecognition || window.webkitSpeechRecognition) {
        voiceLayer.current = 'webspeech';
        spawnRecognition(true);
      } else {
        voiceLayer.current = 'manual';
        setListening(true);
        setShowVoiceInput(true);
      }
    }
  }, [spawnRecognition]);

  // Explicit timestamp loader for the Audio Quiz tab: return visible feedback and keep diagnostics in console.
  const handleLoadAudioQuizTimestamps = useCallback(async () => {
    const surahNum = currentMainAyat?.surah?.number || currentMainAyat?.surahNumber || selectedSurah?.number;
    const ayatNum = currentMainAyat?.numberInSurah;
    const verseKey = surahNum && ayatNum ? `${surahNum}:${ayatNum}` : null;
    if (!surahNum || !ayatNum) {
      const message = "Impossible d’identifier la sourate et l’ayat en cours.";
      setAudioQuizTimestampLoadStatus({ status: "error", verseKey, message });
      console.error("[QuranAI][Timestamps] Cannot load timestamps: current ayat is missing.", { surahNum, ayatNum, currentMainAyat });
      return { ok: false, message };
    }

    setAudioQuizTimestampLoadStatus({ status: "loading", verseKey, message: `Chargement des timestamps pour l’ayat ${verseKey}…` });
    console.info("[QuranAI][Timestamps] Manual load requested.", { surahNum, ayatNum, recitatorId });
    try {
      const parsed = await loadTimestampsForSurah(surahNum, recitatorId, {
        onStatus: (detail) => setAudioQuizTimestampLoadStatus({ ...detail, verseKey }),
      });
      if (!parsed || Object.keys(parsed).length === 0) {
        const message = "Aucun timestamp n’a été chargé. Consultez le diagnostic affiché ici et la console.";
        setAudioQuizTimestampLoadStatus((previous) => ({
          ...previous, status: "error", verseKey, message: previous?.message || message,
        }));
        return { ok: false, message: audioQuizTimestampLoadStatus?.message || message };
      }

      updateTimestamps(parsed);
      const currentTs = parsed[tskey(surahNum, ayatNum)];
      if (!hasAyatTimestamps(currentTs)) {
        const message = `La sourate ${surahNum} a été chargée, mais aucun alignement valide n’existe pour l’ayat ${verseKey} et le récitateur ${recitatorId}.`;
        setAudioQuizTimestampLoadStatus({ status: "error", verseKey, message });
        console.warn("[QuranAI][Timestamps] Surah loaded but current ayat alignment is missing.", { surahNum, ayatNum, recitatorId, loadedEntries: Object.keys(parsed).length });
        return { ok: false, message };
      }

      const message = `Timestamps prêts pour l’ayat ${verseKey} (${Object.keys(parsed).length} ayats chargés).`;
      setAudioQuizTimestampLoadStatus({ status: "loaded", verseKey, message });
      console.info("[QuranAI][Timestamps] Current ayat timestamps are ready.", { surahNum, ayatNum, recitatorId, wordCount: currentTs.words.length });
      return { ok: true, message };
    } catch (error) {
      const message = `Erreur lors du chargement des timestamps : ${error?.message || String(error)}`;
      setAudioQuizTimestampLoadStatus({ status: "error", verseKey, message });
      console.error("[QuranAI][Timestamps] Unexpected load error.", { surahNum, ayatNum, recitatorId, error });
      return { ok: false, message };
    }
  }, [currentMainAyat, selectedSurah, recitatorId, updateTimestamps]);

  // Toggle inline audio mute mode strictly requiring valid word timestamps for the target ayat.
  const handleToggleInlineAudioMute = useCallback(async (ayatSurahNum, ayatNum, ayatCompositeKey, hasTsHere) => {
    if (!ayatCompositeKey) return;
    if (inlineAudioMuteByAyatRef.current[ayatCompositeKey] && hasTsHere) {
      setInlineAudioMuteByAyat(prev => ({ ...prev, [ayatCompositeKey]: false }));
      return;
    }

    const activateInlineMute = () => {
      setInlineGroupCreate(null);
      setInlineGroupEdit(null);
      setPartGroupSelectionId(null);
      setPartGroupSelectionAyat(null);
      setPartTemplateAssignTarget(null);
      setPartSelectAyat(null);
      setPartSelectStep(null);
      setPartSelectStart(null);
      setPartSelectGroupId(null);
      setInlineReviseModeByAyat(prev => (prev[ayatCompositeKey] ? { ...prev, [ayatCompositeKey]: false } : prev));
      if (isDiscoveryActive(inlineDiscoveryByAyatRef.current, ayatCompositeKey)) {
        closeDiscoveryWithTransition(ayatCompositeKey);
      }
      setAideMemoireClickModes(prev => (prev[ayatNum] ? { ...prev, [ayatNum]: null } : prev));
      setInlineAudioMuteByAyat(prev => ({ ...prev, [ayatCompositeKey]: true }));
    };

    if (hasTsHere) {
      activateInlineMute();
      return;
    }

    if (inlineAudioMuteLoadingKey === ayatCompositeKey) return;
    setInlineAudioMuteLoadingKey(ayatCompositeKey);
    showToast(`Chargement des timestamps pour le verset ${ayatSurahNum}:${ayatNum}…`, "info");
    try {
      const parsed = await loadTimestampsForSurah(ayatSurahNum, recitatorId);
      if (parsed && Object.keys(parsed).length > 0) {
        updateTimestamps(parsed);
      }
      const loadedTs = parsed?.[tskey(ayatSurahNum, ayatNum)] || timestampsMapRef.current?.[tskey(ayatSurahNum, ayatNum)];
      if (!hasAyatTimestamps(loadedTs)) {
        showToast("Timestamps requis et indisponibles pour ce verset avec ce récitateur.", "error");
        return;
      }
      activateInlineMute();
      showToast("Mode silence audio activé — cliquez des mots pour les passer sous silence.", "ok");
    } catch (error) {
      showToast(`Impossible de charger les timestamps : ${error?.message || String(error)}`, "error");
    } finally {
      setInlineAudioMuteLoadingKey(prev => (prev === ayatCompositeKey ? null : prev));
    }
  }, [recitatorId, inlineAudioMuteLoadingKey, updateTimestamps, showToast, closeDiscoveryWithTransition]);

  // Timestamps
  const handleTimestampsFiles = useCallback(async (files) => {
    const newEntries = {};
    for (const file of files) {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        Object.assign(newEntries, parseTimestampsFile(data, selectedSurah?.number, recitatorId));
      } catch (e) { console.error(e); }
    }
    setTimestampsMap({ ...timestampsMap, ...newEntries });
  }, [selectedSurah, timestampsMap, recitatorId]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const files = [...e.dataTransfer.files].filter(f => f.name.endsWith('.json'));
    if (files.length) handleTimestampsFiles(files);
  }, [handleTimestampsFiles]);

  // Loop inputs apply
  const applyLoopInputs = () => {
    const s = (typeof loopStartInput === "number" ? loopStartInput : parseInt(loopStartInput)) || 1;
    const e = (typeof loopEndInput   === "number" ? loopEndInput   : parseInt(loopEndInput))   || 1;
    const si = ayats.findIndex(a => a.numberInSurah === s);
    const ei = ayats.findIndex(a => a.numberInSurah === e);
    if (si >= 0) setLoopStart(si);
    if (ei >= 0) setLoopEnd(ei);
  };

  // Memoized per-surah learn stats — only recomputes when learnData or the text cache changes
  const surahStats = useMemo(() => {
    if (!enableHeavyCompute) return {};
    const stats = {};
    for (const [key, val] of Object.entries(learnData)) {
      const colon = key.indexOf(':');
      if (colon === -1) continue;
      const sn = parseInt(key.slice(0, colon));
      const an = parseInt(key.slice(colon + 1));
      if (!stats[sn]) stats[sn] = { learned: 0, mastery: 0, count: 0 };
      if (val.learned) stats[sn].learned++;
      const ayatText = surahTextCache[sn]?.[an];
      stats[sn].mastery += computeMastery(val, ayatText);
      stats[sn].count++;
    }
    return stats;
  }, [learnData, surahTextCache, enableHeavyCompute]);

  // Seed the text cache from the surah currently loaded (no extra fetch needed)
  useEffect(() => {
    if (!selectedSurah || !ayats || ayats.length === 0) return;
    const map = {};
    ayats.forEach(a => { map[a.numberInSurah] = a.text; });
    setSurahTextCache(c => ({ ...c, [selectedSurah.number]: map }));
  }, [ayats, selectedSurah]);

  // Lazily fetch text for any other surah that has learnData but isn't cached yet
  // (needed so the sidebar mastery % is accurate for surahs not currently open)
  useEffect(() => {
    const sns = new Set();
    Object.keys(learnData).forEach(k => {
      const sn = parseInt(k.slice(0, k.indexOf(':')));
      if (!isNaN(sn)) sns.add(sn);
    });
    const toFetch = [...sns].filter(sn => !surahTextCache[sn]);
    if (toFetch.length === 0) return;
    let cancelled = false;
    (async () => {
      const fetchedBatch = {};
      // Fetch in parallel chunks of 4 to avoid blocking and batch into a single state update
      for (let i = 0; i < toFetch.length; i += 4) {
        if (cancelled) return;
        const chunk = toFetch.slice(i, i + 4);
        await Promise.all(chunk.map(async (sn) => {
          try {
            const arr = await fetchSurahSimple(sn); // [{num, text}]
            const map = {};
            arr.forEach(a => { map[a.num] = a.text; });
            fetchedBatch[sn] = map;
          } catch {}
        }));
      }
      if (!cancelled && Object.keys(fetchedBatch).length > 0) {
        setSurahTextCache(c => ({ ...c, ...fetchedBatch }));
      }
    })();
    return () => { cancelled = true; };
  }, [learnData]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredSurahs = useMemo(() => surahs.filter(s =>
    s.englishName.toLowerCase().includes(search.toLowerCase()) ||
    s.name.includes(search) || String(s.number).includes(search)
  ), [surahs, search]);

  const audioUrl = a => a ? `${getAudioBase()}/${a.number}.mp3` : "";

  // Calculate timestamp-exact intervals for the current ayat (revision, inline audio mute, and audio quiz).
  useEffect(() => {
    if (!currentMainAyat || !selectedSurah) {
      currentMainAyatKeyRef.current = null;
      currentSilenceIntervalsRef.current = [];
      currentInlineMuteIntervalsRef.current = [];
      currentQuizMuteIntervalsRef.current = [];
      return;
    }
    const ayatSurahNum = currentMainAyat.surah?.number || currentMainAyat.surahNumber || selectedSurah.number;
    const ldKey = `${ayatSurahNum}:${currentMainAyat.numberInSurah}`;
    currentMainAyatKeyRef.current = ldKey;
    const tsKey = tskey(ayatSurahNum, currentMainAyat.numberInSurah);
    const ts = timestampsMapRef.current[tsKey] || timestampsMap[tsKey];
    if (!hasAyatTimestamps(ts)) {
      currentSilenceIntervalsRef.current = [];
      currentInlineMuteIntervalsRef.current = [];
      currentQuizMuteIntervalsRef.current = [];
      return;
    }

    const totalWords = ts.words?.length || splitArabicWords(currentMainAyat.text || "").length;
    const ld = learnData[ldKey];
    const custom = customSilencedWordsMap[ldKey] || [];
    const revisionIndices = resolveSilencedWordIndices({ ld, customIndices: custom, totalWords });
    currentSilenceIntervalsRef.current = computeSilenceIntervals(ts, revisionIndices);
    currentInlineMuteIntervalsRef.current = inlineAudioMuteByAyat[ldKey]
      ? computeSilenceIntervals(ts, custom)
      : [];

    let quizIndices = [];
    if (audioQuizMode === "selected") {
      quizIndices = audioQuizSelectedWordsMap[ldKey] || [];
    } else if (audioQuizMode === "random") {
      quizIndices = generateRandomPassageWordIndices({
        totalWords, wordCount: audioQuizRandomWordCount, seed: audioQuizRandomSeed, key: ldKey,
      });
    }
    currentQuizMuteIntervalsRef.current = computeSilenceIntervals(ts, quizIndices);
  }, [
    currentMainAyat, selectedSurah, tsVersion, learnData, customSilencedWordsMap, timestampsMap,
    inlineAudioMuteByAyat, audioQuizMode, audioQuizSelectedWordsMap, audioQuizRandomWordCount, audioQuizRandomSeed,
  ]);

  // 60fps direct-DOM highlight of the currently spoken & silenced words in inline audio mute mode and global player silence mode (zero React re-renders).
  useEffect(() => {
    const clearHighlightClasses = () => {
      document.querySelectorAll(".ayat-word-node--audioMute.is-audio-active-word, .ayat-word-node--audioMute.is-audio-silenced-now, .is-global-silenced-word.is-audio-silenced-now").forEach(el => {
        el.classList.remove("is-audio-active-word", "is-audio-silenced-now");
      });
    };
    if (!isMainPlaying || !currentMainAyat || !selectedSurah) {
      clearHighlightClasses();
      return undefined;
    }
    const ayatSurahNum = currentMainAyat.surah?.number || currentMainAyat.surahNumber || selectedSurah.number;
    const ldKey = `${ayatSurahNum}:${currentMainAyat.numberInSurah}`;
    const isInlineMuteActiveHere = Boolean(inlineAudioMuteByAyat[ldKey]);
    const isGlobalSilenceActiveHere = Boolean(silenceWordsToRevise);
    if (!isInlineMuteActiveHere && !isGlobalSilenceActiveHere) {
      clearHighlightClasses();
      return undefined;
    }
    const ts = timestampsMapRef.current[tskey(ayatSurahNum, currentMainAyat.numberInSurah)] || timestampsMap[tskey(ayatSurahNum, currentMainAyat.numberInSurah)];
    if (!hasAyatTimestamps(ts)) {
      clearHighlightClasses();
      return undefined;
    }
    const timings = extractWordTimings(ts);
    let rafId = null;
    let lastWordIdx = -2;
    let lastInlineSilencedState = false;
    let lastGlobalSilencedWordIdx = -2;

    const tick = () => {
      const audio = mainAudioRef.current;
      const ms = audio ? audio.currentTime * 1000 : 0;
      let activeIdx = -1;
      for (let i = 0; i < timings.length; i += 1) {
        const t = timings[i];
        if (t.isValid && ms >= t.startMs && ms < t.endMs) {
          activeIdx = t.index;
          break;
        }
      }
      const isInlineSilencedNow = isInlineMuteActiveHere && Boolean(findActiveSilenceInterval(ms, currentInlineMuteIntervalsRef.current));
      const activeGlobalSilenceInv = isGlobalSilenceActiveHere ? findActiveSilenceInterval(ms, currentSilenceIntervalsRef.current) : null;
      const globalSilencedWordIdx = activeGlobalSilenceInv?.wordIndex ?? -1;

      if (isInlineMuteActiveHere && (activeIdx !== lastWordIdx || isInlineSilencedNow !== lastInlineSilencedState)) {
        lastWordIdx = activeIdx;
        lastInlineSilencedState = isInlineSilencedNow;
        const panel = document.querySelector(`[data-testid="inline-audio-mute-panel-${currentMainAyat.numberInSurah}"]`);
        if (panel) {
          panel.querySelectorAll(".ayat-word-node--audioMute").forEach(el => {
            const wi = Number(el.getAttribute("data-ayat-word-index"));
            const isActive = wi === activeIdx;
            el.classList.toggle("is-audio-active-word", isActive && !isInlineSilencedNow);
            el.classList.toggle("is-audio-silenced-now", isActive && isInlineSilencedNow);
          });
        }
      }

      if (isGlobalSilenceActiveHere && globalSilencedWordIdx !== lastGlobalSilencedWordIdx) {
        lastGlobalSilencedWordIdx = globalSilencedWordIdx;
        const rowSelector = `[data-ayat-key="${ldKey}"] .is-global-silenced-word[data-ayat-word-index], #fs-arabic-text .is-global-silenced-word[data-ayat-word-index]`;
        document.querySelectorAll(rowSelector).forEach(el => {
          const wi = Number(el.getAttribute("data-ayat-word-index"));
          el.classList.toggle("is-audio-silenced-now", wi === globalSilencedWordIdx);
        });
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      clearHighlightClasses();
    };
  }, [isMainPlaying, currentMainAyat, selectedSurah, inlineAudioMuteByAyat, silenceWordsToRevise, timestampsMap, tsVersion]);

  const playPartInlineCommon = useCallback((targetAyat, targetTs, part, loop = false) => {
    if (!targetTs?.words || !part?.wordIndices?.length) return;
    const url = audioUrl(targetAyat);
    if (!url) return;
    const firstTs = targetTs.words[part.wordIndices[0]];
    const lastTs  = targetTs.words[part.wordIndices[part.wordIndices.length - 1]];
    if (!firstTs || !lastTs) return;
    const startMs = firstTs.chars?.[0]?.start;
    const endMs   = lastTs.chars?.[lastTs.chars.length - 1]?.end;
    if (startMs == null || endMs == null) return;
    const audio = partAudioRef.current;
    if (!audio) return;
    if (playingPart?.ayatNum === targetAyat.numberInSurah && playingPart?.partId === part.id) {
      audio.pause(); setPlayingPart(null); setPartCurrentMs(0); stopPartRaf(); return;
    }
    audio.src = url;
    audio.currentTime = startMs / 1000;
    applyAudioPlaybackRate(audio, playbackRate);
    audio.play().catch(() => {});
    setPlayingPart({ ayatNum: targetAyat.numberInSurah, partId: part.id, loop });
    startPartRaf();
    const endSec = endMs / 1000;
    const startSec = startMs / 1000;
    const check = () => {
      if (audio.currentTime >= endSec) {
        if (loop && playingPart?.loop !== false) {
          audio.currentTime = startSec;
          audio.play().catch(() => {});
        } else {
          audio.pause();
          setTimeout(() => { stopPartRaf(); setPlayingPart(null); setPartCurrentMs(0); audio.removeEventListener('timeupdate', check); }, 250);
          audio.removeEventListener('timeupdate', check);
        }
      }
    };
    audio.addEventListener('timeupdate', check);
  }, [playingPart, audioUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  // Memoized mastery per ayat key
  const masteryMap = useMemo(() => {
    if (!enableHeavyCompute) return {};
    const m = {};
    // Build ayat text lookup from loaded ayats & cross-surah ayats
    const textLookup = {};
    if (selectedSurah && ayats) {
      ayats.forEach(a => { textLookup[`${selectedSurah.number}:${a.numberInSurah}`] = a.text; });
    }
    if (currentHizbCrossAyats && currentHizbCrossAyats.length > 0) {
      currentHizbCrossAyats.forEach(a => {
        const sn = a.surahNumber ?? a.surah?.number ?? selectedSurah?.number;
        if (sn) textLookup[`${sn}:${a.numberInSurah}`] = a.text;
      });
    }
    for (const [k, v] of Object.entries(learnData)) m[k] = computeMastery(v, textLookup[k]);
    return m;
  }, [learnData, enableHeavyCompute, ayats, selectedSurah, currentHizbCrossAyats]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loadedCount = useMemo(() => selectedSurah
    ? ayats.filter(a => hasAyatTimestamps(
        timestampsMapRef.current[tskey(selectedSurah.number, a.numberInSurah)]
      )).length : 0,
  [tsVersion, ayats, selectedSurah, recitatorId]);

  const loopStartNum = ayats[loopStart]?.numberInSurah || 1;
  const loopEndNum   = ayats[Math.min(loopEnd, ayats.length - 1)]?.numberInSurah || 1;

  // Memoize the 114-surah sidebar so virtualized ayat scrolling never reconciles 456 sidebar slots.
  const sidebarSurahList = useMemo(() => filteredSurahs.map((s, surahIdx) => (
    <div key={s.number}
      className={`surah-item${selectedSurah?.number === s.number ? " active surah-active" : ""}${(surahStats[s.number]?.learned >= s.numberOfAyahs && s.numberOfAyahs > 0) ? " fully-learned" : ""}`}
      onClick={() => {
        const selPlan = resolveMenuSurahSelection({
          surah: s,
          isBookRoute,
          isFullscreenActive: fullScreenSelectedAyat || explicitFullScreen,
          uxMode,
          lastAyatBySurah,
          currentRouteParams: parsedRoute,
        });
        dispatch(uiActions.setSidebarOpen(false));
        if (selPlan.shouldEnterFullscreen) {
          pendingExplicitAyatRef.current = { surahNum: selPlan.surahNum, ayatNum: selPlan.targetAyat };
          pendingNavTargetRef.current = { path: selPlan.targetPath, expiresAt: Date.now() + 1000 };
          dispatch(quranActions.setSelectedSurah(s));
          dispatch(quranActions.setOpenAyatNum(selPlan.targetAyat));
          dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.FULLSCREEN));
          dispatch(uiActions.setFullScreenSelectedAyat(true));
          setExplicitFullScreen(true);
          navigate(selPlan.targetRoute);
          return;
        }
        pendingExplicitAyatRef.current = null;
        pendingNavTargetRef.current = { path: selPlan.targetPath, expiresAt: Date.now() + 1000 };
        dispatch(quranActions.setSelectedSurah(s));
        if (isBookRoute || activePage !== "quran") {
          dispatch(uiActions.setQuranReadingTier(selPlan.nextTier));
          navigate(selPlan.targetRoute);
        }
      }}>
      <FastUiSlot
        elementId="sidebarSurahNumbers"
        visibilityMap={uiElementsVisibility}
        uiEditMode={uiEditMode}
        inline={true}
        showPlaceholder={surahIdx === 0}
        showRemove={surahIdx === 0}
      >
        <div className="surah-num">{sidebarConfig.showStars ? "⭐ " : ""}{s.number}</div>
      </FastUiSlot>
      <div className="surah-info">
        <div className="surah-name-en">{s.englishName}</div>
        <FastUiSlot
          elementId="sidebarSurahMeta"
          visibilityMap={uiElementsVisibility}
          uiEditMode={uiEditMode}
          inline={false}
          showPlaceholder={surahIdx === 0}
          showRemove={surahIdx === 0}
        >
          <div className="surah-meta">{sidebarConfig.revelationLabel(s.revelationType)} · {sidebarConfig.versesLabel(s.numberOfAyahs)}{!isSimplifiedUxMode(uxMode) && surahStats[s.number]?.learned > 0 ? ` · ${surahStats[s.number].learned}✓` : ""}</div>
        </FastUiSlot>
        <FastUiSlot
          elementId="sidebarMasteryBars"
          visibilityMap={uiElementsVisibility}
          uiEditMode={uiEditMode}
          condition={!compactMode && !isSimplifiedUxMode(uxMode)}
          inline={false}
          showPlaceholder={surahIdx === 0}
          showRemove={surahIdx === 0}
        >
          {(() => { const st = surahStats[s.number]; const total = s.numberOfAyahs || 0; const pct = total > 0 ? Math.round((st?.mastery || 0) / total) : 0; return (
            <div style={{marginTop:3,display:"flex",alignItems:"center",gap:6}}>
              <div style={{flex:1,height:2,background:"var(--surface3)",borderRadius:2,overflow:"hidden"}}>
                <div style={{height:"100%",width:pct+"%",background:masteryColor(pct),borderRadius:2}} />
              </div>
              <span style={{fontSize:7,fontFamily:"'Cinzel',serif",color:masteryColor(pct),flexShrink:0}}>{pct}%</span>
            </div>
          ); })()}
        </FastUiSlot>
      </div>
      <FastUiSlot
        elementId="sidebarArabicNames"
        visibilityMap={uiElementsVisibility}
        uiEditMode={uiEditMode}
        inline={true}
        showPlaceholder={surahIdx === 0}
        showRemove={surahIdx === 0}
      >
        <div className="surah-name-ar">{s.name}</div>
      </FastUiSlot>
    </div>
  )), [
    filteredSurahs, selectedSurah?.number, surahStats, isBookRoute,
    fullScreenSelectedAyat, explicitFullScreen, uxMode, lastAyatBySurah,
    parsedRoute, activePage, sidebarConfig, compactMode,
    uiElementsVisibility, uiEditMode, dispatch, navigate,
  ]);

  const hasInitialSurahTarget =
    activePage === "quran" &&
    !isBookRoute &&
    !(isChild && !isQuranUnlocked) &&
    (Number.isFinite(urlSurahNum) || Boolean(lastSelectedSurah) || isPriority3DProfile(uxMode));
  const isPendingPriority3DRedirect =
    activePage === "quran" &&
    !isBookRoute &&
    isPriority3DProfile(uxMode) &&
    isQuranUnlocked &&
    allow3D &&
    !Number.isFinite(urlSurahNum) &&
    !parsedRoute.view &&
    quranReadingTier !== QURAN_READING_TIERS.LIST &&
    quranReadingTier !== QURAN_READING_TIERS.FULLSCREEN;
  const invalidExplicitSurah =
    Number.isFinite(urlSurahNum) &&
    !loadingSurahs &&
    surahs.length > 0 &&
    !surahs.some((s) => s.number === urlSurahNum);
  const isInitialSurahReady =
    !hasInitialSurahTarget ||
    invalidExplicitSurah ||
    (Boolean(selectedSurah) && settledSurahNum === selectedSurah.number && !loadingAyats);
  const isInitialLazyReady = parsedRoute.isBook3D ? book3dReady : initialRouteReady;

  useEffect(() => {
    if (initialScreenReady) return;
    if (!loadingSurahs && isInitialSurahReady && isInitialLazyReady) {
      setInitialScreenReady(true);
    }
  }, [initialScreenReady, loadingSurahs, isInitialSurahReady, isInitialLazyReady]);

  useEffect(() => {
    if (initialScreenReady) return undefined;
    const timer = setTimeout(() => {
      setInitialScreenReady(true);
    }, 6000);
    return () => clearTimeout(timer);
  }, [initialScreenReady]);

  const arabicKeyboardContextValue = useMemo(
    () => ({ show: showArabicKeyboard, setShow: setShowArabicKeyboard, activeInput: activeArabicInput }),
    [showArabicKeyboard]
  );

  // Cache rendered virtualized ayat row elements across scroll window shifts.
  // Any non-scroll reader/UI state change returns a fresh Map, guaranteeing zero stale UI.
  const ayatRowCache = useMemo(() => new Map(), [
    selectedSurah?.number, ayats, learnData, masteryMap, tsVersion,
    openAyatNum, openCrossAyatKey, playingAyatNum, isMainPlaying, mainAyatIdx,
    crossPlayingAyat, loopActive, loopStart, loopEnd,
    partSelectAyat, partSelectStep, partSelectStart, partSelectGroupId, partSelectTemplateId, partTemplateAssignTarget, partDeleteAyatKey,
    partGroupSelectionId, partGroupSelectionAyat, playingPart, localPlaying,
    inlineGroupCreate, inlineGroupEdit, inlineGroupFeedback, showInlineGroupControls, inlineIconsPosition,
    showQalqala, showMadd, showIzhar, showIdgham, showIkhfa, showIqlab,
    showGhunnah, showTajweedTone, showShadda, tajweedPalette,
    tajweedCustomColors, tajweedColorsEnabled, tajweedMode, enableTimestamps,
    enableLetterByLetter, showParts, ayatFontSize, translationLang,
    translations, wbwTranslations, globalWordColors, globalWordStyles, globalWordRules, globalWordTypes, globalWordTypeMap, rootHighlightScope, selectedHighlightRoot, rootHighlightScopeCache, revealedGlobalWords, globalPartGroups, globalPhrasePatterns, globalPartTemplates,
    aideMemoireClickModes, inlineDiscoveryByAyat, closingDiscoveryByAyat, inlineReviseModeByAyat, inlineAudioMuteByAyat, inlineAudioMuteLoadingKey, customSilencedWordsMap, silenceWordsToRevise, silenceMode, handleToggleInlineAudioMute, closeDiscoveryWithTransition, toggleDiscoveryWithTransition, uiElementsVisibility, uiEditMode, showStudyRecency,
    pageMode, hizbMode, quarterHizbMode, juzMode, submenuMode, collections,
    disableAyatAutoScroll, selectedGlobalWordColor, selectedGlobalWordTypeId, recitatorId, bitrateVersion,
    virtualViewportWidth, playStateVer, loopStateVer,
    masteryFilterActive, masteryFilterRange, ayatFilterActive, ayatFilterRange,
    studyRecencyFilter, compactMode, uxMode, spellCheck,
    currentHizbCrossAyats, currentQuarterCrossAyats,
    pageMode ? activePageCoran : null,
    hizbMode ? activeHizbCoran : null,
    quarterHizbMode ? activeQuarterHizbCoran : null,
    juzMode ? activeJuzCoran : null,
  ]);

  // Memoize deduplicated full-surah list so virtual window shifts never allocate a Set across all 286 ayats.
  const dedupedFullAyats = useMemo(() => {
    if (!selectedSurah || !Array.isArray(ayats) || ayats.length === 0) return [];
    const seen = new Set();
    return ayats.filter((a) => {
      if (!a) return false;
      const sn = a.surahNumber ?? a.surah?.number ?? selectedSurah.number;
      const k = `${sn}:${a.numberInSurah ?? a.number}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [selectedSurah, ayats]);

  // Memoize study recency summary so scrolling does not recompute dates for all 286 ayats on every frame.
  const studyRecencyScopePage = pageMode ? (activePageCoran ?? ayats?.[mainAyatIdx]?.page ?? null) : null;
  const studyRecencyScopeQuarter = quarterHizbMode ? resolvedActiveQuarterHizb : null;
  const studyRecencyScopeHizb = hizbMode ? resolvedActiveHizb : null;
  const studyRecencyScopeJuz = juzMode
    ? (activeJuzCoran ?? getAyatJuz(ayats?.[mainAyatIdx]) ?? getAyatJuz(ayats?.[0]) ?? null)
    : null;
  const studyRecencySummary = useMemo(() => {
    if (!showStudyRecency || !selectedSurah || !ayats || ayats.length === 0 || loadingAyats) return null;
    const scopeAyats = studyRecencyScopePage
      ? ayats.filter(a => a.page === studyRecencyScopePage)
      : studyRecencyScopeQuarter
      ? (currentQuarterCrossAyats.length > 0 ? currentQuarterCrossAyats : ayats.filter(a => getAyatQuarterHizb(a) === studyRecencyScopeQuarter))
      : studyRecencyScopeHizb
      ? (currentHizbCrossAyats.length > 0 ? currentHizbCrossAyats : ayats.filter(a => getAyatHizb(a) === studyRecencyScopeHizb))
      : studyRecencyScopeJuz
      ? ayats.filter(a => getAyatJuz(a) === studyRecencyScopeJuz)
      : ayats;
    return computeStudyRecencySummary(scopeAyats, learnData, selectedSurah.number);
  }, [
    showStudyRecency, selectedSurah, ayats, loadingAyats, learnData,
    studyRecencyScopePage, studyRecencyScopeQuarter, studyRecencyScopeHizb, studyRecencyScopeJuz,
    currentQuarterCrossAyats, currentHizbCrossAyats, getAyatQuarterHizb, getAyatHizb, getAyatJuz,
  ]);

  return (
    <ArabicKeyboardContext.Provider value={arabicKeyboardContextValue}>
    <>
      <StyleTag />
      <div
        className={`app ${getAppRootClassNames(uxMode, compactMode)}${uiEditMode ? ' is-ui-edit-mode' : ''}${listFullscreen ? ' is-list-fullscreen' : ''}${activePage === "revision" || activePage === "revision-metadata" || activePage === "maitrise-ayat" ? ' content-height-page' : ''}`}
        data-compact-mode={compactMode ? "true" : "false"}
        data-list-fullscreen={listFullscreen ? "true" : "false"}
        data-active-page={activePage}
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
      >
        <EditableUiSlot elementId="headerBar" inline={false} className="ui-edit-header-container" animatePresence="vertical">
          <header className="header">
            {/* Left Branding / Hamburger group */}
            <div className="header-left">
              <EditableUiSlot elementId="headerMenuBtn" inline={true}>
                <button
                  className="header-menu-btn"
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  aria-label="Menu sourates"
                  style={{
                    background: sidebarOpen ? "rgba(201,168,76,.18)" : undefined,
                    borderColor: sidebarOpen ? "rgba(201,168,76,.55)" : undefined,
                    color: sidebarOpen ? "var(--gold2)" : undefined,
                  }}
                >
                  ☰
                </button>
              </EditableUiSlot>

            <EditableUiSlot elementId="headerLogo" inline={true}>
              <div
                className="header-logo"
                onClick={() => {
                  if (isPriority3DProfile(uxMode) && isQuranUnlocked) {
                    const entry = resolveQuranEntryNavigation({
                      uxMode,
                      isQuranUnlocked,
                      currentTier: quranReadingTier,
                      allow3D,
                      surahNum: selectedSurah?.number || null,
                      ayatNum: openAyatNum || null,
                    });
                    navigate(entry.route);
                    return;
                  }
                  setActivePage('quran');
                }}
                title="Accueil Coran"
              >
                <span>QUR<span className="logo-highlight">ÂN</span></span>
                <span className="header-subtitle">STUDY</span>
              </div>
            </EditableUiSlot>
          </div>

          {/* Page nav tabs — Profile-adapted Segmented pill control */}
          <EditableUiSlot elementId="headerNav" inline={true} className="ui-edit-header-nav-slot">
            <nav className="header-nav" aria-label="Navigation principale">
              {navTabs.map(({ id, icon, label, title }) => (
                <button
                  key={id}
                  className={`header-nav-btn${activePage === id ? ` active-${id}` : ""}`}
                  onClick={() => {
                    if (id === 'quran' && isPriority3DProfile(uxMode) && isQuranUnlocked) {
                      const entry = resolveQuranEntryNavigation({
                        uxMode,
                        isQuranUnlocked,
                        currentTier: quranReadingTier,
                        allow3D,
                        surahNum: selectedSurah?.number || null,
                        ayatNum: openAyatNum || null,
                      });
                      navigate(entry.route);
                      return;
                    }
                    setActivePage(id);
                  }}
                  title={title || label}
                >
                  <span className="nav-icon">{icon}</span>
                  <span className="nav-label">{label}</span>
                </button>
              ))}
              <EditableUiSlot elementId="headerNavRevisionMetadata" inline={true}>
                <button
                  id="header-nav-revision-metadata"
                  type="button"
                  className={`header-nav-btn${activePage === "revision-metadata" ? " active-revision-metadata" : ""}`}
                  onClick={() => { navigate("/revision-metadata"); setSidebarOpen(false); }}
                  title="Ouvrir les métadonnées historiques et les révisions"
                  aria-label="Métadonnées historiques et révisions"
                  aria-current={activePage === "revision-metadata" ? "page" : undefined}
                >
                  <span className="nav-icon">📚</span>
                  <span className="nav-label">RÉVISIONS</span>
                </button>
              </EditableUiSlot>
              <EditableUiSlot elementId="headerNavAyatMastery" inline={true}>
                <button
                  id="header-nav-ayat-mastery"
                  type="button"
                  className={`header-nav-btn${activePage === "maitrise-ayat" ? " active-ayat-mastery" : ""}`}
                  onClick={() => { navigate("/maitrise-ayat"); setSidebarOpen(false); }}
                  title="Comprendre le calcul de maîtrise d'un ayat"
                  aria-label="Comprendre la maîtrise d'un ayat"
                  aria-current={activePage === "maitrise-ayat" ? "page" : undefined}
                >
                  <span className="nav-icon">🎯</span>
                  <span className="nav-label">MAÎTRISE</span>
                </button>
              </EditableUiSlot>
              {isChild && !isQuranUnlocked && (
                <button
                  id="btn-child-nav-locked-quran"
                  className="header-nav-btn child-locked-nav-chip"
                  onClick={() => {
                    showToast(`🔒 Valide les 28 lettres dans LETTRES pour débloquer le Coran ! (${validatedLettersCount}/28 ⭐)`, "info");
                    setActivePage("prononciation");
                  }}
                  title="Valide les 28 lettres dans LETTRES pour débloquer le Coran !"
                  style={{
                    opacity: 0.85,
                    border: "1px dashed rgba(255, 209, 102, 0.5)",
                    color: "#ffd166",
                    background: "rgba(0, 0, 0, 0.25)",
                  }}
                >
                  <span className="nav-icon">🔒</span>
                  <span className="nav-label">CORAN ({validatedLettersCount}/28 ⭐)</span>
                </button>
              )}
            </nav>
          </EditableUiSlot>

          {(activePage === "quran" || listFullscreen) && (
            <button
              id="header-list-fullscreen-btn"
              data-testid="list-fullscreen-toggle-btn"
              type="button"
              className={`header-list-fullscreen-btn${listFullscreen ? ' active' : ''}`}
              aria-pressed={listFullscreen}
              onClick={toggleListFullscreen}
              title={listFullscreen ? "Quitter le plein écran de la liste (réafficher les entêtes)" : "Mode plein écran de la liste (masquer les entêtes sauf la navigation)"}
              aria-label={listFullscreen ? "Quitter le plein écran de la liste" : "Activer le plein écran de la liste"}
            >
              <span className="list-fs-icon" aria-hidden="true">{listFullscreen ? '⤡' : '⤢'}</span>
              <span className="list-fs-label desktop-only">{listFullscreen ? 'ENTÊTES' : 'PLEIN ÉCRAN'}</span>
            </button>
          )}

          {/* Right Action buttons & Compact Modal Hub */}
          <EditableUiSlot elementId="headerActions" inline={true} showPlaceholder={true} animatePresence="horizontal">
          <div className="header-actions">
            <EditableUiSlot elementId="headerNavHistory" inline={true}>
              <NavigationHistory key={currentUser?.uid || "guest"} storageScope={currentUser?.uid || "guest"} />
            </EditableUiSlot>
            {/* In-app PWA install button */}
            <PWAInstallButton />

            {/* Direct Inline UI Edit Mode Toggle */}
            <button
              id="header-ui-edit-btn"
              type="button"
              className={`header-ui-edit-btn${uiEditMode ? ' active' : ''}`}
              aria-pressed={uiEditMode}
              onClick={() => dispatch(uiActions.toggleUiEditMode())}
              title={uiEditMode ? "Quitter l'édition directe de l'interface" : "Ajouter ou enlever des éléments directement dans l'interface"}
              aria-label={uiEditMode ? "Terminer l'édition de l'interface" : "Éditer les éléments de l'interface"}
            >
              <span>{uiEditMode ? '✓' : '✏️'}</span>
              <span className="desktop-only">{uiEditMode ? 'FIN UI' : 'UI ±'}</span>
            </button>

            {/* Global Word Colors & Common Groups Quick Trigger */}
            <EditableUiSlot elementId="headerNavGlobalColorsGroups" inline={true}>
              <button
                id="header-nav-global-colors-groups"
                data-testid="header-nav-global-colors-groups"
                type="button"
                className={`header-ui-edit-btn${globalWordColorsModalTarget ? ' active' : ''}`}
                aria-haspopup="dialog"
                aria-expanded={Boolean(globalWordColorsModalTarget)}
                onClick={() => {
                  setGlobalWordColorsModalTarget({
                    standalone: true,
                    tab: "colors",
                    surahNum: null,
                    ayatNum: null,
                    ayatKey: null,
                    words: [],
                  });
                  setSidebarOpen(false);
                }}
                title="Gérer les couleurs globales des mots et les groupes communs à tous les ayats"
                aria-label="Couleurs globales et groupes communs"
              >
                <span>🎨</span>
                <span className="desktop-only">COULEURS</span>
              </button>
            </EditableUiSlot>

            {/* Toggleable Coran 3D Quick Launcher */}
            <EditableUiSlot
              elementId="quran3dAccess"
              condition={uxMode !== 'child' || isQuranUnlocked}
              inline={true}
            >
              <button
                id="header-book3d-btn"
                type="button"
                className="header-ui-edit-btn"
                onClick={() => {
                  dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.BOOK3D));
                  navigate('/quran/book3d');
                }}
                title="Ouvrir le Saint Coran 3D (Mushaf WebGL)"
                aria-label="Ouvrir le Coran 3D"
              >
                <span>🧊</span>
                <span className="desktop-only">CORAN 3D</span>
              </button>
            </EditableUiSlot>

            {/* Voice Command Mic (hidden in simplified child/beginner modes to prevent clutter) */}
            <EditableUiSlot
              elementId="headerVoice"
              condition={!isSimplifiedUxMode(uxMode)}
              inline={true}
            >
              <button
                id="header-voice-btn"
                className={`voice-btn${listening ? ' listening' : ''}`}
                onClick={toggleVoice}
                title={listening ? "Arrêter écoute vocale" : "Commande vocale (Micro)"}
                aria-label="Commande vocale"
              >
                🎤
              </button>
            </EditableUiSlot>

            {/* Global Compact Mode Quick Toggle: accessible for ALL user types */}
            <EditableUiSlot elementId="headerCompact" inline={true}>
              <button
                id="header-compact-btn"
                type="button"
                className={`header-compact-btn${compactMode ? ' active' : ''}`}
                aria-pressed={compactMode}
                onClick={() => dispatch(uiActions.toggleCompactMode())}
                title={compactMode ? "Mode Compact actif (Cliquer pour affichage normal)" : "Activer le Mode Compact sur toute l'application"}
                aria-label={compactMode ? "Désactiver le mode compact" : "Activer le mode compact"}
              >
                <span className="compact-icon">{compactMode ? '⊞' : '⊟'}</span>
                <span className="compact-label desktop-only">COMPACT</span>
              </button>
            </EditableUiSlot>

            {/* Interactive UX Mode Badge */}
            <EditableUiSlot elementId="headerUxBadge" inline={true}>
              <button
                id="header-ux-mode-badge"
                className={`header-ux-badge ux-${uxMode}`}
                onClick={() => {
                  setHeaderToolsInitialTab('ux');
                  setShowHeaderToolsModal(true);
                }}
                title={`Mode actif : ${currentUxProfile.name} (Cliquez pour changer)`}
                aria-label={`Mode d'interface : ${currentUxProfile.name}`}
              >
                <span className="ux-badge-icon">{currentUxProfile.icon}</span>
                <span className="ux-badge-label">{currentUxProfile.shortLabel.toUpperCase()}</span>
                <span className="ux-badge-chevron">▾</span>
              </button>
            </EditableUiSlot>

            {/* Outils & Aides d'étude Modal Button (Hidden in Child mode to keep the interface simple) */}
            <EditableUiSlot
              elementId="headerToolsBtn"
              condition={uxMode !== 'child'}
              inline={true}
            >
              <button
                id="header-tools-btn"
                className={`header-tool-btn${showArabicKeyboard || showRappel ? ' active' : ''}`}
                onClick={() => {
                  setHeaderToolsInitialTab('tools');
                  setShowHeaderToolsModal(true);
                }}
                title="Outils & Aides d'étude (Clavier, Rappels, Options)"
                aria-label="Outils d'étude"
              >
                <span className="tool-icon">⚡</span>
                <span className="tool-label desktop-only">OUTILS</span>
                {(showArabicKeyboard || showRappel) && (
                  <span className="tool-active-dot" title="Outil actif" />
                )}
              </button>
            </EditableUiSlot>

            {/* Direct access to costly Quran reader options */}
            <EditableUiSlot elementId="headerQuranPerformance" inline={true}>
              <button
                id="header-quran-performance-btn"
                type="button"
                className="header-tool-btn"
                onClick={() => setShowQuranPerformanceModal(true)}
                title="Gérer les options coûteuses de la page Coran"
                aria-label="Performance Coran"
              >
                <span className="tool-icon">⚡</span>
                <span className="tool-label desktop-only">PERF</span>
              </button>
            </EditableUiSlot>

            {/* User Avatar / Account Profile Modal Trigger */}
            <EditableUiSlot
              elementId="headerAccount"
              condition={Boolean(currentUser)}
              inline={true}
            >
              {currentUser && (
                <button
                  id="header-user-btn"
                  className="header-user-btn"
                  onClick={() => {
                    setHeaderToolsInitialTab('account');
                    setShowHeaderToolsModal(true);
                  }}
                  title={currentUser.displayName || currentUser.email || "Mon compte & Profil"}
                  aria-label="Mon compte"
                >
                  {currentUser.photoURL ? (
                    <img src={currentUser.photoURL} alt="avatar" className="header-avatar" />
                  ) : (
                    <div className="header-avatar-placeholder">
                      {(currentUser.displayName || currentUser.email || "?")[0].toUpperCase()}
                    </div>
                  )}
                </button>
              )}
            </EditableUiSlot>
          </div>
          </EditableUiSlot>

          {/* Anchored right-edge popover to toggle control bars (stays visible even when all bars are hidden) */}
          <EditableUiSlot elementId="headerBarsToggle" inline={true}>
            {(() => {
              const barItems = [
                {
                  id: "headerActions",
                  testId: "header-bar-toggle-actions",
                  icon: "🧰",
                  label: "Outils Header",
                  desc: "Compact, micro, couleurs, Coran 3D, outils, perf, compte",
                  visible: isElementVisible(uiElementsVisibility, "headerActions"),
                  onToggle: () => dispatch(uiActions.toggleUiElementVisibility("headerActions")),
                },
                ...(activePage === "quran"
                  ? [
                      {
                        id: "surahHeaderCard",
                        testId: "header-bar-toggle-surah",
                        icon: "🪪",
                        label: "Infos sourate",
                        desc: "Titre, métadonnées, maîtrise, navigation, Basmala",
                        visible: isElementVisible(uiElementsVisibility, "surahHeaderCard"),
                        onToggle: () => dispatch(uiActions.toggleUiElementVisibility("surahHeaderCard")),
                      },
                      {
                        id: "surahActionsBar",
                        testId: "header-bar-toggle-controls",
                        icon: "⚙️",
                        label: "Actions lecture",
                        desc: "Verset, tajwid, traduction, affichage, filtrer, racine",
                        visible: isElementVisible(uiElementsVisibility, "surahActionsBar"),
                        onToggle: () => dispatch(uiActions.toggleUiElementVisibility("surahActionsBar")),
                      },
                      {
                        id: "studyRecencyBar",
                        testId: "header-bar-toggle-recency",
                        icon: "🕒",
                        label: "Ancienneté d'étude",
                        desc: "Légende et filtres par délai depuis révision",
                        visible: isElementVisible(uiElementsVisibility, "studyRecencyBar") && showStudyRecency,
                        onToggle: () => {
                          const currentlyVisible = isElementVisible(uiElementsVisibility, "studyRecencyBar") && showStudyRecency;
                          dispatch(uiActions.setUiElementVisibility({ id: "studyRecencyBar", visible: !currentlyVisible }));
                          if (!currentlyVisible && !showStudyRecency) {
                            dispatch(uiActions.setShowStudyRecency(true));
                          }
                        },
                      },
                      {
                        id: "versePresentationPicker",
                        testId: "header-bar-toggle-presentation",
                        icon: "🖋️",
                        label: "Style des versets",
                        desc: "Barre en direct : calligraphie, taille, interligne, espacement, bordure et sélection",
                        visible: isElementVisible(uiElementsVisibility, "versePresentationPicker"),
                        onToggle: () => dispatch(uiActions.toggleUiElementVisibility("versePresentationPicker")),
                      },
                    ]
                  : []),
              ];
              const visibleCount = barItems.filter((item) => item.visible).length;
              const totalCount = barItems.length;
              const hasHidden = visibleCount < totalCount;

              return (
                <div
                  className="header-bars-menu-wrap"
                  ref={headerBarsMenuRef}
                  data-testid="header-bars-toggle"
                >
                  <button
                    type="button"
                    className={`header-bars-trigger${showHeaderBarsMenu ? " open" : ""}${hasHidden ? " has-hidden" : ""}`}
                    data-testid="header-bars-menu-btn"
                    aria-haspopup="menu"
                    aria-expanded={showHeaderBarsMenu}
                    aria-controls="header-bars-menu-panel"
                    onClick={() => setShowHeaderBarsMenu((v) => !v)}
                    title={`Afficher ou masquer les barres de contrôles (${visibleCount}/${totalCount} visibles)`}
                    aria-label={`Barres de contrôles (${visibleCount} sur ${totalCount} visibles)`}
                  >
                    <span aria-hidden="true">🎛️</span>
                    <span className="bar-toggle-label desktop-only">Barres</span>
                    <span className="header-bars-count" aria-hidden="true">{visibleCount}/{totalCount}</span>
                  </button>

                  {headerBarsMenuPresence.shouldRender && (
                    <div
                      id="header-bars-menu-panel"
                      className={`header-bars-popover${headerBarsMenuPresence.isClosing ? " is-closing" : ""}${headerBarsMenuPresence.effectiveAnim ? "" : " no-anim"}`}
                      data-testid="header-bars-menu"
                      role="menu"
                      aria-label="Visibilité des barres de contrôles"
                      aria-hidden={headerBarsMenuPresence.isClosing || undefined}
                    >
                      <div className="header-bars-popover-head">
                        <span className="header-bars-popover-title">BARRES DE CONTRÔLES ({visibleCount}/{totalCount})</span>
                        <button
                          type="button"
                          className="header-bars-popover-close"
                          onClick={() => setShowHeaderBarsMenu(false)}
                          aria-label="Fermer le menu des barres"
                        >
                          ✕
                        </button>
                      </div>

                      {barItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          role="switch"
                          aria-checked={item.visible}
                          data-testid={item.testId}
                          className={`header-bars-row${item.visible ? " is-on" : ""}`}
                          onClick={item.onToggle}
                        >
                          <div className="header-bars-row-info">
                            <span className="header-bars-row-icon" aria-hidden="true">{item.icon}</span>
                            <div className="header-bars-row-text">
                              <span className="header-bars-row-label">{item.label}</span>
                              <span className="header-bars-row-desc">{item.desc}</span>
                            </div>
                          </div>
                          <span className="header-bars-switch" aria-hidden="true" />
                        </button>
                      ))}

                      {activePage === "quran" && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={listFullscreen}
                          data-testid="header-bar-toggle-list-fullscreen"
                          className={`header-bars-row header-bars-row--fullscreen${listFullscreen ? " is-on" : ""}`}
                          onClick={toggleListFullscreen}
                        >
                          <div className="header-bars-row-info">
                            <span className="header-bars-row-icon" aria-hidden="true">⤢</span>
                            <div className="header-bars-row-text">
                              <span className="header-bars-row-label">Plein écran liste</span>
                              <span className="header-bars-row-desc">Masquer tous les entêtes sauf la navigation</span>
                            </div>
                          </div>
                          <span className="header-bars-switch" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        className="header-bars-action-btn"
                        data-testid="header-bar-open-ui-editor"
                        onClick={() => {
                          setShowHeaderBarsMenu(false);
                          dispatch(uiActions.setUiEditMode(true));
                        }}
                        title="Ouvrir l'éditeur direct de l'interface (UI ±)"
                      >
                        <span aria-hidden="true">✏️</span>
                        <span>Éditer l'interface (UI ±)</span>
                      </button>

                      <div className="header-bars-popover-foot">
                        <button
                          type="button"
                          className="header-bars-preset-btn primary"
                          data-testid="header-bars-show-all"
                          onClick={() => {
                            barItems.forEach((item) => {
                              dispatch(uiActions.setUiElementVisibility({ id: item.id, visible: true }));
                            });
                            if (activePage === "quran" && !showStudyRecency) {
                              dispatch(uiActions.setShowStudyRecency(true));
                            }
                          }}
                        >
                          Tout afficher
                        </button>
                        <button
                          type="button"
                          className="header-bars-preset-btn"
                          data-testid="header-bars-hide-all"
                          onClick={() => {
                            barItems.forEach((item) => {
                              dispatch(uiActions.setUiElementVisibility({ id: item.id, visible: false }));
                            });
                          }}
                        >
                          Lecture épurée
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </EditableUiSlot>
          </header>
        </EditableUiSlot>

        {/* Voice toast */}
        {voiceToast && (
          <div className={`voice-toast${voiceToast.type === 'success' ? ' success' : voiceToast.type === 'error' ? ' error' : ''}`}>
            {listening && <div className="voice-dot" />}
            <span className="transcript">{voiceToast.text}</span>
          </div>
        )}

        {/* Manual voice input — fallback quand SpeechRecognition indisponible (Android WebView) */}
        <AnimatedCollapsible isOpen={Boolean(showVoiceInput && listening)} className="voice-input-collapse">
          <div className="voice-manual-bar">
            <div className="voice-dot" />
            <input
              autoFocus
              type="text"
              placeholder="Tapez une commande... (ex: sourate 2, verset 5, play)"
              value={voiceInputText}
              onChange={e => setVoiceInputText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && voiceInputText.trim()) {
                  handleTranscript(voiceInputText.trim());
                  setVoiceInputText('');
                }
              }}
              style={{
                flex:1,background:"var(--surface3)",border:"1px solid var(--gold)",
                borderRadius:6,padding:"8px 12px",color:"var(--text)",
                fontFamily:"'Cinzel',serif",fontSize:11,letterSpacing:1,outline:"none"
              }}
            />
            <button
              onClick={() => { if (voiceInputText.trim()) { handleTranscript(voiceInputText.trim()); setVoiceInputText(''); } }}
              style={{ padding:"8px 14px",background:"rgba(201,168,76,.15)",border:"1px solid var(--gold)",borderRadius:6,color:"var(--gold)",cursor:"pointer",fontSize:11,fontFamily:"'Cinzel',serif",letterSpacing:1,flexShrink:0 }}>
              ↵ OK
            </button>
            <button onClick={toggleVoice}
              style={{ padding:"8px 12px",background:"transparent",border:"1px solid var(--border2)",borderRadius:6,color:"var(--text3)",cursor:"pointer",fontSize:11,flexShrink:0 }}>
              ✕
            </button>
          </div>
        </AnimatedCollapsible>

        {/* Voice help panel */}
        {showVoiceHelp && (
          <div className="voice-help">
            <div className="voice-help-title">COMMANDES VOCALES</div>
            {[
              ["▶ Lecture",    "play / joue / lire"],
              ["⏸ Pause",     "pause"],
              ["⏹ Stop",      "stop / arrête"],
              ["→ Suivant",   "suivant"],
              ["← Précédent", "précédent"],
              ["📖 Sourate",  "sourate fatiha / sourate 2"],
              ["→ Verset",    "verset 5 / ayat 12"],
              ["↺ Boucle",    "boucle versets 2 à 7"],
              ["↺ Off",       "arrêter la boucle"],
              ["× Répéter",   "3 fois"],
            ].map(([label, ex]) => (
              <div className="voice-help-cmd" key={label}>
                <span>{label}</span>
                <span className="voice-help-ex">"{ex}"</span>
              </div>
            ))}
          </div>
        )}

        <div className="body">
          {/* Mobile overlay */}
          <div className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`} onClick={() => setSidebarOpen(false)} />

          {/* Sidebar — always rendered, accessible via ☰ from any page */}
          <aside className={`sidebar${sidebarOpen ? ' open' : ''}${activePage !== 'quran' ? ' sidebar-floating' : ''}`}>
            <EditableUiSlot elementId="sidebarSearch" inline={false}>
              <div className="sidebar-search" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  placeholder={sidebarConfig.searchPlaceholder}
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{ paddingRight: search ? 30 : 12 }}
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    title="Effacer la recherche"
                    style={{
                      position: 'absolute',
                      right: 20,
                      background: 'none',
                      border: 'none',
                      color: 'var(--text3)',
                      cursor: 'pointer',
                      fontSize: 13,
                      padding: 4,
                      lineHeight: 1
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </EditableUiSlot>
            {isElementVisible(uiElementsVisibility, "sidebarSearch") && search.trim() && (
              <div style={{
                padding: '4px 14px',
                fontSize: 8,
                letterSpacing: 1.2,
                color: 'var(--gold2)',
                background: 'rgba(201,168,76,.06)',
                borderBottom: '1px solid var(--border)',
                fontFamily: "'Cinzel', serif"
              }}>
                {filteredSurahs.length} SOURATE{filteredSurahs.length > 1 ? 'S' : ''} TROUVÉE{filteredSurahs.length > 1 ? 'S' : ''}
              </div>
            )}
            <div className="sidebar-list">
              {isChild && !isQuranUnlocked && (
                <div
                  id="sidebar-child-locked-notice"
                  style={{
                    margin: "8px 12px 14px",
                    padding: "12px",
                    borderRadius: 12,
                    background: "linear-gradient(135deg, rgba(255, 209, 102, 0.15) 0%, rgba(224, 159, 62, 0.08) 100%)",
                    border: "1.5px dashed rgba(255, 209, 102, 0.45)",
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 24 }}>🔒 🌟</div>
                  <div style={{ fontFamily: "'Cinzel', serif", fontWeight: 800, fontSize: 11, color: "#ffd166", letterSpacing: 0.8 }}>
                    LE CORAN EST BLOQUÉ
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text2)", lineHeight: 1.4 }}>
                    Valide d'abord les 28 lettres dans l'onglet LETTRES pour ouvrir le Saint Coran !
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "var(--teal2)" }}>
                    {validatedLettersCount} / 28 lettres validées ⭐
                  </div>
                  <button
                    id="btn-sidebar-go-letters"
                    onClick={() => {
                      setSidebarOpen(false);
                      setActivePage("prononciation");
                    }}
                    style={{
                      marginTop: 4,
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "1px solid #ffd166",
                      background: "#ffd166",
                      color: "#121624",
                      fontSize: 10,
                      fontWeight: 800,
                      fontFamily: "'Cinzel', serif",
                      cursor: "pointer",
                    }}
                  >
                    👉 Aller aux Lettres 🌟
                  </button>
                </div>
              )}
              {loadingSurahs
                ? <div className="loading"><div className="loading-ring" /><span>CHARGEMENT</span></div>
                : sidebarSurahList}
            </div>

            <EditableUiSlot
              elementId="sidebarArchitectureDoc"
              condition={sidebarConfig.showArchitectureDoc}
              inline={false}
            >
              <div style={{ padding: "10px 14px", borderTop: "1px solid var(--border)", background: "rgba(15, 23, 42, 0.5)" }}>
                <button
                  type="button"
                  onClick={() => { setShowArchitectureModal(true); setSidebarOpen(false); }}
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "rgba(45, 212, 191, 0.12)",
                    border: "1px solid rgba(45, 212, 191, 0.4)",
                    color: "#2dd4bf",
                    fontSize: 10.5,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    cursor: "pointer",
                    letterSpacing: 0.5
                  }}
                >
                  <span>📐</span>
                  <span>DOSSIER D'ARCHITECTURE & PATTERNS (PDF)</span>
                </button>
              </div>
            </EditableUiSlot>
          </aside>

          <PageTransitionProgressBar routeKey={location.pathname} />
          <Suspense fallback={!initialScreenReady ? <StartupLoadingScreen data-testid="app-startup-loading" overlay /> : <div className="loading" role="status" aria-live="polite"><div className="loading-ring" /><span>CHARGEMENT DE LA PAGE...</span></div>}>
          <Routes>
            <Route path="/" element={<Navigate to="/quran" replace />} />
            <Route path="/offline" element={<AnimatedPage pageKey="offline"><OfflinePage /></AnimatedPage>} />
            <Route path="/prononciation" element={<AnimatedPage pageKey="prononciation"><PrononciationPage /></AnimatedPage>} />
            <Route path="/glossaire/:termId?" element={<AnimatedPage pageKey="glossaire"><GlossairePage /></AnimatedPage>} />
            <Route path="/revision-metadata" element={<AnimatedPage pageKey="revision-metadata"><RevisionMetadataPage learnData={learnData} surahs={surahs} surahTextCache={surahTextCache} onBack={() => navigate("/dashboard")} onNavigate={(surahNum, ayatNum) => { navigate(`/quran/${surahNum}/${ayatNum || ""}`); const s = surahs.find(x => x.number === surahNum); if (s) setSelectedSurah(s); }} /></AnimatedPage>} />
            <Route path="/maitrise-ayat" element={<AnimatedPage pageKey="maitrise-ayat"><AyatMasteryGuidePage onOpenRevision={() => navigate("/revision")} /></AnimatedPage>} />
            <Route path="/dashboard" element={
              <AnimatedPage pageKey="dashboard"><DashboardPage
                learnData={learnData}
                surahs={surahs}
                goals={goals}
                activity={activity}
                surahStats={surahStats}
                surahTextCache={surahTextCache}
                onSetGoal={(key, value) => dispatch(goalsActions.setGoal({ key, value }))}
                onRecordActivity={(date, delta) => dispatch(goalsActions.recordActivity({ date, ...delta }))}
                onOpenReminders={() => setShowScheduledReminders(true)}
                onNavigate={(surahNum) => { navigate(`/quran/${surahNum}`); const s = surahs.find(x=>x.number===surahNum); if(s){setSelectedSurah(s);} }}
              /></AnimatedPage>
            } />
            <Route path="/training" element={<AnimatedPage pageKey="training"><TrainingPage /></AnimatedPage>} />
            <Route path="/collections" element={
              <AnimatedPage pageKey="collections"><CollectionsPage
                collections={collections}
                learnData={learnData}
                showQalqala={showQalqala}
                showMadd={showMadd}
                showIzhar={showIzhar}
                showIdgham={showIdgham}
                setLData={setLData}
                onCreateCollection={createCollection}
                onDeleteCollection={deleteCollection}
                onToggleAyat={toggleAyatInCollection}
                onOpenCollModal={(entry) => setCollModal(entry)}
                ayatInCollectionsFn={ayatInCollections}
                surahs={surahs}
                initialSearchQuery={pendingSearchQuery}
                onConsumeSearchQuery={() => setPendingSearchQuery(null)}
                onNavigate={(surahNum, ayatNum) => {
                  navigate(`/quran/${surahNum}/${ayatNum}`);
                  const s = surahs.find(x => x.number === surahNum);
                  if (s) {
                    setSelectedSurah(s);
                    setTimeout(() => {
                      const el = ayatRefs.current[ayatNum];
                      if (el) {
                        setOpenAyatNum(ayatNum);
                        setTimeout(() => {
                          (ayatRefs.current[ayatNum] || el).scrollIntoView?.({ behavior: getPostAnimationScrollBehavior(), block: "start" });
                        }, getSubmenuAnimationDelayMs(submenuAnimationEnabled));
                      }
                    }, 1200);
                  }
                }}
              /></AnimatedPage>
            } />
            <Route path="/recordings" element={
              <AnimatedPage pageKey="recordings"><RecordingsPage
                onNavigate={(pageOrPath, opts) => {
                  if (pageOrPath === "quran" && opts) {
                    navigate(`/quran/${opts.surah}/${opts.ayat}`);
                    const s = surahs.find(x => x.number === opts.surah);
                    if (s) {
                      setSelectedSurah(s);
                      setTimeout(() => {
                        const el = ayatRefs.current[opts.ayat];
                        if (el) {
                          setOpenAyatNum(opts.ayat);
                          setTimeout(() => {
                            (ayatRefs.current[opts.ayat] || el).scrollIntoView?.({ behavior: getPostAnimationScrollBehavior(), block: "start" });
                          }, getSubmenuAnimationDelayMs(submenuAnimationEnabled));
                        }
                      }, 1200);
                    }
                  } else {
                    navigate("/quran");
                  }
                }}
                showQalqala={showQalqala}
                showMadd={showMadd}
                showIzhar={showIzhar}
                showIdgham={showIdgham}
              /></AnimatedPage>
            } />
            <Route path="/revision" element={
              <AnimatedPage pageKey="revision"><RevisionPage
                learnData={learnData}
                surahs={surahs}
                setLData={setLData}
                activity={activity}
                goals={goals}
                surahTextCache={surahTextCache}
                onNavigate={(surahNum, ayatNum) => {
                  navigate(`/quran/${surahNum}/${ayatNum}`);
                  const s = surahs.find(x => x.number === surahNum);
                  if (s) {
                    setSelectedSurah(s);
                    setTimeout(() => {
                      const el = ayatRefs.current[ayatNum];
                      if (el) {
                        setOpenAyatNum(ayatNum);
                        setTimeout(() => {
                          (ayatRefs.current[ayatNum] || el).scrollIntoView?.({ behavior: getPostAnimationScrollBehavior(), block: "start" });
                        }, getSubmenuAnimationDelayMs(submenuAnimationEnabled));
                      }
                    }, 1200);
                  }
                }}
              /></AnimatedPage>
            } />
            <Route path="/revision/memorise/:surahNum?/:rangeFrom?/:rangeTo?" element={
              <AnimatedPage pageKey="revision-memorise"><RevisionPage
                learnData={learnData}
                surahs={surahs}
                setLData={setLData}
                activity={activity}
                goals={goals}
                surahTextCache={surahTextCache}
                initialFilter="carte"
                onNavigate={(surahNum, ayatNum) => {
                  navigate(`/quran/${surahNum}/${ayatNum}`);
                  const s = surahs.find(x => x.number === surahNum);
                  if (s) {
                    setSelectedSurah(s);
                    setTimeout(() => {
                      const el = ayatRefs.current[ayatNum];
                      if (el) {
                        setOpenAyatNum(ayatNum);
                        setTimeout(() => {
                          (ayatRefs.current[ayatNum] || el).scrollIntoView?.({ behavior: getPostAnimationScrollBehavior(), block: "start" });
                        }, getSubmenuAnimationDelayMs(submenuAnimationEnabled));
                      }
                    }, 1200);
                  }
                }}
              /></AnimatedPage>
            } />
            <Route path="/revision/questions/:surahNum?/:rangeFrom?/:rangeTo?/:qIdx?" element={
              <AnimatedPage pageKey="revision-questions"><RevisionPage
                learnData={learnData}
                surahs={surahs}
                setLData={setLData}
                surahTextCache={surahTextCache}
                initialFilter="questions"
                onNavigate={(surahNum, ayatNum) => {
                  navigate(`/quran/${surahNum}/${ayatNum}`);
                  const s = surahs.find(x => x.number === surahNum);
                  if (s) {
                    setSelectedSurah(s);
                    setTimeout(() => {
                      const el = ayatRefs.current[ayatNum];
                      if (el) {
                        setOpenAyatNum(ayatNum);
                        setTimeout(() => {
                          (ayatRefs.current[ayatNum] || el).scrollIntoView?.({ behavior: getPostAnimationScrollBehavior(), block: "start" });
                        }, getSubmenuAnimationDelayMs(submenuAnimationEnabled));
                      }
                    }, 1200);
                  }
                }}
              /></AnimatedPage>
            } />
            <Route path="/quran/book" element={
              <AnimatedPage pageKey="quran-book">
                <QuranBookPage surahs={surahs} />
              </AnimatedPage>
            } />
            <Route path="/book" element={<Navigate to="/quran/book" replace />} />
            <Route path="/quran/book3d" element={
              isChild && !isQuranUnlocked ? (
                <Navigate to="/quran" replace />
              ) : (
                <AnimatedPage pageKey="quran-book3d">
                  <Suspense fallback={!initialScreenReady ? <StartupLoadingScreen data-testid="app-startup-loading" overlay /> : <div className="loading"><div className="loading-ring" /><span>CHARGEMENT DU LIVRE 3D...</span></div>}>
                    <QuranBook3DPage
                    surahs={surahs}
                    learnData={learnData}
                    setLData={setLData}
                    collections={collections}
                    onToggleAyat={toggleAyatInCollection}
                    showQalqala={showQalqala}
                    showMadd={showMadd}
                    showIzhar={showIzhar}
                    showIdgham={showIdgham}
                    showIkhfa={showIkhfa}
                    showIqlab={showIqlab}
                    showGhunnah={showGhunnah}
                    showShadda={showShadda}
                    showTajweedTone={showTajweedTone}
                    toggleQalqala={toggleQalqala}
                    toggleMadd={toggleMadd}
                    toggleIzhar={toggleIzhar}
                    toggleIdgham={toggleIdgham}
                    toggleIkhfa={toggleIkhfa}
                    toggleIqlab={toggleIqlab}
                    toggleGhunnah={toggleGhunnah}
                    toggleShadda={toggleShadda}
                    toggleTajweedTone={toggleTajweedTone}
                  />
                  <StartupRouteReady onReady={markBook3dReady} />
                  </Suspense>
                </AnimatedPage>
              )
            } />
            <Route path="/book3d" element={<Navigate to="/quran/book3d" replace />} />
            <Route path="/quran/:surahNum?/:ayatNum?" element={(
            <AnimatedPage pageKey="quran"><main className="main">
              <BeginnerGuideBanner context="quran" />
              {isChild && !isQuranUnlocked ? (
                <div
                  id="child-quran-locked-screen"
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "36px 20px",
                    textAlign: "center",
                    minHeight: "65vh",
                    gap: 16,
                  }}
                >
                  <div style={{ fontSize: 60, lineHeight: 1, animation: "bounce 1.5s infinite" }}>
                    🔒 📖 ⭐
                  </div>
                  <div
                    style={{
                      fontFamily: "'Cinzel', serif",
                      fontSize: 20,
                      fontWeight: 800,
                      color: "#ffd166",
                      letterSpacing: 1,
                    }}
                  >
                    LE SAINT CORAN EST BLOQUÉ !
                  </div>
                  <p style={{ maxWidth: 460, fontSize: 13.5, color: "var(--text2)", lineHeight: 1.6, margin: 0 }}>
                    Pour ouvrir le Livre Sacré et lire toutes ses belles sourates, tu dois d'abord apprendre et valider les 28 lettres de l'alphabet arabe dans l'onglet <strong>LETTRES</strong> !
                  </p>
                  <div
                    style={{
                      background: "rgba(255, 209, 102, 0.12)",
                      border: "1px solid rgba(255, 209, 102, 0.4)",
                      borderRadius: 14,
                      padding: "10px 20px",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#ffd166",
                    }}
                  >
                    <span>⭐ Ton trésor :</span>
                    <span>{validatedLettersCount} / 28 lettres validées</span>
                  </div>
                  <button
                    id="btn-gate-go-letters"
                    onClick={() => {
                      setActivePage("prononciation");
                    }}
                    style={{
                      padding: "12px 24px",
                      borderRadius: 12,
                      border: "1px solid #ffd166",
                      background: "linear-gradient(135deg, #ffd166 0%, #e09f3e 100%)",
                      color: "#121624",
                      fontSize: 12.5,
                      fontWeight: 800,
                      fontFamily: "'Cinzel', serif",
                      letterSpacing: 1,
                      cursor: "pointer",
                      boxShadow: "0 6px 20px rgba(255, 209, 102, 0.35)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>👉</span>
                    <span>ALLER VALIDER MES LETTRES MAINTENANT !</span>
                    <span>🌟</span>
                  </button>
                </div>
              ) : !selectedSurah ? (
              <div className="empty-state">
                <div className="empty-arabic">القرآن الكريم</div>
                <span>SÉLECTIONNEZ UNE SOURATE</span>
                <div style={{display:'flex',gap:8,marginTop:8,flexWrap:'wrap',justifyContent:'center'}}>
                  <button onClick={() => navigate('/quran/book')}
                    style={{ fontSize:9, letterSpacing:1.5, padding:'7px 16px',
                      fontFamily:"'Cinzel',serif", background:'rgba(201,168,76,.08)',
                      border:'1px solid rgba(201,168,76,.3)', color:'var(--gold2)',
                      borderRadius:8, cursor:'pointer' }}>📖 LIVRE CSS</button>
                  <EditableUiSlot elementId="quran3dAccess" inline={true}>
                    <button
                      id="btn-empty-open-book3d"
                      onClick={() => {
                        dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.BOOK3D));
                        navigate('/quran/book3d');
                      }}
                      style={{ fontSize:9, letterSpacing:1.5, padding:'7px 16px',
                        fontFamily:"'Cinzel',serif", background:'rgba(201,168,76,.14)',
                        border:'1px solid rgba(201,168,76,.5)', color:'var(--gold)',
                        borderRadius:8, cursor:'pointer' }}>✨ LIVRE 3D WEBGL</button>
                  </EditableUiSlot>
                </div>
              </div>
            ) : (
              <>
                <SurahHeader
                  selectedSurah={selectedSurah}
                  surahs={surahs}
                  setSelectedSurah={setSelectedSurah}
                  setSidebarOpen={setSidebarOpen}
                  ayats={settledSurahNum === selectedSurah.number ? ayats : []}
                  getLData={getLData}
                  setLData={setLData}
                  surahStats={surahStats}
                  pageMode={pageMode}
                  setPageMode={setPageMode}
                  activePageCoran={activePageCoran}
                  setactivePageCoran={setactivePageCoran}
                  hizbMode={hizbMode}
                  setHizbMode={setHizbMode}
                  activeHizbCoran={activeHizbCoran}
                  setActiveHizbCoran={setActiveHizbCoran}
                  quarterHizbMode={quarterHizbMode}
                  setQuarterHizbMode={setQuarterHizbMode}
                  activeQuarterHizbCoran={activeQuarterHizbCoran}
                  setActiveQuarterHizbCoran={setActiveQuarterHizbCoran}
                  juzMode={juzMode}
                  setJuzMode={setJuzMode}
                  activeJuzCoran={activeJuzCoran}
                  setActiveJuzCoran={setActiveJuzCoran}
                  currentHizbCrossAyats={currentHizbCrossAyats}
                  resolvedActiveHizb={resolvedActiveHizb}
                  currentQuarterCrossAyats={currentQuarterCrossAyats}
                  resolvedActiveQuarterHizb={resolvedActiveQuarterHizb}
                  mainAyatIdx={mainAyatIdx}
                  learnData={learnData}
                  lkey={lkey}
                  pageMeta={settledSurahNum === selectedSurah.number ? pageMeta : null}
                  surahMeta={settledSurahNum === selectedSurah.number ? surahMeta : null}
                  jumpToAyatNumber={jumpToAyatNumber}
                  showQalqala={showQalqala}
                  toggleQalqala={toggleQalqala}
                  showMadd={showMadd}
                  toggleMadd={toggleMadd}
                  showIzhar={showIzhar}
                  toggleIzhar={toggleIzhar}
                  showIdgham={showIdgham}
                  toggleIdgham={toggleIdgham}
                  showIkhfa={showIkhfa}
                  toggleIkhfa={toggleIkhfa}
                  showIqlab={showIqlab}
                  toggleIqlab={toggleIqlab}
                  showGhunnah={showGhunnah}
                  toggleGhunnah={toggleGhunnah}
                  showShadda={showShadda}
                  toggleShadda={toggleShadda}
                  showTajweedTone={showTajweedTone}
                  toggleTajweedTone={toggleTajweedTone}
                  fullScreenSelectedAyat={fullScreenSelectedAyat}
                  toggleFullScreen={() => {
                    if (!fullScreenSelectedAyat && typeof document !== "undefined") {
                      const sourceEl = document.querySelector(".ayat-main.is-submenu-open")
                        || document.querySelector(".ayat-main");
                      fsTransitionOriginRef.current = sourceEl ? captureAyatTransitionOrigin(sourceEl) : null;
                    }
                    dispatch(uiActions.setQuranReadingTier(
                      fullScreenSelectedAyat ? QURAN_READING_TIERS.LIST : QURAN_READING_TIERS.FULLSCREEN
                    ));
                    dispatch(uiActions.toggleFullScreenSelectedAyat());
                  }}
                  announceNum={announceNum}
                  toggleAnnounceNum={toggleAnnounceNum}
                  spellCheck={spellCheck}
                  toggleSpellCheck={toggleSpellCheck}
                  showParts={showParts}
                  toggleShowParts={toggleShowParts}
                  autoPageFollow={autoPageFollow}
                  setAutoPageFollow={setAutoPageFollow}
                  translationLang={translationLang}
                  setTranslationLang={setTranslationLang}
                  TRANS_LABELS={TRANS_LABELS}
                  showTsBar={showTsBar}
                  setShowTsBar={setShowTsBar}
                  loadedCount={loadedCount}
                  recitatorId={recitatorId}
                  RECITATORS={RECITATORS}
                  handleTimestampsFiles={handleTimestampsFiles}
                  timestampsMap={timestampsMap}
                  setTimestampsMap={setTimestampsMap}
                  navigate={navigate}
                  onNavigateSurah={handleNavigateSurah}
                  rootHighlightScope={rootHighlightScope}
                  onRootHighlightScopeChange={(nextScope) => {
                    setRootHighlightScope(nextScope);
                    if (nextScope === "none") setSelectedHighlightRoot(null);
                  }}
                  selectedHighlightRoot={selectedHighlightRoot}
                  onSelectedHighlightRootChange={setSelectedHighlightRoot}
                  rootInfoTabOpen={rootInfoTabOpen}
                  onToggleRootInfoTab={() => setRootInfoTabOpen((v) => !v)}
                  wbwTranslations={wbwTranslations}
                  inlineIconsPosition={inlineIconsPosition}
                  onChangeInlineIconsPosition={setInlineIconsPosition}
                /> 

                {/* ── Page mode navigator bar ── */}
                {pageMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {
                  const pages = [...new Set(ayats.map(a => a.page).filter(Boolean))].sort((a,b)=>a-b);
                  const curPage = activePageCoran ?? ayats[mainAyatIdx]?.page ?? pages[0];
                  const idx = pages.indexOf(curPage);
                  const pageAyatsForCur = ayats.filter(a => a.page === curPage);
                  const curPageHizb = getAyatHizb(pageAyatsForCur[0]);
                  const pageMastery = computeDisplayedPartMastery(pageAyatsForCur, learnData, selectedSurah.number);
                  return (
                    <EditableUiSlot elementId="partNavigatorBar" inline={false} className="ui-edit-header-container">
                      <div style={{ position:'sticky', top:0, zIndex:10, background:'var(--surface2)', borderBottom:'1px solid var(--border)' }}>
                        <div className="page-navigator-bar">
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={true} showRemove={true}>
                            <div className="page-nav-group-left">
                              <button onClick={() => setactivePageCoran(pages[0])} disabled={idx<=0}
                                title="Première page de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx>0 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx>0 ? 'pointer' : 'default', lineHeight:1 }}>⏮</button>
                              <button onClick={() => setactivePageCoran(pages[idx-1])} disabled={idx<=0}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx>0 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx>0 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>← {idx>0 ? pages[idx-1] : ''}</button>
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavSelector" inline={true}>
                            <div className="page-nav-group-center">
                              <span className="page-nav-label" style={{ fontSize:7, letterSpacing:1.5, color:'var(--text3)', fontFamily:"'Cinzel',serif", flexShrink:0 }}>PAGE</span>
                              <input type="number" value={curPage}
                                onChange={e => { const v=parseInt(e.target.value); if(pages.includes(v)) setactivePageCoran(v); }}
                                className="page-nav-input"
                                style={{ width:40, textAlign:'center', background:'var(--surface3)',
                                  border:'1px solid #c878ff', borderRadius:5, padding:'2px 4px',
                                  color:'#c878ff', fontSize:12, fontFamily:"'Cinzel',serif", outline:'none', flexShrink:0 }} />
                              <span className="page-nav-total" style={{ fontSize:7.5, color:'var(--text3)', flexShrink:0 }}>/ {pages[pages.length-1]}</span>
                              {/* Page loop button */}
                              {(() => {
                                const pageAyats = pageAyatsForCur;
                                const firstIdx  = pageAyats.length ? ayats.indexOf(pageAyats[0]) : -1;
                                const lastIdx   = pageAyats.length ? ayats.indexOf(pageAyats[pageAyats.length-1]) : -1;
                                const isPageLoop = loopActive && loopStart === firstIdx && loopEnd === lastIdx;
                                const togglePageLoop = () => {
                                  if (isPageLoop) {
                                    setLoopActive(false);
                                  } else {
                                    if (firstIdx < 0) return;
                                    setLoopStart(firstIdx); setLoopEnd(lastIdx);
                                    setLoopStartInput(pageAyats[0].numberInSurah);
                                    setLoopEndInput(pageAyats[pageAyats.length-1].numberInSurah);
                                    setLoopActive(true); setLoopCount(0);
                                    playMainAyat(firstIdx);
                                    setIsMainPlaying(true);
                                    playWhenReady();
                                  }
                                };
                                return (
                                  <button onClick={togglePageLoop} title={isPageLoop ? 'Arrêter boucle page' : 'Lire page en boucle'}
                                    className="page-nav-loop-btn"
                                    style={{ fontSize:11, padding:'2px 5px', borderRadius:5, cursor:'pointer', lineHeight:1, flexShrink:0,
                                      background: isPageLoop ? 'rgba(200,120,255,.2)' : 'transparent',
                                      border: `1px solid ${isPageLoop ? '#c878ff' : 'rgba(255,255,255,.15)'}`,
                                      color: isPageLoop ? '#c878ff' : 'var(--text3)', transition:'all .2s' }}>
                                    {isPageLoop ? '⏹' : '🔁'}
                                  </button>
                                );
                              })()}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavMeta" inline={true}>
                            <div className="page-nav-meta-group">
                              {/* Page Mastery Badge */}
                              <span
                                title={`Maîtrise de la Page ${curPage} : ${pageMastery.masteryPct}% (${pageMastery.learnedCount}/${pageMastery.totalCount} versets appris)`}
                                className="page-nav-badge"
                                style={{
                                  fontSize:7.5, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,255,255,.04)',
                                  border:`1px solid ${masteryColor(pageMastery.masteryPct)}`,
                                  color:masteryColor(pageMastery.masteryPct),
                                  fontFamily:"'Cinzel',serif", fontWeight:700,
                                  display:'inline-flex', alignItems:'center', gap:3, flexShrink:0, whiteSpace:'nowrap',
                                }}
                              >
                                <span>MAÎTRISE {pageMastery.masteryPct}%</span>
                                <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>({pageMastery.learnedCount}/{pageMastery.totalCount})</span>
                                {pageMastery.isFullyLearned && <span>✓</span>}
                              </span>
                              {curPageHizb != null && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:1, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,209,102,.12)', border:'1px solid rgba(255,209,102,.4)',
                                  color:'#ffd166', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  H.{curPageHizb}
                                </span>
                              )}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={false} showRemove={false}>
                            <div className="page-nav-group-right">
                              <button onClick={() => setactivePageCoran(pages[idx+1])} disabled={idx>=pages.length-1}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx<pages.length-1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx<pages.length-1 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>
                                {idx<pages.length-1 ? pages[idx+1] : ''} →</button>
                              <button onClick={() => setactivePageCoran(pages[pages.length-1])} disabled={idx>=pages.length-1}
                                title="Dernière page de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx<pages.length-1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx<pages.length-1 ? 'pointer' : 'default', lineHeight:1 }}>⏭</button>
                            </div>
                          </EditableUiSlot>
                        </div>
                        <div style={{ width:'100%', height:2, background:'rgba(255,255,255,.04)' }}>
                          <div style={{ height:'100%', width:`${pageMastery.masteryPct}%`, background:masteryColor(pageMastery.masteryPct), transition:'width .35s ease' }} />
                        </div>
                      </div>
                    </EditableUiSlot>
                  );
                })()}

                {/* ── Hizb mode navigator bar ── */}
                {hizbMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {
                  const surahHizbs = [...new Set(ayats.map(a => getAyatHizb(a)).filter(Boolean))].sort((a,b)=>a-b);
                  const curHizb = resolvedActiveHizb ?? surahHizbs[0] ?? 1;
                  const hizbSegments = getHizbSegments(curHizb);
                  const isMultiSurah = hizbSegments.length > 1;
                  const hizbAyats = currentHizbCrossAyats.length > 0
                    ? currentHizbCrossAyats
                    : ayats.filter(a => getAyatHizb(a) === curHizb);
                  const curHizbPages = getHizbPages(curHizb);
                  const curHizbJuz   = hizbAyats[0]?.juz ?? Math.ceil(curHizb / 2);
                  const hizbMastery  = computeDisplayedPartMastery(hizbAyats, learnData, selectedSurah.number);
                  const currentAyatPage = ayats[mainAyatIdx]?.page ?? hizbAyats[0]?.page;
                  const goToHizb = (targetHizb) => {
                    const clamped = clampHizbNumber(targetHizb);
                    if (!clamped) return;
                    setCrossPlayingAyat(null);
                    const bounds = getHizbBounds(clamped);
                    const surahsInHizb = bounds ? getSurahsForHizb(clamped) : [];

                    // If current selectedSurah is not part of this Hizb, switch selectedSurah to the startSurah of the Hizb
                    if (selectedSurah && !surahsInHizb.includes(selectedSurah.number) && bounds?.startSurah) {
                      const targetSurahObj = surahs.find(s => s.number === bounds.startSurah);
                      if (targetSurahObj) {
                        preserveHizbRef.current = clamped;
                        setActiveHizbCoran(clamped);
                        setSelectedSurah(targetSurahObj);
                        return;
                      }
                    }

                    setActiveHizbCoran(clamped);

                    // Sync mainAyatIdx & scroll to first ayat in current surah for this hizb
                    if (ayats && ayats.length > 0) {
                      const firstAyatInSurah = ayats.find(a => getAyatHizb(a) === clamped);
                      if (firstAyatInSurah) {
                        const idx = ayats.indexOf(firstAyatInSurah);
                        if (idx >= 0) {
                          setMainAyatIdx(idx);
                          prevMainAyatIdxRef.current = idx;
                        }
                        requestAnimationFrame(() => {
                          requestAnimationFrame(() => {
                            ayatRefs.current[firstAyatInSurah.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          });
                        });
                      }
                    }
                  };
                  const getHizbAyatSurahNum = (a) => Number(a?.surahNumber ?? a?.surah?.number ?? selectedSurah.number);
                  const scrollContainerRect = ayatScrollRef.current?.getBoundingClientRect?.();
                  const viewportHizbAyat = scrollContainerRect
                    ? hizbAyats.find(a => {
                        const sn = getHizbAyatSurahNum(a);
                        const key = sn === selectedSurah.number ? a.numberInSurah : `${sn}:${a.numberInSurah}`;
                        const el = ayatRefs.current[key];
                        if (!el?.getBoundingClientRect) return false;
                        const rect = el.getBoundingClientRect();
                        return rect.bottom >= scrollContainerRect.top + 24 && rect.top <= scrollContainerRect.bottom;
                      })
                    : null;
                  const localCurrentAyat = ayats[mainAyatIdx];
                  // The selected ayat is authoritative immediately after a direct jump.
                  // The viewport can still intersect the previous page while smooth scrolling.
                  const selectedHizbAyat = hizbAyats.find(a =>
                    getHizbAyatSurahNum(a) === selectedSurah.number
                    && Number(a.numberInSurah) === Number(localCurrentAyat?.numberInSurah)
                  );
                  // Scroll position is authoritative for the PAGE / ¼ HIZB journey indicator.
                  // mainAyatIdx tracks audio/selection and can legitimately remain unchanged while reading by scrolling.
                  const scrollPositionHizbAyat = scrollCurrentHizbAyatKey
                    ? hizbAyats.find(a => `${getHizbAyatSurahNum(a)}:${Number(a.numberInSurah)}` === scrollCurrentHizbAyatKey)
                    : null;
                  const currentHizbPositionAyat = scrollPositionHizbAyat || viewportHizbAyat || selectedHizbAyat || hizbAyats[0];
                  const hizbPageSteps = [...new Set(hizbAyats.map(a => Number(a.page)).filter(Number.isFinite))].sort((a,b) => a-b);
                  const hizbQuarterSteps = [...new Set(hizbAyats.map(a => getAyatQuarterHizb(a)).filter(Boolean))].sort((a,b) => a-b);
                  const hizbStepValues = hizbNavigatorUnit === "page" ? hizbPageSteps : hizbQuarterSteps;
                  const currentHizbStepValue = hizbNavigatorUnit === "page"
                    ? Number(currentHizbPositionAyat?.page)
                    : getAyatQuarterHizb(currentHizbPositionAyat);
                  const hizbStepIndex = Math.max(0, hizbStepValues.indexOf(currentHizbStepValue));
                  const currentHizbPositionKey = currentHizbPositionAyat
                    ? `${getHizbAyatSurahNum(currentHizbPositionAyat)}:${Number(currentHizbPositionAyat.numberInSurah)}`
                    : null;
                  const currentStepAyats = hizbStepValues.length > 0
                    ? hizbAyats.filter(a => (
                        hizbNavigatorUnit === "page"
                          ? Number(a.page) === Number(currentHizbStepValue)
                          : getAyatQuarterHizb(a) === currentHizbStepValue
                      ))
                    : [];
                  const currentStepVerseIndex = currentStepAyats.findIndex(a =>
                    `${getHizbAyatSurahNum(a)}:${Number(a.numberInSurah)}` === currentHizbPositionKey
                  );
                  const currentStepFraction = currentStepAyats.length === 0 || currentStepVerseIndex < 0
                    ? 0
                    : currentStepAyats.length === 1
                    ? 1
                    : currentStepVerseIndex / (currentStepAyats.length - 1);
                  const journeyProgressPercent = hizbStepValues.length > 0
                    ? Math.max(0, Math.min(100, ((hizbStepIndex + currentStepFraction) / hizbStepValues.length) * 100))
                    : 0;
                  const currentHizbAyatIndex = currentHizbPositionKey
                    ? hizbAyats.findIndex(a => `${getHizbAyatSurahNum(a)}:${Number(a.numberInSurah)}` === currentHizbPositionKey)
                    : -1;
                  const goToHizbStepValue = (targetValue) => {
                    if (targetValue == null || !hizbStepValues.includes(Number(targetValue))) return;
                    const numericTarget = Number(targetValue);
                    const targetAyat = hizbAyats.find(a => (
                      hizbNavigatorUnit === "page"
                        ? Number(a.page) === numericTarget
                        : getAyatQuarterHizb(a) === numericTarget
                    ));
                    if (!targetAyat) return;
                    const targetSurahNum = getHizbAyatSurahNum(targetAyat);
                    const targetAyatNum = Number(targetAyat.numberInSurah);
                    setCrossPlayingAyat(null);
                    if (targetSurahNum !== selectedSurah.number) {
                      const targetSurahObj = surahs.find(s => s.number === targetSurahNum) || {
                        number: targetSurahNum,
                        name: targetAyat.surahName || `Sourate ${targetSurahNum}`,
                        englishName: targetAyat.surahEnglishName || `Surah ${targetSurahNum}`,
                        numberOfAyahs: targetAyat.segmentTotalInSurah || targetAyatNum,
                      };
                      pendingExplicitAyatRef.current = { surahNum: targetSurahNum, ayatNum: targetAyatNum };
                      pendingSwipeScrollRef.current = createPendingSwipeScrollTarget(targetSurahNum, targetAyatNum);
                      preserveHizbRef.current = curHizb;
                      setActiveHizbCoran(curHizb);
                      setOpenAyatNum(targetAyatNum);
                      setSelectedSurah(targetSurahObj);
                      navigate(buildQuranRoute({ surahNum: targetSurahNum, ayatNum: targetAyatNum, mode: "hizb", hizb: curHizb }));
                      return;
                    }
                    const targetLocalIdx = ayats.findIndex(a => a.numberInSurah === targetAyatNum);
                    if (targetLocalIdx >= 0) {
                      setMainAyatIdx(targetLocalIdx);
                      prevMainAyatIdxRef.current = targetLocalIdx;
                    }
                    requestAnimationFrame(() => {
                      requestAnimationFrame(() => {
                        ayatRefs.current[targetAyatNum]?.scrollIntoView({ behavior: "smooth", block: "start" });
                      });
                    });
                  };
                  const goToHizbStep = (offset) => {
                    const targetValue = hizbStepValues[hizbStepIndex + offset];
                    if (targetValue != null) goToHizbStepValue(targetValue);
                  };
                  return (
                    <EditableUiSlot elementId="partNavigatorBar" inline={false} className="ui-edit-header-container">
                      <div style={{ position:'sticky', top:0, zIndex:10, background:'var(--surface2)', borderBottom:'1px solid var(--border)' }}>
                        <div className="part-navigator-bar">
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={true} showRemove={true}>
                            <div className="page-nav-group-left">
                              <button onClick={() => goToHizb(surahHizbs[0] ?? 1)} disabled={curHizb <= 1}
                                title="Premier Hizb de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curHizb > 1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curHizb > 1 ? 'pointer' : 'default', lineHeight:1 }}>⏮</button>
                              <button onClick={() => goToHizb(curHizb - 1)} disabled={curHizb <= 1}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curHizb > 1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curHizb > 1 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>← {curHizb > 1 ? curHizb - 1 : ''}</button>
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavSelector" inline={true}>
                            <div className="page-nav-group-center">
                              <span className="page-nav-label" style={{ fontSize:7, letterSpacing:1.5, color:'var(--text3)', fontFamily:"'Cinzel',serif", flexShrink:0 }}>HIZB</span>
                              <input type="number" min={1} max={60} value={curHizb ?? ''}
                                onChange={e => { const v=parseInt(e.target.value, 10); if(v >= 1 && v <= 60) goToHizb(v); }}
                                className="page-nav-input"
                                style={{ width:40, textAlign:'center', background:'var(--surface3)',
                                  border:'1px solid #ffd166', borderRadius:5, padding:'2px 4px',
                                  color:'#ffd166', fontSize:12, fontFamily:"'Cinzel',serif", outline:'none', flexShrink:0 }} />
                              <span className="page-nav-total" style={{ fontSize:7.5, color:'var(--text3)', flexShrink:0 }}>/ 60</span>
                              {/* Hizb loop button */}
                              {(() => {
                                const localHizbAyats = ayats.filter(a => getAyatHizb(a) === curHizb);
                                const firstIdx  = localHizbAyats.length ? ayats.indexOf(localHizbAyats[0]) : -1;
                                const lastIdx   = localHizbAyats.length ? ayats.indexOf(localHizbAyats[localHizbAyats.length-1]) : -1;
                                const isHizbLoop = loopActive && loopStart === firstIdx && loopEnd === lastIdx;
                                const toggleHizbLoop = () => {
                                  if (isHizbLoop) {
                                    setLoopActive(false);
                                  } else {
                                    if (firstIdx < 0) return;
                                    setLoopStart(firstIdx); setLoopEnd(lastIdx);
                                    setLoopStartInput(localHizbAyats[0].numberInSurah);
                                    setLoopEndInput(localHizbAyats[localHizbAyats.length-1].numberInSurah);
                                    setLoopActive(true); setLoopCount(0);
                                    playMainAyat(firstIdx);
                                    setIsMainPlaying(true);
                                    playWhenReady();
                                  }
                                };
                                return (
                                  <button onClick={toggleHizbLoop} title={isHizbLoop ? 'Arrêter boucle hizb' : 'Lire hizb en boucle'}
                                    className="page-nav-loop-btn"
                                    style={{ fontSize:11, padding:'2px 5px', borderRadius:5, cursor:'pointer', lineHeight:1, flexShrink:0,
                                      background: isHizbLoop ? 'rgba(255,209,102,.2)' : 'transparent',
                                      border: `1px solid ${isHizbLoop ? '#ffd166' : 'rgba(255,255,255,.15)'}`,
                                      color: isHizbLoop ? '#ffd166' : 'var(--text3)', transition:'all .2s' }}>
                                    {isHizbLoop ? '⏹' : '🔁'}
                                  </button>
                                );
                              })()}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavMeta" inline={true}>
                            <div className="page-nav-meta-group">
                              {/* Hizb Mastery Badge */}
                              <span
                                title={`Maîtrise du Hizb ${curHizb} : ${hizbMastery.masteryPct}% (${hizbMastery.learnedCount}/${hizbMastery.totalCount} versets appris)`}
                                className="page-nav-badge"
                                style={{
                                  fontSize:7.5, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,255,255,.04)',
                                  border:`1px solid ${masteryColor(hizbMastery.masteryPct)}`,
                                  color:masteryColor(hizbMastery.masteryPct),
                                  fontFamily:"'Cinzel',serif", fontWeight:700,
                                  display:'inline-flex', alignItems:'center', gap:3, flexShrink:0, whiteSpace:'nowrap',
                                }}
                              >
                                <span>MAÎTRISE {hizbMastery.masteryPct}%</span>
                                <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>({hizbMastery.learnedCount}/{hizbMastery.totalCount})</span>
                                {hizbMastery.isFullyLearned && <span>✓</span>}
                              </span>
                              {isMultiSurah && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,209,102,.16)', border:'1px solid rgba(255,209,102,.5)',
                                  color:'#ffd166', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  ⇄ {hizbSegments.length} S.
                                </span>
                              )}
                              {curHizbPages && (
                                <span
                                  className="page-nav-badge"
                                  title={`Hizb ${curHizb} : ${curHizbPages.pageLabel} (${curHizbPages.totalPages} pages dans le Mushaf)${currentAyatPage ? ` · Verset actuel à la page ${currentAyatPage}` : ''}`}
                                  style={{
                                    fontSize:7.5, letterSpacing:0.8, padding:'2px 7px', borderRadius:10,
                                    background:'rgba(200,120,255,.14)', border:'1px solid rgba(200,120,255,.45)',
                                    color:'#c878ff', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap',
                                    display:'inline-flex', alignItems:'center', gap:4
                                  }}>
                                  <span>📖 {curHizbPages.pageShort}</span>
                                  {currentAyatPage && (
                                    <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>
                                      (p.{currentAyatPage})
                                    </span>
                                  )}
                                </span>
                              )}
                              {curHizbJuz != null && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(86,212,188,.12)', border:'1px solid rgba(86,212,188,.4)',
                                  color:'#56d4bc', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  J.{curHizbJuz}
                                </span>
                              )}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={false} showRemove={false}>
                            <div className="page-nav-group-right">
                              <button onClick={() => goToHizb(curHizb + 1)} disabled={curHizb >= 60}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curHizb < 60 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curHizb < 60 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>
                                {curHizb < 60 ? curHizb + 1 : ''} →</button>
                              <button onClick={() => goToHizb(surahHizbs[surahHizbs.length-1] ?? 60)} disabled={curHizb >= 60}
                                title="Dernier Hizb de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curHizb < 60 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curHizb < 60 ? 'pointer' : 'default', lineHeight:1 }}>⏭</button>
                            </div>
                          </EditableUiSlot>
                        </div>
                        <EditableUiSlot elementId="hizbJourneyNavigator" inline={false}>
                        <div
                          className="hizb-page-step-navigator"
                          role="navigation"
                          aria-label="Navigation dans le Hizb par page ou quart"
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexWrap: "wrap",
                            gap: 7,
                            padding: "7px 10px",
                            borderBottom: "1px solid var(--border)",
                            background: "rgba(255,255,255,.018)",
                          }}
                        >
                          <EditableUiSlot elementId="hizbJourneyUnitToggle" inline={true}>
                          <span style={{ fontSize: 7.5, letterSpacing: 1, color: "var(--text3)", fontFamily: "'Cinzel',serif", fontWeight: 700 }}>PARCOURS :</span>
                          <div style={{ display: "inline-flex", gap: 3, padding: 2, borderRadius: 7, background: "var(--surface3)", border: "1px solid var(--border)" }}>
                            <button type="button" aria-pressed={hizbNavigatorUnit === "page"} onClick={() => setHizbNavigatorUnit("page")}
                              style={{ border: "1px solid " + (hizbNavigatorUnit === "page" ? "#c878ff" : "transparent"), borderRadius: 5, padding: "4px 8px", background: hizbNavigatorUnit === "page" ? "rgba(200,120,255,.16)" : "transparent", color: hizbNavigatorUnit === "page" ? "#d9a8ff" : "var(--text3)", fontSize: 8, fontWeight: 700, cursor: "pointer" }}>PAGE</button>
                            <button type="button" aria-pressed={hizbNavigatorUnit === "quarter"} onClick={() => setHizbNavigatorUnit("quarter")}
                              style={{ border: "1px solid " + (hizbNavigatorUnit === "quarter" ? "#ffd166" : "transparent"), borderRadius: 5, padding: "4px 8px", background: hizbNavigatorUnit === "quarter" ? "rgba(255,209,102,.14)" : "transparent", color: hizbNavigatorUnit === "quarter" ? "#ffd166" : "var(--text3)", fontSize: 8, fontWeight: 700, cursor: "pointer" }}>¼ HIZB</button>
                          </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="hizbJourneyStepSelector" inline={true}>
                          <select
                            id="hizb-page-quarter-select"
                            aria-label={hizbNavigatorUnit === "page" ? "Choisir une page du Hizb" : "Choisir un quart de Hizb"}
                            value={currentHizbStepValue != null && hizbStepValues.includes(Number(currentHizbStepValue)) ? String(currentHizbStepValue) : ""}
                            onChange={e => goToHizbStepValue(e.target.value)}
                            style={{
                              minWidth: 105,
                              maxWidth: 150,
                              padding: "5px 7px",
                              borderRadius: 6,
                              border: "1px solid " + (hizbNavigatorUnit === "page" ? "rgba(200,120,255,.55)" : "rgba(255,209,102,.55)"),
                              background: "var(--surface3)",
                              color: "var(--text)",
                              fontSize: 9,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {hizbStepValues.map((value, index) => {
                              const label = hizbNavigatorUnit === "page"
                                ? `Page ${value}`
                                : (() => {
                                    const meta = getQuarterFractionMeta(value);
                                    return meta ? `Quart ${meta.quarterInHizb}/4 · H.${meta.hizb}` : `Quart ${index + 1}`;
                                  })();
                              return <option key={value} value={String(value)}>{label}</option>;
                            })}
                          </select>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="hizbJourneyStepControls" inline={true}>
                          <div
                            className="hizb-step-controls"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 5,
                              flex: "0 0 auto",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <button type="button" className="page-nav-btn" onClick={() => goToHizbStep(-1)} disabled={hizbStepIndex <= 0}
                              aria-label={hizbNavigatorUnit === "page" ? "Page précédente du Hizb" : "Quart de Hizb précédent"}
                              title={hizbNavigatorUnit === "page" ? "Page précédente dans ce Hizb" : "Quart précédent dans ce Hizb"}
                              style={{ border: "1px solid var(--border2)", borderRadius: 6, background: "transparent", color: hizbStepIndex > 0 ? "var(--text2)" : "var(--text3)", padding: "4px 9px", cursor: hizbStepIndex > 0 ? "pointer" : "default", fontSize: 11 }}>←</button>
                            <strong aria-live="polite" style={{ minWidth: 105, textAlign: "center", color: hizbNavigatorUnit === "page" ? "#d9a8ff" : "#ffd166", fontSize: 9, letterSpacing: .3 }}>
                              {hizbNavigatorUnit === "page"
                                ? `PAGE ${currentHizbStepValue || "—"} · ${hizbStepIndex + 1}/${hizbStepValues.length}`
                                : (() => {
                                    const meta = getQuarterFractionMeta(currentHizbStepValue);
                                    return meta ? `QUART ${meta.quarterInHizb}/4 · ${hizbStepIndex + 1}/${hizbStepValues.length}` : "QUART —";
                                  })()}
                            </strong>
                            <button type="button" className="page-nav-btn" onClick={() => goToHizbStep(1)}
                              disabled={hizbStepIndex < 0 || hizbStepIndex >= hizbStepValues.length - 1}
                              aria-label={hizbNavigatorUnit === "page" ? "Page suivante du Hizb" : "Quart de Hizb suivant"}
                              title={hizbNavigatorUnit === "page" ? "Page suivante dans ce Hizb" : "Quart suivant dans ce Hizb"}
                              style={{ border: "1px solid var(--border2)", borderRadius: 6, background: "transparent", color: hizbStepIndex < hizbStepValues.length - 1 ? "var(--text2)" : "var(--text3)", padding: "4px 9px", cursor: hizbStepIndex < hizbStepValues.length - 1 ? "pointer" : "default", fontSize: 11 }}>→</button>
                          </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="hizbJourneyHint" inline={true}>
                          <span style={{ fontSize: 7, color: "var(--text3)" }}>{hizbNavigatorUnit === "page" ? "Défilement page par page" : "Défilement quart par quart"}</span>
                          </EditableUiSlot>
                        </div>
                        </EditableUiSlot>
                        <EditableUiSlot elementId="hizbJourneyProgress" inline={false}>
                        <div
                          className="hizb-journey-progress"
                          style={{
                            padding: "1px 12px 8px",
                            background: "rgba(255,255,255,.018)",
                            borderBottom: "1px solid var(--border)",
                          }}
                        >
                          <div style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            marginBottom: 5,
                            fontSize: 7,
                            letterSpacing: .65,
                            fontFamily: "'Cinzel',serif",
                            color: "var(--text3)",
                          }}>
                            <span>PROGRESSION DU HIZB {curHizb}</span>
                            <span style={{ color: hizbNavigatorUnit === "page" ? "#d9a8ff" : "#ffd166", fontWeight: 700, whiteSpace: "nowrap" }}>
                              {Math.round(journeyProgressPercent)}% · {currentHizbAyatIndex >= 0 ? currentHizbAyatIndex + 1 : "—"}/{hizbAyats.length} versets
                            </span>
                          </div>
                          <div
                            role="progressbar"
                            aria-label={`Progression du Hizb ${curHizb} en ${hizbNavigatorUnit === "page" ? "pages" : "quarts de Hizb"}`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(journeyProgressPercent)}
                            aria-valuetext={`${Math.round(journeyProgressPercent)}% du parcours, ${hizbNavigatorUnit === "page" ? "page" : "quart"} ${hizbStepIndex + 1} sur ${hizbStepValues.length}`}
                            style={{
                              position: "relative",
                              height: 6,
                              width: "100%",
                              overflow: "hidden",
                              borderRadius: 999,
                              background: "rgba(255,255,255,.09)",
                              boxShadow: "inset 0 1px 2px rgba(0,0,0,.22)",
                            }}
                          >
                            <div style={{
                              position: "absolute",
                              inset: "0 auto 0 0",
                              width: `${journeyProgressPercent}%`,
                              borderRadius: 999,
                              background: hizbNavigatorUnit === "page"
                                ? "linear-gradient(90deg, #8652b8, #d9a8ff)"
                                : "linear-gradient(90deg, #a87920, #ffd166)",
                              boxShadow: hizbNavigatorUnit === "page"
                                ? "0 0 8px rgba(200,120,255,.38)"
                                : "0 0 8px rgba(255,209,102,.34)",
                              transition: "width .22s ease-out",
                            }} />
                            {hizbStepValues.slice(1).map((value, index) => (
                              <span
                                key={value}
                                aria-hidden="true"
                                style={{
                                  position: "absolute",
                                  zIndex: 1,
                                  left: `${((index + 1) / hizbStepValues.length) * 100}%`,
                                  top: 0,
                                  bottom: 0,
                                  width: 1,
                                  background: "rgba(18,18,24,.55)",
                                }}
                              />
                            ))}
                          </div>
                        </div>
                        </EditableUiSlot>
                        {/* Cross-Surah quick navigation strip when Hizb spans multiple Surahs */}
                        <EditableUiSlot elementId="partNavCrossStrip" condition={isMultiSurah} inline={false}>
                          <div className="hizb-cross-nav-strip" role="navigation" aria-label="Sourates du Hizb">
                            <span style={{ fontSize:7.5, letterSpacing:1.2, color:'#ffd166', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0 }}>
                              ۞ SOURATES DU HIZB {curHizb} :
                            </span>
                            {hizbSegments.map(seg => {
                              const isCurrentSurah = seg.surahNum === selectedSurah.number;
                              const segAyats = hizbAyats.filter(a => (a.surahNumber ?? a.surah?.number ?? selectedSurah.number) === seg.surahNum);
                              const segMastery = computeDisplayedPartMastery(segAyats, learnData, seg.surahNum);
                              const segStartPage = segAyats[0]?.page;
                              const segEndPage = segAyats[segAyats.length - 1]?.page;
                              const segPageLabel = (segStartPage && segEndPage)
                                ? (segStartPage === segEndPage ? `p.${segStartPage}` : `p.${segStartPage}–${segEndPage}`)
                                : null;
                              return (
                                <button
                                  key={seg.surahNum}
                                  type="button"
                                  className={`hizb-cross-nav-chip${isCurrentSurah ? ' active' : ''}`}
                                  onClick={() => {
                                    const refKey = `${seg.surahNum}:${seg.fromAyah}`;
                                    const el = ayatRefs.current[refKey] || (isCurrentSurah ? ayatRefs.current[seg.fromAyah] : null);
                                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                  }}
                                  title={`Défiler vers S.${seg.surahNum} ${seg.surahEn} (v.${seg.fromAyah}–${seg.toAyah})${segPageLabel ? ` · ${segPageLabel}` : ''} · Maîtrise : ${segMastery.masteryPct}%`}
                                >
                                  <span>S.{seg.surahNum} {seg.surahEn}</span>
                                  <span style={{ opacity: 0.75 }}>v.{seg.fromAyah}–{seg.toAyah}</span>
                                  {segPageLabel && (
                                    <span style={{ fontSize: 7, color: '#c878ff', fontWeight: 600, opacity: 0.9 }}>
                                      📖 {segPageLabel}
                                    </span>
                                  )}
                                  <span style={{ color: masteryColor(segMastery.masteryPct), fontWeight: 700 }}>{segMastery.masteryPct}%</span>
                                  <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:11, color:'var(--gold)' }}>{seg.surahAr}</span>
                                </button>
                              );
                            })}
                            {loadingCrossHizb && (
                              <span style={{ fontSize:7.5, letterSpacing:1, color:'var(--teal2)', fontFamily:"'Cinzel',serif", flexShrink:0 }}>
                                ⟳ CHARGEMENT DES AUTRES SOURATES...
                              </span>
                            )}
                          </div>
                        </EditableUiSlot>
                        <div style={{ width:'100%', height:2, background:'rgba(255,255,255,.04)' }}>
                          <div style={{ height:'100%', width:`${hizbMastery.masteryPct}%`, background:masteryColor(hizbMastery.masteryPct), transition:'width .35s ease' }} />
                        </div>
                      </div>
                    </EditableUiSlot>
                  );
                })()}

                {/* ── Quarter-of-Hizb (Quart de Hizb 1..240) mode navigator bar ── */}
                {quarterHizbMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {
                  const surahQuarters = [...new Set(ayats.map(a => getAyatQuarterHizb(a)).filter(Boolean))].sort((a,b)=>a-b);
                  const curQuarter = resolvedActiveQuarterHizb ?? surahQuarters[0] ?? 1;
                  const quarterMeta = getQuarterFractionMeta(curQuarter);
                  const quarterBounds = getQuarterHizbBounds(curQuarter);
                  const quarterSegments = getQuarterHizbSegments(curQuarter);
                  const isMultiSurah = quarterSegments.length > 1;
                  const quarterAyats = currentQuarterCrossAyats.length > 0
                    ? currentQuarterCrossAyats
                    : ayats.filter(a => getAyatQuarterHizb(a) === curQuarter);
                  const curQuarterJuz = quarterBounds?.juz ?? quarterAyats[0]?.juz ?? Math.ceil(curQuarter / 8);
                  const quarterMastery = computeDisplayedPartMastery(quarterAyats, learnData, selectedSurah.number);
                  const currentAyatPage = ayats[mainAyatIdx]?.page ?? quarterAyats[0]?.page;
                  const goToQuarter = (targetQ) => {
                    const clamped = clampQuarterHizbNumber(targetQ);
                    if (!clamped) return;
                    setCrossPlayingAyat(null);
                    const bounds = getQuarterHizbBounds(clamped);
                    const surahsInQ = bounds ? getSurahsForQuarterHizb(clamped) : [];

                    if (selectedSurah && !surahsInQ.includes(selectedSurah.number) && bounds?.startSurah) {
                      const targetSurahObj = surahs.find(s => s.number === bounds.startSurah);
                      if (targetSurahObj) {
                        preserveQuarterHizbRef.current = clamped;
                        setActiveQuarterHizbCoran(clamped);
                        setSelectedSurah(targetSurahObj);
                        return;
                      }
                    }

                    setActiveQuarterHizbCoran(clamped);
                    if (ayats && ayats.length > 0) {
                      const firstAyatInSurah = ayats.find(a => getAyatQuarterHizb(a) === clamped);
                      if (firstAyatInSurah) {
                        const idx = ayats.indexOf(firstAyatInSurah);
                        if (idx >= 0) {
                          setMainAyatIdx(idx);
                          prevMainAyatIdxRef.current = idx;
                        }
                        requestAnimationFrame(() => {
                          requestAnimationFrame(() => {
                            ayatRefs.current[firstAyatInSurah.numberInSurah]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          });
                        });
                      }
                    }
                  };
                  return (
                    <EditableUiSlot elementId="partNavigatorBar" inline={false} className="ui-edit-header-container">
                      <div style={{ position:'sticky', top:0, zIndex:10, background:'var(--surface2)', borderBottom:'1px solid var(--border)' }}>
                        <div className="part-navigator-bar">
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={true} showRemove={true}>
                            <div className="page-nav-group-left">
                              <button onClick={() => goToQuarter(surahQuarters[0] ?? 1)} disabled={curQuarter <= 1}
                                title="Premier Quart de Hizb de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curQuarter > 1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curQuarter > 1 ? 'pointer' : 'default', lineHeight:1 }}>⏮</button>
                              <button onClick={() => goToQuarter(curQuarter - 1)} disabled={curQuarter <= 1}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curQuarter > 1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curQuarter > 1 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>← {curQuarter > 1 ? curQuarter - 1 : ''}</button>
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavSelector" inline={true}>
                            <div className="page-nav-group-center">
                              <span className="page-nav-label" style={{ fontSize:7, letterSpacing:1.5, color:'#38bdf8', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0 }}>QUART</span>
                              <input type="number" min={1} max={240} value={curQuarter ?? ''}
                                onChange={e => { const v=parseInt(e.target.value, 10); if(v >= 1 && v <= 240) goToQuarter(v); }}
                                className="page-nav-input"
                                style={{ width:44, textAlign:'center', background:'var(--surface3)',
                                  border:'1px solid #38bdf8', borderRadius:5, padding:'2px 4px',
                                  color:'#38bdf8', fontSize:12, fontFamily:"'Cinzel',serif", outline:'none', flexShrink:0 }} />
                              <span className="page-nav-total" style={{ fontSize:7.5, color:'var(--text3)', flexShrink:0 }}>/ 240</span>
                              {/* Quarter loop button */}
                              {(() => {
                                const localQuarterAyats = ayats.filter(a => getAyatQuarterHizb(a) === curQuarter);
                                const firstIdx  = localQuarterAyats.length ? ayats.indexOf(localQuarterAyats[0]) : -1;
                                const lastIdx   = localQuarterAyats.length ? ayats.indexOf(localQuarterAyats[localQuarterAyats.length-1]) : -1;
                                const isQuarterLoop = loopActive && loopStart === firstIdx && loopEnd === lastIdx;
                                const toggleQuarterLoop = () => {
                                  if (isQuarterLoop) {
                                    setLoopActive(false);
                                  } else {
                                    if (firstIdx < 0) return;
                                    setLoopStart(firstIdx); setLoopEnd(lastIdx);
                                    setLoopStartInput(localQuarterAyats[0].numberInSurah);
                                    setLoopEndInput(localQuarterAyats[localQuarterAyats.length-1].numberInSurah);
                                    setLoopActive(true); setLoopCount(0);
                                    playMainAyat(firstIdx);
                                    setIsMainPlaying(true);
                                    playWhenReady();
                                  }
                                };
                                return (
                                  <button onClick={toggleQuarterLoop} title={isQuarterLoop ? 'Arrêter boucle quart de hizb' : 'Lire ce quart en boucle'}
                                    className="page-nav-loop-btn"
                                    style={{ fontSize:11, padding:'2px 5px', borderRadius:5, cursor:'pointer', lineHeight:1, flexShrink:0,
                                      background: isQuarterLoop ? 'rgba(56,189,248,.22)' : 'transparent',
                                      border: `1px solid ${isQuarterLoop ? '#38bdf8' : 'rgba(255,255,255,.15)'}`,
                                      color: isQuarterLoop ? '#38bdf8' : 'var(--text3)', transition:'all .2s' }}>
                                    {isQuarterLoop ? '⏹' : '🔁'}
                                  </button>
                                );
                              })()}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavMeta" inline={true}>
                            <div className="page-nav-meta-group">
                              {quarterMeta && (
                                <span
                                  title={`${quarterMeta.fullLabel} · ${quarterMeta.arabicLabel}`}
                                  className="page-nav-badge"
                                  style={{ fontSize:7.5, letterSpacing:0.7, padding:'2px 7px', borderRadius:10,
                                    background:'rgba(56,189,248,.14)', border:'1px solid rgba(56,189,248,.48)',
                                    color:'#7dd3fc', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  H.{quarterMeta.hizb} · {quarterMeta.symbol} · {quarterMeta.frenchLabel}
                                </span>
                              )}
                              {/* Quarter Mastery Badge */}
                              <span
                                title={`Maîtrise du Quart ${curQuarter} : ${quarterMastery.masteryPct}% (${quarterMastery.learnedCount}/${quarterMastery.totalCount} versets appris)`}
                                className="page-nav-badge"
                                style={{
                                  fontSize:7.5, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,255,255,.04)',
                                  border:`1px solid ${masteryColor(quarterMastery.masteryPct)}`,
                                  color:masteryColor(quarterMastery.masteryPct),
                                  fontFamily:"'Cinzel',serif", fontWeight:700,
                                  display:'inline-flex', alignItems:'center', gap:3, flexShrink:0, whiteSpace:'nowrap',
                                }}
                              >
                                <span>MAÎTRISE {quarterMastery.masteryPct}%</span>
                                <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>({quarterMastery.learnedCount}/{quarterMastery.totalCount})</span>
                                {quarterMastery.isFullyLearned && <span>✓</span>}
                              </span>
                              {isMultiSurah && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                    background:'rgba(56,189,248,.16)', border:'1px solid rgba(56,189,248,.5)',
                                    color:'#38bdf8', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  ⇄ {quarterSegments.length} S.
                                </span>
                              )}
                              {quarterBounds && (
                                <span
                                  className="page-nav-badge"
                                  title={`Quart ${curQuarter} : ${quarterBounds.pageLabel} (${quarterBounds.totalPages} page${quarterBounds.totalPages > 1 ? 's' : ''} dans le Mushaf)${currentAyatPage ? ` · Verset actuel à la page ${currentAyatPage}` : ''}`}
                                  style={{
                                    fontSize:7.5, letterSpacing:0.8, padding:'2px 7px', borderRadius:10,
                                    background:'rgba(200,120,255,.14)', border:'1px solid rgba(200,120,255,.45)',
                                    color:'#c878ff', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap',
                                    display:'inline-flex', alignItems:'center', gap:4
                                  }}>
                                  <span>📖 {quarterBounds.pageShort}</span>
                                  {currentAyatPage && (
                                    <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>
                                      (p.{currentAyatPage})
                                    </span>
                                  )}
                                </span>
                              )}
                              {curQuarterJuz != null && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                    background:'rgba(86,212,188,.12)', border:'1px solid rgba(86,212,188,.4)',
                                    color:'#56d4bc', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  J.{curQuarterJuz}
                                </span>
                              )}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={false} showRemove={false}>
                            <div className="page-nav-group-right">
                              <button onClick={() => goToQuarter(curQuarter + 1)} disabled={curQuarter >= 240}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curQuarter < 240 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curQuarter < 240 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>
                                {curQuarter < 240 ? curQuarter + 1 : ''} →</button>
                              <button onClick={() => goToQuarter(surahQuarters[surahQuarters.length-1] ?? 240)} disabled={curQuarter >= 240}
                                title="Dernier Quart de Hizb de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: curQuarter < 240 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: curQuarter < 240 ? 'pointer' : 'default', lineHeight:1 }}>⏭</button>
                            </div>
                          </EditableUiSlot>
                        </div>
                        <EditableUiSlot elementId="partNavCrossStrip" condition={isMultiSurah} inline={false}>
                          <div className="hizb-cross-nav-strip" role="navigation" aria-label="Sourates du Quart de Hizb">
                            <span style={{ fontSize:7.5, letterSpacing:1.2, color:'#38bdf8', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0 }}>
                              ◔ SOURATES DU QUART {curQuarter} ({quarterMeta?.shortLabel}) :
                            </span>
                            {quarterSegments.map(seg => {
                              const isCurrentSurah = seg.surahNum === selectedSurah.number;
                              const segAyats = quarterAyats.filter(a => (a.surahNumber ?? a.surah?.number ?? selectedSurah.number) === seg.surahNum);
                              const segMastery = computeDisplayedPartMastery(segAyats, learnData, seg.surahNum);
                              const segStartPage = segAyats[0]?.page;
                              const segEndPage = segAyats[segAyats.length - 1]?.page;
                              const segPageLabel = (segStartPage && segEndPage)
                                ? (segStartPage === segEndPage ? `p.${segStartPage}` : `p.${segStartPage}–${segEndPage}`)
                                : null;
                              return (
                                <button
                                  key={seg.surahNum}
                                  type="button"
                                  className={`hizb-cross-nav-chip${isCurrentSurah ? ' active' : ''}`}
                                  onClick={() => {
                                    const refKey = `${seg.surahNum}:${seg.fromAyah}`;
                                    const el = ayatRefs.current[refKey] || (isCurrentSurah ? ayatRefs.current[seg.fromAyah] : null);
                                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                  }}
                                  title={`Défiler vers S.${seg.surahNum} ${seg.surahEn} (v.${seg.fromAyah}–${seg.toAyah})${segPageLabel ? ` · ${segPageLabel}` : ''} · Maîtrise : ${segMastery.masteryPct}%`}
                                >
                                  <span>S.{seg.surahNum} {seg.surahEn}</span>
                                  <span style={{ opacity: 0.75 }}>v.{seg.fromAyah}–{seg.toAyah}</span>
                                  {segPageLabel && (
                                    <span style={{ fontSize: 7, color: '#c878ff', fontWeight: 600, opacity: 0.9 }}>
                                      📖 {segPageLabel}
                                    </span>
                                  )}
                                  <span style={{ color: masteryColor(segMastery.masteryPct), fontWeight: 700 }}>{segMastery.masteryPct}%</span>
                                  <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:11, color:'var(--gold)' }}>{seg.surahAr}</span>
                                </button>
                              );
                            })}
                            {loadingCrossHizb && (
                              <span style={{ fontSize:7.5, letterSpacing:1, color:'var(--teal2)', fontFamily:"'Cinzel',serif", flexShrink:0 }}>
                                ⟳ CHARGEMENT DES AUTRES SOURATES...
                              </span>
                            )}
                          </div>
                        </EditableUiSlot>
                        <div style={{ width:'100%', height:2, background:'rgba(255,255,255,.04)' }}>
                          <div style={{ height:'100%', width:`${quarterMastery.masteryPct}%`, background:masteryColor(quarterMastery.masteryPct), transition:'width .35s ease' }} />
                        </div>
                      </div>
                    </EditableUiSlot>
                  );
                })()}

                {/* ── Juz mode navigator bar ── */}
                {juzMode && settledSurahNum === selectedSurah.number && ayats && ayats.length > 0 && (() => {
                  const juzs = [...new Set(ayats.map(a => getAyatJuz(a)).filter(Boolean))].sort((a,b)=>a-b);
                  const curJuz = activeJuzCoran ?? getAyatJuz(ayats[mainAyatIdx]) ?? juzs[0];
                  const idx = juzs.indexOf(curJuz);
                  const juzAyats = ayats.filter(a => getAyatJuz(a) === curJuz);
                  const curJuzPage = juzAyats[0]?.page;
                  const curJuzHizb = getAyatHizb(juzAyats[0]);
                  const juzMastery = computeDisplayedPartMastery(juzAyats, learnData, selectedSurah.number);
                  return (
                    <EditableUiSlot elementId="partNavigatorBar" inline={false} className="ui-edit-header-container">
                      <div style={{ position:'sticky', top:0, zIndex:10, background:'var(--surface2)', borderBottom:'1px solid var(--border)' }}>
                        <div className="part-navigator-bar">
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={true} showRemove={true}>
                            <div className="page-nav-group-left">
                              <button onClick={() => setActiveJuzCoran(juzs[0])} disabled={idx<=0}
                                title="Premier Juz de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx>0 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx>0 ? 'pointer' : 'default', lineHeight:1 }}>⏮</button>
                              <button onClick={() => setActiveJuzCoran(juzs[idx-1])} disabled={idx<=0}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx>0 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx>0 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>← {idx>0 ? juzs[idx-1] : ''}</button>
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavSelector" inline={true}>
                            <div className="page-nav-group-center">
                              <span className="page-nav-label" style={{ fontSize:7, letterSpacing:1.5, color:'var(--text3)', fontFamily:"'Cinzel',serif", flexShrink:0 }}>JUZ</span>
                              <input type="number" value={curJuz ?? ''}
                                onChange={e => { const v=parseInt(e.target.value); if(juzs.includes(v)) setActiveJuzCoran(v); }}
                                className="page-nav-input"
                                style={{ width:40, textAlign:'center', background:'var(--surface3)',
                                  border:'1px solid #56d4bc', borderRadius:5, padding:'2px 4px',
                                  color:'#56d4bc', fontSize:12, fontFamily:"'Cinzel',serif", outline:'none', flexShrink:0 }} />
                              <span className="page-nav-total" style={{ fontSize:7.5, color:'var(--text3)', flexShrink:0 }}>/ {juzs[juzs.length-1]}</span>
                              {/* Juz loop button */}
                              {(() => {
                                const firstIdx  = juzAyats.length ? ayats.indexOf(juzAyats[0]) : -1;
                                const lastIdx   = juzAyats.length ? ayats.indexOf(juzAyats[juzAyats.length-1]) : -1;
                                const isJuzLoop = loopActive && loopStart === firstIdx && loopEnd === lastIdx;
                                const toggleJuzLoop = () => {
                                  if (isJuzLoop) {
                                    setLoopActive(false);
                                  } else {
                                    if (firstIdx < 0) return;
                                    setLoopStart(firstIdx); setLoopEnd(lastIdx);
                                    setLoopStartInput(juzAyats[0].numberInSurah);
                                    setLoopEndInput(juzAyats[juzAyats.length-1].numberInSurah);
                                    setLoopActive(true); setLoopCount(0);
                                    playMainAyat(firstIdx);
                                    setIsMainPlaying(true);
                                    playWhenReady();
                                  }
                                };
                                return (
                                  <button onClick={toggleJuzLoop} title={isJuzLoop ? 'Arrêter boucle juz' : 'Lire juz en boucle'}
                                    className="page-nav-loop-btn"
                                    style={{ fontSize:11, padding:'2px 5px', borderRadius:5, cursor:'pointer', lineHeight:1, flexShrink:0,
                                      background: isJuzLoop ? 'rgba(86,212,188,.2)' : 'transparent',
                                      border: `1px solid ${isJuzLoop ? '#56d4bc' : 'rgba(255,255,255,.15)'}`,
                                      color: isJuzLoop ? '#56d4bc' : 'var(--text3)', transition:'all .2s' }}>
                                    {isJuzLoop ? '⏹' : '🔁'}
                                  </button>
                                );
                              })()}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavMeta" inline={true}>
                            <div className="page-nav-meta-group">
                              {/* Juz Mastery Badge */}
                              <span
                                title={`Maîtrise du Juz ${curJuz} : ${juzMastery.masteryPct}% (${juzMastery.learnedCount}/${juzMastery.totalCount} versets appris)`}
                                className="page-nav-badge"
                                style={{
                                  fontSize:7.5, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,255,255,.04)',
                                  border:`1px solid ${masteryColor(juzMastery.masteryPct)}`,
                                  color:masteryColor(juzMastery.masteryPct),
                                  fontFamily:"'Cinzel',serif", fontWeight:700,
                                  display:'inline-flex', alignItems:'center', gap:3, flexShrink:0, whiteSpace:'nowrap',
                                }}
                              >
                                <span>MAÎTRISE {juzMastery.masteryPct}%</span>
                                <span className="page-nav-badge-sub" style={{ opacity:0.75, fontSize:6.5 }}>({juzMastery.learnedCount}/{juzMastery.totalCount})</span>
                                {juzMastery.isFullyLearned && <span>✓</span>}
                              </span>
                              {curJuzHizb != null && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(255,209,102,.12)', border:'1px solid rgba(255,209,102,.4)',
                                  color:'#ffd166', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  H.{curJuzHizb}
                                </span>
                              )}
                              {curJuzPage != null && (
                                <span
                                  className="page-nav-badge"
                                  style={{ fontSize:7, letterSpacing:0.8, padding:'2px 6px', borderRadius:10,
                                  background:'rgba(200,120,255,.12)', border:'1px solid rgba(200,120,255,.4)',
                                  color:'#c878ff', fontFamily:"'Cinzel',serif", fontWeight:700, flexShrink:0, whiteSpace:'nowrap' }}>
                                  P.{curJuzPage}
                                </span>
                              )}
                            </div>
                          </EditableUiSlot>
                          <EditableUiSlot elementId="partNavArrows" inline={true} showPlaceholder={false} showRemove={false}>
                            <div className="page-nav-group-right">
                              <button onClick={() => setActiveJuzCoran(juzs[idx+1])} disabled={idx>=juzs.length-1}
                                className="page-nav-btn"
                                style={{ fontSize:8, letterSpacing:0.8, padding:'3px 7px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx<juzs.length-1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx<juzs.length-1 ? 'pointer' : 'default', whiteSpace:'nowrap' }}>
                                {idx<juzs.length-1 ? juzs[idx+1] : ''} →</button>
                              <button onClick={() => setActiveJuzCoran(juzs[juzs.length-1])} disabled={idx>=juzs.length-1}
                                title="Dernier Juz de la sourate"
                                className="page-nav-btn"
                                style={{ fontSize:10, padding:'3px 6px', fontFamily:"'Cinzel',serif",
                                  background:'transparent', border:'1px solid var(--border2)',
                                  color: idx<juzs.length-1 ? 'var(--text2)' : 'var(--text3)', borderRadius:5,
                                  cursor: idx<juzs.length-1 ? 'pointer' : 'default', lineHeight:1 }}>⏭</button>
                            </div>
                          </EditableUiSlot>
                        </div>
                        <div style={{ width:'100%', height:2, background:'rgba(255,255,255,.04)' }}>
                          <div style={{ height:'100%', width:`${juzMastery.masteryPct}%`, background:masteryColor(juzMastery.masteryPct), transition:'width .35s ease' }} />
                        </div>
                      </div>
                    </EditableUiSlot>
                  );
                })()}

                <SwipeActionIndicator
                  preview={swipePreview}
                  onCancel={handleCancelActiveSwipe}
                />

                {swipeHudPresence.shouldRender && lastSwipeHudRef.current && (() => {
                  const activeHud = swipeHud || lastSwipeHudRef.current;
                  return (
                  <div
                    className={`swipe-hud-toast${swipeHudPresence.isClosing ? " is-closing" : ""}${swipeHudPresence.effectiveAnim ? "" : " no-anim"}`}
                    role="status"
                    aria-live="polite"
                    aria-hidden={swipeHudPresence.isClosing || undefined}
                  >
                    <div style={{ fontSize: 26, lineHeight: 1 }}>
                      {activeHud.direction === "zoom-in" || activeHud.direction === "zoom-out"
                        ? "🔍"
                        : activeHud.direction === "left"
                        ? "➡️"
                        : "⬅️"}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 16, color: "var(--gold)", letterSpacing: 0.4 }}>{activeHud.title}</div>
                    <div style={{ fontSize: 12.5, color: "var(--text2)", fontWeight: 500 }}>{activeHud.subtitle}</div>
                  </div>
                  );
                })()}

                {/* ── Study Recency Color Legend & Filter Bar ── */}
                {showStudyRecency && studyRecencySummary && selectedSurah && ayats && ayats.length > 0 && !loadingAyats && (() => {
                  const summary = studyRecencySummary;
                  return (
                    <EditableUiSlot elementId="studyRecencyBar" inline={false} animatePresence="vertical">
                      <div className="study-recency-legend-bar" role="region" aria-label="Ancienneté d'étude des versets">
                        <span style={{ fontSize: 7.5, letterSpacing: 1, color: 'var(--text3)', fontFamily: "'Cinzel',serif", fontWeight: 700, flexShrink: 0 }}>
                          🕒 ÉTUDE :
                        </span>
                        <button
                          type="button"
                          className={`study-recency-chip${studyRecencyFilter === 'all' ? ' active' : ''}`}
                          onClick={() => dispatch(uiActions.setStudyRecencyFilter('all'))}
                          style={studyRecencyFilter === 'all' ? { borderColor: 'var(--gold)', background: 'rgba(201,168,76,0.14)', color: 'var(--gold2)' } : undefined}
                          title="Afficher tous les versets"
                        >
                          <span>Tous</span>
                          <span style={{ opacity: 0.78 }}>({summary.total})</span>
                        </button>
                        <button
                          type="button"
                          className={`study-recency-chip${studyRecencyFilter === 'toReview' ? ' active' : ''}`}
                          onClick={() => dispatch(uiActions.setStudyRecencyFilter(studyRecencyFilter === 'toReview' ? 'all' : 'toReview'))}
                          style={studyRecencyFilter === 'toReview' ? { borderColor: '#fbbf24', background: 'rgba(251,191,36,0.16)', color: '#fcd34d' } : undefined}
                          title="Filtrer les versets à rafraîchir (≥ 4 jours ou jamais étudiés)"
                        >
                          <span>À revoir</span>
                          <span style={{ opacity: 0.85 }}>({summary.toReviewCount})</span>
                        </button>
                        {STUDY_RECENCY_TIER_LIST.map((tier) => {
                          const isActive = studyRecencyFilter === tier.id;
                          const count = summary[tier.id] || 0;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              className={`study-recency-chip${isActive ? ' active' : ''}`}
                              onClick={() => dispatch(uiActions.setStudyRecencyFilter(isActive ? 'all' : tier.id))}
                              title={`${tier.label} — cliquer pour filtrer (${count} verset${count > 1 ? 's' : ''})`}
                              style={isActive ? {
                                borderColor: tier.hex,
                                background: tier.rgbaBg,
                                color: tier.textColor,
                              } : undefined}
                            >
                              <span className="study-recency-dot" style={{ background: tier.hex }} />
                              <span>{tier.rangeLabel}</span>
                              <span style={{ opacity: 0.78 }}>({count})</span>
                            </button>
                          );
                        })}
                      </div>
                    </EditableUiSlot>
                  );
                })()}

                {/* ── Inline Live Verse Presentation Bar (updates real verses immediately) ── */}
                {selectedSurah && ayats && ayats.length > 0 && !loadingAyats && (
                  <VersePresentationPicker />
                )}

                <div className="ayat-scroll-shell">
                <div
                  ref={ayatScrollRef}
                  className={`ayat-scroll${!pageMode && !hizbMode && !quarterHizbMode && !juzMode && !masteryFilterActive && !ayatFilterActive && studyRecencyFilter === "all" ? " is-virtualized" : ""}${activeInlineDockState.hasControls ? " has-inline-right-dock" : ""}`}
                  data-has-mastery-col={isElementVisible(uiElementsVisibility, "ayatMastery") && uxMode !== "child" ? "true" : "false"}
                  data-inline-icons-position={inlineIconsPosition}
                  data-verse-presentation={resolvedVersePresentation.id}
                  data-vp-border={resolvedVersePresentation.borderStyle}
                  data-vp-num-shape={resolvedVersePresentation.numberShape}
                  data-vp-selection={resolvedVersePresentation.selectionThemeId}
                  style={{ overflowAnchor: "none", ...versePresentationStyle }}
                  onTouchStart={handleAyatTouchStart}
                  onTouchMove={handleAyatTouchMove}
                  onTouchEnd={handleAyatTouchEnd}
                  onTouchCancel={handleAyatTouchCancel}
                  onWheel={cancelSelectionScrollAnimation}
                  onContextMenu={handleAyatContextMenu}
                  onScroll={handleAyatScroll}
                >
                  <audio
                    ref={el => {
                      partAudioRef.current = el;
                      window.__quranPartAudio = el;
                      if (el) applyAudioPlaybackRate(el, playbackRate);
                    }}
                    style={{ display: "none" }}
                    onLoadedMetadata={(e) => applyAudioPlaybackRate(e.currentTarget, playbackRate)}
                    onPlay={(e) => applyAudioPlaybackRate(e.currentTarget, playbackRate)}
                    onEnded={() => { setTimeout(() => { setPlayingPart(null); setPartCurrentMs(0); stopPartRaf(); }, 250); }}
                  />
                  {loadingAyats
                    ? <div className="loading"><div className="loading-ring" /><span>CHARGEMENT</span></div>
                    : <>{tsVersion > -1 && (playStateVer >= 0) && (loopStateVer >= 0) && (() => {
                      const studyNow   = Date.now();
                      const curPage    = pageMode ? (activePageCoran ?? ayats[mainAyatIdx]?.page) : null;
                      const curQuarter = quarterHizbMode ? resolvedActiveQuarterHizb : null;
                      const curHizb    = hizbMode ? resolvedActiveHizb : null;
                      const curJuz     = juzMode  ? (activeJuzCoran  ?? getAyatJuz(ayats[mainAyatIdx])  ?? getAyatJuz(ayats[0]))  : null;
                      let rawAyats = curPage
                        ? ayats.filter(a => a.page === curPage)
                        : curQuarter
                        ? (currentQuarterCrossAyats.length > 0
                            ? currentQuarterCrossAyats
                            : ayats.filter(a => getAyatQuarterHizb(a) === curQuarter))
                        : curHizb
                        ? (currentHizbCrossAyats.length > 0
                            ? currentHizbCrossAyats
                            : ayats.filter(a => getAyatHizb(a) === curHizb))
                        : curJuz
                        ? ayats.filter(a => getAyatJuz(a) === curJuz)
                        : ayats;

                      const recencyFilterActive = studyRecencyFilter !== "all";
                      const isFilterActive = masteryFilterActive || ayatFilterActive || recencyFilterActive;
                      if (ayatFilterActive && ayatFilterRange) {
                        const [fromA, toA] = ayatFilterRange;
                        rawAyats = rawAyats.filter(a => {
                          const anNum = Number(a.numberInSurah);
                          return anNum >= fromA && anNum <= toA;
                        });
                      }

                      if (masteryFilterActive) {
                        const [minM, maxM] = masteryFilterRange || [0, 100];
                        rawAyats = rawAyats.filter(a => {
                          const snNum = Number(a.surahNumber ?? a.surah?.number ?? selectedSurah?.number ?? 1);
                          const anNum = Number(a.numberInSurah);
                          const ldVal = getLData(snNum, anNum);
                          const m = computeMastery(ldVal, a.text);
                          return m >= minM && m <= maxM;
                        });
                      }

                      if (recencyFilterActive) {
                        rawAyats = rawAyats.filter(a => {
                          const snNum = Number(a.surahNumber ?? a.surah?.number ?? selectedSurah?.number ?? 1);
                          const anNum = Number(a.numberInSurah);
                          const rec = getStudyRecencyInfo(getLData(snNum, anNum), studyNow);
                          return matchesStudyRecencyFilter(rec, studyRecencyFilter);
                        });
                      }

                      const activeRecencyFilterMeta = STUDY_RECENCY_FILTERS.find(f => f.id === studyRecencyFilter);

                      const isVirtualized = !curPage && !curQuarter && !curHizb && !curJuz && !isFilterActive;
                      let visible;
                      if (isVirtualized) {
                        visible = dedupedFullAyats;
                      } else {
                        const seenVisibleKeys = new Set();
                        visible = rawAyats.filter((a) => {
                          if (!a) return false;
                          const sn = a.surahNumber ?? a.surah?.number ?? selectedSurah.number;
                          const k = `${sn}:${a.numberInSurah ?? a.number}`;
                          if (seenVisibleKeys.has(k)) return false;
                          seenVisibleKeys.add(k);
                          return true;
                        });
                      }
                      const virtualStart = isVirtualized
                        ? Math.max(0, Math.min(virtualWindow.startIndex, Math.max(0, visible.length - 1)))
                        : 0;
                      const virtualEnd = isVirtualized
                        ? Math.max(virtualStart, Math.min(visible.length, virtualWindow.endIndex))
                        : visible.length;
                      const renderedVisible = visible.slice(virtualStart, virtualEnd);
                      const virtualTopSpacerHeight = isVirtualized
                        ? (virtualLayoutRef.current?.offsets?.[virtualStart] || 0)
                        : 0;
                      const virtualBottomSpacerHeight = isVirtualized
                        ? Math.max(0, (virtualLayoutRef.current?.totalHeight || 0) -
                            (virtualLayoutRef.current?.offsets?.[virtualEnd] || 0))
                        : 0;

                      return (
                        <>
                          {isFilterActive && (
                            <div className="m-active-filter-bar" style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '7px 14px',
                              margin: '8px 10px 12px 10px',
                              background: 'rgba(62,184,160,0.12)',
                              border: '1px solid rgba(62,184,160,0.3)',
                              borderRadius: 8,
                              fontSize: 9,
                              fontFamily: "'Cinzel',serif",
                              letterSpacing: 0.8,
                              color: 'var(--teal2)',
                              flexWrap: 'wrap',
                              gap: 8,
                            }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span>🎯</span>
                                <span>
                                  Filtre actif : {[
                                    ayatFilterActive ? `Versets ${ayatFilterRange[0]} à ${ayatFilterRange[1]}` : null,
                                    masteryFilterActive ? `Maîtrise ${masteryFilterRange[0]}% – ${masteryFilterRange[1]}%` : null,
                                    recencyFilterActive ? `Étude : ${activeRecencyFilterMeta?.label || studyRecencyFilter}` : null,
                                  ].filter(Boolean).join(' · ')} · <strong style={{ color: 'var(--gold)' }}>{visible.length}</strong> verset{visible.length > 1 ? 's' : ''} affiché{visible.length > 1 ? 's' : ''}
                                </span>
                              </div>
                              <button
                                onClick={() => dispatch(uiActions.resetAllFilters())}
                                style={{
                                  background: 'rgba(255,255,255,0.06)',
                                  border: '1px solid var(--border2)',
                                  borderRadius: 5,
                                  padding: '3px 8px',
                                  color: 'var(--text2)',
                                  fontSize: 8.5,
                                  cursor: 'pointer',
                                  fontFamily: "'Cinzel',serif",
                                  transition: 'all .15s',
                                }}
                              >
                                ✕ TOUT AFFICHER
                              </button>
                            </div>
                          )}

                          {visible.length === 0 && isFilterActive && (
                            <div style={{
                              textAlign: 'center',
                              padding: '40px 20px',
                              background: 'var(--surface2)',
                              borderRadius: 12,
                              border: '1px dashed var(--border2)',
                              margin: '16px 12px',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 10,
                            }}>
                              <span style={{ fontSize: 26 }}>🎯</span>
                              <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>
                                Aucun verset pour ces critères de filtrage
                              </div>
                              <div style={{ fontSize: 11, color: 'var(--text3)', maxWidth: 380, lineHeight: 1.5 }}>
                                {ayatFilterActive && `Plage de versets : ${ayatFilterRange[0]} à ${ayatFilterRange[1]}. `}
                                {masteryFilterActive && `Tranche de maîtrise : ${masteryFilterRange[0]}% à ${masteryFilterRange[1]}%. `}
                                {recencyFilterActive && `Ancienneté d'étude : ${activeRecencyFilterMeta?.label || studyRecencyFilter}.`}
                              </div>
                              <button
                                onClick={() => dispatch(uiActions.resetAllFilters())}
                                style={{
                                  marginTop: 6,
                                  padding: '7px 16px',
                                  borderRadius: 8,
                                  background: 'rgba(62,184,160,0.2)',
                                  border: '1px solid var(--teal)',
                                  color: 'var(--teal2)',
                                  fontFamily: "'Cinzel',serif",
                                  fontSize: 10,
                                  letterSpacing: 1,
                                  cursor: 'pointer',
                                  fontWeight: 600,
                                }}
                              >
                                RÉINITIALISER LE FILTRE (TOUT AFFICHER)
                              </button>
                            </div>
                          )}

                          {isVirtualized && (
                            <div
                              aria-hidden="true"
                              data-quran-virtual-spacer="top"
                              style={{ height: `${virtualTopSpacerHeight}px`, pointerEvents: "none" }}
                            />
                          )}
                          {renderedVisible.map((ayat, localVisIdx) => {
                      const visIdx = virtualStart + localVisIdx;
                      const ayatSurahNum = ayat.surahNumber ?? ayat.surah?.number ?? selectedSurah.number;
                      const isOtherSurah = ayatSurahNum !== selectedSurah.number;
                      const ayatCompositeKey = `${ayatSurahNum}:${ayat.numberInSurah}`;
                      const rowCacheKey = isVirtualized && !uiEditMode ? ayatCompositeKey : null;
                      if (rowCacheKey && ayatRowCache.has(rowCacheKey)) {
                        return ayatRowCache.get(rowCacheKey);
                      }
                      const prevVisibleAyat = visIdx > 0 ? visible[visIdx - 1] : null;
                      const prevVisibleSurahNum = prevVisibleAyat ? (prevVisibleAyat.surahNumber ?? prevVisibleAyat.surah?.number ?? selectedSurah.number) : null;
                      const isCrossMode = hizbMode || quarterHizbMode;
                      const showCrossSurahBanner = isCrossMode && (ayat.isCrossSurahHizb || ayat.isCrossSurahQuarterHizb || isOtherSurah) && (visIdx === 0 || prevVisibleSurahNum !== ayatSurahNum);
                      const ld        = getLData(ayatSurahNum, ayat.numberInSurah);
                      const studyRecency = showStudyRecency ? getStudyRecencyInfo(ld, studyNow) : null;
                      const hasOpenAyat = openAyatNum != null || openCrossAyatKey != null;
                      const isOpen    = isOtherSurah
                        ? openCrossAyatKey === ayatCompositeKey
                        : openAyatNum === ayat.numberInSurah;
                      const isPlaying = isOtherSurah
                        ? (crossPlayingAyat?.number === ayat.number && isMainPlaying)
                        : (!crossPlayingAyat && playingAyatNum === ayat.numberInSurah && isMainPlaying);
                      const isCurrent = !isOtherSurah && !crossPlayingAyat && playingAyatNum != null && playingAyatNum === ayat.numberInSurah && !isPlaying && !hasOpenAyat;
                      const ts        = timestampsMap[tskey(ayatSurahNum, ayat.numberInSurah)];
                      const inLoop    = !isOtherSurah && loopActive && ayat.numberInSurah >= loopStartNum && ayat.numberInSurah <= loopEndNum;
                      const isSelecting = !isOtherSurah && partSelectAyat === ayat.numberInSurah;
                      const globalIdx = !isOtherSurah ? (ayatIndexByNumber.get(Number(ayat.numberInSurah)) ?? -1) : -1;
                      const prevAyat  = isCrossMode ? prevVisibleAyat : (globalIdx > 0 ? ayats[globalIdx - 1] : null);
                      const nextAyat  = isCrossMode ? (visIdx < visible.length - 1 ? visible[visIdx + 1] : null) : (globalIdx >= 0 && globalIdx < ayats.length - 1 ? ayats[globalIdx + 1] : null);
                      const ayatHizb  = getAyatHizb(ayat);
                      const prevHizb  = getAyatHizb(prevAyat);
                      const nextHizb  = getAyatHizb(nextAyat);
                      const ayatQuarter = getAyatQuarterHizb(ayat);
                      const prevQuarter = getAyatQuarterHizb(prevAyat);
                      const nextQuarter = getAyatQuarterHizb(nextAyat);
                      const ayatJuz   = getAyatJuz(ayat);
                      const prevJuz   = getAyatJuz(prevAyat);
                      const nextJuz   = getAyatJuz(nextAyat);
                      const rawPageStart    = ayat.page != null && (!prevAyat || prevAyat.page !== ayat.page);
                      const rawPageEnd      = ayat.page != null && (!nextAyat || nextAyat.page !== ayat.page);
                      const rawHizbStart    = ayatHizb != null && (!prevAyat || prevHizb !== ayatHizb);
                      const rawHizbEnd      = ayatHizb != null && (!nextAyat || nextHizb !== ayatHizb);
                      const rawQuarterStart = ayatQuarter != null && (!prevAyat || prevQuarter !== ayatQuarter);
                      const rawQuarterEnd   = ayatQuarter != null && (!nextAyat || nextQuarter !== ayatQuarter);
                      const rawJuzStart     = ayatJuz  != null && (!prevAyat || prevJuz  !== ayatJuz);
                      const rawJuzEnd       = ayatJuz  != null && (!nextAyat || nextJuz  !== ayatJuz);
                      const isPageStart    = rawPageStart    || ((hizbMode && rawHizbStart || quarterHizbMode && rawQuarterStart || juzMode && rawJuzStart) && ayat.page != null);
                      const isPageEnd      = rawPageEnd      || ((hizbMode && rawHizbEnd   || quarterHizbMode && rawQuarterEnd   || juzMode && rawJuzEnd)   && ayat.page != null);
                      const isHizbStart    = rawHizbStart    || ((pageMode && rawPageStart || juzMode && rawJuzStart) && ayatHizb != null);
                      const isHizbEnd      = rawHizbEnd      || ((pageMode && rawPageEnd   || juzMode && rawJuzEnd)   && ayatHizb != null);
                      const isQuarterStart = rawQuarterStart || ((quarterHizbMode && visIdx === 0) && ayatQuarter != null);
                      const isQuarterEnd   = rawQuarterEnd   || ((quarterHizbMode && visIdx === visible.length - 1) && ayatQuarter != null);
                      const isJuzStart     = rawJuzStart     || ((pageMode && rawPageStart || hizbMode && rawHizbStart || quarterHizbMode && rawQuarterStart) && ayatJuz != null);
                      const isJuzEnd       = rawJuzEnd       || ((pageMode && rawPageEnd   || hizbMode && rawHizbEnd   || quarterHizbMode && rawQuarterEnd)   && ayatJuz != null);
                      const hizbBoundsForPill = ayatHizb != null ? getHizbBounds(ayatHizb) : null;
                      const isHizbCrossSurah = hizbBoundsForPill ? hizbBoundsForPill.startSurah !== hizbBoundsForPill.endSurah : false;
                      const quarterBoundsForPill = ayatQuarter != null ? getQuarterHizbBounds(ayatQuarter) : null;
                      const quarterMetaForPill = ayatQuarter != null ? getQuarterFractionMeta(ayatQuarter) : null;
                      const isQuarterCrossSurah = quarterBoundsForPill ? quarterBoundsForPill.startSurah !== quarterBoundsForPill.endSurah : false;

                      const playPartInline = (part, loop = false) => playPartInlineCommon(ayat, ts, part, loop);
                      const handleToggleThisAyatPlay = (e) => {
                        if (e?.stopPropagation) e.stopPropagation();
                        if (isPlaying) {
                          setIsMainPlaying(false);
                          setPlayingAyatNum(null);
                          safePauseAudio(mainAudioRef.current);
                          return;
                        }
                        if (isOtherSurah) {
                          setCrossPlayingAyat(ayat);
                          setPlayingAyatNum(ayat.numberInSurah);
                          setIsMainPlaying(true);
                          requestAnimationFrame(() => {
                            if (mainAudioRef.current) {
                              safeLoadAudio(mainAudioRef.current);
                              playWhenReady();
                            }
                          });
                          return;
                        }
                        setCrossPlayingAyat(null);
                        const idx = ayats.findIndex(a => a.numberInSurah === ayat.numberInSurah);
                        if (idx >= 0) {
                          playMainAyat(idx);
                          setIsMainPlaying(true);
                          playWhenReady();
                        }
                      };

                      // Word→partIndex map for coloring
                      const PART_COLORS  = ["rgba(201,168,76,.22)","rgba(62,184,160,.18)","rgba(111,207,154,.18)","rgba(224,90,90,.15)","rgba(200,120,255,.15)"];
                      const PART_BORDERS = ["var(--gold)","var(--teal)","var(--green)","var(--red)","#c878ff"];
                      const wordPartMap  = {};
                      (ld.parts || []).forEach((p, pi) => p.wordIndices?.forEach(wi => { wordPartMap[wi] = pi; }));
                      const wordsInParts = new Set(Object.keys(wordPartMap).map(Number));
                      const nextAvail    = wordsInParts.size > 0 ? Math.max(...wordsInParts) + 1 : 0;
                      const ayatWords    = ayat.text ? ayat.text.split(" ").filter(Boolean) : [];

                      // Handle word click during inline selection
                      const handleInlineWordClick = (e, wi) => {
                        e.stopPropagation();
                        if (inlineReviseModeByAyat[ayatCompositeKey]) {
                          setLData(ayatSurahNum, ayat.numberInSurah, d => toggleWordInRevision(d, wi, ayatWords.length));
                          return;
                        }
                        // Aide mémoire click modes
                        const aideMemoireClickMode = aideMemoireClickModes[ayat.numberInSurah]||null;
                        if (aideMemoireClickMode === "wordColor") {
      if (selectedGlobalWordTypeId && isElementVisible(uiElementsVisibility, "wordTypesColoring")) {
        toggleWordInGlobalWordTypeHandler(selectedGlobalWordTypeId, ayatWords[wi]);
        return;
      }
      setGlobalWordColor(ayatWords[wi], selectedGlobalWordColor);
      return;
    }
    if (aideMemoireClickMode === 'highlight') {
                          e.stopPropagation();
                          const word = ayatWords[wi];
                          const prev = ld?.highlight?.trim() ? ld.highlight.trim().split(/\s+/) : [];
                          const normWord = normalizeAr(word);
                          const exists = prev.some(w => normalizeAr(w) === normWord);
                          const next = exists ? prev.filter(w => normalizeAr(w) !== normWord) : [...prev, word];
                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({ ...d, highlight: next.join(' ') }));
                          return;
                        }
                        if (aideMemoireClickMode === 'unknown') {
                          e.stopPropagation();
                          const ayatWordsList = ayat.text ? ayat.text.split(' ').filter(Boolean) : [];
                          const rootClicked   = arabicRoot(ayatWordsList[wi] || '');
                          const prev = ld?.unknownWords || [];
                          const isRemoving = prev.includes(wi);
                          // add/remove ALL indices with the same root
                          const sameForm = ayatWordsList.reduce((acc, w, i) => { if (arabicRoot(w) === rootClicked) acc.push(i); return acc; }, []);
                          const next = isRemoving
                            ? prev.filter(x => !sameForm.includes(x))
                            : [...new Set([...prev, ...sameForm])];
                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({ ...d, unknownWords: next }));
                          return;
                        }
                        // En mode ajout au bloc (sélection de parties existantes), ne pas découper de mots.
                        if (partGroupSelectionId) return;
                        if (!isSelecting) return;
                        if (partSelectStep === 'start') {
                          if (wordsInParts.has(wi) || (!partSelectGroupId && wi < nextAvail)) return;
                          setPartSelectStart(wi);
                          setPartSelectStep('end');
                        } else if (partSelectStep === 'end') {
                          if (partSelectStart === null) return;
                          const from = Math.min(partSelectStart, wi);
                          const to   = Math.max(partSelectStart, wi);
                          const clampedFrom = partSelectGroupId ? from : Math.max(from, nextAvail);
                          const indices = [];
                          for (let i = clampedFrom; i <= to; i++) indices.push(i);
                          if (indices.length === 0) return;
                          if (partSelectGroupId) {
                            const selectedIndices = new Set(indices);
                            const intersectingParts = (ld?.parts || []).filter(part =>
                              part.wordIndices?.some(index => selectedIndices.has(index))
                            );
                            if (intersectingParts.length) {
                              const allPartsSelected = intersectingParts.every(part =>
                                (part.wordIndices || []).length > 0 &&
                                part.wordIndices.every(index => selectedIndices.has(index))
                              );
                              const coveredIndices = new Set(intersectingParts.flatMap(part => part.wordIndices || []));
                              if (!allPartsSelected || indices.some(index => !coveredIndices.has(index))) return;
                              const selectedPartIds = new Set(intersectingParts.map(part => part.id));
                              setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                ...d,
                                parts: (d.parts || []).map(part =>
                                  selectedPartIds.has(part.id) ? { ...part, groupId: partSelectGroupId } : part
                                )
                              }));
                              setPartSelectStart(null);
                              setPartSelectStep('start');
                              return;
                            }
                          }
                          const ayatTransText = translationLang && translations[`${translationLang}:${ayatSurahNum}`]
                            ? (translations[`${translationLang}:${ayatSurahNum}`].find(t => t.numberInSurah === ayat.numberInSurah)?.text || "")
                            : "";
                          const curWbw = wbwTranslations[`${translationLang}:${ayatSurahNum}`]?.[ayat.numberInSurah];
                          const basePartObj = {
                            id: Date.now(),
                            wordIndices: indices,
                            text: indices.map(i => ayatWords[i]).join(" "),
                            learned: !!ld?.learned,
                            ...(partSelectGroupId ? { groupId: partSelectGroupId } : {})
                          };
                          const chosenTemplate = partSelectTemplateId
                            ? globalPartTemplates.find(t => t.id === partSelectTemplateId)
                            : null;
                          const templatedPartObj = chosenTemplate
                            ? applyPartTemplate(basePartObj, chosenTemplate)
                            : basePartObj;
                          const newPartObj = partSelectGroupId
                            ? { ...templatedPartObj, groupId: partSelectGroupId }
                            : templatedPartObj;
                          const allPartsSimulated = [...(ld?.parts || []), newPartObj];
                          const autoTrans = ayatTransText
                            ? segmentAyatTranslation(ayatTransText, indices, ayatWords.length, allPartsSimulated, curWbw, ayatWords, translationLang || 'fr')
                            : (curWbw ? indices.map(i => curWbw[i]).filter(Boolean).join(" ") : "");
                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                            ...d, parts: [...(d.parts || []), {
                              ...newPartObj,
                              translations: translationLang && autoTrans ? { [translationLang]: autoTrans } : {},
                            }]
                          }));
                          if (partSelectGroupId) {
                            const createdGroup = [...(Array.isArray(ld.partGroups) ? ld.partGroups : []), ...(Array.isArray(globalPartGroups) ? globalPartGroups : [])]
                              .find(g => g.id === partSelectGroupId);
                            showInlineGroupFeedback(ayatCompositeKey, {
                              icon: "✓",
                              message: `Partie ajoutée au groupe « ${createdGroup?.name || "Bloc"} ».`,
                              color: createdGroup?.color || "#5bc8f5",
                            }, 5000);
                          } else {
                            const allWordsSplit = to + 1 >= ayatWords.length;
                            showInlineGroupFeedback(ayatCompositeKey, {
                              icon: "✓",
                              message: allWordsSplit
                                ? "Nouvelle partie créée — tout l’ayat est découpé."
                                : "Nouvelle partie créée — découpez la suite ou cliquez Annuler.",
                              color: "#c9a84c",
                              dismissKey: allWordsSplit ? undefined : "part_created_continue",
                            }, 5000);
                          }
                          const newNext = to + 1;
                          if (newNext < ayatWords.length) {
                            setPartSelectStart(null);
                            setPartSelectStep('start');
                          } else {
                            setPartSelectAyat(null); setPartSelectStep(null); setPartSelectStart(null); setPartSelectGroupId(null); setPartSelectTemplateId("");
                          }
                        }
                      };

                      // Hoisted inline study state & helpers so left/right rails sit outside .ayat-arabic
                      const isAyatTajweedModeHere = Boolean(ld?.tajweedMode);
                      const effectiveTajweed = resolveTajweedRenderOptions({
                        tajweedMode: Boolean(tajweedMode || isAyatTajweedModeHere),
                        tajweedColorsEnabled,
                        showQalqala,
                        showMadd,
                        showIzhar,
                        showIdgham,
                        showIkhfa,
                        showIqlab,
                        showGhunnah,
                        showShadda,
                        showTajweedTone,
                        palette: tajweedPalette,
                        customColors: tajweedCustomColors,
                      });
                      const _reviseData = ld?.toRevise;
                      const revWordSet = _reviseData && typeof _reviseData === 'object' ? new Set(_reviseData.words || []) : (_reviseData === true ? 'all' : null);
                      const revChars = _reviseData && typeof _reviseData === 'object' ? (_reviseData.chars || {}) : {};

                      const aideMemoireClickMode = aideMemoireClickModes[ayat.numberInSurah] || null;
                      const isDiscoveryActiveHere = isDiscoveryActive(inlineDiscoveryByAyat, ayatCompositeKey);
                      const isDiscoveryClosingHere = !isDiscoveryActiveHere && Boolean(closingDiscoveryByAyat[ayatCompositeKey]);
                      const isReviseModeHere = Boolean(inlineReviseModeByAyat[ayatCompositeKey]);
                      const hasTsHere = hasAyatTimestamps(ts);
                      const isAudioMuteModeHere = Boolean(inlineAudioMuteByAyat[ayatCompositeKey]) && hasTsHere;
                      const isAudioMuteLoadingHere = inlineAudioMuteLoadingKey === ayatCompositeKey;
                      const silencedWordsForAyat = Array.isArray(customSilencedWordsMap[ayatCompositeKey]) ? customSilencedWordsMap[ayatCompositeKey] : [];
                      const highlightedSilence = resolveHighlightedSilencedWords({
                        ld,
                        customIndices: silencedWordsForAyat,
                        totalWords: ayatWords.length,
                        inlineMuteActive: isAudioMuteModeHere,
                        globalSilenceActive: Boolean(silenceWordsToRevise),
                      });
                      const silencedWordSetHere = isAudioMuteModeHere ? highlightedSilence.inlineSet : null;
                      const globalSilencedSetHere = highlightedSilence.globalSet.size > 0 ? highlightedSilence.globalSet : null;
                      const discoverySnap = isDiscoveryActiveHere
                        ? getDiscoverySnapshot(inlineDiscoveryByAyat, ayatCompositeKey, ayatWords.length)
                        : (isDiscoveryClosingHere
                          ? getDiscoverySnapshot({ [ayatCompositeKey]: closingDiscoveryByAyat[ayatCompositeKey] }, ayatCompositeKey, ayatWords.length)
                          : null);
                      const localPartGroupsForAyat = Array.isArray(ld.partGroups) ? ld.partGroups.filter(g => g && g.id) : [];
                      const hasPartsOrLocalGroupsInline = showParts && (Object.keys(wordPartMap).length > 0 || localPartGroupsForAyat.length > 0);
                      const hasInteractiveClickMode = !isSelecting && (isReviseModeHere || isAudioMuteModeHere || aideMemoireClickMode !== null);
                      const showWordButtons = isSelecting || aideMemoireClickMode !== null || isReviseModeHere || isAudioMuteModeHere;
                      const ayatWbw = wbwTranslations[`${translationLang}:${ayatSurahNum}`]?.[ayat.numberInSurah] || null;
                      const phraseWordMap = !isSelecting && globalPhrasePatterns.length > 0
                        ? buildGlobalPhraseWordMap(ayatWords, globalPhrasePatterns, normalizeAr)
                        : null;
                      const rootHighlightMap = !isSelecting && rootHighlightScope !== "none"
                        ? (rootHighlightScope === "ayat"
                          ? computeRootHighlightMap([ayat], {
                            getRoot: arabicRoot,
                            normalizeWord: normalizeAr,
                            scope: "ayat",
                            focusRoot: selectedHighlightRoot,
                          })
                          : (rootHighlightScope === "page"
                            ? (rootHighlightScopeCache?.get(`p:${Number(ayat?.page)}`) || null)
                            : (rootHighlightScopeCache?.get(`h:${getAyatHizb(ayat)}`) || null)))
                        : null;
                      const wordTypesVisible = isElementVisible(uiElementsVisibility, "wordTypesColoring");
                      const activeWordTypes = wordTypesVisible ? globalWordTypes : [];
                      const activeWordTypeMap = wordTypesVisible ? globalWordTypeMap : null;
                      const hasWordTypeMatch = !isSelecting && Boolean(activeWordTypeMap && activeWordTypeMap.size > 0) && ayatWords.some(word => activeWordTypeMap.has(normalizeAr(word)));
                      const hasWordRuleMatch = !isSelecting && globalWordRules.length > 0 && ayatWords.some((word, idx) => Boolean(
                        resolveGlobalWordStyle({
                          word,
                          wbwWord: Array.isArray(ayatWbw) ? ayatWbw[idx] : ayatWbw?.[idx],
                          globalWordColors,
                          globalWordStyles,
                          globalWordRules,
                          globalWordTypes: activeWordTypes,
                          wordTypeMap: activeWordTypeMap,
                          normalizeWord: normalizeAr,
                          getRoot: arabicRoot,
                        })
                      ));
                      const showPartColors = !isSelecting && (hasPartsOrLocalGroupsInline || isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah)) || ayatWords.some(word => globalWordColors[normalizeAr(word)]) || hasWordTypeMatch || Boolean(phraseWordMap && phraseWordMap.size > 0) || hasWordRuleMatch || Boolean(rootHighlightMap && rootHighlightMap.size > 0));
                      const hasAnyTajweed = effectiveTajweed.active;
                      const ayatTajweedCtx = hasAnyTajweed ? buildAyatTajweedContext(ayatWords) : null;
                      const renderPriorityTajweedWord = (word, wi) => {
                        const entries = getTajweedWordCharEntries(word, wi, ayatTajweedCtx, effectiveTajweed);
                        if (!entries) return word;
                        return entries.map((entry, ci) => (
                          <span key={ci} style={entry.style || undefined}>{entry.ch}</span>
                        ));
                      };

                      const hlIndices = (() => {
                        const set = new Set();
                        if (!ld.highlight?.trim()) return set;
                        ld.highlight.trim().split(/\s+/).forEach(hw => {
                          const norm = normalizeAr(hw);
                          ayatWords.forEach((aw, i) => { if (normalizeAr(aw) === norm) set.add(i); });
                        });
                        return set;
                      })();
                      const unkIndices = new Set(ld?.unknownWords || []);
                      const hasRevise = !!_reviseData;
                      const hasAnnotations = (ld.highlight?.trim() && hlIndices.size > 0) || unkIndices.size > 0 || hasRevise;

                      const partGroupCatalog = new Map(
                        [
                          ...(Array.isArray(ld.partGroups) ? ld.partGroups : []),
                          ...(Array.isArray(globalPartGroups) ? globalPartGroups : []),
                        ].map(group => [group.id, group])
                      );
                      const partTemplateCatalog = new Map(
                        (Array.isArray(globalPartTemplates) ? globalPartTemplates : [])
                          .filter(tpl => tpl && tpl.id)
                          .map(tpl => [tpl.id, tpl])
                      );
                      const hasFeedbackHere = inlineGroupFeedback?.ayatKey === ayatCompositeKey;
                      const isCreatingGroupHere = inlineGroupCreate?.ayatKey === ayatCompositeKey;
                      const isInlineDockOwner = isInlineDockActive && Boolean(activeInlineDockState.ayatKey) && ayatCompositeKey === activeInlineDockState.ayatKey;

                      let unifiedInlineMode = null;
                      if (isAudioMuteModeHere) {
                        unifiedInlineMode = "audioMute";
                      } else if ((isDiscoveryActiveHere || isDiscoveryClosingHere) && discoverySnap) {
                        unifiedInlineMode = "discovery";
                      } else if (showWordButtons && (isSelecting || !hasPartsOrLocalGroupsInline)) {
                        unifiedInlineMode = isReviseModeHere
                          ? "revise"
                          : (aideMemoireClickMode === "wordColor" || aideMemoireClickMode === "highlight" || aideMemoireClickMode === "unknown")
                            ? aideMemoireClickMode
                            : "decoupage";
                      } else if (!showWordButtons && !showPartColors && !hasAnnotations && (isOpen || hasFeedbackHere || isCreatingGroupHere)) {
                        unifiedInlineMode = "reading";
                      }

                      const inlineToolbarHasPartsArg = unifiedInlineMode === "discovery" || unifiedInlineMode === "audioMute" || unifiedInlineMode === "wordColor" || unifiedInlineMode === "revise"
                        ? Object.keys(wordPartMap).length > 0
                        : unifiedInlineMode === "reading"
                          ? ((isOpen || isCreatingGroupHere) ? false : null)
                          : !unifiedInlineMode && showPartColors
                            ? (((isOpen || isCreatingGroupHere) && showParts) || (!(isOpen || isCreatingGroupHere) && (aideMemoireClickMode === "wordColor" || isReviseModeHere))
                              ? Object.keys(wordPartMap).length > 0
                              : null)
                            : !unifiedInlineMode && !showPartColors && hasAnnotations && (isOpen || isCreatingGroupHere)
                              ? false
                              : null;
                      const shouldRenderSideIconsRail = inlineIconsPosition !== "center" && inlineToolbarHasPartsArg !== null;

                      const renderInlineGroupFeedbackBanner = () => {
                        const fbColor = (hasFeedbackHere && inlineGroupFeedback?.color) || "#3eb8a0";
                        return (
                          <AnimatedCollapsible isOpen={hasFeedbackHere}>
                            {hasFeedbackHere ? (
                              <EditableUiSlot elementId="ayatInlineGroupFeedback" inline={false}>
                                <div
                                  dir="ltr"
                                  role="status"
                                  aria-live="polite"
                                  data-testid={`inline-group-feedback-${ayat.numberInSurah}`}
                                  onClick={e => e.stopPropagation()}
                                  style={{
                                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap",
                                    padding: "6px 10px", marginBottom: inlineIconsPosition === "center" ? 6 : 0, marginTop: inlineIconsPosition === "center" ? 0 : 4, borderRadius: 8,
                                    border: `1px solid ${fbColor}88`,
                                    background: `linear-gradient(90deg, ${fbColor}1f 0%, rgba(19, 22, 31, 0.92) 100%)`,
                                    color: "var(--text)", fontSize: 10.5, fontFamily: "'Cinzel',serif", lineHeight: 1.4,
                                    boxShadow: `0 2px 10px ${fbColor}22`,
                                  }}
                                >
                                  <span style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                                    <span aria-hidden="true" style={{ color: fbColor, fontWeight: 700, fontSize: 12 }}>{inlineGroupFeedback.icon || "✓"}</span>
                                    <span style={{ letterSpacing: 0.3 }}>{inlineGroupFeedback.message}</span>
                                  </span>
                                  <span style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                                    {inlineGroupFeedback.undoSnapshot && (
                                      <button
                                        type="button"
                                        className="btn-small"
                                        data-testid={`inline-group-undo-${ayat.numberInSurah}`}
                                        onClick={e => { e.stopPropagation(); handleUndoInlineGroupDelete(inlineGroupFeedback); }}
                                        style={{ fontSize: 9, padding: "2px 8px", borderColor: fbColor, color: fbColor }}
                                      >↺ Annuler</button>
                                    )}
                                    {inlineGroupFeedback.dismissKey && !inlineGroupFeedback.undoSnapshot && (
                                      <button
                                        type="button"
                                        className="btn-small"
                                        data-testid={`inline-group-dismiss-hint-${ayat.numberInSurah}`}
                                        onClick={e => { e.stopPropagation(); dismissInlineHint(inlineGroupFeedback.dismissKey, ayatCompositeKey); }}
                                        style={{ fontSize: 9, padding: "2px 8px", color: "var(--text3)", borderColor: "var(--border2)", whiteSpace: "nowrap" }}
                                      >Ne plus afficher</button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn-small"
                                      aria-label="Fermer le message"
                                      onClick={e => { e.stopPropagation(); showInlineGroupFeedback(ayatCompositeKey, null); }}
                                      style={{ fontSize: 9, padding: "2px 6px", color: "var(--text3)" }}
                                    >✕</button>
                                  </span>
                                </div>
                              </EditableUiSlot>
                            ) : null}
                          </AnimatedCollapsible>
                        );
                      };

                      const renderInlineGroupToolbar = (hasPartsForAyat, toolbarMode = "full") => {
                        const hasActiveSelectionHere = isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, ayatCompositeKey);
                        const activeSelGroup = hasActiveSelectionHere ? partGroupCatalog.get(partGroupSelectionId) : null;
                        const activeAssignTemplate = partTemplateAssignTarget?.ayatKey === ayatCompositeKey
                          ? partTemplateCatalog.get(partTemplateAssignTarget.templateId) || null
                          : null;
                        const hasActiveTemplateAssignHere = Boolean(activeAssignTemplate);
                        const isDeletePartModeHere = partDeleteAyatKey === ayatCompositeKey && hasPartsForAyat;
                        const catalogEntries = [...partGroupCatalog.values()];
                        const controlsExpanded = showInlineGroupControls || isCreatingGroupHere || hasActiveSelectionHere || hasActiveTemplateAssignHere || isDeletePartModeHere || aideMemoireClickModes[ayat.numberInSurah] === "wordColor";
                        const shouldDockSubControlsHere = isInlineDockOwner && Boolean(inlineRightDockEl) && controlsExpanded;
                        const isRailMode = toolbarMode === "rail";
                        const isBottomMode = toolbarMode === "bottom";

                        const renderInlineIconButtons = (compactRail = false) => {
                          const iconPad = compactRail ? "2px 4px" : "2px 8px";
                          const tajPad = compactRail ? "1px 4px" : "1px 8px";
                          const minW = compactRail ? 24 : 28;
                          return (
                            <>
                              {!isElementVisible(uiElementsVisibility, "ayatPlayBtn") && (
                                <button
                                  type="button"
                                  className={`btn-small ayat-play-fallback-btn${isPlaying ? " is-playing" : ""}`}
                                  data-testid={`ayat-play-fallback-btn-${ayat.numberInSurah}`}
                                  aria-label={isPlaying ? "Mettre en pause la lecture de ce verset" : "Lire depuis ce verset"}
                                  aria-pressed={isPlaying}
                                  title={isPlaying ? "Mettre en pause ce verset" : "Lire depuis ce verset"}
                                  onClick={handleToggleThisAyatPlay}
                                  style={{
                                    fontSize: 11,
                                    padding: iconPad,
                                    minWidth: minW,
                                    fontWeight: 700,
                                    lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">{isPlaying ? "⏸" : "▶"}</span>
                                </button>
                              )}
                              <EditableUiSlot elementId="ayatInlineGroupToggle" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`toggle-inline-group-controls-${ayat.numberInSurah}`}
                                  aria-label={showInlineGroupControls
                                    ? "Masquer les contrôles de groupes et parties"
                                    : "Afficher les contrôles de groupes et parties"}
                                  aria-pressed={showInlineGroupControls}
                                  aria-expanded={controlsExpanded}
                                  title={showInlineGroupControls
                                    ? "Masquer les contrôles de groupes et parties"
                                    : "Afficher les contrôles de groupes et parties"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    setShowInlineGroupControls(v => {
                                      const next = !v;
                                      if (!next) {
                                        setInlineGroupCreate(null);
                                        setInlineGroupEdit(null);
                                        setPartTemplateAssignTarget(null);
                                        setPartDeleteAyatKey(null);
                                      }
                                      return next;
                                    });
                                  }}
                                  style={{
                                    fontSize: 12, padding: iconPad, minWidth: minW,
                                    borderColor: showInlineGroupControls ? "rgba(201,168,76,0.55)" : "rgba(255,255,255,0.18)",
                                    color: showInlineGroupControls ? "var(--gold2)" : "var(--text2)",
                                    background: showInlineGroupControls ? "rgba(201,168,76,0.14)" : "transparent",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">✂</span>
                                </button>
                              </EditableUiSlot>
                              <EditableUiSlot elementId="ayatInlineDiscoveryToggle" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-discovery-toggle-${ayat.numberInSurah}`}
                                  aria-label={isDiscoveryActiveHere
                                    ? "Désactiver la découverte mot à mot sur ce verset"
                                    : "Activer la découverte mot à mot sur ce verset"}
                                  aria-pressed={isDiscoveryActiveHere}
                                  title={isDiscoveryActiveHere
                                    ? "Quitter le mode découverte mot à mot"
                                    : "Découvrir ce verset mot à mot"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    if (!isDiscoveryActiveHere) {
                                      setInlineGroupCreate(null);
                                      setInlineGroupEdit(null);
                                      setPartGroupSelectionId(null);
                                      setPartGroupSelectionAyat(null);
                                      setPartTemplateAssignTarget(null);
                                      setPartSelectAyat(null);
                                      setPartSelectStep(null);
                                      setPartSelectStart(null);
                                      setPartSelectGroupId(null);
                                      if (aideMemoireClickModes[ayat.numberInSurah]) {
                                        handleSetAideMemoireClickMode(ayat.numberInSurah, null);
                                      }
                                    }
                                    toggleDiscoveryWithTransition(ayatCompositeKey);
                                  }}
                                  style={{
                                    fontSize: 12, padding: iconPad, minWidth: minW,
                                    borderColor: isDiscoveryActiveHere ? "rgba(62,184,160,0.65)" : "rgba(255,255,255,0.18)",
                                    color: isDiscoveryActiveHere ? "var(--teal,#56d4bc)" : "var(--text2)",
                                    background: isDiscoveryActiveHere ? "rgba(62,184,160,0.14)" : "transparent",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">👁</span>
                                </button>
                              </EditableUiSlot>
                              <EditableUiSlot elementId="ayatInlineReviseToggle" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-revise-toggle-${ayat.numberInSurah}`}
                                  aria-label={isReviseModeHere
                                    ? "Désactiver le mode mots à réviser sur ce verset"
                                    : "Activer le mode mots à réviser sur ce verset"}
                                  aria-pressed={isReviseModeHere}
                                  title={isReviseModeHere
                                    ? "Quitter le mode mots à réviser"
                                    : "Cliquer des mots pour les marquer à réviser (fonctionne avec ou sans découverte)"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    if (!isReviseModeHere) {
                                      setInlineGroupCreate(null);
                                      setInlineGroupEdit(null);
                                      setPartGroupSelectionId(null);
                                      setPartGroupSelectionAyat(null);
                                      setPartTemplateAssignTarget(null);
                                      setPartSelectAyat(null);
                                      setPartSelectStep(null);
                                      setPartSelectStart(null);
                                      setPartSelectGroupId(null);
                                      if (aideMemoireClickModes[ayat.numberInSurah]) {
                                        handleSetAideMemoireClickMode(ayat.numberInSurah, null);
                                      }
                                    }
                                    setInlineReviseModeByAyat(prev => ({
                                      ...prev,
                                      [ayatCompositeKey]: !prev[ayatCompositeKey],
                                    }));
                                  }}
                                  style={{
                                    fontSize: 12, padding: iconPad, minWidth: minW,
                                    borderColor: isReviseModeHere ? "rgba(255,159,67,0.75)" : "rgba(255,255,255,0.18)",
                                    color: isReviseModeHere ? "#ffb366" : "var(--text2)",
                                    background: isReviseModeHere ? "rgba(255,159,67,0.18)" : "transparent",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">🔖</span>
                                </button>
                              </EditableUiSlot>
                              <button
                                type="button"
                                className={`btn-small inline-audio-mute-toggle-btn${isAudioMuteModeHere ? " is-active" : ""}${isAudioMuteLoadingHere ? " is-loading" : ""}`}
                                data-testid={`inline-audio-mute-toggle-${ayat.numberInSurah}`}
                                data-ts-ready={hasTsHere ? "true" : "false"}
                                aria-pressed={isAudioMuteModeHere}
                                aria-busy={isAudioMuteLoadingHere || undefined}
                                aria-label={isAudioMuteModeHere
                                  ? "Quitter le mode lecture avec mots silencieux"
                                  : hasTsHere
                                    ? "Écouter ce verset en passant certains mots sous silence"
                                    : "Timestamps requis — cliquer pour charger les timestamps et activer le mode silence audio"}
                                title={isAudioMuteModeHere
                                  ? "Quitter le mode silence audio"
                                  : hasTsHere
                                    ? "Lire l'audio et passer sous silence les mots sélectionnés dans l'ayat principale"
                                    : "Contrainte : timestamps non chargés — cliquer pour les charger"}
                                onClick={e => {
                                  e.stopPropagation();
                                  handleToggleInlineAudioMute(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, hasTsHere);
                                }}
                                style={{
                                  fontSize: 11.5, padding: iconPad, minWidth: minW,
                                  borderColor: isAudioMuteModeHere
                                    ? "rgba(239,68,68,0.75)"
                                    : (hasTsHere ? "rgba(62,184,160,0.42)" : "rgba(255,255,255,0.16)"),
                                  color: isAudioMuteModeHere
                                    ? "#fca5a5"
                                    : (hasTsHere ? "var(--teal2,#56d4bc)" : "var(--text3)"),
                                  background: isAudioMuteModeHere
                                    ? "rgba(239,68,68,0.18)"
                                    : (hasTsHere ? "rgba(62,184,160,0.08)" : "transparent"),
                                  opacity: hasTsHere || isAudioMuteLoadingHere ? 1 : 0.62,
                                  fontWeight: 700, lineHeight: 1.2,
                                  display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3,
                                }}
                              >
                                {isAudioMuteLoadingHere
                                  ? <span className="inline-audio-mute-toggle-spinner" aria-hidden="true" />
                                  : <span aria-hidden="true">{isAudioMuteModeHere ? "🔇" : "🔊"}</span>}
                                {!compactRail && isAudioMuteModeHere && silencedWordsForAyat.length > 0 && (
                                  <span style={{ fontSize: 9.5 }}>{silencedWordsForAyat.length}</span>
                                )}
                              </button>
                              <EditableUiSlot elementId="ayatInlineTajweedToggle" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-tajweed-toggle-${ayat.numberInSurah}`}
                                  aria-label={isAyatTajweedModeHere
                                    ? "Désactiver le mode Tajwid prioritaire sur ce verset"
                                    : "Activer le mode Tajwid prioritaire sur ce verset uniquement"}
                                  aria-pressed={isAyatTajweedModeHere}
                                  title={isAyatTajweedModeHere
                                    ? "Quitter le mode Tajwid sur ce verset"
                                    : (tajweedMode
                                      ? "Mode Tajwid global actif — activer/mémoriser aussi sur ce verset"
                                      : "Activer le mode Tajwid sur ce verset uniquement : colore les lettres selon les règles (prioritaire sur les autres couleurs)")}
                                  onClick={e => {
                                    e.stopPropagation();
                                    setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                      ...d,
                                      tajweedMode: !d?.tajweedMode,
                                    }));
                                  }}
                                  style={{
                                    fontSize: 13, padding: tajPad, minWidth: minW,
                                    fontFamily: "'Amiri Quran',serif",
                                    borderColor: isAyatTajweedModeHere
                                      ? "rgba(56,189,248,0.8)"
                                      : (tajweedMode ? "rgba(56,189,248,0.35)" : "rgba(255,255,255,0.18)"),
                                    color: isAyatTajweedModeHere
                                      ? "#38bdf8"
                                      : (tajweedMode ? "rgba(56,189,248,0.75)" : "var(--text2)"),
                                    background: isAyatTajweedModeHere ? "rgba(56,189,248,0.18)" : "transparent",
                                    boxShadow: isAyatTajweedModeHere ? "0 0 8px rgba(56,189,248,0.28)" : "none",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">ت</span>
                                </button>
                              </EditableUiSlot>
                              <EditableUiSlot elementId="wordTypesColoring" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-word-types-toggle-${ayat.numberInSurah}`}
                                  aria-label={aideMemoireClickModes[ayat.numberInSurah] === "wordColor"
                                    ? "Désactiver la coloration par type ou couleur globale"
                                    : "Colorer les mots selon leur type (Sujet, Verbe, Liaison, Nom…)"}
                                  aria-pressed={aideMemoireClickModes[ayat.numberInSurah] === "wordColor"}
                                  title={aideMemoireClickModes[ayat.numberInSurah] === "wordColor"
                                    ? "Quitter le mode coloration par type / couleur globale"
                                    : "Colorer les mots selon leur type grammatical ou par couleur globale"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    const isWordColorActiveHere = aideMemoireClickModes[ayat.numberInSurah] === "wordColor";
                                    if (!isWordColorActiveHere) {
                                      setInlineGroupCreate(null);
                                      setInlineGroupEdit(null);
                                      setPartGroupSelectionId(null);
                                      setPartGroupSelectionAyat(null);
                                      setPartTemplateAssignTarget(null);
                                      setPartSelectAyat(null);
                                      setPartSelectStep(null);
                                      setPartSelectStart(null);
                                      setPartSelectGroupId(null);
                                      setInlineReviseModeByAyat(prev => ({ ...prev, [ayatCompositeKey]: false }));
                                      if (!selectedGlobalWordTypeId && Array.isArray(globalWordTypes) && globalWordTypes.length > 0) {
                                        setSelectedGlobalWordTypeId(globalWordTypes[0].id);
                                      }
                                      handleSetAideMemoireClickMode(ayat.numberInSurah, "wordColor");
                                    } else {
                                      handleSetAideMemoireClickMode(ayat.numberInSurah, null);
                                    }
                                  }}
                                  style={{
                                    fontSize: 12, padding: iconPad, minWidth: minW,
                                    borderColor: aideMemoireClickModes[ayat.numberInSurah] === "wordColor"
                                      ? (activeGlobalWordType?.color || selectedGlobalWordColor)
                                      : "rgba(255,255,255,0.18)",
                                    color: aideMemoireClickModes[ayat.numberInSurah] === "wordColor"
                                      ? (activeGlobalWordType?.color || selectedGlobalWordColor)
                                      : "var(--text2)",
                                    background: aideMemoireClickModes[ayat.numberInSurah] === "wordColor"
                                      ? `${activeGlobalWordType?.color || selectedGlobalWordColor}22`
                                      : "transparent",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">🏷️</span>
                                </button>
                              </EditableUiSlot>
                              {selectedHighlightRoot && (
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`clear-focused-root-${ayat.numberInSurah}`}
                                  onClick={(e) => { e.stopPropagation(); setSelectedHighlightRoot(null); }}
                                  style={{ fontSize: 8.5, padding: "1px 6px", color: "var(--gold2)", borderColor: "var(--gold)" }}
                                >
                                  ✕ {selectedHighlightRoot}
                                </button>
                              )}
                              <EditableUiSlot elementId="minimalistGroupsToggle" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`minimalist-groups-toggle-${ayat.numberInSurah}`}
                                  aria-label={minimalistGroupsMode
                                    ? "Désactiver le mode minimaliste des groupes et parties"
                                    : "Activer le mode minimaliste des groupes et parties"}
                                  aria-pressed={minimalistGroupsMode}
                                  title={minimalistGroupsMode
                                    ? "Mode minimaliste actif : nom et bordure uniquement"
                                    : "Mode minimaliste : afficher uniquement nom et bordure des groupes et parties"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    setMinimalistGroupsMode(v => {
                                      const next = !v;
                                      if (next) {
                                        setInlineGroupEdit(null);
                                        setPartTemplateAssignTarget(null);
                                        setPartGroupSelectionId(null);
                                        setPartGroupSelectionAyat(null);
                                      }
                                      return next;
                                    });
                                  }}
                                  style={{
                                    fontSize: 12, padding: iconPad, minWidth: minW,
                                    borderColor: minimalistGroupsMode ? "rgba(62,184,160,0.65)" : "rgba(255,255,255,0.18)",
                                    color: minimalistGroupsMode ? "var(--teal,#56d4bc)" : "var(--text2)",
                                    background: minimalistGroupsMode ? "rgba(62,184,160,0.14)" : "transparent",
                                    fontWeight: 700, lineHeight: 1.2,
                                  }}
                                >
                                  <span aria-hidden="true">▫</span>
                                </button>
                              </EditableUiSlot>
                            </>
                          );
                        };

                        if (isRailMode) {
                          return (
                            <EditableUiSlot elementId="ayatInlineGroupToolbar" inline={false}>
                              <div
                                dir="ltr"
                                className={`ayat-inline-icons-rail is-${inlineIconsPosition}${submenuAnimationEnabled ? " is-animated" : " no-anim"}`}
                                data-testid={`ayat-inline-group-toolbar-${ayat.numberInSurah}`}
                                data-icons-position={inlineIconsPosition}
                                onClick={e => e.stopPropagation()}
                              >
                                {renderInlineIconButtons(true)}
                              </div>
                            </EditableUiSlot>
                          );
                        }

                        const panelBorder = hasActiveSelectionHere
                          ? `1px solid ${activeSelGroup?.color || "var(--gold2)"}`
                          : (hasActiveTemplateAssignHere
                            ? `1px solid ${activeAssignTemplate?.color || "#c878ff"}`
                            : (isDeletePartModeHere
                              ? "1px solid rgba(224,90,90,0.65)"
                              : "1px solid rgba(255,255,255,0.08)"));
                        const panelBg = (hasActiveSelectionHere || hasActiveTemplateAssignHere)
                          ? "rgba(201,168,76,0.08)"
                          : (isDeletePartModeHere ? "rgba(224,90,90,0.09)" : "rgba(19, 22, 31, 0.55)");

                        const renderTemplateAssignBannerNode = () => {
                          if (!hasActiveTemplateAssignHere) return null;
                          const tplColor = activeAssignTemplate?.color || "#c878ff";
                          const linkedPartsCount = (ld.parts || []).filter(p => p?.templateId === activeAssignTemplate.id).length;
                          return (
                            <div
                              data-testid={`inline-template-assign-banner-${ayat.numberInSurah}`}
                              role="status"
                              style={{
                                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap",
                                paddingTop: 6, borderTop: `1px solid ${tplColor}40`,
                                fontSize: 10.5, color: "var(--text2)", lineHeight: 1.4,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", minWidth: 0 }}>
                                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: tplColor, flexShrink: 0 }} />
                                <span style={{ fontWeight: 600, color: tplColor }}>{activeAssignTemplate.name}</span>
                                <span aria-hidden="true" style={{ color: "var(--text3)" }}>·</span>
                                <span style={{ fontVariantNumeric: "tabular-nums", color: "var(--text2)" }}>
                                  {linkedPartsCount} partie{linkedPartsCount > 1 ? "s" : ""} associée{linkedPartsCount > 1 ? "s" : ""}
                                </span>
                                <span aria-hidden="true" style={{ color: "var(--text3)" }}>·</span>
                                <span style={{ fontSize: 10, color: "var(--text3)" }}>
                                  Cliquez une partie pour associer ou retirer (Échap pour quitter)
                                </span>
                              </div>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`inline-stop-template-assign-${ayat.numberInSurah}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  setPartTemplateAssignTarget(null);
                                  showInlineGroupFeedback(ayatCompositeKey, {
                                    icon: "✓",
                                    message: `Association terminée pour le modèle « ${activeAssignTemplate?.name || "Modèle"} ».`,
                                    color: tplColor,
                                  }, 4000);
                                }}
                                style={{ fontSize: 9.5, padding: "4px 10px", borderColor: tplColor, color: tplColor, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}
                              >Terminer</button>
                            </div>
                          );
                        };

                        const inlineSubControlsNode = controlsExpanded ? (
                          <div className="inline-group-subcontrols-list" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            {hasActiveSelectionHere && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`inline-stop-group-selection-${ayat.numberInSurah}`}
                                onClick={e => {
                                  e.stopPropagation();
                                  setPartGroupSelectionId(null);
                                  setPartGroupSelectionAyat(null);
                                  showInlineGroupFeedback(ayatCompositeKey, {
                                    icon: "✓",
                                    message: `Sélection terminée pour « ${activeSelGroup?.name || "Bloc"} ».`,
                                    color: activeSelGroup?.color || "var(--teal)",
                                  }, 4000);
                                }}
                                style={{ fontSize: 9.5, padding: "4px 10px", borderColor: "var(--gold2)", color: "var(--gold2)", whiteSpace: "nowrap" }}
                              >Terminer</button>
                            )}
                            {globalPartTemplates.length > 0 && hasPartsForAyat && !isCreatingGroupHere && (
                              <EditableUiSlot elementId="partTemplatePicker" inline={true}>
                                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--text3)", whiteSpace: "nowrap" }}>
                                  {activeAssignTemplate && (
                                    <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: activeAssignTemplate.color || "#c878ff", flexShrink: 0 }} />
                                  )}
                                  <span>Modèle</span>
                                  <select
                                    data-testid={`inline-assign-template-select-${ayat.numberInSurah}`}
                                    aria-label="Choisir une partie modèle à associer à une partie"
                                    value={activeAssignTemplate?.id || ""}
                                    onClick={e => e.stopPropagation()}
                                    onChange={e => {
                                      e.stopPropagation();
                                      const nextTemplateId = e.target.value;
                                      if (!nextTemplateId) {
                                        setPartTemplateAssignTarget(null);
                                        return;
                                      }
                                      const chosen = partTemplateCatalog.get(nextTemplateId);
                                      if (!chosen) return;
                                      setInlineGroupCreate(null);
                                      setInlineGroupEdit(null);
                                      setPartGroupSelectionId(null);
                                      setPartGroupSelectionAyat(null);
                                      setPartSelectAyat(null);
                                      setPartSelectStep(null);
                                      setPartSelectStart(null);
                                      setPartSelectGroupId(null);
                                      setPartTemplateAssignTarget({ ayatKey: ayatCompositeKey, templateId: nextTemplateId });
                                      showInlineGroupFeedback(ayatCompositeKey, {
                                        icon: "✓",
                                        message: `Mode association actif pour « ${chosen.name} » — cliquez une partie dans l’ayat.`,
                                        color: chosen.color || "#c878ff",
                                        dismissKey: "template_assign_active",
                                      }, 5000);
                                    }}
                                    style={{
                                      maxWidth: 185, minWidth: 128, fontSize: 10, padding: "4px 8px", minHeight: 26,
                                      borderRadius: 6, background: "var(--surface)", color: activeAssignTemplate ? (activeAssignTemplate.color || "#c878ff") : "var(--text2)",
                                      border: activeAssignTemplate ? `1px solid ${activeAssignTemplate.color || "#c878ff"}` : "1px solid var(--border2)",
                                    }}
                                  >
                                    <option value="">Associer un modèle…</option>
                                    {globalPartTemplates.map(template => (
                                      <option key={template.id} value={template.id}>{template.name}</option>
                                    ))}
                                  </select>
                                </label>
                              </EditableUiSlot>
                            )}
                            {!isCreatingGroupHere && !isOtherSurah && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`inline-create-part-btn-${ayat.numberInSurah}`}
                                title={nextAvail < ayatWords.length
                                  ? "Découper une nouvelle partie en cliquant sur le 1er puis le dernier mot"
                                  : "Tous les mots de cet ayat sont déjà découpés en parties"}
                                onClick={e => {
                                  e.stopPropagation();
                                  if (nextAvail >= ayatWords.length) {
                                    showInlineGroupFeedback(ayatCompositeKey, {
                                      icon: "ℹ",
                                      message: "Tous les mots de cet ayat sont déjà découpés en parties.",
                                      color: "#c9a84c",
                                    }, 4500);
                                    return;
                                  }
                                  setInlineGroupCreate(null);
                                  setInlineGroupEdit(null);
                                  setPartGroupSelectionId(null);
                                  setPartGroupSelectionAyat(null);
                                  setPartTemplateAssignTarget(null);
                                  setPartDeleteAyatKey(null);
                                  setPartSelectGroupId(null);
                                  closeDiscoveryWithTransition(ayatCompositeKey);
                                  setInlineReviseModeByAyat(prev => ({ ...prev, [ayatCompositeKey]: false }));
                                  setPartSelectAyat(ayat.numberInSurah);
                                  setPartSelectStep("start");
                                  setPartSelectStart(null);
                                  showInlineGroupFeedback(ayatCompositeKey, {
                                    icon: "✂",
                                    message: "Découpage actif — cliquez le 1er puis le dernier mot dans l’ayat.",
                                    color: "#c9a84c",
                                    dismissKey: "part_split_active",
                                  }, 6000);
                                }}
                                style={{
                                  fontSize: 9, padding: "2px 8px",
                                  borderColor: nextAvail < ayatWords.length ? "rgba(201,168,76,0.5)" : "rgba(255,255,255,0.16)",
                                  color: nextAvail < ayatWords.length ? "var(--gold2)" : "var(--text3)",
                                  opacity: nextAvail < ayatWords.length ? 1 : 0.65,
                                }}
                              >＋ Nouvelle partie</button>
                            )}
                            {hasPartsForAyat && !isCreatingGroupHere && (
                              <EditableUiSlot elementId="ayatInlinePartDelete" inline={true}>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-delete-part-mode-btn-${ayat.numberInSurah}`}
                                  aria-pressed={isDeletePartModeHere}
                                  title={isDeletePartModeHere
                                    ? "Terminer la suppression de parties par clic"
                                    : "Activer la suppression par clic sur une partie existante"}
                                  onClick={e => {
                                    e.stopPropagation();
                                    if (isDeletePartModeHere) {
                                      setPartDeleteAyatKey(null);
                                      showInlineGroupFeedback(ayatCompositeKey, {
                                        icon: "✓",
                                        message: "Mode suppression de partie terminé.",
                                        color: "#3eb8a0",
                                      }, 3500);
                                    } else {
                                      setInlineGroupCreate(null);
                                      setInlineGroupEdit(null);
                                      setPartGroupSelectionId(null);
                                      setPartGroupSelectionAyat(null);
                                      setPartTemplateAssignTarget(null);
                                      setPartSelectAyat(null);
                                      setPartSelectStep(null);
                                      setPartSelectStart(null);
                                      setPartSelectGroupId(null);
                                      setPartDeleteAyatKey(ayatCompositeKey);
                                      showInlineGroupFeedback(ayatCompositeKey, {
                                        icon: "🗑",
                                        message: "Mode suppression actif — cliquez une partie dans l’ayat pour la supprimer.",
                                        color: "#e05a5a",
                                        dismissKey: "part_delete_active",
                                      }, 5500);
                                    }
                                  }}
                                  style={{
                                    fontSize: 9,
                                    padding: "2px 8px",
                                    borderColor: isDeletePartModeHere ? "#e05a5a" : "rgba(224,90,90,0.42)",
                                    color: isDeletePartModeHere ? "#fff" : "#e05a5a",
                                    background: isDeletePartModeHere ? "rgba(224,90,90,0.28)" : "rgba(224,90,90,0.08)",
                                    fontWeight: isDeletePartModeHere ? 700 : 500,
                                  }}
                                >{isDeletePartModeHere ? "✓ Fin suppr. partie" : "🗑 Supprimer partie"}</button>
                              </EditableUiSlot>
                            )}
                            {aideMemoireClickModes[ayat.numberInSurah] === "wordColor" && (
                              <>
                                <EditableUiSlot elementId="wordTypesColoring" inline={true}>
                                  <div
                                    data-testid={`inline-word-types-bar-${ayat.numberInSurah}`}
                                    onClick={e => e.stopPropagation()}
                                    style={{ display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}
                                  >
                                    <button
                                      type="button"
                                      className="btn-small"
                                      data-testid={`inline-word-type-chip-${ayat.numberInSurah}-free`}
                                      aria-pressed={!selectedGlobalWordTypeId}
                                      onClick={e => {
                                        e.stopPropagation();
                                        setSelectedGlobalWordTypeId(null);
                                      }}
                                      style={{
                                        fontSize: 9, padding: "2px 7px",
                                        borderColor: !selectedGlobalWordTypeId ? selectedGlobalWordColor : "rgba(255,255,255,0.16)",
                                        color: !selectedGlobalWordTypeId ? selectedGlobalWordColor : "var(--text3)",
                                        background: !selectedGlobalWordTypeId ? `${selectedGlobalWordColor}20` : "transparent",
                                      }}
                                    >🎨 Libre</button>
                                    {(Array.isArray(globalWordTypes) ? globalWordTypes : []).map(typeItem => {
                                      const activeTypeChip = selectedGlobalWordTypeId === typeItem.id;
                                      return (
                                        <button
                                          key={typeItem.id}
                                          type="button"
                                          className="btn-small"
                                          data-testid={`inline-word-type-chip-${ayat.numberInSurah}-${typeItem.id}`}
                                          aria-pressed={activeTypeChip}
                                          onClick={e => {
                                            e.stopPropagation();
                                            setSelectedGlobalWordTypeId(typeItem.id);
                                          }}
                                          style={{
                                            fontSize: 9, padding: "2px 7px",
                                            display: "inline-flex", alignItems: "center", gap: 4,
                                            borderColor: activeTypeChip ? typeItem.color : `${typeItem.color}55`,
                                            color: activeTypeChip ? "#fff" : typeItem.color,
                                            background: activeTypeChip ? `${typeItem.color}36` : `${typeItem.color}12`,
                                            fontWeight: activeTypeChip ? 700 : 500,
                                          }}
                                        >
                                          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: typeItem.color, flexShrink: 0 }} />
                                          <span>{typeItem.name}</span>
                                          <span style={{ opacity: 0.72, fontSize: 8 }}>{Array.isArray(typeItem.words) ? typeItem.words.length : 0}</span>
                                        </button>
                                      );
                                    })}
                                    <button
                                      type="button"
                                      className="btn-small"
                                      data-testid={`inline-manage-word-types-${ayat.numberInSurah}`}
                                      title="Créer, modifier ou supprimer des types de mots"
                                      onClick={e => {
                                        e.stopPropagation();
                                        setGlobalWordColorsModalTarget({
                                          standalone: false,
                                          tab: "types",
                                          surahNum: ayatSurahNum,
                                          ayatNum: ayat.numberInSurah,
                                          ayatKey: ayatCompositeKey,
                                          words: ayatWords,
                                        });
                                      }}
                                      style={{ fontSize: 9, padding: "2px 7px", borderColor: "rgba(255,255,255,0.18)", color: "var(--text2)" }}
                                    >⚙ Types</button>
                                  </div>
                                </EditableUiSlot>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-stop-word-color-mode-${ayat.numberInSurah}`}
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleSetAideMemoireClickMode(ayat.numberInSurah, null);
                                    showInlineGroupFeedback(ayatCompositeKey, {
                                      icon: "✓",
                                      message: "Mode coloration globale des mots terminé.",
                                      color: activeGlobalWordType?.color || selectedGlobalWordColor,
                                    }, 4000);
                                  }}
                                  style={{ fontSize: 9, padding: "2px 8px", borderColor: activeGlobalWordType?.color || selectedGlobalWordColor, color: activeGlobalWordType?.color || selectedGlobalWordColor }}
                                >✓ Fin coloration</button>
                              </>
                            )}
                            {!isCreatingGroupHere && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`inline-create-group-btn-${ayat.numberInSurah}`}
                                title="Créer un groupe local propre à cet ayat"
                                onClick={e => {
                                  e.stopPropagation();
                                  setInlineGroupEdit(null);
                                  setInlineGroupCreate({
                                    ayatKey: ayatCompositeKey,
                                    name: "",
                                    color: INLINE_GROUP_PALETTE[catalogEntries.length % INLINE_GROUP_PALETTE.length],
                                  });
                                }}
                                style={{ fontSize: 9, padding: "2px 8px", borderColor: "rgba(91,200,245,0.45)", color: "#5bc8f5" }}
                              >＋ Nouveau groupe</button>
                            )}
                          </div>
                        ) : null;

                        const subControlsCollapsibleAndPortalNode = (
                          <>
                            <AnimatedCollapsible
                              isOpen={!shouldDockSubControlsHere && controlsExpanded}
                              testId={`inline-group-controls-collapsible-${ayat.numberInSurah}`}
                            >
                              {!shouldDockSubControlsHere ? inlineSubControlsNode : null}
                            </AnimatedCollapsible>
                            {shouldDockSubControlsHere && createPortal(
                              <div
                                className={`ayat-inline-right-dock-section ayat-inline-right-dock-section--groups${submenuAnimationEnabled ? " is-animated" : " no-anim"}`}
                                data-testid={`inline-right-dock-controls-${ayat.numberInSurah}`}
                                onClick={e => e.stopPropagation()}
                              >
                                {inlineSubControlsNode}
                              </div>,
                              inlineRightDockEl
                            )}
                          </>
                        );

                        const createGroupCollapsibleNode = (
                          <AnimatedCollapsible isOpen={isCreatingGroupHere}>
                            {isCreatingGroupHere ? (
                              <div
                                data-testid={`inline-create-group-form-${ayat.numberInSurah}`}
                                style={{
                                  display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap",
                                  paddingTop: 5, borderTop: "1px solid rgba(255,255,255,0.08)",
                                }}
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  maxLength={60}
                                  data-testid={`inline-create-group-name-input-${ayat.numberInSurah}`}
                                  aria-label="Nom du nouveau groupe"
                                  placeholder={`Nom du groupe (ex : Bloc ${catalogEntries.length + 1})`}
                                  value={inlineGroupCreate.name}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setInlineGroupCreate(curr => curr ? { ...curr, name: val } : curr);
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleCreateInlineGroup(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, {
                                        name: inlineGroupCreate.name,
                                        color: inlineGroupCreate.color,
                                        hasParts: hasPartsForAyat,
                                        existingCount: catalogEntries.length,
                                      });
                                    }
                                    if (e.key === "Escape") {
                                      e.preventDefault();
                                      setInlineGroupCreate(null);
                                    }
                                  }}
                                  style={{
                                    flex: "1 1 160px", minWidth: 120, padding: "4px 8px", borderRadius: 5,
                                    border: `1px solid ${inlineGroupCreate.color || "#5bc8f5"}`,
                                    background: "var(--surface2)", color: "var(--text)", fontSize: 10.5,
                                  }}
                                />
                                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                  {INLINE_GROUP_PALETTE.map(swatch => {
                                    const activeSwatch = (inlineGroupCreate.color || "").toLowerCase() === swatch.toLowerCase();
                                    return (
                                      <button
                                        key={swatch}
                                        type="button"
                                        aria-label={`Choisir la couleur ${swatch}`}
                                        onClick={e => {
                                          e.stopPropagation();
                                          setInlineGroupCreate(curr => curr ? { ...curr, color: swatch } : curr);
                                        }}
                                        style={{
                                          width: 16, height: 16, borderRadius: 4, border: activeSwatch ? "2px solid #fff" : "1px solid rgba(255,255,255,0.25)",
                                          background: swatch, cursor: "pointer", padding: 0,
                                          boxShadow: activeSwatch ? `0 0 0 2px ${swatch}88` : "none",
                                        }}
                                      />
                                    );
                                  })}
                                  <input
                                    type="color"
                                    aria-label="Couleur personnalisée du nouveau groupe"
                                    data-testid={`inline-create-group-color-${ayat.numberInSurah}`}
                                    value={inlineGroupCreate.color || "#5bc8f5"}
                                    onChange={e => {
                                      const val = e.target.value;
                                      setInlineGroupCreate(curr => curr ? { ...curr, color: val } : curr);
                                    }}
                                    style={{ width: 22, height: 18, padding: 0, border: 0, background: "transparent", cursor: "pointer" }}
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-create-group-submit-${ayat.numberInSurah}`}
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleCreateInlineGroup(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, {
                                      name: inlineGroupCreate.name,
                                      color: inlineGroupCreate.color,
                                      hasParts: hasPartsForAyat,
                                      existingCount: catalogEntries.length,
                                    });
                                  }}
                                  style={{ fontSize: 9.5, padding: "3px 9px", borderColor: inlineGroupCreate.color || "#5bc8f5", color: inlineGroupCreate.color || "#5bc8f5", fontWeight: 700 }}
                                >✓ Créer</button>
                                <button
                                  type="button"
                                  className="btn-small"
                                  data-testid={`inline-create-group-cancel-${ayat.numberInSurah}`}
                                  aria-label="Annuler la création du groupe"
                                  onClick={e => { e.stopPropagation(); setInlineGroupCreate(null); }}
                                  style={{ fontSize: 9.5, padding: "3px 7px" }}
                                >✕</button>
                              </div>
                            ) : null}
                          </AnimatedCollapsible>
                        );

                        if (isBottomMode) {
                          const hasVisibleBottomBox = hasActiveSelectionHere || isDeletePartModeHere || hasActiveTemplateAssignHere || isCreatingGroupHere || (controlsExpanded && !shouldDockSubControlsHere);
                          if (!hasVisibleBottomBox && !shouldDockSubControlsHere) return null;
                          if (!hasVisibleBottomBox && shouldDockSubControlsHere) {
                            return createPortal(
                              <div
                                className={`ayat-inline-right-dock-section ayat-inline-right-dock-section--groups${submenuAnimationEnabled ? " is-animated" : " no-anim"}`}
                                data-testid={`inline-right-dock-controls-${ayat.numberInSurah}`}
                                onClick={e => e.stopPropagation()}
                              >
                                {inlineSubControlsNode}
                              </div>,
                              inlineRightDockEl
                            );
                          }
                          return (
                            <div
                              dir="ltr"
                              className={`inline-group-toolbar-panel is-bottom-contextual${submenuAnimationEnabled ? " inline-mode-transition" : ""}`}
                              data-testid={`ayat-inline-contextual-panel-${ayat.numberInSurah}`}
                              data-icons-position={inlineIconsPosition}
                              onClick={e => e.stopPropagation()}
                              style={{
                                display: "flex", flexDirection: "column", gap: 5, width: "100%", boxSizing: "border-box",
                                marginTop: 6, marginBottom: 0,
                                padding: "5px 8px", borderRadius: 8,
                                border: panelBorder,
                                background: panelBg,
                              }}
                            >
                              <AnimatedCollapsible isOpen={hasActiveSelectionHere || isDeletePartModeHere}>
                                {(hasActiveSelectionHere || isDeletePartModeHere) ? (
                                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 9.5, fontFamily: "'Cinzel',serif", color: "var(--text3)" }}>
                                    {hasActiveSelectionHere && (
                                      <span style={{ color: activeSelGroup?.color || "var(--gold2)", fontWeight: 700 }}>
                                        Sélection : {activeSelGroup?.name || "Bloc"} (cliquer une partie)
                                      </span>
                                    )}
                                    {isDeletePartModeHere && (
                                      <span style={{ color: "#e05a5a", fontWeight: 700 }}>
                                        Suppression active : cliquer une partie pour la supprimer
                                      </span>
                                    )}
                                  </div>
                                ) : null}
                              </AnimatedCollapsible>
                              <AnimatedCollapsible isOpen={hasActiveTemplateAssignHere}>
                                {renderTemplateAssignBannerNode()}
                              </AnimatedCollapsible>
                              {subControlsCollapsibleAndPortalNode}
                              {createGroupCollapsibleNode}
                            </div>
                          );
                        }

                        return (
                          <EditableUiSlot elementId="ayatInlineGroupToolbar" inline={false}>
                            <div
                              dir="ltr"
                              className="inline-group-toolbar-panel"
                              data-testid={`ayat-inline-group-toolbar-${ayat.numberInSurah}`}
                              data-icons-position={inlineIconsPosition}
                              data-toolbar-anim={submenuAnimationEnabled ? "on" : "off"}
                              onClick={e => e.stopPropagation()}
                              style={{
                                display: "flex", flexDirection: "column", gap: 5, width: "100%", boxSizing: "border-box",
                                marginBottom: 6, padding: "5px 8px", borderRadius: 8,
                                border: panelBorder,
                                background: panelBg,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", width: "100%" }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 9.5, fontFamily: "'Cinzel',serif", color: "var(--text3)", minWidth: 0 }}>
                                  {renderInlineIconButtons(false)}
                                  {hasActiveSelectionHere && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span style={{ color: activeSelGroup?.color || "var(--gold2)", fontWeight: 700 }}>
                                        Sélection : {activeSelGroup?.name || "Bloc"} (cliquer une partie)
                                      </span>
                                    </>
                                  )}
                                  {isDeletePartModeHere && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span style={{ color: "#e05a5a", fontWeight: 700 }}>
                                        Suppression active : cliquer une partie pour la supprimer
                                      </span>
                                    </>
                                  )}
                                </div>
                               </div>
                               <AnimatedCollapsible isOpen={hasActiveTemplateAssignHere}>
                                 {renderTemplateAssignBannerNode()}
                               </AnimatedCollapsible>
                               {subControlsCollapsibleAndPortalNode}
                               {createGroupCollapsibleNode}
                            </div>
                          </EditableUiSlot>
                        );
                      };

                      const renderAyatText = () => {
                        const hasToolbarDuringPlay = inlineToolbarHasPartsArg !== null;
                        const playingTextClassName = (hasToolbarDuringPlay || hasFeedbackHere) ? "playing-arabic-inline-text" : "ayat-arabic";
                        const wrapPlayingWithInlineControls = (playingNode) => {
                          if (!hasToolbarDuringPlay && !hasFeedbackHere) return playingNode;
                          return (
                            <div
                              className={`ayat-arabic${submenuAnimationEnabled ? " inline-mode-transition" : ""}`}
                              data-controls-placement={inlineIconsPosition}
                              data-letter-highlight-playing="true"
                            >
                              {inlineIconsPosition === "center" && renderInlineGroupFeedbackBanner()}
                              {inlineIconsPosition === "center" && hasToolbarDuringPlay && renderInlineGroupToolbar(Boolean(inlineToolbarHasPartsArg), "full")}
                              {playingNode}
                              {inlineIconsPosition !== "center" && hasToolbarDuringPlay && renderInlineGroupToolbar(Boolean(inlineToolbarHasPartsArg), "bottom")}
                              {inlineIconsPosition !== "center" && renderInlineGroupFeedbackBanner()}
                            </div>
                          );
                        };
                        if (isPlaying && ts && enableLetterByLetter && !isAudioMuteModeHere)
                          return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="main" silencedWordIndices={highlightedSilence.combinedIndices} silenceMode={silenceMode} isGlobalSilence={Boolean(silenceWordsToRevise)} showQalqala={effectiveTajweed.showQalqala} showMadd={effectiveTajweed.showMadd} showIzhar={effectiveTajweed.showIzhar} showIdgham={effectiveTajweed.showIdgham} showIkhfa={effectiveTajweed.showIkhfa} showIqlab={effectiveTajweed.showIqlab} showGhunnah={effectiveTajweed.showGhunnah} showShadda={effectiveTajweed.showShadda} showTajweedTone={effectiveTajweed.showTajweedTone} palette={effectiveTajweed.palette} customColors={effectiveTajweed.customColors} colors={effectiveTajweed.colors} />);
                        if (playingPart?.ayatNum === ayat.numberInSurah && ts && enableLetterByLetter)
                          return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="part" playingPart={playingPart} ld={ld} silencedWordIndices={highlightedSilence.combinedIndices} silenceMode={silenceMode} isGlobalSilence={Boolean(silenceWordsToRevise)} showQalqala={effectiveTajweed.showQalqala} showMadd={effectiveTajweed.showMadd} showIzhar={effectiveTajweed.showIzhar} showIdgham={effectiveTajweed.showIdgham} showIkhfa={effectiveTajweed.showIkhfa} showIqlab={effectiveTajweed.showIqlab} showGhunnah={effectiveTajweed.showGhunnah} showShadda={effectiveTajweed.showShadda} showTajweedTone={effectiveTajweed.showTajweedTone} palette={effectiveTajweed.palette} customColors={effectiveTajweed.customColors} colors={effectiveTajweed.colors} />);
                        if (localPlaying?.ayatNum === ayat.numberInSurah && ts && enableLetterByLetter)
                          return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="local" silencedWordIndices={highlightedSilence.combinedIndices} silenceMode={silenceMode} isGlobalSilence={Boolean(silenceWordsToRevise)} showQalqala={effectiveTajweed.showQalqala} showMadd={effectiveTajweed.showMadd} showIzhar={effectiveTajweed.showIzhar} showIdgham={effectiveTajweed.showIdgham} showIkhfa={effectiveTajweed.showIkhfa} showIqlab={effectiveTajweed.showIqlab} showGhunnah={effectiveTajweed.showGhunnah} showShadda={effectiveTajweed.showShadda} showTajweedTone={effectiveTajweed.showTajweedTone} palette={effectiveTajweed.palette} customColors={effectiveTajweed.customColors} colors={effectiveTajweed.colors} />);

                        if (unifiedInlineMode) {
                          const discoveryWordDecorations = ayatWords.map((w, wi) => {
                            const isUnk = unkIndices.has(wi);
                            const isHl = hlIndices.has(wi);
                            const isRevW = revWordSet === "all" || Boolean(revWordSet && revWordSet.has(wi));
                            const wRevChars = isRevW ? revChars[wi] : null;
                            const wRevDate = isRevW ? getWordReviseDate(ld, wi) : null;
                            const timeColor = isRevW ? getReviseTimeColor(wRevDate) : null;
                            const globalWordColor = globalWordColors[normalizeAr(w)] || null;
                            const phraseMatch = phraseWordMap?.get(wi) || null;
                            const rootHighlight = resolveWordRootHighlight({ word: w, rootMap: rootHighlightMap, getRoot: arabicRoot });
                            const resolvedStyle = resolveGlobalWordStyle({
                              word: w,
                              wbwWord: Array.isArray(ayatWbw) ? ayatWbw[wi] : ayatWbw?.[wi],
                              globalWordColors,
                              globalWordStyles,
                              globalWordRules,
                              globalWordTypes: activeWordTypes,
                              wordTypeMap: activeWordTypeMap,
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
                            const tajweedChars = hasAnyTajweed && (effectiveTajweed.priority || (!isUnk && !isHl && !accentColor))
                              ? getTajweedWordCharEntries(w, wi, ayatTajweedCtx, effectiveTajweed)
                              : null;
                            const pi = wordPartMap[wi];
                            const partObj = pi !== undefined ? (ld.parts || [])[pi] : null;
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
                              templateName: uiElementsVisibility.partTemplatePicker !== false ? (tplObj?.name || null) : null,
                              templateColor: tplObj?.color || null,
                            } : null;
                            return {
                              wbwHint: Array.isArray(ayatWbw) ? ayatWbw[wi] : ayatWbw?.[wi],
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
                          const inlineToolbarMode = inlineIconsPosition === "center" ? "full" : "bottom";
                          const unifiedToolbar = unifiedInlineMode === "discovery" || unifiedInlineMode === "audioMute" || unifiedInlineMode === "wordColor" || unifiedInlineMode === "revise"
                            ? renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, inlineToolbarMode)
                            : unifiedInlineMode === "reading"
                              ? ((isOpen || isCreatingGroupHere) ? renderInlineGroupToolbar(false, inlineToolbarMode) : null)
                              : null;
                          return (
                            <InlineWordDiscovery
                              ayatNum={ayat.numberInSurah}
                              mode={unifiedInlineMode}
                              controlsPlacement={inlineIconsPosition}
                              words={ayatWords}
                              revealedSet={discoverySnap?.revealedSet}
                              wbwWords={ayatWbw}
                              wordDecorations={discoveryWordDecorations}
                              partGroups={localPartGroupsForAyat}
                              groupCatalog={[...partGroupCatalog.values()]}
                              showParts={showParts}
                              discoveryShowParts={discoveryShowParts}
                              onToggleDiscoveryShowParts={() => setDiscoveryShowParts(v => !v)}
                              minimalistGroupsMode={minimalistGroupsMode}
                              animEnabled={submenuAnimationEnabled}
                              isClosing={unifiedInlineMode === "discovery" && isDiscoveryClosingHere}
                              reviseMode={isReviseModeHere}
                              onWordAction={handleInlineWordClick}
                              isSelecting={isSelecting}
                              partSelectStep={partSelectStep}
                              partSelectStart={partSelectStart}
                              partSelectGroupId={partSelectGroupId}
                              nextAvail={nextAvail}
                              wordsInParts={wordsInParts}
                              selectedGlobalWordColor={selectedGlobalWordColor}
                              activeWordType={wordTypesVisible ? activeGlobalWordType : null}
                              onToggleReviseMode={() =>
                                setInlineReviseModeByAyat(prev => ({
                                  ...prev,
                                  [ayatCompositeKey]: !prev[ayatCompositeKey],
                                }))
                              }
                              onToggleReviseWord={(wi) =>
                                setLData(ayatSurahNum, ayat.numberInSurah, d =>
                                  toggleWordInRevision(d, wi, ayatWords.length)
                                )
                              }
                              feedbackBanner={renderInlineGroupFeedbackBanner()}
                              toolbar={unifiedToolbar}
                              onToggleWord={(wi) =>
                                setInlineDiscoveryByAyat(prev =>
                                  toggleDiscoveryWordIndex(prev, ayatCompositeKey, wi, ayatWords.length)
                                )
                              }
                              onRevealNext={() =>
                                setInlineDiscoveryByAyat(prev =>
                                  revealNextDiscoveryWord(prev, ayatCompositeKey, ayatWords.length)
                                )
                              }
                              onHideLast={() =>
                                setInlineDiscoveryByAyat(prev =>
                                  hideLastDiscoveryWord(prev, ayatCompositeKey, ayatWords.length)
                                )
                              }
                              onRevealAll={() =>
                                setInlineDiscoveryByAyat(prev =>
                                  revealAllDiscoveryWords(prev, ayatCompositeKey, ayatWords.length)
                                )
                              }
                              onHideAll={() =>
                                setInlineDiscoveryByAyat(prev =>
                                  hideAllDiscoveryWords(prev, ayatCompositeKey)
                                )
                              }
                              onClose={() => closeDiscoveryWithTransition(ayatCompositeKey)}
                              dockSubControlsToEl={isInlineDockOwner && isInlineDockActive ? inlineRightDockEl : null}
                              onDeletePart={(partMetaOrId) => {
                                const targetId = typeof partMetaOrId === "object" ? partMetaOrId?.id : partMetaOrId;
                                const targetPart = (ld.parts || []).find(p => String(p?.id ?? "") === String(targetId ?? ""));
                                if (targetPart) {
                                  handleDeleteInlinePart(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, targetPart, ld);
                                }
                              }}
                              canDeletePartsInline={isOpen && showInlineGroupControls && !minimalistGroupsMode && uiElementsVisibility.ayatInlinePartDelete !== false}
                              isPartDeleteMode={partDeleteAyatKey === ayatCompositeKey}
                              globalSilencedSet={globalSilencedSetHere}
                              globalSilenceMode={silenceMode}
                              audioMuteState={isAudioMuteModeHere ? {
                                isPlaying,
                                hasTimestamps: hasTsHere,
                                silencedSet: silencedWordSetHere,
                                silenceMode,
                                onToggleMuteWord: (wi) => {
                                  dispatch(playerActions.toggleCustomSilencedWord({
                                    key: ayatCompositeKey,
                                    wordIndex: wi,
                                  }));
                                },
                                onTogglePlay: () => {
                                  if (isPlaying) {
                                    safePauseAudio(mainAudioRef.current);
                                    setIsMainPlaying(false);
                                    return;
                                  }
                                  if (globalIdx < 0) {
                                    showToast("Lecture directe disponible sur la sourate active.", "info");
                                    return;
                                  }
                                  currentMainAyatKeyRef.current = ayatCompositeKey;
                                  currentInlineMuteIntervalsRef.current = computeSilenceIntervals(ts, silencedWordsForAyat);
                                  playMainAyat(globalIdx);
                                  setIsMainPlaying(true);
                                  playWhenReady();
                                },
                                onToggleSilenceMode: () => {
                                  dispatch(playerActions.setSilenceMode(silenceMode === "skip" ? "mute" : "skip"));
                                },
                                onMuteAll: () => {
                                  dispatch(playerActions.setCustomSilencedWords({
                                    key: ayatCompositeKey,
                                    wordIndices: ayatWords.map((_, idx) => idx),
                                  }));
                                },
                                onClearAll: () => {
                                  dispatch(playerActions.clearCustomSilencedWords(ayatCompositeKey));
                                },
                                onClose: () => {
                                  setInlineAudioMuteByAyat(prev => ({ ...prev, [ayatCompositeKey]: false }));
                                },
                              } : null}
                            />
                          );
                        }

                        // When not in word-select/aide-memoire/custom annotation mode and row is closed: use ArabicHighlightedStatic for fast virtual scrolling
                        if (!showWordButtons && !showPartColors && !hasAnnotations) {
                          return (
                            <ArabicHighlightedStatic
                              text={ayat.text}
                              timestamps={ts && enableTimestamps ? ts : null}
                              currentMs={-1}
                              silencedWordIndices={highlightedSilence.combinedIndices}
                              silenceMode={silenceMode}
                              isGlobalSilence={Boolean(silenceWordsToRevise)}
                              showQalqala={effectiveTajweed.showQalqala}
                              showMadd={effectiveTajweed.showMadd}
                              showIzhar={effectiveTajweed.showIzhar}
                              showIdgham={effectiveTajweed.showIdgham}
                              showIkhfa={effectiveTajweed.showIkhfa}
                              showIqlab={effectiveTajweed.showIqlab}
                              showGhunnah={effectiveTajweed.showGhunnah}
                              showTajweedTone={effectiveTajweed.showTajweedTone}
                              showShadda={effectiveTajweed.showShadda}
                              palette={effectiveTajweed.palette}
                              customColors={effectiveTajweed.customColors}
                              colors={effectiveTajweed.colors}
                              tajweedColorsEnabled={effectiveTajweed.enabled}
                              deferTajweedUntilVisible={!isVirtualized}
                              wrapWordsWithIndex={fsExitAyatKey === ayatCompositeKey}
                            />
                          );
                        }

                        const renderInteractiveWordSpan = (w, wi, trailingSpace = "") => {
                          const isGlobalSilencedW = Boolean(globalSilencedSetHere?.has(wi));
                          const globalSilenceClass = isGlobalSilencedW ? "is-silenced-word is-global-silenced-word" : undefined;
                          const globalSilenceProps = isGlobalSilencedW ? {
                            "data-silenced": "true",
                            "data-global-silenced": "true",
                            "data-silence-mode": silenceMode,
                          } : {};
                          const globalSilenceBadge = isGlobalSilencedW ? (
                            <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
                          ) : null;
                          const globalSilenceNote = isGlobalSilencedW
                            ? (silenceMode === "skip" ? " · 🔇 Sauté (lecteur global)" : " · 🔇 Passé sous silence (lecteur global)")
                            : "";

                          if (isReviseModeHere) {
                            const isRevWordHere = revWordSet === "all" || Boolean(revWordSet && revWordSet.has(wi));
                            const wRevDateHere = isRevWordHere ? getWordReviseDate(ld, wi) : null;
                            const timeColorHere = isRevWordHere ? getReviseTimeColor(wRevDateHere) : null;
                            const gColorHere = globalWordColors[normalizeAr(w)] || null;
                            return (
                              <span
                                key={`revise-${wi}`}
                                className={globalSilenceClass}
                                data-ayat-word-index={wi}
                                data-testid={`inline-revise-word-${ayat.numberInSurah}-${wi}`}
                                data-revise-marked={isRevWordHere ? "true" : "false"}
                                {...globalSilenceProps}
                                role="button"
                                tabIndex={0}
                                aria-pressed={isRevWordHere}
                                title={`${isRevWordHere
                                  ? `À réviser depuis : ${timeColorHere?.timeLabel || "maintenant"} — cliquer pour retirer`
                                  : "Cliquer pour marquer ce mot à réviser"}${globalSilenceNote}`}
                                onClick={e => handleInlineWordClick(e, wi)}
                                onKeyDown={e => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleInlineWordClick(e, wi);
                                  }
                                }}
                                style={{
                                  display: "inline-block",
                                  cursor: "pointer",
                                  padding: "2px 6px",
                                  margin: "2px 2px",
                                  borderRadius: 6,
                                  userSelect: "none",
                                  transition: "background-color .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease",
                                  background: isRevWordHere
                                    ? (timeColorHere?.rgbaBg || "rgba(255,159,67,.18)")
                                    : (gColorHere ? `${gColorHere}22` : "transparent"),
                                  border: isRevWordHere
                                    ? `1.5px solid ${timeColorHere?.rgbaBorder || "rgba(255,159,67,.7)"}`
                                    : `1px dashed ${gColorHere || "rgba(255,255,255,.2)"}`,
                                  color: isRevWordHere ? (timeColorHere?.hex || "#ffb366") : (gColorHere || undefined),
                                  textDecoration: isRevWordHere ? `underline wavy ${timeColorHere?.hex || "#ffb366"}` : "none",
                                  boxShadow: isRevWordHere ? (timeColorHere?.rgbaGlow || "0 0 6px rgba(255,159,67,.35)") : "none",
                                }}
                              >
                                {effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w}
                                {globalSilenceBadge}
                                {isRevWordHere && <span aria-hidden="true" style={{ fontSize: 10, marginInlineStart: 3 }}>🔖</span>}
                                {trailingSpace}
                              </span>
                            );
                          }
                          if (aideMemoireClickMode === "wordColor") {
                            const normWordKey = normalizeAr(w);
                            const wordTypeEntry = wordTypesVisible && activeWordTypeMap ? activeWordTypeMap.get(normWordKey) || null : null;
                            const directColor = globalWordColors[normWordKey] || null;
                            const appliedColor = directColor || wordTypeEntry?.color || null;
                            const activeAccentColor = (wordTypesVisible ? activeGlobalWordType?.color : null) || selectedGlobalWordColor;
                            return (
                              <span
                                key={`wordcolor-${wi}`}
                                className={globalSilenceClass}
                                data-ayat-word-index={wi}
                                data-testid={`global-word-color-word-${wi}`}
                                data-global-word-type-id={(!directColor && wordTypeEntry?.id) || undefined}
                                data-global-word-type-name={(!directColor && wordTypeEntry?.name) || undefined}
                                {...globalSilenceProps}
                                aria-label={(!directColor && wordTypeEntry)
                                  ? `Mot associé au type ${wordTypeEntry.name}`
                                  : (appliedColor
                                    ? `Mot coloré globalement en ${appliedColor}`
                                    : (wordTypesVisible && activeGlobalWordType
                                      ? `Ajouter ce mot au type ${activeGlobalWordType.name}`
                                      : `Appliquer la couleur ${selectedGlobalWordColor} à toutes les occurrences de ce mot`))}
                                title={`${appliedColor
                                  ? ((!directColor && wordTypeEntry)
                                    ? `Type « ${wordTypeEntry.name} »`
                                    : `Couleur globale appliquée : ${appliedColor}`)
                                  : (wordTypesVisible && activeGlobalWordType
                                    ? `Cliquer pour classer dans « ${activeGlobalWordType.name} »`
                                    : "Cliquer pour colorer toutes les occurrences de ce mot")}${globalSilenceNote}`}
                                onClick={e => handleInlineWordClick(e, wi)}
                                style={{
                                  display:"inline-block",
                                  cursor:"pointer",
                                  padding:"2px 5px",
                                  margin:"2px 3px",
                                  borderRadius:5,
                                  border: appliedColor ? `2px solid ${appliedColor}` : `1px dashed ${activeAccentColor}`,
                                  background: appliedColor ? appliedColor + "24" : selectedGlobalWordColor + "12",
                                  color: appliedColor || "var(--text2)",
                                  boxShadow: appliedColor ? `0 0 0 2px ${appliedColor}22` : "none",
                                  transition:"background-color .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease",
                                  fontFamily:"'Amiri Quran',serif",
                                }}>{effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w}{globalSilenceBadge}{trailingSpace}</span>
                            );
                          }
                          if (aideMemoireClickMode === 'highlight') {
                            const normW = normalizeAr(w);
                            const isHl = ld?.highlight?.trim()?.split(/\s+/).some(hw => normalizeAr(hw) === normW);
                            return (
                              <span key={`hl-${wi}`} className={globalSilenceClass} data-ayat-word-index={wi} {...globalSilenceProps} title={isGlobalSilencedW ? `🔇 Passé sous silence (lecteur global)` : undefined} onClick={e => handleInlineWordClick(e, wi)} style={{
                                display:'inline-block', cursor:'pointer', padding:'1px 4px', margin:'1px',
                                borderRadius:5, transition:'background-color .15s ease, border-color .15s ease, color .15s ease', userSelect:'none',
                                background: isHl ? 'rgba(255,209,102,.2)' : 'transparent',
                                border: `1px solid ${isHl ? 'var(--gold)' : 'transparent'}`,
                                color: isHl ? '#ffd166' : undefined,
                                textShadow: isHl ? '0 0 8px rgba(255,209,102,.5)' : 'none',
                              }}>{effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w}{globalSilenceBadge}{trailingSpace}</span>
                            );
                          }
                          if (aideMemoireClickMode === 'unknown') {
                            const isUnk = (ld?.unknownWords||[]).includes(wi);
                            return (
                              <span key={`unk-${wi}`} className={globalSilenceClass} data-ayat-word-index={wi} {...globalSilenceProps} title={isGlobalSilencedW ? `🔇 Passé sous silence (lecteur global)` : undefined} onClick={e => handleInlineWordClick(e, wi)} style={{
                                display:'inline-block', cursor:'pointer', padding:'1px 4px', margin:'1px',
                                borderRadius:5, transition:'background-color .15s ease, border-color .15s ease, color .15s ease', userSelect:'none',
                                background: isUnk ? 'rgba(255,126,179,.18)' : 'transparent',
                                border: `1px solid ${isUnk ? '#ff7eb3' : 'transparent'}`,
                                color: isUnk ? '#ff7eb3' : undefined,
                                textDecoration: isUnk ? 'underline dotted #ff7eb3' : 'none',
                              }}>{effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w}{globalSilenceBadge}{trailingSpace}</span>
                            );
                          }
                          return null;
                        };

                        // Interactive word-button modes are rendered via unified <InlineWordDiscovery mode={unifiedInlineMode}> above.

                        if (showPartColors) {
                          // Render the partGroupCatalog once (moved up cleanly)
                          // pre-compute annotation indices
                          const _hlSet  = (() => { const s=new Set(); if (!ld.highlight?.trim()) return s; ld.highlight.trim().split(/\s+/).forEach(hw => { const n=normalizeAr(hw); ayatWords.forEach((aw,i)=>{ if(normalizeAr(aw)===n) s.add(i); }); }); return s; })();
                          const _unkSet = new Set(ld?.unknownWords||[]);
                          // Group consecutive words by part (segment) — one unified bubble per part
                          const segments2 = [];
                          let seg2 = null;
                          ayatWords.forEach((w, wi) => {
                            const pi = wordPartMap[wi];
                            if (seg2 && seg2.pi === pi) { seg2.words.push({ w, wi }); }
                            else { seg2 = { pi, words: [{ w, wi }] }; segments2.push(seg2); }
                          });
                          const groupedAyatRuns = [];
                            segments2.forEach((seg, index) => {
                              const part = seg.pi !== undefined ? (ld.parts || [])[seg.pi] : null;
                              const groupId = part?.groupId || null;
                              const last = groupedAyatRuns[groupedAyatRuns.length - 1];
                              if (groupId && last?.groupId === groupId) last.segments.push({ seg, index });
                              else groupedAyatRuns.push({ groupId, segments: [{ seg, index }] });
                            });
                            const renderInlineGroupCard = (group, groupPartsInRun, cardKey, bodyContent) => {
                              const isGroupSelectionActive = isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah));
                              const isActiveTargetGroup = isGroupSelectionActive && partGroupSelectionId === group.id;
                              const isEditingThisGroup = inlineGroupEdit?.ayatKey === ayatCompositeKey && inlineGroupEdit?.groupId === group.id;
                              const groupAccent = (isEditingThisGroup ? inlineGroupEdit.color : group.color) || "#5bc8f5";
                              const uniqueGroupPartsCount = new Set(groupPartsInRun.map(p => p.id)).size;
                              const learnedPartsCount = [...new Map(groupPartsInRun.map(p => [p.id, p])).values()].filter(p => p.learned).length;
                              return (
                                <div
                                  key={cardKey}
                                  data-testid={`ayat-group-${group.id}`}
                                  style={{
                                    display:"block", width:"100%", boxSizing:"border-box", margin:"6px 0", padding:"6px 10px",
                                    borderRadius:9,
                                    border:isActiveTargetGroup ? "2px solid var(--gold2)" : (isEditingThisGroup ? `2px solid ${groupAccent}` : `1.5px solid ${groupAccent}70`),
                                    background:`linear-gradient(135deg, ${groupAccent}18 0%, rgba(19, 22, 31, 0.78) 100%)`,
                                    boxShadow:isActiveTargetGroup ? "0 0 0 2px rgba(201,168,76,0.28), 0 4px 12px rgba(0,0,0,0.3)" : "0 2px 8px rgba(0,0,0,0.2)",
                                    transition:"border-color .15s, box-shadow .15s",
                                  }}>
                                  {isEditingThisGroup && !minimalistGroupsMode ? (
                                    <div
                                      dir="ltr"
                                      data-testid={`inline-edit-group-form-${group.id}`}
                                      onClick={e => e.stopPropagation()}
                                      style={{
                                        display:"flex", flexDirection:"column", gap:6, margin:"0 0 6px", padding:"0 0 6px",
                                        borderBottom:`1px solid ${groupAccent}55`,
                                      }}
                                    >
                                      <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
                                        <input
                                          type="text"
                                          autoFocus
                                          maxLength={60}
                                          data-testid={`inline-edit-group-name-input-${group.id}`}
                                          aria-label={`Modifier le nom du groupe ${group.name || "Bloc"}`}
                                          value={inlineGroupEdit.name}
                                          onChange={e => {
                                            const val = e.target.value;
                                            setInlineGroupEdit(curr => curr ? { ...curr, name: val, error: null } : curr);
                                          }}
                                          onKeyDown={e => {
                                            if (e.key === "Enter") {
                                              e.preventDefault();
                                              handleSaveInlineGroupEdit(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey);
                                            }
                                            if (e.key === "Escape") {
                                              e.preventDefault();
                                              setInlineGroupEdit(null);
                                            }
                                          }}
                                          style={{
                                            flex:"1 1 150px", minWidth:110, padding:"4px 8px", borderRadius:5,
                                            border:`1px solid ${inlineGroupEdit.error ? "var(--red)" : groupAccent}`,
                                            background:"var(--surface2)", color:"var(--text)", fontSize:10.5,
                                          }}
                                        />
                                        <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                                          {INLINE_GROUP_PALETTE.map(swatch => {
                                            const activeSwatch = (inlineGroupEdit.color || "").toLowerCase() === swatch.toLowerCase();
                                            return (
                                              <button
                                                key={swatch}
                                                type="button"
                                                aria-label={`Choisir la couleur ${swatch}`}
                                                onClick={e => {
                                                  e.stopPropagation();
                                                  setInlineGroupEdit(curr => curr ? { ...curr, color: swatch } : curr);
                                                }}
                                                style={{
                                                  width:15, height:15, borderRadius:4,
                                                  border:activeSwatch ? "2px solid #fff" : "1px solid rgba(255,255,255,0.25)",
                                                  background:swatch, cursor:"pointer", padding:0,
                                                }}
                                              />
                                            );
                                          })}
                                          <input
                                            type="color"
                                            data-testid={`inline-edit-group-color-${group.id}`}
                                            aria-label={`Couleur personnalisée du groupe ${group.name || "Bloc"}`}
                                            value={inlineGroupEdit.color || "#5bc8f5"}
                                            onChange={e => {
                                              const val = e.target.value;
                                              setInlineGroupEdit(curr => curr ? { ...curr, color: val } : curr);
                                            }}
                                            style={{ width:20, height:18, padding:0, border:0, background:"transparent", cursor:"pointer" }}
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          className="btn-small"
                                          data-testid={`inline-save-group-${group.id}`}
                                          aria-label="Enregistrer les modifications du groupe"
                                          onClick={e => {
                                            e.stopPropagation();
                                            handleSaveInlineGroupEdit(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey);
                                          }}
                                          style={{ fontSize:9.5, padding:"2px 8px", borderColor:groupAccent, color:groupAccent, fontWeight:700 }}
                                        >✓ Enregistrer</button>
                                        <button
                                          type="button"
                                          className="btn-small"
                                          data-testid={`inline-cancel-group-${group.id}`}
                                          aria-label="Annuler la modification du groupe"
                                          onClick={e => { e.stopPropagation(); setInlineGroupEdit(null); }}
                                          style={{ fontSize:9.5, padding:"2px 7px" }}
                                        >✕</button>
                                      </div>
                                      {inlineGroupEdit.error && (
                                        <span data-testid={`inline-edit-group-error-${group.id}`} style={{ color:"var(--red)", fontSize:9.5, fontFamily:"'Cinzel',serif" }}>
                                          ! {inlineGroupEdit.error}
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <div
                                      dir="ltr"
                                      style={{
                                        display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexWrap:"wrap",
                                        margin:"0 0 5px", padding:"0 0 4px",
                                        borderBottom:`1px solid ${groupAccent}45`,
                                      }}
                                    >
                                      {minimalistGroupsMode ? (
                                        <div
                                          data-testid={`inline-part-group-name-${group.id}`}
                                          style={{
                                            display:"flex", alignItems:"center", gap:6,
                                            flex:1, minWidth:0, textAlign:"start", padding:"2px 0",
                                            color:groupAccent,
                                            fontSize:9.5, lineHeight:1.35, letterSpacing:0.7, fontFamily:"'Cinzel',serif",
                                            fontWeight:700,
                                          }}
                                        >
                                          <span aria-hidden="true" style={{ width:8, height:8, borderRadius:2, background:groupAccent, flexShrink:0 }} />
                                          <span>{group.name || "Bloc"}</span>
                                        </div>
                                      ) : (
                                        <>
                                      <button
                                        type="button"
                                        data-testid={`inline-part-group-name-${group.id}`}
                                        aria-label={`Ajouter ou retirer des parties du groupe ${group.name || "Bloc"}`}
                                        title={isActiveTargetGroup ? "Cliquer pour terminer la sélection de parties" : `Cliquer pour ajouter ou retirer des parties de ${group.name || "Bloc"}`}
                                        aria-pressed={isActiveTargetGroup}
                                        onClick={event => {
                                          event.stopPropagation();
                                          if (isActiveTargetGroup) {
                                            setPartGroupSelectionId(null);
                                            setPartGroupSelectionAyat(null);
                                            showInlineGroupFeedback(ayatCompositeKey, {
                                              icon: "✓",
                                              message: `Sélection terminée pour « ${group.name || "Bloc"} ».`,
                                              color: groupAccent,
                                            }, 4000);
                                            return;
                                          }
                                          if ((ld.parts || []).length === 0 && !isOtherSurah) {
                                            setPartGroupSelectionId(null);
                                            setPartGroupSelectionAyat(null);
                                            setPartSelectGroupId(group.id);
                                            setPartSelectAyat(ayat.numberInSurah);
                                            setPartSelectStep("start");
                                            setPartSelectStart(null);
                                            showInlineGroupFeedback(ayatCompositeKey, {
                                              icon: "✂",
                                              message: `Découpage dans « ${group.name || "Bloc"} » — cliquez le 1er puis le dernier mot dans l’ayat.`,
                                              color: groupAccent,
                                              dismissKey: "group_split_active",
                                            }, 6000);
                                            return;
                                          }
                                          handleStartPartGroupSelection(ayatSurahNum, ayat.numberInSurah, group.id);
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "＋",
                                            message: `Mode sélection actif pour « ${group.name || "Bloc"} » — cliquez une partie dans l’ayat.`,
                                            color: groupAccent,
                                            dismissKey: "group_selection_active",
                                          }, 6000);
                                        }}
                                        style={{
                                          display:"flex", alignItems:"center", gap:6, flexWrap:"wrap",
                                          flex:1, minWidth:0, textAlign:"start", padding:"2px 0",
                                          border:0, borderRadius:0, background:"transparent",
                                          color:isActiveTargetGroup ? "var(--gold2)" : groupAccent,
                                          fontSize:9.5, lineHeight:1.35, letterSpacing:0.7, fontFamily:"'Cinzel',serif",
                                          fontWeight:700, cursor:"pointer",
                                        }}>
                                        <span aria-hidden="true" style={{ width:8, height:8, borderRadius:2, background:groupAccent, flexShrink:0 }} />
                                        <span>{group.name || "Bloc"}</span>
                                        <span style={{ fontWeight:400, color:"var(--text3)", fontSize:8.5, letterSpacing:0.3 }}>
                                          · {uniqueGroupPartsCount} partie{uniqueGroupPartsCount > 1 ? "s" : ""}
                                          {uniqueGroupPartsCount > 0 ? ` · ${learnedPartsCount}/${uniqueGroupPartsCount} apprise${learnedPartsCount > 1 ? "s" : ""}` : ""}
                                        </span>
                                        <span style={{ fontSize:8.5, color:isActiveTargetGroup ? "var(--gold2)" : groupAccent }}>
                                          {isActiveTargetGroup ? "· SÉLECTION ACTIVE" : "· ＋ PARTIE"}
                                        </span>
                                      </button>
                                      {(showInlineGroupControls || isActiveTargetGroup) && (
                                        <div style={{ display:"flex", alignItems:"center", gap:4, flexShrink:0 }}>
                                          <button
                                            type="button"
                                            className="btn-small"
                                            data-testid={`inline-edit-group-btn-${group.id}`}
                                            aria-label={`Modifier le groupe ${group.name || "Bloc"}`}
                                            title="Modifier le nom ou la couleur du groupe"
                                            onClick={e => {
                                              e.stopPropagation();
                                              setInlineGroupCreate(null);
                                              setInlineGroupEdit({
                                                ayatKey: ayatCompositeKey,
                                                groupId: group.id,
                                                name: group.name || "",
                                                color: group.color || "#5bc8f5",
                                                error: null,
                                              });
                                            }}
                                            style={{ fontSize:9.5, padding:"2px 6px", color:"var(--text2)", borderColor:"rgba(255,255,255,0.14)" }}
                                          >✎</button>
                                          <button
                                            type="button"
                                            className="btn-small"
                                            data-testid={`inline-delete-group-btn-${group.id}`}
                                            aria-label={`Supprimer le groupe ${group.name || "Bloc"}`}
                                            title="Supprimer ce groupe (conserve ses parties)"
                                            onClick={e => {
                                              e.stopPropagation();
                                              handleDeleteInlineGroup(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, group, ld);
                                            }}
                                            style={{ fontSize:9.5, padding:"2px 6px", color:"var(--red)", borderColor:"rgba(224,90,90,0.35)" }}
                                          >🗑</button>
                                        </div>
                                      )}
                                        </>
                                      )}
                                    </div>
                                  )}
                                  {bodyContent}
                                </div>
                              );
                            };
                            const renderedGroupIds = new Set();
                            groupedAyatRuns.forEach(run => {
                              if (run.groupId && partGroupCatalog.get(run.groupId)) {
                                renderedGroupIds.add(run.groupId);
                              }
                            });
                            const emptyInlineGroups = showParts ? (() => {
                              const list = [];
                              const seen = new Set(renderedGroupIds);
                              localPartGroupsForAyat.forEach(g => {
                                if (!seen.has(g.id)) {
                                  seen.add(g.id);
                                  list.push(g);
                                }
                              });
                              if (isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah))) {
                                const activeTarget = partGroupCatalog.get(partGroupSelectionId);
                                if (activeTarget && !seen.has(activeTarget.id)) {
                                  seen.add(activeTarget.id);
                                  list.push(activeTarget);
                                }
                              }
                              return list;
                            })() : [];
                            const renderAyatPartSegment = (seg, si) => {
                                const pi        = seg.pi;
                                const hasPart   = pi !== undefined;
                                const part      = hasPart ? (ld.parts||[])[pi] : null;
                                const isLearned = part?.learned;
                                const isPlaying = hasPart && playingPart?.ayatNum===ayat.numberInSurah && playingPart?.partId===part?.id;
                                const canPlay   = hasPart && !!ts?.words;
                                const segBg     = hasPart ? (isPlaying ? "rgba(62,184,160,.28)" : isLearned ? "rgba(76,175,129,.18)" : PART_COLORS[pi%PART_COLORS.length]) : "transparent";
                                const segBorder = hasPart ? `1px solid ${isPlaying ? "var(--teal2)" : isLearned ? "var(--green)" : PART_BORDERS[pi%PART_BORDERS.length]}` : "none";
                                const group = part?.groupId ? partGroupCatalog.get(part.groupId) : null;
                                const assignedTemplate = part?.templateId ? partTemplateCatalog.get(part.templateId) || null : null;
                                const effectivePartColor = resolveEffectivePartColor(part, { template: assignedTemplate, group });
                                const isGroupTarget = isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah));
                                const isInTargetGroup = isGroupTarget && part?.groupId === partGroupSelectionId;
                                const activeTargetGroupObj = isGroupTarget ? partGroupCatalog.get(partGroupSelectionId) : null;
                                const activeAssignTemplateObj = partTemplateAssignTarget?.ayatKey === ayatCompositeKey
                                  ? partTemplateCatalog.get(partTemplateAssignTarget.templateId) || null
                                  : null;
                                const isTemplateAssignTarget = Boolean(activeAssignTemplateObj);
                                const isInTargetTemplate = isTemplateAssignTarget && part?.templateId === activeAssignTemplateObj.id;
                                const isEditingThisPartsGroup = Boolean(part?.groupId && inlineGroupEdit?.ayatKey === ayatCompositeKey && inlineGroupEdit?.groupId === part.groupId);
                                const isPartDeleteTarget = Boolean(part && partDeleteAyatKey === ayatCompositeKey && !isGroupTarget && !isTemplateAssignTarget);
                                const showDirectPartDeleteBtn = Boolean(
                                  part &&
                                  isOpen &&
                                  showInlineGroupControls &&
                                  !minimalistGroupsMode &&
                                  !isEditingThisPartsGroup &&
                                  !isGroupTarget &&
                                  !isTemplateAssignTarget &&
                                  !isPartDeleteTarget &&
                                  !hasInteractiveClickMode &&
                                  uiElementsVisibility.ayatInlinePartDelete !== false
                                );
                                const showInlineTemplateBadge = Boolean(assignedTemplate && !isEditingThisPartsGroup && part && uiElementsVisibility.partTemplatePicker !== false);
                                const templateTitleSuffix = assignedTemplate ? ` · Modèle : ${assignedTemplate.name}` : "";
                                return (
                                  <span key={si}
                                    data-testid={part ? `inline-ayat-part-${part.id}` : undefined}
                                    data-template-id={assignedTemplate?.id || undefined}
                                    onClick={e=>{
                                      e.stopPropagation();
                                      if (isTemplateAssignTarget) {
                                        if (!part) return;
                                        if (isInTargetTemplate) {
                                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                            ...d,
                                            parts: (d.parts || []).map(p => p.id === part.id ? clearPartTemplate(p) : p),
                                          }));
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "↺",
                                            message: `Modèle « ${activeAssignTemplateObj.name} » dissocié de la partie.`,
                                            color: activeAssignTemplateObj.color || "#c878ff",
                                          }, 4500);
                                        } else {
                                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                            ...d,
                                            parts: (d.parts || []).map(p => p.id === part.id ? applyPartTemplate(p, activeAssignTemplateObj) : p),
                                          }));
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "✓",
                                            message: `Modèle « ${activeAssignTemplateObj.name} » associé à la partie.`,
                                            color: activeAssignTemplateObj.color || "#c878ff",
                                          }, 4500);
                                        }
                                        return;
                                      }
                                      if (isGroupTarget) {
                                        if (!part) return;
                                        if (isInTargetGroup) {
                                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                            ...d,
                                            parts: unassignPartFromGroup(d.parts || [], part.id),
                                          }));
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "↺",
                                            message: `Partie retirée du groupe « ${activeTargetGroupObj?.name || "Bloc"} ».`,
                                            color: activeTargetGroupObj?.color || "#5bc8f5",
                                          }, 4500);
                                        } else {
                                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                            ...d,
                                            parts: assignPartToGroup(d.parts || [], part.id, partGroupSelectionId)
                                          }));
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "✓",
                                            message: `Partie ajoutée au groupe « ${activeTargetGroupObj?.name || "Bloc"} ».`,
                                            color: activeTargetGroupObj?.color || "#5bc8f5",
                                          }, 4500);
                                        }
                                        return;
                                      }
                                      if (isPartDeleteTarget) {
                                        handleDeleteInlinePart(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, part, ld);
                                        return;
                                      }
                                      if (hasInteractiveClickMode && !isGroupTarget && !isTemplateAssignTarget) {
                                        return;
                                      }
                                      if(canPlay) playPartInline(part,false);
                                    }}
                                    title={isTemplateAssignTarget
                                      ? (part ? (isInTargetTemplate ? `Cliquer pour dissocier le modèle « ${activeAssignTemplateObj.name} »` : `Cliquer pour associer le modèle « ${activeAssignTemplateObj.name} »`) : "Aucune partie à sélectionner")
                                      : (isGroupTarget ? (part ? (isInTargetGroup ? "Cliquer pour retirer cette partie du groupe" : "Cliquer pour ajouter cette partie au groupe") : "Aucune partie à sélectionner") : (isPartDeleteTarget ? "Cliquer pour supprimer cette partie" : (hasInteractiveClickMode ? undefined : (canPlay ? `${isPlaying ? "Stopper" : "Lire cette partie"}${templateTitleSuffix}` : (assignedTemplate ? `Modèle : ${assignedTemplate.name}` : undefined)))))}
                                    style={{
                                      display: showInlineTemplateBadge ? "inline-flex" : "inline-block",
                                      flexDirection: showInlineTemplateBadge ? "column" : undefined,
                                      alignItems: showInlineTemplateBadge ? "stretch" : undefined,
                                      verticalAlign: showInlineTemplateBadge ? "top" : undefined,
                                      maxWidth:"100%",
                                      boxSizing:"border-box",
                                      background:isTemplateAssignTarget && part && !isInTargetTemplate
                                        ? ((activeAssignTemplateObj?.color || "#c878ff") + "18")
                                        : (isGroupTarget && part && !isInTargetGroup
                                          ? ((activeTargetGroupObj?.color || "#c9a84c") + "18")
                                          : (isPartDeleteTarget
                                            ? "rgba(224,90,90,0.16)"
                                            : (effectivePartColor ? effectivePartColor + "24" : segBg))),
                                      border:isTemplateAssignTarget && part && !isInTargetTemplate
                                        ? `2px dashed ${activeAssignTemplateObj?.color || "#c878ff"}`
                                        : (isGroupTarget && part && !isInTargetGroup
                                          ? `2px dashed ${activeTargetGroupObj?.color || "var(--gold2)"}`
                                          : (isPartDeleteTarget
                                            ? "2px dashed #e05a5a"
                                            : (effectivePartColor ? `1.5px solid ${effectivePartColor}` : segBorder))),
                                      borderRadius:6,
                                      padding: showInlineTemplateBadge ? "3px 7px 2px" : "1px 7px",
                                      margin:"2px 2px",
                                      cursor:(isGroupTarget || isTemplateAssignTarget || isPartDeleteTarget) && part ? "pointer" : (hasInteractiveClickMode ? "pointer" : (canPlay?"pointer":"default")),
                                      outline:(isInTargetGroup || isInTargetTemplate) ? "2px solid var(--gold2)" : "none",
                                      boxShadow: (isInTargetGroup || isInTargetTemplate) ? "0 0 8px rgba(201,168,76,0.28)" : "none",
                                      transition:"background-color .15s ease, border-color .15s ease, box-shadow .15s ease",
                                    }}>
                                    {showInlineTemplateBadge && (
                                      <span
                                        dir="ltr"
                                        style={{
                                          display: "flex",
                                          justifyContent: "flex-start",
                                          alignItems: "center",
                                          width: "100%",
                                          marginBottom: 1,
                                        }}
                                      >
                                        <span
                                          data-testid={`inline-part-template-badge-${part.id}`}
                                          style={{
                                            fontSize: 9,
                                            fontWeight: 700,
                                            letterSpacing: 0.2,
                                            color: assignedTemplate.color || "#c878ff",
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 4,
                                            lineHeight: 1.2,
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: assignedTemplate.color || "#c878ff", flexShrink: 0 }} />
                                          {isInTargetTemplate && <span aria-hidden="true">✓</span>}
                                          <span>{assignedTemplate.name}</span>
                                        </span>
                                      </span>
                                    )}
                                    <span dir="rtl" style={{ display: showInlineTemplateBadge ? "block" : "inline" }}>
                                    {seg.words.map(({w,wi},wii) => {
                                      if (hasInteractiveClickMode && !isGroupTarget && !isTemplateAssignTarget) {
                                        return renderInteractiveWordSpan(w, wi, wii < seg.words.length - 1 ? " " : "");
                                      }
                                      const isUnk = _unkSet.has(wi);
                                      const isHl  = _hlSet.has(wi);
                                      const isRevW = revWordSet === 'all' || (revWordSet && revWordSet.has(wi));
                                      const wRevChars = isRevW ? revChars[wi] : null;
                                      const wRevDate = isRevW ? getWordReviseDate(ld, wi) : null;
                                      const timeColor = isRevW ? getReviseTimeColor(wRevDate) : null;

                                      const globalWordColor = globalWordColors[normalizeAr(w)] || null;
                                      const phraseMatch = phraseWordMap?.get(wi) || null;
                                      const rootHighlight = resolveWordRootHighlight({ word: w, rootMap: rootHighlightMap, getRoot: arabicRoot });
                                      const resolvedStyle = resolveGlobalWordStyle({
                                        word: w,
                                        wbwWord: Array.isArray(ayatWbw) ? ayatWbw[wi] : ayatWbw?.[wi],
                                        globalWordColors,
                                        globalWordStyles,
                                        globalWordRules,
                                        globalWordTypes: activeWordTypes,
                                        wordTypeMap: activeWordTypeMap,
                                        phraseMatch,
                                        rootHighlight,
                                        normalizeWord: normalizeAr,
                                        getRoot: arabicRoot,
                                      });
                                      const accentColor = resolvedStyle?.color || null;
                                      const revealKey = `${ayatCompositeKey}:${wi}`;
                                      const isRevealed = Boolean(revealedGlobalWords[revealKey]);
                                      const visual = buildGlobalWordVisualStyle(resolvedStyle, {
                                        isUnk,
                                        isHl,
                                        isRevW,
                                        hasRevChars: Boolean(wRevChars?.length),
                                        timeColor,
                                        isRevealed,
                                      });
                                      const renderCh = (ch,ci,arr2) => {
                                        if(!effectiveTajweed.priority&&(isUnk||isHl||accentColor)) return <span key={ci}>{ch}</span>;
                                        const tajStyle = hasAnyTajweed ? getTajweedStyleForChar(ayatTajweedCtx?.fullChars || arr2, (ayatTajweedCtx?.wordOffsets?.[wi] ?? 0) + ci, effectiveTajweed) : null;
                                        return <span key={ci} style={tajStyle || undefined}>{ch}</span>;
                                      };
                                      const isGlobalSilencedW = Boolean(globalSilencedSetHere?.has(wi));
                                      const baseWordTitle = isRevW
                                        ? `À réviser depuis : ${timeColor.timeLabel} (${timeColor.days}j)`
                                        : (resolvedStyle?.hideMode && resolvedStyle.hideMode !== "none" && !isRevealed
                                          ? `${resolvedStyle.label ? `${resolvedStyle.label} — ` : ""}Cliquer pour révéler`
                                          : (resolvedStyle?.label || undefined));
                                      const wordTitle = isGlobalSilencedW
                                        ? `${baseWordTitle ? `${baseWordTitle} · ` : ""}🔇 ${silenceMode === "skip" ? "Sauté par le lecteur global" : "Passé sous silence par le lecteur global"}`
                                        : baseWordTitle;
                                      const isWordSelectionActive = isSelecting && !partGroupSelectionId;
                                      return (
                                        <span key={wii}
                                          className={isGlobalSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                                          data-ayat-word-index={wi}
                                          data-silenced={isGlobalSilencedW ? "true" : undefined}
                                          data-global-silenced={isGlobalSilencedW ? "true" : undefined}
                                          data-silence-mode={isGlobalSilencedW ? silenceMode : undefined}
                                          data-word-selection-active={isWordSelectionActive ? "true" : undefined}
                                          role={isWordSelectionActive ? "button" : undefined}
                                          tabIndex={isWordSelectionActive ? 0 : undefined}
                                          aria-label={isWordSelectionActive ? `Sélectionner le mot ${wi + 1}` : undefined}
                                          data-global-word-color={globalWordColor || undefined}
                                          data-global-word-type-id={resolvedStyle?.typeId || undefined}
                                          data-global-word-type-name={resolvedStyle?.typeName || undefined}
                                          data-global-phrase-id={resolvedStyle?.phraseId || undefined}
                                          data-global-rule-id={resolvedStyle?.ruleId || undefined}
                                          data-shared-root={resolvedStyle?.sharedRoot || undefined}
                                          data-shared-root-count={resolvedStyle?.sharedRootCount || undefined}
                                          data-global-hide-mode={visual.hideMode !== "none" ? visual.hideMode : undefined}
                                          title={wordTitle}
                                          onClick={isWordSelectionActive
                                            ? (e) => handleInlineWordClick(e, wi)
                                            : (resolvedStyle?.hideMode && resolvedStyle.hideMode !== "none" ? (e) => {
                                              e.stopPropagation();
                                              setRevealedGlobalWords(prev => ({ ...prev, [revealKey]: !prev[revealKey] }));
                                            } : undefined)}
                                          onKeyDown={isWordSelectionActive ? (e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                              e.preventDefault();
                                              handleInlineWordClick(e, wi);
                                            }
                                          } : undefined}
                                          style={{
                                          color: visual.color, textShadow: visual.textShadow,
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
                                          cursor: isWordSelectionActive ? "pointer" : visual.cursor,
                                        }}>
                                          {!isUnk && !isHl && resolvedStyle?.icon ? `${resolvedStyle.icon} ` : ""}
                                          {visual.isMasked
                                            ? "•••"
                                            : (hasAnyTajweed
                                              ? (() => { const arr2=[...w]; return arr2.map((ch,ci)=>renderCh(ch,ci,arr2)); })()
                                              : w)}
                                          {isGlobalSilencedW && (
                                            <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
                                          )}
                                          {wii < seg.words.length-1 ? " " : ""}
                                        </span>
                                      );
                                    })}
                                    {isEditingThisPartsGroup && !minimalistGroupsMode && part && (
                                      <button
                                        type="button"
                                        data-testid={`inline-remove-part-from-group-${part.id}`}
                                        aria-label="Retirer cette partie du groupe"
                                        title="Retirer cette partie du groupe"
                                        onClick={e => {
                                          e.stopPropagation();
                                          setLData(ayatSurahNum, ayat.numberInSurah, d => ({
                                            ...d,
                                            parts: unassignPartFromGroup(d.parts || [], part.id),
                                          }));
                                          showInlineGroupFeedback(ayatCompositeKey, {
                                            icon: "↺",
                                            message: `Partie retirée du groupe « ${group?.name || "Bloc"} ».`,
                                            color: group?.color || "#5bc8f5",
                                          }, 4500);
                                        }}
                                        style={{
                                          marginInlineStart: 6, padding: "0 5px", borderRadius: 4,
                                          border: "1px solid rgba(255,255,255,0.2)", background: "rgba(0,0,0,0.35)",
                                          color: "var(--text2)", fontSize: 10, cursor: "pointer", lineHeight: 1.4,
                                        }}
                                      >✕</button>
                                    )}
                                    {showDirectPartDeleteBtn && (
                                      <EditableUiSlot elementId="ayatInlinePartDelete" inline={true}>
                                        <button
                                          type="button"
                                          data-testid={`inline-delete-part-btn-${part.id}`}
                                          aria-label={`Supprimer la partie ${part.name || (pi + 1)}`}
                                          title="Supprimer cette partie"
                                          onClick={e => {
                                            e.stopPropagation();
                                            handleDeleteInlinePart(ayatSurahNum, ayat.numberInSurah, ayatCompositeKey, part, ld);
                                          }}
                                          style={{
                                            marginInlineStart: 6, padding: "0 5px", borderRadius: 4,
                                            border: "1px solid rgba(224,90,90,0.42)", background: "rgba(224,90,90,0.14)",
                                            color: "var(--red, #e05a5a)", fontSize: 10, cursor: "pointer", lineHeight: 1.4,
                                          }}
                                        >🗑</button>
                                      </EditableUiSlot>
                                    )}
                                    </span>
                                  </span>
                                );
                            };
return (
                            <div
                              className={`ayat-arabic${submenuAnimationEnabled ? " inline-mode-transition" : ""}`}
                              data-controls-placement={inlineIconsPosition}
                            >
                              {inlineIconsPosition === "center" && renderInlineGroupFeedbackBanner()}
                              {inlineIconsPosition === "center" && (isOpen || isCreatingGroupHere) && showParts && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, "full")}
                              {inlineIconsPosition === "center" && !(isOpen || isCreatingGroupHere) && (aideMemoireClickMode === "wordColor" || isReviseModeHere) && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, "full")}
                              {groupedAyatRuns.map((run, ri) => {
                                if (!run.groupId) return run.segments.map(({seg,index}) => renderAyatPartSegment(seg,index));
                                const group = partGroupCatalog.get(run.groupId);
                                if (!group) return run.segments.map(({seg,index}) => renderAyatPartSegment(seg,index));
                                const groupPartsInRun = run.segments
                                  .map(({ seg }) => (seg.pi !== undefined ? (ld.parts || [])[seg.pi] : null))
                                  .filter(Boolean);
                                return renderInlineGroupCard(
                                  group,
                                  groupPartsInRun,
                                  `ayat-group-${ri}`,
                                  run.segments.map(({seg,index}) => renderAyatPartSegment(seg,index))
                                );
                              })}
                              {emptyInlineGroups.map(group => renderInlineGroupCard(
                                group,
                                [],
                                `ayat-empty-group-${group.id}`,
                                minimalistGroupsMode ? null : (
                                  <div dir="ltr" style={{ fontSize: 10, color: "var(--text3)", fontStyle: "italic", padding: "2px 0" }}>
                                    {(ld.parts || []).length > 0
                                      ? "Aucune partie assignée — cliquez le nom du groupe puis une partie de l’ayat."
                                      : "Groupe vide — cliquez sur ＋ PARTIE pour découper des mots dans ce groupe."}
                                  </div>
                                )
                              ))}
                              {inlineIconsPosition !== "center" && (isOpen || isCreatingGroupHere) && showParts && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, "bottom")}
                              {inlineIconsPosition !== "center" && !(isOpen || isCreatingGroupHere) && (aideMemoireClickMode === "wordColor" || isReviseModeHere) && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, "bottom")}
                              {inlineIconsPosition !== "center" && renderInlineGroupFeedbackBanner()}
                            </div>
                          );
                        }

                        if (hasAnnotations) {
                          return (
                            <div
                              className={`ayat-arabic${submenuAnimationEnabled ? " inline-mode-transition" : ""}`}
                              data-controls-placement={inlineIconsPosition}
                            >
                              {inlineIconsPosition === "center" && renderInlineGroupFeedbackBanner()}
                              {inlineIconsPosition === "center" && (isOpen || isCreatingGroupHere) && renderInlineGroupToolbar(false, "full")}
                              {ayatWords.map((w, wi) => {
                                const hit = hlIndices.has(wi);
                                const unk = unkIndices.has(wi);
                                const isRevWord = revWordSet === 'all' || (revWordSet && revWordSet.has(wi));
                                const wordChars = isRevWord ? revChars[wi] : null; // selected char indices
                                const clusters  = isRevWord ? splitArabicClusters(w) : null;
                                const wRevDate  = isRevWord ? getWordReviseDate(ld, wi) : null;
                                const timeColor = isRevWord ? getReviseTimeColor(wRevDate) : null;

                                const baseStyle = {
                                  color: unk ? '#ff7eb3' : hit ? '#ffd166' : isRevWord ? timeColor.hex : undefined,
                                  textShadow: unk ? '0 0 8px rgba(255,126,179,.5)' : hit ? '0 0 8px rgba(255,209,102,.6)' : isRevWord ? timeColor.rgbaGlow : 'none',
                                  background: unk ? 'rgba(255,126,179,.12)' : hit ? 'rgba(255,209,102,.13)' : isRevWord && !wordChars?.length ? timeColor.rgbaBg : 'transparent',
                                  textDecoration: unk ? 'underline dotted #ff7eb3' : isRevWord && !wordChars?.length ? `underline wavy ${timeColor.hex}` : 'none',
                                  borderRadius: (hit||unk||isRevWord) ? 4 : 0,
                                  padding: (hit||unk||isRevWord) ? '0 2px' : 0,
                                  border: isRevWord && !wordChars?.length ? `1px solid ${timeColor.rgbaBorder}` : 'none',
                                  display: 'inline',
                                };

                                const isGlobalSilencedW = Boolean(globalSilencedSetHere?.has(wi));
                                const globalSilenceTitle = isGlobalSilencedW
                                  ? ` · 🔇 ${silenceMode === "skip" ? "Sauté par le lecteur global" : "Passé sous silence par le lecteur global"}`
                                  : "";

                                if (isRevWord && wordChars?.length && clusters) {
                                  // Highlight whole word (Arabic shaping can't split mid-ligature)
                                  // show char selection as badge count with time elapsed color
                                  return (
                                    <React.Fragment key={wi}>
                                      <span
                                        className={isGlobalSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                                        data-ayat-word-index={wi}
                                        data-silenced={isGlobalSilencedW ? "true" : undefined}
                                        data-global-silenced={isGlobalSilencedW ? "true" : undefined}
                                        data-silence-mode={isGlobalSilencedW ? silenceMode : undefined}
                                        title={`À réviser depuis : ${timeColor.timeLabel} (${timeColor.days}j) · ${wordChars.length} lettre(s)${globalSilenceTitle}`}
                                        style={{
                                        display:'inline', padding:'0 2px',
                                        background: timeColor.rgbaBg,
                                        borderBottom:`2px solid ${timeColor.hex}`,
                                        borderRadius:3,
                                        color: timeColor.hex,
                                        textShadow: timeColor.rgbaGlow,
                                        position:'relative',
                                      }}>
                                        {effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w}
                                        <sup style={{ fontSize:'0.4em', color: timeColor.hex, marginRight:1, verticalAlign:'super', fontWeight:700 }}>{wordChars.length}</sup>
                                        {isGlobalSilencedW && (
                                          <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
                                        )}
                                      </span>
                                      {wi < ayatWords.length - 1 ? ' ' : ''}
                                    </React.Fragment>
                                  );
                                }

                                const arr2 = [...w];
                                const tajContent = (hasAnyTajweed && (effectiveTajweed.priority || (!hit && !unk && !isRevWord)))
                                  ? arr2.map((ch, ci) => {
                                      const style = getTajweedStyleForChar(ayatTajweedCtx?.fullChars || arr2, (ayatTajweedCtx?.wordOffsets?.[wi] ?? 0) + ci, effectiveTajweed);
                                      return <span key={ci} style={style || undefined}>{ch}</span>;
                                    })
                                  : w;

                                return (
                                  <React.Fragment key={wi}>
                                    <span
                                      className={isGlobalSilencedW ? "is-silenced-word is-global-silenced-word" : undefined}
                                      data-ayat-word-index={wi}
                                      data-silenced={isGlobalSilencedW ? "true" : undefined}
                                      data-global-silenced={isGlobalSilencedW ? "true" : undefined}
                                      data-silence-mode={isGlobalSilencedW ? silenceMode : undefined}
                                      title={isRevWord
                                        ? `À réviser depuis : ${timeColor.timeLabel} (${timeColor.days}j)${globalSilenceTitle}`
                                        : (isGlobalSilencedW ? `🔇 ${silenceMode === "skip" ? "Sauté par le lecteur global" : "Passé sous silence par le lecteur global"}` : undefined)}
                                      style={baseStyle}>
                                      {tajContent}
                                      {isGlobalSilencedW && (
                                        <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
                                      )}
                                    </span>
                                    {wi < ayatWords.length - 1 ? ' ' : ''}
                                  </React.Fragment>
                                );
                              })}
                              {inlineIconsPosition !== "center" && (isOpen || isCreatingGroupHere) && renderInlineGroupToolbar(false, "bottom")}
                              {inlineIconsPosition !== "center" && renderInlineGroupFeedbackBanner()}
                            </div>
                          );
                        }

                        return (
                          <ArabicHighlightedStatic
                            text={ayat.text}
                            timestamps={null}
                            currentMs={-1}
                            silencedWordIndices={highlightedSilence.combinedIndices}
                            silenceMode={silenceMode}
                            isGlobalSilence={Boolean(silenceWordsToRevise)}
                            showQalqala={effectiveTajweed.showQalqala}
                            showMadd={effectiveTajweed.showMadd}
                            showIzhar={effectiveTajweed.showIzhar}
                            showIdgham={effectiveTajweed.showIdgham}
                            showIkhfa={effectiveTajweed.showIkhfa}
                            showIqlab={effectiveTajweed.showIqlab}
                            showGhunnah={effectiveTajweed.showGhunnah}
                            showTajweedTone={effectiveTajweed.showTajweedTone}
                            showShadda={effectiveTajweed.showShadda}
                            palette={effectiveTajweed.palette}
                            customColors={effectiveTajweed.customColors}
                            colors={effectiveTajweed.colors}
                            tajweedColorsEnabled={effectiveTajweed.enabled}
                            deferTajweedUntilVisible={!isVirtualized}
                            wrapWordsWithIndex={fsExitAyatKey === ayatCompositeKey}
                          />
                        );
                      };

                      const rowNode = (
                        <React.Fragment key={ayat.numberInSurah != null ? ayatCompositeKey : (ayat.number ?? `${ayatCompositeKey}:${visIdx}`)}>
                          {showCrossSurahBanner && (() => {
                            const sInfo = SURAH_INFO[ayatSurahNum - 1] || {};
                            const sAr = ayat.surahName || sInfo.ar || '';
                            const sEn = ayat.surahEnglishName || sInfo.en || `Sourate ${ayatSurahNum}`;
                            const fromA = ayat.segmentFromAyah ?? ayat.numberInSurah;
                            const toA = ayat.segmentToAyah ?? sInfo.count ?? ayat.numberInSurah;
                            const totalA = ayat.segmentTotalInSurah ?? sInfo.count ?? toA;
                            const segAyats = visible.filter(v => (v.surahNumber ?? v.surah?.number ?? selectedSurah.number) === ayatSurahNum);
                            const segMastery = computeDisplayedPartMastery(segAyats, learnData, ayatSurahNum);
                            return (
                              <div className={`hizb-cross-surah-banner${isOtherSurah ? ' is-other' : ''}`}>
                                <div className="hizb-cross-surah-top">
                                  <div className="hizb-cross-surah-identity">
                                    <span className="hizb-cross-surah-num">SOURATE {ayatSurahNum}</span>
                                    <span className="hizb-cross-surah-en">{sEn}</span>
                                    <span className="hizb-cross-surah-ar">{sAr}</span>
                                    <span className="hizb-cross-surah-range">
                                      Versets {fromA}–{toA} / {totalA}
                                    </span>
                                    {ayat.page != null && (
                                      <span className="hizb-cross-surah-range" style={{ color: '#c878ff', fontWeight: 600 }}>
                                        📖 Page {ayat.page}
                                      </span>
                                    )}
                                    <span style={{
                                      fontSize: 7.5, letterSpacing: 1, padding: '2px 7px', borderRadius: 10,
                                      border: `1px solid ${masteryColor(segMastery.masteryPct)}`,
                                      color: masteryColor(segMastery.masteryPct),
                                      fontFamily: "'Cinzel',serif", fontWeight: 700,
                                    }}>
                                      MAÎTRISE {segMastery.masteryPct}% ({segMastery.learnedCount}/{segMastery.totalCount})
                                    </span>
                                    {isOtherSurah && (
                                      <span className="hizb-cross-other-badge">
                                        {quarterHizbMode
                                          ? `⇄ AUTRE SOURATE DU QUART ${ayatQuarter}${quarterMetaForPill ? ` (${quarterMetaForPill.shortLabel})` : ''}`
                                          : `⇄ AUTRE SOURATE DU HIZB ${ayatHizb}`}
                                      </span>
                                    )}
                                  </div>
                                  {isOtherSurah && (
                                    <button
                                      type="button"
                                      className="hizb-cross-open-btn"
                                      onClick={() => {
                                        const targetSurah = surahs.find(s => s.number === ayatSurahNum) || {
                                          number: ayatSurahNum,
                                          name: sAr,
                                          englishName: sEn,
                                          numberOfAyahs: totalA,
                                        };
                                        if (quarterHizbMode) {
                                          preserveQuarterHizbRef.current = ayatQuarter;
                                          setActiveQuarterHizbCoran(ayatQuarter);
                                          setSelectedSurah(targetSurah);
                                          navigate(buildQuranRoute({ surahNum: ayatSurahNum, ayatNum: fromA, mode: 'quarter', quarter: ayatQuarter }));
                                        } else {
                                          preserveHizbRef.current = ayatHizb;
                                          setActiveHizbCoran(ayatHizb);
                                          setSelectedSurah(targetSurah);
                                          navigate(buildQuranRoute({ surahNum: ayatSurahNum, ayatNum: fromA, mode: 'hizb', hizb: ayatHizb }));
                                        }
                                      }}
                                    >
                                      OUVRIR S.{ayatSurahNum} ➔
                                    </button>
                                  )}
                                </div>
                                {fromA === 1 && ayatSurahNum !== 1 && ayatSurahNum !== 9 && (
                                  <div className="hizb-cross-bismillah">
                                    ❖ بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ❖
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          <div
                            className={`ayat-row${isOpen ? " active selected" : ""}${isPlaying ? " playing" : ""}${isCurrent ? " current" : ""}${ld.learned ? " learned" : ""}${isSelecting ? " selecting" : ""}${isOtherSurah ? " cross-surah-ayat" : ""}${Number(ayat.page) % 2 === 0 ? " page-even" : Number(ayat.page) % 2 === 1 ? " page-odd" : ""}${Number(ayat.numberInSurah) % 2 === 0 ? " verse-even" : " verse-odd"}${Number(ayat.numberInSurah) % 5 === 0 ? " verse-multiple-five" : ""}${rawPageStart ? " page-first-verse" : ""}${rawPageEnd ? " page-last-verse" : ""}${Number(ayat.numberInSurah) % 10 === 0 ? " verse-multiple-ten" : ""}${isPageStart ? " page-start" : ""}${isPageEnd ? " page-end" : ""}${isHizbStart ? " hizb-start" : ""}${isHizbEnd ? " hizb-end" : ""}${isQuarterStart ? " quarter-start" : ""}${isQuarterEnd ? " quarter-end" : ""}${isJuzStart ? " juz-start" : ""}${isJuzEnd ? " juz-end" : ""}`}
                            data-ayat-key={ayatCompositeKey}
                            data-ayat-index={globalIdx}
                            data-surah={ayatSurahNum}
                            data-ayat={ayat.numberInSurah}
                            data-ayat-selected={isOpen ? "true" : "false"}
                            data-inline-dock-owner={isInlineDockOwner ? "true" : undefined}
                            data-page={ayat.page ?? ""}
                            data-hizb={ayatHizb ?? ""}
                            data-quarter-hizb={ayatQuarter ?? ""}
                            data-juz={ayatJuz ?? ""}
                            style={{
                              ...(inLoop && !isPlaying && !isSelecting && !isOpen
                                ? { borderLeft: "2px solid var(--teal)", background: "rgba(62,184,160,0.04)" }
                                : isSelecting
                                  ? { borderLeft: "2px solid var(--gold)", background: "rgba(201,168,76,0.04)" }
                                  : {}),
                              containIntrinsicSize: `auto ${(virtualLayoutRef.current?.heights?.[globalIdx] ?? 116)}px`,
                            }}
                            ref={getVirtualRowRef(ayatCompositeKey, ayat.numberInSurah, globalIdx, isOtherSurah, isVirtualized)}>

                          <FastUiSlot
                            elementId="ayatDividers"
                            visibilityMap={uiElementsVisibility}
                            uiEditMode={uiEditMode}
                            condition={isPageStart || isHizbStart || isQuarterStart || isJuzStart}
                            inline={false}
                            showPlaceholder={visIdx === 0}
                            showRemove={visIdx === 0}
                          >
                            {(() => {
                              const pageSlice    = isPageStart    ? (isCrossMode ? visible : ayats).filter(a => a.page === ayat.page) : [];
                              const hizbSlice    = isHizbStart    ? (hizbMode && currentHizbCrossAyats.length > 0 ? currentHizbCrossAyats : ayats.filter(a => getAyatHizb(a) === ayatHizb)) : [];
                              const quarterSlice = isQuarterStart ? (quarterHizbMode && currentQuarterCrossAyats.length > 0 ? currentQuarterCrossAyats : ayats.filter(a => getAyatQuarterHizb(a) === ayatQuarter)) : [];
                              const juzSlice     = isJuzStart     ? (isCrossMode ? visible : ayats).filter(a => getAyatJuz(a) === ayatJuz) : [];
                              const pMast = isPageStart    ? computeDisplayedPartMastery(pageSlice, learnData, selectedSurah.number) : null;
                              const hMast = isHizbStart    ? computeDisplayedPartMastery(hizbSlice, learnData, selectedSurah.number) : null;
                              const qMast = isQuarterStart ? computeDisplayedPartMastery(quarterSlice, learnData, selectedSurah.number) : null;
                              const jMast = isJuzStart     ? computeDisplayedPartMastery(juzSlice, learnData, selectedSurah.number)  : null;
                              return (
                                <div className="edge-pills-bar start" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 4, padding: "2px 8px", margin: "2px 0", pointerEvents: "none" }}>
                                  {isPageStart && (
                                    <div className="page-edge-pill start" style={{ fontSize: 8, lineHeight: 1.2, padding: "2px 6px", margin: 0, maxWidth: "fit-content", pointerEvents: "auto" }} title={`Début page ${ayat.page} · Maîtrise ${pMast.masteryPct}% (${pMast.learnedCount}/${pMast.totalCount})`}>
                                      ◆ P.{ayat.page}
                                    </div>
                                  )}
                                  {isHizbStart && (
                                    <div
                                      className="hizb-edge-pill start"
                                      style={{ cursor: 'pointer', fontSize: 8, lineHeight: 1.2, padding: '2px 6px', margin: 0, maxWidth: 'fit-content', pointerEvents: 'auto' }}
                                      title={isHizbCrossSurah ? `Hizb ${ayatHizb} multi-sourates (S.${hizbBoundsForPill.startSurah}–S.${hizbBoundsForPill.endSurah}) — ${hizbBoundsForPill?.pageLabel || ''} — cliquer pour afficher tout le Hizb` : `Hizb ${ayatHizb} (${hizbBoundsForPill?.pageLabel || ''})`}
                                      onClick={e => {
                                        e.stopPropagation();
                                        setActiveHizbCoran(ayatHizb);
                                        if (!hizbMode) setHizbMode(true);
                                      }}
                                    >
                                      ◆ H.{ayatHizb}
                                    </div>
                                  )}
                                  {isQuarterStart && (
                                    <div
                                      className="quarter-edge-pill start"
                                      style={{ cursor: 'pointer' }}
                                      title={`Quart ${ayatQuarter}/240 (${quarterMetaForPill?.fullLabel || ''})${isQuarterCrossSurah ? ` · S.${quarterBoundsForPill.startSurah}–S.${quarterBoundsForPill.endSurah}` : ''} — cliquer pour afficher ce Quart de Hizb`}
                                      onClick={e => {
                                        e.stopPropagation();
                                        setActiveQuarterHizbCoran(ayatQuarter);
                                        if (!quarterHizbMode) setQuarterHizbMode(true);
                                      }}
                                    >
                                      ◔ QUART {ayatQuarter}/240{quarterMetaForPill ? ` · ${quarterMetaForPill.shortLabel}` : ''}{isQuarterCrossSurah ? ` · S.${quarterBoundsForPill.startSurah}–S.${quarterBoundsForPill.endSurah}` : ''} · {qMast.masteryPct}% ({qMast.learnedCount}/{qMast.totalCount})
                                    </div>
                                  )}
                                  {isJuzStart && (
                                    <div className="juz-edge-pill start">
                                      ◆ JUZ {ayatJuz} · {jMast.masteryPct}% ({jMast.learnedCount}/{jMast.totalCount})
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </FastUiSlot>

                          {/* Selection hint bar shown above the ayat when selecting */}
                          <AnimatedCollapsible isOpen={isSelecting || isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah))}>
                          {(isSelecting || isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah))) && (
                            <div className={`part-selection-hint-anim${submenuAnimationEnabled ? "" : " no-anim"}`} data-testid="part-group-selection-hint" data-ayat-number={ayat.numberInSurah} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "6px 22px 2px", background: "rgba(201,168,76,.05)" }}>
                              <span style={{ fontSize: 9, letterSpacing: 1.5, color: partSelectStep === 'start' ? "var(--gold2)" : "var(--teal2)", fontFamily: "'Cinzel',serif" }}>
                                {partGroupSelectionId ? "AJOUT AU BLOC — CLIQUEZ UNE PARTIE EXISTANTE DANS L’AYAT" : (partSelectStep === 'start' ? "① CLIQUEZ LE PREMIER MOT" : `② CLIQUEZ LE DERNIER MOT — début : `)}
                                {partSelectStep === 'end' && partSelectStart !== null && (
                                  <span style={{ fontFamily: "'Amiri Quran',serif", fontSize: 15, color: "var(--gold2)", marginRight: 4 }}>{ayatWords[partSelectStart]}</span>
                                )}
                              </span>
                              {isSelecting && !partGroupSelectionId && globalPartTemplates.length > 0 && (() => {
                                const selectedInlineTpl = partSelectTemplateId
                                  ? globalPartTemplates.find(t => t.id === partSelectTemplateId) || null
                                  : null;
                                return (
                                  <EditableUiSlot elementId="partTemplatePicker" inline={true}>
                                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
                                      <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--text3)", whiteSpace: "nowrap" }}>
                                        {selectedInlineTpl && (
                                          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: selectedInlineTpl.color || "#c878ff", flexShrink: 0 }} />
                                        )}
                                        <span>Modèle</span>
                                        <select
                                          data-testid="inline-create-part-template-select"
                                          aria-label="Modèle pour la partie en cours de création"
                                          value={partSelectTemplateId}
                                          onClick={e => e.stopPropagation()}
                                          onChange={e => setPartSelectTemplateId(e.target.value)}
                                          style={{
                                            maxWidth: 190, minWidth: 126, fontSize: 10, padding: "4px 8px", minHeight: 26,
                                            borderRadius: 6,
                                            border: selectedInlineTpl ? `1px solid ${selectedInlineTpl.color || "#c878ff"}` : "1px solid var(--border2)",
                                            background: "var(--surface2)",
                                            color: selectedInlineTpl ? (selectedInlineTpl.color || "#c878ff") : "var(--text2)",
                                          }}
                                        >
                                          <option value="">Sans modèle</option>
                                          {globalPartTemplates.map(template => (
                                            <option key={template.id} value={template.id}>{template.name}</option>
                                          ))}
                                        </select>
                                      </label>
                                      {selectedInlineTpl && (
                                        <button
                                          type="button"
                                          className="btn-small"
                                          aria-label="Retirer le modèle sélectionné"
                                          title="Ne plus appliquer de modèle"
                                          onClick={e => { e.stopPropagation(); setPartSelectTemplateId(""); }}
                                          style={{ fontSize: 10, padding: "3px 6px", color: "var(--text3)", borderColor: "var(--border2)" }}
                                        >✕</button>
                                      )}
                                    </div>
                                  </EditableUiSlot>
                                );
                              })()}
                              <button onClick={e => { e.stopPropagation(); setPartSelectAyat(null); setPartSelectStep(null); setPartSelectStart(null); setPartSelectGroupId(null); setPartSelectTemplateId(""); setPartGroupSelectionId(null); setPartGroupSelectionAyat(null); }}
                                style={{ marginLeft: "auto", fontSize: 9.5, letterSpacing: 0.6, padding: "4px 10px", border: "1px solid var(--border2)", background: "transparent", color: "var(--text2)", cursor: "pointer", borderRadius: 6, whiteSpace: "nowrap" }}>
                                Annuler
                              </button>
                            </div>
                          )}
                          </AnimatedCollapsible>

                          <div className={`ayat-main${isPlaying ? " ayat-playing" : ""}${isOpen ? " is-submenu-open" : ""}`}
                            data-submenu-open={isOpen ? "true" : "false"}
                            data-submenu-clickable={!isSelecting ? "true" : "false"}
                            title={isSelecting ? undefined : (isOpen ? "Cliquer pour fermer le sous-menu du verset" : "Cliquer pour ouvrir le sous-menu du verset")}
                            ref={el => {
                              ayatBodyRefs.current[ayatCompositeKey] = el;
                              if (!isOtherSurah) ayatBodyRefs.current[ayat.numberInSurah] = el;
                            }}
                            onClick={(e) => {
                              if (isSelecting) return; // don't open/close while selecting
                              if (selectionScrollTimerRef.current) {
                                clearTimeout(selectionScrollTimerRef.current);
                                selectionScrollTimerRef.current = null;
                              }
                              cancelSelectionScrollAnimation();
                              pendingSelectionScrollRef.current = null;
                              if (isOpen) {
                                if (isOtherSurah) {
                                  setOpenCrossAyatKey(null);
                                } else {
                                  setOpenAyatNum(null);
                                }
                                selectionDrivenRouteRef.current = null;
                                setAideMemoireClickModes(prev => { const n={...prev}; delete n[ayat.numberInSurah]; return n; });
                                setInlineGroupCreate(curr => curr?.ayatKey === ayatCompositeKey ? null : curr);
                                setInlineGroupEdit(curr => curr?.ayatKey === ayatCompositeKey ? null : curr);
                                return;
                              }
                              const openSubmenuNow = () => {
                                selectionScrollCancelRef.current = null;
                                selectionSmoothScrollUntilRef.current = 0;
                                selectionDrivenRouteRef.current = {
                                  surahNum: ayatSurahNum,
                                  ayatNum: ayat.numberInSurah,
                                  expiresAt: Date.now() + 1500,
                                };
                                if (isOtherSurah) {
                                  setOpenCrossAyatKey(ayatCompositeKey);
                                  setOpenAyatNum(null);
                                } else {
                                  setOpenAyatNum(ayat.numberInSurah);
                                  setOpenCrossAyatKey(null);
                                }
                                setSubmenuMode("lecture");
                              };
                              // Defer scrolling until the submenu has finished expanding; measuring
                              // the row before its content mounts leaves the final position offset.
                              pendingSelectionScrollRef.current = {
                                key: ayatCompositeKey,
                                ayatNum: ayat.numberInSurah,
                                isOtherSurah,
                              };
                              openSubmenuNow();
                            }}>
                            <div className="ayat-left-col" style={{ display:"flex", flexDirection:"column", alignItems:"center", gap: uiEditMode ? 14 : 5, flexShrink:0 }}>
                              {isOtherSurah && (
                                <span className="cross-surah-verse-tag" title={`Sourate ${ayatSurahNum} : ${ayat.surahEnglishName || ''}`}>
                                  S.{ayatSurahNum}
                                </span>
                              )}
                              <FastUiSlot
                                elementId="ayatNumber"
                                visibilityMap={uiElementsVisibility}
                                uiEditMode={uiEditMode}
                                inline={true}
                                showPlaceholder={visIdx === 0}
                                showRemove={visIdx === 0}
                              >
                                <div className="ayat-number-badge"
                                  title={isOtherSurah ? `Sourate ${ayatSurahNum} · Verset ${ayat.numberInSurah}${ayat.page != null ? ` · Page ${ayat.page}` : ''}` : `Verset ${ayat.numberInSurah}${ayat.page != null ? ` · Page ${ayat.page}` : ''}`}
                                  style={{cursor:'pointer'}}
                                >{ayat.numberInSurah}</div>
                              </FastUiSlot>
                              <FastUiSlot
                                elementId="ayatPageBadge"
                                visibilityMap={uiElementsVisibility}
                                uiEditMode={uiEditMode}
                                condition={ayat.page != null}
                                inline={true}
                                showPlaceholder={visIdx === 0}
                                showRemove={visIdx === 0}
                              >
                                <span
                                  className="ayat-page-badge"
                                  title={`Page Mushaf : ${ayat.page} (Verset ${ayat.numberInSurah})`}
                                >
                                  P.{ayat.page}
                                </span>
                              </FastUiSlot>
                              <FastUiSlot
                                elementId="ayatPlayBtn"
                                visibilityMap={uiElementsVisibility}
                                uiEditMode={uiEditMode}
                                inline={true}
                                showPlaceholder={visIdx === 0 || isOpen || isCurrent || isPlaying}
                                showRemove={visIdx === 0 || isOpen || isCurrent || isPlaying}
                              >
                                <button
                                  type="button"
                                  data-testid={`ayat-play-btn-${ayat.numberInSurah}`}
                                  className={`ayat-inline-play-btn${isPlaying ? " is-playing" : ""}`}
                                  title={isPlaying ? "Mettre en pause ce verset" : "Lire depuis ce verset"}
                                  aria-label={isPlaying ? "Mettre en pause ce verset" : "Lire depuis ce verset"}
                                  aria-pressed={isPlaying}
                                  onClick={handleToggleThisAyatPlay}
                                >{isPlaying ? "⏸" : "▶"}</button>
                              </FastUiSlot>
                              {isOpen && (
                                <button
                                  className={`ayat-inline-fs-btn${submenuAnimationEnabled ? " is-animated" : " no-anim"}`}
                                  title="Afficher en plein écran (Focus)"
                                  onClick={e => {
                                    e.stopPropagation();
                                    if (isOtherSurah) {
                                      const targetSurah = surahs.find(s => s.number === ayatSurahNum);
                                      if (targetSurah) {
                                        if (quarterHizbMode) {
                                          preserveQuarterHizbRef.current = ayatQuarter;
                                          setActiveQuarterHizbCoran(ayatQuarter);
                                        } else {
                                          preserveHizbRef.current = ayatHizb;
                                          setActiveHizbCoran(ayatHizb);
                                        }
                                        setSelectedSurah(targetSurah);
                                      }
                                    }
                                    const sourceBodyEl = e?.currentTarget?.closest?.(".ayat-main")
                                      || ayatBodyRefs.current[ayatCompositeKey]
                                      || ayatBodyRefs.current[ayat.numberInSurah];
                                    fsTransitionOriginRef.current = captureAyatTransitionOrigin(sourceBodyEl);
                                    setOpenAyatNum(ayat.numberInSurah);
                                    setExplicitFullScreen(true);
                                  }}
                                  style={{
                                    width:22, height:22, borderRadius:"50%", border:"1px solid rgba(201,168,76,.25)",
                                    background:"rgba(201,168,76,.06)",
                                    color:"var(--gold2)",
                                    fontSize:9, cursor:"pointer", display:"flex", alignItems:"center",
                                    justifyContent:"center", flexShrink:0, transition:"background-color .15s ease,border-color .15s ease,color .15s ease",
                                  }}>⛶</button>
                              )}
                              {!isSelecting && (
                                <span
                                  className={`ayat-submenu-indicator${isOpen ? " is-open" : ""}`}
                                  aria-hidden="true"
                                >
                                  <span className="ayat-submenu-indicator-chevron">▾</span>
                                </span>
                              )}
                              {inlineIconsPosition === "left" && shouldRenderSideIconsRail && renderInlineGroupToolbar(Boolean(inlineToolbarHasPartsArg), "rail")}
                            </div>
                            {renderAyatText()}
                            {(isElementVisible(uiElementsVisibility, "ayatMastery") || uiEditMode || (inlineIconsPosition === "right" && shouldRenderSideIconsRail)) && (
                              <div className="ayat-right-col">
                                <FastUiSlot
                                  elementId="ayatMastery"
                                  visibilityMap={uiElementsVisibility}
                                  uiEditMode={uiEditMode}
                                  inline={true}
                                  showPlaceholder={visIdx === 0}
                                  showRemove={visIdx === 0}
                                >
                                  {(() => {
                                    const m = masteryMap[lkey(ayatSurahNum, ayat.numberInSurah)] ?? 0;
                                    return (
                                      <div
                                        className="ayat-mastery-col"
                                        title={`Maîtrise du verset : ${m}%${ld.learned ? " · Appris" : ""}${ld.toRevise ? " · À réviser" : ""}${studyRecency ? ` · ${studyRecency.tooltip}` : ""}`}
                                        style={{
                                          display: "flex",
                                          flexDirection: "column",
                                          gap: 3,
                                          alignItems: "flex-end",
                                          justifyContent: "flex-start",
                                          flexShrink: 0,
                                          paddingTop: 3,
                                          minWidth: 52,
                                        }}
                                      >
                                        {/* Badge Maîtrise toujours visible */}
                                        <div
                                          className="ayat-mastery-badge"
                                          style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: 3,
                                            fontSize: 8,
                                            letterSpacing: 0.6,
                                            padding: "2px 5px",
                                            borderRadius: 8,
                                            border: `1px solid ${masteryColor(m)}`,
                                            color: masteryColor(m),
                                            background: m > 0 ? "rgba(255,255,255,.04)" : "rgba(255,255,255,.01)",
                                            fontFamily: "'Cinzel',serif",
                                            fontWeight: 700,
                                            whiteSpace: "nowrap",
                                          }}
                                        >
                                          <span style={{ fontSize: 6.5, opacity: 0.8, letterSpacing: 0.4 }}>MAÎTRISE</span>
                                          <span>{m}%</span>
                                          {ld.learned && <span style={{ color: "var(--green)", fontSize: 8 }}>✓</span>}
                                        </div>

                                        {/* Micro barre de progression de maîtrise */}
                                        <div
                                          style={{
                                            width: 46,
                                            height: 2.5,
                                            background: "var(--surface3)",
                                            borderRadius: 2,
                                            overflow: "hidden",
                                          }}
                                        >
                                          <div
                                            style={{
                                              height: "100%",
                                              width: `${m}%`,
                                              background: masteryColor(m),
                                              borderRadius: 2,
                                              transition: "width .3s ease",
                                            }}
                                          />
                                        </div>

                                        {/* Badge d'ancienneté d'étude (code couleurs sémantique) */}
                                        {showStudyRecency && studyRecency && (
                                          <span
                                            className="study-recency-badge"
                                            title={studyRecency.tooltip}
                                            style={{
                                              background: studyRecency.rgbaBg,
                                              border: `1px solid ${studyRecency.rgbaBorder}`,
                                              color: studyRecency.textColor,
                                            }}
                                          >
                                            <span className="study-recency-dot" style={{ background: studyRecency.hex }} />
                                            <span>{studyRecency.shortLabel}</span>
                                          </span>
                                        )}

                                        {/* Indicateurs complémentaires */}
                                        {ld.learned && (
                                          <span style={{ fontSize: 7.5, letterSpacing: 0.8, color: "var(--green)", fontFamily: "'Cinzel',serif", fontWeight: 700 }} title="Verset appris">
                                             ✓ APPRIS
                                          </span>
                                        )}
                                        {ld.toRevise && (
                                          <span style={{ fontSize: 7.5, letterSpacing: 0.6, color: "var(--gold2)", fontFamily: "'Cinzel',serif", fontWeight: 600 }} title="À réviser">
                                             🔖 RÉVISER
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </FastUiSlot>
                                {inlineIconsPosition === "right" && shouldRenderSideIconsRail && renderInlineGroupToolbar(Boolean(inlineToolbarHasPartsArg), "rail")}
                              </div>
                            )}
                          </div>

                          {/* Translation — full-width block below Arabic */}
                          {(translationLang || uiEditMode) && (() => {
                            const tList = translationLang ? translations[`${translationLang}:${ayatSurahNum}`] : null;
                            const tText = tList?.find(t => t.numberInSurah === ayat.numberInSurah)?.text;
                            return (
                              <FastUiSlot
                                elementId="ayatTranslation"
                                visibilityMap={uiElementsVisibility}
                                uiEditMode={uiEditMode}
                                condition={Boolean(translationLang && tText)}
                                inline={false}
                                showPlaceholder={visIdx === 0}
                                showRemove={visIdx === 0}
                              >
                                <div
                                  className="ayat-translation-block"
                                  style={{
                                    padding: '4px 14px 8px 54px',
                                    borderTop: '1px solid rgba(91,200,245,.08)',
                                    background: 'rgba(91,200,245,.03)',
                                    direction: translationLang === 'ur' ? 'rtl' : 'ltr',
                                  }}>
                                  <div style={{
                                    fontSize: 11,
                                    color: 'rgba(91,200,245,.6)',
                                    fontStyle: 'italic',
                                    lineHeight: 1.65,
                                    letterSpacing: .2,
                                  }}>
                                    {tText}
                                  </div>
                                </div>
                              </FastUiSlot>
                            );
                          })()}

                          <AnimatedSubmenu isOpen={isOpen}>
                            {isOpen ? (
                            <Submenu
                              ayat={ayat} surahNum={ayatSurahNum}
                              ld={ld} setLData={setLData}
                              submenuMode={submenuMode} setSubmenuMode={setSubmenuMode}
                              audioUrl={audioUrl(ayat)}
                              isMainPlaying={isMainPlaying}
                              timestamps={ts}
                              partSelectAyat={partSelectAyat} partSelectStep={partSelectStep}
                              onStartPartCreate={handleStartPartCreate}
                              onStartPartGroupSelection={handleStartPartGroupSelection}
                              disableAutoScroll={disableAyatAutoScroll}
                              onToggleAutoScroll={() => setDisableAyatAutoScroll(value => !value)}
                              globalPartGroups={globalPartGroups}
                              globalWordColors={globalWordColors}
                              selectedGlobalWordColor={selectedGlobalWordColor}
                              onSelectedGlobalWordColorChange={setSelectedGlobalWordColor}
                              onUpdateGlobalWordColor={setGlobalWordColor}
                              onClearGlobalWordColors={() => setGlobalWordColors({})}
                              onCreateGlobalPartGroup={createGlobalPartGroup}
                              onUpdateGlobalPartGroup={updateGlobalPartGroup}
                              onDeleteGlobalPartGroup={deleteGlobalPartGroup}
                              globalPartTemplates={globalPartTemplates}
                              selectedPartTemplateId={partSelectTemplateId}
                              onSelectedPartTemplateIdChange={setPartSelectTemplateId}

                              
                              collections={collections}
                              ayatInCollections={ayatInCollections(ayatSurahNum, ayat.numberInSurah)}
                              onOpenCollModal={handleOpenCollectionModal}
                              onLoadTimestamps={handleLoadAyatTimestamps}
                              onUpdateTimestamps={handleUpdateAyatTimestamps}
                              onLocalPlay={handleLocalPlayback}
                              
                              aideMemoireClickMode={aideMemoireClickModes[ayat.numberInSurah]||null}
                              setAideMemoireClickMode={handleSetAideMemoireClickMode}
                              spellCheck={spellCheck}
                              ayatLoopActive={!isOtherSurah && loopActive && loopStartNum === ayat.numberInSurah && loopEndNum === ayat.numberInSurah}
                              translationLang={translationLang}
                              ayatTranslation={translations[`${translationLang}:${ayatSurahNum}`]?.find(t => t.numberInSurah === ayat.numberInSurah)?.text}
                              wbwWords={wbwTranslations[`${translationLang}:${ayatSurahNum}`]?.[ayat.numberInSurah] || null}
                              onSetLoop={handleSetAyatLoop}
                              onFullScreen={handleEnterAyatFullscreen}
                              isAyatPlaying={isPlaying}
                              onToggleAyatPlay={handleToggleThisAyatPlay}
                            
                            />
                            ) : null}
                          </AnimatedSubmenu>
                          {(isPageEnd || isHizbEnd || isQuarterEnd || isJuzEnd) && (() => {
                            const pageSlice    = isPageEnd    ? (isCrossMode ? visible : ayats).filter(a => a.page === ayat.page) : [];
                            const hizbSlice    = isHizbEnd    ? (hizbMode && currentHizbCrossAyats.length > 0 ? currentHizbCrossAyats : ayats.filter(a => getAyatHizb(a) === ayatHizb)) : [];
                            const quarterSlice = isQuarterEnd ? (quarterHizbMode && currentQuarterCrossAyats.length > 0 ? currentQuarterCrossAyats : ayats.filter(a => getAyatQuarterHizb(a) === ayatQuarter)) : [];
                            const juzSlice     = isJuzEnd     ? (isCrossMode ? visible : ayats).filter(a => getAyatJuz(a) === ayatJuz) : [];
                            const pMast = isPageEnd    ? computeDisplayedPartMastery(pageSlice, learnData, selectedSurah.number) : null;
                            const hMast = isHizbEnd    ? computeDisplayedPartMastery(hizbSlice, learnData, selectedSurah.number) : null;
                            const qMast = isQuarterEnd ? computeDisplayedPartMastery(quarterSlice, learnData, selectedSurah.number) : null;
                            const jMast = isJuzEnd     ? computeDisplayedPartMastery(juzSlice, learnData, selectedSurah.number)  : null;
                            return (
                              <div className="edge-pills-bar end" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 4, padding: "2px 8px", margin: "2px 0", pointerEvents: "none" }}>
                                {isPageEnd && (
                                  <div className="page-edge-pill end" style={{ fontSize: 8, lineHeight: 1.2, padding: "2px 6px", margin: 0, maxWidth: "fit-content", pointerEvents: "auto" }} title={`Fin page ${ayat.page} · Maîtrise ${pMast.masteryPct}% (${pMast.learnedCount}/${pMast.totalCount})`}>
                                    FIN P.{ayat.page} ◆
                                  </div>
                                )}
                                {isHizbEnd && (
                                  <div
                                    className="hizb-edge-pill end"
                                    style={{ cursor: 'pointer', fontSize: 8, lineHeight: 1.2, padding: '2px 6px', margin: 0, maxWidth: 'fit-content', pointerEvents: 'auto' }}
                                    title={isHizbCrossSurah ? `Hizb ${ayatHizb} multi-sourates (S.${hizbBoundsForPill.startSurah}–S.${hizbBoundsForPill.endSurah}) — ${hizbBoundsForPill?.pageLabel || ''} — cliquer pour afficher tout le Hizb` : `Fin Hizb ${ayatHizb} (${hizbBoundsForPill?.pageLabel || ''})`}
                                    onClick={e => {
                                      e.stopPropagation();
                                      setActiveHizbCoran(ayatHizb);
                                      if (!hizbMode) setHizbMode(true);
                                    }}
                                  >
                                    FIN H.{ayatHizb} ◆
                                  </div>
                                )}
                                {isQuarterEnd && (
                                  <div
                                    className="quarter-edge-pill end"
                                    style={{ cursor: 'pointer' }}
                                    title={`Fin Quart ${ayatQuarter}/240 (${quarterMetaForPill?.fullLabel || ''})${isQuarterCrossSurah ? ` · S.${quarterBoundsForPill.startSurah}–S.${quarterBoundsForPill.endSurah}` : ''} — cliquer pour afficher ce Quart de Hizb`}
                                    onClick={e => {
                                      e.stopPropagation();
                                      setActiveQuarterHizbCoran(ayatQuarter);
                                      if (!quarterHizbMode) setQuarterHizbMode(true);
                                    }}
                                  >
                                    FIN · QUART {ayatQuarter}/240{quarterMetaForPill ? ` · ${quarterMetaForPill.shortLabel}` : ''}{isQuarterCrossSurah ? ` (S.${quarterBoundsForPill.startSurah}–S.${quarterBoundsForPill.endSurah})` : ''} · {qMast.masteryPct}% ({qMast.learnedCount}/{qMast.totalCount}) ◔
                                  </div>
                                )}
                                {isJuzEnd  && (
                                  <div className="juz-edge-pill end">
                                    FIN · JUZ {ayatJuz} · {jMast.masteryPct}% ({jMast.learnedCount}/{jMast.totalCount}) ◆
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                          </div>
                          {/* In normal mode, if this is the last verse of the surah and its Hizb continues into another surah, show a prompt to display the rest of the Hizb */}
                          {!hizbMode && !quarterHizbMode && !pageMode && !juzMode && visIdx === visible.length - 1 && isHizbCrossSurah && hizbBoundsForPill && hizbBoundsForPill.endSurah > selectedSurah.number && (
                            <div className="hizb-cross-notice-bar">
                              <span style={{ fontSize:8.5, letterSpacing:1, color:'#ffd166', fontFamily:"'Cinzel',serif", fontWeight:700 }}>
                                ۞ LE HIZB {ayatHizb} SE POURSUIT DANS S.{selectedSurah.number + 1} {SURAH_INFO[selectedSurah.number]?.en || ''} (S.{hizbBoundsForPill.startSurah}–S.{hizbBoundsForPill.endSurah})
                              </span>
                              <button
                                type="button"
                                className="hizb-cross-open-btn"
                                onClick={() => {
                                  setActiveHizbCoran(ayatHizb);
                                  setHizbMode(true);
                                }}
                              >
                                AFFICHER TOUT LE HIZB {ayatHizb} (MULTI-SOURATES) ➔
                              </button>
                            </div>
                          )}
                        </React.Fragment>
                      );
                      if (rowCacheKey) ayatRowCache.set(rowCacheKey, rowNode);
                      return rowNode;
                    })}
                          {isVirtualized && (
                            <div
                              aria-hidden="true"
                              data-quran-virtual-spacer="bottom"
                              style={{ height: `${virtualBottomSpacerHeight}px`, pointerEvents: "none" }}
                            />
                          )}
                        </>
                      ); })()}</>}

                  {/* Inter-surah navigation footer buttons */}
                  {selectedSurah && ayats && ayats.length > 0 && !loadingAyats && (
                    <div className="surah-footer-nav-bar">
                      <button
                        type="button"
                        className="surah-footer-nav-btn prev"
                        disabled={!prevSurah}
                        onClick={() => handleNavigateSurah('prev')}
                        title={prevSurah ? `Sourate précédente : ${prevSurah.englishName} (même verset)` : "Première sourate"}
                      >
                        ‹ {prevSurah ? `Sourate ${prevSurah.number} (${prevSurah.englishName})` : "1ʳᵉ sourate"}
                      </button>

                      <span style={{ fontSize: 10, color: 'var(--text3)', letterSpacing: 1, fontFamily: "'Cinzel',serif" }}>
                        № {selectedSurah.number} · {selectedSurah.englishName}
                      </span>

                      <button
                        type="button"
                        className="surah-footer-nav-btn next"
                        disabled={!nextSurah}
                        onClick={() => handleNavigateSurah('next')}
                        title={nextSurah ? `Sourate suivante : ${nextSurah.englishName} (même verset)` : "114ᵉ sourate"}
                      >
                        {nextSurah ? `Sourate ${nextSurah.number} (${nextSurah.englishName})` : "114ᵉ sourate"} ›
                      </button>
                    </div>
                  )}
                </div>

                <aside
                  ref={setInlineRightDockEl}
                  id="ayat-inline-right-dock"
                  className={`ayat-inline-right-dock${activeInlineDockState.hasControls ? " is-active" : ""}${submenuAnimationEnabled ? "" : " no-anim"}`}
                  data-dock-active={activeInlineDockState.hasControls ? "true" : "false"}
                  data-dock-anim={submenuAnimationEnabled ? "on" : "off"}
                  data-dock-ayat={activeInlineDockState.ayatNum || ""}
                  dir="ltr"
                  aria-label="Sous-contrôles inline"
                  onClick={e => e.stopPropagation()}
                >
                  {activeInlineDockState.hasControls && activeInlineDockState.ayatNum && (
                    <div className="ayat-inline-right-dock-header" data-testid="inline-right-dock-header">
                      v.{activeInlineDockState.ayatNum}
                    </div>
                  )}
                </aside>
                </div>

                {/* Floating quick surah navigation buttons */}
                {selectedSurah && (
                  <aside className="surah-floating-nav" aria-label="Changer de sourate">
                    <button
                      type="button"
                      className="surah-floating-btn prev"
                      disabled={!prevSurah}
                      onClick={() => handleNavigateSurah("prev")}
                      title={prevSurah ? `Sourate précédente : ${prevSurah.englishName} (même verset)` : "Première sourate"}
                      aria-label="Sourate précédente"
                    >
                      <span>‹</span>
                      <span className="btn-text">{prevSurah ? `S.${prevSurah.number}` : "Début"}</span>
                    </button>
                    <button
                      type="button"
                      className="surah-floating-btn next"
                      disabled={!nextSurah}
                      onClick={() => handleNavigateSurah("next")}
                      title={nextSurah ? `Sourate suivante : ${nextSurah.englishName} (même verset)` : "Dernière sourate"}
                      aria-label="Sourate suivante"
                    >
                      <span className="btn-text">{nextSurah ? `S.${nextSurah.number}` : "Fin"}</span>
                      <span>›</span>
                    </button>
                  </aside>
                )}
              </>
            )}
          </main></AnimatedPage>
            )} />
            <Route path="*" element={<Navigate to="/quran" replace />} />
          </Routes>
          {!parsedRoute.isBook3D && !isPendingPriority3DRedirect && (
            <StartupRouteReady onReady={markInitialRouteReady} />
          )}
          </Suspense>
        </div>

        {/* CONTEXT MENU — apparaît sur clic droit / appui long avec une sélection de texte dans un ayat */}
        {selMenuPresence.shouldRender && lastSelMenuRef.current && (() => {
          const activeSelMenu = selMenu || lastSelMenuRef.current;
          return (
          <>
            <div
              className={`sel-menu-backdrop${selMenuPresence.isClosing ? " is-closing" : ""}`}
              onClick={() => setSelMenu(null)}
              onContextMenu={e => { e.preventDefault(); setSelMenu(null); }}
              style={{ position:"fixed", inset:0, zIndex:998 }}
            />
            <div
              className={`sel-context-menu${selMenuPresence.isClosing ? " is-closing" : ""}${selMenuPresence.effectiveAnim ? "" : " no-anim"}`}
              aria-hidden={selMenuPresence.isClosing || undefined}
              style={{
                position:"fixed", top:activeSelMenu.y, left:activeSelMenu.x, zIndex:999,
                background:"var(--surface2)", border:"1px solid #c878ff", borderRadius:8,
                boxShadow:"0 6px 20px rgba(0,0,0,.4)", overflow:"hidden", minWidth:200,
              }}
            >
              <button onClick={searchSelectionInCollections} style={{
                display:"flex", alignItems:"center", gap:8, width:"100%", padding:"10px 14px",
                background:"transparent", border:"none", color:"var(--text)", fontSize:11,
                letterSpacing:.5, cursor:"pointer", textAlign:"left",
              }}
                onMouseEnter={e => e.currentTarget.style.background = "rgba(200,120,255,.12)"}
                onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                🔍 Rechercher la sélection
              </button>
              <div style={{ padding:"0 14px 8px", fontSize:9, color:"var(--text3)",
                whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:260, direction:"rtl" }}>
                {activeSelMenu.text}
              </div>
            </div>
          </>
          );
        })()}

        {/* HEADER TOOLS & ACCOUNT MODAL */}
        {showHeaderToolsModal && (
          <Suspense fallback={null}><HeaderToolsModal
            isOpen={showHeaderToolsModal}
            onClose={() => setShowHeaderToolsModal(false)}
            currentUser={currentUser}
            onSignOut={onSignOut}
            showArabicKeyboard={showArabicKeyboard}
            setShowArabicKeyboard={setShowArabicKeyboard}
            showRappel={showRappel}
            setShowRappel={setShowRappel}
            onOpenScheduledReminders={() => setShowScheduledReminders(true)}
            onOpenOptionsModal={() => setShowOptionsModal(true)}
            onOpenGlobalWordColorsModal={(tab = "colors") => setGlobalWordColorsModalTarget({
              standalone: true,
              tab: ["groups", "types", "phrases", "templates", "rules", "roots"].includes(tab) ? tab : "colors",
              surahNum: null,
              ayatNum: null,
              ayatKey: null,
              words: [],
            })}
            globalWordColorsCount={Object.keys(globalWordColors).length}
            globalPartGroupsCount={globalPartGroups.length}
            toggleVoice={toggleVoice}
            listening={listening}
            selectedSurah={selectedSurah}
            activeHizb={resolvedActiveHizb || activeHizbCoran}
            initialTab={headerToolsInitialTab}
            tooltipsEnabled={tooltipsEnabled}
            onToggleTooltips={() => setTooltipsEnabled(v => !v)}
            minimalistGroupsMode={minimalistGroupsMode}
            onToggleMinimalistGroups={() => setMinimalistGroupsMode(v => !v)}
            inlineIconsPosition={inlineIconsPosition}
            onChangeInlineIconsPosition={setInlineIconsPosition}
          /></Suspense>
        )}

        {/* UX MODE SELECTOR MODAL */}
        {showUxModeModal && (
          <Suspense fallback={null}><UxModeSelectorModal
            isOpen={showUxModeModal}
            onClose={() => dispatch(uiActions.setShowUxModeModal(false))}
          /></Suspense>
        )}

        {/* UI ELEMENTS VISIBILITY MODAL */}
        {showUiVisibilityModal && (
          <Suspense fallback={null}><UiElementsVisibilityModal
            isOpen={showUiVisibilityModal}
            onClose={() => dispatch(uiActions.setShowUiVisibilityModal(false))}
          /></Suspense>
        )}

        {/* DIRECT INLINE UI EDITING FLOATING TOOLBAR */}
        {uiEditMode && <Suspense fallback={null}><UiEditToolbar /></Suspense>}

        {/* Unremovable recovery trigger when a parent containing the UI editor button is hidden */}
        {uiRecoveryPresence.shouldRender && (() => {
          const isHeaderBarShown = shouldShowUiRecovery
            ? isHeaderBarShownForRecovery
            : lastRecoveryHeaderShownRef.current;
          return (
            <button
              id="ui-edit-recovery-btn"
              data-testid="ui-edit-recovery-btn"
              type="button"
              className={`ui-edit-recovery-btn${isHeaderBarShown ? " is-header-visible" : " is-header-hidden"}${uiRecoveryPresence.isClosing ? " is-closing" : ""}${uiRecoveryPresence.effectiveAnim ? "" : " no-anim"}`}
              aria-hidden={uiRecoveryPresence.isClosing || undefined}
              onClick={() => dispatch(uiActions.setUiEditMode(true))}
              title={isHeaderBarShown
                ? "Ouvrir l'éditeur d'interface (barre d'outils header masquée)"
                : "Ouvrir l'éditeur d'interface (en-tête masqué)"}
              aria-label="Ouvrir l'éditeur d'interface pour restaurer les éléments masqués"
            >
              <span className="ui-edit-recovery-icon" aria-hidden="true">✏️</span>
              <span className="ui-edit-recovery-label">UI ±</span>
            </button>
          );
        })()}

        {/* PLAYER AUDIO & TAJWEED OPTIONS MODAL */}
        {showPlayerAudioModal && (
          <Suspense fallback={null}><PlayerAudioOptionsModal
            isOpen={showPlayerAudioModal}
            onClose={() => setShowPlayerAudioModal(false)}
            currentMainAyat={currentMainAyat}
            selectedSurah={selectedSurah}
            timestampsMap={timestampsMapRef.current || timestampsMap}
            currentTimestamps={currentMainAyat && selectedSurah
              ? (timestampsMapRef.current[tskey(currentMainAyat.surah?.number || currentMainAyat.surahNumber || selectedSurah.number, currentMainAyat.numberInSurah)] ||
                timestampsMap[tskey(currentMainAyat.surah?.number || currentMainAyat.surahNumber || selectedSurah.number, currentMainAyat.numberInSurah)])
              : null}
            learnData={learnData}
            mainCurrentMs={mainCurrentMsRef.current}
            isPlaying={isMainPlaying}
            onLoadTimestamps={handleLoadAudioQuizTimestamps}
            timestampLoadStatus={audioQuizTimestampLoadStatus}
            loopActive={loopActive}
            setLoopActive={setLoopActive}
            loopStart={loopStart}
            setLoopStart={setLoopStart}
            loopEnd={loopEnd}
            setLoopEnd={setLoopEnd}
            loopMax={loopMax}
            setLoopMax={setLoopMax}
            loopCount={loopCount}
            setLoopCount={setLoopCount}
            activeRecitator={activeRecitator}
            recitatorId={recitatorId}
            onOpenReciterPicker={() => {
              setShowRecitPanel(true);
              setShowPlayerAudioModal(false);
            }}
            totalAyahs={ayats.length}
          /></Suspense>
        )}

        {/* AYAT FULL SCREEN (FOCUS) MODAL */}
        {(activePage === 'quran' && !isBookRoute && (fullScreenSelectedAyat || explicitFullScreen) && openAyatNum != null && selectedSurah) && (() => {
          const currentAyat = ayats.find(a => a.numberInSurah === openAyatNum);
          if (!currentAyat) return null;
          const tKey = `${translationLang}:${selectedSurah.number}`;
          const transText = translations[tKey]?.find(t => t.numberInSurah === openAyatNum)?.text;
          const currentTs = timestampsMap[tskey(selectedSurah.number, openAyatNum)];
          const currentLd = getLData(selectedSurah.number, openAyatNum);
          const isCurrentPlaying = playingAyatNum === openAyatNum && isMainPlaying;
          const masteryPct = masteryMap[lkey(selectedSurah.number, openAyatNum)] ?? 0;
          const isCurrentLoop = loopActive && loopStartNum === openAyatNum && loopEndNum === openAyatNum;

          const handleTogglePlay = () => {
            const idx = ayats.findIndex(a => a.numberInSurah === openAyatNum);
            if (idx < 0) return;
            if (isCurrentPlaying) {
              mainAudioRef.current?.pause();
              setIsMainPlaying(false);
            } else {
              playMainAyat(idx);
              setIsMainPlaying(true);
            }
          };

          const handleSelectAyat = (nextAyatNum) => {
            const stepRes = resolveFullScreenAyatSelection({
              surah: selectedSurah,
              nextAyatNum,
              totalAyats: ayats.length,
              currentRouteParams: parsedRoute,
              uxMode,
              isFullscreenActive: fullScreenSelectedAyat || explicitFullScreen,
            });
            if (!stepRes) return;
            pendingExplicitAyatRef.current = { surahNum: stepRes.surahNum, ayatNum: stepRes.ayatNum };
            pendingNavTargetRef.current = { path: stepRes.targetPath, expiresAt: Date.now() + 1000 };
            setOpenAyatNum(stepRes.ayatNum);
            navigate(stepRes.targetRoute);
            const nextIdx = ayats.findIndex(a => a.numberInSurah === stepRes.ayatNum);
            if (nextIdx >= 0 && isMainPlaying) {
              playMainAyat(nextIdx);
            }
          };

          const handleToggleLoop = () => {
            const idx = ayats.findIndex(a => a.numberInSurah === openAyatNum);
            if (idx === -1) return;
            if (isCurrentLoop) {
              setLoopActive(false);
            } else {
              setLoopStart(idx);
              setLoopEnd(idx);
              setLoopStartInput(openAyatNum);
              setLoopEndInput(openAyatNum);
              setLoopActive(true);
            }
          };

          const handleExitToNormalMode = () => {
            const exitOrigin = typeof document !== "undefined"
              ? captureFullscreenTransitionOrigin(document.getElementById("ayat-fullscreen-modal"))
              : null;
            fsTransitionOriginRef.current = null;
            pendingExplicitAyatRef.current = null;
            dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.LIST));
            if (fullScreenSelectedAyat) {
              dispatch(uiActions.setFullScreenSelectedAyat(false));
            }
            setExplicitFullScreen(false);
            if (parsedRoute.view === QURAN_READING_TIERS.FULLSCREEN && selectedSurah) {
              const targetPath = openAyatNum != null
                ? `/quran/${selectedSurah.number}/${openAyatNum}`
                : `/quran/${selectedSurah.number}`;
              pendingNavTargetRef.current = { path: targetPath, expiresAt: Date.now() + 1000 };
              navigate(
                buildQuranRoute({
                  activePage: "quran",
                  surahNum: selectedSurah.number,
                  ayatNum: openAyatNum,
                  view: isPriority3DProfile(uxMode) ? QURAN_READING_TIERS.LIST : null,
                }),
              );
            }
            const targetAyat = openAyatNum;
            const targetAyatKey = selectedSurah && targetAyat != null ? `${selectedSurah.number}:${targetAyat}` : null;
            if (targetAyatKey && exitOrigin && enableAnimations !== false) {
              scheduleFsExitAyatKey(targetAyatKey);
            }
            if (targetAyat != null) {
              requestAnimationFrame(() => {
                ayatRefs.current[targetAyat]?.scrollIntoView({ behavior: getPostAnimationScrollBehavior(), block: 'start' });
                if (exitOrigin && enableAnimations !== false) {
                  requestAnimationFrame(() => {
                    playFullscreenExitFlip({
                      targetAyatEl: ayatBodyRefs.current[targetAyat] || ayatRefs.current[targetAyat],
                      origin: exitOrigin,
                      enabled: true,
                    });
                  });
                }
              });
            }
            showToast(isPriority3DProfile(uxMode) ? "Liste des versets affichée" : "Mode de lecture normal rétabli", "info");
          };

          return (
            <Suspense fallback={null}><AyatFullScreenModal
              isOpen={true}
              transitionOrigin={fsTransitionOriginRef.current}
              onClose={() => {
                const exitOrigin = typeof document !== "undefined"
                  ? captureFullscreenTransitionOrigin(document.getElementById("ayat-fullscreen-modal"))
                  : null;
                const closingAyat = openAyatNum;
                const closingAyatKey = selectedSurah && closingAyat != null ? `${selectedSurah.number}:${closingAyat}` : null;
                fsTransitionOriginRef.current = null;
                pendingExplicitAyatRef.current = null;
                dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.LIST));
                if (fullScreenSelectedAyat) {
                  dispatch(uiActions.setFullScreenSelectedAyat(false));
                }
                if (closingAyatKey && exitOrigin && enableAnimations !== false) {
                  scheduleFsExitAyatKey(closingAyatKey);
                }
                setOpenAyatNum(null);
                setExplicitFullScreen(false);
                if (parsedRoute.view === QURAN_READING_TIERS.FULLSCREEN && selectedSurah) {
                  pendingNavTargetRef.current = { path: `/quran/${selectedSurah.number}`, expiresAt: Date.now() + 1000 };
                  navigate(
                    buildQuranRoute({
                      activePage: "quran",
                      surahNum: selectedSurah.number,
                      view: isPriority3DProfile(uxMode) ? QURAN_READING_TIERS.LIST : null,
                    }),
                    { replace: true }
                  );
                }
                if (exitOrigin && closingAyat != null && enableAnimations !== false) {
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      playFullscreenExitFlip({
                        targetAyatEl: ayatBodyRefs.current[closingAyat] || ayatRefs.current[closingAyat],
                        origin: exitOrigin,
                        enabled: true,
                      });
                    });
                  });
                }
              }}
              onExitToNormalMode={handleExitToNormalMode}
              onOpenBook3D={
                allow3D
                  ? () => {
                      pendingExplicitAyatRef.current = null;
                      pendingNavTargetRef.current = { path: "/quran/book3d", expiresAt: Date.now() + 1000 };
                      dispatch(uiActions.setQuranReadingTier(QURAN_READING_TIERS.BOOK3D));
                      setExplicitFullScreen(false);
                      navigate("/quran/book3d");
                    }
                  : undefined
              }
              ayat={currentAyat}
              selectedSurah={selectedSurah}
              ayats={ayats}
              translationLang={translationLang}
              translationText={transText}
              timestamps={currentTs}
              enableTimestamps={enableTimestamps}
              enableLetterByLetter={enableLetterByLetter}
              showQalqala={showQalqala}
              showMadd={showMadd}
              showIzhar={showIzhar}
              showIdgham={showIdgham}
              showIkhfa={showIkhfa}
              showIqlab={showIqlab}
              showGhunnah={showGhunnah}
              showShadda={showShadda}
              showTajweedTone={showTajweedTone}
              toggleTajweedTone={toggleTajweedTone}
              toggleQalqala={toggleQalqala}
              toggleMadd={toggleMadd}
              toggleIzhar={toggleIzhar}
              toggleIdgham={toggleIdgham}
              toggleIkhfa={toggleIkhfa}
              toggleIqlab={toggleIqlab}
              toggleGhunnah={toggleGhunnah}
              toggleShadda={toggleShadda}
              isPlaying={isCurrentPlaying}
              onTogglePlay={handleTogglePlay}
              onSelectAyat={handleSelectAyat}
              ld={currentLd}
              setLData={setLData}
              fullScreenOption={fullScreenSelectedAyat}
              onToggleFullScreenOption={() => dispatch(uiActions.toggleFullScreenSelectedAyat())}
              masteryPercent={masteryPct}
              loopActive={isCurrentLoop}
              onToggleLoop={handleToggleLoop}
              onFastBackward={handleFastBackward}
              reciterName={activeRecitator?.label || recitatorId}
              recitators={RECITATORS}
              recitatorId={recitatorId}
              onSelectReciter={(newId) => {
                const changed = newId !== recitatorId;
                setRecitatorId(newId);
                if (changed && mainAudioRef.current) {
                  loadedAyatIdxRef.current = null;
                  if (isMainPlaying) {
                    safeLoadAudio(mainAudioRef.current);
                    playWhenReady();
                    loadedAyatIdxRef.current = mainAyatIdx;
                  }
                }
              }}
              showParts={showParts}
              playingPart={playingPart}
              onPlayPartInline={(part, loop) => playPartInlineCommon(currentAyat, currentTs, part, loop)}
              onDeletePart={(part, opts) => handleDeleteInlinePart(selectedSurah.number, currentAyat.numberInSurah, getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah), part, currentLd, opts)}
              onRestoreDeletedPart={(snap) => {
                if (!snap) return;
                setLData(snap.surahNum, snap.ayatNum, d =>
                  restoreDeletedLearningPartToEntry(d, {
                    part: snap.part,
                    prevParts: snap.prevParts,
                    prevPartTombstones: snap.prevPartTombstones,
                    deletedAt: snap.deletedAt,
                  })
                );
              }}
              partSelectStart={partSelectStart}
              setPartSelectStart={setPartSelectStart}
              setPartSelectStep={setPartSelectStep}
              setPartSelectAyat={setPartSelectAyat}
              translations={translations}
              wbwTranslations={wbwTranslations}
              submenuMode={submenuMode}
              setSubmenuMode={setSubmenuMode}
              audioUrl={audioUrl(currentAyat)}
              onFetchTimestamps={async () => {
                const parsed = await loadTimestampsForSurah(selectedSurah.number, recitatorId, { force: true });
                if (parsed && Object.keys(parsed).length > 0) {
                  updateTimestamps(parsed);
                }
                return parsed;
              }}
              onLoadTimestamps={async (data, file, surahNumArg, ayatNumArg) => {
                const isSyntheticOrDomEvent = Boolean(
                  data &&
                  typeof data === "object" &&
                  (typeof data.preventDefault === "function" ||
                    data.nativeEvent ||
                    (typeof Event !== "undefined" && data instanceof Event))
                );
                if (data == null || typeof data !== "object" || isSyntheticOrDomEvent) {
                  const parsed = await loadTimestampsForSurah(selectedSurah.number, recitatorId, { force: true });
                  if (parsed && Object.keys(parsed).length > 0) {
                    updateTimestamps(parsed);
                  }
                  return parsed;
                }
                const imported = await importAyatTimestampsFile(
                  data,
                  surahNumArg ?? selectedSurah.number,
                  ayatNumArg ?? currentAyat.numberInSurah,
                  recitatorId
                );
                updateTimestamps(imported.allTimestamps);
                return imported;
              }}
              onUpdateTimestamps={data => {
                setTimestampsMap({ ...timestampsMap, [tskey(selectedSurah.number, currentAyat.numberInSurah)]: data });
              }}
              onLocalPlay={(ms) => setLocalPlaying(ms != null ? { ayatNum: currentAyat.numberInSurah, currentMs: ms } : null)}
              partSelectAyat={partSelectAyat}
              partSelectStep={partSelectStep}
              partGroupSelectionId={partGroupSelectionId}
              isInlineAudioMuteActive={Boolean(inlineAudioMuteByAyat[`${selectedSurah.number}:${currentAyat.numberInSurah}`])}
              globalPartGroups={globalPartGroups}
              globalWordColors={globalWordColors}
              globalWordStyles={globalWordStyles}
              globalWordRules={globalWordRules}
              globalWordTypes={isElementVisible(uiElementsVisibility, "wordTypesColoring") ? globalWordTypes : []}
              selectedGlobalWordColor={selectedGlobalWordColor}
              selectedGlobalWordTypeId={isElementVisible(uiElementsVisibility, "wordTypesColoring") ? selectedGlobalWordTypeId : null}
              onSetGlobalWordColor={setGlobalWordColor}
              onSelectedGlobalWordColorChange={setSelectedGlobalWordColor}
              onSelectedGlobalWordTypeIdChange={setSelectedGlobalWordTypeId}
              onToggleWordInGlobalWordType={toggleWordInGlobalWordTypeHandler}
              onOpenGlobalWordColorsModal={(tab = "types") => setGlobalWordColorsModalTarget({
                standalone: false,
                tab,
                surahNum: selectedSurah.number,
                ayatNum: currentAyat.numberInSurah,
                ayatKey: getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah),
                words: (currentAyat.text || "").split(" ").filter(Boolean),
              })}
              onCreateGlobalPartGroup={createGlobalPartGroup}
              onUpdateGlobalPartGroup={updateGlobalPartGroup}
              onDeleteGlobalPartGroup={deleteGlobalPartGroup}
              globalPhrasePatterns={globalPhrasePatterns}
              globalPartTemplates={globalPartTemplates}
              rootHighlightScope={rootHighlightScope}
              onRootHighlightScopeChange={(nextScope) => {
                setRootHighlightScope(nextScope);
                if (nextScope === "none") setSelectedHighlightRoot(null);
              }}
              selectedHighlightRoot={selectedHighlightRoot}
              onSelectedHighlightRootChange={setSelectedHighlightRoot}
              hizbCrossAyats={currentHizbCrossAyats}


              onStartPartCreate={(groupId = null) => {
                closeDiscoveryWithTransition(getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah));
                setPartSelectGroupId(null);
                setPartGroupSelectionId(null);
                setPartGroupSelectionAyat(null);
                setPartSelectAyat(currentAyat.numberInSurah);
                setPartSelectStep('start');
                setPartSelectStart(null);
              }}
              onStartPartGroupSelection={(groupId) => {
                setPartSelectGroupId(null);
                setPartSelectAyat(null);
                setPartSelectStep(null);
                setPartSelectStart(null);
                setPartGroupSelectionAyat(getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah));
                setPartGroupSelectionId(groupId);
              }}
              collections={collections}
              ayatInCollections={ayatInCollections(selectedSurah.number, currentAyat.numberInSurah)}
              onOpenCollModal={() => setCollModal({ surahNum: selectedSurah.number, surahEn: selectedSurah.englishName, ayatNum: currentAyat.numberInSurah, text: currentAyat.text, number: currentAyat.number })}
              aideMemoireClickMode={aideMemoireClickModes[currentAyat.numberInSurah]||null}
              setAideMemoireClickMode={(m)=>setAideMemoireClickModes(prev=>({...prev,[currentAyat.numberInSurah]:m}))}
              spellCheck={spellCheck}
              wbwWords={wbwTranslations[`${translationLang}:${selectedSurah.number}`]?.[currentAyat.numberInSurah] || null}
              isDiscoveryActive={isDiscoveryActive(inlineDiscoveryByAyat, getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah))}
              discoveryRevealedIndices={inlineDiscoveryByAyat[getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah)]?.revealedIndices || null}
              discoveryShowParts={discoveryShowParts}
              onToggleDiscoveryShowParts={() => setDiscoveryShowParts(v => !v)}
              minimalistGroupsMode={minimalistGroupsMode}
              inlineIconsPosition={inlineIconsPosition}
              onChangeInlineIconsPosition={setInlineIconsPosition}
              isInlineReviseMode={Boolean(inlineReviseModeByAyat[getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah)])}
              onToggleInlineReviseMode={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                setInlineReviseModeByAyat((prev) => ({ ...prev, [key]: !prev[key] }));
              }}
              onToggleInlineReviseWord={(wi) => {
                const totalW = (currentAyat?.text || "").split(" ").filter(Boolean).length;
                setLData(selectedSurah.number, currentAyat.numberInSurah, (d) =>
                  toggleWordInRevision(d, wi, totalW)
                );
              }}
              onToggleDiscovery={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                if (aideMemoireClickModes[currentAyat.numberInSurah]) {
                  handleSetAideMemoireClickMode(currentAyat.numberInSurah, null);
                }
                toggleDiscoveryWithTransition(key);
              }}
              onDiscoveryToggleWord={(wi) => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                const totalW = (currentAyat?.text || "").split(" ").filter(Boolean).length;
                setInlineDiscoveryByAyat((prev) =>
                  toggleDiscoveryWordIndex(prev, key, wi, totalW)
                );
              }}
              onDiscoveryRevealNext={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                const totalW = (currentAyat?.text || "").split(" ").filter(Boolean).length;
                setInlineDiscoveryByAyat((prev) =>
                  revealNextDiscoveryWord(prev, key, totalW)
                );
              }}
              onDiscoveryHideLast={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                const totalW = (currentAyat?.text || "").split(" ").filter(Boolean).length;
                setInlineDiscoveryByAyat((prev) =>
                  hideLastDiscoveryWord(prev, key, totalW)
                );
              }}
              onDiscoveryRevealAll={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                const totalW = (currentAyat?.text || "").split(" ").filter(Boolean).length;
                setInlineDiscoveryByAyat((prev) =>
                  revealAllDiscoveryWords(prev, key, totalW)
                );
              }}
              onDiscoveryHideAll={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                setInlineDiscoveryByAyat((prev) =>
                  hideAllDiscoveryWords(prev, key)
                );
              }}
              onDiscoveryClose={() => {
                const key = getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah);
                closeDiscoveryWithTransition(key);
              }}
            /></Suspense>
          );
        })()}

        <QuranPerformanceModal
          isOpen={showQuranPerformanceModal}
          onClose={() => setShowQuranPerformanceModal(false)}
        />

        {globalWordColorsModalTarget && (
          <Suspense fallback={null}>
            <GlobalWordColorsModal
              isOpen={Boolean(globalWordColorsModalTarget)}
              onClose={() => setGlobalWordColorsModalTarget(null)}
              ayatTarget={globalWordColorsModalTarget.standalone ? null : globalWordColorsModalTarget}
              initialTab={globalWordColorsModalTarget.tab || "colors"}
              globalWordColors={globalWordColors}
              globalWordStyles={globalWordStyles}
              onUpdateWordStyle={setGlobalWordStyle}
              globalWordRules={globalWordRules}
              onCreateWordRule={createGlobalWordRule}
              onUpdateWordRule={updateGlobalWordRule}
              onDeleteWordRule={deleteGlobalWordRule}
              showWordTypes={isElementVisible(uiElementsVisibility, "wordTypesColoring")}
              globalWordTypes={globalWordTypes}
              selectedWordTypeId={selectedGlobalWordTypeId}
              onSelectedWordTypeIdChange={setSelectedGlobalWordTypeId}
              onCreateWordType={createGlobalWordType}
              onUpdateWordType={updateGlobalWordType}
              onDeleteWordType={deleteGlobalWordType}
              onAddWordsToWordType={addWordsToGlobalWordTypeHandler}
              onRemoveWordFromWordType={removeWordFromGlobalWordTypeHandler}
              onToggleWordInWordType={toggleWordInGlobalWordTypeHandler}
              onRestoreDefaultWordTypes={restoreDefaultGlobalWordTypesHandler}
              onImportWordTypes={importGlobalWordTypesHandler}
              rootHighlightScope={rootHighlightScope}
              onRootHighlightScopeChange={(nextScope) => {
                setRootHighlightScope(nextScope);
                if (nextScope === "none") setSelectedHighlightRoot(null);
              }}
              selectedHighlightRoot={selectedHighlightRoot}
              onSelectedHighlightRootChange={setSelectedHighlightRoot}
              selectedColor={selectedGlobalWordColor}
              onSelectedColorChange={setSelectedGlobalWordColor}
              onUpdateWordColor={setGlobalWordColor}
              onClearAllWordColors={() => {
                setGlobalWordColors({});
                setGlobalWordStyles({});
                if (globalWordColorsModalTarget?.ayatKey) {
                  showInlineGroupFeedback(globalWordColorsModalTarget.ayatKey, {
                    icon: "🗑",
                    message: "Toutes les couleurs globales ont été supprimées.",
                    color: "#e05a5a",
                  }, 4500);
                }
              }}
              globalPartGroups={globalPartGroups}
              onCreateGroup={createGlobalPartGroup}
              onUpdateGroup={updateGlobalPartGroup}
              onDeleteGroup={deleteGlobalPartGroup}
              globalPhrasePatterns={globalPhrasePatterns}
              onCreatePhrasePattern={createGlobalPhrasePattern}
              onUpdatePhrasePattern={updateGlobalPhrasePattern}
              onDeletePhrasePattern={deleteGlobalPhrasePattern}
              globalPartTemplates={globalPartTemplates}
              onCreatePartTemplate={createGlobalPartTemplate}
              onUpdatePartTemplate={updateGlobalPartTemplate}
              onDeletePartTemplate={deleteGlobalPartTemplate}
              onStartGroupSelection={(groupId) => {
                const target = globalWordColorsModalTarget;
                if (!target || target.standalone || !target.surahNum || !target.ayatNum) return;
                setGlobalWordColorsModalTarget(null);
                handleStartPartGroupSelection(target.surahNum, target.ayatNum, groupId);
                const groupColor = globalPartGroups.find((g) => g.id === groupId)?.color || "#5bc8f5";
                showInlineGroupFeedback(target.ayatKey, {
                  icon: "▦",
                  message: "Mode ajout au groupe actif — cliquez sur des parties de l’ayat.",
                  color: groupColor,
                  dismissKey: "group_add_mode_active",
                }, 6000);
              }}
              isWordColorModeActive={Boolean(!globalWordColorsModalTarget.standalone && aideMemoireClickModes[globalWordColorsModalTarget.ayatNum] === "wordColor")}
              normalizeWord={normalizeAr}
              surahs={surahs || []}
              defaultSurahNum={selectedSurah?.number || null}
              defaultAyatNum={openAyatNum || lastAyatBySurah?.[selectedSurah?.number] || 1}
              loadedSurahNum={selectedSurah?.number || null}
              loadedAyats={ayats || []}
              loadSurahAyats={fetchAyats}
              loadSurahText={fetchSurahSimple}
              showSavedWordOccurrences={isElementVisible(uiElementsVisibility, "savedWordOccurrences")}
              showVerseGroups={isElementVisible(uiElementsVisibility, "verseGroupsPanel")}
              verseGroups={collections}
              onCreateVerseGroup={(name, color) => {
                dispatch(collectionsActions.createCollection({ name, color }));
              }}
              onUpdateVerseGroup={(id, changes) => {
                dispatch(collectionsActions.updateCollection({ id, ...changes }));
              }}
              onDeleteVerseGroup={deleteCollection}
              onToggleAyatInVerseGroup={toggleAyatInCollection}
              onToggleWordColorMode={(enable) => {
                const target = globalWordColorsModalTarget;
                if (!target || target.standalone) return;
                handleSetAideMemoireClickMode(target.ayatNum, enable ? "wordColor" : null);
                if (enable) {
                  setGlobalWordColorsModalTarget(null);
                  showInlineGroupFeedback(target.ayatKey, {
                    icon: "🎨",
                    message: `Mode coloration actif (${selectedGlobalWordColor}) — cliquez sur les mots de l’ayat.`,
                    color: selectedGlobalWordColor,
                    dismissKey: "word_color_mode_active",
                  }, 6000);
                } else {
                  showInlineGroupFeedback(target.ayatKey, {
                    icon: "✓",
                    message: "Mode coloration globale des mots terminé.",
                    color: selectedGlobalWordColor,
                  }, 4000);
                }
              }}
            />
          </Suspense>
        )}

        {/* OPTIONS & SETTINGS MODAL */}
        {showOptionsModal && (
          <Suspense fallback={null}><OptionsModal
            onClose={() => setShowOptionsModal(false)}
            onOpenReminders={() => setShowScheduledReminders(true)}
          /></Suspense>
        )}
        {showScheduledReminders && (
          <Suspense fallback={null}><ScheduledRemindersModal
            surahs={surahs}
            onClose={() => setShowScheduledReminders(false)}
            onNavigate={(path) => {
              setShowScheduledReminders(false);
              navigate(path);
            }}
          /></Suspense>
        )}
        {activeReminderToast && (
          <Suspense fallback={null}><NotificationToast
            payload={activeReminderToast}
            onClose={() => setActiveReminderToast(null)}
            onNavigate={(path) => {
              navigate(path);
            }}
          /></Suspense>
        )}
        {collModal && (
          <Suspense fallback={null}><CollectionModal
            ayat={collModal}
            collections={collections}
            onToggle={toggleAyatInCollection}
            onCreateAndAdd={(name) => {
              dispatch(collectionsActions.createCollectionWithAyat({ name, ayatEntry: collModal }));
            }}
            onClose={() => setCollModal(null)}
          /></Suspense>
        )}

        {/* RAPPEL WIDGET GLOBAL */}
        {showRappel && <Suspense fallback={null}><RappelWidget onClose={() => setShowRappel(false)} /></Suspense>}

        {/* AUDIO PERSISTANTS — toujours montés pour ne jamais interrompre la lecture en changeant de page */}
        <audio ref={silentAudioRef} src={SILENT_WAV} loop style={{ display:"none" }} />
        <audio
          ref={el => {
            mainAudioRef.current = el;
            window.__quranMainAudio = el;
            if (el) {
              el._ayatNum = currentMainAyat?.numberInSurah;
              applyAudioPlaybackRate(el, playbackRate);
            }
          }}
          src={audioUrl(currentMainAyat)}
          onEnded={handleMainEnded}
          onLoadedMetadata={(e) => applyAudioPlaybackRate(e.currentTarget, playbackRate)}
          onTimeUpdate={() => {
            const a = mainAudioRef.current;
            if (a) {
              const ms = a.currentTime * 1000;
              mainCurrentMsRef.current = ms;
              window.__quranMainMs = ms;
            }
          }}
          onPlay={(e) => {
            applyAudioPlaybackRate(e.currentTarget, playbackRate);
            setIsMainPlaying(true);
            startRaf();
          }}
          onPause={() => {
            if (!isPlayingRef.current) stopRaf();
          }}
          onStalled={() => {
            if (isPlayingRef.current && mainAudioRef.current) {
              // Try gentle reload if stalled
              if (mainAudioRef.current.readyState < 2) {
                safeLoadAudio(mainAudioRef.current);
                if (isPlayingRef.current) playWhenReady();
              }
            }
          }}
          onError={async () => {
            // 1. If offline or network error, attempt to load audio buffer directly from IndexedDB
            const url = audioUrl(currentMainAyat);
            const offlineUrl = await getPlayableAudioUrl(url);
            if (offlineUrl && offlineUrl !== url && mainAudioRef.current) {
              mainAudioRef.current.src = offlineUrl;
              safeLoadAudio(mainAudioRef.current);
              if (isPlayingRef.current) playWhenReady();
              return;
            }
            // 2. Current bitrate 404s for this reciter → fall back to the next candidate
            // automatically (and remember it), then retry without interrupting playback.
            const next = markBitrateBad(recitatorId);
            if (next != null) {
              setBitrateVersion(v => v + 1);
              loadedAyatIdxRef.current = null;
              requestAnimationFrame(() => {
                const a = mainAudioRef.current;
                if (!a) return;
                safeLoadAudio(a);
                loadedAyatIdxRef.current = mainAyatIdx;
                if (isMainPlaying) playWhenReady();
              });
            }
          }}
          style={{ display: "none" }}
        />

        {/* MAIN PLAYER (masqué en mode Livre 3D où le lecteur intégré gère tous les contrôles) */}
        {!parsedRoute.isBook3D && selectedSurah && ayats.length > 0 && (
          <div
            className="main-player"
            onTouchStart={handlePlayerTouchStart}
            onTouchEnd={handlePlayerTouchEnd}
          >

            <div className="player-row">
              <EditableUiSlot elementId="playerSurahTitle" inline={true}>
                <div className="player-info">
                  <div className="player-surah">{playerConfig.surahTitleFormat(selectedSurah)}</div>
                  <div className="player-ayah">
                    {playerConfig.verseCounterFormat(currentMainAyat?.numberInSurah || 1, ayats.length, loopActive ? `${loopStartNum}–${loopEndNum}${loopMax > 0 ? ` · ${loopCount + 1}/${loopMax}` : ''}` : '')}
                  </div>
                </div>
              </EditableUiSlot>

              <div className="player-controls">
                <EditableUiSlot elementId="playerControls" inline={true}>
                  <>
                    <button
                      className="ctrl-btn"
                      title={playerConfig.prevBtnAriaLabel ? playerConfig.prevBtnAriaLabel() : "Verset précédent"}
                      aria-label={playerConfig.prevBtnAriaLabel ? playerConfig.prevBtnAriaLabel() : "Verset précédent"}
                      onClick={() => {
                        const i = Math.max(loopActive ? loopStart : 0, mainAyatIdx - 1);
                        playMainAyat(i); if (isMainPlaying) playWhenReady();
                      }}
                    >{playerConfig.prevBtnText()}</button>
                    {playerConfig.showFastBackward && (
                      <button
                        className="ctrl-btn"
                        title="Reculer de 5 secondes (Retour rapide / Fast backward)"
                        aria-label="Reculer de 5 secondes"
                        onClick={handleFastBackward}>⏪</button>
                    )}
                    <button
                      className={`ctrl-btn play-btn${isChild ? ' child-play-btn' : isBeginner ? ' beginner-play-btn' : ''}`}
                      title={playerConfig.playBtnAriaLabel ? playerConfig.playBtnAriaLabel(isMainPlaying) : (isMainPlaying ? "Pause" : "Lecture")}
                      aria-label={playerConfig.playBtnAriaLabel ? playerConfig.playBtnAriaLabel(isMainPlaying) : (isMainPlaying ? "Pause" : "Lecture")}
                      onClick={() => {
                        if (!isMainPlaying) { playMainAyat(loopActive ? loopStart : mainAyatIdx); setIsMainPlaying(true); playWhenReady(); }
                        else { setIsMainPlaying(false); setPlayingAyatNum(null); safePauseAudio(mainAudioRef.current); }
                      }}
                    >{playerConfig.playBtnText(isMainPlaying)}</button>
                    <button
                      className="ctrl-btn"
                      title={playerConfig.nextBtnAriaLabel ? playerConfig.nextBtnAriaLabel() : "Verset suivant"}
                      aria-label={playerConfig.nextBtnAriaLabel ? playerConfig.nextBtnAriaLabel() : "Verset suivant"}
                      onClick={() => {
                        const i = Math.min(loopActive ? loopEnd : ayats.length - 1, mainAyatIdx + 1);
                        playMainAyat(i); if (isMainPlaying) playWhenReady();
                      }}
                    >{playerConfig.nextBtnText()}</button>
                    <EditableUiSlot elementId="playerSpeedSelect" inline={true}>
                      <PlaybackSpeedControl
                        variant="select"
                        compact={true}
                        className="player-speed-select"
                        testId="main-player-speed-select"
                      />
                    </EditableUiSlot>
                  </>
                </EditableUiSlot>
                <EditableUiSlot
                  elementId="playerLoop"
                  condition={playerConfig.showLoopButton}
                  inline={true}
                >
                  <button
                    className={`ctrl-btn${loopActive || showLoopBar ? " loop-on" : ""}`}
                    title={showLoopBar ? "Fermer les réglages de boucle" : (playerConfig.loopBtnAriaLabel ? playerConfig.loopBtnAriaLabel() : "Boucle de versets")}
                    aria-label={playerConfig.loopBtnAriaLabel ? playerConfig.loopBtnAriaLabel() : "Boucle de versets"}
                    onClick={() => {
                      if (!loopActive && !showLoopBar) {
                        setLoopActive(true);
                        setLoopCount(0);
                        setShowLoopBar(true);
                      } else {
                        setShowLoopBar(!showLoopBar);
                      }
                    }}
                    style={{ fontSize: 13 }}>{playerConfig.loopBtnText()}</button>
                </EditableUiSlot>
                {/* Options Tajwid & Audio */}
                <EditableUiSlot elementId="playerTajweedModal" inline={true}>
                  {isSimplifiedUxMode(uxMode) ? (
                    <button
                      id="player-audio-options-modal-btn"
                      className={`ctrl-btn player-tajweed-modal-trigger${(isCoachEnabled || silenceWordsToRevise) ? " loop-on" : ""}`}
                      onClick={() => setShowPlayerAudioModal(true)}
                      title="Options audio, Récitateur, Répétition & Tajwid"
                      aria-label="Ouvrir les options audio et Tajwid"
                    >
                      <span style={{ fontSize: 14 }}>🎨</span>
                      {(isCoachEnabled || silenceWordsToRevise || audioQuizMode !== "off") && (
                        <span style={{
                          position: "absolute",
                          top: 2,
                          right: 2,
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          backgroundColor: "#10b981",
                          display: "inline-block"
                        }} />
                      )}
                    </button>
                  ) : (
                    <>
                      {/* Silence / Masquage sur mots à réviser */}
                      <SilenceReviseControl
                        compact={true}
                        timestamps={currentMainAyat ? (timestampsMapRef.current[tskey(selectedSurah.number, currentMainAyat.numberInSurah)] || timestampsMap[tskey(selectedSurah.number, currentMainAyat.numberInSurah)]) : null}
                        ld={currentMainAyat ? learnData[`${selectedSurah.number}:${currentMainAyat.numberInSurah}`] : null}
                        ayatText={currentMainAyat?.text || ""}
                        surahNum={selectedSurah.number}
                        ayatNum={currentMainAyat?.numberInSurah}
                        currentMs={mainCurrentMsRef.current}
                        isPlaying={isMainPlaying}
                        onLoadTimestamps={() => {
                          loadTimestampsForSurah(selectedSurah.number, recitatorId, { force: true }).then(parsed => {
                            if (parsed && Object.keys(parsed).length > 0) updateTimestamps(parsed);
                          });
                        }}
                      />
                      {/* Coach Vocal Tajwid */}
                      <TajweedAudioCoachControl
                        compact={true}
                        timestamps={currentMainAyat ? (timestampsMapRef.current[tskey(selectedSurah.number, currentMainAyat.numberInSurah)] || timestampsMap[tskey(selectedSurah.number, currentMainAyat.numberInSurah)]) : null}
                        ayatText={currentMainAyat?.text || ""}
                        surahNum={selectedSurah.number}
                        ayatNum={currentMainAyat?.numberInSurah}
                        onLoadTimestamps={() => {
                          loadTimestampsForSurah(selectedSurah.number, recitatorId, { force: true }).then(parsed => {
                            if (parsed && Object.keys(parsed).length > 0) updateTimestamps(parsed);
                          });
                        }}
                      />
                    </>
                  )}
                </EditableUiSlot>
                {/* Reciter picker */}
                <EditableUiSlot
                  elementId="playerReciter"
                  condition={playerConfig.showStandaloneReciter}
                  inline={true}
                >
                  <button
                    className={`ctrl-btn reciter-trigger${showRecitPanel ? " loop-on" : ""}`}
                    aria-haspopup="dialog"
                    aria-expanded={showRecitPanel}
                    aria-label={`Choisir le récitateur. Actuel : ${activeRecitator?.label || recitatorId}`}
                    title={`Récitateur : ${activeRecitator?.label || recitatorId}`}
                    onClick={() => { setRecitatorSearch(""); setShowRecitPanel(v => !v); }}>
                    <span>{activeRecitator?.flag || '🎙️'}</span>
                    <span className="reciter-trigger-label">{activeRecitator?.label || 'Récitateur'}</span>
                  </button>
                </EditableUiSlot>
              </div>

              {showRecitPanel && createPortal(
                <>
                  <div className="reciter-sheet-backdrop" onClick={() => setShowRecitPanel(false)} aria-hidden="true" />
                  <section className="reciter-sheet" role="dialog" aria-modal="true" aria-labelledby="reciter-sheet-title">
                    <div className="reciter-sheet-header">
                      <div style={{ minWidth:0 }}>
                        <div id="reciter-sheet-title" className="reciter-sheet-title">CHOISIR UN RÉCITATEUR</div>
                        <div className="reciter-sheet-current">Actuel · {activeRecitator?.label || recitatorId}</div>
                      </div>
                      <button className="reciter-sheet-close" onClick={() => setShowRecitPanel(false)} aria-label="Fermer le choix du récitateur">×</button>
                    </div>
                    <input className="reciter-search" type="search" autoFocus value={recitatorSearch}
                      onChange={e => setRecitatorSearch(e.target.value)} placeholder="Rechercher un récitateur" aria-label="Rechercher un récitateur" />
                    <div className="reciter-list">
                      {visibleRecitators.map(r => (
                        <button key={r.id} className={`reciter-option${r.id === recitatorId ? ' selected' : ''}`} onClick={() => {
                          const changed = r.id !== recitatorId;
                          setRecitatorId(r.id);
                          setShowRecitPanel(false);
                          if (changed && mainAudioRef.current) {
                            loadedAyatIdxRef.current = null;
                            if (isMainPlaying) {
                              safeLoadAudio(mainAudioRef.current);
                              playWhenReady();
                              loadedAyatIdxRef.current = mainAyatIdx;
                            }
                          }
                        }}>
                          <span className="reciter-option-flag">{r.flag}</span>
                          <span className="reciter-option-name">{r.label}</span>
                          {r.id === recitatorId && <span className="reciter-option-check" aria-label="Sélectionné">✓</span>}
                        </button>
                      ))}
                      {visibleRecitators.length === 0 && <div className="reciter-empty">Aucun récitateur ne correspond à cette recherche.</div>}
                    </div>
                    <div className="reciter-sheet-footer">
                      <span>Débit audio · {bitrate} kbps</span>
                      <button className="reciter-reset" onClick={() => {
                        setReciterBitrate(recitatorId, bitrateOrderFor(recitatorId)[0]);
                        setBitrateVersion(v => v + 1);
                        loadedAyatIdxRef.current = null;
                        if (mainAudioRef.current) {
                          safeLoadAudio(mainAudioRef.current);
                          loadedAyatIdxRef.current = mainAyatIdx;
                          if (isMainPlaying) playWhenReady();
                        }
                      }}>Réinitialiser le débit</button>
                    </div>
                  </section>
                </>,
                document.body
              )}
            </div>

            {/* PROGRESS & TIMELINE BAR — Ligne dédiée pour éviter tout chevauchement et débordement de texte */}
            <EditableUiSlot elementId="playerProgressBar" inline={false}>
              <div className="player-progress-container">
              {(() => {
                const sn = selectedSurah.number;
                const ayatDurations = ayats.map(a => {
                  const ts = timestampsMap[tskey(sn, a.numberInSurah)];
                  if (!ts?.words?.length) return 0;
                  const allChars = ts.words.flatMap(w => w.chars || []);
                  const first = allChars[0], last = allChars[allChars.length - 1];
                  if (!first || !last) return 0;
                  return Math.max(0, (last.end || 0) - (first.start || 0));
                });
                const totalMs = ayatDurations.reduce((s, d) => s + d, 0);
                const fmt = ms => { const s = Math.floor(ms/1000); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; };

                if (totalMs <= 0) return (
                  <div className="player-progress">
                    <div className="progress-bar-wrap">
                      {loopActive && ayats.length > 1 && (
                        <div className="progress-range" style={{ left:`${(loopStart/ayats.length)*100}%`, width:`${((Math.min(loopEnd,ayats.length-1)-loopStart+1)/ayats.length)*100}%` }} />
                      )}
                      <div className="progress-bar-fill" style={{ width:`${((mainAyatIdx+1)/ayats.length)*100}%` }} />
                    </div>
                    <span className="progress-text">{mainAyatIdx+1}/{ayats.length}</span>
                  </div>
                );

                const prevMs = ayatDurations.slice(0, mainAyatIdx).reduce((s, d) => s + d, 0);
                const ts = timestampsMap[tskey(sn, currentMainAyat?.numberInSurah)];
                const ayatStartMs = ts?.words?.[0]?.chars?.[0]?.start ?? 0;
                const curMs = Math.max(0, prevMs + (mainCurrentMsRef.current - ayatStartMs));
                const pct = Math.min(100, (curMs / totalMs) * 100);

                // Loop range overlay
                const loopStartMs = ayatDurations.slice(0, loopStart).reduce((s,d)=>s+d,0);
                const loopEndMs   = ayatDurations.slice(0, Math.min(loopEnd,ayats.length-1)+1).reduce((s,d)=>s+d,0);

                return (
                  <div className="player-timeline-row">
                    <span className="player-time-label">{fmt(curMs)}</span>
                    <div className="player-timeline-track"
                      onClick={e => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const targetMs = (e.clientX - rect.left) / rect.width * totalMs;
                        let acc = 0;
                        for (let i = 0; i < ayats.length; i++) {
                          if (acc + ayatDurations[i] >= targetMs || i === ayats.length - 1) {
                            playMainAyat(i);
                            const tsA = timestampsMap[tskey(sn, ayats[i].numberInSurah)];
                            const aStart = tsA?.words?.[0]?.chars?.[0]?.start ?? 0;
                            setTimeout(() => {
                              if (mainAudioRef.current) {
                                mainAudioRef.current.currentTime = aStart/1000 + (targetMs-acc)/1000;
                                if (isMainPlaying) safePlayAudio(mainAudioRef.current);
                              }
                            }, 80);
                            break;
                          }
                          acc += ayatDurations[i];
                        }
                      }}>
                      {loopActive && <div className="player-timeline-loop" style={{ left:`${(loopStartMs/totalMs)*100}%`, width:`${((loopEndMs-loopStartMs)/totalMs)*100}%` }} />}
                      <div className="player-timeline-fill" style={{ width:`${pct}%` }} />
                    </div>
                    <span className="player-time-label">{fmt(totalMs)}</span>
                  </div>
                );
              })()}
              </div>
            </EditableUiSlot>

            {/* LOOP CONFIG BAR */}
            {showLoopBar && (
              <div className="loop-bar">
                <span className="loop-label">BOUCLE</span>
                <div className="loop-inputs">
                  <span className="loop-rep-label">DE</span>
                  <input className="loop-input" value={loopStartInput}
                    onChange={e => { const n = parseInt(e.target.value); if (!isNaN(n) && n >= 1) setLoopStartInput(n); }}
                    onBlur={applyLoopInputs}
                    onKeyDown={e => e.key === 'Enter' && applyLoopInputs()}
                    placeholder="1" />
                  <span className="loop-sep">→</span>
                  <input className="loop-input" value={loopEndInput}
                    onChange={e => { const n = parseInt(e.target.value); if (!isNaN(n) && n >= 1) setLoopEndInput(n); }}
                    onBlur={applyLoopInputs}
                    onKeyDown={e => e.key === 'Enter' && applyLoopInputs()}
                    placeholder={ayats.length} />
                  <button className="btn-small" onClick={() => {
                    applyLoopInputs(); setLoopActive(true); setLoopCount(0);
                    playMainAyat(ayats.findIndex(a => a.numberInSurah === ((typeof loopStartInput === "number" ? loopStartInput : parseInt(loopStartInput)) || 1)));
                    setIsMainPlaying(true);
                  }}>▶ GO</button>
                </div>

                <div className="loop-rep-wrap">
                  <span className="loop-rep-label">RÉPÉTER</span>
                  <div className="loop-rep-btns">
                    {[0, 2, 3, 5, 10].map(n => (
                      <button key={n} className={`loop-rep-btn${loopMax === n ? ' sel' : ''}`}
                        onClick={() => { setLoopMax(n); setLoopCount(0); }}>
                        {n === 0 ? '∞' : `×${n}`}
                      </button>
                    ))}
                  </div>
                </div>

                {loopActive && (
                  <div className="loop-count-badge">
                    CYCLE <span>{loopCount + 1}{loopMax > 0 ? `/${loopMax}` : ''}</span>
                  </div>
                )}

                <button className="btn-small" style={{ marginLeft: "auto" }}
                  onClick={() => { setLoopActive(false); setLoopCount(0); setShowLoopBar(false); }}>
                  ✕ DÉSACTIVER
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      <ArabicKeyboard
        show={showArabicKeyboard}
        onClose={() => {
          setShowArabicKeyboard(false);
          try { localStorage.setItem('quran_arabic_keyboard', '0'); } catch {}
          if (typeof window !== "undefined") window.dispatchEvent(new Event("quran:preferences-updated"));
        }}
      />
      <OfflineIndicator />
      {activeTajweedAnnouncement && (
        <TajweedCoachAnnouncementHUD
          announcement={activeTajweedAnnouncement}
          onManualResume={handleResumeFromTajweedCoach}
          autoResume={autoResume}
          delaySec={delaySec}
          isSpeaking={isTajweedSpeaking}
        />
      )}
      {showArchitectureModal && (
        <Suspense fallback={null}>
          <ArchitecturePdfModal
            isOpen={showArchitectureModal}
            onClose={() => setShowArchitectureModal(false)}
          />
        </Suspense>
      )}
      {showUxWizard && <Suspense fallback={null}><UxLevelWizardModal /></Suspense>}
      {showChildCelebrationModal && <Suspense fallback={null}><ChildUnlockQuranCelebrationModal /></Suspense>}
      {!initialScreenReady && <StartupLoadingScreen data-testid="app-startup-loading" overlay />}
    </>
    </ArabicKeyboardContext.Provider>
  );
}

// React StrictMode replays mount effects in development. Share one redirect
// result promise so the one-time OAuth response is consumed only once.
let googleRedirectResultPromise = null;

const getInitialGoogleRedirectResult = () => {
  if (!googleRedirectResultPromise) {
    logGoogleAuthDiagnostic("firebase-getRedirectResult-start", {
      projectId: firebaseAuth.app?.options?.projectId,
      authDomain: firebaseAuth.app?.options?.authDomain,
      resolver: "browserPopupRedirectResolver",
    });
    try {
      googleRedirectResultPromise = Promise.resolve(
        getRedirectResult(firebaseAuth, browserPopupRedirectResolver)
      ).then((result) => {
        logGoogleAuthDiagnostic("firebase-getRedirectResult-resolved", {
          hasResult: Boolean(result),
          hasUser: Boolean(result?.user),
          providerId: result?.providerId || null,
        });
        return result;
      }).catch((error) => {
        logGoogleAuthDiagnostic("firebase-getRedirectResult-rejected", {
          error: getGoogleAuthErrorDetails(error),
        });
        throw error;
      });
    } catch (error) {
      logGoogleAuthDiagnostic("firebase-getRedirectResult-threw", {
        error: getGoogleAuthErrorDetails(error),
      });
      googleRedirectResultPromise = Promise.reject(error);
    }
  }
  return googleRedirectResultPromise;
};

export default function App() {
  const [savedSession] = useState(() => getSavedSessionUser());
  const [user, setUser] = useState(() =>
    shouldRestoreSavedSession(savedSession) ? savedSession : undefined
  );
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const restoreNonFirebaseSession = ({ clearStaleFirebase = true } = {}) => {
      const saved = getSavedSessionUser();
      if (shouldRestoreSavedSession(saved)) {
        // Profil local / invité / démo : pas de session Firebase attendue.
        setUser(saved);
      } else {
        // A timeout is not proof that Firebase signed the user out. Preserve
        // a cached Firebase identity until the observer confirms a null user.
        if (saved && (clearStaleFirebase || !isCloudSyncEligible(saved))) {
          clearSessionUser();
        }
        setUser(null);
      }
    };

    logGoogleAuthDiagnostic("firebase-auth-bootstrap-start");
    return startFirebaseAuthBootstrap({
      auth: firebaseAuth,
      getRedirectResult: () => {
        if (!hasPendingGoogleRedirect()) {
          logGoogleAuthDiagnostic("firebase-redirect-result-skipped", {
            reason: "no-pending-google-redirect",
          });
          return Promise.resolve(null);
        }
        return getInitialGoogleRedirectResult().finally(() => {
          clearPendingGoogleRedirect();
        });
      },
      onAuthStateChanged,
      timeoutMs: AUTH_BOOTSTRAP_TIMEOUT_MS,

      onAuthenticated: (firebaseUser, metadata) => {
        logGoogleAuthDiagnostic("firebase-authenticated", {
          source: metadata?.source || "observer",
          hasUid: Boolean(firebaseUser?.uid),
          providerIds: (firebaseUser?.providerData || []).map((provider) => provider.providerId),
        });
        const savedSession = getSavedSessionUser();
        const verifiedLegacyOwner = Boolean(savedSession?.uid && savedSession.uid === firebaseUser?.uid);
        activateAccountStorageScope(firebaseUser?.uid, {
          allowLegacyMigration: verifiedLegacyOwner,
          legacyVerified: verifiedLegacyOwner,
        });
        store.dispatch(rehydrateAccountState());
        setUser(firebaseUser);
        saveSessionUser(firebaseUser);
        // Restore the HashRouter destination saved before the full-page
        // Google redirect, including when the observer wins the race.
        consumeGoogleRedirectRoute();
      },

      onSignedOut: ({ confirmed } = {}) => {
        logGoogleAuthDiagnostic("firebase-auth-signed-out", { confirmed: confirmed === true });
        if (confirmed) {
          const activeUid = getActiveStorageUid();
          if (activeUid) {
            deactivateAccountStorageScope(activeUid);
            store.dispatch(rehydrateAccountState());
          }
        }
        restoreNonFirebaseSession({ clearStaleFirebase: confirmed === true });
      },

      onRedirectError: (redirectError) => {
        logGoogleAuthDiagnostic("firebase-redirect-error-handler", {
          error: getGoogleAuthErrorDetails(redirectError),
        });
      },

      onAuthError: (authError, stage) => {
        logGoogleAuthDiagnostic("firebase-auth-error", {
          stage,
          error: getGoogleAuthErrorDetails(authError),
        });
      },

      onTimeout: () => {
        logGoogleAuthDiagnostic("firebase-auth-timeout", {
          timeoutMs: AUTH_BOOTSTRAP_TIMEOUT_MS,
        });
        restoreNonFirebaseSession({ clearStaleFirebase: false });
      },

      onReady: () => {
        logGoogleAuthDiagnostic("firebase-auth-ready");
        setAuthReady(true);
      },
    });
  }, []);

  const handleLoggedIn = useCallback((u) => {
    if (u?.uid) {
      const savedSession = getSavedSessionUser();
      const verifiedLegacyOwner = Boolean(savedSession?.uid && savedSession.uid === u.uid);
      activateAccountStorageScope(u.uid, {
        allowLegacyMigration: verifiedLegacyOwner,
        legacyVerified: verifiedLegacyOwner,
      });
      store.dispatch(rehydrateAccountState());
      saveSessionUser(u);
    } else {
      // Guest/demo sessions must never inherit the last Firebase account's working set.
      const activeUid = getActiveStorageUid();
      if (activeUid) {
        deactivateAccountStorageScope(activeUid);
        store.dispatch(rehydrateAccountState());
      }
    }
    setUser(u);
  }, []);

  const handleSignOut = () => {
    const previousUid = user?.uid || getActiveStorageUid() || null;
    clearSessionUser();
    deactivateAccountStorageScope(previousUid);
    store.dispatch(rehydrateAccountState());
    setUser(null); // immédiat : ne dépend pas du résultat réseau des déconnexions
    signOut(firebaseAuth).catch(() => {});
    nativeSignOut();
  };

  if (!authReady && user === undefined) {
    return <StartupLoadingScreen data-testid="auth-bootstrap-loading" />;
  }

  if (!user) {
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html:
          `:root{--bg:#0c0e14;--surface:#13161f;--surface2:#1a1e2a;--border:#2a2f40;--border2:#363c52;--gold:#c9a84c;--gold2:#e8c96e;--text:#e8e4d8;--text2:#a89f8c;--text3:#6e6659;--red:#e05a5a;}*{box-sizing:border-box;margin:0;padding:0;}` }}
        />
        <LoginScreen onLoggedIn={handleLoggedIn} />
      </>
    );
  }

  return (
    <Provider store={store}>
      <HashRouter>
        {/* Synchro cloud réservée aux vraies sessions Firebase : un profil
            local, invité ou démo a un uid fictif (users/<uid> devinable). */}
        {isCloudSyncEligible(user) && <Suspense fallback={null}><CloudSyncManager uid={user.uid} /></Suspense>}
        <SyncConsole />
        <UiElementPositionRestorer />
        <ErrorBoundary>
          <AppInner currentUser={user} onSignOut={handleSignOut} />
        </ErrorBoundary>
      </HashRouter>
    </Provider>
  );
}
