// ─── UI Element Visibility Manager ──────────────────────────────────────────
// Pure functional management of modular UI element visibility, presets, and categories.
import { ERROR_CODES, createAppError, trySync } from "./errorManager.js";

export const UI_CATEGORIES = Object.freeze([
  Object.freeze({
    id: "header",
    name: "Barre Supérieure (En-tête)",
    icon: "📌",
    description: "Barre d'en-tête globale, menu, logo, navigation principale et raccourcis",
  }),
  Object.freeze({
    id: "surahHeader",
    name: "En-tête de Sourate & Navigation",
    icon: "📖",
    description: "Carte de sourate, boutons d'actions, barre Page/Hizb/Juz et ancienneté d'étude",
  }),
  Object.freeze({
    id: "studyHeader",
    name: "En-têtes d'Étude & Plein Écran",
    icon: "🎓",
    description: "Onglets d'étude par verset, badges, sous-en-têtes d'exercices et barre plein écran",
  }),
  Object.freeze({
    id: "ayat",
    name: "Lecture & Versets (Ayats)",
    icon: "📜",
    description: "Numéros, boutons audio par verset, traduction, maîtrise et démarcations",
  }),
  Object.freeze({
    id: "player",
    name: "Lecteur Audio Inférieur",
    icon: "🎧",
    description: "Commandes de lecture audio, boucle, choix du récitateur et options",
  }),
  Object.freeze({
    id: "sidebar",
    name: "Barre Latérale des Sourates",
    icon: "☰",
    description: "Recherche, numéros, noms arabes, métadonnées et jauges de maîtrise",
  }),
  Object.freeze({
    id: "guides",
    name: "Bannières & Aides Pédagogiques",
    icon: "🌟",
    description: "Bannière guide débutant et défi des 28 lettres pour apprentis",
  }),
  Object.freeze({
    id: "quran3d",
    name: "Coran 3D (Livre WebGL)",
    icon: "🧊",
    description: "Accès au Coran 3D et contrôles modulaires de l'interface du Mushaf 3D",
  }),
  Object.freeze({
    id: "pageHeaders",
    name: "En-têtes des Pages Secondaires",
    icon: "🗂️",
    description: "En-têtes et onglets des pages Révision, Lettres, Tableau de bord, Collections, Glossaire et Hors-ligne",
  }),
  Object.freeze({
    id: "learningSpaces",
    name: "Espaces d'Apprentissage & Suivi",
    icon: "🧭",
    description: "Carte d'apprentissage, entraînement par exercice et explorateur des métadonnées historiques et révisions",
  }),
]);

