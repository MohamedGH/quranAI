import { splitArabicWords } from "./arabicUtils.js";
import { normalizeArabic } from "./recitationDiff.js";

/**
 * Ayat Memorisation Steps Definition
 * Step 1: Topic of ayat (Thème / Sujet / Sens)
 * Step 2: Number of ayat (Numéro du verset)
 * Step 3: First word of ayat (Premier mot)
 * Step 4: Last word of ayat (Dernier mot / Rime / Fasilah)
 * Step 5: Specific words (Mots spécifiques, marqués ou inconnus)
 * Step 6: Metrics of ayat (Métriques: Page, Juz, Hizb, Nombre de mots)
 * Step 7: Learn all words of an ayat (Apprentissage et maîtrise de tous les mots)
 */

export const MEMORISATION_STEPS = [
  {
    id: "topic",
    stepNumber: 1,
    title: "Thème de l'ayat",
    shortLabel: "Thème",
    icon: "📌",
    description: "Comprendre et mémoriser le sujet principal ou le sens général du verset.",
    quizLabel: "Quizz Thème & Sens",
  },
  {
    id: "number",
    stepNumber: 2,
    title: "Numéro de l'ayat",
    shortLabel: "Numéro",
    icon: "🔢",
    description: "Identifier et situer précisément le numéro du verset dans sa sourate.",
    quizLabel: "Quizz Numéro de verset",
  },
  {
    id: "firstWord",
    stepNumber: 3,
    title: "Premier mot",
    shortLabel: "1er Mot",
    icon: "🏁",
    description: "Mémoriser le premier mot (ou phrase d'ouverture) de l'ayat pour déclencher la récitation.",
    quizLabel: "Quizz Premier mot",
  },
  {
    id: "lastWord",
    stepNumber: 4,
    title: "Dernier mot",
    shortLabel: "Dernier Mot",
    icon: "🎯",
    description: "Mémoriser la fin de l'ayat (la rime coranique / fassilah) pour enchaîner fluidement.",
    quizLabel: "Quizz Dernier mot",
  },
  {
    id: "specificWords",
    stepNumber: 5,
    title: "Mots spécifiques",
    shortLabel: "Mots Clés",
    icon: "🏷",
    description: "Maîtriser les mots marqués, le vocabulaire difficile ou les mots méconnus.",
    quizLabel: "Quizz Mots spécifiques",
  },
  {
    id: "metrics",
    stepNumber: 6,
    title: "Métriques de l'ayat",
    shortLabel: "Métriques",
    icon: "📊",
    description: "Situer l'ayat dans le Mushaf : numéro de page, Juz, Hizb et longueur en mots.",
    quizLabel: "Quizz Métriques & Page",
  },
  {
    id: "allWords",
    stepNumber: 7,
    title: "Tous les mots de l'ayat",
    shortLabel: "Tous les Mots",
    icon: "🔤",
    description: "Objectif ultime : mémoriser et enchaîner chaque mot de l'ayat avec exactitude.",
    quizLabel: "Quizz Maîtrise mot à mot",
  },
];

/**
 * Standard topics list used for distractors or default subject categorization
 */
export const THEMATIC_CATEGORIES = [
  "Louange, Tawhid et attributs d'Allah",
  "Prière, invocation et demande de guidance",
  "Récits des prophètes et peuples anciens",
  "Prescriptions, lois et moralité",
  "Signes dans l'univers et la création",
  "Rappel du Jour dernier, Paradis et Enfer",
  "Patience, confiance en Allah et endurance",
  "Combat spirituel, sincérité et foi",
];

/**
 * Extracts and cleans words from Arabic verse text
 */
export function getCleanVerseWords(text) {
  if (!text) return [];
  return splitArabicWords(text).filter(w => Boolean(w && w.trim()));
}

/**
 * Normalizes word indexes against the current verse length.
 * Invalid, duplicated and out-of-range values are discarded.
 */
function normalizeLearnedWordIndices(indices, totalWords) {
  if (!Array.isArray(indices)) return [];
  const count = Math.max(0, Math.floor(Number(totalWords) || 0));
  return [...new Set(indices
    .map(Number)
    .filter(index => Number.isInteger(index) && index >= 0 && (count === 0 || index < count)))]
    .sort((a, b) => a - b);
}

/**
 * Keeps older records compatible: a legacy learned=true record without
 * word-level tracking is treated as fully learned until the new workflow edits it.
 */
