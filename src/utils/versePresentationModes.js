// ─── Verse List Presentation Modes & Typography Presets ──────────────────────

export const DEFAULT_VERSE_PRESENTATION_MODE = "classic";

export const VERSE_CALLIGRAPHY_FONTS = Object.freeze([
  Object.freeze({
    id: "amiri-quran",
    label: "Amiri Quran",
    family: "'Amiri Quran', 'Amiri', serif",
  }),
  Object.freeze({
    id: "scheherazade",
    label: "Scheherazade",
    family: "'Scheherazade New', 'Amiri', serif",
  }),
  Object.freeze({
    id: "amiri",
    label: "Amiri",
    family: "'Amiri', 'Amiri Quran', serif",
  }),
  Object.freeze({
    id: "noto-naskh",
    label: "Noto Naskh",
    family: "'Noto Naskh Arabic', 'Amiri', serif",
  }),
  Object.freeze({
    id: "lateef",
    label: "Lateef",
    family: "'Lateef', 'Scheherazade New', serif",
  }),
]);

export const VERSE_BORDER_STYLES = Object.freeze([
  Object.freeze({ id: "classic", label: "Ligne fine" }),
  Object.freeze({ id: "card", label: "Carte" }),
  Object.freeze({ id: "double", label: "Double or" }),
  Object.freeze({ id: "accent", label: "Barre latérale" }),
  Object.freeze({ id: "none", label: "Aucune" }),
]);

export const VERSE_NUMBER_SHAPES = Object.freeze([
  Object.freeze({ id: "circle", label: "Cercle" }),
  Object.freeze({ id: "rounded", label: "Carré doux" }),
  Object.freeze({ id: "diamond", label: "Losange" }),
  Object.freeze({ id: "pill", label: "Compact" }),
  Object.freeze({ id: "minimal", label: "Épuré" }),
]);

export const VERSE_SELECTION_THEMES = Object.freeze([
  Object.freeze({
    id: "gold",
    label: "Or",
    swatch: "#c9a84c",
    bg: "rgba(201, 168, 76, 0.13)",
    hoverBg: "rgba(201, 168, 76, 0.05)",
    border: "rgba(201, 168, 76, 0.54)",
  }),
  Object.freeze({
    id: "teal",
    label: "Sarcelle",
    swatch: "#3eb8a0",
    bg: "rgba(62, 184, 160, 0.14)",
    hoverBg: "rgba(62, 184, 160, 0.05)",
    border: "rgba(62, 184, 160, 0.52)",
  }),
  Object.freeze({
    id: "emerald",
    label: "Émeraude",
    swatch: "#34d399",
    bg: "rgba(52, 211, 153, 0.13)",
    hoverBg: "rgba(52, 211, 153, 0.05)",
    border: "rgba(52, 211, 153, 0.5)",
  }),
  Object.freeze({
    id: "amber",
    label: "Ambre",
    swatch: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.14)",
    hoverBg: "rgba(245, 158, 11, 0.05)",
    border: "rgba(251, 191, 36, 0.54)",
  }),
  Object.freeze({
    id: "blue",
    label: "Saphir",
    swatch: "#38bdf8",
    bg: "rgba(56, 189, 248, 0.13)",
    hoverBg: "rgba(56, 189, 248, 0.05)",
    border: "rgba(56, 189, 248, 0.5)",
  }),
  Object.freeze({
    id: "violet",
    label: "Violet",
    swatch: "#a855f7",
    bg: "rgba(168, 85, 247, 0.14)",
    hoverBg: "rgba(168, 85, 247, 0.05)",
    border: "rgba(192, 132, 252, 0.5)",
  }),
]);

