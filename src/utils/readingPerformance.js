const QURANIC_MARKS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

export const MIN_AYAT_FONT_SIZE = 16;
export const DEFAULT_AYAT_FONT_SIZE = 32;
export const MAX_AYAT_FONT_SIZE = 72;

export function clampAyatFontSize(size, fallback = DEFAULT_AYAT_FONT_SIZE) {
  const numeric = Number(size);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(MIN_AYAT_FONT_SIZE, Math.min(MAX_AYAT_FONT_SIZE, numeric));
}

export function estimateAyatRowIntrinsicSize({
  text = "",
  viewportWidth = 390,
  fontSize = DEFAULT_AYAT_FONT_SIZE,
  horizontalPadding = 92,
  lineHeight = 1.95,
  verticalChrome = 38,
  minHeight = 88,
} = {}) {
  const width = Number.isFinite(Number(viewportWidth)) ? Number(viewportWidth) : 390;
  const font = clampAyatFontSize(fontSize, DEFAULT_AYAT_FONT_SIZE);
  const availableWidth = Math.max(150, width - Math.max(0, Number(horizontalPadding) || 0));
  const charactersPerLine = Math.max(10, Math.floor(availableWidth / (font * 0.56)));
  const normalizedText = String(text || "")
    .replace(QURANIC_MARKS, "")
    .replace(/\s+/g, " ")
    .trim();
  const characterCount = normalizedText.length;
  const estimatedLines = Math.max(1, Math.ceil(characterCount / charactersPerLine));
  return Math.max(
    Math.ceil(Number(minHeight) || 88),
    Math.ceil((Number(verticalChrome) || 38) + estimatedLines * font * (Number(lineHeight) || 1.95))
  );
}

export function buildAyatIndexByNumber(ayats = []) {
  const items = Array.isArray(ayats) ? ayats : [];
  const indexByNumber = new Map();

  for (let index = 0; index < items.length; index += 1) {
    const number = Number(items[index]?.numberInSurah);
    if (Number.isFinite(number) && number > 0) {
      indexByNumber.set(number, index);
    }
  }

  return indexByNumber;
}

export function getAyatVirtualKey(ayat, fallbackSurahNum = null) {
  const surahNum = ayat?.surahNumber ?? ayat?.surah?.number ?? fallbackSurahNum ?? "unknown";
  const ayatNum = ayat?.numberInSurah ?? ayat?.number ?? "unknown";
  return String(surahNum) + ":" + String(ayatNum);
}

export function estimateAyatVirtualItemHeight(ayat, {
  heightByKey = null,
  viewportWidth = 390,
  fontSize = DEFAULT_AYAT_FONT_SIZE,
  fallbackSurahNum = null,
  index = 0,
} = {}) {
  const key = getAyatVirtualKey(ayat, fallbackSurahNum);
  const measured = heightByKey instanceof Map ? heightByKey.get(key) : heightByKey?.[key];
  if (Number.isFinite(Number(measured)) && Number(measured) > 0) {
    return Math.max(72, Math.ceil(Number(measured)));
  }
  const isWide = (Number(viewportWidth) || 390) >= 768;
  return Math.max(110, estimateAyatRowIntrinsicSize({
    text: ayat?.text || "",
    viewportWidth,
    fontSize,
    horizontalPadding: isWide ? 220 : 92,
    lineHeight: isWide ? 1.65 : 1.9,
    verticalChrome: isWide ? 42 : 58,
    minHeight: 110,
  }));
}

export function buildAyatVirtualLayout(ayats = [], options = {}) {
  const items = Array.isArray(ayats) ? ayats : [];
  const offsets = new Array(items.length + 1);
  const heights = new Array(items.length);
  const keys = new Array(items.length);
  const heightByKey = options.heightByKey || null;
  const baseHeights = Array.isArray(options.baseHeights) && options.baseHeights.length === items.length
    ? options.baseHeights
    : null;
  const isMap = heightByKey instanceof Map;
  offsets[0] = 0;
  for (let index = 0; index < items.length; index += 1) {
    const key = getAyatVirtualKey(items[index], options.fallbackSurahNum);
    keys[index] = key;
    if (baseHeights) {
      const measured = isMap ? heightByKey.get(key) : heightByKey?.[key];
      heights[index] = (Number.isFinite(Number(measured)) && Number(measured) > 0)
        ? Math.max(72, Math.ceil(Number(measured)))
        : baseHeights[index];
    } else {
      heights[index] = estimateAyatVirtualItemHeight(items[index], { ...options, index });
    }
    offsets[index + 1] = offsets[index] + heights[index];
  }
  return { itemCount: items.length, keys, heights, offsets, totalHeight: offsets[items.length] || 0 };
}

export function findAyatVirtualIndexAtOffset(layout, offset = 0) {
  const itemCount = Math.max(0, Number(layout?.itemCount) || 0);
  if (!itemCount) return -1;
  const offsets = layout.offsets;
  const target = Math.max(0, Number(offset) || 0);
  let low = 0;
  let high = itemCount - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (offsets[mid + 1] <= target) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function getAyatVirtualRange(layout, scrollTop = 0, viewportHeight = 0, overscanPx = 900) {
  const itemCount = Math.max(0, Number(layout?.itemCount) || 0);
  if (!itemCount) return { startIndex: 0, endIndex: 0, topSpacerHeight: 0, bottomSpacerHeight: 0 };
  const offsets = layout.offsets;
  const totalHeight = Number(layout.totalHeight) || 0;
  const overscan = Math.max(0, Number(overscanPx) || 0);
  const startOffset = Math.max(0, Number(scrollTop) - overscan);
  const endOffset = Math.min(totalHeight, Number(scrollTop) + Math.max(0, Number(viewportHeight)) + overscan);
  const startIndex = findAyatVirtualIndexAtOffset(layout, startOffset);
  let endIndex = startIndex;
  while (endIndex < itemCount && offsets[endIndex] < endOffset) endIndex += 1;
  endIndex = Math.max(startIndex + 1, Math.min(itemCount, endIndex));
  return {
    startIndex,
    endIndex,
    topSpacerHeight: offsets[startIndex],
    bottomSpacerHeight: Math.max(0, totalHeight - offsets[endIndex]),
  };
}

export function getAyatVirtualRangeAroundIndex(layout, index, overscanItems = 8) {
  const itemCount = Math.max(0, Number(layout?.itemCount) || 0);
  if (!itemCount) return { startIndex: 0, endIndex: 0, topSpacerHeight: 0, bottomSpacerHeight: 0 };
  const target = Math.max(0, Math.min(itemCount - 1, Math.floor(Number(index) || 0)));
  const overscan = Math.max(0, Math.floor(Number(overscanItems) || 0));
  const startIndex = Math.max(0, target - overscan);
  const endIndex = Math.min(itemCount, target + overscan + 1);
  return {
    startIndex,
    endIndex,
    topSpacerHeight: layout.offsets[startIndex],
    bottomSpacerHeight: Math.max(0, layout.totalHeight - layout.offsets[endIndex]),
  };
}