function getInitialLearnedWordIndices(ld, totalWords) {
  const stored = ld?.memorisationState?.learnedWordIndices;
  if (Array.isArray(stored)) return normalizeLearnedWordIndices(stored, totalWords);
  if (ld?.learned === true && totalWords > 0) {
    return Array.from({ length: totalWords }, (_, index) => index);
  }
  return [];
}

/**
 * Migration fallback for records created before verifiedWordIndices existed.
 * New records always store this array, including an empty array, so manual
 * self-assessment can never be mistaken for a successful recall test.
 */
function getInitialVerifiedWordIndices(ld, totalWords) {
  const memState = ld?.memorisationState || {};
  if (Array.isArray(memState.verifiedWordIndices)) {
    return normalizeLearnedWordIndices(memState.verifiedWordIndices, totalWords);
  }

  const learnedWordIndices = getInitialLearnedWordIndices(ld, totalWords);
  const oldAllWords = memState.stepProgress?.allWords || {};
  const legacyLearned = ld?.learned === true && !Array.isArray(memState.learnedWordIndices);
  if (
    totalWords > 0 &&
    learnedWordIndices.length === totalWords &&
    (oldAllWords.mastered === true || legacyLearned)
  ) {
    return learnedWordIndices;
  }
  return [];
}

function getStepCompletionFlags(ld, totalWords, verifiedWordIndices) {
  const stepProgress = ld?.memorisationState?.stepProgress || {};
  const topic = stepProgress.topic || {};
  const number = stepProgress.number || {};
  const firstWord = stepProgress.firstWord || {};
  const lastWord = stepProgress.lastWord || {};
  const specificWords = stepProgress.specificWords || {};
  const metrics = stepProgress.metrics || {};
  const currentSubject = ld?.subject?.trim() || null;
  const topicValidatedForCurrentSubject =
    topic.validationSource === "quiz" &&
    (topic.validatedSubject || null) === currentSubject;
  const hasSubject = Boolean(currentSubject);
  return {
    topic: Boolean(
      topicValidatedForCurrentSubject &&
      (topic.mastered || Number(topic.score) >= 80)
    ),
    number: Boolean(number.mastered || Number(number.score) >= 80),
    firstWord: Boolean(firstWord.mastered || Number(firstWord.score) >= 80),
    lastWord: Boolean(lastWord.mastered || Number(lastWord.score) >= 80),
    specificWords: Boolean(
      specificWords.mastered ||
      Number(specificWords.score) >= 80
    ),
    metrics: Boolean(metrics.mastered || Number(metrics.score) >= 80),
    allWords: totalWords > 0 && verifiedWordIndices.length === totalWords,
  };
}

function updateLearnedFlagFromWorkflow(ld, totalWords, memorisationState) {
  const count = Math.max(0, Math.floor(Number(totalWords) || 0));
  const learnedWordIndices = normalizeLearnedWordIndices(
    memorisationState.learnedWordIndices,
    count
  );
  const verifiedWordIndices = normalizeLearnedWordIndices(
    Array.isArray(memorisationState.verifiedWordIndices)
      ? memorisationState.verifiedWordIndices
      : getInitialVerifiedWordIndices({ ...ld, memorisationState }, count),
    count
  );
  const nextMemorisationState = {
    ...memorisationState,
    ...(count > 0 ? { totalWords: count } : {}),
    learnedWordIndices,
    verifiedWordIndices,
  };
  const nextLd = { ...ld, memorisationState: nextMemorisationState };
  const completion = getStepCompletionFlags(nextLd, count, verifiedWordIndices);
  const fullyMastered = MEMORISATION_STEPS.every(step => completion[step.id]);
  return { ...nextLd, learned: fullyMastered };
}

/**
 * Computes the complete memorisation state of an ayat.
 *
 * Step 7 is validated by active recall, not by manually checking words.
 * A previous 90% score or a self-assessment cannot bypass verification.
 */
