import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { chromium } from "@playwright/test";
import {
  createDesktopTraceStem,
  diffCdpPerformanceMetrics,
  getQuranDesktopTraceCategories,
  summarizeFrameIntervals,
} from "./quran-desktop-trace-utils.mjs";

const PRODUCTION_URL = "https://quran-learn26.web.app/";
const WHEEL_STEPS = Math.max(4, Math.min(30, Number(process.env.QURANAI_PROFILE_WHEEL_STEPS) || 14));
const WHEEL_DELTA = 520;
const WHEEL_PAUSE_MS = 140;
const TRACE_TIMEOUT_MS = 30_000;

function createRuntimeProfileScript() {
  return `(() => {
    const profile = {
      enabled: false,
      frameIntervals: [],
      longTasks: [],
      layoutShifts: [],
      previousFrame: 0,
    };
    window.__quranDesktopProfile = profile;

    try {
      new PerformanceObserver((list) => {
        if (!profile.enabled) return;
        for (const entry of list.getEntries()) {
          profile.longTasks.push({
            durationMs: Number(entry.duration.toFixed(2)),
            startTimeMs: Number(entry.startTime.toFixed(2)),
          });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {}

    try {
      new PerformanceObserver((list) => {
        if (!profile.enabled) return;
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          const sources = Array.from(entry.sources || []).slice(0, 5).map((source) => {
            const node = source.node;
            const element = node instanceof Element ? node : node?.parentElement;
            const row = element?.closest?.(".ayat-row");
            const rect = (value) => value ? {
              x: Number(value.x.toFixed(1)),
              y: Number(value.y.toFixed(1)),
              width: Number(value.width.toFixed(1)),
              height: Number(value.height.toFixed(1)),
            } : null;
            return {
              target: row?.dataset?.ayatKey || element?.id || element?.getAttribute?.("class") || element?.tagName || null,
              previousRect: rect(source.previousRect),
              currentRect: rect(source.currentRect),
            };
          });
          profile.layoutShifts.push({
            value: Number(entry.value.toFixed(5)),
            startTimeMs: Number(entry.startTime.toFixed(2)),
            sources,
          });
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}

    const sampleFrame = (now) => {
      if (profile.enabled && profile.previousFrame > 0) {
        profile.frameIntervals.push(Number((now - profile.previousFrame).toFixed(2)));
        if (profile.frameIntervals.length > 5000) profile.frameIntervals.shift();
      }
      profile.previousFrame = now;
      requestAnimationFrame(sampleFrame);
    };
    requestAnimationFrame(sampleFrame);
  })();`;
}

async function saveChromeTrace(cdp, tracePath) {
  const completed = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Chrome did not finish exporting its trace stream.")), TRACE_TIMEOUT_MS);
    cdp.once("Tracing.tracingComplete", (event) => {
      clearTimeout(timer);
      resolve(event);
    });
    cdp.once("Inspector.detached", () => {
      clearTimeout(timer);
      reject(new Error("Chrome DevTools disconnected before the trace was exported."));
    });
  });

  await cdp.send("Tracing.end");
  const { stream } = await completed;
  if (!stream) throw new Error("Chrome returned no trace stream.");

  const chunks = [];
  let eof = false;
  while (!eof) {
    const part = await cdp.send("IO.read", { handle: stream });
    chunks.push(Buffer.from(part.data || "", part.base64Encoded ? "base64" : "utf8"));
    eof = part.eof === true;
  }
  await cdp.send("IO.close", { handle: stream }).catch(() => {});
  const trace = Buffer.concat(chunks);
  if (trace.length < 100) throw new Error("Chrome returned an unexpectedly small trace file.");
  await writeFile(tracePath, trace);
  return trace.length;
}