export const UI_ELEMENTS = Object.freeze([
  // ── HEADER ──
  Object.freeze({
    id: "headerBar",
    category: "header",
    label: "Barre d'En-tête Complète",
    desc: "Masque ou affiche toute la barre supérieure principale de l'application",
    icon: "🪧",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerMenuBtn",
    category: "header",
    label: "Bouton Menu Sourates (☰)",
    desc: "Bouton d'ouverture/fermeture de la liste latérale des 114 sourates",
    icon: "☰",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerLogo",
    category: "header",
    label: "Logo & Titre Coran",
    desc: "Affiche le logo QUR'ÂN STUDY en haut à gauche",
    icon: "✨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerNav",
    category: "header",
    label: "Onglets de Navigation",
    desc: "Onglets principaux (Coran, Prononciation, Progression, Révision)",
    icon: "🧭",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerNavRevisionMetadata",
    category: "header",
    label: "Bouton Révisions (Historique)",
    desc: "Raccourci 📚 RÉVISIONS vers les métadonnées historiques et révisions",
    icon: "📚",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerNavAyatMastery",
    category: "header",
    label: "Bouton Maîtrise d'un Ayat",
    desc: "Raccourci 🎯 MAÎTRISE vers le guide de calcul de maîtrise",
    icon: "🎯",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerNavGlobalColorsGroups",
    category: "header",
    label: "Bouton Global (Couleurs & Groupes)",
    desc: "Raccourci 🎨 GLOBAL ouvrant les couleurs globales des mots et les groupes communs",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerNavHistory",
    category: "header",
    label: "Historique de Navigation",
    desc: "Bouton 🕘 permettant de revenir sur les pages récemment visitées",
    icon: "🕘",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerPwaInstall",
    category: "header",
    label: "Bouton Installer l'App",
    desc: "Raccourci d'installation hors-ligne (PWA) dans la barre supérieure",
    icon: "📲",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerVoice",
    category: "header",
    label: "Commande Vocale (Micro)",
    desc: "Bouton d'activation vocale 🎤 dans la barre supérieure",
    icon: "🎤",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerCompact",
    category: "header",
    label: "Bouton Mode Compact",
    desc: "Bouton de bascule ⊟ pour condenser toute l'interface",
    icon: "⊟",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerUxBadge",
    category: "header",
    label: "Badge Profil UX",
    desc: "Indicateur de profil actif (Novice, Enfant, Équilibré, Expert)",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerToolsBtn",
    category: "header",
    label: "Bouton Outils & Aides",
    desc: "Bouton ⚡ OUTILS donnant accès aux options et claviers",
    icon: "⚡",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerQuranPerformance",
    category: "header",
    label: "Bouton Performance Coran",
    desc: "Raccourci ⚡ PERF permettant de gérer les options coûteuses de lecture",
    icon: "⚡",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerAccount",
    category: "header",
    label: "Profil & Compte Utilisateur",
    desc: "Avatar et bouton de compte personnel en haut à droite",
    icon: "👤",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerBarsToggle",
    category: "header",
    label: "Menu d'affichage des Barres Header",
    desc: "Bouton compact en haut à droite ouvrant le menu pour afficher ou masquer Outils, Infos sourate, Actions lecture et Ancienneté d'étude",
    icon: "🎛️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "headerActions",
    category: "header",
    label: "Barre d'outils Header (Compact, Micro, Outils...)",
    desc: "Barre d'actions supérieure droite regroupant historique, UI ±, couleurs, Coran 3D, micro, compact, profil UX, outils, perf et compte",
    icon: "🧰",
    defaultVisible: true,
  }),

  // ── SURAH HEADER ──
  Object.freeze({
    id: "surahHeaderCard",
    category: "surahHeader",
    label: "Carte En-tête de Sourate Complète",
    desc: "Bloc supérieur contenant le titre, la navigation, la maîtrise et la Basmala",
    icon: "🪪",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahNavigation",
    category: "surahHeader",
    label: "Flèches Sourate Précédente / Suivante",
    desc: "Boutons ‹ et › pour passer d'une sourate à l'autre",
    icon: "↔️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahTitle",
    category: "surahHeader",
    label: "Titre & Nom Arabe de Sourate",
    desc: "Numéro №, nom arabe et nom français dans l'en-tête de lecture",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahMeta",
    category: "surahHeader",
    label: "Métadonnées de Sourate",
    desc: "Nombre de versets, Mecquoise / Médinoise, Page, Hizb et Juz",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahMastery",
    category: "surahHeader",
    label: "Pilule de Maîtrise de Sourate",
    desc: "Pourcentage global de mémorisation de la sourate ou de la division",
    icon: "🎯",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahBismillah",
    category: "surahHeader",
    label: "Ligne Calligraphique de la Basmala",
    desc: "Texte sacré بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ en tête de sourate",
    icon: "❖",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActionsBar",
    category: "surahHeader",
    label: "Barre d'Actions de Sourate (Complète)",
    desc: "Ensemble de la barre d'outils Verset, Tajwid, Traduction, Options et Filtres",
    icon: "🎛️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActJump",
    category: "surahHeader",
    label: "Action Aller au Verset (🔎)",
    desc: "Bouton VERSET pour sauter rapidement vers un verset",
    icon: "🔎",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActTajweed",
    category: "surahHeader",
    label: "Action Couleurs Tajwid (🎨)",
    desc: "Bouton تجويد pour activer les règles visuelles de Tajwid",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActLang",
    category: "surahHeader",
    label: "Action Traduction (🌐)",
    desc: "Bouton TRAD. pour choisir ou masquer la langue de traduction",
    icon: "🌐",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActUx",
    category: "surahHeader",
    label: "Action Badge Profil UX (Sourate)",
    desc: "Sélecteur rapide du profil d'interface dans la barre d'actions",
    icon: "🧩",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActOptions",
    category: "surahHeader",
    label: "Action Affichage & Options (⚙)",
    desc: "Bouton AFFICHAGE / TOUTES LES OPTIONS dans la barre de sourate",
    icon: "⚙️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActFilter",
    category: "surahHeader",
    label: "Action Filtrer les Versets (🎯)",
    desc: "Bouton FILTRER par plage, niveau de maîtrise ou ancienneté",
    icon: "🎯",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahActRoot",
    category: "surahHeader",
    label: "Action Mêmes Racines (🌿)",
    desc: "Bouton RACINE pour mettre en avant les mots partageant la même racine (verset, page ou hizb)",
    icon: "🌿",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahRootInfoTab",
    category: "surahHeader",
    label: "Onglet Infos Mots & Récurrences (🌿)",
    desc: "Onglet togglable dans RACINE affichant les informations du mot et son nombre de récurrences",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partNavigatorBar",
    category: "surahHeader",
    label: "Barre Navigateur Page / Hizb / Quart / Juz",
    desc: "En-tête collant de navigation par Page, Hizb, Quart de Hizb ou Juz",
    icon: "🧭",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partNavArrows",
    category: "surahHeader",
    label: "Flèches Précédent / Suivant (Navigateur)",
    desc: "Boutons ⏮ ← → ⏭ dans la barre Page / Hizb / Quart / Juz",
    icon: "⏪",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partNavSelector",
    category: "surahHeader",
    label: "Saisie Numéro & Boucle (Navigateur)",
    desc: "Champ numérique et bouton boucle 🔁 de la division active",
    icon: "🔁",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partNavMeta",
    category: "surahHeader",
    label: "Badges Repères & Maîtrise (Navigateur)",
    desc: "Badges MAÎTRISE %, Page, Hizb et Juz dans la barre de navigation",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partNavCrossStrip",
    category: "surahHeader",
    label: "Bandeau Multi-Sourates (Hizb / Quart)",
    desc: "Bandeau de saut rapide entre les sourates d'un Hizb ou Quart partagé",
    icon: "۞",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyNavigator",
    category: "surahHeader",
    label: "Ligne de Parcours PAGE / ¼ HIZB",
    desc: "Ensemble de la ligne de progression et de navigation dans le Hizb",
    icon: "🧭",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyUnitToggle",
    category: "surahHeader",
    label: "Sélecteur PAGE / ¼ HIZB",
    desc: "Libellé PARCOURS et boutons pour choisir la navigation par page ou quart",
    icon: "↔️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyStepSelector",
    category: "surahHeader",
    label: "Liste des Pages / Quarts du Hizb",
    desc: "Menu déroulant permettant de choisir directement une page ou un quart",
    icon: "📋",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyStepControls",
    category: "surahHeader",
    label: "Flèches & Compteur du Parcours",
    desc: "Boutons précédent/suivant et indication de l'étape actuellement visible",
    icon: "↔️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyHint",
    category: "surahHeader",
    label: "Aide du Parcours",
    desc: "Texte indiquant le déplacement page par page ou quart par quart",
    icon: "ℹ️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "hizbJourneyProgress",
    category: "surahHeader",
    label: "Barre de Progression du Hizb",
    desc: "Jauge visuelle synchronisée avec le verset atteint dans le parcours",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyRecencyBar",
    category: "surahHeader",
    label: "Bandeau Ancienneté d'Étude (🕒)",
    desc: "Barre de légende et filtres selon l'ancienneté de révision des versets",
    icon: "🕒",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "surahTimestampsIndicator",
    category: "surahHeader",
    label: "Indicateur de Chargement des Timestamps",
    desc: "État des timestamps chargés pour la sourate et le récitateur sélectionné",
    icon: "⏱️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "versePresentationPicker",
    category: "surahHeader",
    label: "Styles de Présentation des Versets",
    desc: "Sélecteur de modes visuels de la liste des versets (calligraphie, taille, interligne, espacement, bordures, couleur de sélection)",
    icon: "🖋️",
    defaultVisible: true,
  }),

  // ── STUDY HEADER (AYAT SUBMENU, INNER MODES & FULLSCREEN) ──
  Object.freeze({
    id: "studyHeaderWrapper",
    category: "studyHeader",
    label: "En-tête d'Étude du Verset (Complet)",
    desc: "Toute la barre d'en-tête au-dessus des outils d'étude d'un verset",
    icon: "🎓",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "submenuAnimationToggle",
    category: "studyHeader",
    label: "Interrupteur d'Animation du Sous-Menu",
    desc: "Commande pour activer ou désactiver l'animation d'ouverture et de fermeture du sous-menu d'un verset",
    icon: "✨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyModeTabs",
    category: "studyHeader",
    label: "Onglets Modes d'Étude",
    desc: "Onglets Lecture, Découverte, Mémorisation, Apprentissage et Tajwid",
    icon: "📑",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyVerseMastery",
    category: "studyHeader",
    label: "Badge Maîtrise (En-tête d'Étude)",
    desc: "Pastille MAÎTRISE % du verset dans le panneau d'étude",
    icon: "🎯",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyVersePage",
    category: "studyHeader",
    label: "Badge Page Mushaf (En-tête d'Étude)",
    desc: "Pastille 📖 P.x dans le panneau d'étude du verset",
    icon: "📄",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyModesBtn",
    category: "studyHeader",
    label: "Bouton Sélecteur 📚 MODES",
    desc: "Bouton d'accès rapide aux modes d'étude secondaires et plein écran",
    icon: "📚",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyAutoScrollToggle",
    category: "studyHeader",
    label: "Bouton Défilement Auto (Scroll)",
    desc: "Bouton 🐞 SCROLL ON/OFF activant ou coupant le défilement automatique",
    icon: "🐞",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyModeInnerHeaders",
    category: "studyHeader",
    label: "Sous-En-têtes Internes d'Étude",
    desc: "En-têtes et barres d'onglets internes (Lecture, Découverte, Apprentissage, Tajwid, Récitation)",
    icon: "🧩",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "studyChainBar",
    category: "studyHeader",
    label: "Barre Enchaînement Audio des Parties",
    desc: "Bandeau ⚡ ENCHAÎNEMENT AUDIO dans le mode Apprentissage par parties",
    icon: "⚡",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "partTemplatePicker",
    category: "studyHeader",
    label: "Sélecteur de Modèles de Parties",
    desc: "Menu déroulant permettant d'appliquer un modèle de partie à la création ou après création",
    icon: "🗂️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "savedWordOccurrences",
    category: "studyHeader",
    label: "Occurrences des Mots Enregistrés",
    desc: "Affiche les sourates et versets d'occurrence sous chaque mot enregistré dans Couleurs globales",
    icon: "📍",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "verseGroupsPanel",
    category: "studyHeader",
    label: "Groupes de Versets",
    desc: "Permet de créer des groupes et d'y ranger des versets depuis la fenêtre Couleurs & Groupes globaux",
    icon: "📚",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "wordTypesColoring",
    category: "studyHeader",
    label: "Types de Mots (Sujet, Verbe, Liaison…)",
    desc: "Permet de créer, modifier et appliquer des couleurs aux mots selon leur type grammatical ou sémantique",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeader",
    category: "studyHeader",
    label: "En-tête Vue Plein Écran (Complet)",
    desc: "Barre supérieure complète lors de l'étude d'un verset en plein écran",
    icon: "⛶",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderReturn",
    category: "studyHeader",
    label: "Bouton Mode Normal (Plein Écran)",
    desc: "Bouton ← MODE NORMAL / LISTE AYATS dans l'en-tête plein écran",
    icon: "↩️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderTitle",
    category: "studyHeader",
    label: "Badge Sourate & Verset (Plein Écran)",
    desc: "Indicateur central du nom de sourate et numéro de verset en plein écran",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderActions",
    category: "studyHeader",
    label: "Boutons 3D & Tajwid (Plein Écran)",
    desc: "Boutons Coran 3D 🎨 Tajwid et réglages rapides en haut à droite",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderStepper",
    category: "studyHeader",
    label: "Sélecteur de Verset ◀ ▶ (Plein Écran)",
    desc: "Navigation ◀ / menu déroulant verset / repères Mushaf / ▶",
    icon: "🔢",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderReciter",
    category: "studyHeader",
    label: "Bouton Récitateur (Plein Écran)",
    desc: "Sélecteur de récitateur dans la 2e ligne de l'en-tête plein écran",
    icon: "🎙️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "fsHeaderQuickOpts",
    category: "studyHeader",
    label: "Contrôles Police / Trad / Auto (Plein Écran)",
    desc: "Boutons A-/A+, TRAD, AUTO et plein écran navigateur",
    icon: "🔡",
    defaultVisible: true,
  }),

  // ── AYATS / READING ──
  Object.freeze({
    id: "ayatNumber",
    category: "ayat",
    label: "Numéro de Verset (Badge)",
    desc: "Pastille circulaire avec le numéro de verset dans la sourate",
    icon: "🔢",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatPageBadge",
    category: "ayat",
    label: "Badge Page Mushaf (P.xx)",
    desc: "Indicateur de page du Mushaf de Médine sous le numéro de verset",
    icon: "📄",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatPlayBtn",
    category: "ayat",
    label: "Bouton Lecture Audio du Verset",
    desc: "Bouton ▶ / ⏸ individuel pour lancer l'audio depuis ce verset",
    icon: "▶️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatMastery",
    category: "ayat",
    label: "Colonne de Maîtrise du Verset",
    desc: "Jauge de mémorisation, badge de maîtrise % et coche appris",
    icon: "📈",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatTranslation",
    category: "ayat",
    label: "Traduction du Verset",
    desc: "Bloc de traduction française ou multilingue sous le texte arabe",
    icon: "🌐",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatDividers",
    category: "ayat",
    label: "Démarcations Page, Hizb & Juz",
    desc: "Bannières et lignes séparatrices canoniques (◆ PAGE / ◆ HIZB / ◆ JUZ)",
    icon: "📏",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineGroupToolbar",
    category: "ayat",
    label: "Barre Groupes & Parties (Ayat)",
    desc: "Barre contextuelle affichée sur un verset sélectionné pour gérer ses groupes et parties",
    icon: "✂️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineGroupToggle",
    category: "ayat",
    label: "Bouton Icône Groupes & Parties (✂)",
    desc: "Bouton ✂ permettant d'afficher ou replier les contrôles inline de groupes et parties",
    icon: "✂️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineDiscoveryToggle",
    category: "ayat",
    label: "Bouton Découverte Mot à Mot (👁)",
    desc: "Bouton 👁 permettant d'activer la découverte progressive mot à mot directement dans l'ayat principale",
    icon: "👁️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineReviseToggle",
    category: "ayat",
    label: "Bouton Mots à Réviser (🔖)",
    desc: "Bouton 🔖 permettant de marquer des mots à réviser directement dans l'ayat principale (avec ou sans mode découverte)",
    icon: "🔖",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineTajweedToggle",
    category: "ayat",
    label: "Bouton Mode Tajwid Prioritaire (ت)",
    desc: "Bouton ت permettant d'activer le mode Tajwid directement dans l'ayat principale (prioritaire sur les autres couleurs de mots)",
    icon: "ت",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlineGroupFeedback",
    category: "ayat",
    label: "Bandeau Feedback Groupes (Ayat)",
    desc: "Notification contextuelle avec annulation après création, édition ou suppression d'un groupe",
    icon: "💬",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatDiscoveryPartsToggle",
    category: "ayat",
    label: "Bouton Groupes/Parties en Découverte",
    desc: "Bouton permettant de masquer ou afficher les cadres de parties et groupes uniquement en mode découverte inline",
    icon: "📦",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "minimalistGroupsToggle",
    category: "ayat",
    label: "Bouton Mode Minimaliste Groupes",
    desc: "Affiche uniquement le nom et la bordure des groupes et parties (sans boutons d'édition ni compteurs)",
    icon: "▫",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "ayatInlinePartDelete",
    category: "ayat",
    label: "Suppression Partie Inline",
    desc: "Boutons de suppression directe ou par clic des parties d'apprentissage directement dans le verset et en plein écran",
    icon: "🗑",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "inlineIconsPositionControl",
    category: "ayat",
    label: "Sélecteur Position Icônes Inline",
    desc: "Permet de placer les icônes inline à gauche, au centre ou à droite de chaque verset et en plein écran",
    icon: "↔️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "tooltipsToggle",
    category: "header",
    label: "Option Infobulles (Outils)",
    desc: "Interrupteur permettant d'activer ou désactiver globalement toutes les infobulles de l'application",
    icon: "💬",
    defaultVisible: true,
  }),

  // ── AUDIO PLAYER ──
  Object.freeze({
    id: "playerSurahTitle",
    category: "player",
    label: "Informations Sourate & Verset",
    desc: "Titre de sourate et compteur de verset dans le lecteur audio",
    icon: "ℹ️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerControls",
    category: "player",
    label: "Commandes Audio (Play, Précédent, Suivant)",
    desc: "Boutons de contrôle principal de lecture audio",
    icon: "⏯️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerLoop",
    category: "player",
    label: "Bouton Répétition en Boucle",
    desc: "Bouton de répétition ↺ pour la mémorisation audio ciblée",
    icon: "🔁",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerTajweedModal",
    category: "player",
    label: "Bouton Options Tajwid & Récitateur",
    desc: "Bouton circulaire 🎨 pour ouvrir les options audio et coach vocal",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerReciter",
    category: "player",
    label: "Bouton Sélecteur de Récitateur",
    desc: "Accès rapide au changement de récitateur dans la barre audio",
    icon: "🎙️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerSpeedSelect",
    category: "player",
    label: "Sélecteur de Vitesse Audio",
    desc: "Menu déroulant permettant d'ajuster la vitesse de récitation",
    icon: "⏩",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "playerProgressBar",
    category: "player",
    label: "Barre de Progression Audio",
    desc: "Timeline interactive et compteur de progression sous les contrôles du lecteur",
    icon: "📊",
    defaultVisible: true,
  }),

  // ── SIDEBAR ──
  Object.freeze({
    id: "sidebarSearch",
    category: "sidebar",
    label: "Recherche de Sourates",
    desc: "Champ de saisie pour filtrer les 114 sourates",
    icon: "🔎",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "sidebarSurahNumbers",
    category: "sidebar",
    label: "Numéros de Sourates",
    desc: "Numéros de 1 à 114 (ou étoiles) dans la liste latérale",
    icon: "№",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "sidebarArabicNames",
    category: "sidebar",
    label: "Noms des Sourates en Arabe",
    desc: "Calligraphie arabe de chaque sourate dans la liste",
    icon: "ع",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "sidebarSurahMeta",
    category: "sidebar",
    label: "Métadonnées de Révélation",
    desc: "Mention Mecquoise / Médinoise et décompte de versets",
    icon: "ℹ️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "sidebarMasteryBars",
    category: "sidebar",
    label: "Barres de Progression de Maîtrise",
    desc: "Jauges vertes/dorées sous chaque sourate dans le menu",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "sidebarArchitectureDoc",
    category: "sidebar",
    label: "Bouton Documentation Technique",
    desc: "Bouton d'accès au dossier d'architecture en bas de la barre latérale",
    icon: "📑",
    defaultVisible: true,
  }),

  // ── GUIDES & BANNERS ──
  Object.freeze({
    id: "beginnerBanner",
    category: "guides",
    label: "Bannière Guide Débutant",
    desc: "Conseils et astuces pas-à-pas sous la barre supérieure",
    icon: "💡",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "childLettersQuest",
    category: "guides",
    label: "Bannière Défi des 28 Lettres (Enfant)",
    desc: "Progression vers les 28 étoiles pour débloquer le Coran",
    icon: "🏰",
    defaultVisible: true,
  }),

  // ── CORAN 3D (MUSHAF WEBGL & CONTRÔLES INTERNES) ──
  Object.freeze({
    id: "quran3dAccess",
    category: "quran3d",
    label: "Bouton d'Accès Coran 3D (WebGL)",
    desc: "Bouton et raccourci d'ouverture du Coran 3D dans l'en-tête, les outils et l'accueil",
    icon: "🧊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dIndexBtn",
    category: "quran3d",
    label: "Bouton Index du Mushaf (3D)",
    desc: "Bouton 📖 INDEX DU MUSHAF pour naviguer parmi les 114 sourates en 3D",
    icon: "📖",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dPageInfo",
    category: "quran3d",
    label: "Compteur Pages & Marque-Page (3D)",
    desc: "Affichage PAGES X–Y / 604 et bouton marque-page 🔖 dans le Coran 3D",
    icon: "🔖",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dViewModeBtn",
    category: "quran3d",
    label: "Bascule Mode 3D / 2D",
    desc: "Bouton pour passer entre la vue WebGL 3D et la vue Mushaf 2D",
    icon: "🖥️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dTajweedBtn",
    category: "quran3d",
    label: "Bouton Règles Tajwid (3D)",
    desc: "Bouton 🎨 TAJWEED pour colorer les règles de récitation sur le Mushaf 3D",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dZoomControls",
    category: "quran3d",
    label: "Contrôles Zoom ± (3D)",
    desc: "Boutons −, pourcentage et + pour zoomer sur les pages du Coran 3D/2D",
    icon: "🔍",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dSceneControls",
    category: "quran3d",
    label: "Options Scène 3D (Bois, Réglages, Reset)",
    desc: "Boutons 🪵 BOIS, ⚙️ 3D et RESET VUE dans la barre supérieure du Coran 3D",
    icon: "🪵",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dPageArrows",
    category: "quran3d",
    label: "Flèches Tourner la Page (3D)",
    desc: "Boutons latéraux flottants ◀ et ▶ pour feuilleter le Mushaf 3D",
    icon: "◀",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dHintBar",
    category: "quran3d",
    label: "Barre d'Astuces Tactiles (3D)",
    desc: "Bandeau d'aide interactive en bas de la scène du Coran 3D",
    icon: "💡",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran3dAudioFooter",
    category: "quran3d",
    label: "Lecteur Audio & Barre de Pages (3D)",
    desc: "Barre inférieure de lecture audio, récitateur, curseur et saisie de page 1–604",
    icon: "🎧",
    defaultVisible: true,
  }),

  // ── SECONDARY PAGE HEADERS ──
  Object.freeze({
    id: "revHeader",
    category: "pageHeaders",
    label: "En-tête Page Révision (Complet)",
    desc: "Bandeau supérieur complet de la page Révision",
    icon: "✏️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revTitle",
    category: "pageHeaders",
    label: "Titre Page Révision",
    desc: "Titre ✏ RÉVISION et sous-titre exercices d'écriture",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revStats",
    category: "pageHeaders",
    label: "Statistiques En-tête Révision",
    desc: "Pastilles Appris, Parfaits, À débuter et À réviser",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revFilterTabs",
    category: "pageHeaders",
    label: "Onglets Filtres Révision",
    desc: "Boutons Carte & Maîtrise, Exercices, À réviser, Évolution et Questions",
    icon: "🗂️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revSurahHeaders",
    category: "pageHeaders",
    label: "En-têtes de Sourates (Révision)",
    desc: "Bandeaux d'accordéon par sourate dans la vue Exercices de Révision",
    icon: "📑",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "prononHeader",
    category: "pageHeaders",
    label: "En-tête Page Prononciation (Complet)",
    desc: "Bandeau supérieur complet de la page Lettres & Makhârij",
    icon: "🗣️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "prononHeaderTitle",
    category: "pageHeaders",
    label: "Titre Arabe Prononciation",
    desc: "Calligraphie arabe مَخَارِجُ الحُرُوفِ وَالتَّجْوِيد",
    icon: "ع",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "prononHeaderMeta",
    category: "pageHeaders",
    label: "Glossaire & Sous-titre Prononciation",
    desc: "Bouton 📚 Glossaire, bouton Défi et sous-titre Points d'articulation",
    icon: "📚",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "prononTabs",
    category: "pageHeaders",
    label: "Onglets Page Prononciation",
    desc: "Onglets Lettres, Lettres Graves, Voyelles et Règles de Tajwid",
    icon: "🔤",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "dashHeader",
    category: "pageHeaders",
    label: "En-tête Tableau de Bord (Complet)",
    desc: "Bandeau supérieur complet de la page Tableau de bord",
    icon: "📈",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "dashHeaderTitle",
    category: "pageHeaders",
    label: "Titre & Date Tableau de Bord",
    desc: "Titre TABLEAU DE BORD et date du jour",
    icon: "📅",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "dashHeaderActions",
    category: "pageHeaders",
    label: "Actions & Calligraphie Tableau de Bord",
    desc: "Bouton Personnaliser et calligraphie وَرَتِّلِ الْقُرْآنَ",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "dashWidgetTitles",
    category: "pageHeaders",
    label: "Titres des Sections Tableau de Bord",
    desc: "En-têtes de titres au-dessus des widgets du Tableau de bord",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "collHeader",
    category: "pageHeaders",
    label: "En-tête Collections & Recherche (Complet)",
    desc: "Bandeau supérieur complet de la page Collections & Concordance",
    icon: "🗂️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "collTitle",
    category: "pageHeaders",
    label: "Titre Collections & Compteur",
    desc: "Titre COLLECTIONS & RECHERCHE et décompte d'ayats",
    icon: "🏷️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "collArabicLabel",
    category: "pageHeaders",
    label: "Calligraphie Collections (مَجْمُوعَاتٌ)",
    desc: "Mot arabe décoratif à droite de l'en-tête Collections",
    icon: "ع",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "collTabs",
    category: "pageHeaders",
    label: "Onglets Page Collections",
    desc: "Onglets Collections, Parties similaires, Filtrer et Recherche Coran",
    icon: "📑",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "concordModeTabs",
    category: "pageHeaders",
    label: "Onglets Modes Concordance",
    desc: "Modes de recherche Exact, Mot, Flou, Début, Fin et Séquences",
    icon: "🔍",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "glossaireHeader",
    category: "pageHeaders",
    label: "En-tête Page Glossaire",
    desc: "Bandeau éditorial, titre, recherche et catégories du Glossaire",
    icon: "📖",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "offlineHeader",
    category: "pageHeaders",
    label: "En-tête Gestionnaire Hors-Ligne",
    desc: "Titre, statut réseau et bouton Actualiser de la page Hors-ligne",
    icon: "💾",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "recordingsHeader",
    category: "pageHeaders",
    label: "En-tête Enregistrements Vocaux",
    desc: "Titre, filtre et actualisation de la page Enregistrements",
    icon: "🎙️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "quran2dTopbar",
    category: "pageHeaders",
    label: "Barre Supérieure Livre Mushaf 2D",
    desc: "Bandeau supérieur avec retour sourates, sélecteur et signet dans le livre 2D",
    icon: "📕",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "masteryGuideHeader",
    category: "pageHeaders",
    label: "En-tête Guide Maîtrise d'un Ayat",
    desc: "Titre, présentation et raccourci vers la carte de maîtrise",
    icon: "🎯",
    defaultVisible: true,
  }),
  // ── RECENT LEARNING, TRAINING & HISTORY SPACES ──
  Object.freeze({
    id: "learningMapOverview",
    category: "learningSpaces",
    label: "Vue d'Ensemble de la Carte d'Apprentissage",
    desc: "Résumé global, maîtrise, ayats appris, révisions et répartition des sourates",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapProgress",
    category: "learningSpaces",
    label: "Progression Globale de la Carte",
    desc: "Barre de progression globale de la maîtrise des sourates",
    icon: "📈",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapFilters",
    category: "learningSpaces",
    label: "Filtres, Recherche & Affichage de la Carte",
    desc: "Filtres par état, recherche, tri et choix Carte / Liste / Comparer",
    icon: "🔎",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapComparison",
    category: "learningSpaces",
    label: "Comparateur de Progression des Sourates",
    desc: "Sélection et comparaison de deux à cinq sourates sur une période commune",
    icon: "⇄",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapCanvas",
    category: "learningSpaces",
    label: "Carte Interactive des Sourates",
    desc: "Tuiles des 114 sourates, état d'apprentissage et sélection d'un détail",
    icon: "🗺️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapLegend",
    category: "learningSpaces",
    label: "Légende des Niveaux de Révision",
    desc: "Correspondance entre couleurs et niveaux de révision",
    icon: "🎨",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapList",
    category: "learningSpaces",
    label: "Liste Détaillée des Sourates",
    desc: "Accordéons des sourates et rubans de maîtrise des ayats",
    icon: "📋",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "trainingHero",
    category: "learningSpaces",
    label: "En-tête du Centre d'Entraînement",
    desc: "Présentation du moteur d'apprentissage et statistiques générales",
    icon: "🎓",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "trainingTypeControls",
    category: "learningSpaces",
    label: "Filtres du Centre d'Entraînement",
    desc: "Titre de la sélection d'exercices et filtre À réviser / Actualiser",
    icon: "🎛️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "trainingActivities",
    category: "learningSpaces",
    label: "Exercices d'Entraînement par Type",
    desc: "Cartes d'activités indépendantes avec niveau, historique et recommandations",
    icon: "🧩",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "trainingMemorizationPlan",
    category: "learningSpaces",
    label: "Plan de Mémorisation",
    desc: "Panneau de planification de la mémorisation et des révisions",
    icon: "🗓️",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "trainingQuickLinks",
    category: "learningSpaces",
    label: "Accès Rapides Révision & Quiz",
    desc: "Raccourcis vers la révision classique et le quiz général",
    icon: "🚀",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revisionMetadataHeader",
    category: "learningSpaces",
    label: "En-tête Métadonnées Historiques & Révisions",
    desc: "Titre, présentation et retour au tableau de bord de l'espace de suivi",
    icon: "🧾",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revisionMetadataExplorer",
    category: "learningSpaces",
    label: "Explorateur des Métadonnées & Révisions",
    desc: "Widget complet de recherche historique, révisions chronologiques et agrégations",
    icon: "📚",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revisionMetadataExplorerTabs",
    category: "learningSpaces",
    label: "Onglets de l'Explorateur Historique",
    desc: "Navigation À réviser par date, métadonnées historiques d'un ayat et agrégations",
    icon: "📑",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revisionMetadataExplorerSummary",
    category: "learningSpaces",
    label: "Résumé Global de l'Explorateur",
    desc: "Synthèse Coran, ayats appris et nombre total de lectures",
    icon: "📊",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "learningMapSurahInsights",
    category: "learningSpaces",
    label: "Indicateurs Détaillés de la Sourate",
    desc: "Chronologie de maîtrise, révisions et projection de mémorisation de la sourate sélectionnée",
    icon: "📉",
    defaultVisible: true,
  }),
  Object.freeze({
    id: "revisionMetadataAyatModal",
    category: "learningSpaces",
    label: "Fenêtre Détail Historique d'un Ayat",
    desc: "Panneau détaillé des premières et dernières lectures, apprentissages, mots, révisions et résultats",
    icon: "🔎",
    defaultVisible: true,
  }),
]);

