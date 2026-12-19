// ─── Pure Functional Quiz Utilities ───────────────────────────────────────────
import { ERROR_CODES, createAppError, trySync } from "./errorManager.js";
import { getQuestionType } from "./questionTypes.js";
import { normalizeArabic } from "./recitationDiff.js";
import * as arabicUtils from "./arabicUtils.js";

/**
 * Calculates quiz points awarded for a correct answer with streak multipliers.
 */
export const calculateQuizPoints = (streak = 0, base = 100, timeBonus = 0) => {
  const s = Math.max(0, Number(streak) || 0);
  const b = Math.max(0, Number(base) || 100);
  const tb = Math.max(0, Number(timeBonus) || 0);
  const streakBonus = Math.min(100, s * 15);
  return b + streakBonus + tb;
};

/**
 * Creates a deterministic storage key from the actual quiz content.
 * This avoids collisions between multi-surah sessions that happen to contain
 * the same number of ayats, or use different exercise types.
 */
export const createQuizSessionKey = ({
  items = [],
  selectedTypes = [],
  trainingMode = false,
  trainingType = null,
} = {}) => {
  const normalizedItems = (Array.isArray(items) ? items : [])
    .map(item => [Number(item?.sn), Number(item?.ayatNum)])
    .filter(([sn, ayatNum]) =>
      Number.isInteger(sn) && sn >= 1 && sn <= 114 &&
      Number.isInteger(ayatNum) && ayatNum >= 1 && ayatNum <= 286
    )
    .map(([sn, ayatNum]) => [sn, ayatNum]);
  const normalizedTypes = [...new Set(
    (Array.isArray(selectedTypes) ? selectedTypes : [])
      .filter(type => typeof type === "string" && type.length > 0)
  )].sort();
  const signature = JSON.stringify({
    items: normalizedItems,
    selectedTypes: normalizedTypes,
    trainingMode: Boolean(trainingMode),
    trainingType: typeof trainingType === "string" ? trainingType : null,
  });

  // Two independent 32-bit hashes keep the local-storage key compact.
  let hashA = 0x811c9dc5;
  let hashB = 0x9e3779b9;
  for (let index = 0; index < signature.length; index += 1) {
    const code = signature.charCodeAt(index);
    hashA = Math.imul(hashA ^ code, 0x01000193);
    hashB = Math.imul(hashB ^ code, 0x5bd1e995);
  }
  return `quran_questions_v2_${normalizedItems.length}_${(hashA >>> 0).toString(36)}${(hashB >>> 0).toString(36)}`;
};

/**
 * Returns streak milestone message and multiplier.
 */
export const getStreakCelebration = (streak = 0) => {
  const s = Math.max(0, Number(streak) || 0);
  if (s < 3) return null;
  if (s < 5) {
    return Object.freeze({
      badge: "🔥",
      label: "3 d'affilée !",
      sub: "Belle concentration",
      multiplier: 1.2,
      color: "#f39c12",
    });
  }
  if (s < 10) {
    return Object.freeze({
      badge: "⚡",
      label: `${s} d'affilée !`,
      sub: "En grande forme",
      multiplier: 1.5,
      color: "#e67e22",
    });
  }
  if (s < 15) {
    return Object.freeze({
      badge: "🌟",
      label: `Superbe série : ${s} !`,
      sub: "Mémorisation solide",
      multiplier: 2.0,
      color: "#e74c3c",
    });
  }
  return Object.freeze({
    badge: "👑",
    label: `Série magistrale : ${s} !`,
    sub: "Excellence coranique",
    multiplier: 2.5,
    color: "#9b59b6",
  });
};

/**
 * Returns formatted streak multiplier string (e.g. 'x1.0', 'x1.2', 'x1.5', 'x2.0', 'x2.5').
 */
export const formatStreakMultiplier = (streak = 0) => {
  const celebration = getStreakCelebration(streak);
  const mult = celebration ? celebration.multiplier : 1.0;
  return `x${mult.toFixed(1)}`;
};

/**
 * Returns human-readable label for Tajweed toggle.
 */
export const getTajweedToggleLabel = (enabled = true) => {
  return enabled ? "🎨 Tajwîd actif" : "🎨 Tajwîd masqué";
};

/**
 * Maps font size level ('sm' | 'md' | 'lg' | 'xl') to inline typography styles.
 */
