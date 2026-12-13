import { getQuestionType } from "./questionTypes.js";

const HINTS_BY_TYPE = Object.freeze({
  first_contact: ["Commence par observer le rythme du verset et le découpage en groupes de mots.", "Récite une première portion de mémoire, puis relie les groupes sans sauter les particules."],
  first_word: ["La consigne porte sur une position précise, pas sur le mot qui semble le plus important.", "Reprends le verset dans son sens de lecture et isole son tout premier élément."],
  last_word: ["La consigne porte sur la fin du verset, pas sur la dernière idée exprimée.", "Parcours le texte jusqu'à son dernier élément écrit, en tenant compte des mots attachés."],
  missing_word: ["Observe ce qui précède et ce qui suit l'espace vide : les deux côtés doivent former un ensemble cohérent.", "Cherche d'abord la fonction grammaticale attendue avant de comparer les possibilités lexicales."],
  next_verse: ["Repère précisément le verset de départ avant de chercher la continuité.", "Suis l'ordre local des ayats dans la sourate, sans confondre numéro de page et numéro de verset."],
  previous_verse: ["Repère précisément le verset de départ avant de remonter dans le texte.", "Suis l'ordre local des ayats dans la sourate, sans confondre numéro de page et numéro de verset."],
  verse_number: ["Distingue la référence de l'ayat des autres repères du Mushaf, comme la page ou le hizb.", "Utilise la formulation exacte du passage pour le situer dans sa sourate."],
  find_ayat: ["Appuie-toi sur la suite exacte de mots plutôt que sur le sens général de l'extrait.", "Repère les termes distinctifs, puis situe le passage dans l'ordre de la sourate."],
  find_surah: ["Une expression connue peut apparaître dans plusieurs passages : ne te fie pas à un seul mot.", "Compare les termes distinctifs de l'extrait et son contexte avec les sourates proposées."],
  unknown_word: ["Observe les mots voisins et la place de l'espace à compléter avant de proposer un terme.", "Vérifie la construction grammaticale : particules, accord et enchaînement donnent des indices."],
  revise_word: ["Repars du contexte complet au lieu de choisir un mot isolé au hasard.", "Vérifie chaque position signalée séparément et conserve l'ordre du verset."],
  unknown_pick: ["La consigne porte sur les mots réellement signalés dans ton apprentissage, pas sur les mots simplement difficiles.", "Examine chaque mot indépendamment et ne sélectionne que ceux qui répondent au critère demandé."],
  revise_part: ["La partie à réciter est délimitée dans ton travail de révision : distingue-la du verset entier.", "Reconstitue mentalement ses limites, puis vérifie la continuité entre ses groupes de mots."],
  reconstruct: ["La présence de tous les mots ne suffit pas : la relation entre eux compte aussi.", "Repère les particules, pronoms et accords pour retrouver un enchaînement grammatical cohérent."],
  reconstruct_page: ["Pense à l'ordre de lecture du Mushaf plutôt qu'à la longueur des extraits.", "Observe les transitions entre la fin d'un ayat et le début du suivant pour ordonner les blocs."],
  match_ayat_number: ["Les numéros d'ayat sont locaux à chaque sourate : ne les confonds pas avec les numéros globaux.", "Relis le début et les mots distinctifs de chaque texte avant de choisir sa référence."],
  compare_verse: ["Les sourates peuvent partager des formulations : repère plusieurs éléments distinctifs.", "Compare le texte complet de chaque proposition plutôt qu'un mot commun pris isolément."],
  page_structure: ["Identifie d'abord le type de repère demandé : limite de page, quantité ou propriété numérique.", "Raisonne uniquement sur les ayats de la sourate présents sur cette page, pas sur toute la sourate."],
});

const CORRECTIONS_BY_TYPE = Object.freeze({
  first_contact: { focus: "Cette activité combine observation, rappel et restitution du texte.", method: "Repars d'un groupe de mots court, vérifie son enchaînement, puis reconstruis progressivement la suite." },
  first_word: { focus: "Le critère décisif est la position du mot dans le verset.", method: "Reprends le texte depuis son ouverture et distingue le premier mot des éléments qui le suivent." },
  last_word: { focus: "Le critère décisif est la dernière unité du verset.", method: "Parcours le texte jusqu'à sa clôture et ne t'arrête pas au dernier groupe de sens." },
  missing_word: { focus: "Le mot attendu doit s'intégrer à la fois au sens et à la construction grammaticale.", method: "Lis les deux côtés de l'espace vide, puis vérifie la fonction du mot et son accord avec le contexte." },
  next_verse: { focus: "La question demande une continuité dans la numérotation des ayats d'une sourate.", method: "Vérifie la référence du verset de départ et suis l'ordre de lecture, sans utiliser le numéro de page." },
  previous_verse: { focus: "La question demande de retrouver le repère situé juste avant le verset de départ.", method: "Vérifie la référence locale du verset, puis remonte d'une position dans l'ordre de la sourate." },
  verse_number: { focus: "Le numéro recherché est celui de l'ayat dans sa sourate.", method: "Localise la formulation du texte dans la sourate et sépare ce repère de la page, du juz ou du hizb." },
  find_ayat: { focus: "L'extrait doit être reconnu à partir de ses mots, pas uniquement de son thème.", method: "Compare la séquence exacte des termes et situe-la parmi les ayats de la sourate." },
  find_surah: { focus: "L'identification doit porter sur la sourate d'origine du texte.", method: "Compare plusieurs mots distinctifs et le contexte complet ; une formule récurrente ne suffit pas à elle seule." },
  unknown_word: { focus: "La réponse doit respecter le contexte immédiat de l'espace à compléter.", method: "Vérifie les mots voisins, la fonction grammaticale et les marques d'accord avant de confirmer." },
  revise_word: { focus: "Chaque mot marqué doit être retrouvé à sa position dans le verset.", method: "Traite chaque emplacement séparément, puis relis la phrase entière pour vérifier la cohérence." },
  unknown_pick: { focus: "La sélection porte sur les mots qui répondent au critère d'apprentissage demandé.", method: "Évalue chaque mot indépendamment ; ne confonds pas un mot inconnu avec un mot seulement rare ou difficile." },
  revise_part: { focus: "La récitation attendue concerne une portion précise, pas nécessairement tout le verset.", method: "Retrouve les limites de la partie puis vérifie que le rappel respecte son début, sa fin et son enchaînement." },
  reconstruct: { focus: "La correction dépend de l'ordre exact des mots.", method: "Vérifie les particules, les pronoms et les accords ; une liste de mots présents mais mal ordonnés ne suffit pas." },
  reconstruct_page: { focus: "La page doit être reconstruite dans l'ordre du Mushaf.", method: "Compare les transitions entre ayats et respecte la continuité de lecture, y compris lorsqu'une page traverse une sourate." },
  match_ayat_number: { focus: "Chaque texte doit être associé à son numéro à l'intérieur de sa propre sourate.", method: "Identifie le passage par ses mots puis vérifie sa position locale ; un numéro identique peut exister dans une autre sourate." },
  compare_verse: { focus: "Chaque extrait doit être relié à sa sourate d'origine.", method: "Compare les formulations distinctives de chaque extrait avec les sourates proposées et méfie-toi des expressions récurrentes." },
});

