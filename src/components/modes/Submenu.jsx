import { fixChars } from "../../utils/reciterAudio.js";
import React, { useState, useRef, useEffect, useCallback, Suspense, lazy } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { AnimatedSubmenu, prefersReducedMotion, getSubmenuAnimationDelayMs } from "../common/AnimatedWrappers.jsx";
import { LectureMode } from "./LectureMode.jsx";
import { ErrorBoundary } from "../common/ErrorBoundary.jsx";
import { computeMastery, masteryColor } from "../common/Mastery.jsx";
import { scanAyatTajweed } from "../../utils/tajweedRules.js";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

const isTransientImportError = (err) => {
  const msg = String(err?.message || err || "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(msg);
};

export const loadSubmenuModuleWithRetry = async (importer, retries = 2, delayMs = 350) => {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await importer();
    } catch (err) {
      lastError = err;
      if (attempt < retries && isTransientImportError(err)) {
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
};

const ToRevisePanel = lazy(() => loadSubmenuModuleWithRetry(() => import("../revision/ToRevisePanel.jsx").then((m) => ({ default: m.ToRevisePanel }))));
const AyatCollectionsTab = lazy(() => loadSubmenuModuleWithRetry(() => import("../collections/AyatCollectionsTab.jsx").then((m) => ({ default: m.AyatCollectionsTab }))));
const DecouverteMode = lazy(() => loadSubmenuModuleWithRetry(() => import("./DecouverteMode.jsx").then((m) => ({ default: m.DecouverteMode }))));
const ApprentissageMode = lazy(() => loadSubmenuModuleWithRetry(() => import("./ApprentissageMode.jsx").then((m) => ({ default: m.ApprentissageMode }))));
const InfoMode = lazy(() => loadSubmenuModuleWithRetry(() => import("./InfoMode.jsx").then((m) => ({ default: m.InfoMode }))));
const AideMemoireMode = lazy(() => loadSubmenuModuleWithRetry(() => import("./AideMemoireMode.jsx").then((m) => ({ default: m.AideMemoireMode }))));
const RevisionEcritureMode = lazy(() => loadSubmenuModuleWithRetry(() => import("./RevisionEcritureMode.jsx").then((m) => ({ default: m.RevisionEcritureMode }))));
const TajweedExercice = lazy(() => loadSubmenuModuleWithRetry(() => import("./TajweedExercice.jsx").then((m) => ({ default: m.TajweedExercice }))));
const AyatMemorisationWorkflow = lazy(() => loadSubmenuModuleWithRetry(() => import("../memorisation/AyatMemorisationWorkflow.jsx").then((m) => ({ default: m.AyatMemorisationWorkflow }))));
const SubmenuSelectorModal = lazy(() => loadSubmenuModuleWithRetry(() => import("../common/SubmenuSelectorModal.jsx").then((m) => ({ default: m.SubmenuSelectorModal }))));

export const Submenu = React.memo(function Submenu({ ayat, surahNum, ld, setLData, submenuMode, setSubmenuMode, audioUrl, isMainPlaying, isAyatPlaying = false, onToggleAyatPlay = null, timestamps, onLoadTimestamps, onUpdateTimestamps, onLocalPlay, partSelectAyat, partSelectStep, onStartPartCreate, onStartPartGroupSelection, disableAutoScroll = false, onToggleAutoScroll, collections, ayatInCollections, onOpenCollModal, aideMemoireClickMode, setAideMemoireClickMode, spellCheck, onSetLoop, ayatLoopActive, translationLang, ayatTranslation, wbwWords, onFullScreen, globalPartGroups, globalWordColors, selectedGlobalWordColor, onSelectedGlobalWordColorChange, onUpdateGlobalWordColor, onClearGlobalWordColors, onCreateGlobalPartGroup, onUpdateGlobalPartGroup, onDeleteGlobalPartGroup, globalPartTemplates, selectedPartTemplateId, onSelectedPartTemplateIdChange }) {
  const [copied, setCopied] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSelectorModal, setShowSelectorModal] = useState(false);
  const scrollRef = useRef(null);
  const moreMenuRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const submenuAnimationEnabled = useSelector(sel.submenuAnimationEnabled);
  const uiElementsVisibility = useSelector(sel.uiElementsVisibility);
  const isAyatPlayBtnHidden = uiElementsVisibility?.ayatPlayBtn === false;
  const modeTransitionEnabled = Boolean(submenuAnimationEnabled) && !prefersReducedMotion();

  const shouldComputeTajweedNow = !modeTransitionEnabled || submenuMode === "decouverte" || submenuMode === "tajweed";
  const [deferredTajweed, setDeferredTajweed] = useState(() => ({
    text: shouldComputeTajweedNow ? (ayat?.text || "") : null,
    count: shouldComputeTajweedNow ? scanAyatTajweed(ayat?.text || "").length : 0,
  }));
  useEffect(() => {
    const text = ayat?.text || "";
    if (!text) {
      setDeferredTajweed({ text: "", count: 0 });
      return undefined;
    }
    if (shouldComputeTajweedNow) {
      setDeferredTajweed((prev) => (prev.text === text ? prev : { text, count: scanAyatTajweed(text).length }));
      return undefined;
    }
    const delayMs = getSubmenuAnimationDelayMs(submenuAnimationEnabled);
    const timer = setTimeout(() => {
      setDeferredTajweed((prev) => (prev.text === text ? prev : { text, count: scanAyatTajweed(text).length }));
    }, delayMs);
    return () => clearTimeout(timer);
  }, [ayat?.text, shouldComputeTajweedNow, submenuAnimationEnabled]);
  const ayatTajweedCount = deferredTajweed.text === (ayat?.text || "") ? deferredTajweed.count : 0;

  const PRIMARY_MODES = [
    { id: "lecture",       label: "LECTURE" },
    {
      id: "decouverte",
      label: "👁 DÉCOUVERTE",
      badge: ayatTajweedCount > 0 ? `☪ ${ayatTajweedCount}` : null,
      badgeTitle: `${ayatTajweedCount} règle${ayatTajweedCount > 1 ? 's' : ''} de Tajwid sur ce verset`
    },
    { id: "apprentissage", label: "✂ APPRENTISSAGE" },
    { id: "progression",   label: "🎯 MÉMORISATION", highlight: !!ld?.memorisationState?.stepProgress },
    { id: "tajweed",       label: "☪ TAJWEED" },
  ];

  const SECONDARY_MODES = [
    { id: "memoire",     label: "📖 Aide Mémoire", desc: "Indices visuels & mots clés" },
    { id: "reviser",     label: `🔖 À Réviser${ld?.toRevise ? " •" : ""}`, desc: "Cibler des mots ou lettres", highlight: !!ld?.toRevise },
    { id: "collections", label: `🗂 Collections${ayatInCollections?.length > 0 ? ` (${ayatInCollections.length})` : ""}`, desc: "Classer ce verset par thème", highlight: ayatInCollections?.length > 0 },
    { id: "infos",       label: "ℹ Infos & Notes", desc: "Détails et notes personnelles" },
  ];

  const activeSecondaryMode = SECONDARY_MODES.find(m => m.id === submenuMode);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const alignActiveTab = () => {
      checkScroll();
      const activeBtn = el.querySelector(".mode-btn.active");
      if (activeBtn) {
        // Keep tab visibility horizontal-only: scrollIntoView can also move the page vertically.
        const containerRect = el.getBoundingClientRect();
        const buttonRect = activeBtn.getBoundingClientRect();
        const isOutside = buttonRect.left < containerRect.left || buttonRect.right > containerRect.right;
        if (isOutside) {
          const targetLeft = el.scrollLeft + buttonRect.left - containerRect.left - (el.clientWidth - buttonRect.width) / 2;
          el.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
        }
      }
    };
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);

    const delayMs = modeTransitionEnabled ? getSubmenuAnimationDelayMs(submenuAnimationEnabled) : 0;
    let measureTimer = null;
    if (delayMs > 0) {
      measureTimer = setTimeout(alignActiveTab, delayMs);
    } else {
      alignActiveTab();
    }

    return () => {
      if (measureTimer) clearTimeout(measureTimer);
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [submenuMode, checkScroll, modeTransitionEnabled, submenuAnimationEnabled]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handleOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [showMoreMenu]);

  const slideModes = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === "left" ? -160 : 160, behavior: "smooth" });
  };

  const handleWheel = (e) => {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += e.deltaY;
    }
  };

  const hasSecondaryBadge = !!ld?.toRevise || (ayatInCollections?.length > 0) || ayatLoopActive;
  const verseMastery = React.useMemo(() => computeMastery(ld, ayat.text), [ld, ayat.text]);

  return (
    <div
      className="submenu"
      data-submenu-mode={submenuMode}
      data-no-swipe="true"
      onClick={e => e.stopPropagation()}
      onTouchStart={e => e.stopPropagation()}
      onTouchEnd={e => e.stopPropagation()}
    >
      <EditableUiSlot elementId="studyHeaderWrapper" inline={false} className="ui-edit-header-container">
        <div className="submenu-header-wrapper">
          <EditableUiSlot elementId="studyModeTabs" inline={true} className="ui-edit-submenu-tabs-slot">
            {canScrollLeft && (
              <button
                type="button"
                className="submenu-scroll-arrow left"
                onClick={() => slideModes("left")}
                aria-label="Faire défiler vers la gauche"
              >
                ‹
              </button>
            )}

            <div
              ref={scrollRef}
              className={`submenu-header${canScrollLeft ? " fade-left" : ""}${canScrollRight ? " fade-right" : ""}`}
              data-no-swipe="true"
              onWheel={handleWheel}
              onTouchStart={e => e.stopPropagation()}
              onTouchEnd={e => { e.stopPropagation(); checkScroll(); }}
              style={{ touchAction: "pan-x", WebkitOverflowScrolling: "touch" }}
            >
              {PRIMARY_MODES.map(m => (
                <button
                  key={m.id}
                  type="button"
                  className={`mode-btn${submenuMode === m.id ? " active" : ""}`}
                  onClick={() => { setSubmenuMode(m.id); setShowMoreMenu(false); }}
                  style={submenuMode !== m.id && m.highlight ? { color: "var(--gold2)" } : undefined}
                >
                  <span>{m.label}</span>
                  {m.badge && (
                    <span
                      title={m.badgeTitle}
                      style={{
                        marginLeft: 5,
                        fontSize: 7.5,
                        padding: "1px 5px",
                        borderRadius: 10,
                        background: submenuMode === m.id ? "rgba(251, 191, 36, 0.28)" : "rgba(251, 191, 36, 0.14)",
                        border: "1px solid rgba(251, 191, 36, 0.45)",
                        color: "#fbbf24",
                        fontWeight: 700,
                        lineHeight: 1,
                        display: "inline-flex",
                        alignItems: "center"
                      }}
                    >
                      {m.badge}
                    </span>
                  )}
                </button>
              ))}

              {activeSecondaryMode && (
                <button
                  type="button"
                  className="mode-btn active"
                  onClick={() => setShowMoreMenu(v => !v)}
                >
                  {activeSecondaryMode.label.toUpperCase()}
                </button>
              )}
            </div>

            {canScrollRight && (
              <button
                type="button"
                className="submenu-scroll-arrow right"
                onClick={() => slideModes("right")}
                aria-label="Faire défiler vers la droite"
              >
                ›
              </button>
            )}
          </EditableUiSlot>

          <div className="submenu-meta-actions">
            {isAyatPlayBtnHidden && typeof onToggleAyatPlay === "function" && (
              <button
                type="button"
                className={`mode-btn submenu-ayat-play-btn${isAyatPlaying ? " is-playing" : ""}`}
                data-testid="submenu-ayat-play-fallback-btn"
                aria-label={isAyatPlaying ? "Mettre en pause ce verset" : "Lire ce verset"}
                aria-pressed={Boolean(isAyatPlaying)}
                title={isAyatPlaying ? "Mettre en pause la lecture de ce verset" : "Lire ce verset (bouton rapide masqué)"}
                onClick={onToggleAyatPlay}
              >
                <span aria-hidden="true">{isAyatPlaying ? "⏸" : "▶"}</span>
                <span>{isAyatPlaying ? "PAUSE" : "LIRE"}</span>
              </button>
            )}
            <EditableUiSlot elementId="studyAutoScrollToggle" inline={true}>
              <button
                type="button"
                className="mode-btn"
                data-testid="ayat-auto-scroll-debug-toggle"
                aria-label={disableAutoScroll ? "Activer le défilement automatique" : "Désactiver le défilement automatique"}
                aria-pressed={Boolean(disableAutoScroll)}
                title={disableAutoScroll ? "Défilement automatique désactivé" : "Défilement automatique activé"}
                onClick={onToggleAutoScroll}
                style={{
                  border: "1px solid var(--border2)",
                  color: disableAutoScroll ? "var(--gold2)" : "var(--text3)",
                  background: disableAutoScroll ? "rgba(251,191,36,.12)" : "transparent",
                  whiteSpace: "nowrap",
                  fontSize: 8,
                }}
              >
                {disableAutoScroll ? "🐞 SCROLL OFF" : "🐞 SCROLL ON"}
              </button>
            </EditableUiSlot>
            {/* Badge Maîtrise du verset */}
            <EditableUiSlot elementId="studyVerseMastery" inline={true}>
              <div
                className="submenu-verse-mastery-chip"
                title={`Maîtrise de ce verset : ${verseMastery}%${ld?.learned ? ' · Appris' : ''}${ld?.toRevise ? ' · À réviser' : ''}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: 8,
                  padding: "3px 7px",
                  borderRadius: 6,
                  border: `1px solid ${masteryColor(verseMastery)}`,
                  color: masteryColor(verseMastery),
                  background: verseMastery > 0 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.02)",
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 700,
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                  lineHeight: 1.2,
                }}
              >
                <span style={{ fontSize: 6.5, opacity: 0.8 }}>MAÎTRISE</span>
                <span>{verseMastery}%</span>
                {ld?.learned && <span style={{ color: "var(--green)" }}>✓</span>}
              </div>
            </EditableUiSlot>

            <EditableUiSlot elementId="studyVersePage" condition={ayat?.page != null} inline={true}>
              <div
                className="submenu-page-chip"
                title={`Page Mushaf : ${ayat?.page} (Verset ${ayat?.numberInSurah})`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 8,
                  padding: "3px 7px",
                  borderRadius: 6,
                  border: "1px solid rgba(200,120,255,.35)",
                  color: "#c878ff",
                  background: "rgba(200,120,255,.12)",
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 700,
                  flexShrink: 0,
                  whiteSpace: "nowrap",
                  lineHeight: 1.2,
                }}
              >
                <span>📖 P.{ayat?.page}</span>
              </div>
            </EditableUiSlot>

            {/* Improved UX Mode Selector Modal Trigger */}
            <EditableUiSlot elementId="studyModesBtn" inline={true}>
              <div className="submenu-more-wrap">
                <button
                  type="button"
                  className={`submenu-more-btn${activeSecondaryMode ? " active" : ""}`}
                  onClick={() => setShowSelectorModal(true)}
                  title="Ouvrir le sélecteur de mode d'étude"
                  style={{
                    borderColor: "var(--gold)",
                    background: "rgba(201, 168, 76, 0.12)",
                    color: "var(--gold2)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <span>📚 MODES ▾</span>
                  {hasSecondaryBadge && <span className="submenu-more-dot" />}
                </button>
              </div>
            </EditableUiSlot>
          </div>
        </div>
      </EditableUiSlot>

      {/* Submenu Selector Modal */}
      {showSelectorModal && (
        <Suspense fallback={null}>
          <SubmenuSelectorModal
            isOpen={showSelectorModal}
            onClose={() => setShowSelectorModal(false)}
            currentModeId={submenuMode}
            onSelectMode={(modeId) => setSubmenuMode(modeId)}
            ayat={ayat}
            surahNum={surahNum}
            ld={ld}
            ayatInCollections={ayatInCollections}
            ayatLoopActive={ayatLoopActive}
            onSetLoop={() => onSetLoop?.(ayat.numberInSurah)}
            onFullScreen={onFullScreen}
          />
        </Suspense>
      )}
      <div className="submenu-content">
        <ErrorBoundary>
          <Suspense fallback={<div className="submenu-mode-loading" role="status">CHARGEMENT DU MODE...</div>}>
          <div
            key={submenuMode}
            className={modeTransitionEnabled ? "inline-mode-transition" : undefined}
            data-testid="submenu-mode-stage"
            data-submenu-mode={submenuMode}
            data-mode-anim={modeTransitionEnabled ? "on" : "off"}
          >
          {submenuMode === "lecture"
            ? <LectureMode ayat={ayat} surahNum={surahNum} audioUrl={audioUrl} isMainPlaying={isMainPlaying} timestamps={timestamps} onLoadTimestamps={onLoadTimestamps} onUpdateTimestamps={onUpdateTimestamps} onLocalPlay={onLocalPlay} />
            : submenuMode === "decouverte"
            ? <DecouverteMode ayat={ayat} surahNum={surahNum} ld={ld} setLData={setLData} audioUrl={audioUrl} timestamps={timestamps} />
            : submenuMode === "apprentissage"
            ? <ApprentissageMode ayat={ayat} surahNum={surahNum} ld={ld} setLData={setLData} timestamps={timestamps} audioUrl={audioUrl}
                isSelectingThisAyat={partSelectAyat === ayat.numberInSurah}
                partSelectStep={partSelectStep}
                onStartPartCreate={() => onStartPartCreate?.(ayat.numberInSurah)}
                onStartPartGroupSelection={(groupId) => onStartPartGroupSelection?.(surahNum, ayat.numberInSurah, groupId)}
                clickMode={aideMemoireClickMode} setClickMode={(mode) => setAideMemoireClickMode?.(ayat.numberInSurah, mode)}
                translationLang={translationLang}
                ayatTranslation={ayatTranslation}
                wbwWords={wbwWords}
                globalPartGroups={globalPartGroups}
                globalWordColors={globalWordColors}
                selectedGlobalWordColor={selectedGlobalWordColor}
                onSelectedGlobalWordColorChange={onSelectedGlobalWordColorChange}
                onUpdateGlobalWordColor={onUpdateGlobalWordColor}
                onClearGlobalWordColors={onClearGlobalWordColors}
                onCreateGlobalPartGroup={onCreateGlobalPartGroup}
                onUpdateGlobalPartGroup={onUpdateGlobalPartGroup}
                onDeleteGlobalPartGroup={onDeleteGlobalPartGroup}
                globalPartTemplates={globalPartTemplates}
                selectedPartTemplateId={selectedPartTemplateId}
                onSelectedPartTemplateIdChange={onSelectedPartTemplateIdChange} />
            : submenuMode === "infos"
            ? <InfoMode ayat={ayat} ld={ld} setLData={setLData} surahNum={surahNum} />
            : submenuMode === "memoire"
            ? <AideMemoireMode ayat={ayat} surahNum={surahNum} ld={ld} setLData={setLData} clickMode={aideMemoireClickMode} setClickMode={(mode) => setAideMemoireClickMode?.(ayat.numberInSurah, mode)} spellCheck={spellCheck} />
            : submenuMode === "progression"
            ? <AyatMemorisationWorkflow
                ayat={ayat}
                surahNum={surahNum}
                ld={ld}
                setLData={setLData}
                audioUrl={audioUrl}
                ayatTranslation={ayatTranslation}
                wbwWords={wbwWords}
              />
            : submenuMode === "revision"
            ? <RevisionEcritureMode ayat={ayat} surahNum={surahNum} ld={ld} setLData={setLData} spellCheck={spellCheck} />
            : submenuMode === "tajweed"
            ? <TajweedExercice ayat={ayat} />
            : submenuMode === "reviser"
            ? <ToRevisePanel ayat={ayat} surahNum={surahNum} ld={ld} setLData={setLData} />
            : <AyatCollectionsTab
                surahNum={surahNum} ayatNum={ayat.numberInSurah}
                collections={collections}
                ayatInCollections={ayatInCollections}
                onOpenModal={(entry) => onOpenCollModal?.(entry)}
              />
          }
          </div>
          </Suspense>
        </ErrorBoundary>
      </div>

    </div>
  );
});

export function EditorWords({ editTs, currentMs, setCharField, captureStart, captureEnd, onSave, onReset, isDiacritic, audioRef }) {
  const [openWords, setOpenWords] = useState({});
  const [playingChar, setPlayingChar] = useState(null); // {wi,ci}
  const toggle = wi => setOpenWords(p => ({ ...p, [wi]: !p[wi] }));

  const playChar = (wi, ci, c) => {
    const audio = audioRef?.current;
    if (!audio) return;
    // Stop if already playing this char
    if (playingChar?.wi === wi && playingChar?.ci === ci) {
      audio.pause(); setPlayingChar(null); return;
    }
    const startSec = c.start / 1000;
    const endSec   = c.end   / 1000;
    if (startSec === endSec) return; // degenerate
    audio.currentTime = startSec;
    audio.play().catch(() => {});
    setPlayingChar({ wi, ci });
    const check = () => {
      if (audio.currentTime >= endSec) {
        audio.pause(); setPlayingChar(null);
        audio.removeEventListener('timeupdate', check);
      }
    };
    audio.addEventListener('timeupdate', check);
    audio.addEventListener('ended', () => { setPlayingChar(null); audio.removeEventListener('timeupdate', check); }, { once: true });
  };
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontSize: 9, letterSpacing: 1.5, color: "var(--text3)", marginBottom: 8, fontFamily: "'Cinzel',serif" }}>
        CLIQUEZ ▶ POUR ÉCOUTER LA LETTRE · ⊙ POUR CAPTURER LA POSITION AUDIO
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 420, overflowY: "auto" }}>
        {editTs.words.map((word, wi) => {
          const isOpen   = !!openWords[wi];
          const wordText = word.chars?.map(c => c.char).join("") ?? "";
          const hasActive = word.chars?.some(c => currentMs >= c.start && currentMs <= c.end);
          return (
            <div key={wi} style={{ border: `1px solid ${hasActive ? "var(--gold)" : "var(--border)"}`, borderRadius: 6, transition: "border-color .15s" }}>
              {/* Toggle header — sticky */}
              <button onClick={() => toggle(wi)} style={{ width: "100%", background: hasActive ? "rgba(201,168,76,.08)" : "var(--surface3)", border: "none", padding: "6px 12px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", textAlign: "left", position: "sticky", top: 0, zIndex: 2, borderBottom: isOpen ? "1px solid var(--border)" : "none" }}>
                <span style={{ fontFamily: "'Amiri Quran',serif", fontSize: 20, direction: "rtl", flex: 1, lineHeight: 1.6 }}>
                  {fixChars(word.chars || []).map((c, ci) => {
                    const active = currentMs >= c.start && currentMs <= c.end;
                    const done   = currentMs > c.end && currentMs > 0 && c.end > 0;
                    const isCharPlaying2 = playingChar?.wi === wi && playingChar?.ci === ci;
                    return (
                      <span key={ci} className={`char-span${isCharPlaying2 ? " char-active" : active ? " char-active" : done ? " char-done" : ""}`}>{c.char}</span>
                    );
                  })}
                </span>
                <span style={{ fontSize: 8, color: "var(--text3)", letterSpacing: 1, fontFamily: "'Cinzel',serif" }}>MOT {wi + 1} · {word.chars?.length ?? 0} LETTRES</span>
                <span style={{ fontSize: 10, color: "var(--text3)" }}>{isOpen ? "▲" : "▼"}</span>
              </button>
              {/* Chars rows */}
              {isOpen && (
                <div style={{ padding: "6px 10px 8px", display: "flex", flexDirection: "column", gap: 5 }}>
                  {(word.chars || []).map((c, ci) => {
                    const active       = currentMs >= c.start && currentMs <= c.end;
                    const isDiac       = isDiacritic(c.char);
                    const isDegenerate = !isDiac && c.start === c.end;
                    const isDisabled   = isDiac || isDegenerate;
                    const isCharPlaying = playingChar?.wi === wi && playingChar?.ci === ci;
                    return (
                      <div key={ci} style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 6px", borderRadius: 4, background: active ? "rgba(201,168,76,.07)" : isCharPlaying ? "rgba(62,184,160,.07)" : "transparent", opacity: isDisabled ? 0.4 : 1 }}>
                        {/* Play/pause button */}
                        <button onClick={() => playChar(wi, ci, c)} disabled={isDegenerate || isDiac}
                          style={{ width: 22, height: 22, borderRadius: "50%", border: `1px solid ${isCharPlaying ? "var(--red)" : "var(--teal)"}`, background: "transparent", color: isCharPlaying ? "var(--red)" : "var(--teal)", cursor: isDegenerate || isDiac ? "default" : "pointer", fontSize: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                          {isCharPlaying ? "⏸" : "▶"}
                        </button>
                        <span style={{ fontFamily: "'Amiri Quran',serif", fontSize: 20, minWidth: 24, textAlign: "center", color: active ? "var(--gold2)" : isCharPlaying ? "var(--teal2)" : isDisabled ? "var(--text3)" : "var(--text2)" }}>{c.char}</span>
                        <span style={{ fontSize: 8, color: "var(--text3)", letterSpacing: 1, width: 30 }}>START</span>
                        <button onClick={() => captureStart(wi, ci)} disabled={isDiac} style={{ fontSize: 9, padding: "2px 5px", border: "1px solid var(--teal)", background: "transparent", color: isDiac ? "var(--text3)" : "var(--teal)", borderRadius: 3, cursor: isDiac ? "default" : "pointer" }}>⊙</button>
                        <input type="number" value={c.start} onChange={e => setCharField(wi, ci, 'start', e.target.value)} disabled={isDiac}
                          style={{ width: 62, fontSize: 10, padding: "2px 4px", background: "var(--surface3)", border: `1px solid ${isDegenerate ? "var(--red)" : "var(--border2)"}`, borderRadius: 3, color: "var(--text2)", fontFamily: "monospace", opacity: isDiac ? 0.5 : 1 }} />
                        <span style={{ fontSize: 8, color: "var(--text3)", letterSpacing: 1, width: 24 }}>END</span>
                        <button onClick={() => captureEnd(wi, ci)} disabled={isDiac} style={{ fontSize: 9, padding: "2px 5px", border: "1px solid var(--gold)", background: "transparent", color: isDiac ? "var(--text3)" : "var(--gold)", borderRadius: 3, cursor: isDiac ? "default" : "pointer" }}>⊙</button>
                        <input type="number" value={c.end} onChange={e => setCharField(wi, ci, 'end', e.target.value)} disabled={isDiac}
                          style={{ width: 62, fontSize: 10, padding: "2px 4px", background: "var(--surface3)", border: `1px solid ${isDegenerate ? "var(--red)" : "var(--border2)"}`, borderRadius: 3, color: "var(--text2)", fontFamily: "monospace", opacity: isDiac ? 0.5 : 1 }} />
                        {active && !isCharPlaying && <span style={{ fontSize: 8, color: "var(--gold2)" }}>●</span>}
                        {isDiac && <span style={{ fontSize: 7, color: "var(--text3)" }}>~</span>}
                        {isDegenerate && <span style={{ fontSize: 7, color: "var(--red)" }}>!</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button className="btn-primary" onClick={onSave}>💾 SAUVEGARDER + EXPORTER JSON</button>
        <button className="btn-small" onClick={onReset}>↺ RÉINITIALISER</button>
      </div>
    </div>
  );
}