/**
 * Pure generator returning the default visibility map (all true).
 */
export const getDefaultUiVisibility = () => {
  const map = {};
  UI_ELEMENTS.forEach((item) => {
    map[item.id] = item.defaultVisible;
  });
  return Object.freeze(map);
};

const buildPresetConfig = (overrides = {}) =>
  Object.freeze({
    ...getDefaultUiVisibility(),
    ...overrides,
  });

export const UI_PRESETS = Object.freeze({
  all: Object.freeze({
    id: "all",
    name: "Tout Afficher (Complet)",
    description: `Active l'ensemble des ${UI_ELEMENTS.length} éléments de l'interface sans restriction`,
    icon: "👁️",
    config: getDefaultUiVisibility(),
  }),
  zen: Object.freeze({
    id: "zen",
    name: "Mode Zen (Lecture Épurée)",
    description: "Masque les boutons secondaires, jauges et bannières pour une immersion totale",
    icon: "🧘",
    config: buildPresetConfig({
      headerVoice: false,
      headerCompact: false,
      headerPwaInstall: false,
      headerAccount: false,
      surahMeta: false,
      surahMastery: false,
      surahActionsBar: false,
      partNavMeta: false,
      studyRecencyBar: false,
      studyVerseMastery: false,
      studyVersePage: false,
      studyChainBar: false,
      fsHeaderQuickOpts: false,
      ayatPageBadge: false,
      ayatPlayBtn: false,
      ayatMastery: false,
      ayatDividers: false,
      playerLoop: false,
      playerTajweedModal: false,
      playerReciter: false,
      sidebarSurahMeta: false,
      sidebarMasteryBars: false,
      sidebarArchitectureDoc: false,
      beginnerBanner: false,
      childLettersQuest: false,
      quran3dViewModeBtn: false,
      quran3dTajweedBtn: false,
      quran3dZoomControls: false,
      quran3dSceneControls: false,
      quran3dHintBar: false,
      revStats: false,
      collArabicLabel: false,
      dashHeaderActions: false,
    }),
  }),
  minimal: Object.freeze({
    id: "minimal",
    name: "Mode Minimaliste",
    description: "Conserve uniquement le texte arabe sacré, la navigation et la traduction",
    icon: "🌿",
    config: buildPresetConfig({
      headerLogo: false,
      headerVoice: false,
      headerCompact: false,
      headerPwaInstall: false,
      headerUxBadge: false,
      headerAccount: false,
      surahMeta: false,
      surahMastery: false,
      surahActionsBar: false,
      partNavMeta: false,
      partNavCrossStrip: false,
      studyRecencyBar: false,
      studyVerseMastery: false,
      studyVersePage: false,
      studyModeInnerHeaders: false,
      studyChainBar: false,
      fsHeaderActions: false,
      fsHeaderQuickOpts: false,
      ayatPageBadge: false,
      ayatPlayBtn: false,
      ayatMastery: false,
      ayatDividers: false,
      playerSurahTitle: false,
      playerLoop: false,
      playerTajweedModal: false,
      playerReciter: false,
      sidebarSurahMeta: false,
      sidebarMasteryBars: false,
      sidebarArchitectureDoc: false,
      beginnerBanner: false,
      childLettersQuest: false,
      quran3dPageInfo: false,
      quran3dViewModeBtn: false,
      quran3dTajweedBtn: false,
      quran3dZoomControls: false,
      quran3dSceneControls: false,
      quran3dHintBar: false,
      quran3dAudioFooter: false,
      revStats: false,
      prononHeaderMeta: false,
      dashHeaderActions: false,
      dashWidgetTitles: false,
      collArabicLabel: false,
    }),
  }),
  audioFocus: Object.freeze({
    id: "audioFocus",
    name: "Focus Audio & Récitation",
    description: "Priorise les commandes d'écoute, le récitateur, la répétition et le coach vocal",
    icon: "🎧",
    config: buildPresetConfig({
      surahMastery: false,
      ayatMastery: false,
      studyVerseMastery: false,
      sidebarMasteryBars: false,
      sidebarArchitectureDoc: false,
      beginnerBanner: false,
      childLettersQuest: false,
      quran3dSceneControls: false,
      quran3dHintBar: false,
    }),
  }),
});

