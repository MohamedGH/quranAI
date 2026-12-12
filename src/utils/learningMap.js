import { getQuestionType } from "./questionTypes.js";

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

const DAY_MS = 24 * 60 * 60 * 1000;

function getTrainingEventsForSurah(surahNum, trainingState = {}, learnData = {}) {
  const eventsByKey = new Map();
  const addEvent = (event) => {
    const sn = Number(event?.surahNum);
    const ayat = Number(event?.ayatNum);
    const date = event?.at ? new Date(event.at) : null;
    const quality = Number(event?.quality);
    if (sn !== Number(surahNum) || !Number.isInteger(ayat) || ayat < 1 || ayat > 286 ||
        !date || Number.isNaN(date.getTime()) || !Number.isInteger(quality) || quality < 0 || quality > 5) return;
    const at = date.toISOString();
    const source = String(event.source || "manual");
    const key = [sn, ayat, at, source].join(":");
    if (!eventsByKey.has(key)) {
      eventsByKey.set(key, {
        id: String(event.id || key),
        surahNum: sn,
        ayatNum: ayat,
        quality,
        scorePct: event.scorePct !== null && event.scorePct !== undefined && Number.isFinite(Number(event.scorePct)) ? Math.max(0, Math.min(100, Number(event.scorePct))) : null,
        at,
        source,
      });
    }
  };

  (Array.isArray(trainingState.reviewHistory) ? trainingState.reviewHistory : []).forEach(addEvent);
  Object.entries(trainingState.attempts || {}).forEach(([type, attempts]) => {
    (Array.isArray(attempts) ? attempts : []).forEach((attempt) => {
      if (!attempt || typeof attempt.correct !== "boolean") return;
      addEvent({
        id: attempt.id,
        surahNum: attempt.surahNum,
        ayatNum: attempt.ayatNum,
        quality: attempt.correct ? 4 : 1,
        at: attempt.at,
        source: type,
      });
    });
  });
  Object.entries(learnData || {}).forEach(([key, data]) => {
    const [sn, ayatNum] = key.split(":").map(Number);
    if (sn !== Number(surahNum) || !Array.isArray(data?.writingAttempts)) return;
    data.writingAttempts.forEach((attempt, index) => {
      const scorePct = Number(attempt?.score);
      if (!attempt?.date || !Number.isFinite(scorePct)) return;
      addEvent({
        id: "writing:" + key + ":" + attempt.date + ":" + index,
        surahNum: sn,
        ayatNum,
        quality: Math.max(0, Math.min(5, Math.round(scorePct / 20))),
        scorePct,
        at: attempt.date,
        source: "writing",
      });
    });
  });

  return [...eventsByKey.values()].sort((a, b) => a.at.localeCompare(b.at));
}

export function getSurahReviewHistory(surahNum, trainingState = {}, limit = 8, learnData = {}) {
  return getTrainingEventsForSurah(surahNum, trainingState, learnData)
    .slice(-Math.max(0, Number(limit) || 0))
    .reverse()
    .map((event) => ({
      ...event,
      successful: event.quality >= 3,
      sourceLabel: event.source === "manual" ? "Révision manuelle" : event.source === "writing" ? "Révision écrite" : (getQuestionType(event.source)?.label || event.source),
    }));
}

/**
 * Rebuilds a historical recall index from saved per-ayat review scores.
 * This is an indicative reconstruction, not a historical snapshot of the
 * application's current text-based mastery calculation.
 */
export function getSurahProgressTimeline(surahNum, totalAyats, trainingState = {}, limit = 90, learnData = {}) {
  const total = Math.max(0, Number(totalAyats) || 0);
  if (!total) return [];
  const events = getTrainingEventsForSurah(surahNum, trainingState, learnData);
  const byDay = new Map();
  events.forEach((event) => {
    const day = event.at.slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(event);
  });

  const trackedScores = new Map();
  const points = [];
  [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).forEach(([day, dayEvents]) => {
    let newAyats = 0;
    dayEvents.forEach((event) => {
      const key = String(event.ayatNum);
      if (!trackedScores.has(key)) newAyats++;
      trackedScores.set(key, event.scorePct === null ? event.quality * 20 : event.scorePct);
    });
    const sum = [...trackedScores.values()].reduce((value, score) => value + score, 0);
    points.push({
      day,
      label: new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" }).format(new Date(day + "T12:00:00")),
      masteryPct: Math.round(sum / total),
      coveragePct: Math.round((trackedScores.size / total) * 100),
      recallPct: trackedScores.size ? Math.round(sum / trackedScores.size) : 0,
      reviews: dayEvents.length,
      newAyats,
      ayatsTracked: trackedScores.size,
    });
  });

  return points.slice(-Math.max(1, Number(limit) || 90));
}

