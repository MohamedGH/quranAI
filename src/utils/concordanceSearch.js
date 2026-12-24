/**
 * Returns whether an asynchronous concordance result still belongs to the
 * current, non-empty search request.
 */
export function isCurrentConcordanceSearch(token, currentToken, normalizedQuery) {
  return token === currentToken && String(normalizedQuery || "").trim().length >= 2;
}

/**
 * Safely extracts a plain string verse text from a string or verse object.
 */
export function extractAyatText(value) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof value.text === "string") return value.text;
  return "";
}

/**
 * Resolves the text of an ayat from a cached surah payload returned by fetchSurahSimple.
 * Supports both array entries ([{ num, text }, ...]) and object maps ({ [num]: string }).
 */
export function resolveConcordanceAyatText(cachedSurah, ayat) {
  const targetNum = Number(ayat?.numberInSurah ?? ayat?.num);
  if (Array.isArray(cachedSurah) && Number.isFinite(targetNum)) {
    const match = cachedSurah.find(
      (entry) => Number(entry?.numberInSurah ?? entry?.num) === targetNum
    );
    const resolved = extractAyatText(match);
    if (resolved) return resolved;
  } else if (cachedSurah && typeof cachedSurah === "object" && Number.isFinite(targetNum)) {
    const resolved = extractAyatText(cachedSurah[targetNum]);
    if (resolved) return resolved;
  }
  return extractAyatText(ayat?.text);
}

