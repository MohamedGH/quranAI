/**
 * Returns whether an asynchronous concordance result still belongs to the
 * current, non-empty search request.
 */
export function isCurrentConcordanceSearch(token, currentToken, normalizedQuery) {
  return token === currentToken && String(normalizedQuery || "").trim().length >= 2;
}
