import { SURAH_INFO } from "./arabicUtils.js";

/**
 * Helpers for selecting existing learning parts into a group.
 * The selection is scoped to the currently targeted Ayat.
 */
export function isPartGroupSelectionForAyat(groupId, targetAyatNumber, currentAyatNumber) {
  return groupId !== null
    && groupId !== undefined
    && groupId !== ""
    && targetAyatNumber !== null
    && targetAyatNumber !== undefined
    && String(targetAyatNumber) === String(currentAyatNumber);
}

/**
 * A verse number is only unique inside its surah. Use a composite key so
 * cross-surah reading lists cannot activate selection on unrelated Ayat.
 */
export function getAyatSelectionKey(surahNum, ayatNum) {
  if (surahNum === null || surahNum === undefined || ayatNum === null || ayatNum === undefined) return null;
  return `${String(surahNum)}:${String(ayatNum)}`;
}

/**
 * Assign only the clicked part to a group. Returning the original array when
 * nothing changes keeps unrelated parts stable and avoids unnecessary writes.
 */
export function assignPartToGroup(parts, partId, groupId) {
  if (!Array.isArray(parts) || partId === null || partId === undefined || groupId === null || groupId === undefined) {
    return parts;
  }

  let changed = false;
  const nextParts = parts.map(part => {
    if (part?.id !== partId || part.groupId === groupId) return part;
    changed = true;
    return { ...part, groupId };
  });

  return changed ? nextParts : parts;
}

/**
 * Remove a single part from its assigned group without deleting the part itself.
 */
export function unassignPartFromGroup(parts, partId) {
  if (!Array.isArray(parts) || partId === null || partId === undefined) return parts;

  let changed = false;
  const nextParts = parts.map(part => {
    if (part?.id !== partId || !part.groupId) return part;
    changed = true;
    return { ...part, groupId: null };
  });

  return changed ? nextParts : parts;
}

/**
 * Detach all parts belonging to a group (used when dissolving/deleting a group).
 */
export function unassignGroupParts(parts, groupId) {
  if (!Array.isArray(parts) || groupId === null || groupId === undefined || groupId === "") return parts;

  let changed = false;
  const nextParts = parts.map(part => {
    if (part?.groupId !== groupId) return part;
    changed = true;
    return { ...part, groupId: null };
  });

  return changed ? nextParts : parts;
}

/**
 * Match normalized multi-word common phrase patterns against an Ayat's words.
 * Longer phrases take priority when two patterns overlap.
 */