async function main() {
  const outputDirectory = path.resolve(process.env.QURANAI_TRACE_DIR || "artifacts/performance");
  await mkdir(outputDirectory, { recursive: true });

  const stem = createDesktopTraceStem();
  const tracePath = path.join(outputDirectory, `${stem}.trace.json`);
  const summaryPath = path.join(outputDirectory, `${stem}.summary.json`);
  const screenshotPath = path.join(outputDirectory, `${stem}.png`);
  const chromePath = process.env.QURANAI_CHROME_PATH?.trim();

  const launchOptions = {
    headless: false,
    args: ["--start-maximized"],
  };
  if (chromePath) launchOptions.executablePath = chromePath;
  else launchOptions.channel = "chrome";

  let browser;
  try {
    console.log("[QuranAI desktop trace] Launching installed Google Chrome in a visible, maximized window.");
    browser = await chromium.launch(launchOptions);
    const context = await browser.newContext({ viewport: null });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);

    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.addInitScript(createRuntimeProfileScript());

    const configuredUrl = process.env.QURANAI_PROFILE_URL || PRODUCTION_URL;
    await page.goto(configuredUrl, { waitUntil: "domcontentloaded" });

    const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
    if (await guestButton.count()) {
      await guestButton.click();
      await guestButton.waitFor({ state: "detached", timeout: 30_000 }).catch(() => {});
    }

    await page.evaluate(() => {
      if (!window.location.hash.includes("/quran/2")) {
        window.location.hash = "#/quran/2";
      }
    });

    const reader = page.locator(".ayat-scroll");
    await reader.waitFor({ state: "visible", timeout: 45_000 });
    const firstAyat = reader.locator(".ayat-row").first();
    await firstAyat.waitFor({ state: "visible", timeout: 30_000 });
    const ayatKey = await firstAyat.getAttribute("data-ayat-key");
    if (!ayatKey?.startsWith("2:")) {
      throw new Error(`The real Quran reader did not open on Al-Baqarah: expected an ayat key beginning with "2:", received "${ayatKey}".`);
    }

    await page.evaluate(async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    await page.waitForTimeout(900);

    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    const metricsBefore = await cdp.send("Performance.getMetrics");
    await cdp.send("Tracing.start", {
      categories: getQuranDesktopTraceCategories({
        includeInvalidationTracking: process.env.QURANAI_TRACE_LAYOUT_INVALIDATION === "true",
      }).join(","),
      transferMode: "ReturnAsStream",
    });

    const startState = await page.evaluate(() => {
      const scroller = document.querySelector(".ayat-scroll");
      const profile = window.__quranDesktopProfile;
      profile.enabled = true;
      profile.previousFrame = 0;
      profile.scrollEvents = 0;
      profile.trackScroll = () => { profile.scrollEvents += 1; };
      scroller?.addEventListener("scroll", profile.trackScroll, { passive: true });
      return {
        scrollTop: scroller?.scrollTop ?? 0,
        scrollHeight: scroller?.scrollHeight ?? 0,
        clientHeight: scroller?.clientHeight ?? 0,
        rowCount: scroller?.querySelectorAll(".ayat-row").length ?? 0,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio,
        },
      };
    });

    const bounds = await reader.boundingBox();
    if (!bounds) throw new Error("The Quran reader has no visible bounding box.");
    await page.mouse.move(
      Math.round(bounds.x + Math.max(20, bounds.width / 2)),
      Math.round(bounds.y + Math.min(130, Math.max(60, bounds.height / 3)))
    );

    console.log(`[QuranAI desktop trace] Recording ${WHEEL_STEPS} real mouse-wheel inputs on /quran/2…`);
    for (let step = 0; step < WHEEL_STEPS; step += 1) {
      await page.mouse.wheel(0, WHEEL_DELTA);
      await page.waitForTimeout(WHEEL_PAUSE_MS);
    }
    await page.waitForTimeout(500);

    const endState = await page.evaluate(() => {
      const scroller = document.querySelector(".ayat-scroll");
      const profile = window.__quranDesktopProfile;
      profile.enabled = false;
      scroller?.removeEventListener("scroll", profile.trackScroll);
      const intervals = [...profile.frameIntervals];
      const sorted = intervals.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
      const percentile = (fraction) => sorted.length
        ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * fraction))]
        : 0;
      return {
        scrollTop: scroller?.scrollTop ?? 0,
        scrollHeight: scroller?.scrollHeight ?? 0,
        rowCount: scroller?.querySelectorAll(".ayat-row").length ?? 0,
        scrollEvents: profile.scrollEvents || 0,
        frameIntervals: intervals,
        longTasks: profile.longTasks,
        layoutShifts: profile.layoutShifts,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
          devicePixelRatio: window.devicePixelRatio,
        },
      };
    });

    const metricsAfter = await cdp.send("Performance.getMetrics");
    const traceBytes = await saveChromeTrace(cdp, tracePath);
    await page.screenshot({ path: screenshotPath, fullPage: false }).catch(() => {});

    const frameSummary = summarizeFrameIntervals(endState.frameIntervals);
    const longTaskTotalMs = endState.longTasks.reduce((sum, task) => sum + task.durationMs, 0);
    const summary = {
      capturedAt: new Date().toISOString(),
      source: "visible Google Chrome on the user's workstation",
      url: page.url(),
      browserVersion: browser.version(),
      viewport: startState.viewport,
      route: "/quran/2",
      input: {
        type: "mouse-wheel",
        steps: WHEEL_STEPS,
        deltaYPerStep: WHEEL_DELTA,
        pauseBetweenStepsMs: WHEEL_PAUSE_MS,
      },
      reader: {
        initialScrollTop: startState.scrollTop,
        finalScrollTop: endState.scrollTop,
        initialScrollHeight: startState.scrollHeight,
        finalScrollHeight: endState.scrollHeight,
        initialRowCount: startState.rowCount,
        finalRowCount: endState.rowCount,
        moved: endState.scrollTop > startState.scrollTop,
        pageErrors,
      },
      frames: frameSummary,
      longTasks: {
        count: endState.longTasks.length,
        totalDurationMs: Number(longTaskTotalMs.toFixed(2)),
        maxDurationMs: endState.longTasks.length
          ? Math.max(...endState.longTasks.map((task) => task.durationMs))
          : 0,
        samples: endState.longTasks.slice(0, 20),
      },
      layoutShifts: {
        count: endState.layoutShifts.length,
        cumulativeLayoutShift: Number(endState.layoutShifts.reduce((sum, entry) => sum + entry.value, 0).toFixed(5)),
        samples: endState.layoutShifts.slice(0, 20),
      },
      cdpMetricDeltas: diffCdpPerformanceMetrics(metricsBefore.metrics, metricsAfter.metrics),
      artifacts: {
        trace: path.basename(tracePath),
        screenshot: path.basename(screenshotPath),
        traceBytes,
      },
    };

    await writeFile(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
    console.log("\n[QuranAI desktop trace] Capture complete:");
    console.log(JSON.stringify(summary, null, 2));
    console.log(`\nChrome Performance trace: ${tracePath}`);
    console.log(`Summary: ${summaryPath}`);
    console.log(`Screenshot: ${screenshotPath}`);

    if (!summary.reader.moved) {
      console.warn("[QuranAI desktop trace] WARNING: the reader did not scroll. Review the browser window and rerun.");
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error("[QuranAI desktop trace] Capture failed:", error?.stack || error);
  process.exitCode = 1;
});