export const getFontSizeStyle = (sizeLevel = "md") => {
  switch (sizeLevel) {
    case "sm":
      return Object.freeze({ fontSize: "1.25rem", lineHeight: "2.2rem" });
    case "lg":
      return Object.freeze({ fontSize: "1.9rem", lineHeight: "3.2rem" });
    case "xl":
      return Object.freeze({ fontSize: "2.3rem", lineHeight: "3.8rem" });
    case "md":
    default:
      return Object.freeze({ fontSize: "1.55rem", lineHeight: "2.7rem" });
  }
};

/**
 * Groups mistakes by question type with human-readable French labels and counts.
 */
export const computeMistakesSummaryByCategory = (mistakes = []) => {
  if (!Array.isArray(mistakes) || mistakes.length === 0) return [];

  const TYPE_NAMES = {
    first_word: "Premier mot",
    last_word: "Dernier mot",
    missing_word: "Mot manquant",
    next_verse: "Verset suivant",
    previous_verse: "Verset précédent",
    verse_number: "Numéro de verset",
    find_ayat: "Trouver le verset",
    find_surah: "Trouver la sourate",
    reconstruct: "Reconstitution d'un ayat",
    reconstruct_page: "Reconstitution d'une page",
    match_ayat_number: "Association ayat / numéro",
    compare_verse: "Comparer les sourates",
    page_structure: "Structure de page",
    revise_word: "Mots à réviser",
    revise_part: "Partie à réviser",
    unknown_word: "Mots inconnus",
    first_contact: "Premier contact",
  };

  const counts = {};
  mistakes.forEach((m) => {
    const typeKey = m.type || "autre";
    counts[typeKey] = (counts[typeKey] || 0) + 1;
  });

  return Object.keys(counts)
    .map((type) => ({
      type,
      label: TYPE_NAMES[type] || type,
      count: counts[type],
    }))
    .sort((a, b) => b.count - a.count);
};

/**
 * Computes accuracy by question type. Weakest types are listed first so the
 * completion screen can guide the next revision session.
 */
export const computeQuestionTypePerformance = (results = []) => {
  if (!Array.isArray(results) || results.length === 0) return [];

  const buckets = new Map();
  results.forEach(result => {
    if (!result || typeof result.type !== "string" || typeof result.correct !== "boolean") return;
    const type = result.type;
    const bucket = buckets.get(type) || { type, total: 0, correctCount: 0, incorrectCount: 0 };
    bucket.total += 1;
    if (result.correct) bucket.correctCount += 1;
    else bucket.incorrectCount += 1;
    buckets.set(type, bucket);
  });

  return [...buckets.values()]
    .map(bucket => {
      const definition = getQuestionType(bucket.type);
      return {
        ...bucket,
        label: definition?.label || bucket.type,
        category: definition?.category || "Autre",
        accuracyPct: Math.round((bucket.correctCount / bucket.total) * 100),
      };
    })
    .sort((a, b) =>
      a.accuracyPct - b.accuracyPct ||
      b.incorrectCount - a.incorrectCount ||
      b.total - a.total ||
      a.label.localeCompare(b.label, "fr")
    );
};

/**
 * Builds a clean collection payload from mistakes for Redux collections.
 */
export const createMistakesCollectionPayload = (mistakes = [], contextName = "") => {
  if (!Array.isArray(mistakes) || mistakes.length === 0) return null;

  // Deduplicate by sn:ayatNum
  const seen = new Set();
  const ayats = [];
  mistakes.forEach((m) => {
    if (m.sn && m.ayatNum) {
      const key = `${m.sn}:${m.ayatNum}`;
      if (!seen.has(key)) {
        seen.add(key);
        ayats.push({ sn: m.sn, ayatNum: m.ayatNum });
      }
    }
  });

  if (ayats.length === 0) return null;

  const now = new Date();
  const dateStr = `${now.getHours()}h${String(now.getMinutes()).padStart(2, "0")}`;
  const prefix = contextName ? `Erreurs Quiz (${contextName})` : "Erreurs Quiz";
  const name = `${prefix} · ${dateStr}`;

  return Object.freeze({
    name,
    ayats,
    totalAyats: ayats.length,
    createdAt: now.toISOString(),
  });
};

/**
 * Calculates optimal audio clue duration for first-word hint from verse timestamps.
 */