function pageStructureCorrection(question) {
  switch (question?.subtype) {
    case "first": return { focus: "Il faut trouver la première référence d'ayat présente sur cette page.", method: "Distingue le début de la page du début de la sourate : une page peut commencer au milieu d'une sourate." };
    case "last": return { focus: "Il faut trouver la dernière référence d'ayat présente sur cette page.", method: "Observe la limite inférieure de la page et ne la confonds pas avec le dernier ayat de la sourate." };
    case "count": return { focus: "Le décompte concerne les ayats de cette sourate visibles sur la page.", method: "Compte les passages de la sourate présents sur la page ; une page peut aussi contenir une autre sourate." };
    case "multi10": return { focus: "Il faut appliquer un critère arithmétique aux numéros d'ayat de la page.", method: "Examine chaque numéro présent sur la page et vérifie s'il est divisible par dix." };
    case "multi5": return { focus: "Il faut repérer une propriété arithmétique tout en appliquant l'exclusion demandée.", method: "Vérifie la divisibilité par cinq, puis écarte les numéros qui répondent déjà au critère des multiples de dix." };
    default: return { focus: "La question porte sur un repère de structure du Mushaf.", method: "Identifie la nature exacte du repère demandé et limite ton raisonnement à la page indiquée." };
  }
}

/** Answer-neutral clues; legacy q.hint values are ignored because some contain the answer. */
export function getProgressiveQuizHints(question) {
  if (question?.type === "page_structure") {
    return Object.freeze([
      "Identifie d'abord le type de repère demandé et la zone du Mushaf concernée.",
      pageStructureCorrection(question).method,
    ]);
  }
  return Object.freeze([...(HINTS_BY_TYPE[question?.type] || [
    "Repère précisément ce que demande la consigne avant de comparer les possibilités.",
    "Reprends le contexte et vérifie chaque élément selon le critère demandé.",
  ])]);
}

export function formatQuizExpectedAnswer(question) {
  if (!question || typeof question !== "object") return "";
  const entries = Array.isArray(question.entries) ? question.entries : [];
  if (question.type === "reconstruct_page" && entries.length) {
    return entries.map((entry, index) =>
      `${index + 1}. S.${entry.sn} · ayat ${entry.ayatNum}${entry.surahName ? ` · ${entry.surahName}` : ""}`
    ).join("\n");
  }
  if (question.type === "match_ayat_number" && entries.length) {
    return entries.map(entry => `${entry.surahName || `S.${entry.sn}`} · ayat ${entry.ayatNum}`).join("\n");
  }
  if (question.type === "compare_verse" && entries.length) {
    return entries.map(entry => `${entry.name || `S.${entry.sn}`} (S.${entry.sn})`).join("\n");
  }
  const answer = String(question.answer ?? "").trim();
  if (["unknown_pick", "revise_word"].includes(question.type)) {
    return answer.split("|").map(value => value.trim()).filter(Boolean).join(" · ");
  }
  if (answer.includes("|")) return answer.split("|").map(value => value.trim()).filter(Boolean).join(" · ");
  return answer;
}

export function getQuizCorrection(question) {
  const type = question?.type;
  const typeLabel = getQuestionType(type)?.label || "Exercice";
  const guidance = type === "page_structure"
    ? pageStructureCorrection(question)
    : CORRECTIONS_BY_TYPE[type] || {
      focus: "La réponse doit satisfaire toute la consigne, pas seulement un indice isolé.",
      method: "Relis le contexte, identifie le critère exact demandé et vérifie chaque élément avant de valider.",
    };
  return Object.freeze({
    typeLabel,
    focus: guidance.focus,
    method: guidance.method,
    expectedAnswer: formatQuizExpectedAnswer(question),
    answerNote: "Compare cette réponse au passage et au critère de l'exercice. Repère ce qui justifie chaque élément avant de continuer.",
  });
}
