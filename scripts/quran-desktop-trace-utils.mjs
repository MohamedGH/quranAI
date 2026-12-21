const FRAME_DROP_THRESHOLD_MS = 25;
const SEVERE_FRAME_DROP_THRESHOLD_MS = 50;

const DURATION_METRICS = new Set([
  "TaskDuration",
  "ScriptDuration",
  "LayoutDuration",
  "RecalcStyleDuration",
  "UpdateLayoutTree",
]);

const BASE_QURAN_DESKTOP_TRACE_CATEGORIES = [
  "toplevel",
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "blink.user_timing",
  "loading",
  "input",
  "latencyInfo",
  "cc",
  "gpu",
  "viz",
];

// Invalidation tracking produces a very large event volume and adds overhead.
// Enable it only for a dedicated layout investigation, not for baseline timing.
export function getQuranDesktopTraceCategories({ includeInvalidationTracking = false } = {}) {
  return includeInvalidationTracking
    ? [...BASE_QURAN_DESKTOP_TRACE_CATEGORIES, "disabled-by-default-devtools.timeline.invalidationTracking"]
    : [...BASE_QURAN_DESKTOP_TRACE_CATEGORIES];
}

export const QURAN_DESKTOP_TRACE_CATEGORIES = getQuranDesktopTraceCategories();

export function summarizeFrameIntervals(intervals = []) {
  const values = intervals
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);
  const percentile = (fraction) => values.length
    ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * fraction))]
    : 0;

  return {
    samples: values.length,
    missedFramesOver25ms: values.filter((value) => value > FRAME_DROP_THRESHOLD_MS).length,
    missedFramesOver50ms: values.filter((value) => value > SEVERE_FRAME_DROP_THRESHOLD_MS).length,
    maxFrameGapMs: values.length ? Number(values[values.length - 1].toFixed(2)) : 0,
    p50FrameGapMs: Number(percentile(0.5).toFixed(2)),
    p95FrameGapMs: Number(percentile(0.95).toFixed(2)),
  };
}

export function diffCdpPerformanceMetrics(before = [], after = []) {
  const beforeValues = new Map(before.map((metric) => [metric.name, metric.value]));
  const result = {};

  for (const metric of after) {
    if (!Number.isFinite(metric.value) || !beforeValues.has(metric.name)) continue;
    const rawDelta = metric.value - beforeValues.get(metric.name);
    const delta = DURATION_METRICS.has(metric.name) ? rawDelta * 1000 : rawDelta;
    result[metric.name] = Number(delta.toFixed(3));
  }

  return result;
}

export function createDesktopTraceStem(date = new Date()) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new TypeError("A valid Date is required to name a desktop trace.");
  }
  const pad = (value) => String(value).padStart(2, "0");
  const stamp = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    "-",
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join("");
  return `quran-desktop-${stamp}`;
}
