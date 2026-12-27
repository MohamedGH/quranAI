// Pure state helpers for inline word-by-word discovery inside the main ayat view.
// State shape: { [ayatKey: string]: { revealedIndices: number[] } }
// Presence of ayatKey indicates discovery mode is active for that verse.

function normalizeIndices(indices, totalWords) {
  const max = Math.max(0, Math.trunc(Number(totalWords) || 0));
  const seen = new Set();
  for (const raw of Array.isArray(indices) ? indices : []) {
    const idx = Math.trunc(Number(raw));
    if (Number.isInteger(idx) && idx >= 0 && idx < max) seen.add(idx);
  }
  return [...seen].sort((a, b) => a - b);
}

export function isDiscoveryActive(stateMap, ayatKey) {
  return Boolean(
    ayatKey &&
      stateMap &&
      Object.prototype.hasOwnProperty.call(stateMap, ayatKey) &&
      stateMap[ayatKey]
  );
}

export function closeDiscoveryForAyat(stateMap, ayatKey) {
  if (!isDiscoveryActive(stateMap, ayatKey)) return stateMap || {};
  const next = { ...stateMap };
  delete next[ayatKey];
  return next;
}

export function toggleDiscoveryForAyat(stateMap, ayatKey) {
  if (!ayatKey) return stateMap || {};
  const current = stateMap && typeof stateMap === "object" ? stateMap : {};
  if (isDiscoveryActive(current, ayatKey)) {
    return closeDiscoveryForAyat(current, ayatKey);
  }
  return {
    ...current,
    [ayatKey]: { revealedIndices: [] },
  };
}

export function revealNextDiscoveryWord(stateMap, ayatKey, totalWords) {
  if (!ayatKey) return stateMap || {};
  const max = Math.max(0, Math.trunc(Number(totalWords) || 0));
  const current = stateMap && typeof stateMap === "object" ? stateMap : {};
  const existing = normalizeIndices(current[ayatKey]?.revealedIndices, max);
  const revealedSet = new Set(existing);
  for (let i = 0; i < max; i += 1) {
    if (!revealedSet.has(i)) {
      return {
        ...current,
        [ayatKey]: { revealedIndices: [...existing, i].sort((a, b) => a - b) },
      };
    }
  }
  return current;
}

export function hideLastDiscoveryWord(stateMap, ayatKey, totalWords) {
  if (!isDiscoveryActive(stateMap, ayatKey)) return stateMap || {};
  const existing = normalizeIndices(stateMap[ayatKey]?.revealedIndices, totalWords);
  if (existing.length === 0) return stateMap;
  return {
    ...stateMap,
    [ayatKey]: { revealedIndices: existing.slice(0, -1) },
  };
}

export function toggleDiscoveryWordIndex(stateMap, ayatKey, wordIndex, totalWords) {
  if (!ayatKey) return stateMap || {};
  const max = Math.max(0, Math.trunc(Number(totalWords) || 0));
  const idx = Math.trunc(Number(wordIndex));
  if (!Number.isInteger(idx) || idx < 0 || idx >= max) return stateMap || {};
  const current = stateMap && typeof stateMap === "object" ? stateMap : {};
  const existing = normalizeIndices(current[ayatKey]?.revealedIndices, max);
  const nextIndices = existing.includes(idx)
    ? existing.filter((item) => item !== idx)
    : [...existing, idx].sort((a, b) => a - b);
  return {
    ...current,
    [ayatKey]: { revealedIndices: nextIndices },
  };
}

export function revealAllDiscoveryWords(stateMap, ayatKey, totalWords) {
  if (!ayatKey) return stateMap || {};
  const max = Math.max(0, Math.trunc(Number(totalWords) || 0));
  const current = stateMap && typeof stateMap === "object" ? stateMap : {};
  return {
    ...current,
    [ayatKey]: { revealedIndices: Array.from({ length: max }, (_, i) => i) },
  };
}

export function hideAllDiscoveryWords(stateMap, ayatKey) {
  if (!ayatKey) return stateMap || {};
  const current = stateMap && typeof stateMap === "object" ? stateMap : {};
  return {
    ...current,
    [ayatKey]: { revealedIndices: [] },
  };
}

export function getDiscoverySnapshot(stateMap, ayatKey, totalWords) {
  const max = Math.max(0, Math.trunc(Number(totalWords) || 0));
  const active = isDiscoveryActive(stateMap, ayatKey);
  const revealedIndices = active
    ? normalizeIndices(stateMap[ayatKey]?.revealedIndices, max)
    : [];
  const revealedSet = new Set(revealedIndices);
  let nextIndex = -1;
  for (let i = 0; i < max; i += 1) {
    if (!revealedSet.has(i)) {
      nextIndex = i;
      break;
    }
  }
  return {
    active,
    revealedIndices,
    revealedSet,
    revealedCount: revealedIndices.length,
    totalWords: max,
    allRevealed: max > 0 && revealedIndices.length >= max,
    noneRevealed: revealedIndices.length === 0,
    nextIndex,
  };
}
