import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  INLINE_COLLAPSIBLE_OPEN_MS,
  prefersReducedMotion,
} from "./AnimatedWrappers.jsx";

function buildRevealedWordTitle(wi, meta, fallbackWbw) {
  const parts = [];
  const wbw = meta?.wbwHint || fallbackWbw || null;
  if (wbw) parts.push(wbw);
  if (meta?.isRevW && meta?.timeColor?.timeLabel) {
    parts.push(`À réviser depuis : ${meta.timeColor.timeLabel} (${meta.timeColor.days}j)`);
  }
  if (meta?.resolvedStyle?.label) {
    parts.push(meta.resolvedStyle.label);
  }
  if (meta?.resolvedStyle?.sharedRoot && meta?.resolvedStyle?.sharedRootCount) {
    parts.push(`Racine ${meta.resolvedStyle.sharedRoot} (${meta.resolvedStyle.sharedRootCount}×)`);
  }
  if (meta?.part?.templateName) {
    parts.push(`Modèle : ${meta.part.templateName}`);
  } else if (meta?.part?.name) {
    parts.push(`Partie : ${meta.part.name}`);
  }
  if (parts.length === 0) return `Mot ${wi + 1} — cliquer pour masquer`;
  return `${parts.join(" · ")} — cliquer pour masquer`;
}

function getHintAccentColor(meta) {
  if (!meta) return null;
  if (meta.isUnk) return "#ff7eb3";
  if (meta.isHl) return "#ffd166";
  if (meta.resolvedStyle?.color) return meta.resolvedStyle.color;
  if (meta.globalWordColor) return meta.globalWordColor;
  if (meta.isRevW && meta.timeColor?.hex) return meta.timeColor.hex;
  return null;
}

function uniformBorder(value) {
  return {
    borderTop: value,
    borderRight: value,
    borderBottom: value,
    borderLeft: value,
  };
}

