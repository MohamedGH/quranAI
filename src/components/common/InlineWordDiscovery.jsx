import React, { useState } from "react";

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

export function InlineWordDiscovery({
  ayatNum,
  words = [],
  revealedSet,
  wbwWords = null,
  wordDecorations = null,
  partGroups = [],
  groupCatalog = [],
  showParts = true,
  reviseMode = false,
  onToggleReviseMode,
  onToggleReviseWord,
  onToggleWord,
  onRevealNext,
  onHideLast,
  onRevealAll,
  onHideAll,
  onClose,
  toolbar = null,
  feedbackBanner = null,
}) {
  const [showColorHints, setShowColorHints] = useState(true);
  const totalWords = words.length;
  const revealedCount = words.reduce((acc, _, i) => (revealedSet?.has(i) ? acc + 1 : acc), 0);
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

  // Group contiguous words by part id so existing parts stay visually intact during discovery.
  const segments = [];
  words.forEach((word, wi) => {
    const meta = Array.isArray(wordDecorations) ? wordDecorations[wi] || null : null;
    const partId = showParts && meta?.part?.id != null ? String(meta.part.id) : null;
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
    const groupId = showParts && seg.part?.groupId != null ? String(seg.part.groupId) : null;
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
  const emptyLocalGroups = showParts
    ? (Array.isArray(partGroups) ? partGroups : []).filter((g) => g && g.id != null && !renderedGroupIds.has(String(g.id)))
    : [];

  const renderWordButton = ({ word, wi, meta }) => {
    const isRevealed = Boolean(revealedSet?.has(wi));
    const isRevW = Boolean(meta?.isRevW);
    const fallbackWbw = Array.isArray(wbwWords) ? wbwWords[wi] : wbwWords?.[wi];
    const hintColor = showColorHints ? getHintAccentColor(meta) : null;
    const visual = meta?.visual || null;
    const resolvedStyle = meta?.resolvedStyle || null;

    const title = isRevealed
      ? (reviseMode
        ? `${isRevW ? "Retirer de « À réviser »" : "Marquer « À réviser »"} — ${buildRevealedWordTitle(wi, meta, fallbackWbw).replace(" — cliquer pour masquer", "")}`
        : buildRevealedWordTitle(wi, meta, fallbackWbw))
      : (showColorHints && meta?.part?.name
        ? `Cliquer pour révéler le mot ${wi + 1} (${meta.part.name})`
        : `Cliquer pour révéler le mot ${wi + 1}`);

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
      borderColor: hintColor,
      background: `${hintColor}18`,
      color: hintColor,
    } : undefined;

    const showIconPrefix = isRevealed && !meta?.isUnk && !meta?.isHl && Boolean(resolvedStyle?.icon);

    return (
      <button
        key={wi}
        type="button"
        className={`inline-discovery-word${isRevealed ? " inline-discovery-word--revealed" : " inline-discovery-word--hidden"}${isRevW ? " is-to-revise" : ""}`}
        data-testid={`inline-discovery-word-${ayatNum}-${wi}`}
        data-revealed={isRevealed ? "true" : "false"}
        data-revise-marked={isRevW ? "true" : "false"}
        data-global-word-color={meta?.globalWordColor || undefined}
        data-global-phrase-id={resolvedStyle?.phraseId || undefined}
        data-global-rule-id={resolvedStyle?.ruleId || undefined}
        data-shared-root={resolvedStyle?.sharedRoot || undefined}
        data-shared-root-count={resolvedStyle?.sharedRootCount || undefined}
        data-part-id={meta?.part?.id != null ? String(meta.part.id) : undefined}
        aria-pressed={reviseMode && isRevealed ? isRevW : isRevealed}
        aria-label={isRevealed
          ? `Mot ${wi + 1} : ${word}${isRevW ? " (à réviser)" : ""}${reviseMode ? " — cliquer pour basculer à réviser" : ""}`
          : `Mot ${wi + 1} masqué${isRevW && showColorHints ? " (à réviser)" : ""}`}
        title={title}
        style={isRevealed ? revealedStyle : hiddenStyle}
        onClick={(e) => {
          e.stopPropagation();
          if (reviseMode && isRevealed && onToggleReviseWord) {
            onToggleReviseWord(wi);
            return;
          }
          onToggleWord?.(wi);
        }}
      >
        {isRevealed ? (
          <span className="inline-discovery-word-content">
            {showIconPrefix ? `${resolvedStyle.icon} ` : ""}
            {Array.isArray(meta?.tajweedChars) && meta.tajweedChars.length > 0
              ? meta.tajweedChars.map((entry, ci) => (
                <span key={ci} style={entry.style || undefined}>{entry.ch}</span>
              ))
              : word}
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
            {showColorHints && isRevW && (
              <span className="inline-discovery-revise-badge" aria-hidden="true">🔖</span>
            )}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      className="ayat-arabic inline-discovery-wrap"
      data-testid={`inline-discovery-panel-${ayatNum}`}
      onClick={(e) => e.stopPropagation()}
    >
      {feedbackBanner}
      {toolbar}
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
            <span className="inline-discovery-revise-indicator" data-testid={`inline-discovery-revise-indicator-${ayatNum}`}>
              {" "}· 🔖 {reviseCount} à réviser
            </span>
          )}
        </span>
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
      </div>

      <div
        dir="rtl"
        className="inline-discovery-words"
        data-testid={`inline-discovery-words-${ayatNum}`}
      >
        {segmentRuns.map((run, ri) => {
          const renderPartSegment = (seg, si) => {
            if (!seg.part) {
              return seg.items.map(renderWordButton);
            }
            const badgeLabel = seg.part.templateName || seg.part.groupName || null;
            const badgeColor = seg.part.templateColor || seg.part.groupColor || seg.part.color || "#c878ff";
            const partFrameStyle = {
              background: seg.part.bg || (seg.part.color ? `${seg.part.color}1e` : "transparent"),
              border: seg.part.borderColor ? `1.5px solid ${seg.part.borderColor}` : "1px solid rgba(255,255,255,0.16)",
            };
            return (
              <div
                key={`part-${seg.partId}-${si}`}
                className="inline-discovery-part-group"
                data-testid={`inline-discovery-part-${seg.part.id}`}
                style={partFrameStyle}
              >
                {badgeLabel && (
                  <div dir="ltr" className="inline-discovery-part-header">
                    <span
                      className="inline-discovery-part-badge"
                      data-testid={`inline-discovery-part-badge-${seg.part.id}`}
                      style={{ color: badgeColor }}
                    >
                      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: badgeColor, flexShrink: 0 }} />
                      <span>{badgeLabel}</span>
                    </span>
                  </div>
                )}
                <div dir="rtl" className="inline-discovery-part-words">
                  {seg.items.map(renderWordButton)}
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
                <span style={{ color: "var(--text3)", fontWeight: 400, fontSize: 8.5 }}>· 0 partie</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