export function buildGlobalPhraseWordMap(ayatWords, phrasePatterns, normalizeWord) {
  const result = new Map();
  if (!Array.isArray(ayatWords) || ayatWords.length === 0 || !Array.isArray(phrasePatterns) || phrasePatterns.length === 0) {
    return result;
  }
  const normalize = typeof normalizeWord === "function"
    ? normalizeWord
    : (value) => String(value || "").trim();

  const normalizedAyatWords = ayatWords.map((word) => normalize(word));
  const preparedPatterns = phrasePatterns
    .filter((pattern) => pattern && typeof pattern.text === "string" && pattern.text.trim())
    .map((pattern) => ({
      pattern,
      tokens: pattern.text.trim().split(/\s+/).map((token) => normalize(token)).filter(Boolean),
    }))
    .filter((entry) => entry.tokens.length > 0)
    .sort((a, b) => b.tokens.length - a.tokens.length);

  for (const { pattern, tokens } of preparedPatterns) {
    const len = tokens.length;
    if (len > normalizedAyatWords.length) continue;
    for (let start = 0; start <= normalizedAyatWords.length - len; start += 1) {
      let matches = true;
      for (let offset = 0; offset < len; offset += 1) {
        if (normalizedAyatWords[start + offset] !== tokens[offset]) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;

      let overlaps = false;
      for (let offset = 0; offset < len; offset += 1) {
        if (result.has(start + offset)) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      for (let offset = 0; offset < len; offset += 1) {
        result.set(start + offset, {
          pattern,
          isStart: offset === 0,
          isEnd: offset === len - 1,
        });
      }
    }
  }

  return result;
}

/**
 * Apply a reusable part template (name, optional color, optional shared group)
 * while preserving Ayat-specific words, audio timestamps, translations, and progress.
 */
export function applyPartTemplate(part, template) {
  if (!part || !template || typeof template !== "object") return part;
  const nextName = typeof template.name === "string" && template.name.trim()
    ? template.name.trim()
    : part.name;
  const nextColor = typeof template.color === "string" && template.color.trim()
    ? template.color.trim()
    : part.color;
  const nextGroupId = template.groupId !== undefined
    ? (template.groupId || null)
    : part.groupId;

  return {
    ...part,
    templateId: template.id ?? part.templateId ?? null,
    name: nextName,
    color: nextColor,
    groupId: nextGroupId,
  };
}

export const WORD_MATCH_TYPES = [
  { id: "normalized", label: "Forme normalisée (sans voyelles)" },
  { id: "exact", label: "Forme exacte (avec voyelles)" },
  { id: "root", label: "Racine arabe" },
  { id: "prefix", label: "Préfixe (commence par)" },
  { id: "suffix", label: "Suffixe (finit par)" },
  { id: "contains", label: "Contient" },
  { id: "translation", label: "Traduction mot-à-mot" },
];

export const WORD_BG_MODES = [
  { id: "soft", label: "Fond léger" },
  { id: "solid", label: "Fond plein" },
  { id: "none", label: "Sans fond" },
];

export const WORD_UNDERLINE_STYLES = [
  { id: "solid", label: "Trait plein" },
  { id: "dotted", label: "Pointillés" },
  { id: "dashed", label: "Tirets" },
  { id: "wavy", label: "Ondulé" },
  { id: "double", label: "Double" },
  { id: "none", label: "Aucun" },
];

export const WORD_BORDER_STYLES = [
  { id: "none", label: "Sans contour" },
  { id: "outline", label: "Encadré" },
  { id: "pill", label: "Pilule" },
];

export const WORD_SCALE_OPTIONS = [
  { id: "sm", label: "Réduit" },
  { id: "normal", label: "Normal" },
  { id: "lg", label: "Agrandir" },
];

export const WORD_ICON_OPTIONS = ["", "●", "★", "✦", "◆", "⚠", "!", "🔒"];

export const WORD_HIDE_MODES = [
  { id: "none", label: "Visible" },
  { id: "blur", label: "Flouté (révision)" },
  { id: "mask", label: "Masqué (révision)" },
];

export const DEFAULT_WORD_STYLE = {
  color: "#ffd166",
  bgMode: "soft",
  underline: "solid",
  border: "none",
  bold: false,
  scale: "normal",
  dim: false,
  glow: true,
  icon: "",
  label: "",
  hideMode: "none",
  groupId: null,
};

const MATCH_SPECIFICITY = {
  exact: 5,
  normalized: 4,
  root: 3,
  prefix: 2,
  suffix: 2,
  contains: 1,
  translation: 0,
};

const VALID_BG_MODES = new Set(WORD_BG_MODES.map((o) => o.id));
const VALID_UNDERLINES = new Set(WORD_UNDERLINE_STYLES.map((o) => o.id));
const VALID_BORDERS = new Set(WORD_BORDER_STYLES.map((o) => o.id));
const VALID_SCALES = new Set(WORD_SCALE_OPTIONS.map((o) => o.id));
const VALID_HIDE_MODES = new Set(WORD_HIDE_MODES.map((o) => o.id));
const VALID_HEX = /^#[0-9a-f]{6}$/i;

export function normalizeWordStyle(entry, fallbackColor = DEFAULT_WORD_STYLE.color) {
  if (typeof entry === "string") {
    return {
      ...DEFAULT_WORD_STYLE,
      color: VALID_HEX.test(entry) ? entry : fallbackColor,
    };
  }
  const source = entry && typeof entry === "object" ? entry : {};
  const rawColor = typeof source.color === "string" && VALID_HEX.test(source.color)
    ? source.color
    : (VALID_HEX.test(fallbackColor) ? fallbackColor : DEFAULT_WORD_STYLE.color);
  return {
    color: rawColor,
    bgMode: VALID_BG_MODES.has(source.bgMode) ? source.bgMode : DEFAULT_WORD_STYLE.bgMode,
    underline: VALID_UNDERLINES.has(source.underline) ? source.underline : DEFAULT_WORD_STYLE.underline,
    border: VALID_BORDERS.has(source.border) ? source.border : DEFAULT_WORD_STYLE.border,
    bold: Boolean(source.bold),
    scale: VALID_SCALES.has(source.scale) ? source.scale : DEFAULT_WORD_STYLE.scale,
    dim: Boolean(source.dim),
    glow: source.glow === undefined ? DEFAULT_WORD_STYLE.glow : Boolean(source.glow),
    icon: typeof source.icon === "string" ? source.icon.slice(0, 4) : "",
    label: typeof source.label === "string" ? source.label.trim() : "",
    hideMode: VALID_HIDE_MODES.has(source.hideMode) ? source.hideMode : DEFAULT_WORD_STYLE.hideMode,
    groupId: source.groupId || null,
  };
}

export function hasExtraWordStyle(style) {
  if (!style || typeof style !== "object") return false;
  return (
    style.bgMode !== DEFAULT_WORD_STYLE.bgMode
    || style.underline !== DEFAULT_WORD_STYLE.underline
    || style.border !== DEFAULT_WORD_STYLE.border
    || Boolean(style.bold) !== DEFAULT_WORD_STYLE.bold
    || style.scale !== DEFAULT_WORD_STYLE.scale
    || Boolean(style.dim) !== DEFAULT_WORD_STYLE.dim
    || Boolean(style.glow) !== DEFAULT_WORD_STYLE.glow
    || Boolean(style.icon)
    || Boolean(style.label)
    || style.hideMode !== DEFAULT_WORD_STYLE.hideMode
    || Boolean(style.groupId)
  );
}

export function formatWordStyleSummary(style) {
  const s = normalizeWordStyle(style);
  const parts = [];
  if (s.icon) parts.push(s.icon);
  if (s.label) parts.push(s.label);
  if (s.bgMode === "solid") parts.push("Fond plein");
  if (s.bgMode === "none") parts.push("Sans fond");
  if (s.underline && s.underline !== "solid") {
    const meta = WORD_UNDERLINE_STYLES.find((u) => u.id === s.underline);
    parts.push(meta ? meta.label : s.underline);
  }
  if (s.border && s.border !== "none") {
    const meta = WORD_BORDER_STYLES.find((b) => b.id === s.border);
    parts.push(meta ? meta.label : s.border);
  }
  if (s.bold) parts.push("Gras");
  if (s.scale === "lg") parts.push("Grand");
  if (s.scale === "sm") parts.push("Petit");
  if (s.dim) parts.push("Atténué");
  if (s.hideMode === "blur") parts.push("Flouté");
  if (s.hideMode === "mask") parts.push("Masqué");
  return parts;
}

function extractWbwString(wbwWord) {
  if (!wbwWord) return "";
  if (typeof wbwWord === "string") return wbwWord;
  if (typeof wbwWord === "object") {
    return String(wbwWord.text || wbwWord.translation || wbwWord.meaning || "").trim();
  }
  return "";
}

export function matchesGlobalWordRule(rule, { word, wbwWord, normalizeWord, getRoot } = {}) {
  if (!rule || typeof rule !== "object") return false;
  const rawPattern = typeof rule.pattern === "string" ? rule.pattern.trim() : "";
  if (!rawPattern) return false;
  const normalize = typeof normalizeWord === "function"
    ? normalizeWord
    : (value) => String(value || "").trim();
  const rootFn = typeof getRoot === "function" ? getRoot : normalize;

  const rawWord = String(word || "").trim();
  const normWord = normalize(rawWord);
  const normPattern = normalize(rawPattern);

  switch (rule.matchType) {
    case "exact":
      return rawWord !== "" && rawWord === rawPattern;
    case "normalized":
      return normWord !== "" && normWord === normPattern;
    case "root": {
      const targetRoot = rootFn(rawPattern);
      const wordRoot = rootFn(rawWord);
      return Boolean(targetRoot && wordRoot && wordRoot === targetRoot);
    }
    case "prefix":
      return Boolean(normWord && normPattern && normWord.startsWith(normPattern));
    case "suffix":
      return Boolean(normWord && normPattern && normWord.endsWith(normPattern));
    case "contains":
      return Boolean(normWord && normPattern && normWord.includes(normPattern));
    case "translation": {
      const trans = extractWbwString(wbwWord).toLocaleLowerCase();
      return Boolean(trans && trans.includes(rawPattern.toLocaleLowerCase()));
    }
    default:
      return false;
  }
}

export function resolveGlobalWordStyle({
  word,
  wbwWord,
  globalWordColors,
  globalWordStyles,
  globalWordRules,
  phraseMatch,
  rootHighlight = null,
  normalizeWord,
  getRoot,
} = {}) {
  const normalize = typeof normalizeWord === "function"
    ? normalizeWord
    : (value) => String(value || "").trim();
  const normWord = normalize(word);

  const colorMap = globalWordColors && typeof globalWordColors === "object" ? globalWordColors : {};
  const styleMap = globalWordStyles && typeof globalWordStyles === "object" ? globalWordStyles : {};
  const directColor = normWord ? colorMap[normWord] || null : null;
  const directStyle = normWord ? styleMap[normWord] || null : null;

  if (directColor || directStyle) {
    const style = normalizeWordStyle(directStyle || directColor, directColor || DEFAULT_WORD_STYLE.color);
    return {
      source: "word",
      color: directColor || style.color,
      style: { ...style, color: directColor || style.color },
      ruleId: null,
      phraseId: phraseMatch?.pattern?.id || null,
      label: style.label || "",
      icon: style.icon || "",
      hideMode: style.hideMode || "none",
      groupId: style.groupId || null,
    };
  }

  if (Array.isArray(globalWordRules) && globalWordRules.length > 0) {
    let bestRule = null;
    let bestScore = -1;
    for (const rule of globalWordRules) {
      if (!matchesGlobalWordRule(rule, { word, wbwWord, normalizeWord: normalize, getRoot })) continue;
      const score = MATCH_SPECIFICITY[rule.matchType] ?? 0;
      if (score > bestScore) {
        bestScore = score;
        bestRule = rule;
      }
    }
    if (bestRule) {
      const style = normalizeWordStyle(bestRule, bestRule.color || DEFAULT_WORD_STYLE.color);
      return {
        source: "rule",
        color: style.color,
        style,
        ruleId: bestRule.id || null,
        phraseId: null,
        label: style.label || bestRule.pattern || "",
        icon: style.icon || "",
        hideMode: style.hideMode || "none",
        groupId: style.groupId || null,
      };
    }
  }

  if (phraseMatch?.pattern) {
    const style = normalizeWordStyle(phraseMatch.pattern, phraseMatch.pattern.color || "#6fcf9a");
    return {
      source: "phrase",
      color: style.color,
      style,
      ruleId: null,
      phraseId: phraseMatch.pattern.id || null,
      label: style.label || phraseMatch.pattern.text || "",
      icon: style.icon || "",
      hideMode: style.hideMode || "none",
      groupId: style.groupId || null,
    };
  }

  if (rootHighlight && rootHighlight.root && rootHighlight.color) {
    const scopeSuffix = rootHighlight.scopeLabel ? ` (${rootHighlight.scopeLabel})` : "";
    const style = normalizeWordStyle({
      color: rootHighlight.color,
      bgMode: "soft",
      underline: "dashed",
      border: "none",
      bold: false,
      scale: "normal",
      dim: false,
      glow: true,
      icon: "",
      label: `Racine « ${rootHighlight.root} » · ${rootHighlight.count}×${scopeSuffix}`,
      hideMode: "none",
      groupId: null,
    }, rootHighlight.color);
    return {
      source: "root-scope",
      color: rootHighlight.color,
      style,
      ruleId: null,
      phraseId: null,
      label: style.label,
      icon: "",
      hideMode: "none",
      groupId: null,
      sharedRoot: rootHighlight.root,
      sharedRootCount: rootHighlight.count,
    };
  }

  return null;
}

export function buildGlobalWordVisualStyle(resolved, {
  isUnk = false,
  isHl = false,
  isRevW = false,
  hasRevChars = false,
  timeColor = null,
  isRevealed = false,
} = {}) {
  const style = resolved?.style || null;
  const accentColor = resolved?.color || style?.color || null;
  const revHex = timeColor?.hex || "var(--gold2)";
  const revGlow = timeColor?.rgbaGlow || "0 0 6px rgba(201,168,76,.4)";
  const revBg = timeColor?.rgbaBg || "rgba(201,168,76,.2)";
  const revBorder = timeColor?.rgbaBorder || "rgba(201,168,76,.6)";

  const hasAccent = Boolean(accentColor);
  const bgMode = style?.bgMode || "soft";
  const underline = style?.underline || "solid";
  const border = style?.border || "none";
  const hideMode = !isUnk && !isHl && !isRevealed ? (style?.hideMode || "none") : "none";

  const wColor = isUnk
    ? "#ff7eb3"
    : isHl
      ? "#ffd166"
      : isRevW
        ? revHex
        : hasAccent
          ? accentColor
          : undefined;

  const wShadow = isUnk
    ? "0 0 8px rgba(255,126,179,.5)"
    : isHl
      ? "0 0 8px rgba(255,209,102,.6)"
      : isRevW
        ? revGlow
        : (hasAccent && style?.glow !== false)
          ? `0 0 6px ${accentColor}40`
          : "none";

  let wBg = "transparent";
  if (isUnk) wBg = "rgba(255,126,179,.15)";
  else if (isHl) wBg = "rgba(255,209,102,.12)";
  else if (isRevW && !hasRevChars) wBg = revBg;
  else if (hasAccent) {
    if (bgMode === "solid") wBg = `${accentColor}44`;
    else if (bgMode === "soft") wBg = `${accentColor}2e`;
    else wBg = "transparent";
  }

  let wDecor = "none";
  let borderBottom = "none";
  if (isUnk) {
    wDecor = "underline dotted #ff7eb3";
  } else if (isRevW && !hasRevChars) {
    wDecor = timeColor ? `underline wavy ${timeColor.hex}` : "underline wavy var(--gold)";
    borderBottom = `2px solid ${revBorder}`;
  } else if (hasAccent) {
    if (underline === "solid") borderBottom = `2px solid ${accentColor}aa`;
    else if (underline === "dotted") borderBottom = `2px dotted ${accentColor}cc`;
    else if (underline === "dashed") borderBottom = `2px dashed ${accentColor}cc`;
    else if (underline === "double") borderBottom = `3px double ${accentColor}cc`;
    else if (underline === "wavy") wDecor = `underline wavy ${accentColor}`;
    else borderBottom = "none";
  }

  let boxBorder;
  let borderRadius = (isUnk || isHl || isRevW || hasAccent) ? 4 : 0;
  let padding = (isUnk || isHl || isRevW || hasAccent) ? "0 3px" : 0;
  if (!isUnk && !isHl && hasAccent) {
    if (border === "outline") {
      boxBorder = `1px solid ${accentColor}99`;
      borderRadius = 5;
      padding = "0 5px";
    } else if (border === "pill") {
      boxBorder = `1px solid ${accentColor}aa`;
      borderRadius = 999;
      padding = "0 8px";
    }
  }

  const fontWeight = hasAccent && style?.bold ? 700 : undefined;
  const fontSize = hasAccent && style?.scale === "lg"
    ? "1.12em"
    : hasAccent && style?.scale === "sm"
      ? "0.88em"
      : undefined;
  const opacity = hasAccent && style?.dim && hideMode === "none" ? 0.58 : undefined;
  const filter = hideMode === "blur" ? "blur(5px)" : undefined;
  const hasBox = Boolean(boxBorder);

  return {
    color: wColor,
    textShadow: wShadow,
    textDecoration: wDecor,
    background: wBg,
    borderTop: hasBox ? boxBorder : undefined,
    borderRight: hasBox ? boxBorder : undefined,
    borderLeft: hasBox ? boxBorder : undefined,
    borderBottom: borderBottom !== "none" ? borderBottom : (hasBox ? boxBorder : "none"),
    borderRadius,
    padding,
    fontWeight,
    fontSize,
    opacity,
    filter,
    display: hasBox ? "inline-block" : undefined,
    cursor: hideMode !== "none" ? "pointer" : undefined,
    isMasked: hideMode === "mask",
    isBlurred: hideMode === "blur",
    hideMode,
  };
}

export const ROOT_HIGHLIGHT_SCOPES = [
  { id: "none", label: "Désactivé" },
  { id: "ayat", label: "Verset" },
  { id: "page", label: "Page" },
  { id: "hizb", label: "Hizb" },
];

export const ROOT_HIGHLIGHT_PALETTE = [
  "#5bc8f5",
  "#ffd166",
  "#6fcf9a",
  "#ff7eb3",
  "#c878ff",
  "#f59e0b",
  "#2dd4bf",
  "#f87171",
  "#a3e635",
  "#fb923c",
];

const DEFAULT_STOP_ROOTS_RAW = [
  "في", "من", "على", "الى", "إلى", "عن", "ما", "لا", "ان", "إن", "أن", "قد",
  "لم", "لن", "هذا", "هذه", "الذي", "التي", "الذين", "هو", "هي", "هم", "هن",
  "كان", "كانت", "كانوا", "ثم", "او", "أو", "بل", "حتى", "الا", "إلا", "ذلك",
  "تلك", "كل", "غير", "مع", "عند", "بين", "بعد", "قبل", "فوق", "تحت", "اذا",
  "إذا", "اذ", "إذ", "الا", "أم", "ام", "يا", "ايها", "أيها", "انه", "إنه",
  "انهم", "إنهم", "لهم", "لنا", "لك", "لكم", "منهم", "منكم", "عليهم", "عليكم",
  "فيها", "فيه", "فيهم", "بها", "به", "بهم", "وما", "ولا", "فما", "فلا", "إنما",
  "انما", "ولم", "فلم", "وقد", "فقد", "وهو", "وهم", "وهي", "وما", "ولكن", "لكن",
  "اللائي", "اللاتي", "اولئك", "أولئك", "ها", "هنا", "حيث", "كيف", "متى",
];

export function getRootHighlightScopeLabel(scope) {
  switch (scope) {
    case "ayat":
      return "verset";
    case "page":
      return "page";
    case "hizb":
      return "hizb";
    default:
      return "";
  }
}

export function getAyatsForRootHighlightScope({
  scope,
  targetAyat,
  allAyats = [],
  hizbCrossAyats = [],
  getAyatHizb = null,
} = {}) {
  if (!targetAyat || !scope || scope === "none") return [];
  if (scope === "ayat") return [targetAyat];

  const safeAll = Array.isArray(allAyats) ? allAyats : [];
  if (scope === "page") {
    const targetPage = Number(targetAyat.page);
    if (!Number.isFinite(targetPage) || targetPage <= 0) return [targetAyat];
    const pageAyats = safeAll.filter((item) => Number(item?.page) === targetPage);
    return pageAyats.length > 0 ? pageAyats : [targetAyat];
  }

  if (scope === "hizb") {
    const resolveHizb = typeof getAyatHizb === "function"
      ? getAyatHizb
      : (item) => (item?.hizbQuarter != null ? Math.ceil(Number(item.hizbQuarter) / 4) : null);
    const targetHizb = resolveHizb(targetAyat);
    const safeCross = Array.isArray(hizbCrossAyats) ? hizbCrossAyats : [];
    if (safeCross.length > 0) {
      const crossHizb = targetHizb ? safeCross.filter((item) => resolveHizb(item) === targetHizb) : safeCross;
      if (crossHizb.length > 0) return crossHizb;
    }
    if (!targetHizb) return [targetAyat];
    const hizbAyats = safeAll.filter((item) => resolveHizb(item) === targetHizb);
    return hizbAyats.length > 0 ? hizbAyats : [targetAyat];
  }

  return [];
}

export function computeRootHighlightMap(
  ayatsList,
  {
    getRoot,
    normalizeWord,
    minCount = 2,
    focusRoot = null,
    scope = "none",
    ignoreStopRoots = true,
  } = {}
) {
  const result = new Map();
  if (!Array.isArray(ayatsList) || ayatsList.length === 0 || scope === "none") return result;

  const normalize = typeof normalizeWord === "function"
    ? normalizeWord
    : (value) => String(value || "").replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim();
  const rootFn = typeof getRoot === "function" ? getRoot : normalize;

  const stopSet = new Set(DEFAULT_STOP_ROOTS_RAW.map((w) => rootFn(w)).filter(Boolean));
  const normalizedFocus = focusRoot ? rootFn(focusRoot) : "";

  const counts = new Map();
  const examples = new Map();
  const formCountsByRoot = new Map();
  const versesByRoot = new Map();

  for (let ayahIdx = 0; ayahIdx < ayatsList.length; ayahIdx += 1) {
    const ayah = ayatsList[ayahIdx];
    const text = typeof ayah === "string" ? ayah : ayah?.text;
    if (!text) continue;
    const surahNumber = Number(ayah?.surahNumber ?? ayah?.surah?.number ?? 0) || null;
    const numberInSurah = Number(ayah?.numberInSurah ?? 0) || null;
    const verseKey = `${surahNumber || 0}:${numberInSurah || ayahIdx + 1}`;
    const words = String(text).split(/\s+/).filter(Boolean);
    for (let wi = 0; wi < words.length; wi += 1) {
      const rawWord = words[wi];
      const root = rootFn(rawWord);
      if (!root || root.length < 2) continue;
      if (normalizedFocus && root !== normalizedFocus) continue;
      if (!normalizedFocus && ignoreStopRoots && stopSet.has(root)) continue;
      counts.set(root, (counts.get(root) || 0) + 1);
      if (!examples.has(root)) examples.set(root, new Set());
      const sampleSet = examples.get(root);
      if (sampleSet.size < 6) sampleSet.add(rawWord);

      if (!formCountsByRoot.has(root)) formCountsByRoot.set(root, new Map());
      const formMap = formCountsByRoot.get(root);
      formMap.set(rawWord, (formMap.get(rawWord) || 0) + 1);

      if (!versesByRoot.has(root)) versesByRoot.set(root, new Map());
      const verseMap = versesByRoot.get(root);
      if (!verseMap.has(verseKey)) {
        verseMap.set(verseKey, { surahNumber, numberInSurah, count: 0, wordIndices: [] });
      }
      const verseEntry = verseMap.get(verseKey);
      verseEntry.count += 1;
      verseEntry.wordIndices.push(wi);
    }
  }

  const parsedMin = Number(minCount);
  const effectiveMin = normalizedFocus ? 1 : Math.max(1, Number.isFinite(parsedMin) ? parsedMin : 2);
  const matchingRoots = [...counts.entries()]
    .filter(([, count]) => count >= effectiveMin)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ar"));

  const scopeLabel = getRootHighlightScopeLabel(scope);
  matchingRoots.forEach(([root, count], index) => {
    const formMap = formCountsByRoot.get(root);
    const forms = formMap
      ? [...formMap.entries()]
          .map(([word, wordCount]) => ({ word, count: wordCount }))
          .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, "ar"))
      : [];
    const verseMap = versesByRoot.get(root);
    const verses = verseMap ? [...verseMap.values()] : [];
    result.set(root, {
      root,
      count,
      color: ROOT_HIGHLIGHT_PALETTE[index % ROOT_HIGHLIGHT_PALETTE.length],
      scopeLabel,
      samples: [...(examples.get(root) || [])],
      forms,
      verses,
      letterCount: [...root].length,
    });
  });

  return result;
}