export function computeAyatMemorisationState(ld = {}, ayat = {}, surahInfo = {}, words = null) {
  const verseText = ayat?.text || "";
  const verseWords = words || getCleanVerseWords(verseText);
  const totalWords = verseWords.length;
  const memState = ld?.memorisationState || {};
  const stepProgress = memState.stepProgress || {};
  const learnedWordIndices = getInitialLearnedWordIndices(ld, totalWords);
  const verifiedWordIndices = getInitialVerifiedWordIndices(ld, totalWords);
  const percentWordsLearned = totalWords > 0
    ? Math.min(100, Math.round((learnedWordIndices.length / totalWords) * 100))
    : 0;
  const percentWordsVerified = totalWords > 0
    ? Math.min(100, Math.round((verifiedWordIndices.length / totalWords) * 100))
    : 0;
  const completion = getStepCompletionFlags(ld, totalWords, verifiedWordIndices);

  const topicData = stepProgress.topic || {};
  const numberData = stepProgress.number || {};
  const firstWordData = stepProgress.firstWord || {};
  const lastWordData = stepProgress.lastWord || {};
  const specificWordsData = stepProgress.specificWords || {};
  const metricsData = stepProgress.metrics || {};
  const allWordsData = stepProgress.allWords || {};

  const stepsStatus = {
    topic: {
      ...MEMORISATION_STEPS[0],
      isCompleted: completion.topic,
      score: completion.topic
        ? (topicData.score ?? 100)
        : topicData.validationSource === "quiz"
        ? (topicData.score ?? 0)
        : ld?.subject ? 70 : 0,
      attempts: topicData.attempts || 0,
      lastTestedAt: topicData.lastTestedAt || null,
      customSubject: ld?.subject || null,
      summary: ld?.subject ? `Sujet : ${ld.subject}` : "Thème général à valider",
    },
    number: {
      ...MEMORISATION_STEPS[1],
      isCompleted: completion.number,
      score: numberData.score ?? (completion.number ? 100 : 0),
      attempts: numberData.attempts || 0,
      lastTestedAt: numberData.lastTestedAt || null,
      ayatNum: ayat?.numberInSurah,
      totalAyahs: surahInfo?.numberOfAyahs || 0,
      summary: `Verset ${ayat?.numberInSurah || 1} sur ${surahInfo?.numberOfAyahs || 0}`,
    },
    firstWord: {
      ...MEMORISATION_STEPS[2],
      isCompleted: completion.firstWord,
      score: firstWordData.score ?? (completion.firstWord ? 100 : 0),
      attempts: firstWordData.attempts || 0,
      lastTestedAt: firstWordData.lastTestedAt || null,
      firstWord: verseWords[0] || "",
      summary: verseWords[0] ? `Début : « ${verseWords[0]} »` : "Premier mot",
    },
    lastWord: {
      ...MEMORISATION_STEPS[3],
      isCompleted: completion.lastWord,
      score: lastWordData.score ?? (completion.lastWord ? 100 : 0),
      attempts: lastWordData.attempts || 0,
      lastTestedAt: lastWordData.lastTestedAt || null,
      lastWord: verseWords[verseWords.length - 1] || "",
      summary: verseWords.length ? `Fin : « ${verseWords[verseWords.length - 1]} »` : "Dernier mot",
    },
    specificWords: {
      ...MEMORISATION_STEPS[4],
      isCompleted: completion.specificWords,
      score: specificWordsData.score ?? (completion.specificWords ? 100 : 0),
      attempts: specificWordsData.attempts || 0,
      lastTestedAt: specificWordsData.lastTestedAt || null,
      unknownCount: (ld?.unknownWords || []).length,
      hasHighlight: Boolean(ld?.highlight),
      summary: (ld?.unknownWords || []).length > 0
        ? `${ld.unknownWords.length} mot(s) inconnu(s) ciblé(s)`
        : ld?.highlight
        ? `Mot clé : ${ld.highlight}`
        : "Mots cibles et vocabulaire",
    },
    metrics: {
      ...MEMORISATION_STEPS[5],
      isCompleted: completion.metrics,
      score: metricsData.score ?? (completion.metrics ? 100 : 0),
      attempts: metricsData.attempts || 0,
      lastTestedAt: metricsData.lastTestedAt || null,
      page: ayat?.page || null,
      juz: ayat?.juz || null,
      wordsCount: totalWords,
      summary: `Page ${ayat?.page ?? "—"} · Juz ${ayat?.juz ?? "—"} · ${totalWords} mots`,
    },
    allWords: {
      ...MEMORISATION_STEPS[6],
      isCompleted: completion.allWords,
      score: percentWordsVerified,
      attempts: allWordsData.attempts || 0,
      lastTestedAt: allWordsData.lastTestedAt || null,
      learnedCount: learnedWordIndices.length,
      verifiedCount: verifiedWordIndices.length,
      totalWords,
      percentLearned: percentWordsLearned,
      percentVerified: percentWordsVerified,
      summary: `${learnedWordIndices.length}/${totalWords} mots connus · ${verifiedWordIndices.length}/${totalWords} vérifiés`,
    },
  };

  const completedCount = Object.values(stepsStatus).filter(step => step.isCompleted).length;
  return {
    stepsStatus,
    completedCount,
    totalSteps: MEMORISATION_STEPS.length,
    overallPercentage: Math.round((completedCount / MEMORISATION_STEPS.length) * 100),
    overallLevel: completedCount,
    learnedWordIndices,
    verifiedWordIndices,
    totalWords,
    isFullyMastered: completedCount === MEMORISATION_STEPS.length,
    updatedAt: memState.updatedAt || null,
  };
}

