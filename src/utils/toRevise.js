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



const normalizeWordIndices = (values = []) =>
  [...new Set((Array.isArray(values) ? values : [])
    .map(Number)
    .filter((index) => Number.isInteger(index) && index >= 0))];

export function getRevisionWordIndices(revise, learnEntry = {}, wordCount = 0) {
  if (revise === true) {
    return Array.from({ length: Math.max(0, Math.floor(Number(wordCount) || 0)) }, (_, i) => i);
  }
  if (!revise || typeof revise !== "object") return [];

  const indices = new Set(normalizeWordIndices(revise.words));
  Object.keys(revise.chars || {}).forEach((key) => {
    const index = Number(key);
    if (Number.isInteger(index) && index >= 0) indices.add(index);
  });

  const selectedPartIds = Array.isArray(revise.parts) ? revise.parts : [];
  if (selectedPartIds.length > 0) {
    (learnEntry.parts || []).forEach((part) => {
      if (selectedPartIds.some((id) => String(id) === String(part?.id))) {
        normalizeWordIndices(part?.wordIndices).forEach((index) => indices.add(index));
      }
    });
  }

  return [...indices].sort((a, b) => a - b);
}

const getWordEventState = (events, wordIndex) => {
  const relevant = events
    .filter((event) => Number(event.wordIndex) === wordIndex && event.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let active = false;
  let cycle = 0;
  relevant.forEach((event) => {
    if (event.action === "added") {
      if (!active) cycle = Math.max(cycle + 1, Number(event.cycle) || 0);
      active = true;
    } else if (event.action === "removed") {
      active = false;
      cycle = Math.max(cycle, Number(event.cycle) || cycle);
    }
  });
  return { active, cycle };
};

/**
 * Returns the append-only per-word audit log. Older session records are
 * projected into legacy events when possible, without modifying their source.
 */
export function getWordRevisionHistory(learnEntry = {}, wordCount = 0) {
  const events = Array.isArray(learnEntry.wordRevisionHistory)
    ? learnEntry.wordRevisionHistory.map((event) => ({ ...event }))
    : [];
  const seen = new Set(events.map((event) =>
    String(Number(event.wordIndex)) + "|" + event.action + "|" + event.date
  ));

  const hasRealEventInSession = (wordIndex, action, session) => {
    const startMs = Date.parse(session.startDate);
    const endMs = session.endDate ? Date.parse(session.endDate) : Infinity;
    return events.some((event) => {
      if (event.legacy) return false;
      if (Number(event.wordIndex) !== wordIndex || event.action !== action) return false;
      const eventMs = Date.parse(event.date);
      if (Number.isNaN(eventMs) || Number.isNaN(startMs)) return false;
      return eventMs >= startMs && eventMs <= (Number.isNaN(endMs) ? Infinity : endMs);
    });
  };

  const appendLegacy = (event) => {
    const signature = String(Number(event.wordIndex)) + "|" + event.action + "|" + event.date;
    if (seen.has(signature)) return;
    seen.add(signature);
    events.push({ ...event, legacy: true, source: event.source || "legacy-session" });
  };

  const sessions = Array.isArray(learnEntry.reviseHistory) ? learnEntry.reviseHistory : [];
  sessions.forEach((session, sessionIndex) => {
    if (!session?.startDate) return;
    const selected = new Set();
    if (session.words === "all") {
      Array.from({ length: Math.max(0, Math.floor(Number(wordCount) || 0)) }, (_, i) => selected.add(i));
    } else {
      normalizeWordIndices(session.words).forEach((index) => selected.add(index));
    }
    Object.keys(session.chars || {}).forEach((key) => {
      const index = Number(key);
      if (Number.isInteger(index) && index >= 0) selected.add(index);
    });
    (Array.isArray(session.parts) ? session.parts : []).forEach((partId) => {
      (learnEntry.parts || []).forEach((part) => {
        if (String(part?.id) === String(partId)) {
          normalizeWordIndices(part?.wordIndices).forEach((index) => selected.add(index));
        }
      });
    });

    [...selected].sort((a, b) => a - b).forEach((wordIndex) => {
      if (!hasRealEventInSession(wordIndex, "added", session)) {
        appendLegacy({
          id: "legacy-" + sessionIndex + "-" + wordIndex + "-" + session.startDate + "-added",
          wordIndex,
          action: "added",
          date: session.startDate,
          cycle: 1,
          source: "legacy-session",
        });
      }
      if (session.endDate && !hasRealEventInSession(wordIndex, "removed", session)) {
        appendLegacy({
          id: "legacy-" + sessionIndex + "-" + wordIndex + "-" + session.endDate + "-removed",
          wordIndex,
          action: "removed",
          date: session.endDate,
          cycle: 1,
          source: "legacy-session",
        });
      }
    });
  });

  // Preserve a baseline for words currently active in older records that did
  // not contain a usable session entry.
  const activeIndices = getRevisionWordIndices(learnEntry.toRevise, learnEntry, wordCount);
  const openSession = [...sessions].reverse().find((session) => !session?.endDate);
  activeIndices.forEach((wordIndex) => {
    if (getWordEventState(events, wordIndex).active) return;
    const date = learnEntry.wordsReviseDates?.[wordIndex]
      || learnEntry.wordsReviseDates?.[String(wordIndex)]
      || learnEntry.wordsReviseDates?.all
      || openSession?.startDate
      || learnEntry.lastRevisedAt
      || learnEntry.firstRevisedAt
      || learnEntry.updatedAt
      || learnEntry.createdAt
      || "1970-01-01T00:00:00.000Z";
    appendLegacy({
      id: "legacy-current-" + wordIndex + "-" + date + "-added",
      wordIndex,
      action: "added",
      date,
      cycle: Math.max(1, getWordEventState(events, wordIndex).cycle + 1),
      source: "legacy-current-state",
    });
  });

  return events.sort((a, b) =>
    String(a.date || "").localeCompare(String(b.date || ""))
    || Number(a.wordIndex) - Number(b.wordIndex)
  );
}

/**
 * Appends only the word-level transitions between two revision selections.
 * Existing events are never edited or deleted.
 */
export function appendWordRevisionEvents({
  learnEntry = {},
  previousRevise,
  nextRevise,
  wordCount = 0,
  now = new Date().toISOString(),
}) {
  const history = getWordRevisionHistory(learnEntry, wordCount);
  const previous = new Set(getRevisionWordIndices(previousRevise, learnEntry, wordCount));
  const next = new Set(getRevisionWordIndices(nextRevise, learnEntry, wordCount));

  const append = (wordIndex, action) => {
    const state = getWordEventState(history, wordIndex);
    const cycle = action === "added" ? state.cycle + 1 : Math.max(1, state.cycle);
    history.push({
      id: "word-" + wordIndex + "-" + action + "-" + now + "-" + history.length + "-" + Math.random().toString(36).slice(2, 10),
      wordIndex,
      action,
      date: now,
      cycle,
      source: "app",
    });
  };

  next.forEach((wordIndex) => {
    if (!previous.has(wordIndex)) append(wordIndex, "added");
  });
  previous.forEach((wordIndex) => {
    if (!next.has(wordIndex)) append(wordIndex, "removed");
  });

  return history;
}

export function useToRevise(ld, surahNum, ayatNum, setLData, wordCount = 0) {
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
      const wordRevisionHistory = appendWordRevisionEvents({
        learnEntry: { ...d, toRevise: prevRevise },
        previousRevise: prevRevise,
        nextRevise,
        wordCount,
        now,
      });
      return {
        ...d,
        toRevise: nextRevise,
        reviseHistory: hist,
        wordsReviseDates: nextWordDates,
        wordRevisionHistory,
      };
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

  const wordRevisionHistory = appendWordRevisionEvents({
    learnEntry,
    previousRevise: current,
    nextRevise,
    wordCount: safeWordCount,
    now,
  });

  return {
    ...learnEntry,
    toRevise: nextRevise,
    reviseHistory: history,
    wordsReviseDates: wordDates,
    wordRevisionHistory,
  };
}

/**
 * Toggles a single word index inside learnEntry.toRevise while preserving
 * per-word dates, reviseHistory sessions, and append-only wordRevisionHistory.
 */
export function toggleWordInRevision(
  learnEntry = {},
  wordIndex,
  wordCount = 0,
  now = new Date().toISOString()
) {
  const index = Number(wordIndex);
  const safeWordCount = Math.max(0, Math.floor(Number(wordCount) || 0));
  if (!Number.isInteger(index) || index < 0 || (safeWordCount > 0 && index >= safeWordCount)) {
    return learnEntry;
  }

  const prevRevise = learnEntry?.toRevise;
  const activeIndices = getRevisionWordIndices(prevRevise, learnEntry, safeWordCount);
  if (activeIndices.includes(index)) {
    return removeWordFromRevision(learnEntry, index, safeWordCount, now);
  }

  const base = prevRevise && typeof prevRevise === "object" ? prevRevise : {};
  const prevWords = Array.isArray(base.words) ? base.words.map(Number).filter(Number.isInteger) : [];
  const nextWords = [...new Set([...prevWords, index])].sort((a, b) => a - b);
  const nextRevise = {
    ...base,
    words: nextWords,
    parts: Array.isArray(base.parts) ? [...base.parts] : [],
    chars: base.chars && typeof base.chars === "object" ? { ...base.chars } : {},
  };

  const history = Array.isArray(learnEntry.reviseHistory) ? [...learnEntry.reviseHistory] : [];
  let openSessionIndex = -1;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (!history[i]?.endDate) {
      openSessionIndex = i;
      break;
    }
  }
  const openSession = openSessionIndex >= 0 ? history[openSessionIndex] : null;
  if (openSessionIndex >= 0) {
    history[openSessionIndex] = {
      ...history[openSessionIndex],
      words: nextWords,
      parts: nextRevise.parts,
      chars: nextRevise.chars,
    };
  } else {
    history.push({
      startDate: now,
      endDate: null,
      words: nextWords,
      parts: nextRevise.parts,
      chars: nextRevise.chars,
    });
  }

  const nextWordDates = preserveSelectedWordReviseDates({
    previousRevise: prevRevise,
    nextRevise,
    dates: { ...(learnEntry.wordsReviseDates || {}) },
    sessionStartDate: openSession?.startDate,
    fallbackDate: learnEntry.lastRevisedAt || learnEntry.firstRevisedAt,
    now,
  });

  const wordRevisionHistory = appendWordRevisionEvents({
    learnEntry,
    previousRevise: prevRevise,
    nextRevise,
    wordCount: safeWordCount,
    now,
  });

  return {
    ...learnEntry,
    toRevise: nextRevise,
    reviseHistory: history,
    wordsReviseDates: nextWordDates,
    wordRevisionHistory,
  };
}