/**
 * Pure predicate checking whether a given element is visible in the visibility map.
 * Defaults to true if the element is not explicitly set to false.
 */
export const isElementVisible = (visibilityMap, elementId) => {
  if (!visibilityMap || typeof visibilityMap !== "object") return true;
  return visibilityMap[elementId] !== false;
};

/**
 * Pure function toggling a single element's visibility.
 */
export const toggleElement = (visibilityMap = {}, elementId) =>
  trySync(
    () => {
      const current = isElementVisible(visibilityMap, elementId);
      return Object.freeze({
        ...visibilityMap,
        [elementId]: !current,
      });
    },
    visibilityMap,
    { code: ERROR_CODES.UI_VISIBILITY_ERROR, elementId }
  ).value;

/**
 * Pure function setting an element's visibility explicitly.
 */
export const setElement = (visibilityMap = {}, elementId, visible = true) =>
  trySync(
    () =>
      Object.freeze({
        ...visibilityMap,
        [elementId]: Boolean(visible),
      }),
    visibilityMap,
    { code: ERROR_CODES.UI_VISIBILITY_ERROR, elementId, visible }
  ).value;

/**
 * Pure function setting all elements in a category to visible or hidden.
 */
export const setCategoryVisibility = (visibilityMap = {}, categoryId, visible = true) =>
  trySync(
    () => {
      const next = { ...visibilityMap };
      UI_ELEMENTS.filter((el) => el.category === categoryId).forEach((el) => {
        next[el.id] = Boolean(visible);
      });
      return Object.freeze(next);
    },
    visibilityMap,
    { code: ERROR_CODES.UI_VISIBILITY_ERROR, categoryId, visible }
  ).value;