/**
 * Updates learnData with step test results immutably.
 * Steps 1-6 accept a successful quiz; step 7 requires every verse word verified.
 */
export function recordStepQuizResult(currentLd = {}, stepId, passed, score = 100, details = {}) {
  if (!MEMORISATION_STEPS.some(step => step.id === stepId)) return currentLd;

  const prevMemState = currentLd.memorisationState || {};
  const prevStepProgress = prevMemState.stepProgress || {};
  const prevStep = prevStepProgress[stepId] || {};
  const totalWords = Math.max(
    0,
    Math.floor(Number(details.totalWords || prevMemState.totalWords) || 0)
  );
  const safeScore = Number.isFinite(Number(score))
    ? Math.max(0, Math.min(100, Number(score)))
    : 0;
  const learnedWordIndices = Array.isArray(details.learnedWordIndices)
    ? normalizeLearnedWordIndices(details.learnedWordIndices, totalWords)
    : getInitialLearnedWordIndices(currentLd, totalWords);
  let verifiedWordIndices = Array.isArray(details.verifiedWordIndices)
    ? normalizeLearnedWordIndices(details.verifiedWordIndices, totalWords)
    : getInitialVerifiedWordIndices(currentLd, totalWords);

  // The full reconstruction quiz validates all words at once. A successful
  // 100% result may also be used by other all-word quiz entry points.
  if (
    stepId === "allWords" &&
    Boolean(passed) &&
    safeScore >= 100 &&
    totalWords > 0 &&
    learnedWordIndices.length === totalWords &&
    !Array.isArray(details.verifiedWordIndices)
  ) {
    verifiedWordIndices = learnedWordIndices;
  }

  const attempts = (prevStep.attempts || 0) + 1;
  const mastered = stepId === "allWords"
    ? totalWords > 0 && verifiedWordIndices.length === totalWords
    : Boolean(passed || safeScore >= 80);

  const stepDetails = { ...details };
  delete stepDetails.totalWords;
  delete stepDetails.learnedWordIndices;
  delete stepDetails.verifiedWordIndices;
  if (stepId === "topic") {
    stepDetails.validationSource = "quiz";
    stepDetails.validatedSubject = currentLd?.subject?.trim() || null;
  }
  const stepScore = stepId === "allWords"
    ? (totalWords > 0 ? Math.round((verifiedWordIndices.length / totalWords) * 100) : 0)
    : safeScore;
  const bestScore = Math.max(Number(prevStep.bestScore ?? prevStep.score) || 0, stepScore);
  const successStreak = mastered
    ? (prevStep.successStreak || 0) + 1
    : 0;

  const updatedStepProgress = {
    ...prevStepProgress,
    [stepId]: {
      ...prevStep,
      ...stepDetails,
      mastered,
      score: stepScore,
      bestScore,
      successStreak,
      attempts,
      lastScore: stepScore,
      lastPassed: Boolean(passed) && mastered,
      lastTestedAt: new Date().toISOString(),
    },
  };

  const updatedMemState = {
    ...prevMemState,
    ...(totalWords > 0 ? { totalWords } : {}),
    stepProgress: updatedStepProgress,
    learnedWordIndices,
    verifiedWordIndices,
    updatedAt: new Date().toISOString(),
  };

  const updatedLd = { ...currentLd, memorisationState: updatedMemState };
  if (details.customSubject !== undefined) {
    updatedLd.subject = details.customSubject;
  }
  return updateLearnedFlagFromWorkflow(updatedLd, totalWords, updatedMemState);
}

/**
 * Saves a custom subject without treating the act of typing as a successful test.
 * Changing the subject invalidates the previous topic validation.
 */
