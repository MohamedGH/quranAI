import { safeGetItem, safeSetItem, safeRemoveItem } from "./safeStorage.js";
import { QUESTION_TYPES } from "./questionTypes.js";
import {
  createTombstone,
  mergeTombstones,
  isDeletedByTombstone,
} from "./syncTombstones.js";

export const TRAINING_STORAGE_KEY = "quran_training_engine_v2";
export const TRAINING_LEGACY_STORAGE_KEY = "quran_training_engine_v1";
export const TRAINING_LEGACY_MIGRATION_KEY = "quran_training_legacy_migrated_v1";
export const TRAINING_LEGACY_ARCHIVE_KEY = "quran_training_legacy_archive_v1";
export const TRAINING_CLOUD_FIELD = "trainingEngine";
export const TRAINING_HISTORY_LIMIT = 1000;
export const MAX_MEMORIZATION_PLAN_AYATS = 286;
export const MAX_ACTIVE_MEMORIZATION_PLANS = 12;
export const TRAINING_REVIEW_HISTORY_LIMIT = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;
const VALID_TYPES = new Set(QUESTION_TYPES.map((type) => type.id));
const VALID_PROFILES = new Set(["beginner", "standard", "expert", "child"]);
let activeStorageKey = null;

const emptyState = () => ({
  version: 2,
  attempts: {},
  schedules: {},
  ayatReviews: {},
  reviewHistory: [],
  plans: {},
  planTombstones: {},
  updatedAt: null,
});
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const validInt = (value, min, max) => Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;
const toIso = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};
const currentStorageKey = () => activeStorageKey || TRAINING_STORAGE_KEY;
const ayatKey = (surahNum, ayatNum) => String(surahNum) + ":" + String(ayatNum);

