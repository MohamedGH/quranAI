/**
 * Pure, single-pass selectors for the fullscreen Quran reader.
 * They avoid filtering every part for every group on each React render.
 */
export function buildFullscreenPartIndex(parts = []) {
  const wordPartMap = Object.create(null);
  let maxWordIndex = -1;
  (Array.isArray(parts) ? parts : []).forEach((part, partIndex) => {
    if (!Array.isArray(part?.wordIndices)) return;
    part.wordIndices.forEach(rawIndex => {
      const wordIndex = Number(rawIndex);
      if (!Number.isInteger(wordIndex) || wordIndex < 0) return;
      wordPartMap[wordIndex] = partIndex;
      if (wordIndex > maxWordIndex) maxWordIndex = wordIndex;
    });
  });
  return {
    wordPartMap,
    wordsInParts: new Set(Object.keys(wordPartMap).map(Number)),
    nextAvailableIndex: maxWordIndex + 1,
  };
}

export function buildFullscreenPartGroups(partGroups = [], parts = []) {
  const validGroups = Array.isArray(partGroups) ? partGroups : [];
  const groupedParts = new Map();
  const partList = Array.isArray(parts) ? parts : [];
  validGroups.forEach(group => groupedParts.set(group.id, []));
  partList.forEach((part, index) => {
    const bucket = groupedParts.get(part?.groupId);
    if (bucket) bucket.push({ part, index });
  });
  return validGroups.map(group => ({ ...group, parts: groupedParts.get(group.id) || [] }));
}

export function buildFullscreenPartSegments(ayatWords = [], wordPartMap = {}) {
  const segments = [];
  let currentSegment = null;
  (Array.isArray(ayatWords) ? ayatWords : []).forEach((word, wordIndex) => {
    const partIndex = wordPartMap[wordIndex];
    if (currentSegment && currentSegment.partIndex === partIndex) {
      currentSegment.words.push({ w: word, wi: wordIndex });
    } else {
      currentSegment = { partIndex, pi: partIndex, words: [{ w: word, wi: wordIndex }] };
      segments.push(currentSegment);
    }
  });
  return segments;
}
