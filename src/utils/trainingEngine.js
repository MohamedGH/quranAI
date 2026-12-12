import { safeGetItem, safeSetItem } from "./safeStorage.js";
import { QUESTION_TYPES } from "./questionTypes.js";

export const TRAINING_STORAGE_KEY = "quran_training_engine_v1";
export const TRAINING_LAUNCH_KEY = "quran_training_launch_v1";
export const TRAINING_HISTORY_LIMIT = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const VALID_TYPES = new Set(QUESTION_TYPES.map((type) => type.id));
const emptyState = () => ({ version: 1, attempts: {}, schedules: {}, updatedAt: null });
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function readTrainingState() {
  const raw = safeGetItem(TRAINING_STORAGE_KEY, null);
  if (!raw || typeof raw !== "object" || raw.version !== 1) return emptyState();
  const attempts = {};
  Object.entries(raw.attempts || {}).forEach(([type, list]) => {
    if (VALID_TYPES.has(type) && Array.isArray(list)) attempts[type] = list.filter((entry) => entry && typeof entry.correct === "boolean").slice(-TRAINING_HISTORY_LIMIT);
  });
  const schedules = {};
  Object.entries(raw.schedules || {}).forEach(([type, schedule]) => {
    if (VALID_TYPES.has(type) && schedule && typeof schedule === "object") {
      schedules[type] = {
        streak: clamp(Number(schedule.streak) || 0, 0, 10000),
        intervalDays: clamp(Number(schedule.intervalDays) || 0, 0, 3650),
        ease: clamp(Number(schedule.ease) || 2.5, 1.3, 2.8),
        dueAt: typeof schedule.dueAt === "string" ? schedule.dueAt : null,
      };
    }
  });
  return { version: 1, attempts, schedules, updatedAt: raw.updatedAt || null };
}

function persist(state) {
  const next = { ...state, updatedAt: new Date().toISOString() };
  safeSetItem(TRAINING_STORAGE_KEY, next);
  return next;
}

export function recordTrainingAttempt({ type, correct, surahNum = null, ayatNum = null, questionId = null, durationMs = 0, at = new Date().toISOString() } = {}) {
  if (!VALID_TYPES.has(type) || typeof correct !== "boolean") return readTrainingState();
  const state = readTrainingState();
  const previous = state.schedules[type] || { streak: 0, intervalDays: 0, ease: 2.5, dueAt: null };
  const streak = correct ? previous.streak + 1 : 0;
  const ease = clamp(previous.ease + (correct ? 0.1 : -0.2), 1.3, 2.8);
  const intervalDays = correct ? (streak === 1 ? 1 : streak === 2 ? 3 : Math.max(4, Math.round(previous.intervalDays * ease))) : 1;
  const timestamp = new Date(at);
  const safeTimestamp = Number.isNaN(timestamp.getTime()) ? new Date() : timestamp;
  const attempt = {
    id: type + ":" + safeTimestamp.getTime() + ":" + (questionId || "attempt"),
    type,
    correct,
    surahNum: surahNum != null && Number.isInteger(Number(surahNum)) ? Number(surahNum) : null,
    ayatNum: ayatNum != null && Number.isInteger(Number(ayatNum)) ? Number(ayatNum) : null,
    questionId: questionId ? String(questionId) : null,
    durationMs: clamp(Number(durationMs) || 0, 0, 60 * 60 * 1000),
    at: safeTimestamp.toISOString(),
  };
  const history = [...(state.attempts[type] || []), attempt].slice(-TRAINING_HISTORY_LIMIT);
  return persist({
    ...state,
    attempts: { ...state.attempts, [type]: history },
    schedules: { ...state.schedules, [type]: { streak, intervalDays, ease, dueAt: new Date(safeTimestamp.getTime() + intervalDays * DAY_MS).toISOString() } },
  });
}

export function getTrainingTypeStats(type, state = readTrainingState(), now = new Date()) {
  const attempts = state.attempts[type] || [];
  const correct = attempts.filter((entry) => entry.correct).length;
  const total = attempts.length;
  const accuracy = total ? Math.round((correct / total) * 100) : 0;
  const schedule = state.schedules[type] || { streak: 0, intervalDays: 0, ease: 2.5, dueAt: null };
  const durationTotal = attempts.reduce((sum, entry) => sum + (Number(entry.durationMs) || 0), 0);
  const dueTime = schedule.dueAt ? new Date(schedule.dueAt).getTime() : null;
  const difficulty = total >= 12 && accuracy >= 85 ? "advanced" : total >= 5 && accuracy >= 65 ? "intermediate" : "beginner";
  return {
    type, attempts: total, correct, accuracy,
    averageDurationMs: total ? Math.round(durationTotal / total) : 0,
    lastPracticedAt: total ? attempts[total - 1].at : null,
    dueAt: schedule.dueAt,
    isDue: Boolean(dueTime && dueTime <= now.getTime()),
    streak: schedule.streak, intervalDays: schedule.intervalDays, difficulty,
  };
}

export function getTrainingOverview(state = readTrainingState(), now = new Date()) {
  const types = QUESTION_TYPES.map((type) => getTrainingTypeStats(type.id, state, now));
  const attempts = types.reduce((sum, item) => sum + item.attempts, 0);
  const correct = types.reduce((sum, item) => sum + item.correct, 0);
  return { types, attempts, correct, accuracy: attempts ? Math.round((correct / attempts) * 100) : 0, dueTypes: types.filter((item) => item.isDue && item.attempts > 0), practicedTypes: types.filter((item) => item.attempts > 0).length };
}

export function getTrainingProfileConfig(profile = "standard") {
  const configs = {
    beginner: { label: "Débutant", dailyTarget: 5, showDetailedStats: false, showHints: true, guided: true, playful: false },
    standard: { label: "Standard", dailyTarget: 10, showDetailedStats: true, showHints: true, guided: false, playful: false },
    expert: { label: "Expert", dailyTarget: 20, showDetailedStats: true, showHints: false, guided: false, playful: false },
    child: { label: "Enfant", dailyTarget: 5, showDetailedStats: false, showHints: true, guided: true, playful: true },
  };
  return configs[profile] || configs.standard;
}

export function getTrainingRecommendation(type, state = readTrainingState(), now = new Date()) {
  const stats = getTrainingTypeStats(type, state, now);
  if (stats.attempts === 0) return { ...stats, reason: "À découvrir", action: "Commencer par un premier exercice" };
  if (stats.isDue) return { ...stats, reason: "Révision recommandée", action: "Consolider les acquis" };
  if (stats.accuracy < 60) return { ...stats, reason: "À renforcer", action: "Reprendre les notions difficiles" };
  if (stats.accuracy >= 90 && stats.attempts >= 12) return { ...stats, reason: "Bien maîtrisé", action: "Entretenir la mémorisation" };
  return { ...stats, reason: "En progression", action: "Continuer l'entraînement" };
}