function normalizeTrainingState(raw) {
  if (!raw || typeof raw !== "object" || ![1, 2].includes(Number(raw.version))) return emptyState();

  const attempts = {};
  Object.entries(raw.attempts || {}).forEach(([type, list]) => {
    if (!VALID_TYPES.has(type) || !Array.isArray(list)) return;
    const expanded = list.map((entry) => Array.isArray(entry) ? ({
      id: entry[0], correct: entry[1], surahNum: entry[2], ayatNum: entry[3],
      questionId: entry[4], durationMs: entry[5], at: entry[6],
    }) : entry);
    attempts[type] = expanded
      .filter((entry) => entry && typeof entry.correct === "boolean")
      .map((entry) => ({
        ...entry,
        id: String(entry.id || type + ":" + (entry.at || "") + ":" + (entry.questionId || "attempt")),
        type,
        at: toIso(entry.at) || new Date(0).toISOString(),
        durationMs: clamp(Number(entry.durationMs) || 0, 0, 60 * 60 * 1000),
      }));
  });

  const schedules = {};
  Object.entries(raw.schedules || {}).forEach(([type, rawSchedule]) => {
    if (!VALID_TYPES.has(type) || !rawSchedule || typeof rawSchedule !== "object") return;
    const schedule = Array.isArray(rawSchedule) ? {
      streak: rawSchedule[0], intervalDays: rawSchedule[1], ease: rawSchedule[2], dueAt: rawSchedule[3], updatedAt: rawSchedule[4],
    } : rawSchedule;
    schedules[type] = {
      streak: clamp(Number(schedule.streak) || 0, 0, 10000),
      intervalDays: clamp(Number(schedule.intervalDays) || 0, 0, 3650),
      ease: clamp(Number(schedule.ease) || 2.5, 1.3, 2.8),
      dueAt: toIso(schedule.dueAt),
      updatedAt: toIso(schedule.updatedAt) || toIso(schedule.dueAt) || null,
    };
  });

  const ayatReviews = {};
  Object.entries(raw.ayatReviews || {}).forEach(([key, rawReview]) => {
    const match = /^(\d{1,3}):(\d{1,3})$/.exec(key);
    if (!match || !rawReview || typeof rawReview !== "object") return;
    const review = Array.isArray(rawReview) ? {
      repetition: rawReview[0], intervalDays: rawReview[1], easeFactor: rawReview[2], dueAt: rawReview[3],
      lastReviewedAt: rawReview[4], lastQuality: rawReview[5], attemptCount: rawReview[6], lapses: rawReview[7], updatedAt: rawReview[8],
    } : rawReview;
    const surahNum = Number(review.surahNum ?? match[1]);
    const ayatNum = Number(review.ayatNum ?? match[2]);
    if (!validInt(surahNum, 1, 114) || !validInt(ayatNum, 1, 286)) return;
    const dueAt = toIso(review.dueAt);
    if (!dueAt) return;
    const quality = review.lastQuality == null ? null : Number(review.lastQuality);
    ayatReviews[ayatKey(surahNum, ayatNum)] = {
      surahNum,
      ayatNum,
      repetition: clamp(Number(review.repetition) || 0, 0, 10000),
      intervalDays: clamp(Number(review.intervalDays) || 0, 0, 3650),
      easeFactor: clamp(Number(review.easeFactor) || 2.5, 1.3, 2.8),
      dueAt,
      lastReviewedAt: toIso(review.lastReviewedAt),
      lastQuality: Number.isInteger(quality) && quality >= 0 && quality <= 5 ? quality : null,
      attemptCount: clamp(Number(review.attemptCount) || 0, 0, 1000000),
      lapses: clamp(Number(review.lapses) || 0, 0, 1000000),
      updatedAt: toIso(review.updatedAt) || toIso(review.lastReviewedAt) || dueAt,
    };
  });

  const reviewHistoryById = new Map();
  (Array.isArray(raw.reviewHistory) ? raw.reviewHistory : []).forEach((rawEvent) => {
    const event = Array.isArray(rawEvent) ? {
      id: rawEvent[0], surahNum: rawEvent[1], ayatNum: rawEvent[2],
      quality: rawEvent[3], at: rawEvent[4], source: rawEvent[5],
    } : rawEvent;
    if (!event || typeof event !== "object") return;
    const surahNum = Number(event.surahNum);
    const ayatNum = Number(event.ayatNum);
    const at = toIso(event.at);
    const quality = Number(event.quality);
    if (!validInt(surahNum, 1, 114) || !validInt(ayatNum, 1, 286) || !at || !Number.isInteger(quality) || quality < 0 || quality > 5) return;
    const source = String(event.source || "manual").slice(0, 40);
    const id = String(event.id || [surahNum, ayatNum, at, source].join(":")).slice(0, 220);
    reviewHistoryById.set(id, { id, surahNum, ayatNum, quality, at, source });
  });
  const reviewHistory = [...reviewHistoryById.values()]
    .sort((a, b) => a.at.localeCompare(b.at));

  const plans = {};
  Object.entries(raw.plans || {}).forEach(([id, plan]) => {
    if (!plan || typeof plan !== "object") return;
    const surahNum = Number(plan.surahNum);
    const startAyat = Number(plan.startAyat);
    const endAyat = Number(plan.endAyat);
    if (!validInt(surahNum, 1, 114) || !validInt(startAyat, 1, 286) || !validInt(endAyat, startAyat, 286)) return;
    const planId = String(plan.id || id).slice(0, 120);
    const status = ["active", "paused", "archived"].includes(plan.status) ? plan.status : "active";
    plans[planId] = {
      id: planId,
      title: String(plan.title || "Parcours de mémorisation").trim().slice(0, 100) || "Parcours de mémorisation",
      surahNum,
      startAyat,
      endAyat,
      dailyTarget: clamp(Number(plan.dailyTarget) || 5, 1, 50),
      profile: VALID_PROFILES.has(plan.profile) ? plan.profile : "standard",
      status,
      createdAt: toIso(plan.createdAt) || new Date(0).toISOString(),
      updatedAt: toIso(plan.updatedAt) || toIso(plan.createdAt) || new Date(0).toISOString(),
    };
  });

  const planTombstones = mergeTombstones(raw.planTombstones, {});

  return {
    version: 2,
    attempts,
    schedules,
    ayatReviews,
    reviewHistory,
    plans,
    planTombstones,
    updatedAt: toIso(raw.updatedAt),
  };
}