export function saveAyatSubject(currentLd = {}, subject = "", totalWords = 0) {
  const normalizedSubject = String(subject || "").trim() || null;
  const previousSubject = currentLd?.subject || null;
  const prevMemState = currentLd.memorisationState || {};
  const total = Math.max(0, Math.floor(Number(totalWords || prevMemState.totalWords) || 0));
  const learnedWordIndices = getInitialLearnedWordIndices(currentLd, total);
  const verifiedWordIndices = getInitialVerifiedWordIndices(currentLd, total);
  const previousTopic = prevMemState.stepProgress?.topic || {};
  // Saving a note is not a comprehension test, even when the text is unchanged.
  const topic = {
    ...previousTopic,
    mastered: false,
    score: 0,
    bestScore: 0,
    successStreak: 0,
    lastScore: null,
    lastPassed: false,
    lastTestedAt: null,
    validationSource: null,
    validatedSubject: null,
    subjectSnapshot: normalizedSubject,
  };
  const nextMemState = {
    ...prevMemState,
    ...(total > 0 ? { totalWords: total } : {}),
    learnedWordIndices,
    verifiedWordIndices,
    stepProgress: {
      ...(prevMemState.stepProgress || {}),
      topic,
    },
    updatedAt: new Date().toISOString(),
  };
  return updateLearnedFlagFromWorkflow(
    { ...currentLd, subject: normalizedSubject, memorisationState: nextMemState },
    total,
    nextMemState
  );
}

/**
 * Toggles a word's self-assessed knowledge state. Unchecking a word also
 * invalidates its previous verification.
 */
export function toggleWordLearnedStatus(currentLd = {}, wordIndex, totalWords = 1) {
  const count = Math.max(0, Math.floor(Number(totalWords) || 0));
  if (!Number.isInteger(wordIndex) || wordIndex < 0 || wordIndex >= count) return currentLd;

  const prevMemState = currentLd.memorisationState || {};
  const learnedSet = new Set(getInitialLearnedWordIndices(currentLd, count));
  const verifiedSet = new Set(getInitialVerifiedWordIndices(currentLd, count));

  if (learnedSet.has(wordIndex)) {
    learnedSet.delete(wordIndex);
    verifiedSet.delete(wordIndex);
  } else {
    learnedSet.add(wordIndex);
  }

  const learnedWordIndices = [...learnedSet].sort((a, b) => a - b);
  const verifiedWordIndices = [...verifiedSet].sort((a, b) => a - b);
  const verifiedScore = count > 0
    ? Math.round((verifiedWordIndices.length / count) * 100)
    : 0;
  const now = new Date().toISOString();
  const nextMemState = {
    ...prevMemState,
    totalWords: count,
    learnedWordIndices,
    verifiedWordIndices,
    stepProgress: {
      ...(prevMemState.stepProgress || {}),
      allWords: {
        ...(prevMemState.stepProgress?.allWords || {}),
        mastered: count > 0 && verifiedWordIndices.length === count,
        score: verifiedScore,
      },
    },
    updatedAt: now,
  };
  return updateLearnedFlagFromWorkflow(currentLd, count, nextMemState);
}

/**
 * Marks all words as self-assessed or resets the word list.
 * Self-assessment alone does not complete the verification step.
 */
export function setAllWordsLearned(currentLd = {}, totalWords, shouldLearnAll = true) {
  const count = Math.max(0, Math.floor(Number(totalWords) || 0));
  if (count === 0) return currentLd;

  const prevMemState = currentLd.memorisationState || {};
  const learnedWordIndices = shouldLearnAll
    ? Array.from({ length: count }, (_, index) => index)
    : [];
  const verifiedWordIndices = shouldLearnAll
    ? getInitialVerifiedWordIndices(currentLd, count)
    : [];
  const verifiedScore = Math.round((verifiedWordIndices.length / count) * 100);
  const now = new Date().toISOString();
  const nextMemState = {
    ...prevMemState,
    totalWords: count,
    learnedWordIndices,
    verifiedWordIndices,
    stepProgress: {
      ...(prevMemState.stepProgress || {}),
      allWords: {
        ...(prevMemState.stepProgress?.allWords || {}),
        mastered: verifiedWordIndices.length === count,
        score: verifiedScore,
      },
    },
    updatedAt: now,
  };
  return updateLearnedFlagFromWorkflow(currentLd, count, nextMemState);
}