export const calculateAudioClueDuration = (timestamps, defaultSec = 1.3) => {
  if (!timestamps || !Array.isArray(timestamps.words) || timestamps.words.length === 0) {
    return defaultSec;
  }
  const firstWord = timestamps.words[0];
  const firstWordChars = firstWord?.chars || [];
  const endMs = firstWordChars.length > 0 ? firstWordChars[firstWordChars.length - 1]?.end : null;

  if (typeof endMs === "number" && endMs > 0) {
    // Clamp duration between 0.8s and 2.5s for ideal first-word audio clue
    return Math.min(2.5, Math.max(0.8, Number((endMs / 1000).toFixed(2))));
  }
  return defaultSec;
};

/**
 * Detects touch swipe direction from coordinates (pure functional).
 * Returns 'left' | 'right' | 'up' | 'down' | null.
 */
export const detectSwipeDirection = ({
  startX = 0,
  startY = 0,
  endX = 0,
  endY = 0,
  minDistance = 60,
  maxVerticalRatio = 1.5,
} = {}) => {
  const dx = endX - startX;
  const dy = endY - startY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (absDx >= minDistance && absDx >= absDy * maxVerticalRatio) {
    return dx < 0 ? "left" : "right";
  }
  if (absDy >= minDistance && absDy >= absDx * maxVerticalRatio) {
    return dy < 0 ? "up" : "down";
  }
  return null;
};

/**
 * Estimates total questions generated for a given number of ayats and selected question types.
 */
export const estimateQuizQuestionCount = ({ itemsCount = 0, selectedTypes = [] } = {}) => {
  const count = Math.max(0, Number(itemsCount) || 0);
  const types = Array.isArray(selectedTypes)
    ? selectedTypes
    : selectedTypes instanceof Set
    ? Array.from(selectedTypes)
    : [];

  if (count === 0 || types.length === 0) return 0;

  // Approximate weight multiplier per question type (some types yield multiple per ayah, others 1)
  const isAll = types.length >= 10;
  if (isAll) return count * 4;
  return Math.max(count, Math.round(count * (types.length * 0.75)));
};

/**
 * Returns accuracy badge and achievement title based on quiz percentage.
 */
export const getAccuracyBadge = (accuracyPct = 0) => {
  const pct = Math.max(0, Math.min(100, Math.round(Number(accuracyPct) || 0)));
  if (pct === 100) {
    return Object.freeze({ emoji: "👑", title: "Maître Coranique (100%)", color: "#f1c40f" });
  }
  if (pct >= 85) {
    return Object.freeze({ emoji: "🌟", title: "Hāfiz Confirmé", color: "#2ecc71" });
  }
  if (pct >= 70) {
    return Object.freeze({ emoji: "🎯", title: "Solide Rétention", color: "#3498db" });
  }
  if (pct >= 50) {
    return Object.freeze({ emoji: "📖", title: "En Progression", color: "#e67e22" });
  }
  return Object.freeze({ emoji: "🌱", title: "Initiation & Découverte", color: "#95a5a6" });
};

/**
 * Formats seconds into MM:SS.
 */
export const formatQuizTimer = (totalSeconds = 0) => {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
};

/**
 * Pure calculation of a quiz session summary.
 */
export const computeSessionSummary = (results = [], durationSec = 0, bestStreak = 0, totalScore = 0) => {
  const res = Array.isArray(results) ? results : [];
  const total = res.length;
  const correct = res.filter((r) => r.correct).length;
  const incorrect = total - correct;
  const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;

  let evaluation = "Continue tes efforts !";
  if (accuracyPct === 100 && total > 0) evaluation = "Parfait ! Maîtrise totale 🌟";
  else if (accuracyPct >= 80) evaluation = "Très bien ! Excellente révision ✓";
  else if (accuracyPct >= 60) evaluation = "Bon travail, quelques versets à consolider.";

  return Object.freeze({
    total,
    correct,
    incorrect,
    accuracyPct,
    durationSec: Math.max(0, durationSec),
    formattedDuration: formatQuizTimer(durationSec),
    bestStreak: Math.max(0, bestStreak),
    totalScore: Math.max(0, totalScore),
    evaluation,
  });
};

/**
 * Filters questions to only those corresponding to mistakes in a session.
 */
export const filterQuestionsForReview = (questions = [], mistakesList = []) => {
  if (!Array.isArray(questions) || !Array.isArray(mistakesList) || mistakesList.length === 0) {
    return [];
  }
  const mistakeIds = new Set(mistakesList.map((m) => m.qId).filter(Boolean));
  return questions.filter((q) => mistakeIds.has(q.id));
};