function emitTrainingUpdated() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof CustomEvent !== "undefined") {
    window.dispatchEvent(new CustomEvent("quran:training-updated"));
  }
}

export function persistTrainingState(state, { emitEvent = true } = {}) {
  const normalized = normalizeTrainingState({ ...state, version: 2 });
  normalized.updatedAt = new Date().toISOString();
  safeSetItem(currentStorageKey(), normalized);
  if (emitEvent) emitTrainingUpdated();
  return normalized;
}

export function readTrainingState() {
  const raw = safeGetItem(currentStorageKey(), null);
  if (raw) return normalizeTrainingState(raw);
  if (!activeStorageKey) {
    return normalizeTrainingState(safeGetItem(TRAINING_LEGACY_STORAGE_KEY, null));
  }
  return emptyState();
}

export function getTrainingStorageKey() {
  return currentStorageKey();
}

/**
 * Each Firebase account gets an isolated local cache. Any legacy anonymous cache
 * is migrated AT MOST ONCE (to the first activated account, before any other
 * account has signed in on this browser), archived, and cleared from the raw
 * anonymous key so a subsequent account B can never inherit it.
 */
export function activateTrainingStorageScope(uid) {
  if (!uid || typeof uid !== "string") return readTrainingState();
  const nextKey = TRAINING_STORAGE_KEY + ":user:" + encodeURIComponent(uid);
  if (activeStorageKey === nextKey) return readTrainingState();

  const migration = safeGetItem(TRAINING_LEGACY_MIGRATION_KEY, null) || {};
  const anonymousRaw =
    safeGetItem(TRAINING_STORAGE_KEY, null) ||
    safeGetItem(TRAINING_LEGACY_STORAGE_KEY, null);
  const accountRaw = safeGetItem(nextKey, null);
  const canMigrateAnonymous =
    Boolean(anonymousRaw) &&
    !migration.completed &&
    (!migration.lastUid || migration.lastUid === uid);

  activeStorageKey = nextKey;

  if (canMigrateAnonymous) {
    safeSetItem(TRAINING_LEGACY_ARCHIVE_KEY, { // LOCAL_ONLY_TRAINING_MIGRATION_METADATA
      archivedAt: new Date().toISOString(),
      migratedToUid: uid,
      data: anonymousRaw,
    });
    safeRemoveItem(TRAINING_STORAGE_KEY);
    safeRemoveItem(TRAINING_LEGACY_STORAGE_KEY);
    safeSetItem(TRAINING_LEGACY_MIGRATION_KEY, { // LOCAL_ONLY_TRAINING_MIGRATION_METADATA
      completed: true,
      migratedToUid: uid,
      migratedAt: new Date().toISOString(),
      lastUid: uid,
    });
    return persistTrainingState(
      mergeTrainingStates(normalizeTrainingState(anonymousRaw), normalizeTrainingState(accountRaw)),
      { emitEvent: true }
    );
  }

  // Never import leftover anonymous data into a second account; archive and drop raw key.
  if (anonymousRaw && !migration.completed && migration.lastUid && migration.lastUid !== uid) {
    safeSetItem(TRAINING_LEGACY_ARCHIVE_KEY, { // LOCAL_ONLY_TRAINING_MIGRATION_METADATA
      archivedAt: new Date().toISOString(),
      isolatedFromUid: uid,
      data: anonymousRaw,
    });
    safeRemoveItem(TRAINING_STORAGE_KEY);
    safeRemoveItem(TRAINING_LEGACY_STORAGE_KEY);
  }

  safeSetItem(TRAINING_LEGACY_MIGRATION_KEY, { // LOCAL_ONLY_TRAINING_MIGRATION_METADATA
    ...migration,
    lastUid: uid,
  });

  if (accountRaw) {
    return normalizeTrainingState(accountRaw);
  }
  return emptyState();
}