/**
 * Pure function setting all elements to visible or hidden.
 * Accepts either (visible) or (visibilityMap, visible).
 */
export const setAllElementsVisibility = (visibleOrMap = true, maybeVisible) => {
  const targetVisible =
    maybeVisible !== undefined ? Boolean(maybeVisible) : Boolean(visibleOrMap);
  const next = {};
  UI_ELEMENTS.forEach((el) => {
    next[el.id] = targetVisible;
  });
  return Object.freeze(next);
};

/**
 * Pure function applying a predefined preset.
 */
export const applyPreset = (presetId = "all") => {
  const preset = UI_PRESETS[presetId];
  if (preset && preset.config) {
    return preset.config;
  }
  return getDefaultUiVisibility();
};

/**
 * Pure calculation of statistics about active visibility.
 */
export const getVisibilityStats = (visibilityMap = {}) => {
  const total = UI_ELEMENTS.length;
  const visible = UI_ELEMENTS.filter((el) => isElementVisible(visibilityMap, el.id)).length;
  const hidden = total - visible;
  const percent = Math.round((visible / total) * 100);
  return Object.freeze({
    total,
    visible,
    hidden,
    percent,
    pct: percent,
  });
};

/**
 * Pure function returning elements for a specific category.
 */
export const getElementsByCategory = (categoryId) =>
  Object.freeze(UI_ELEMENTS.filter((el) => el.category === categoryId));