/**
 * Records a correct unaided word-recall answer. Repeated correct answers are
 * retained as attempts, while the verified word set stays unique.
 */
export function markWordVerified(currentLd = {}, wordIndex, totalWords = 1) {
  const count = Math.max(0, Math.floor(Number(totalWords) || 0));
  if (!Number.isInteger(wordIndex) || wordIndex < 0 || wordIndex >= count) return currentLd;

  const prevMemState = currentLd.memorisationState || {};
  const learnedSet = new Set(getInitialLearnedWordIndices(currentLd, count));
  const verifiedSet = new Set(getInitialVerifiedWordIndices(currentLd, count));
  learnedSet.add(wordIndex);
  verifiedSet.add(wordIndex);

  const learnedWordIndices = [...learnedSet].sort((a, b) => a - b);
  const verifiedWordIndices = [...verifiedSet].sort((a, b) => a - b);
  const verifiedScore = Math.round((verifiedWordIndices.length / count) * 100);
  const now = new Date().toISOString();
  const previousAllWords = prevMemState.stepProgress?.allWords || {};
  const nextMemState = {
    ...prevMemState,
    totalWords: count,
    learnedWordIndices,
    verifiedWordIndices,
    stepProgress: {
      ...(prevMemState.stepProgress || {}),
      allWords: {
        ...previousAllWords,
        mastered: verifiedWordIndices.length === count,
        score: verifiedScore,
        attempts: (previousAllWords.attempts || 0) + 1,
        lastScore: verifiedScore,
        lastPassed: true,
        lastTestedAt: now,
      },
    },
    updatedAt: now,
  };
  return updateLearnedFlagFromWorkflow(currentLd, count, nextMemState);
}

// ─────────────────────────────────────────────────────────────────────────────
// QUIZ GENERATORS FOR EACH STEP
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Quiz 1: Topic / Thème of Ayat
 */
export function generateTopicQuiz(ayat, surah, ld = {}, translation = "") {
  const subject = ld?.subject?.trim();
  const correctTopic = subject || (
    translation
      ? translation.length > 90 ? translation.slice(0, 85) + "…" : translation
      : `Enseignement spirituel et guidance (Verset ${ayat.numberInSurah})`
  );

  // Distractors
  const pool = THEMATIC_CATEGORIES.filter(c => c.toLowerCase() !== correctTopic.toLowerCase());
  const shuffledPool = [...pool].sort(() => Math.random() - 0.5);
  const distractors = shuffledPool.slice(0, 3);

  const options = [correctTopic, ...distractors].sort(() => Math.random() - 0.5);

  return {
    stepId: "topic",
    title: "Quel est le thème principal de cet ayat ?",
    instruction: "Choisissez l'explication ou le sens qui correspond le mieux au verset :",
    correctOption: correctTopic,
    options,
    verseText: ayat.text,
    ayatNum: ayat.numberInSurah,
    hasCustomSubject: Boolean(subject),
  };
}

/**
 * Quiz 2: Number of Ayat
 */
export function generateNumberQuiz(ayat, surah) {
  const correctNum = ayat.numberInSurah;
  const maxAyahs = surah?.numberOfAyahs || 7;

  const candidateNums = new Set([correctNum]);
  const offsets = [-2, -1, 1, 2, 3, -3, 4, 5];
  for (const off of offsets) {
    const candidate = correctNum + off;
    if (candidate >= 1 && candidate <= maxAyahs && candidate !== correctNum) {
      candidateNums.add(candidate);
    }
    if (candidateNums.size >= 4) break;
  }

  // Fallback if small surah
  let fallback = 1;
  while (candidateNums.size < 4 && fallback <= Math.max(10, maxAyahs)) {
    if (fallback !== correctNum) candidateNums.add(fallback);
    fallback++;
  }

  const options = Array.from(candidateNums)
    .map(n => `Verset ${n}`)
    .sort(() => Math.random() - 0.5);

  return {
    stepId: "number",
    title: `Quel est le numéro de cet ayat dans la sourate ${surah?.englishName || "ciblée"} ?`,
    instruction: "Identifiez le numéro exact du verset affiché :",
    correctOption: `Verset ${correctNum}`,
    options,
    verseText: ayat.text,
    ayatNum: correctNum,
    surahName: surah?.englishName,
    surahArabic: surah?.name,
  };
}

/**
 * Quiz 3: First Word of Ayat
 */
