import { DATA_KEYS } from "./syncUtils.js";
import { TRAINING_CLOUD_FIELD } from "./trainingEngine.js";

const isRecord = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));

function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (isRecord(value)) {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function toEntryMap(value) {
  if (value == null) return new Map();
  if (Array.isArray(value)) {
    return new Map(value.map((item, index) => {
      let identity = "index:" + index;
      if (item && typeof item === "object") {
        if (item.id != null) identity = "id:" + String(item.id);
        else if (item.surahNum != null && item.ayatNum != null) identity = "ayat:" + item.surahNum + ":" + item.ayatNum;
        else if (item.wordIndex != null && item.date) identity = "word-event:" + item.wordIndex + ":" + item.action + ":" + item.date;
      }
      return [identity, item];
    }));
  }
  if (isRecord(value)) return new Map(Object.entries(value));
  return new Map([["$value", value]]);
}

export function compareDataSection(localValue, cloudValue) {
  const localEntries = toEntryMap(localValue);
  const cloudEntries = toEntryMap(cloudValue);
  const localOnlyKeys = [];
  const cloudOnlyKeys = [];
  const modifiedRecords = [];

  for (const [key, value] of localEntries) {
    if (!cloudEntries.has(key)) localOnlyKeys.push(key);
    else if (stableStringify(value) !== stableStringify(cloudEntries.get(key))) {
      modifiedRecords.push({ key, local: value, cloud: cloudEntries.get(key) });
    }
  }
  for (const key of cloudEntries.keys()) {
    if (!localEntries.has(key)) cloudOnlyKeys.push(key);
  }

  const localOnly = localOnlyKeys.length;
  const cloudOnly = cloudOnlyKeys.length;
  const modified = modifiedRecords.length;
  return {
    localCount: localEntries.size,
    cloudCount: cloudEntries.size,
    localOnly,
    cloudOnly,
    modified,
    differences: localOnly + cloudOnly + modified,
    localOnlyKeys,
    cloudOnlyKeys,
    modifiedRecords,
  };
}

export function buildCloudComparisonRows(localData = {}, cloudData = {}) {
  const rows = [
    { id: DATA_KEYS.LEARN, label: "Progression et maîtrise des ayats", local: localData[DATA_KEYS.LEARN], cloud: cloudData[DATA_KEYS.LEARN] },
    { id: DATA_KEYS.COLLECTIONS, label: "Collections et favoris", local: localData[DATA_KEYS.COLLECTIONS], cloud: cloudData[DATA_KEYS.COLLECTIONS] },
    { id: DATA_KEYS.ACTIVITY, label: "Activité quotidienne", local: localData[DATA_KEYS.ACTIVITY], cloud: cloudData[DATA_KEYS.ACTIVITY] },
    { id: DATA_KEYS.LOOP_BY_SURAH, label: "Boucles de répétition", local: localData[DATA_KEYS.LOOP_BY_SURAH], cloud: cloudData[DATA_KEYS.LOOP_BY_SURAH] },
    { id: DATA_KEYS.LAST_AYAT_BY_SURAH, label: "Dernière position par sourate", local: localData[DATA_KEYS.LAST_AYAT_BY_SURAH], cloud: cloudData[DATA_KEYS.LAST_AYAT_BY_SURAH] },
    { id: DATA_KEYS.GOALS, label: "Objectif quotidien (ayats)", local: localData[DATA_KEYS.GOALS], cloud: cloudData[DATA_KEYS.GOALS] },
    { id: DATA_KEYS.GOAL_DAILY_PARTS, label: "Objectif quotidien (parties)", local: localData[DATA_KEYS.GOAL_DAILY_PARTS], cloud: cloudData[DATA_KEYS.GOAL_DAILY_PARTS] },
    { id: DATA_KEYS.GOAL_WEEKLY_AYATS, label: "Objectif hebdomadaire", local: localData[DATA_KEYS.GOAL_WEEKLY_AYATS], cloud: cloudData[DATA_KEYS.GOAL_WEEKLY_AYATS] },
    { id: DATA_KEYS.GOAL_TARGET_SURAH, label: "Sourate cible", local: localData[DATA_KEYS.GOAL_TARGET_SURAH], cloud: cloudData[DATA_KEYS.GOAL_TARGET_SURAH] },
    { id: DATA_KEYS.GOAL_TARGET_DATE, label: "Date cible", local: localData[DATA_KEYS.GOAL_TARGET_DATE], cloud: cloudData[DATA_KEYS.GOAL_TARGET_DATE] },
    { id: DATA_KEYS.REVISION, label: "Statistiques de maîtrise en révision", local: localData[DATA_KEYS.REVISION], cloud: cloudData[DATA_KEYS.REVISION] },
    { id: DATA_KEYS.OPTIONS + ".ui", label: "Préférences d'affichage", local: localData[DATA_KEYS.OPTIONS]?.ui, cloud: cloudData[DATA_KEYS.OPTIONS]?.ui },
    { id: DATA_KEYS.OPTIONS + ".player", label: "Préférences du lecteur audio", local: localData[DATA_KEYS.OPTIONS]?.player, cloud: cloudData[DATA_KEYS.OPTIONS]?.player },
    { id: DATA_KEYS.OPTIONS + ".quran", label: "Préférences de lecture du Coran", local: localData[DATA_KEYS.OPTIONS]?.quran, cloud: cloudData[DATA_KEYS.OPTIONS]?.quran },
    { id: TRAINING_CLOUD_FIELD + ".attempts", label: "Entraînements · tentatives", local: localData[TRAINING_CLOUD_FIELD]?.attempts, cloud: cloudData[TRAINING_CLOUD_FIELD]?.attempts },
    { id: TRAINING_CLOUD_FIELD + ".schedules", label: "Entraînements · plans de révision", local: localData[TRAINING_CLOUD_FIELD]?.schedules, cloud: cloudData[TRAINING_CLOUD_FIELD]?.schedules },
    { id: TRAINING_CLOUD_FIELD + ".ayatReviews", label: "Entraînements · révisions des ayats", local: localData[TRAINING_CLOUD_FIELD]?.ayatReviews, cloud: cloudData[TRAINING_CLOUD_FIELD]?.ayatReviews },
    { id: TRAINING_CLOUD_FIELD + ".reviewHistory", label: "Entraînements · historique", local: localData[TRAINING_CLOUD_FIELD]?.reviewHistory, cloud: cloudData[TRAINING_CLOUD_FIELD]?.reviewHistory },
    { id: TRAINING_CLOUD_FIELD + ".plans", label: "Parcours de mémorisation", local: localData[TRAINING_CLOUD_FIELD]?.plans, cloud: cloudData[TRAINING_CLOUD_FIELD]?.plans },
  ];
  return rows.map((row) => ({ ...row, ...compareDataSection(row.local, row.cloud) }));
}

export function summarizeCloudComparison(rows = []) {
  return rows.reduce((summary, row) => ({
    sections: summary.sections + 1,
    localRecords: summary.localRecords + row.localCount,
    cloudRecords: summary.cloudRecords + row.cloudCount,
    localOnly: summary.localOnly + row.localOnly,
    cloudOnly: summary.cloudOnly + row.cloudOnly,
    modified: summary.modified + row.modified,
    differences: summary.differences + row.differences,
    sectionsWithDifferences: summary.sectionsWithDifferences + (row.differences > 0 ? 1 : 0),
  }), {
    sections: 0, localRecords: 0, cloudRecords: 0, localOnly: 0, cloudOnly: 0,
    modified: 0, differences: 0, sectionsWithDifferences: 0,
  });
}