export function buildRootInfoEntries(
  ayatsList,
  {
    getRoot,
    normalizeWord,
    getMeaning = null,
    scope = "ayat",
    focusRoot = null,
    ignoreStopRoots = true,
  } = {}
) {
  const safeScope = scope === "none" ? "ayat" : scope;
  const safeAyats = Array.isArray(ayatsList) ? ayatsList : [];
  let totalWords = 0;
  for (const ayah of safeAyats) {
    const text = typeof ayah === "string" ? ayah : ayah?.text;
    if (!text) continue;
    totalWords += String(text).split(/\s+/).filter(Boolean).length;
  }

  const highlightedMap = computeRootHighlightMap(safeAyats, {
    getRoot,
    normalizeWord,
    minCount: 2,
    focusRoot,
    scope: safeScope,
    ignoreStopRoots,
  });

  const fullMap = computeRootHighlightMap(safeAyats, {
    getRoot,
    normalizeWord,
    minCount: 1,
    focusRoot,
    scope: safeScope,
    ignoreStopRoots,
  });

  const enrichEntry = (entry) => {
    const highlighted = highlightedMap.get(entry.root) || null;
    const resolvedMeaning = typeof getMeaning === "function"
      ? (getMeaning(entry.root, entry.forms, entry.verses) || "")
      : "";
    return {
      root: entry.root,
      count: entry.count,
      verseCount: Array.isArray(entry.verses) ? entry.verses.length : 0,
      color: highlighted?.color || null,
      isHighlighted: Boolean(highlighted),
      scopeLabel: getRootHighlightScopeLabel(safeScope),
      samples: entry.samples || [],
      forms: entry.forms || [],
      verses: entry.verses || [],
      letterCount: entry.letterCount || [...entry.root].length,
      meaning: resolvedMeaning,
    };
  };

  const allEntries = [...fullMap.values()].map(enrichEntry);
  const repeatedEntries = allEntries.filter((entry) => entry.count >= 2);

  return {
    scope: safeScope,
    scopeLabel: getRootHighlightScopeLabel(safeScope),
    totalWords,
    distinctRootsCount: allEntries.length,
    repeatedRootsCount: repeatedEntries.length,
    repeatedEntries,
    allEntries,
  };
}

