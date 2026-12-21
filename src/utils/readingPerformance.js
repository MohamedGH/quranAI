const QURANIC_MARKS = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/**
 * Estimate the off-screen block size of an Arabic verse before the browser
 * materializes it. This reduces large placeholder-to-content height changes
 * caused by content-visibility:auto, especially for long verses on mobile.
 */
export function estimateAyatRowIntrinsicSize({
  text = "",
  viewportWidth = 390,
  fontSize = 26,
  horizontalPadding = 92,
  lineHeight = 1.95,
  verticalChrome = 38,
  minHeight = 88,
} = {}) {
  const width = Number.isFinite(Number(viewportWidth)) ? Number(viewportWidth) : 390;
  const font = Number.isFinite(Number(fontSize)) ? Math.max(16, Math.min(48, Number(fontSize))) : 26;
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