export function deactivateTrainingStorageScope(uid) {
  const expected = uid ? TRAINING_STORAGE_KEY + ":user:" + encodeURIComponent(uid) : null;
  if (!expected || activeStorageKey === expected) activeStorageKey = null;
}

function applyAyatQuality(state, { surahNum, ayatNum, quality, at, source = "manual" }) {
  if (!validInt(Number(surahNum), 1, 114) || !validInt(Number(ayatNum), 1, 286)) return state;
  const safeQuality = clamp(Math.round(Number(quality)), 0, 5);
  const timestamp = toIso(at) || new Date().toISOString();
  const time = new Date(timestamp).getTime();
  const key = ayatKey(Number(surahNum), Number(ayatNum));
  const previous = state.ayatReviews[key] || {
    surahNum: Number(surahNum),
    ayatNum: Number(ayatNum),
    repetition: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    dueAt: timestamp,
    lastReviewedAt: null,
    lastQuality: null,
    attemptCount: 0,
    lapses: 0,
    updatedAt: timestamp,
  };

  const difficulty = 5 - safeQuality;
  const easeFactor = clamp(
    previous.easeFactor + (0.1 - difficulty * (0.08 + difficulty * 0.02)),
    1.3,
    2.8
  );
  const failed = safeQuality < 3;
  const repetition = failed ? 0 : previous.repetition + 1;
  const intervalDays = failed
    ? 1
    : repetition === 1
      ? 1
      : repetition === 2
        ? 6
        : clamp(Math.round(Math.max(1, previous.intervalDays) * easeFactor), 1, 3650);

  const nextReview = {
    ...previous,
    surahNum: Number(surahNum),
    ayatNum: Number(ayatNum),
    repetition,
    intervalDays,
    easeFactor,
    dueAt: new Date(time + intervalDays * DAY_MS).toISOString(),
    lastReviewedAt: timestamp,
    lastQuality: safeQuality,
    attemptCount: previous.attemptCount + 1,
    lapses: previous.lapses + (failed ? 1 : 0),
    updatedAt: timestamp,
    lastSource: String(source || "manual").slice(0, 40),
  };

  const reviewEvent = {
    id: [Number(surahNum), Number(ayatNum), timestamp, source || "manual", Math.random().toString(36).slice(2, 8)].join(":"),
    surahNum: Number(surahNum),
    ayatNum: Number(ayatNum),
    quality: safeQuality,
    at: timestamp,
    source: String(source || "manual").slice(0, 40),
  };

  return {
    ...state,
    ayatReviews: { ...state.ayatReviews, [key]: nextReview },
    reviewHistory: [...(state.reviewHistory || []), reviewEvent],
  };
}

export function recordAyatReview({ surahNum, ayatNum, quality, at = new Date().toISOString(), source = "manual" } = {}) {
  if (!validInt(Number(surahNum), 1, 114) || !validInt(Number(ayatNum), 1, 286) || !Number.isFinite(Number(quality))) {
    return readTrainingState();
  }
  return persistTrainingState(
    applyAyatQuality(readTrainingState(), { surahNum, ayatNum, quality, at, source })
  );
}

