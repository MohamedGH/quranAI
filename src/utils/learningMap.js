export const LEARNING_MAP_STATUS = Object.freeze({
  TO_REVISE: "toRevise",
  MASTERED: "mastered",
  IN_PROGRESS: "inProgress",
  NOT_STARTED: "notStarted",
});

export const LEARNING_MAP_STATUS_META = Object.freeze({
  toRevise: Object.freeze({
    label: "À réviser",
    shortLabel: "À revoir",
    color: "#ff7eb3",
    background: "rgba(255,126,179,.13)",
    border: "rgba(255,126,179,.58)",
  }),
  mastered: Object.freeze({
    label: "Maîtrisée",
    shortLabel: "Maîtrisée",
    color: "var(--green)",
    background: "rgba(76,175,129,.14)",
    border: "rgba(76,175,129,.55)",
  }),
  inProgress: Object.freeze({
    label: "En cours",
    shortLabel: "En cours",
    color: "var(--teal2)",
    background: "rgba(62,184,160,.12)",
    border: "rgba(62,184,160,.5)",
  }),
  notStarted: Object.freeze({
    label: "À découvrir",
    shortLabel: "À découvrir",
    color: "var(--text3)",
    background: "var(--surface2)",
    border: "var(--border2)",
  }),
});

export function getSurahLearningStatus(surah = {}) {
  const total = Math.max(0, Number(surah.total) || 0);
  const learned = Math.max(0, Number(surah.learned) || 0);
  const toReviseCount = Math.max(0, Number(surah.toReviseCount) || 0);
  const masteryPct = Math.max(0, Math.min(100, Number(surah.masteryPct) || 0));
  const questioned = Math.max(0, Number(surah.questioned) || 0);
  const started = Math.max(0, Number(surah.started) || 0);

  if (toReviseCount > 0) return LEARNING_MAP_STATUS.TO_REVISE;
  if (total > 0 && learned >= total) return LEARNING_MAP_STATUS.MASTERED;
  if (learned > 0 || masteryPct > 0 || questioned > 0 || started > 0) return LEARNING_MAP_STATUS.IN_PROGRESS;
  return LEARNING_MAP_STATUS.NOT_STARTED;
}

export function filterAndSortLearningSurahs(
  surahStats = [],
  { filterMode = "all", searchQuery = "", sortMode = "number" } = {}
) {
  const query = String(searchQuery || "").trim().toLocaleLowerCase();
  let result = (Array.isArray(surahStats) ? surahStats : []).filter((surah) => {
    const status = surah.status || getSurahLearningStatus(surah);
    if (filterMode !== "all" && status !== filterMode) return false;
    if (!query) return true;
    const searchable = [surah.sn, surah.ename, surah.name]
      .filter((value) => value !== null && value !== undefined)
      .join(" ")
      .toLocaleLowerCase();
    return searchable.includes(query);
  });

  result = [...result];
  if (sortMode === "masteryAsc") {
    result.sort((a, b) => a.masteryPct - b.masteryPct || a.sn - b.sn);
  } else if (sortMode === "masteryDesc") {
    result.sort((a, b) => b.masteryPct - a.masteryPct || a.sn - b.sn);
  } else if (sortMode === "revisionDesc") {
    result.sort((a, b) => b.toReviseCount - a.toReviseCount || a.sn - b.sn);
  } else {
    result.sort((a, b) => a.sn - b.sn);
  }
  return result;
}