export const VERSE_PRESENTATION_MODES = Object.freeze([
  Object.freeze({
    id: "classic",
    icon: "📖",
    label: "Classique",
    desc: "Équilibre d'origine en Amiri Quran",
    fontId: "amiri-quran",
    fontSize: 32,
    numberSize: 32,
    numberShape: "circle",
    lineHeight: 2.0,
    verseGap: 0,
    paddingY: 14,
    paddingX: 22,
    borderStyle: "classic",
    selectionThemeId: "gold",
    cardBg: "transparent",
    borderColor: "rgba(42, 47, 64, 0.4)",
    radius: 0,
  }),
  Object.freeze({
    id: "mushaf",
    icon: "🕌",
    label: "Mushaf Médinois",
    desc: "Calligraphie Scheherazade aérée et losange orné",
    fontId: "scheherazade",
    fontSize: 36,
    numberSize: 36,
    numberShape: "diamond",
    lineHeight: 2.35,
    verseGap: 6,
    paddingY: 16,
    paddingX: 24,
    borderStyle: "classic",
    selectionThemeId: "amber",
    cardBg: "rgba(245, 208, 120, 0.02)",
    borderColor: "rgba(201, 168, 76, 0.24)",
    radius: 6,
  }),
  Object.freeze({
    id: "naskh",
    icon: "✒️",
    label: "Naskh Éditorial",
    desc: "Noto Naskh moderne, net et reposant",
    fontId: "noto-naskh",
    fontSize: 30,
    numberSize: 30,
    numberShape: "rounded",
    lineHeight: 1.95,
    verseGap: 4,
    paddingY: 13,
    paddingX: 20,
    borderStyle: "classic",
    selectionThemeId: "blue",
    cardBg: "rgba(56, 189, 248, 0.015)",
    borderColor: "rgba(148, 163, 184, 0.22)",
    radius: 6,
  }),
  Object.freeze({
    id: "cards",
    icon: "🃏",
    label: "Cartes Élevées",
    desc: "Chaque verset isolé dans une carte arrondie",
    fontId: "amiri-quran",
    fontSize: 31,
    numberSize: 34,
    numberShape: "circle",
    lineHeight: 2.05,
    verseGap: 12,
    paddingY: 15,
    paddingX: 20,
    borderStyle: "card",
    selectionThemeId: "teal",
    cardBg: "rgba(255, 255, 255, 0.028)",
    borderColor: "rgba(255, 255, 255, 0.1)",
    radius: 14,
  }),
  Object.freeze({
    id: "compact",
    icon: "⊟",
    label: "Étude Compacte",
    desc: "Densité élevée pour réviser rapidement",
    fontId: "amiri",
    fontSize: 25,
    numberSize: 24,
    numberShape: "pill",
    lineHeight: 1.72,
    verseGap: 0,
    paddingY: 9,
    paddingX: 16,
    borderStyle: "classic",
    selectionThemeId: "blue",
    cardBg: "transparent",
    borderColor: "rgba(255, 255, 255, 0.08)",
    radius: 0,
  }),
  Object.freeze({
    id: "manuscript",
    icon: "📜",
    label: "Manuscrit Doré",
    desc: "Double encadré doré et numérotation majestueuse",
    fontId: "amiri",
    fontSize: 34,
    numberSize: 38,
    numberShape: "diamond",
    lineHeight: 2.25,
    verseGap: 10,
    paddingY: 16,
    paddingX: 22,
    borderStyle: "double",
    selectionThemeId: "gold",
    cardBg: "rgba(201, 168, 76, 0.035)",
    borderColor: "rgba(201, 168, 76, 0.34)",
    radius: 10,
  }),
  Object.freeze({
    id: "minimal",
    icon: "🌿",
    label: "Minimaliste Zen",
    desc: "Lateef fluide sans bordure, grands espaces",
    fontId: "lateef",
    fontSize: 38,
    numberSize: 26,
    numberShape: "minimal",
    lineHeight: 2.15,
    verseGap: 14,
    paddingY: 16,
    paddingX: 24,
    borderStyle: "none",
    selectionThemeId: "violet",
    cardBg: "transparent",
    borderColor: "transparent",
    radius: 10,
  }),
  Object.freeze({
    id: "focus",
    icon: "🔎",
    label: "Grand Confort",
    desc: "Grands caractères, interligne large et repère latéral",
    fontId: "scheherazade",
    fontSize: 42,
    numberSize: 40,
    numberShape: "rounded",
    lineHeight: 2.45,
    verseGap: 14,
    paddingY: 18,
    paddingX: 24,
    borderStyle: "accent",
    selectionThemeId: "emerald",
    cardBg: "rgba(52, 211, 153, 0.025)",
    borderColor: "rgba(52, 211, 153, 0.28)",
    radius: 10,
  }),
]);

const MODE_BY_ID = Object.freeze(
  Object.fromEntries(VERSE_PRESENTATION_MODES.map((m) => [m.id, m]))
);
const FONT_BY_ID = Object.freeze(
  Object.fromEntries(VERSE_CALLIGRAPHY_FONTS.map((f) => [f.id, f]))
);
const BORDER_IDS = new Set(VERSE_BORDER_STYLES.map((b) => b.id));
const SHAPE_IDS = new Set(VERSE_NUMBER_SHAPES.map((s) => s.id));
const SELECTION_BY_ID = Object.freeze(
  Object.fromEntries(VERSE_SELECTION_THEMES.map((t) => [t.id, t]))
);

export const VERSE_PRESENTATION_LIMITS = Object.freeze({
  numberSizeMin: 20,
  numberSizeMax: 48,
  lineHeightMin: 1.45,
  lineHeightMax: 3.0,
  verseGapMin: 0,
  verseGapMax: 28,
});

const clampNumber = (value, min, max) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, n));
};

export function resolveVersePresentationModeId(modeId) {
  return typeof modeId === "string" && MODE_BY_ID[modeId]
    ? modeId
    : DEFAULT_VERSE_PRESENTATION_MODE;
}