export function recordTrainingAttempt({
  type,
  correct,
  surahNum = null,
  ayatNum = null,
  questionId = null,
  durationMs = 0,
  at = new Date().toISOString(),
} = {}) {
  if (!VALID_TYPES.has(type) || typeof correct !== "boolean") return readTrainingState();

  const state = readTrainingState();
  const previous = state.schedules[type] || { streak: 0, intervalDays: 0, ease: 2.5, dueAt: null };
  const streak = correct ? previous.streak + 1 : 0;
  const ease = clamp(previous.ease + (correct ? 0.1 : -0.2), 1.3, 2.8);
  const intervalDays = correct
    ? (streak === 1 ? 1 : streak === 2 ? 3 : Math.max(4, Math.round(previous.intervalDays * ease)))
    : 1;
  const safeTimestamp = toIso(at) || new Date().toISOString();
  const time = new Date(safeTimestamp).getTime();
  const attempt = {
    id: type + ":" + time + ":" + (questionId || "attempt") + ":" + Math.random().toString(36).slice(2, 8),
    type,
    correct,
    surahNum: validInt(Number(surahNum), 1, 114) ? Number(surahNum) : null,
    ayatNum: validInt(Number(ayatNum), 1, 286) ? Number(ayatNum) : null,
    questionId: questionId ? String(questionId).slice(0, 180) : null,
    durationMs: clamp(Number(durationMs) || 0, 0, 60 * 60 * 1000),
    at: safeTimestamp,
  };
  const history = [...(state.attempts[type] || []), attempt];

  let next = {
    ...state,
    attempts: { ...state.attempts, [type]: history },
    schedules: {
      ...state.schedules,
      [type]: {
        streak,
        intervalDays,
        ease,
        dueAt: new Date(time + intervalDays * DAY_MS).toISOString(),
        updatedAt: safeTimestamp,
      },
    },
  };
  if (attempt.surahNum && attempt.ayatNum) {
    next = applyAyatQuality(next, {
      surahNum: attempt.surahNum,
      ayatNum: attempt.ayatNum,
      quality: correct ? 4 : 1,
      at: safeTimestamp,
      source: type,
    });
  }
  return persistTrainingState(next);
}