export function estimateSurahGoalForecast({
  surahNum,
  total,
  learned = 0,
  trainingState = {},
  dailyTarget = 5,
  now = new Date(),
  lookbackDays = 30,
  learnData = {},
} = {}) {
  const currentDate = now instanceof Date ? now : new Date(now);
  const safeNow = Number.isNaN(currentDate.getTime()) ? new Date() : currentDate;
  const totalAyats = Math.max(0, Number(total) || 0);
  const learnedAyats = Math.min(totalAyats, Math.max(0, Number(learned) || 0));
  const target = Math.min(50, Math.max(1, Math.round(Number(dailyTarget) || 5)));
  const remaining = Math.max(0, totalAyats - learnedAyats);
  const targetDays = remaining ? Math.ceil(remaining / target) : 0;
  const targetDate = targetDays ? new Date(safeNow.getTime() + targetDays * DAY_MS).toISOString() : null;

  const cutoff = safeNow.getTime() - Math.max(1, Number(lookbackDays) || 30) * DAY_MS;
  const recentEvents = getTrainingEventsForSurah(surahNum, trainingState, learnData)
    .filter((event) => new Date(event.at).getTime() >= cutoff && new Date(event.at).getTime() <= safeNow.getTime());
  const firstReviewByAyat = new Map();
  const activeDays = new Set();
  recentEvents.forEach((event) => {
    const key = String(event.ayatNum);
    if (!firstReviewByAyat.has(key)) firstReviewByAyat.set(key, event);
    activeDays.add(event.at.slice(0, 10));
  });
  const firstEvents = [...firstReviewByAyat.values()];
  const firstAt = firstEvents.length ? Math.min(...firstEvents.map((event) => new Date(event.at).getTime())) : null;
  const observedSpanDays = firstAt === null ? 0 : Math.max(1, Math.ceil((safeNow.getTime() - firstAt) / DAY_MS) + 1);
  const observedRate = observedSpanDays ? firstEvents.length / observedSpanDays : 0;
  const hasUsableSample = firstEvents.length >= 3 && activeDays.size >= 2 && observedRate > 0;
  const observedDays = remaining === 0 ? 0 : hasUsableSample ? Math.ceil(remaining / observedRate) : null;
  const observedDate = observedDays !== null
    ? new Date(safeNow.getTime() + observedDays * DAY_MS).toISOString()
    : null;
  const confidence = firstEvents.length >= 12 && activeDays.size >= 6
    ? "élevée"
    : firstEvents.length >= 6 && activeDays.size >= 3
      ? "moyenne"
      : hasUsableSample
        ? "faible"
        : "insuffisante";

  return {
    surahNum: Number(surahNum),
    total: totalAyats,
    learned: learnedAyats,
    remaining,
    dailyTarget: target,
    targetDays,
    targetDate,
    observedNewAyats: firstEvents.length,
    observedStudyDays: activeDays.size,
    observedRatePerDay: hasUsableSample ? Number(observedRate.toFixed(2)) : null,
    observedDays,
    observedDate,
    confidence,
    sampleDays: observedSpanDays,
  };
}

/**
 * Comparable per-surah learning indicators over a shared observation window.
 * Review regularity uses calendar days with at least one dated review event.
 * Memorization speed uses first-learned milestones recorded by the learn store;
 * it is intentionally unavailable when those timestamps do not exist.
 */
export function getSurahComparisonMetrics(
  surahStats = [],
  trainingState = {},
  learnData = {},
  now = new Date(),
  periodDays = 30
) {
  const currentDate = now instanceof Date ? now : new Date(now);
  const safeNow = Number.isNaN(currentDate.getTime()) ? new Date() : currentDate;
  const days = Math.min(365, Math.max(7, Math.round(Number(periodDays) || 30)));
  const endTime = safeNow.getTime();
  const startTime = endTime - days * DAY_MS;
  const result = (Array.isArray(surahStats) ? surahStats : []).map((surah) => {
    const sn = Number(surah.sn);
    const allReviewEvents = getTrainingEventsForSurah(sn, trainingState, learnData);
    const recentReviewEvents = allReviewEvents.filter((event) => {
      const time = new Date(event.at).getTime();
      return time >= startTime && time <= endTime;
    });
    const reviewDays = new Set(recentReviewEvents.map((event) => event.at.slice(0, 10))).size;
    const reviewDayDates = [...new Set(recentReviewEvents.map((event) => event.at.slice(0, 10)))]
      .sort((a, b) => a.localeCompare(b));
    const gaps = reviewDayDates.slice(1).map((day, index) =>
      Math.max(0, Math.round((new Date(day + "T12:00:00Z").getTime() - new Date(reviewDayDates[index] + "T12:00:00Z").getTime()) / DAY_MS))
    );
    const avgGapDays = gaps.length
      ? Number((gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length).toFixed(1))
      : null;

    let datedLearningMilestones = 0;
    let newlyLearned = 0;
    const learningDays = new Set();
    Object.entries(learnData || {}).forEach(([key, data]) => {
      const [entrySurah] = key.split(":").map(Number);
      if (entrySurah !== sn || !data || typeof data !== "object") return;
      const timestamp = data.firstLearnedAt || data.learnedAt;
      if (!timestamp) return;
      const time = new Date(timestamp).getTime();
      if (!Number.isFinite(time)) return;
      datedLearningMilestones++;
      if (time >= startTime && time <= endTime) {
        newlyLearned++;
        learningDays.add(new Date(time).toISOString().slice(0, 10));
      }
    });

    return {
      ...surah,
      periodDays: days,
      reviewCount: recentReviewEvents.length,
      reviewDays,
      regularityPct: allReviewEvents.length ? Math.round((reviewDays / days) * 100) : null,
      averageGapDays: avgGapDays,
      lastReviewAt: allReviewEvents.length ? allReviewEvents[allReviewEvents.length - 1].at : null,
      newlyLearned,
      learningDays: learningDays.size,
      memorizationRatePerWeek: datedLearningMilestones
        ? Number(((newlyLearned / days) * 7).toFixed(2))
        : null,
      hasLearningHistory: datedLearningMilestones > 0,
    };
  });

  return result;
}

