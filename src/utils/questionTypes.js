/**
 * Central catalog for every reusable Quran question type.
 *
 * The registry is deliberately UI-agnostic: the quiz, free practice library,
 * memorisation workflow and future exercises can all consume the same metadata.
 */
export const QUESTION_TYPES = Object.freeze([
  { id: "first_contact", label: "Premier contact", category: "Découverte", icon: "👁️", description: "Observer et mémoriser le texte complet d'un ayat.", answerKind: "recitation", renderer: "first_contact" },
  { id: "first_word", label: "Premier mot", category: "Mots", icon: "🔤", description: "Retrouver le premier mot d'un ayat.", answerKind: "arabic_word", renderer: "choice" },
  { id: "last_word", label: "Dernier mot", category: "Mots", icon: "🔚", description: "Retrouver le dernier mot d'un ayat.", answerKind: "arabic_word", renderer: "choice" },
  { id: "missing_word", label: "Mot manquant", category: "Mots", icon: "🧩", description: "Compléter un ayat à partir d'un mot masqué.", answerKind: "arabic_word", renderer: "choice" },
  { id: "unknown_word", label: "Mot inconnu", category: "Mots", icon: "❔", description: "Retrouver un mot signalé comme inconnu.", answerKind: "arabic_word", renderer: "word_input" },
  { id: "unknown_pick", label: "Identifier les mots inconnus", category: "Mots", icon: "☑️", description: "Sélectionner tous les mots inconnus dans un ayat.", answerKind: "word_set", renderer: "multi_select" },
  { id: "revise_word", label: "Mot(s) à réviser", category: "Révision", icon: "🔖", description: "Retrouver les mots marqués pour révision.", answerKind: "word_set", renderer: "multi_select" },
  { id: "revise_part", label: "Partie à réviser", category: "Révision", icon: "📌", description: "Réciter une partie enregistrée d'un ayat.", answerKind: "recitation", renderer: "recitation" },
  { id: "next_verse", label: "Verset suivant", category: "Repérage", icon: "➡️", description: "Identifier le numéro du verset qui suit.", answerKind: "verse_number", renderer: "choice" },
  { id: "previous_verse", label: "Verset précédent", category: "Repérage", icon: "⬅️", description: "Identifier le numéro du verset précédent.", answerKind: "verse_number", renderer: "choice" },
  { id: "verse_number", label: "Numéro du verset", category: "Repérage", icon: "🔢", description: "Associer un texte au numéro de son verset.", answerKind: "verse_number", renderer: "choice" },
  { id: "find_ayat", label: "Retrouver un ayat", category: "Repérage", icon: "🔎", description: "Retrouver le numéro d'un ayat à partir d'un extrait.", answerKind: "verse_number", renderer: "choice" },
  { id: "find_surah", label: "Retrouver la sourate", category: "Repérage", icon: "📚", description: "Identifier la sourate correspondant à un texte.", answerKind: "surah_number", renderer: "surah_picker" },
  { id: "reconstruct", label: "Reconstituer un ayat", category: "Reconstitution", icon: "🧩", description: "Remettre les mots d'un ayat dans leur ordre exact.", answerKind: "arabic_sequence", renderer: "word_sequence" },
  { id: "reconstruct_page", label: "Reconstituer une page", category: "Reconstitution", icon: "📖", description: "Remettre les ayats d'une même page dans l'ordre du Coran.", answerKind: "ayat_sequence", renderer: "ayat_sequence" },
  { id: "match_ayat_number", label: "Lier ayat et numéro", category: "Association", icon: "🔗", description: "Associer chaque texte d'ayat à son numéro de verset.", answerKind: "ayat_number_pairs", renderer: "matching" },
  { id: "compare_verse", label: "Comparer les sourates", category: "Association", icon: "⚖️", description: "Associer des textes de versets à leurs sourates.", answerKind: "surah_pairs", renderer: "matching" },
  { id: "page_structure", label: "Structure de la page", category: "Repérage", icon: "🗺️", description: "Retrouver les repères et la structure d'une page.", answerKind: "page_metadata", renderer: "page_structure" },
]);

export const QUESTION_TYPE_BY_ID = Object.freeze(
  Object.fromEntries(QUESTION_TYPES.map((definition) => [definition.id, definition]))
);

export const getQuestionType = (type) => QUESTION_TYPE_BY_ID[type] || null;