export function normalizeVersePresentationOverrides(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const next = {};

  if (typeof raw.fontId === "string" && FONT_BY_ID[raw.fontId]) {
    next.fontId = raw.fontId;
  }
  if (raw.numberSize !== undefined && raw.numberSize !== null && raw.numberSize !== "") {
    const val = clampNumber(raw.numberSize, VERSE_PRESENTATION_LIMITS.numberSizeMin, VERSE_PRESENTATION_LIMITS.numberSizeMax);
    if (val !== undefined) next.numberSize = Math.round(val);
  }
  if (typeof raw.numberShape === "string" && SHAPE_IDS.has(raw.numberShape)) {
    next.numberShape = raw.numberShape;
  }
  if (raw.lineHeight !== undefined && raw.lineHeight !== null && raw.lineHeight !== "") {
    const val = clampNumber(raw.lineHeight, VERSE_PRESENTATION_LIMITS.lineHeightMin, VERSE_PRESENTATION_LIMITS.lineHeightMax);
    if (val !== undefined) next.lineHeight = Number(val.toFixed(2));
  }
  if (raw.verseGap !== undefined && raw.verseGap !== null && raw.verseGap !== "") {
    const val = clampNumber(raw.verseGap, VERSE_PRESENTATION_LIMITS.verseGapMin, VERSE_PRESENTATION_LIMITS.verseGapMax);
    if (val !== undefined) next.verseGap = Math.round(val);
  }
  if (typeof raw.borderStyle === "string" && BORDER_IDS.has(raw.borderStyle)) {
    next.borderStyle = raw.borderStyle;
  }
  if (typeof raw.selectionThemeId === "string" && SELECTION_BY_ID[raw.selectionThemeId]) {
    next.selectionThemeId = raw.selectionThemeId;
  }
  return next;
}

export function resolveVersePresentation(modeId, overrides = {}) {
  const safeModeId = resolveVersePresentationModeId(modeId);
  const preset = MODE_BY_ID[safeModeId];
  const cleanOverrides = normalizeVersePresentationOverrides(overrides);

  const fontId = cleanOverrides.fontId || preset.fontId;
  const font = FONT_BY_ID[fontId] || VERSE_CALLIGRAPHY_FONTS[0];
  const selectionThemeId = cleanOverrides.selectionThemeId || preset.selectionThemeId;
  const selection = SELECTION_BY_ID[selectionThemeId] || VERSE_SELECTION_THEMES[0];
  const numberSize = cleanOverrides.numberSize ?? preset.numberSize;
  const numberShape = cleanOverrides.numberShape || preset.numberShape;
  const lineHeight = cleanOverrides.lineHeight ?? preset.lineHeight;
  const verseGap = cleanOverrides.verseGap ?? preset.verseGap;
  const borderStyle = cleanOverrides.borderStyle || preset.borderStyle;

  return {
    id: preset.id,
    label: preset.label,
    icon: preset.icon,
    desc: preset.desc,
    fontId,
    fontFamily: font.family,
    fontLabel: font.label,
    recommendedFontSize: preset.fontSize,
    numberSize,
    numberFontSize: Math.max(9, Math.round(numberSize * 0.34)),
    numberShape,
    lineHeight,
    verseGap,
    paddingY: preset.paddingY,
    paddingX: preset.paddingX,
    borderStyle,
    selectionThemeId,
    selectionLabel: selection.label,
    selectionBg: selection.bg,
    selectionHoverBg: selection.hoverBg,
    selectionBorder: selection.border,
    selectionSwatch: selection.swatch,
    cardBg: preset.cardBg,
    borderColor: preset.borderColor,
    radius: borderStyle === "card" ? Math.max(12, preset.radius) : borderStyle === "double" ? Math.max(8, preset.radius) : preset.radius,
    hasOverrides: Object.keys(cleanOverrides).length > 0,
    overrides: cleanOverrides,
  };
}

export function buildVersePresentationStyle(resolved) {
  const safe = resolved || resolveVersePresentation(DEFAULT_VERSE_PRESENTATION_MODE);
  return {
    "--vp-font-family": safe.fontFamily,
    "--vp-line-height": String(safe.lineHeight),
    "--vp-number-size": `${safe.numberSize}px`,
    "--vp-number-font-size": `${safe.numberFontSize}px`,
    "--vp-verse-gap": `${safe.verseGap}px`,
    "--vp-row-padding-y": `${safe.paddingY}px`,
    "--vp-row-padding-x": `${safe.paddingX}px`,
    "--vp-border-color": safe.borderColor,
    "--vp-card-bg": safe.cardBg,
    "--vp-card-radius": `${safe.radius}px`,
    "--vp-selected-bg": safe.selectionBg,
    "--vp-hover-bg": safe.selectionHoverBg,
    "--vp-selected-border": safe.selectionBorder,
    "--vp-accent": safe.selectionSwatch,
  };
}