export function createMemorizationPlan({
  id,
  title,
  surahNum,
  startAyat = 1,
  endAyat,
  dailyTarget = 5,
  profile = "standard",
  at = new Date().toISOString(),
} = {}) {
  const sn = Number(surahNum);
  const from = Number(startAyat);
  const to = Number(endAyat);
  if (!validInt(sn, 1, 114) || !validInt(from, 1, 286) || !validInt(to, from, 286)) return null;
  if (to - from + 1 > MAX_MEMORIZATION_PLAN_AYATS) return null;

  const state = readTrainingState();
  const activeCount = Object.values(state.plans).filter((plan) => plan.status === "active").length;
  if (activeCount >= MAX_ACTIVE_MEMORIZATION_PLANS) return null;

  const timestamp = toIso(at) || new Date().toISOString();
  const planId = String(id || ("plan-" + new Date(timestamp).getTime() + "-" + Math.random().toString(36).slice(2, 9))).slice(0, 120);
  const plan = {
    id: planId,
    title: String(title || "Parcours de mémorisation").trim().slice(0, 100) || "Parcours de mémorisation",
    surahNum: sn,
    startAyat: from,
    endAyat: to,
    dailyTarget: clamp(Number(dailyTarget) || 5, 1, 50),
    profile: VALID_PROFILES.has(profile) ? profile : "standard",
    status: "active",
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const ayatReviews = { ...state.ayatReviews };
  for (let ayatNum = from; ayatNum <= to; ayatNum++) {
    const key = ayatKey(sn, ayatNum);
    if (!ayatReviews[key]) {
      ayatReviews[key] = {
        surahNum: sn,
        ayatNum,
        repetition: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        dueAt: timestamp,
        lastReviewedAt: null,
        lastQuality: null,
        attemptCount: 0,
        lapses: 0,
        updatedAt: timestamp,
      };
    }
  }

  persistTrainingState({
    ...state,
    ayatReviews,
    plans: { ...state.plans, [planId]: plan },
  });
  return plan;
}

export function updateMemorizationPlan(planId, changes = {}) {
  const state = readTrainingState();
  const previous = state.plans[planId];
  if (!previous || !changes || typeof changes !== "object") return null;
  const nextStatus = ["active", "paused", "archived"].includes(changes.status)
    ? changes.status
    : previous.status;
  const title = changes.title === undefined
    ? previous.title
    : String(changes.title).trim().slice(0, 100);
  const dailyTarget = changes.dailyTarget === undefined
    ? previous.dailyTarget
    : clamp(Number(changes.dailyTarget) || previous.dailyTarget, 1, 50);
  const updated = {
    ...previous,
    title: title || previous.title,
    dailyTarget,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
  persistTrainingState({ ...state, plans: { ...state.plans, [planId]: updated } });
  return updated;
}

export function deleteMemorizationPlan(planId, { deletedBy = "local", deletedAt = new Date().toISOString() } = {}) {
  const state = readTrainingState();
  const cleanId = String(planId || "").trim();
  if (!cleanId) return null;
  const previousTombstone = state.planTombstones?.[cleanId];
  const version = previousTombstone ? previousTombstone.version + 1 : 1;
  const prevMs = previousTombstone ? new Date(previousTombstone.deletedAt).getTime() : null;
  const candMs = new Date(deletedAt).getTime();
  const effectiveIso =
    prevMs !== null && Number.isFinite(candMs) && candMs <= prevMs
      ? new Date(prevMs + 1).toISOString()
      : toIso(deletedAt) || new Date().toISOString();
  const tombstone = createTombstone({
    id: cleanId,
    deletedBy,
    version,
    deletedAt: effectiveIso,
  });
  const nextPlans = { ...(state.plans || {}) };
  delete nextPlans[cleanId];
  const nextTombstones = { ...(state.planTombstones || {}), [cleanId]: tombstone };
  persistTrainingState({
    ...state,
    plans: nextPlans,
    planTombstones: nextTombstones,
  });
  return tombstone;
}

export function getMemorizationPlans(state = readTrainingState()) {
  return Object.values(state.plans || {})
    .filter((plan) => plan.status !== "archived")
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export function getDueAyatReviews(state = readTrainingState(), now = new Date(), options = {}) {
  const nowTime = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const activePlans = Object.values(state.plans || {}).filter((plan) => plan.status === "active");
  const allPlans = Object.values(state.plans || {}).filter((plan) => plan.status !== "archived");
  const selectedPlan = options.planId ? state.plans[options.planId] : null;
  if (options.planId && (!selectedPlan || selectedPlan.status !== "active")) return [];

  const due = Object.entries(state.ayatReviews || {}).map(([key, review]) => {
    const planMatches = (plan) =>
      plan.surahNum === review.surahNum &&
      review.ayatNum >= plan.startAyat &&
      review.ayatNum <= plan.endAyat;
    const matchingPlans = allPlans.filter(planMatches);
    const activeMatches = activePlans.filter(planMatches);
    return { key, ...review, planIds: activeMatches.map((plan) => plan.id), hasPausedPlan: matchingPlans.length > 0 && activeMatches.length === 0 };
  }).filter((review) => {
    const dueTime = new Date(review.dueAt).getTime();
    if (!Number.isFinite(dueTime) || dueTime > nowTime || review.hasPausedPlan) return false;
    if (options.planId && !review.planIds.includes(options.planId)) return false;
    return true;
  }).sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

  const limit = Number(options.limit);
  return Number.isInteger(limit) && limit > 0 ? due.slice(0, limit) : due;
}

export function getMemorizationPlanStats(planOrId, state = readTrainingState(), now = new Date()) {
  const plan = typeof planOrId === "string" ? state.plans[planOrId] : planOrId;
  if (!plan) return { total: 0, studied: 0, mastered: 0, due: 0, progress: 0 };
  const total = plan.endAyat - plan.startAyat + 1;
  const reviews = [];
  for (let ayatNum = plan.startAyat; ayatNum <= plan.endAyat; ayatNum++) {
    const review = state.ayatReviews[ayatKey(plan.surahNum, ayatNum)];
    if (review) reviews.push(review);
  }
  const studied = reviews.filter((review) => review.attemptCount > 0).length;
  const mastered = reviews.filter((review) => review.repetition >= 3 && review.intervalDays >= 15).length;
  const due = getDueAyatReviews(state, now, { planId: plan.id }).length;
  return {
    total,
    studied,
    mastered,
    due,
    progress: total ? Math.round((mastered / total) * 100) : 0,
  };
}

export function mergeTrainingStates(localState, remoteState, options = {}) {
  const local = normalizeTrainingState(localState);
  const remote = normalizeTrainingState(remoteState);
  const attempts = {};

  for (const type of VALID_TYPES) {
    const byId = new Map();
    [...(local.attempts[type] || []), ...(remote.attempts[type] || [])].forEach((attempt) => {
      byId.set(attempt.id, attempt);
    });
    const merged = [...byId.values()].sort((a, b) => String(a.at).localeCompare(String(b.at)));
    if (merged.length) attempts[type] = merged;
  }

  const schedules = { ...local.schedules };
  Object.entries(remote.schedules).forEach(([type, schedule]) => {
    const current = schedules[type];
    if (!current || String(schedule.updatedAt || schedule.dueAt || "") >= String(current.updatedAt || current.dueAt || "")) {
      schedules[type] = schedule;
    }
  });

  const ayatReviews = { ...local.ayatReviews };
  Object.entries(remote.ayatReviews).forEach(([key, review]) => {
    const current = ayatReviews[key];
    if (!current) {
      ayatReviews[key] = review;
      return;
    }
    const latest = String(review.updatedAt || "") >= String(current.updatedAt || "") ? review : current;
    ayatReviews[key] = {
      ...latest,
      attemptCount: Math.max(current.attemptCount, review.attemptCount),
      lapses: Math.max(current.lapses, review.lapses),
    };
  });

  const planTombstones = mergeTombstones(
    mergeTombstones(local.planTombstones, remote.planTombstones),
    options?.tombstones?.trainingPlans
  );

  const plans = {};
  const rawPlans = { ...local.plans };
  Object.entries(remote.plans).forEach(([id, plan]) => {
    const current = rawPlans[id];
    if (!current || String(plan.updatedAt || "") >= String(current.updatedAt || "")) rawPlans[id] = plan;
  });
  Object.entries(rawPlans).forEach(([id, plan]) => {
    if (!isDeletedByTombstone(plan, planTombstones[id])) {
      plans[id] = plan;
    }
  });

  const reviewEventsById = new Map();
  [...(local.reviewHistory || []), ...(remote.reviewHistory || [])].forEach((event) => {
    reviewEventsById.set(event.id || [event.surahNum, event.ayatNum, event.at, event.source].join(":"), event);
  });
  const reviewHistory = [...reviewEventsById.values()]
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));

  return {
    version: 2,
    attempts,
    schedules,
    ayatReviews,
    reviewHistory,
    plans,
    ...(Object.keys(planTombstones).length > 0 ? { planTombstones } : {}),
    updatedAt: [local.updatedAt, remote.updatedAt].filter(Boolean).sort().at(-1) || null,
  };
}

export function mergeCloudTrainingState(remoteState, { emitEvent = true, tombstones = null } = {}) {
  return persistTrainingState(mergeTrainingStates(readTrainingState(), remoteState, { tombstones }), { emitEvent });
}

/**
 * Losslessly serializes the ENTIRE training state into compact-v1 tuples.
 * No silent history truncation is performed; oversized cloud documents are
 * automatically split into bounded shards (`training_p_001`, ...) by cloudDomainSync.
 */
export function serializeTrainingStateForCloud(sourceState = null) {
  const state = sourceState ? normalizeTrainingState(sourceState) : readTrainingState();
  const plannedKeys = new Set();
  Object.values(state.plans).filter((plan) => plan.status === "active").forEach((plan) => {
    for (let ayatNum = plan.startAyat; ayatNum <= plan.endAyat; ayatNum++) {
      plannedKeys.add(ayatKey(plan.surahNum, ayatNum));
    }
  });

  const ayatReviews = Object.entries(state.ayatReviews)
    .sort((a, b) => {
      const aPlanned = plannedKeys.has(a[0]) ? 1 : 0;
      const bPlanned = plannedKeys.has(b[0]) ? 1 : 0;
      return bPlanned - aPlanned || String(b[1].updatedAt || "").localeCompare(String(a[1].updatedAt || ""));
    })
    .map(([key, review]) => [key, [
      review.repetition,
      review.intervalDays,
      review.easeFactor,
      review.dueAt,
      review.lastReviewedAt,
      review.lastQuality,
      review.attemptCount,
      review.lapses,
      review.updatedAt,
    ]]);

  const attempts = Object.fromEntries(
    Object.entries(state.attempts).map(([type, history]) => [
      type,
      history.map((attempt) => [
        attempt.id,
        attempt.correct,
        attempt.surahNum,
        attempt.ayatNum,
        attempt.questionId,
        attempt.durationMs,
        attempt.at,
      ]),
    ])
  );
  const schedules = Object.fromEntries(
    Object.entries(state.schedules).map(([type, schedule]) => [
      type,
      [schedule.streak, schedule.intervalDays, schedule.ease, schedule.dueAt, schedule.updatedAt],
    ])
  );

  return {
    version: 2,
    format: "compact-v1",
    attempts,
    schedules,
    ayatReviews: Object.fromEntries(ayatReviews),
    reviewHistory: (state.reviewHistory || []).map((event) => [
      event.id,
      event.surahNum,
      event.ayatNum,
      event.quality,
      event.at,
      event.source,
    ]),
    plans: state.plans,
    ...(Object.keys(state.planTombstones || {}).length > 0 ? { planTombstones: state.planTombstones } : {}),
    updatedAt: state.updatedAt,
  };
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
    type,
    attempts: total,
    correct,
    accuracy,
    averageDurationMs: total ? Math.round(durationTotal / total) : 0,
    lastPracticedAt: total ? attempts[total - 1].at : null,
    dueAt: schedule.dueAt,
    isDue: Boolean(Number.isFinite(dueTime) && dueTime <= now.getTime()),
    streak: schedule.streak,
    intervalDays: schedule.intervalDays,
    difficulty,
  };
}