export const isQuestionTypeId = (type) =>
  typeof type === "string" && Object.prototype.hasOwnProperty.call(QUESTION_TYPE_BY_ID, type);

/**
 * Aligns two ordered sequences with the Longest Common Subsequence algorithm.
 * Correct items remain green even when a neighbouring item is missing or moved.
 * Items outside the best in-order alignment are the only ones marked misplaced.
 */
export function compareOrderedItems(expected = [], actual = [], equals = Object.is) {
  const left = Array.isArray(expected) ? expected : [];
  const right = Array.isArray(actual) ? actual : [];
  const rows = left.length + 1;
  const cols = right.length + 1;
  const dp = Array.from({ length: rows }, () => new Uint32Array(cols));

  for (let i = left.length - 1; i >= 0; i--) {
    for (let j = right.length - 1; j >= 0; j--) {
      dp[i][j] = equals(left[i], right[j])
        ? 1 + dp[i + 1][j + 1]
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const expectedMatched = Array(left.length).fill(false);
  const actualStatuses = Array(right.length).fill("wrong");
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (equals(left[i], right[j])) {
      expectedMatched[i] = true;
      actualStatuses[j] = "correct";
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const missingExpected = expectedMatched.map((matched, index) => matched ? -1 : index).filter(index => index >= 0);
  const misplacedActual = actualStatuses.map((status, index) => status === "correct" ? -1 : index).filter(index => index >= 0);
  const isCorrect = left.length === right.length && actualStatuses.every(status => status === "correct");

  return Object.freeze({ isCorrect, expectedMatched, actualStatuses, missingExpected, misplacedActual, matchedCount: expectedMatched.filter(Boolean).length });
}
/**
 * Runtime shape guard for generated questions. Invalid payloads are discarded
 * before rendering, rather than allowing a renderer to compare unlike values.
 */
export function validateQuestionPayload(question) {
  if (!question || typeof question !== "object") {
    return Object.freeze({ valid: false, reason: "Question absente ou invalide." });
  }
  const definition = getQuestionType(question.type);
  if (!definition) {
    return Object.freeze({ valid: false, reason: `Type inconnu : ${question.type || "sans type"}.` });
  }

  const answer = question.answer;
  const nonEmptyAnswer = typeof answer === "string" && answer.trim().length > 0;
  const isPositiveInteger = value => Number.isInteger(Number(value)) && Number(value) > 0;
  const validEntries = (minimum = 1) =>
    Array.isArray(question.entries) &&
    question.entries.length >= minimum &&
    question.entries.every(entry => entry && typeof entry.id === "string" && typeof entry.text === "string" && entry.text.trim());

  let valid = false;
  switch (definition.answerKind) {
    case "verse_number": {
      const normalized = String(answer ?? "")
        .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
        .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
      valid = /^\d+$/.test(normalized) && Number(normalized) >= 1 && Number(normalized) <= 286;
      break;
    }
    case "surah_number":
      valid = isPositiveInteger(answer) &&
        Number(answer) <= 114 &&
        Array.isArray(question.options) &&
        question.options.length >= 2 &&
        question.options.every(isPositiveInteger) &&
        question.options.map(Number).includes(Number(answer));
      break;
    case "arabic_word":
      valid = nonEmptyAnswer && !/\s/.test(answer) && /[ء-ي]/.test(answer);
      break;
    case "arabic_sequence":
      valid = nonEmptyAnswer && Array.isArray(question.words) && question.words.length >= 2;
      break;
    case "ayat_sequence":
      valid = validEntries(2);
      break;
    case "ayat_number_pairs":
      valid = validEntries(2) && question.entries.every(entry => isPositiveInteger(entry.ayatNum));
      break;
    case "word_set":
      valid = nonEmptyAnswer;
      break;
    case "surah_pairs":
      valid = Array.isArray(question.entries) &&
        question.entries.length >= 2 &&
        question.entries.every(entry => entry && isPositiveInteger(entry.sn) && typeof entry.text === "string" && entry.text.trim());
      break;
    case "page_metadata":
      valid = nonEmptyAnswer && isPositiveInteger(question.page) && Number(question.page) <= 604;
      break;
    case "recitation":
      valid = nonEmptyAnswer;
      break;
    default:
      valid = false;
  }

  return Object.freeze({
    valid,
    reason: valid ? null : `Réponse incompatible avec le type « ${question.type} ».`,
  });
}
