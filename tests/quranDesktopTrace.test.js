import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import {
  createDesktopTraceStem,
  diffCdpPerformanceMetrics,
  getQuranDesktopTraceCategories,
  summarizeFrameIntervals,
} from "../scripts/quran-desktop-trace-utils.mjs";

describe("Chrome desktop trace utilities", () => {
  it("keeps the workstation profiler script syntactically valid for Node.js", () => {
    const scriptPath = fileURLToPath(new URL("../scripts/profile-quran-desktop.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, ["--check", scriptPath])).not.toThrow();
  });

  it("keeps the profiler helper module syntactically valid for Node.js", () => {
    const helperPath = fileURLToPath(new URL("../scripts/quran-desktop-trace-utils.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, ["--check", helperPath])).not.toThrow();
  });

  it("keeps verbose layout invalidation instrumentation opt-in", () => {
    const baseline = getQuranDesktopTraceCategories();
    const verbose = getQuranDesktopTraceCategories({ includeInvalidationTracking: true });
    const category = "disabled-by-default-devtools.timeline.invalidationTracking";

    expect(baseline).not.toContain(category);
    expect(verbose).toContain(category);
    expect(verbose).toEqual([...baseline, category]);
  });

  it("summarizes missed frames and frame-gap percentiles", () => {
    expect(summarizeFrameIntervals([16.7, 16.7, 33.3, 50, 0, Number.NaN])).toEqual({
      samples: 4,
      missedFramesOver25ms: 2,
      missedFramesOver50ms: 0,
      maxFrameGapMs: 50,
      p50FrameGapMs: 16.7,
      p95FrameGapMs: 33.3,
    });
  });

  it("returns stable zero values when no animation-frame samples were collected", () => {
    expect(summarizeFrameIntervals([])).toEqual({
      samples: 0,
      missedFramesOver25ms: 0,
      missedFramesOver50ms: 0,
      maxFrameGapMs: 0,
      p50FrameGapMs: 0,
      p95FrameGapMs: 0,
    });
  });

  it("converts CDP duration deltas from seconds to milliseconds", () => {
    const before = [
      { name: "TaskDuration", value: 0.12 },
      { name: "LayoutDuration", value: 0.02 },
      { name: "JSHeapUsedSize", value: 1000 },
    ];
    const after = [
      { name: "TaskDuration", value: 0.17 },
      { name: "LayoutDuration", value: 0.035 },
      { name: "JSHeapUsedSize", value: 1500 },
    ];

    expect(diffCdpPerformanceMetrics(before, after)).toEqual({
      TaskDuration: 50,
      LayoutDuration: 15,
      JSHeapUsedSize: 500,
    });
  });

  it("creates a filesystem-safe timestamped trace stem", () => {
    expect(createDesktopTraceStem(new Date(2026, 11, 21, 10, 7, 4)))
      .toBe("quran-desktop-20261221-100704");
  });

  it("rejects an invalid date rather than writing ambiguous trace names", () => {
    expect(() => createDesktopTraceStem(new Date("invalid"))).toThrow(TypeError);
  });
});