/**
 * Pure search over UI elements by query string (matches label, desc, category, or id).
 * Accepts either (query) or (elementsList, query).
 */
export const searchUiElements = (queryOrList = "", maybeQuery) => {
  const list = Array.isArray(queryOrList) ? queryOrList : UI_ELEMENTS;
  const rawQuery = Array.isArray(queryOrList) ? maybeQuery : queryOrList;
  const q = String(rawQuery || "").trim().toLowerCase();
  if (!q) return Object.freeze([...list]);
  return Object.freeze(
    list.filter(
      (el) =>
        el.label.toLowerCase().includes(q) ||
        el.desc.toLowerCase().includes(q) ||
        el.category.toLowerCase().includes(q) ||
        el.id.toLowerCase().includes(q)
    )
  );
};

/**
 * Frozen O(1) lookup table mapping elementId -> metadata object.
 */
export const UI_ELEMENTS_BY_ID = Object.freeze(
  UI_ELEMENTS.reduce((acc, el) => {
    acc[el.id] = el;
    return acc;
  }, {})
);

const SHORT_ELEMENT_LABELS = Object.freeze({
  // Header
  headerBar: "En-tête App",
  headerMenuBtn: "Menu ☰",
  headerLogo: "Logo",
  headerNav: "Navigation",
  headerNavRevisionMetadata: "Révisions",
  headerNavAyatMastery: "Maîtrise",
  headerNavGlobalColorsGroups: "Global",
  headerNavHistory: "Historique",
  headerPwaInstall: "Installer",
  headerVoice: "Micro",
  headerCompact: "Compact",
  headerUxBadge: "Profil UX",
  headerToolsBtn: "Outils",
  headerQuranPerformance: "Perf Coran",
  headerAccount: "Compte",
  headerBarsToggle: "Barres",
  headerActions: "Outils Header",
  // Surah Header & Navigator
  surahHeaderCard: "Carte Sourate",
  surahNavigation: "Nav. Sourate",
  surahTitle: "Titre Sourate",
  surahMeta: "Métadonnées",
  surahMastery: "Maîtrise",
  surahBismillah: "Basmala",
  surahActionsBar: "Barre Actions",
  surahActJump: "Verset",
  surahActTajweed: "Tajwid",
  surahActLang: "Traduction",
  surahActUx: "Profil",
  surahActOptions: "Affichage",
  surahActFilter: "Filtrer",
  surahActRoot: "Racine",
  surahRootInfoTab: "Infos Racines",
  partNavigatorBar: "Barre Repères",
  partNavArrows: "Flèches",
  partNavSelector: "№ & Boucle",
  partNavMeta: "Badges",
  partNavCrossStrip: "Multi-Sourates",
  hizbJourneyNavigator: "Parcours HIZB",
  hizbJourneyUnitToggle: "PAGE / ¼ HIZB",
  hizbJourneyStepSelector: "Choisir l'étape",
  hizbJourneyStepControls: "Étape ← →",
  hizbJourneyHint: "Aide Parcours",
  hizbJourneyProgress: "Progression HIZB",
  studyRecencyBar: "Ancienneté",
  surahTimestampsIndicator: "Timestamps",
  versePresentationPicker: "Style versets",
  // Study Headers
  studyHeaderWrapper: "En-tête Étude",
  submenuAnimationToggle: "Anim. sous-menu",
  studyModeTabs: "Onglets Étude",
  studyVerseMastery: "Maîtrise",
  studyVersePage: "Page P.x",
  studyModesBtn: "Modes ▾",
  studyAutoScrollToggle: "Scroll Auto",
  studyModeInnerHeaders: "Sous-En-têtes",
  studyChainBar: "Enchaînement",
  partTemplatePicker: "Modèles",
  savedWordOccurrences: "Occurrences",
  verseGroupsPanel: "Groupes V.",
  fsHeader: "En-tête Grand",
  fsHeaderReturn: "Retour",
  fsHeaderTitle: "Titre Grand",
  fsHeaderActions: "Actions 3D/Taj",
  fsHeaderStepper: "Verset ◀ ▶",
  fsHeaderReciter: "Récitateur",
  fsHeaderQuickOpts: "Contrôles",
  // Ayats
  ayatNumber: "№ Verset",
  ayatPageBadge: "Page P.xx",
  ayatPlayBtn: "Audio Verset",
  ayatMastery: "Maîtrise Verset",
  ayatTranslation: "Traduction",
  ayatDividers: "Démarcations",
  ayatInlineGroupToolbar: "Barre Groupes",
  ayatInlineGroupToggle: "Icône ✂",
  ayatInlineDiscoveryToggle: "Découverte 👁",
  ayatInlineReviseToggle: "À réviser 🔖",
  ayatInlineTajweedToggle: "Mode Tajwid ت",
  ayatInlineGroupFeedback: "Feedback Grp.",
  ayatDiscoveryPartsToggle: "Part./Grp. Déc.",
  minimalistGroupsToggle: "Grp. Minimaliste",
  ayatInlinePartDelete: "Suppr. Partie",
  inlineIconsPositionControl: "Pos. Icônes",
  tooltipsToggle: "Infobulles",
  // Player
  playerSurahTitle: "Infos Lecteur",
  playerControls: "Commandes Audio",
  playerLoop: "Répétition",
  playerTajweedModal: "Options Tajwid",
  playerReciter: "Récitateur",
  playerSpeedSelect: "Vitesse",
  playerProgressBar: "Timeline",
  // Sidebar
  sidebarSearch: "Recherche",
  sidebarSurahNumbers: "№ Sourates",
  sidebarArabicNames: "Noms Arabes",
  sidebarSurahMeta: "Méta Sourate",
  sidebarMasteryBars: "Barres Maîtrise",
  sidebarArchitectureDoc: "Doc Technique",
  // Guides
  beginnerBanner: "Guide Débutant",
  childLettersQuest: "Défi 28 Lettres",
  // Quran 3D
  quran3dAccess: "Coran 3D",
  quran3dIndexBtn: "Index Mushaf",
  quran3dPageInfo: "Pages & Signet",
  quran3dViewModeBtn: "Mode 3D/2D",
  quran3dTajweedBtn: "Tajwid 3D",
  quran3dZoomControls: "Zoom ±",
  quran3dSceneControls: "Scène 3D",
  quran3dPageArrows: "Flèches Page",
  quran3dHintBar: "Astuces 3D",
  quran3dAudioFooter: "Audio & Pages",
  // Secondary Page Headers
  revHeader: "En-tête Révision",
  revTitle: "Titre Révision",
  revStats: "Stats Révision",
  revFilterTabs: "Filtres Révision",
  revSurahHeaders: "Sourates Rév.",
  prononHeader: "En-tête Lettres",
  prononHeaderTitle: "Titre Arabe",
  prononHeaderMeta: "Glossaire/Méta",
  prononTabs: "Onglets Lettres",
  dashHeader: "En-tête Bilan",
  dashHeaderTitle: "Titre Bilan",
  dashHeaderActions: "Actions Bilan",
  dashWidgetTitles: "Titres Widgets",
  collHeader: "En-tête Coll.",
  collTitle: "Titre Coll.",
  collArabicLabel: "Arabe Coll.",
  collTabs: "Onglets Coll.",
  concordModeTabs: "Modes Rech.",
  glossaireHeader: "En-tête Gloss.",
  offlineHeader: "En-tête Offline",
  recordingsHeader: "En-tête Audio",
  quran2dTopbar: "Barre Livre 2D",
  masteryGuideHeader: "En-tête Maîtrise",
  // Learning map & training
  learningMapOverview: "Vue d'ensemble",
  learningMapProgress: "Progression",
  learningMapFilters: "Filtres Carte",
  learningMapComparison: "Comparer",
  learningMapCanvas: "Carte Sourates",
  learningMapLegend: "Légende",
  learningMapList: "Liste Sourates",
  trainingHero: "En-tête Entraînement",
  trainingTypeControls: "Filtres Exercices",
  trainingActivities: "Exercices",
  trainingMemorizationPlan: "Plan Mémorisation",
  trainingQuickLinks: "Accès Révision/Quiz",
  // History & revision metadata
  revisionMetadataHeader: "En-tête Historique",
  revisionMetadataExplorer: "Explorateur Historique",
  revisionMetadataExplorerTabs: "Onglets Historique",
  revisionMetadataExplorerSummary: "Résumé Historique",
  learningMapSurahInsights: "Indicateurs Sourate",
  revisionMetadataAyatModal: "Détail Historique Ayat",
});

