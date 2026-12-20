import { parseQuranRoute } from "./routeManager.js";
import { SURAH_INFO } from "./arabicUtils.js";

export const NAVIGATION_HISTORY_LIMIT = 40;
export const NAVIGATION_HISTORY_STORAGE_PREFIX = "quranai-navigation-history:v1:";

const PAGE_META = Object.freeze({
  quran: { title: "Coran", icon: "📖" },
  prononciation: { title: "Prononciation", icon: "🔤" },
  glossaire: { title: "Glossaire", icon: "📚" },
  dashboard: { title: "Tableau de bord", icon: "📊" },
  training: { title: "Entraînement", icon: "🎯" },
  concordance: { title: "Concordance", icon: "🔎" },
  collections: { title: "Collections", icon: "🗂️" },
  revision: { title: "Révisions", icon: "🔁" },
  "revision-metadata": { title: "Historique des révisions", icon: "🕘" },
  "maitrise-ayat": { title: "Maîtrise des ayats", icon: "🏅" },
  offline: { title: "Mode hors ligne", icon: "📥" },
  recordings: { title: "Enregistrements", icon: "🎙️" },
  book: { title: "Coran — lecture livre", icon: "📕" },
  book3d: { title: "Coran 3D", icon: "🧊" },
});

const isSafeInternalPath = (path) =>
  typeof path === "string" &&
  path.startsWith("/") &&
  !path.startsWith("//") &&
  !path.includes("\\") &&
  !/^[a-z][a-z0-9+.-]*:/i.test(path);

export const getNavigationHistoryStorageKey = (scope = "guest") => {
  const normalizedScope = String(scope || "guest")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100) || "guest";
  return NAVIGATION_HISTORY_STORAGE_PREFIX + normalizedScope;
};

export const normalizeNavigationHistory = (value) => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry) => entry && isSafeInternalPath(entry.path))
    .map((entry) => ({
      path: entry.path.slice(0, 1200),
      title: String(entry.title || "Page visitée").slice(0, 120),
      subtitle: String(entry.subtitle || "").slice(0, 160),
      icon: String(entry.icon || "🧭").slice(0, 8),
      visitedAt: Number.isFinite(Number(entry.visitedAt)) ? Number(entry.visitedAt) : 0,
    }))
    .slice(-NAVIGATION_HISTORY_LIMIT);
};

export const createNavigationHistoryEntry = (location = {}, now = Date.now()) => {
  const pathname = String(location.pathname || "/quran");
  const search = String(location.search || "");
  const path = pathname + search;
  if (!isSafeInternalPath(pathname) || (search && !search.startsWith("?")) || !isSafeInternalPath(path)) {
    return null;
  }

  const route = parseQuranRoute(pathname, search);
  let title = "Page visitée";
  let subtitle = "";
  let icon = "🧭";

  if (route.isBook3D) {
    title = PAGE_META.book3d.title;
    icon = PAGE_META.book3d.icon;
  } else if (route.isBook2D) {
    title = PAGE_META.book.title;
    icon = PAGE_META.book.icon;
  } else if (route.activePage === "quran") {
    icon = PAGE_META.quran.icon;
    if (route.surahNum) {
      const surah = SURAH_INFO.find((item) => item.n === route.surahNum);
      title = surah ? surah.en : "Sourate " + route.surahNum;
      if (route.ayatNum) title += " · Verset " + route.ayatNum;
      subtitle = surah ? surah.ar : "Lecture du Coran";
    } else if (route.mode === "page" && route.page) {
      title = "Coran · Page " + route.page;
    } else if (route.mode === "hizb" && route.hizb) {
      title = "Coran · Hizb " + route.hizb;
    } else if (route.mode === "quarter" && route.quarter) {
      title = "Coran · Quart de hizb " + route.quarter;
    } else if (route.mode === "juz" && route.juz) {
      title = "Coran · Juz " + route.juz;
    } else {
      title = "Coran · Accueil";
    }
  } else {
    const meta = PAGE_META[route.activePage];
    if (meta) {
      title = meta.title;
      icon = meta.icon;
    } else {
      title = String(route.activePage || "Page visitée")
        .replace(/[-_]+/g, " ")
        .replace(/^\w/, (letter) => letter.toUpperCase());
    }
    if (route.activePage === "glossaire" && route.glossaryTermId) {
      subtitle = "Terme : " + route.glossaryTermId;
    }
  }

  return {
    path,
    title,
    subtitle,
    icon,
    visitedAt: Number(now) || Date.now(),
  };
};

export const recordNavigationHistoryEntry = (history, entry, action = "PUSH") => {
  if (!entry || !isSafeInternalPath(entry.path)) return normalizeNavigationHistory(history);
  const current = normalizeNavigationHistory(history);
  const nextEntry = {
    path: entry.path,
    title: String(entry.title || "Page visitée"),
    subtitle: String(entry.subtitle || ""),
    icon: String(entry.icon || "🧭"),
    visitedAt: Number(entry.visitedAt) || Date.now(),
  };

  if (action === "REPLACE") {
    if (!current.length) return [nextEntry];
    return current.slice(0, -1).concat(nextEntry).slice(-NAVIGATION_HISTORY_LIMIT);
  }

  // Keep one entry per destination. Restoring a page from the history panel
  // uses PUSH navigation, while browser back/forward uses POP; both should
  // promote an existing destination instead of creating duplicate buttons.
  const matchIndex = current.findIndex((item) => item.path === nextEntry.path);
  if (matchIndex >= 0) {
    const next = current.slice();
    next.splice(matchIndex, 1);
    next.push(nextEntry);
    return next.slice(-NAVIGATION_HISTORY_LIMIT);
  }

  return current.concat(nextEntry).slice(-NAVIGATION_HISTORY_LIMIT);
};