export function InlineWordDiscovery({
  ayatNum,
  mode = "discovery",
  words = [],
  revealedSet,
  wbwWords = null,
  wordDecorations = null,
  partGroups = [],
  groupCatalog = [],
  showParts = true,
  discoveryShowParts = true,
  onToggleDiscoveryShowParts = null,
  minimalistGroupsMode = false,
  reviseMode = false,
  onToggleReviseMode,
  onToggleReviseWord,
  onToggleWord,
  onRevealNext,
  onHideLast,
  onRevealAll,
  onHideAll,
  onClose,
  onWordAction = null,
  isSelecting = false,
  partSelectStep = null,
  partSelectStart = null,
  partSelectGroupId = null,
  nextAvail = 0,
  wordsInParts = null,
  selectedGlobalWordColor = "#ffd166",
  activeWordType = null,
  toolbar = null,
  feedbackBanner = null,
  animEnabled = true,
  isClosing = false,
  dockSubControlsToEl = null,
  onDeletePart = null,
  canDeletePartsInline = false,
  isPartDeleteMode = false,
  controlsPlacement = "center",
  bottomContent = null,
  audioMuteState = null,
  globalSilencedSet = null,
  globalSilenceMode = "mute",
}) {
  const isDiscoveryMode = mode === "discovery";
  const isAudioMuteMode = mode === "audioMute";
  const [showColorHints, setShowColorHints] = useState(true);
  const effectiveAnimEnabled = Boolean(animEnabled) && !prefersReducedMotion();
  const hasCollapsibleModeBar = isDiscoveryMode || isAudioMuteMode;
  const [barPhase, setBarPhase] = useState(() => {
    if (!hasCollapsibleModeBar || isClosing) return effectiveAnimEnabled ? "closing" : "closed";
    return effectiveAnimEnabled ? "opening" : "open";
  });

  useEffect(() => {
    if (!hasCollapsibleModeBar || isClosing) {
      setBarPhase(effectiveAnimEnabled ? "closing" : "closed");
      return undefined;
    }
    if (!effectiveAnimEnabled) {
      setBarPhase("open");
      return undefined;
    }
    setBarPhase("opening");
    const timer = setTimeout(() => {
      setBarPhase("open");
    }, INLINE_COLLAPSIBLE_OPEN_MS);
    return () => clearTimeout(timer);
  }, [hasCollapsibleModeBar, isClosing, effectiveAnimEnabled]);

  const totalWords = words.length;
  const revealedCount = words.reduce((acc, _, i) => (revealedSet?.has(i) ? acc + 1 : acc), 0);
  const silencedSet = audioMuteState?.silencedSet || null;
  const silencedCount = isAudioMuteMode
    ? words.reduce((acc, _, i) => (silencedSet?.has(i) ? acc + 1 : acc), 0)
    : 0;
  const allSilenced = totalWords > 0 && silencedCount >= totalWords;
  const noneSilenced = silencedCount === 0;
  const reviseCount = Array.isArray(wordDecorations)
    ? wordDecorations.reduce((acc, meta) => (meta?.isRevW ? acc + 1 : acc), 0)
    : 0;
  const allRevealed = totalWords > 0 && revealedCount >= totalWords;
  const noneRevealed = revealedCount === 0;

  const hasColorHintsData = Array.isArray(wordDecorations) && wordDecorations.some((meta) => Boolean(getHintAccentColor(meta) || meta?.part?.color));

  const groupById = new Map();
  (Array.isArray(groupCatalog) ? groupCatalog : []).forEach((g) => {
    if (g && g.id != null) groupById.set(String(g.id), g);
  });
  (Array.isArray(partGroups) ? partGroups : []).forEach((g) => {
    if (g && g.id != null && !groupById.has(String(g.id))) groupById.set(String(g.id), g);
  });

  // Only hide parts & groups while inside discovery mode; keep exact same word nodes.
  const effectiveShowParts = isDiscoveryMode ? (showParts && discoveryShowParts) : showParts;

  // Group contiguous words by part id so existing parts keep the exact same DOM structure across every mode.
  const segments = [];
  words.forEach((word, wi) => {
    const meta = Array.isArray(wordDecorations) ? wordDecorations[wi] || null : null;
    const partId = effectiveShowParts && meta?.part?.id != null ? String(meta.part.id) : null;
    const last = segments[segments.length - 1];
    if (last && last.partId === partId && partId !== null) {
      last.items.push({ word, wi, meta });
    } else {
      segments.push({ partId, part: partId !== null ? meta.part : null, items: [{ word, wi, meta }] });
    }
  });

  const segmentRuns = [];
  const renderedGroupIds = new Set();
  segments.forEach((seg, si) => {
    const groupId = effectiveShowParts && seg.part?.groupId != null ? String(seg.part.groupId) : null;
    const resolvedGroup = groupId
      ? (groupById.get(groupId) || {
          id: groupId,
          name: seg.part.groupName || "Bloc",
          color: seg.part.groupColor || "#5bc8f5",
        })
      : null;
    if (groupId && resolvedGroup) renderedGroupIds.add(groupId);
    const last = segmentRuns[segmentRuns.length - 1];
    if (groupId && last?.groupId === groupId) {
      last.segments.push({ seg, si });
    } else {
      segmentRuns.push({ groupId, group: resolvedGroup, segments: [{ seg, si }] });
    }
  });
  const emptyLocalGroups = effectiveShowParts
    ? (Array.isArray(partGroups) ? partGroups : []).filter((g) => g && g.id != null && !renderedGroupIds.has(String(g.id)))
    : [];

  const renderTajweedOrWord = (word, meta) => (
    Array.isArray(meta?.tajweedChars) && meta.tajweedChars.length > 0
      ? meta.tajweedChars.map((entry, ci) => (
        <span key={ci} style={entry.style || undefined}>{entry.ch}</span>
      ))
      : word
  );

  const renderWordNode = ({ word, wi, meta }) => {
    const isRevW = Boolean(meta?.isRevW);
    const isUnk = Boolean(meta?.isUnk);
    const isHl = Boolean(meta?.isHl);
    const fallbackWbw = Array.isArray(wbwWords) ? wbwWords[wi] : wbwWords?.[wi];
    const visual = meta?.visual || null;
    const resolvedStyle = meta?.resolvedStyle || null;
    const globalWordColor = meta?.globalWordColor || null;
    const partIdAttr = meta?.part?.id != null ? String(meta.part.id) : undefined;

    const isGlobalSilencedHere = Boolean(globalSilencedSet?.has(wi));

    if (isDiscoveryMode) {
      const isRevealed = Boolean(revealedSet?.has(wi));
      const hintColor = showColorHints ? getHintAccentColor(meta) : null;
      const baseTitle = isRevealed
        ? (reviseMode
          ? `${isRevW ? "Retirer de « À réviser »" : "Marquer « À réviser »"} — ${buildRevealedWordTitle(wi, meta, fallbackWbw).replace(" — cliquer pour masquer", "")}`
          : buildRevealedWordTitle(wi, meta, fallbackWbw))
        : (showColorHints && meta?.part?.name
          ? `Cliquer pour révéler le mot ${wi + 1} (${meta.part.name})`
          : `Cliquer pour révéler le mot ${wi + 1}`);
      const title = isGlobalSilencedHere
        ? `${baseTitle} · 🔇 Passé sous silence (lecteur global)`
        : baseTitle;

      const revealedStyle = isRevealed && visual ? {
        color: visual.color,
        textShadow: visual.textShadow,
        textDecoration: visual.textDecoration,
        background: visual.background,
        borderTop: visual.borderTop,
        borderRight: visual.borderRight,
        borderLeft: visual.borderLeft,
        borderBottom: visual.borderBottom,
        fontWeight: visual.fontWeight,
        fontSize: visual.fontSize,
        opacity: visual.opacity,
        filter: visual.filter,
      } : undefined;

      const hiddenStyle = !isRevealed && hintColor ? {
        ...uniformBorder(`1px dashed ${hintColor}`),
        background: `${hintColor}18`,
        color: hintColor,
      } : undefined;

      const showIconPrefix = isRevealed && !isUnk && !isHl && Boolean(resolvedStyle?.icon);
      const activateDiscoveryWord = (e) => {
        e.stopPropagation();
        if (reviseMode && isRevealed && onToggleReviseWord) {
          onToggleReviseWord(wi);
          return;
        }
        onToggleWord?.(wi);
      };

      return (
        <span
          key={`word-${wi}`}
          role="button"
          tabIndex={0}
          className={`ayat-word-node inline-discovery-word${isRevealed ? " inline-discovery-word--revealed" : " inline-discovery-word--hidden"}${isRevW ? " is-to-revise" : ""}${isGlobalSilencedHere ? " is-silenced-word is-global-silenced-word" : ""}`}
          data-ayat-word-index={wi}
          data-word-mode="discovery"
          data-testid={`inline-discovery-word-${ayatNum}-${wi}`}
          data-revealed={isRevealed ? "true" : "false"}
          data-revise-marked={isRevW ? "true" : "false"}
          data-silenced={isGlobalSilencedHere ? "true" : undefined}
          data-global-silenced={isGlobalSilencedHere ? "true" : undefined}
          data-silence-mode={isGlobalSilencedHere ? globalSilenceMode : undefined}
          data-global-word-color={globalWordColor || undefined}
          data-global-word-type-id={resolvedStyle?.typeId || undefined}
          data-global-word-type-name={resolvedStyle?.typeName || undefined}
          data-global-phrase-id={resolvedStyle?.phraseId || undefined}
          data-global-rule-id={resolvedStyle?.ruleId || undefined}
          data-shared-root={resolvedStyle?.sharedRoot || undefined}
          data-shared-root-count={resolvedStyle?.sharedRootCount || undefined}
          data-part-id={partIdAttr}
          aria-pressed={reviseMode && isRevealed ? isRevW : isRevealed}
          aria-label={isRevealed
            ? `Mot ${wi + 1} : ${word}${isRevW ? " (à réviser)" : ""}${isGlobalSilencedHere ? " (passé sous silence)" : ""}${reviseMode ? " — cliquer pour basculer à réviser" : ""}`
            : `Mot ${wi + 1} masqué${isRevW && showColorHints ? " (à réviser)" : ""}${isGlobalSilencedHere ? " (passé sous silence)" : ""}`}
          title={title}
          style={isRevealed ? revealedStyle : hiddenStyle}
          onClick={activateDiscoveryWord}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              activateDiscoveryWord(e);
            }
          }}
        >
          {isRevealed ? (
            <span className="inline-discovery-word-content">
              {showIconPrefix ? `${resolvedStyle.icon} ` : ""}
              {renderTajweedOrWord(word, meta)}
              {isGlobalSilencedHere && (
                <span
                  className="inline-audio-mute-word-badge silenced-word-inline-badge"
                  data-testid={`inline-global-mute-badge-${ayatNum}-${wi}`}
                  aria-hidden="true"
                >
                  🔇
                </span>
              )}
              {isRevW && (
                <span
                  className="inline-discovery-revise-badge"
                  data-testid={`inline-discovery-revise-badge-${ayatNum}-${wi}`}
                  aria-hidden="true"
                >
                  🔖
                </span>
              )}
            </span>
          ) : (
            <>
              <span className="inline-discovery-word-ghost" aria-hidden="true">{word}</span>
              <span className="inline-discovery-mask">
                {hintColor && (
                  <span
                    className="inline-discovery-hint-dot"
                    data-testid={`inline-discovery-hint-dot-${ayatNum}-${wi}`}
                    aria-hidden="true"
                    style={{ background: hintColor }}
                  />
                )}
                {wi + 1}
                {showColorHints && isGlobalSilencedHere && (
                  <span
                    className="inline-audio-mute-word-badge silenced-word-inline-badge"
                    data-testid={`inline-global-mute-badge-${ayatNum}-${wi}`}
                    aria-hidden="true"
                  >🔇</span>
                )}
                {showColorHints && isRevW && (
                  <span className="inline-discovery-revise-badge" aria-hidden="true">🔖</span>
                )}
              </span>
            </>
          )}
        </span>
      );
    }

    // Non-discovery modes reuse the exact same keyed <span class="ayat-word-node"> DOM element.
    const isInteractive = mode !== "reading";
    let testId = `inline-word-${ayatNum}-${wi}`;
    let wordStyle = undefined;
    let title = undefined;
    let ariaLabel = undefined;
    let ariaPressed = undefined;
    let showReviseMark = false;
    let showMuteMark = false;
    let showIconPrefix = false;
    const isInlineSilencedWord = isAudioMuteMode && Boolean(silencedSet?.has(wi));
    const isSilencedWord = isInlineSilencedWord || isGlobalSilencedHere;

    if (mode === "audioMute") {
      testId = `inline-mute-word-${ayatNum}-${wi}`;
      ariaPressed = isSilencedWord;
      ariaLabel = isInlineSilencedWord
        ? `Mot ${wi + 1} (${word}) passé sous silence — cliquer pour réactiver l'audio`
        : isGlobalSilencedHere
          ? `Mot ${wi + 1} (${word}) passé sous silence par le lecteur global — cliquer pour personnaliser`
          : `Mot ${wi + 1} (${word}) audible — cliquer pour passer sous silence`;
      title = isInlineSilencedWord
        ? "Mot passé sous silence pendant l'écoute — cliquer pour réactiver"
        : isGlobalSilencedHere
          ? "Mot passé sous silence par le lecteur global — cliquer pour verrouiller en mode inline"
          : "Cliquer pour passer ce mot sous silence pendant l'écoute";
      showMuteMark = isSilencedWord;
      wordStyle = {
        cursor: "pointer",
        padding: "2px 6px",
        borderRadius: 6,
        userSelect: "none",
        color: isSilencedWord ? "#fca5a5" : (visual?.color || undefined),
        background: isSilencedWord ? "rgba(239, 68, 68, 0.16)" : (visual?.background || "transparent"),
        ...uniformBorder(isSilencedWord
          ? "1.5px solid rgba(239, 68, 68, 0.72)"
          : "1px dashed rgba(62, 184, 160, 0.34)"),
        textDecoration: isSilencedWord ? "line-through rgba(239, 68, 68, 0.8)" : "none",
        boxShadow: isSilencedWord ? "0 0 8px rgba(239, 68, 68, 0.28)" : "none",
      };
    } else if (mode === "revise") {
      testId = `inline-revise-word-${ayatNum}-${wi}`;
      ariaPressed = isRevW;
      title = isRevW
        ? `À réviser depuis : ${meta?.timeColor?.timeLabel || "maintenant"} — cliquer pour retirer`
        : "Cliquer pour marquer ce mot à réviser";
      showReviseMark = isRevW;
      wordStyle = {
        cursor: "pointer",
        padding: "2px 6px",
        borderRadius: 6,
        userSelect: "none",
        background: isRevW
          ? (meta?.timeColor?.rgbaBg || "rgba(255,159,67,.18)")
          : (globalWordColor ? `${globalWordColor}22` : "transparent"),
        ...uniformBorder(isRevW
          ? `1.5px solid ${meta?.timeColor?.rgbaBorder || "rgba(255,159,67,.7)"}`
          : `1px dashed ${globalWordColor || "rgba(255,255,255,.2)"}`),
        color: isRevW ? (meta?.timeColor?.hex || "#ffb366") : (globalWordColor || undefined),
        textDecoration: isRevW ? `underline wavy ${meta?.timeColor?.hex || "#ffb366"}` : "none",
        boxShadow: isRevW ? (meta?.timeColor?.rgbaGlow || "0 0 6px rgba(255,159,67,.35)") : "none",
      };
    } else if (mode === "wordColor") {
      const activeAccentColor = activeWordType?.color || selectedGlobalWordColor;
      const appliedTypeName = resolvedStyle?.source === "type" ? resolvedStyle.typeName : null;
      const appliedColor = resolvedStyle?.source === "type"
        ? resolvedStyle.color
        : (globalWordColor || resolvedStyle?.color || null);
      testId = `global-word-color-word-${wi}`;
      ariaLabel = appliedTypeName
        ? `Mot associé au type ${appliedTypeName}`
        : (appliedColor
          ? `Mot coloré globalement en ${appliedColor}`
          : (activeWordType
            ? `Ajouter ce mot au type ${activeWordType.name}`
            : `Appliquer la couleur ${selectedGlobalWordColor} à toutes les occurrences de ce mot`));
      title = appliedTypeName
        ? `Type « ${appliedTypeName} »${activeWordType ? ` — cliquer pour ${resolvedStyle.typeId === activeWordType.id ? "retirer de ce type" : `déplacer vers « ${activeWordType.name} »`}` : ""}`
        : (appliedColor
          ? `Couleur globale appliquée : ${appliedColor}`
          : (activeWordType
            ? `Cliquer pour classer dans le type « ${activeWordType.name} »`
            : "Cliquer pour colorer toutes les occurrences de ce mot"));
      wordStyle = {
        cursor: "pointer",
        padding: "2px 5px",
        borderRadius: 5,
        ...uniformBorder(appliedColor ? `2px solid ${appliedColor}` : `1px dashed ${activeAccentColor}`),
        background: appliedColor ? `${appliedColor}24` : `${activeAccentColor}12`,
        color: appliedColor || "var(--text2)",
        boxShadow: appliedColor ? `0 0 0 2px ${appliedColor}22` : "none",
      };
    } else if (mode === "highlight") {
      wordStyle = {
        cursor: "pointer",
        padding: "1px 4px",
        borderRadius: 5,
        userSelect: "none",
        background: isHl ? "rgba(255,209,102,.2)" : "transparent",
        ...uniformBorder(`1px solid ${isHl ? "var(--gold)" : "transparent"}`),
        color: isHl ? "#ffd166" : undefined,
        textShadow: isHl ? "0 0 8px rgba(255,209,102,.5)" : "none",
      };
    } else if (mode === "unknown") {
      wordStyle = {
        cursor: "pointer",
        padding: "1px 4px",
        borderRadius: 5,
        userSelect: "none",
        background: isUnk ? "rgba(255,126,179,.18)" : "transparent",
        ...uniformBorder(`1px solid ${isUnk ? "#ff7eb3" : "transparent"}`),
        color: isUnk ? "#ff7eb3" : undefined,
        textDecoration: isUnk ? "underline dotted #ff7eb3" : "none",
      };
    } else if (mode === "decoupage" || isSelecting) {
      const inExistingPart = Boolean(wordsInParts?.has?.(wi));
      const isLearned = Boolean(meta?.part?.learned);
      const isPast = !partSelectGroupId && wi < nextAvail;
      const isStart = partSelectStep === "end" && wi === partSelectStart;
      let bg = "transparent";
      let border = "var(--border)";
      let color = "var(--text2)";
      let cursor = "pointer";
      if (globalWordColor && !partSelectStep) {
        bg = `${globalWordColor}24`;
        border = globalWordColor;
        color = globalWordColor;
      }
      if (isPast || (inExistingPart && !partSelectGroupId)) {
        bg = isLearned
          ? "rgba(76,175,129,.15)"
          : (meta?.part?.bg || "rgba(62,184,160,.1)");
        border = isLearned
          ? "var(--green)"
          : (meta?.part?.borderColor || "var(--teal)");
        color = globalWordColor || "var(--text2)";
        cursor = "default";
      } else if (isStart) {
        bg = "rgba(201,168,76,.25)";
        border = "var(--gold2)";
        color = "var(--gold2)";
      } else if (partSelectStep === "start") {
        bg = "rgba(201,168,76,.04)";
        border = "rgba(201,168,76,.5)";
        color = "var(--gold)";
      } else if (partSelectStep === "end") {
        bg = "rgba(62,184,160,.05)";
        border = "rgba(62,184,160,.5)";
        color = "var(--teal2)";
      }
      wordStyle = {
        padding: "2px 5px",
        borderRadius: 5,
        ...uniformBorder(`1px solid ${border}`),
        background: bg,
        color,
        cursor,
      };
    } else {
      showIconPrefix = !isUnk && !isHl && Boolean(resolvedStyle?.icon);
      wordStyle = visual ? {
        color: visual.color,
        textShadow: visual.textShadow,
        textDecoration: visual.textDecoration,
        background: visual.background,
        borderTop: visual.borderTop,
        borderRight: visual.borderRight,
        borderLeft: visual.borderLeft,
        borderBottom: visual.borderBottom,
        fontWeight: visual.fontWeight,
        fontSize: visual.fontSize,
        opacity: visual.opacity,
        filter: visual.filter,
      } : undefined;
    }

    if (!isAudioMuteMode && isGlobalSilencedHere) {
      showMuteMark = true;
      const globalSilenceLabel = globalSilenceMode === "skip"
        ? "Mot sauté par le lecteur global"
        : "Mot passé sous silence par le lecteur global";
      title = title ? `${title} · 🔇 ${globalSilenceLabel}` : `🔇 ${globalSilenceLabel}`;
    }

    const handleActivate = (e) => {
      if (!isInteractive) return;
      if (isAudioMuteMode && audioMuteState?.onToggleMuteWord) {
        e.stopPropagation();
        audioMuteState.onToggleMuteWord(wi);
        return;
      }
      onWordAction?.(e, wi);
    };

    const effectiveSilenceModeAttr = isSilencedWord
      ? (isAudioMuteMode ? (audioMuteState?.silenceMode || globalSilenceMode) : globalSilenceMode)
      : undefined;

    return (
      <span
        key={`word-${wi}`}
        role={isInteractive ? "button" : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        className={`ayat-word-node ayat-word-node--${mode}${isRevW ? " is-to-revise" : ""}${isSilencedWord ? " is-silenced-word" : ""}${isGlobalSilencedHere ? " is-global-silenced-word" : ""}`}
        data-ayat-word-index={wi}
        data-word-mode={mode}
        data-testid={testId}
        data-revise-marked={mode === "revise" ? (isRevW ? "true" : "false") : undefined}
        data-silenced={isAudioMuteMode ? (isSilencedWord ? "true" : "false") : (isSilencedWord ? "true" : undefined)}
        data-global-silenced={isGlobalSilencedHere ? "true" : undefined}
        data-silence-mode={effectiveSilenceModeAttr}
        data-global-word-color={globalWordColor || undefined}
        data-global-word-type-id={resolvedStyle?.typeId || undefined}
        data-global-word-type-name={resolvedStyle?.typeName || undefined}
        data-global-phrase-id={resolvedStyle?.phraseId || undefined}
        data-global-rule-id={resolvedStyle?.ruleId || undefined}
        data-shared-root={resolvedStyle?.sharedRoot || undefined}
        data-shared-root-count={resolvedStyle?.sharedRootCount || undefined}
        data-part-id={partIdAttr}
        aria-pressed={ariaPressed}
        aria-label={ariaLabel}
        title={title}
        style={wordStyle}
        onClick={isInteractive ? handleActivate : undefined}
        onKeyDown={isInteractive ? (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleActivate(e);
          }
        } : undefined}
      >
        <span className="inline-discovery-word-content">
          {showIconPrefix ? `${resolvedStyle.icon} ` : ""}
          {renderTajweedOrWord(word, meta)}
          {showMuteMark && (
            <span
              className="inline-audio-mute-word-badge silenced-word-inline-badge"
              data-testid={isAudioMuteMode ? `inline-mute-badge-${ayatNum}-${wi}` : `inline-global-mute-badge-${ayatNum}-${wi}`}
              aria-hidden="true"
            >🔇</span>
          )}
          {showReviseMark && <span aria-hidden="true" style={{ fontSize: 10, marginInlineStart: 3 }}>🔖</span>}
        </span>
      </span>
    );
  };

  const isSideControlsPlacement = controlsPlacement === "left" || controlsPlacement === "right";
  const wrapClassName = `ayat-arabic inline-discovery-wrap${isDiscoveryMode ? "" : " is-unified"}${minimalistGroupsMode ? " is-minimalist-groups" : ""}${isSideControlsPlacement ? ` is-controls-${controlsPlacement}` : ""}${effectiveAnimEnabled ? ` is-animated${isClosing ? " is-closing" : ""}` : " no-anim"}`;
  const barCollapsibleClass = `inline-collapsible-wrap ${effectiveAnimEnabled ? barPhase : "no-anim"}`;

  const discoveryActionsContent = (
    <div className="inline-discovery-actions">
      {onToggleReviseMode && (
        <button
          type="button"
          className={`btn-small inline-discovery-btn inline-discovery-btn--revise${reviseMode ? " is-active" : ""}`}
          data-testid={`inline-discovery-revise-mode-${ayatNum}`}
          aria-pressed={reviseMode}
          title={reviseMode
            ? "Désactiver le marquage « À réviser » sur les mots révélés"
            : "Activer le marquage « À réviser » : cliquer un mot révélé l'ajoute ou le retire"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleReviseMode();
          }}
        >
          🔖{reviseCount > 0 ? ` ${reviseCount}` : ""}
        </button>
      )}
      {showParts && onToggleDiscoveryShowParts && (
        <button
          type="button"
          className={`btn-small inline-discovery-btn inline-discovery-btn--parts${discoveryShowParts ? " is-active" : ""}`}
          data-testid={`inline-discovery-parts-toggle-${ayatNum}`}
          aria-pressed={discoveryShowParts}
          title={discoveryShowParts
            ? "Masquer les parties et groupes uniquement en mode découverte"
            : "Afficher les parties et groupes en mode découverte"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDiscoveryShowParts();
          }}
        >
          {discoveryShowParts ? "📦 Groupes" : "📦 Sans grp."}
        </button>
      )}
      {hasColorHintsData && (
        <button
          type="button"
          className={`btn-small inline-discovery-btn inline-discovery-btn--hints${showColorHints ? " is-active" : ""}`}
          data-testid={`inline-discovery-hints-toggle-${ayatNum}`}
          aria-pressed={showColorHints}
          title={showColorHints
            ? "Masquer les indices couleur sur les mots cachés"
            : "Afficher les indices couleur (couleurs globales, racines, annotations) sur les mots cachés"}
          onClick={(e) => {
            e.stopPropagation();
            setShowColorHints((prev) => !prev);
          }}
        >
          🎨 Indices
        </button>
      )}
      <button
        type="button"
        className="btn-small inline-discovery-btn"
        data-testid={`inline-discovery-prev-${ayatNum}`}
        disabled={noneRevealed}
        title="Masquer le dernier mot révélé"
        onClick={(e) => {
          e.stopPropagation();
          onHideLast?.();
        }}
      >
        ◀ −1
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn inline-discovery-btn--primary"
        data-testid={`inline-discovery-next-${ayatNum}`}
        disabled={allRevealed}
        title="Révéler le mot suivant dans l'ordre de lecture"
        onClick={(e) => {
          e.stopPropagation();
          onRevealNext?.();
        }}
      >
        Mot suivant ▶
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn"
        data-testid={`inline-discovery-reveal-all-${ayatNum}`}
        disabled={allRevealed}
        onClick={(e) => {
          e.stopPropagation();
          onRevealAll?.();
        }}
      >
        Tout voir
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn"
        data-testid={`inline-discovery-hide-all-${ayatNum}`}
        disabled={noneRevealed}
        onClick={(e) => {
          e.stopPropagation();
          onHideAll?.();
        }}
      >
        Masquer
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn inline-discovery-btn--close"
        data-testid={`inline-discovery-close-${ayatNum}`}
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
      >
        ✕ Quitter
      </button>
    </div>
  );
  const audioMuteActionsContent = isAudioMuteMode && audioMuteState ? (
    <div className="inline-discovery-actions inline-audio-mute-actions">
      <button
        type="button"
        className={`btn-small inline-discovery-btn inline-audio-mute-btn inline-audio-mute-btn--play${audioMuteState.isPlaying ? " is-playing" : ""}`}
        data-testid={`inline-audio-mute-play-${ayatNum}`}
        aria-pressed={Boolean(audioMuteState.isPlaying)}
        title={audioMuteState.isPlaying ? "Mettre en pause l'écoute de ce verset" : "Écouter ce verset en passant les mots sélectionnés sous silence"}
        onClick={(e) => {
          e.stopPropagation();
          audioMuteState.onTogglePlay?.();
        }}
      >
        {audioMuteState.isPlaying ? "⏸ Pause" : "▶ Écouter"}
      </button>
      <button
        type="button"
        className={`btn-small inline-discovery-btn inline-audio-mute-btn${audioMuteState.silenceMode === "skip" ? " is-skip-mode" : " is-mute-mode"}`}
        data-testid={`inline-audio-mute-mode-${ayatNum}`}
        title={audioMuteState.silenceMode === "skip"
          ? "Mode Saut : les mots sélectionnés sont sautés — cliquer pour passer en Muet"
          : "Mode Muet : les mots sélectionnés sont passés sous silence en gardant le rythme — cliquer pour passer en Saut"}
        onClick={(e) => {
          e.stopPropagation();
          audioMuteState.onToggleSilenceMode?.();
        }}
      >
        {audioMuteState.silenceMode === "skip" ? "⏭ Saut" : "🔇 Muet"}
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn inline-audio-mute-btn"
        data-testid={`inline-audio-mute-all-${ayatNum}`}
        disabled={allSilenced}
        title="Passer tous les mots du verset sous silence"
        onClick={(e) => {
          e.stopPropagation();
          audioMuteState.onMuteAll?.();
        }}
      >
        Tout
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn inline-audio-mute-btn"
        data-testid={`inline-audio-mute-clear-${ayatNum}`}
        disabled={noneSilenced}
        title="Réactiver l'audio sur tous les mots"
        onClick={(e) => {
          e.stopPropagation();
          audioMuteState.onClearAll?.();
        }}
      >
        Effacer
      </button>
      <button
        type="button"
        className="btn-small inline-discovery-btn inline-discovery-btn--close"
        data-testid={`inline-audio-mute-close-${ayatNum}`}
        onClick={(e) => {
          e.stopPropagation();
          audioMuteState.onClose?.();
        }}
      >
        ✕ Quitter
      </button>
    </div>
  ) : null;

  const shouldDockDiscoveryActions = isDiscoveryMode && !isClosing && Boolean(dockSubControlsToEl);
  const hideInlineDiscoveryActions = isDiscoveryMode && Boolean(dockSubControlsToEl);
  const shouldDockAudioMuteActions = isAudioMuteMode && !isClosing && Boolean(dockSubControlsToEl);
  const hideInlineAudioMuteActions = isAudioMuteMode && Boolean(dockSubControlsToEl);

  const discoveryBarCollapsibleNode = (
    <div
      className={barCollapsibleClass}
      data-testid={isAudioMuteMode ? `inline-audio-mute-bar-collapsible-${ayatNum}` : `inline-discovery-bar-collapsible-${ayatNum}`}
      data-collapsible-anim={effectiveAnimEnabled ? "on" : "off"}
      data-collapsible-state={effectiveAnimEnabled ? barPhase : "no-anim"}
    >
      {isDiscoveryMode && (
        <div className="inline-collapsible-inner">
          <div
            dir="ltr"
            className="inline-discovery-bar"
            data-testid={`inline-discovery-bar-${ayatNum}`}
            role="region"
            aria-label={`Découverte mot à mot du verset ${ayatNum}`}
          >
            <span className="inline-discovery-progress" data-testid={`inline-discovery-progress-${ayatNum}`}>
              <span aria-hidden="true">👁</span> {revealedCount}/{totalWords} mot{totalWords > 1 ? "s" : ""}
              {reviseMode && (
                <span
                  className={`inline-discovery-revise-indicator${effectiveAnimEnabled ? " inline-mode-transition" : ""}`}
                  data-testid={`inline-discovery-revise-indicator-${ayatNum}`}
                >
                  {" "}· 🔖 {reviseCount} à réviser
                </span>
              )}
            </span>
            {!hideInlineDiscoveryActions && discoveryActionsContent}
          </div>
        </div>
      )}
      {isAudioMuteMode && audioMuteState && (
        <div className="inline-collapsible-inner">
          <div
            dir="ltr"
            className="inline-discovery-bar inline-audio-mute-bar"
            data-testid={`inline-audio-mute-bar-${ayatNum}`}
            role="region"
            aria-label={`Lecture audio avec mots silencieux du verset ${ayatNum}`}
          >
            <span className="inline-discovery-progress inline-audio-mute-progress" data-testid={`inline-audio-mute-progress-${ayatNum}`}>
              <span aria-hidden="true">🔇</span> {silencedCount}/{totalWords} mot{totalWords > 1 ? "s" : ""} muet{silencedCount > 1 ? "s" : ""}
              <span className="inline-audio-mute-ts-ok" title="Timestamps mot à mot chargés"> · ✓ TS</span>
            </span>
            {!hideInlineAudioMuteActions && audioMuteActionsContent}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className={wrapClassName}
      data-testid={
        isDiscoveryMode
          ? `inline-discovery-panel-${ayatNum}`
          : isAudioMuteMode
            ? `inline-audio-mute-panel-${ayatNum}`
            : `ayat-inline-surface-${ayatNum}`
      }
      data-ayat-text-mode={mode}
      data-controls-placement={controlsPlacement}
      data-discovery-anim={effectiveAnimEnabled ? "on" : "off"}
      data-discovery-state={isDiscoveryMode || isAudioMuteMode ? (isClosing ? "closing" : "open") : "closed"}
      aria-hidden={((isDiscoveryMode || isAudioMuteMode) && isClosing) || undefined}
      onClick={isDiscoveryMode || isAudioMuteMode ? (e) => e.stopPropagation() : undefined}
    >
      {!isSideControlsPlacement && (
        <>
          {feedbackBanner}
          {toolbar}
          {discoveryBarCollapsibleNode}
        </>
      )}
      {shouldDockDiscoveryActions && createPortal(
        <div
          className={`ayat-inline-right-dock-section ayat-inline-right-dock-section--discovery${effectiveAnimEnabled ? " is-animated" : " no-anim"}`}
          data-testid={`inline-right-dock-discovery-${ayatNum}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ayat-inline-right-dock-section-title">Découverte</div>
          {discoveryActionsContent}
        </div>,
        dockSubControlsToEl
      )}
      {shouldDockAudioMuteActions && createPortal(
        <div
          className={`ayat-inline-right-dock-section ayat-inline-right-dock-section--audio-mute${effectiveAnimEnabled ? " is-animated" : " no-anim"}`}
          data-testid={`inline-right-dock-audio-mute-${ayatNum}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ayat-inline-right-dock-section-title">Silence audio</div>
          {audioMuteActionsContent}
        </div>,
        dockSubControlsToEl
      )}

      <div
        dir="rtl"
        className="inline-discovery-words"
        data-testid={isDiscoveryMode ? `inline-discovery-words-${ayatNum}` : `ayat-words-root-${ayatNum}`}
      >
        {segmentRuns.map((run, ri) => {
          const renderPartSegment = (seg, si) => {
            if (!seg.part) {
              return seg.items.map(renderWordNode);
            }
            const badgeLabel = seg.part.templateName || seg.part.groupName || null;
            const badgeColor = seg.part.templateColor || seg.part.groupColor || seg.part.color || "#c878ff";
            const allowDirectDelete = Boolean(canDeletePartsInline && onDeletePart && !minimalistGroupsMode && !isPartDeleteMode);
            const allowClickDelete = Boolean(isPartDeleteMode && onDeletePart);
            const partFrameStyle = allowClickDelete
              ? {
                  background: "rgba(224,90,90,0.14)",
                  border: "2px dashed #e05a5a",
                  cursor: "pointer",
                }
              : {
                  background: seg.part.bg || (seg.part.color ? `${seg.part.color}1e` : "transparent"),
                  border: seg.part.borderColor ? `1.5px solid ${seg.part.borderColor}` : "1px solid rgba(255,255,255,0.16)",
                };
            return (
              <div
                key={`part-${seg.partId}-${si}`}
                className="inline-discovery-part-group"
                data-testid={`inline-discovery-part-${seg.part.id}`}
                title={allowClickDelete ? "Cliquer pour supprimer cette partie" : undefined}
                onClick={allowClickDelete ? (e) => {
                  e.stopPropagation();
                  onDeletePart(seg.part);
                } : undefined}
                style={partFrameStyle}
              >
                {(badgeLabel || allowDirectDelete || allowClickDelete) && (
                  <div dir="ltr" className="inline-discovery-part-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    {badgeLabel ? (
                      <span
                        className="inline-discovery-part-badge"
                        data-testid={`inline-discovery-part-badge-${seg.part.id}`}
                        style={{ color: badgeColor }}
                      >
                        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: badgeColor, flexShrink: 0 }} />
                        <span>{badgeLabel}</span>
                      </span>
                    ) : <span />}
                    {(allowDirectDelete || allowClickDelete) && (
                      <button
                        type="button"
                        className="btn-small"
                        data-testid={`inline-discovery-delete-part-btn-${seg.part.id}`}
                        aria-label={`Supprimer la partie ${seg.part.name || (seg.part.index + 1)}`}
                        title="Supprimer cette partie"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeletePart(seg.part);
                        }}
                        style={{
                          fontSize: 9.5,
                          padding: "0 5px",
                          minHeight: 18,
                          borderColor: "rgba(224,90,90,0.45)",
                          color: "var(--red, #e05a5a)",
                          background: "rgba(224,90,90,0.12)",
                          lineHeight: 1.3,
                        }}
                      >🗑</button>
                    )}
                  </div>
                )}
                <div dir="rtl" className="inline-discovery-part-words">
                  {seg.items.map(renderWordNode)}
                </div>
              </div>
            );
          };
          if (!run.groupId || !run.group) {
            return run.segments.map(({ seg, si }) => renderPartSegment(seg, si));
          }
          const groupAccent = run.group.color || "#5bc8f5";
          return (
            <div
              key={`discovery-group-${run.groupId}-${ri}`}
              className="inline-discovery-group-box"
              data-testid={`inline-discovery-group-${run.group.id}`}
              style={{
                border: `1.5px solid ${groupAccent}70`,
                background: `linear-gradient(135deg, ${groupAccent}18 0%, rgba(19, 22, 31, 0.78) 100%)`,
              }}
            >
              <div dir="ltr" className="inline-discovery-group-header" style={{ color: groupAccent, borderBottom: `1px solid ${groupAccent}45` }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: groupAccent, flexShrink: 0 }} />
                <span>{run.group.name || "Bloc"}</span>
              </div>
              <div dir="rtl" className="inline-discovery-group-body">
                {run.segments.map(({ seg, si }) => renderPartSegment(seg, si))}
              </div>
            </div>
          );
        })}
        {emptyLocalGroups.map((group) => {
          const groupAccent = group.color || "#5bc8f5";
          return (
            <div
              key={`discovery-empty-group-${group.id}`}
              className="inline-discovery-group-box is-empty"
              data-testid={`inline-discovery-group-${group.id}`}
              style={{
                border: `1.5px solid ${groupAccent}70`,
                background: `linear-gradient(135deg, ${groupAccent}18 0%, rgba(19, 22, 31, 0.78) 100%)`,
              }}
            >
              <div dir="ltr" className="inline-discovery-group-header" style={{ color: groupAccent, borderBottom: `1px solid ${groupAccent}45` }}>
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 2, background: groupAccent, flexShrink: 0 }} />
                <span>{group.name || "Bloc"}</span>
                {!minimalistGroupsMode && (
                  <span style={{ color: "var(--text3)", fontWeight: 400, fontSize: 8.5 }}>· 0 partie</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {isSideControlsPlacement && (
        <>
          {discoveryBarCollapsibleNode}
          {toolbar}
          {feedbackBanner}
        </>
      )}
      {bottomContent}
    </div>
  );
}
