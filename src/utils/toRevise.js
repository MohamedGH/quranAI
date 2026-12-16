// ─── Shared toRevise state/actions with history tracking ─────────────────────
// Used by ToRevisePanel and DecouverteMode so the marking logic lives in one place.

export function preserveSelectedWordReviseDates({
  previousRevise,
  nextRevise,
  dates = {},
  sessionStartDate = null,
  fallbackDate = null,
  now = new Date().toISOString(),
}) {
  const nextDates = { ...dates };
  const previousWords = previousRevise === true
    ? (Array.isArray(nextRevise?.words) ? nextRevise.words : [])
    : (Array.isArray(previousRevise?.words) ? previousRevise.words : []);
  const nextWords = nextRevise === true
    ? []
    : (Array.isArray(nextRevise?.words) ? nextRevise.words : []);

  // Legacy selections may not have per-word timestamps yet. Freeze their
  // effective date before changing the selection/session, so other words
  // never inherit a newer timestamp when one word is removed.
  const previousEffectiveDate = dates.all || sessionStartDate || fallbackDate || now;
  previousWords.forEach((wordIndex) => {
    if (!nextDates[wordIndex]) nextDates[wordIndex] = previousEffectiveDate;
  });

  // A newly selected word starts its own timer; unchanged words keep theirs.
  nextWords.forEach((wordIndex) => {
    if (!previousWords.includes(wordIndex) && !nextDates[wordIndex]) {
      nextDates[wordIndex] = now;
    }
  });

  const stillSelected = new Set(nextWords.map(Number));
  Object.keys(nextDates).forEach((key) => {
    if (key !== "all" && !stillSelected.has(Number(key))) delete nextDates[key];
  });
  if (nextRevise === false) {
    previousWords.forEach((wordIndex) => delete nextDates[wordIndex]);
    delete nextDates.all;
  }
  return nextDates;
}

export function useToRevise(ld, surahNum, ayatNum, setLData) {
  const saveWithHistory = (nextRevise, prevRevise) => {
    const now = new Date().toISOString();
    setLData(surahNum, ayatNum, d => {
      const hist = [...(d.reviseHistory || [])];
      const prevWordDates = { ...(d.wordsReviseDates || {}) };
      const previousOpenSession = [...(d.reviseHistory || [])].reverse().find(entry => !entry.endDate);
      const nextWordDates = nextRevise === true
        ? { ...prevWordDates, all: prevWordDates.all || now }
        : preserveSelectedWordReviseDates({
            previousRevise: prevRevise,
            nextRevise,
            dates: prevWordDates,
            sessionStartDate: previousOpenSession?.startDate,
            fallbackDate: d.lastRevisedAt || d.firstRevisedAt,
            now,
          });

      const wasActive = !!prevRevise;
      const willBeActive = !!nextRevise;
      if (!wasActive && willBeActive) {
        // Starting a new revise session
        hist.push({
          startDate: now,
          endDate: null,
          words: typeof nextRevise === "object" ? nextRevise.words || [] : "all",
          parts: typeof nextRevise === "object" ? nextRevise.parts || [] : [],
          chars: typeof nextRevise === "object" ? nextRevise.chars || {} : {},
        });
      } else if (wasActive && !willBeActive) {
        // Closing current session — find the last open entry
        const lastOpen = [...hist].reverse().findIndex(e => !e.endDate);
        if (lastOpen >= 0) {
          const idx = hist.length - 1 - lastOpen;
          hist[idx] = { ...hist[idx], endDate: now };
        }
      } else if (wasActive && willBeActive) {
        // Update the current open entry's selection
        const lastOpen = [...hist].reverse().findIndex(e => !e.endDate);
        if (lastOpen >= 0) {
          const idx = hist.length - 1 - lastOpen;
          hist[idx] = {
            ...hist[idx],
            words: typeof nextRevise === "object" ? nextRevise.words || [] : "all",
            parts: typeof nextRevise === "object" ? nextRevise.parts || [] : [],
            chars: typeof nextRevise === "object" ? nextRevise.chars || {} : {},
          };
        } else {
          // No open entry, create one
          hist.push({
            startDate: now,
            endDate: null,
            words: typeof nextRevise === "object" ? nextRevise.words || [] : "all",
            parts: typeof nextRevise === "object" ? nextRevise.parts || [] : [],
            chars: typeof nextRevise === "object" ? nextRevise.chars || {} : {},
          });
        }
      }
      return { ...d, toRevise: nextRevise, reviseHistory: hist, wordsReviseDates: nextWordDates };
    });
  };

  const revise = ld?.toRevise;
  const isActive = !!revise;
  const selWords = revise && typeof revise === "object" ? revise.words || [] : [];
  const selParts = revise && typeof revise === "object" ? revise.parts || [] : [];
  const selChars = revise && typeof revise === "object" ? revise.chars || {} : {};

  const toggleAll = () => saveWithHistory(isActive ? false : true, revise);

  const toggleWord = i => {
    const cur = typeof revise === "object" ? revise : {};
    const prev = cur.words || [];
    const next = prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i];
    const nextParts = cur.parts || [];
    const nextChars = { ...(cur.chars || {}) };
    if (prev.includes(i)) delete nextChars[i];
    const nextRevise =
      next.length === 0 && nextParts.length === 0
        ? false
        : { ...cur, words: next, chars: nextChars };
    saveWithHistory(nextRevise, revise);
    return prev.includes(i); // true if word WAS selected (i.e. we just removed it)
  };

  const toggleChar = (wi, ci) => {
    const cur = typeof revise === "object" ? revise : {};
    const prev = (cur.chars || {})[wi] || [];
    const next = prev.includes(ci) ? prev.filter(x => x !== ci) : [...prev, ci];
    const newChars = { ...(cur.chars || {}), [wi]: next };
    if (next.length === 0) delete newChars[wi];
    const prevWords = cur.words || [];
    let newWords = prevWords;
    if (next.length > 0 && !prevWords.includes(wi)) newWords = [...prevWords, wi];
    if (next.length === 0 && prevWords.includes(wi))
      newWords = prevWords.filter(x => x !== wi);
    const nextParts = cur.parts || [];
    const isEmpty =
      newWords.length === 0 && nextParts.length === 0 && Object.keys(newChars).length === 0;
    saveWithHistory(isEmpty ? false : { ...cur, words: newWords, chars: newChars }, revise);
  };

  const togglePart = pid => {
    const cur = typeof revise === "object" ? revise : {};
    const prev = cur.parts || [];
    const next = prev.includes(pid) ? prev.filter(x => x !== pid) : [...prev, pid];
    const nextWords = cur.words || [];
    const nextRevise =
      next.length === 0 && nextWords.length === 0 ? false : { ...cur, parts: next };
    saveWithHistory(nextRevise, revise);
  };

  return {
    revise,
    isActive,
    selWords,
    selParts,
    selChars,
    toggleAll,
    toggleWord,
    toggleChar,
    togglePart,
  };
}