/**
 * Synthesizes subtle UI sounds using Web Audio API (100% offline, zero asset dependencies).
 */
export const playQuizSound = (type = "correct", enabled = true) => {
  if (!enabled || typeof window === "undefined") return;
  trySync(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === "correct") {
      // Ascending major chime (G4 -> C5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(392, now);
      osc1.frequency.setValueAtTime(523.25, now + 0.1);
      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);
    } else if (type === "streak") {
      // Arpeggiated joyful chord
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.15, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.3);
      });
    } else if (type === "incorrect") {
      // Soft gentle descending tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.linearRampToValueAtTime(180, now + 0.22);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "tick") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }, null, { code: ERROR_CODES.QUIZ_ERROR, type });
};

/**
 * Triggers safe haptic vibration feedback for mobile devices (non-blocking).
 */
export const triggerQuizHaptic = (type = "success", enabled = true) => {
  if (!enabled || typeof navigator === "undefined" || !navigator.vibrate) return;
  trySync(
    () => {
      if (type === "success") {
        navigator.vibrate(25);
      } else if (type === "streak") {
        navigator.vibrate([30, 40, 30]);
      } else if (type === "error") {
        navigator.vibrate([40, 60, 40]);
      }
    },
    null,
    { code: ERROR_CODES.QUIZ_ERROR, context: { hapticType: type } }
  );
};

/**
 * Quiz presets defining focused session configurations.
 */
export const QUIZ_PRESETS = Object.freeze([
  {
    id: "all",
    label: "Tous types",
    icon: "🌟",
    desc: "Session complète avec tous les types de questions",
    types: null,
  },
  {
    id: "express",
    label: "Quiz Express",
    icon: "⚡",
    desc: "10 questions rapides avec chrono 15s",
    types: ["first_word", "last_word", "missing_word", "verse_number"],
    timer: "15s",
  },
  {
    id: "starts_ends",
    label: "Début & Fin",
    icon: "🎯",
    desc: "Premier mot, dernier mot et mots manquants",
    types: ["first_word", "last_word", "missing_word"],
  },
  {
    id: "transitions",
    label: "Enchaînements",
    icon: "🔗",
    desc: "Verset suivant et verset précédent",
    types: ["next_verse", "previous_verse", "find_ayat"],
  },
  {
    id: "reconstruct",
    label: "Reconstitution",
    icon: "🧩",
    desc: "Reconstituer les versets dans le bon ordre",
    types: ["reconstruct", "missing_word"],
  },
]);

/**
 * Pure generator of smart multiple-choice options for a given quiz question.
 * Returns an array of option objects: [{ id, text, isCorrect }]
 */