export function resolveWordRootHighlight({ word, rootMap, getRoot } = {}) {
  if (!word || !(rootMap instanceof Map) || rootMap.size === 0) return null;
  const rootFn = typeof getRoot === "function" ? getRoot : (value) => String(value || "").trim();
  const root = rootFn(word);
  if (!root) return null;
  return rootMap.get(root) || null;
}

const defaultNormalizeSavedWord = (value) => (
  value
    ? String(value).replace(/[\u064B-\u065F\u0670]/g, "").replace(/[آأإٱ]/g, "ا").replace(/ى/g, "ي").trim()
    : ""
);

/**
 * Computes exact occurrences (surah + verse numbers and per-verse counts)
 * for each saved word across all provided surah ayat lists.
 * Deduplicates verses by `${surahNum}:${ayatNum}` and performs a single pass.
 */
export function computeSavedWordOccurrences({
  words = [],
  ayatsBySurah = null,
  surahs = [],
  normalizeWord = defaultNormalizeSavedWord,
} = {}) {
  const byWord = new Map();
  const scannedSurahSet = new Set();

  const normalize = typeof normalizeWord === "function" ? normalizeWord : defaultNormalizeSavedWord;
  const rawWords = Array.isArray(words) ? words : [];
  const normToKeys = new Map();

  for (const rawKey of rawWords) {
    if (typeof rawKey !== "string" || !rawKey.trim()) continue;
    const norm = normalize(rawKey);
    if (!norm) continue;
    if (!normToKeys.has(norm)) normToKeys.set(norm, []);
    normToKeys.get(norm).push(rawKey);
    byWord.set(rawKey, { totalOccurrences: 0, totalVerses: 0, surahs: [] });
  }

  if (normToKeys.size === 0 || !ayatsBySurah) {
    return { byWord, scannedSurahNums: [] };
  }

  const surahMetaMap = new Map();
  if (Array.isArray(surahs)) {
    for (const s of surahs) {
      const n = Number(s?.number ?? s?.n);
      if (Number.isFinite(n) && n > 0) {
        surahMetaMap.set(n, {
          name: s?.englishName || s?.frenchName || s?.en || s?.name || "",
          nameAr: s?.name || s?.ar || "",
        });
      }
    }
  }

  const resolveSurahLabel = (surahNum) => {
    const provided = surahMetaMap.get(surahNum);
    const info = SURAH_INFO[surahNum - 1];
    return {
      surahName: provided?.name || info?.en || `Sourate ${surahNum}`,
      surahNameAr: provided?.nameAr || info?.ar || "",
    };
  };

  const entries = ayatsBySurah instanceof Map
    ? Array.from(ayatsBySurah.entries())
    : Object.entries(ayatsBySurah);

  // Deduplicate verses by `${surahNum}:${ayatNum}`
  const seenVerses = new Set();
  // rawKey -> Map<surahNum, Map<ayatNum, count>>
  const nestedMatches = new Map();

  for (const [rawSurahKey, rawAyats] of entries) {
    const surahNum = Number(rawSurahKey);
    if (!Number.isFinite(surahNum) || surahNum <= 0 || !Array.isArray(rawAyats) || rawAyats.length === 0) {
      continue;
    }

    for (const ayah of rawAyats) {
      const ayatNum = Number(ayah?.numberInSurah ?? ayah?.num ?? ayah?.ayatNum ?? 0);
      if (!Number.isFinite(ayatNum) || ayatNum <= 0) continue;

      const verseKey = `${surahNum}:${ayatNum}`;
      if (seenVerses.has(verseKey)) continue;

      const tokens = Array.isArray(ayah?.words)
        ? ayah.words
        : (typeof ayah?.text === "string" ? ayah.text.split(/\s+/).filter(Boolean) : []);
      if (tokens.length === 0) continue;

      seenVerses.add(verseKey);
      scannedSurahSet.add(surahNum);

      // Count matching normalized tokens in this verse
      let verseCounts = null;
      for (const token of tokens) {
        const normToken = normalize(token);
        if (!normToken || !normToKeys.has(normToken)) continue;
        if (!verseCounts) verseCounts = new Map();
        verseCounts.set(normToken, (verseCounts.get(normToken) || 0) + 1);
      }
      if (!verseCounts) continue;

      for (const [normToken, count] of verseCounts.entries()) {
        const targetKeys = normToKeys.get(normToken);
        for (const wordKey of targetKeys) {
          if (!nestedMatches.has(wordKey)) nestedMatches.set(wordKey, new Map());
          const surahMap = nestedMatches.get(wordKey);
          if (!surahMap.has(surahNum)) surahMap.set(surahNum, new Map());
          surahMap.get(surahNum).set(ayatNum, count);
        }
      }
    }
  }

  for (const [wordKey, surahMap] of nestedMatches.entries()) {
    const surahNums = Array.from(surahMap.keys()).sort((a, b) => a - b);
    let totalOccurrences = 0;
    let totalVerses = 0;
    const surahGroups = surahNums.map((surahNum) => {
      const ayatMap = surahMap.get(surahNum);
      const ayats = Array.from(ayatMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([ayatNum, count]) => {
          totalOccurrences += count;
          totalVerses += 1;
          return { ayatNum, count };
        });
      const { surahName, surahNameAr } = resolveSurahLabel(surahNum);
      return {
        surahNum,
        surahName,
        surahNameAr,
        ayats,
      };
    });

    byWord.set(wordKey, {
      totalOccurrences,
      totalVerses,
      surahs: surahGroups,
    });
  }

  const scannedSurahNums = Array.from(scannedSurahSet).sort((a, b) => a - b);
  return { byWord, scannedSurahNums };
}