/**
 * Pure getter for element metadata by ID. Returns null if unknown.
 */
export const getElementMeta = (elementId) => {
  if (!elementId || typeof elementId !== "string") return null;
  return UI_ELEMENTS_BY_ID[elementId] || null;
};

/**
 * Pure getter returning a compact, mobile-friendly label for inline + / - controls.
 */
export const getShortElementLabel = (elementId) => {
  if (!elementId || typeof elementId !== "string") return "";
  if (SHORT_ELEMENT_LABELS[elementId]) return SHORT_ELEMENT_LABELS[elementId];
  const meta = getElementMeta(elementId);
  return meta ? meta.label : elementId;
};

/**
 * Pure state resolver for inline UI editing slots.
 * Guarantees deterministic rendering booleans for normal mode vs direct edit mode.
 */
export const getElementSlotState = (
  visibilityMap,
  elementId,
  uiEditMode = false,
  allowPlaceholder = true
) => {
  const fallback = Object.freeze({
    elementId: String(elementId || ""),
    meta: null,
    shortLabel: String(elementId || ""),
    isVisible: true,
    isEditMode: Boolean(uiEditMode),
    shouldRenderContent: true,
    shouldRenderGhost: false,
    showRemoveControl: Boolean(uiEditMode),
  });

  return trySync(
    () => {
      if (!elementId || typeof elementId !== "string") {
        throw createAppError(
          ERROR_CODES.UI_VISIBILITY_ERROR,
          "Identifiant d'élément UI invalide",
          { elementId }
        );
      }
      const visible = isElementVisible(visibilityMap, elementId);
      const editActive = Boolean(uiEditMode);
      const meta = getElementMeta(elementId);
      const shortLabel = getShortElementLabel(elementId);

      return Object.freeze({
        elementId,
        meta,
        shortLabel,
        isVisible: visible,
        isEditMode: editActive,
        shouldRenderContent: visible,
        shouldRenderGhost: editActive && !visible && Boolean(allowPlaceholder),
        showRemoveControl: editActive && visible,
      });
    },
    fallback,
    { code: ERROR_CODES.UI_VISIBILITY_ERROR, elementId, uiEditMode }
  ).value;
};

