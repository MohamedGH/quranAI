import React, { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { sel, uiActions } from "../../store.js";
import { EditableUiSlot } from "./EditableUiSlot.jsx";
import { AnimatedCollapsible } from "./AnimatedWrappers.jsx";
import {
  DEFAULT_AYAT_FONT_SIZE,
  MIN_AYAT_FONT_SIZE,
  MAX_AYAT_FONT_SIZE,
} from "../../utils/readingPerformance.js";
import {
  DEFAULT_VERSE_PRESENTATION_MODE,
  VERSE_BORDER_STYLES,
  VERSE_CALLIGRAPHY_FONTS,
  VERSE_NUMBER_SHAPES,
  VERSE_PRESENTATION_LIMITS,
  VERSE_PRESENTATION_MODES,
  VERSE_SELECTION_THEMES,
  resolveVersePresentation,
} from "../../utils/versePresentationModes.js";

/**
 * Direct, non-blocking inline bar placed directly above the real verse list.
 * Every click or slider change updates the live verses immediately without
 * opening a modal, closing a drawer, or hiding the text behind a backdrop.
 */
export function VersePresentationPicker({ defaultTuneOpen = false } = {}) {
  const dispatch = useDispatch();
  const modeId = useSelector(sel.versePresentationMode);
  const overrides = useSelector(sel.versePresentationOverrides);
  const ayatFontSize = useSelector(sel.ayatFontSize) || DEFAULT_AYAT_FONT_SIZE;
  const [showFineTune, setShowFineTune] = useState(Boolean(defaultTuneOpen));

  const resolved = useMemo(
    () => resolveVersePresentation(modeId, overrides),
    [modeId, overrides]
  );

  const currentIndex = useMemo(
    () => Math.max(0, VERSE_PRESENTATION_MODES.findIndex((m) => m.id === resolved.id)),
    [resolved.id]
  );

  const isCustomized =
    resolved.id !== DEFAULT_VERSE_PRESENTATION_MODE ||
    resolved.hasOverrides ||
    ayatFontSize !== DEFAULT_AYAT_FONT_SIZE;

  const handleSelectMode = (preset) => {
    dispatch(uiActions.setVersePresentationMode(preset.id));
    dispatch(uiActions.setAyatFontSize(preset.fontSize));
  };

  const handleStepMode = (delta) => {
    const count = VERSE_PRESENTATION_MODES.length;
    const nextIdx = (currentIndex + delta + count) % count;
    handleSelectMode(VERSE_PRESENTATION_MODES[nextIdx]);
  };

  const handleOverride = (key, value) => {
    dispatch(uiActions.setVersePresentationOverride({ key, value }));
  };

  const handleResetAll = () => {
    dispatch(uiActions.resetVersePresentation());
    dispatch(uiActions.resetAyatFontSize());
  };

  return (
    <EditableUiSlot elementId="versePresentationPicker" inline={false} animatePresence="vertical">
      <div
        className={`vp-live-bar${showFineTune ? " is-tuning" : ""}`}
        data-testid="verse-presentation-picker"
        role="region"
        aria-label="Styles de présentation des versets en direct"
      >
        {/* Row 1: ultra-slim direct switcher — real verses below update instantaneously */}
        <div className="vp-live-row">
          <span className="vp-live-label" aria-hidden="true">🖋️ STYLE</span>

          <div className="vp-live-cycle" role="group" aria-label="Style précédent ou suivant">
            <button
              type="button"
              className="vp-live-step-btn"
              data-testid="verse-presentation-prev"
              onClick={() => handleStepMode(-1)}
              title="Style précédent"
              aria-label="Style de présentation précédent"
            >
              ‹
            </button>
            <button
              type="button"
              className="vp-live-step-btn"
              data-testid="verse-presentation-next"
              onClick={() => handleStepMode(1)}
              title="Style suivant"
              aria-label="Style de présentation suivant"
            >
              ›
            </button>
          </div>

          <div
            className="vp-live-chips"
            role="radiogroup"
            aria-label="Modes de présentation des versets"
          >
            {VERSE_PRESENTATION_MODES.map((preset) => {
              const isSelected = resolved.id === preset.id;
              const presetResolved = resolveVersePresentation(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  data-testid={`verse-presentation-mode-${preset.id}`}
                  className={`vp-live-chip${isSelected ? " active" : ""}`}
                  onClick={() => handleSelectMode(preset)}
                  title={`${preset.label} — ${preset.desc} (${presetResolved.fontLabel}, ${preset.fontSize}px)`}
                  style={
                    isSelected
                      ? {
                          borderColor: presetResolved.selectionSwatch,
                          background: presetResolved.selectionBg,
                          color: "#fff",
                        }
                      : undefined
                  }
                >
                  <span aria-hidden="true">{preset.icon}</span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="vp-live-actions">
            {isCustomized && (
              <button
                type="button"
                className="vp-live-action-btn"
                data-testid="verse-presentation-reset"
                onClick={handleResetAll}
                title="Réinitialiser le style par défaut"
                aria-label="Réinitialiser le style par défaut"
              >
                ↺
              </button>
            )}
            <button
              type="button"
              className={`vp-live-action-btn${showFineTune ? " active" : ""}`}
              data-testid="verse-presentation-toggle-tune"
              aria-expanded={showFineTune}
              aria-controls="vp-live-tune-panel"
              onClick={() => setShowFineTune((v) => !v)}
              title={showFineTune ? "Masquer les réglages détaillés" : "Ajuster calligraphie, taille, espacement, bordure et couleur en direct"}
            >
              <span>{showFineTune ? "▲" : "⚙️"}</span>
              <span className="desktop-only">Réglages</span>
            </button>
          </div>
        </div>

        {/* Row 2: non-blocking inline fine-tune tray (real verses remain fully visible below) */}
        <AnimatedCollapsible isOpen={showFineTune} className="vp-live-tune-collapse">
          <div
            id="vp-live-tune-panel"
            className="vp-tune-panel vp-live-tune-panel"
            data-testid="verse-presentation-tune-panel"
          >
            <div className="vp-live-tune-grid">
              {/* Calligraphy font */}
              <div className="vp-tune-group">
                <span className="vp-tune-label">CALLIGRAPHIE</span>
                <div className="vp-chip-row">
                  {VERSE_CALLIGRAPHY_FONTS.map((font) => {
                    const active = resolved.fontId === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        className={`vp-chip${active ? " active" : ""}`}
                        data-testid={`vp-font-${font.id}`}
                        aria-pressed={active}
                        onClick={() => handleOverride("fontId", font.id)}
                      >
                        <span style={{ fontFamily: font.family, fontSize: 13 }}>أب</span>{" "}
                        <span>{font.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Verse number shape */}
              <div className="vp-tune-group">
                <span className="vp-tune-label">NUMÉRO</span>
                <div className="vp-chip-row">
                  {VERSE_NUMBER_SHAPES.map((shape) => {
                    const active = resolved.numberShape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        className={`vp-chip${active ? " active" : ""}`}
                        data-testid={`vp-shape-${shape.id}`}
                        aria-pressed={active}
                        onClick={() => handleOverride("numberShape", shape.id)}
                      >
                        {shape.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Border style */}
              <div className="vp-tune-group">
                <span className="vp-tune-label">BORDURE</span>
                <div className="vp-chip-row">
                  {VERSE_BORDER_STYLES.map((style) => {
                    const active = resolved.borderStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        className={`vp-chip${active ? " active" : ""}`}
                        data-testid={`vp-border-${style.id}`}
                        aria-pressed={active}
                        onClick={() => handleOverride("borderStyle", style.id)}
                      >
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selection color */}
              <div className="vp-tune-group">
                <span className="vp-tune-label">SÉLECTION</span>
                <div className="vp-swatch-row">
                  {VERSE_SELECTION_THEMES.map((theme) => {
                    const active = resolved.selectionThemeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        className={`vp-swatch-btn${active ? " active" : ""}`}
                        data-testid={`vp-selection-${theme.id}`}
                        aria-pressed={active}
                        aria-label={`Couleur de sélection ${theme.label}`}
                        onClick={() => handleOverride("selectionThemeId", theme.id)}
                      >
                        <span
                          className="vp-swatch-dot"
                          style={{ background: theme.swatch }}
                          aria-hidden="true"
                        />
                        <span>{theme.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sliders strip */}
            <div className="vp-sliders-grid vp-live-sliders-grid">
              <label className="vp-slider-item">
                <div className="vp-slider-top">
                  <span>Taille texte</span>
                  <strong>{ayatFontSize} px</strong>
                </div>
                <input
                  type="range"
                  min={MIN_AYAT_FONT_SIZE}
                  max={MAX_AYAT_FONT_SIZE}
                  step={2}
                  value={ayatFontSize}
                  data-testid="vp-slider-font-size"
                  onChange={(e) => dispatch(uiActions.setAyatFontSize(Number(e.target.value)))}
                />
              </label>

              <label className="vp-slider-item">
                <div className="vp-slider-top">
                  <span>Taille n°</span>
                  <strong>{resolved.numberSize} px</strong>
                </div>
                <input
                  type="range"
                  min={VERSE_PRESENTATION_LIMITS.numberSizeMin}
                  max={VERSE_PRESENTATION_LIMITS.numberSizeMax}
                  step={2}
                  value={resolved.numberSize}
                  data-testid="vp-slider-number-size"
                  onChange={(e) => handleOverride("numberSize", Number(e.target.value))}
                />
              </label>

              <label className="vp-slider-item">
                <div className="vp-slider-top">
                  <span>Interligne</span>
                  <strong>{resolved.lineHeight.toFixed(2)}</strong>
                </div>
                <input
                  type="range"
                  min={VERSE_PRESENTATION_LIMITS.lineHeightMin}
                  max={VERSE_PRESENTATION_LIMITS.lineHeightMax}
                  step={0.05}
                  value={resolved.lineHeight}
                  data-testid="vp-slider-line-height"
                  onChange={(e) => handleOverride("lineHeight", Number(e.target.value))}
                />
              </label>

              <label className="vp-slider-item">
                <div className="vp-slider-top">
                  <span>Espace versets</span>
                  <strong>{resolved.verseGap} px</strong>
                </div>
                <input
                  type="range"
                  min={VERSE_PRESENTATION_LIMITS.verseGapMin}
                  max={VERSE_PRESENTATION_LIMITS.verseGapMax}
                  step={2}
                  value={resolved.verseGap}
                  data-testid="vp-slider-verse-gap"
                  onChange={(e) => handleOverride("verseGap", Number(e.target.value))}
                />
              </label>
            </div>
          </div>
        </AnimatedCollapsible>
      </div>
    </EditableUiSlot>
  );
}