/**
 * Removes one word from an active revision selection.
 *
 * When an entire ayat is marked (toRevise === true), the selection is first
 * expanded to its word indices so that removing one word leaves every other
 * word selected. Existing per-word dates are retained; legacy "all" dates are
 * copied to the surviving words before the shared date is removed.
 */
export function removeWordFromRevision(
  learnEntry = {},
  wordIndex,
  wordCount = 0,
  now = new Date().toISOString()
) {
  const current = learnEntry?.toRevise;
  const index = Number(wordIndex);
  if (!current || !Number.isInteger(index) || index < 0) return learnEntry;

  const wasAll = current === true;
  const safeWordCount = Math.max(0, Math.floor(Number(wordCount) || 0));
  const currentWords = wasAll
    ? Array.from({ length: safeWordCount }, (_, i) => i)
    : (Array.isArray(current.words) ? current.words.map(Number).filter(Number.isInteger) : []);
  const currentParts = wasAll
    ? []
    : (Array.isArray(current.parts) ? [...current.parts] : []);
  const currentChars = wasAll ? {} : { ...(current.chars || {}) };
  const hasWord = currentWords.includes(index);
  const hasChars = Object.prototype.hasOwnProperty.call(currentChars, index)
    || Object.prototype.hasOwnProperty.call(currentChars, String(index));

  if (!hasWord && !hasChars) return learnEntry;

  const nextWords = currentWords.filter((word) => word !== index);
  const nextChars = { ...currentChars };
  delete nextChars[index];
  delete nextChars[String(index)];
  const hasRemainingChars = Object.values(nextChars).some(
    (letters) => Array.isArray(letters) && letters.length > 0
  );
  const remainsActive = nextWords.length > 0 || currentParts.length > 0 || hasRemainingChars;
  const nextRevise = remainsActive
    ? {
        ...(wasAll ? {} : current),
        words: nextWords,
        parts: currentParts,
        chars: nextChars,
      }
    : false;

  const history = Array.isArray(learnEntry.reviseHistory)
    ? [...learnEntry.reviseHistory]
    : [];
  let openSessionIndex = -1;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (!history[i]?.endDate) {
      openSessionIndex = i;
      break;
    }
  }
  const openSession = openSessionIndex >= 0 ? history[openSessionIndex] : null;

  const wordDates = { ...(learnEntry.wordsReviseDates || {}) };
  if (wasAll) {
    const fallbackDate = wordDates.all
      || openSession?.startDate
      || learnEntry.lastRevisedAt
      || learnEntry.firstRevisedAt
      || now;
    currentWords.forEach((word) => {
      if (word !== index && !wordDates[word]) wordDates[word] = fallbackDate;
    });
    delete wordDates.all;
  }
  delete wordDates[index];
  delete wordDates[String(index)];

  if (openSessionIndex >= 0) {
    if (remainsActive) {
      history[openSessionIndex] = {
        ...history[openSessionIndex],
        words: nextWords,
        parts: currentParts,
        chars: nextChars,
      };
    } else {
      history[openSessionIndex] = {
        ...history[openSessionIndex],
        endDate: now,
      };
    }
  } else if (remainsActive) {
    history.push({
      startDate: now,
      endDate: null,
      words: nextWords,
      parts: currentParts,
      chars: nextChars,
    });
  }

  return {
    ...learnEntry,
    toRevise: nextRevise,
    reviseHistory: history,
    wordsReviseDates: wordDates,
  };
}