export const generateMultipleChoiceOptions = ({
  question,
  allAyatTexts = {},
  surahs = [],
  count = 4,
} = {}) => {
  if (!question || question.answer == null) return [];
  const definition = getQuestionType(question.type);
  const answerKind = definition?.answerKind;
  const wantedCount = Math.max(2, Math.floor(Number(count) || 4));
  const rawAnswer = String(question.answer).trim();
  if (!rawAnswer) return [];

  const cleanQuranText = (value) => String(value || "")
    .replace(/[۝۩۞ۖ-ۜ]/g, "")
    .replace(/[\u200B-\u200F\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const normalizeDigits = (value) => String(value || "")
    .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  const targetAnswer = cleanQuranText(rawAnswer);
  const targetKey = answerKind === "verse_number"
    ? normalizeDigits(targetAnswer)
    : answerKind === "arabic_word"
    ? normalizeArabic(targetAnswer)
    : targetAnswer.toLocaleLowerCase();
  const distractors = new Map();
  const addDistractor = (value) => {
    const label = cleanQuranText(value);
    const key = answerKind === "verse_number"
      ? normalizeDigits(label)
      : answerKind === "arabic_word"
      ? normalizeArabic(label)
      : label.toLocaleLowerCase();
    if (label && key && key !== targetKey && !distractors.has(key)) distractors.set(key, label);
  };

  if (answerKind === "verse_number") {
    const targetNumber = Number(normalizeDigits(targetAnswer));
    if (!Number.isInteger(targetNumber) || targetNumber < 1) return [];
    const maxAyat = Number(surahs.find(surah => Number(surah.number) === Number(question.sn))?.numberOfAyahs) || 286;
    if (targetNumber > maxAyat) return [];
    // Generate valid numbers for this surah only (never arbitrary text).
    Array.from({ length: maxAyat }, (_, index) => index + 1)
      .filter(number => number !== targetNumber)
      .sort((a, b) => Math.abs(a - targetNumber) - Math.abs(b - targetNumber))
      .slice(0, wantedCount - 1)
      .forEach(number => addDistractor(String(number)));
  } else if (answerKind === "surah_number") {
    const targetNumber = Number(normalizeDigits(targetAnswer));
    if (!Number.isInteger(targetNumber) || targetNumber < 1 || targetNumber > 114) return [];
    Array.from({ length: 114 }, (_, index) => index + 1)
      .filter(number => number !== targetNumber)
      .sort((a, b) => Math.abs(a - targetNumber) - Math.abs(b - targetNumber))
      .slice(0, wantedCount - 1)
      .forEach(number => addDistractor(String(number)));
  } else if (answerKind === "surah_name") {
    const targetIsArabic = /[\u0600-\u06FF]/.test(targetAnswer);
    (Array.isArray(surahs) ? surahs : []).forEach(surah => {
      const label = targetIsArabic ? surah?.name : surah?.englishName;
      if (label && label.trim() !== targetAnswer) addDistractor(label.trim());
    });
  } else if (answerKind === "arabic_word") {
    const targetNormalized = normalizeArabic(targetAnswer);
    Object.entries(allAyatTexts || {}).forEach(([key, text]) => {
      if (key.startsWith("num:") || typeof text !== "string") return;
      arabicUtils.splitArabicWords(text).forEach(word => {
        const cleaned = cleanQuranText(word);
        if (
          cleaned &&
          arabicUtils.splitArabicWords(cleaned).length === 1 &&
          normalizeArabic(cleaned) !== targetNormalized
        ) addDistractor(cleaned);
      });
    });
    // If the selected corpus does not provide enough valid distractors, the
    // generator returns a smaller QCM (or no QCM) instead of inventing choices.
  } else {
    // Sequences, recitation, sets and page metadata require their own renderer.
    return [];
  }

  const options = [
    { id: "correct", text: targetAnswer, isCorrect: true, answerKind },
    ...Array.from(distractors.values())
      .slice(0, wantedCount - 1)
      .map((value, index) => ({ id: "dist_" + index, text: value, isCorrect: false, answerKind })),
  ];

  const isValidOption = (option) => {
    if (option.answerKind !== answerKind || typeof option.text !== "string" || !option.text.trim()) return false;
    if (answerKind === "verse_number") return /^\d+$/.test(normalizeDigits(option.text));
    if (answerKind === "surah_number") return /^\d+$/.test(normalizeDigits(option.text)) && Number(normalizeDigits(option.text)) >= 1 && Number(normalizeDigits(option.text)) <= 114;
    if (answerKind === "arabic_word") return /[\u0600-\u06FF]/.test(option.text) && arabicUtils.splitArabicWords(option.text).length === 1;
    if (answerKind === "surah_name") return !/^\d+$/.test(option.text);
    return false;
  };
  const validOptions = options.filter(isValidOption);
  if (validOptions.length < 2 || !validOptions.some(option => option.isCorrect)) return [];

  // Stable shuffle: choices do not jump around during React re-renders.
  const seed = String(question.id || "q").split("").reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7);
  const hash = value => String(value).split("").reduce((acc, char) => (acc * 33 + char.charCodeAt(0)) >>> 0, seed);
  const shuffled = [...validOptions].sort((a, b) => hash(a.text) - hash(b.text));
  return Object.freeze(shuffled);
};


/**
 * Keeps choice answers locked while the correction panel is visible, but
 * allows a fresh selection after the learner chooses to retry. The pending
 * correction itself remains available so attempt counts are preserved.
 */
export const canSelectQuizChoice = ({
  questionId,
  selectedChoiceId = null,
  revealed = false,
  pendingCorrectionQuestionId = null,
  correctionLevel = 0,
  answerLock = null,
  choicePending = null,
} = {}) => {
  if (questionId === null || questionId === undefined || questionId === "") return false;
  const correctionIsVisible = pendingCorrectionQuestionId === questionId && Number(correctionLevel) > 0;
  return !selectedChoiceId && !revealed && !correctionIsVisible &&
    answerLock !== questionId && choicePending !== questionId;
};