export function generateFirstWordQuiz(ayat, words, otherAyatsTexts = []) {
  const verseWords = words?.length ? words : getCleanVerseWords(ayat.text);
  const firstWord = verseWords[0] || "";

  const distractorsSet = new Set();

  // Pick other words from the same ayat
  for (let i = 1; i < verseWords.length; i++) {
    if (verseWords[i] && normalizeArabic(verseWords[i]) !== normalizeArabic(firstWord)) {
      distractorsSet.add(verseWords[i]);
    }
  }

  // Pick first words from adjacent verses if available
  if (otherAyatsTexts && otherAyatsTexts.length > 0) {
    otherAyatsTexts.forEach(txt => {
      const otherWords = getCleanVerseWords(txt);
      if (otherWords[0] && normalizeArabic(otherWords[0]) !== normalizeArabic(firstWord)) {
        distractorsSet.add(otherWords[0]);
      }
    });
  }

  // Fallback Arabic words if needed
  const genericArabic = ["بِسْمِ", "الْحَمْدُ", "قُلْ", "إِنَّ", "الَّذِينَ", "يَا أَيُّهَا", "وَإِذْ", "اللَّهُ"];
  for (const w of genericArabic) {
    if (distractorsSet.size >= 3) break;
    if (normalizeArabic(w) !== normalizeArabic(firstWord)) {
      distractorsSet.add(w);
    }
  }

  const selectedDistractors = Array.from(distractorsSet)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const options = [firstWord, ...selectedDistractors].sort(() => Math.random() - 0.5);

  return {
    stepId: "firstWord",
    title: "Quel est le premier mot de cet ayat ?",
    instruction: "Sélectionnez le mot par lequel commence la récitation de ce verset :",
    correctOption: firstWord,
    options,
    verseSnippet: verseWords.slice(1).join(" "),
    ayatNum: ayat.numberInSurah,
  };
}

/**
 * Quiz 4: Last Word of Ayat
 */
export function generateLastWordQuiz(ayat, words, otherAyatsTexts = []) {
  const verseWords = words?.length ? words : getCleanVerseWords(ayat.text);
  const lastWord = verseWords[verseWords.length - 1] || "";

  const distractorsSet = new Set();

  // Pick other words from verse
  for (let i = 0; i < verseWords.length - 1; i++) {
    if (verseWords[i] && normalizeArabic(verseWords[i]) !== normalizeArabic(lastWord)) {
      distractorsSet.add(verseWords[i]);
    }
  }

  // Pick rhymes from other verses
  if (otherAyatsTexts && otherAyatsTexts.length > 0) {
    otherAyatsTexts.forEach(txt => {
      const otherWords = getCleanVerseWords(txt);
      const otherLast = otherWords[otherWords.length - 1];
      if (otherLast && normalizeArabic(otherLast) !== normalizeArabic(lastWord)) {
        distractorsSet.add(otherLast);
      }
    });
  }

  const genericEndings = ["الرَّحِيمِ", "الْعَالَمِينَ", "نَسْتَعِينُ", "الْمُسْتَقِيمَ", "الضَّالِّينَ", "عَظِيمٌ", "حَكِيمٌ"];
  for (const w of genericEndings) {
    if (distractorsSet.size >= 3) break;
    if (normalizeArabic(w) !== normalizeArabic(lastWord)) {
      distractorsSet.add(w);
    }
  }

  const selectedDistractors = Array.from(distractorsSet)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const options = [lastWord, ...selectedDistractors].sort(() => Math.random() - 0.5);

  return {
    stepId: "lastWord",
    title: "Quel est le dernier mot (rime / fassilah) de cet ayat ?",
    instruction: "Sélectionnez le mot qui clôture ce verset :",
    correctOption: lastWord,
    options,
    verseSnippet: verseWords.slice(0, -1).join(" "),
    ayatNum: ayat.numberInSurah,
  };
}

/**
 * Quiz 5: Specific / Marked / Unknown Words
 */
