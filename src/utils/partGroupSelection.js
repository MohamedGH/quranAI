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