export function getTrainingOverview(state = readTrainingState(), now = new Date()) {
  const types = QUESTION_TYPES.map((type) => getTrainingTypeStats(type.id, state, now));
  const attempts = types.reduce((sum, item) => sum + item.attempts, 0);
  const correct = types.reduce((sum, item) => sum + item.correct, 0);
  return {
    types,
    attempts,
    correct,
    accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
    dueTypes: types.filter((item) => item.isDue && item.attempts > 0),
    practicedTypes: types.filter((item) => item.attempts > 0).length,
  };
}

export function getTrainingProfileConfig(profile = "standard") {
  const configs = {
    beginner: { label: "Débutant", dailyTarget: 5, reviewBatchSize: 5, showDetailedStats: false, showAyatAnalytics: false, showHints: true, guided: true, playful: false, allowCustomTargets: false },
    standard: { label: "Standard", dailyTarget: 10, reviewBatchSize: 10, showDetailedStats: true, showAyatAnalytics: true, showHints: true, guided: false, playful: false, allowCustomTargets: true },
    expert: { label: "Expert", dailyTarget: 20, reviewBatchSize: 20, showDetailedStats: true, showAyatAnalytics: true, showHints: false, guided: false, playful: false, allowCustomTargets: true },
    child: { label: "Enfant", dailyTarget: 5, reviewBatchSize: 3, showDetailedStats: false, showAyatAnalytics: false, showHints: true, guided: true, playful: true, allowCustomTargets: false },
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