export function generateSpecificWordsQuiz(ayat, words, ld = {}) {
  const verseWords = words?.length ? words : getCleanVerseWords(ayat.text);
  const unknownIndices = ld?.unknownWords || [];

  // Determine target words
  let targetIndex = null;
  if (unknownIndices.length > 0) {
    targetIndex = unknownIndices[Math.floor(Math.random() * unknownIndices.length)];
  } else if (ld?.highlight) {
    // Try to find highlight
    const foundIdx = verseWords.findIndex(w => w.includes(ld.highlight) || ld.highlight.includes(w));
    targetIndex = foundIdx >= 0 ? foundIdx : Math.floor(verseWords.length / 2);
  } else {
    // Default to a central interesting word
    targetIndex = Math.min(verseWords.length - 1, Math.max(1, Math.floor(verseWords.length / 2)));
  }

  const targetWord = verseWords[targetIndex] || verseWords[0];

  // Distractors from other positions
  const otherWords = verseWords.filter((_, i) => i !== targetIndex);
  const selectedDistractors = [...otherWords].sort(() => Math.random() - 0.5).slice(0, 3);

  const options = [targetWord, ...selectedDistractors].sort(() => Math.random() - 0.5);

  // Verse masked at target index
  const maskedVerse = verseWords
    .map((w, i) => (i === targetIndex ? "【 …… 】" : w))
    .join(" ");

  return {
    stepId: "specificWords",
    title: "Retrouvez le mot spécifique manquant dans l'ayat",
    instruction: "Identifiez le mot qui s'insère à l'emplacement 【 …… 】 :",
    correctOption: targetWord,
    targetIndex,
    options,
    maskedVerse,
    targetWord,
    ayatNum: ayat.numberInSurah,
    isMarkedUnknown: unknownIndices.includes(targetIndex),
  };
}

/**
 * Quiz 6: Metrics of Ayat (Page, Juz, Word Count)
 */
export function generateMetricsQuiz(ayat, surah, words, meta = null) {
  const page = meta?.page || ayat?.page || 1;
  const juz = meta?.juz || ayat?.juz || 1;
  const wordCount = (words && words.length) || getCleanVerseWords(ayat?.text).length || 1;

  // Choose a metric dimension: page (50%), juz (25%), wordCount (25%)
  const types = ["page", "wordCount", "juz"];
  const selectedType = types[Math.floor(Math.random() * types.length)];

  if (selectedType === "page") {
    const candidates = new Set([page]);
    [-2, -1, 1, 2, 3].forEach(off => {
      const p = page + off;
      if (p >= 1 && p <= 604 && p !== page) candidates.add(p);
    });
    while (candidates.size < 4) {
      candidates.add(Math.max(1, Math.min(604, Math.floor(Math.random() * 604) + 1)));
    }
    const options = Array.from(candidates)
      .map(p => `Page ${p}`)
      .sort(() => Math.random() - 0.5);

    return {
      stepId: "metrics",
      title: "Sur quelle page du Mushaf se trouve ce verset ?",
      instruction: `Indiquez le numéro de page pour le verset ${ayat.numberInSurah} :`,
      correctOption: `Page ${page}`,
      options,
      metricType: "page",
      verseText: ayat.text,
      details: { page, juz, wordCount },
    };
  } else if (selectedType === "wordCount") {
    const candidates = new Set([wordCount]);
    [-3, -2, -1, 1, 2, 3, 4].forEach(off => {
      const c = wordCount + off;
      if (c >= 1 && c !== wordCount) candidates.add(c);
    });
    while (candidates.size < 4) candidates.add(candidates.size + wordCount);
    const options = Array.from(candidates)
      .map(c => `${c} mots`)
      .sort(() => Math.random() - 0.5);

    return {
      stepId: "metrics",
      title: "Combien de mots composent cet ayat ?",
      instruction: "Sélectionnez le nombre exact de mots dans ce verset :",
      correctOption: `${wordCount} mots`,
      options,
      metricType: "wordCount",
      verseText: ayat.text,
      details: { page, juz, wordCount },
    };
  } else {
    const candidates = new Set([juz]);
    [-2, -1, 1, 2, 3].forEach(off => {
      const j = juz + off;
      if (j >= 1 && j <= 30 && j !== juz) candidates.add(j);
    });
    while (candidates.size < 4) candidates.add(Math.floor(Math.random() * 30) + 1);
    const options = Array.from(candidates)
      .map(j => `Juz ${j}`)
      .sort(() => Math.random() - 0.5);

    return {
      stepId: "metrics",
      title: "Dans quel Juz (partie) se situe ce verset ?",
      instruction: `Sélectionnez le Juz correspondant à l'ayat ${ayat.numberInSurah} :`,
      correctOption: `Juz ${juz}`,
      options,
      metricType: "juz",
      verseText: ayat.text,
      details: { page, juz, wordCount },
    };
  }
}
