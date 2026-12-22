import { expect, test } from "@playwright/test";

const installRuntimeProfiler = async (page) => {
  await page.addInitScript(() => {
    const profile = {
      enabled: false,
      frameIntervals: [],
      longTasks: [],
      layoutShifts: [],
      scrollEvents: 0,
      phase: "startup",
    };
    window.__quranRuntimeProfile = profile;

    try {
      new PerformanceObserver((list) => {
        if (!profile.enabled) return;
        for (const entry of list.getEntries()) {
          profile.longTasks.push({
            duration: Number(entry.duration.toFixed(2)),
            startTime: Number(entry.startTime.toFixed(2)),
          });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {}

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          const sources = Array.from(entry.sources || []).slice(0, 4).map((source) => {
            const node = source.node;
            const element = node instanceof Element ? node : node?.parentElement;
            const row = element?.closest?.(".ayat-row");
            const rect = value => value ? {
              x: Number(value.x.toFixed(1)),
              y: Number(value.y.toFixed(1)),
              width: Number(value.width.toFixed(1)),
              height: Number(value.height.toFixed(1)),
            } : null;
            const previousRect = rect(source.previousRect);
            const currentRect = rect(source.currentRect);
            return {
              target: row?.dataset?.ayatKey || element?.id || element?.getAttribute?.("class") || element?.tagName || null,
              previousRect,
              currentRect,
            };
          });
          // Programmatic scrolling moves the non-sticky surah footer completely out
          // of the visual viewport. That is not content reflow, so exclude empty rects.
          const visibleSources = sources.filter(source =>
            source.currentRect && source.currentRect.width > 0 && source.currentRect.height > 0
          );
          if (sources.length > 0 && visibleSources.length === 0) continue;
          profile.layoutShifts.push({
            phase: profile.phase,
            value: Number(entry.value.toFixed(5)),
            sources,
          });
          if (profile.layoutShifts.length > 100) profile.layoutShifts.shift();
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}

    let sampling = false;
    const sampleFrame = (now) => {
      if (!sampling) return;
      if (profile.enabled && profile.previousFrame > 0) {
        profile.frameIntervals.push(Number((now - profile.previousFrame).toFixed(2)));
        if (profile.frameIntervals.length > 3000) profile.frameIntervals.shift();
      }
      profile.previousFrame = now;
      requestAnimationFrame(sampleFrame);
    };
    profile.startFrameSampling = () => {
      if (sampling) return;
      sampling = true;
      profile.previousFrame = 0;
      requestAnimationFrame(sampleFrame);
    };
    profile.stopFrameSampling = () => { sampling = false; };
  });
};

const enterQuranAndWaitForReader = async (page, viewport) => {
  if (viewport) await page.setViewportSize(viewport);
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/");
  const navigationTiming = await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    return {
      domContentLoadedMs: Number((entry?.domContentLoadedEventEnd || 0).toFixed(1)),
      loadEventMs: Number((entry?.loadEventEnd || 0).toFixed(1)),
    };
  });
  const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
  await expect(guestButton).toBeVisible({ timeout: 15_000 });
  const loginReadyMs = await page.evaluate(() => Number(performance.now().toFixed(1)));
  await guestButton.click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 15_000 });

  // Keep the authenticated guest session in the same page, then open the exact Quran route.
  await page.evaluate(() => { window.location.hash = "#/quran/2"; });
  const reader = page.locator(".ayat-scroll");
  await expect(reader).toBeVisible({ timeout: 30_000 });
  await expect(reader.locator(".ayat-row").first()).toBeVisible({ timeout: 30_000 });
  await expect(reader.locator(".ayat-row").first()).toHaveAttribute("data-ayat-key", /^2:/);
  const readerReadyMs = await page.evaluate(() => Number(performance.now().toFixed(1)));
  const startupProfile = {
    navigation: navigationTiming,
    loginReadyMs,
    readerReadyMs,
    viewport: viewport || { width: null, height: null },
  };
  console.info("[QURANAI_STARTUP_PROFILE]", JSON.stringify(startupProfile));
  expect(loginReadyMs).toBeLessThan(15_000);
  expect(readerReadyMs).toBeLessThan(25_000);
  return pageErrors;
};

const collectScrollProfile = async (page) => page.evaluate(async () => {
  const profile = window.__quranRuntimeProfile;
  const scroller = document.querySelector(".ayat-scroll");
  if (!profile || !scroller) throw new Error("Runtime profiler or Quran reader was not initialized.");

  const initialRowCount = scroller.querySelectorAll(".ayat-row").length;
  await document.fonts?.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  profile.phase = "scroll";
  const initialScrollHeight = scroller.scrollHeight;
  const scrollEventsBefore = profile.scrollEvents;
  const onScroll = () => { profile.scrollEvents += 1; };
  scroller.addEventListener("scroll", onScroll, { passive: true });

  profile.startFrameSampling();
  profile.enabled = true;
  await new Promise(resolve => {
    const startedAt = performance.now();
    const step = (now) => {
      scroller.scrollTop = Math.min(
        Math.max(0, scroller.scrollHeight - scroller.clientHeight),
        scroller.scrollTop + 18
      );
      if (now - startedAt < 2200) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  // Exercise the incremental-loading boundary explicitly, then allow React to commit new rows.
  const beforePaginationRows = scroller.querySelectorAll(".ayat-row").length;
  scroller.scrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight - 120);
  scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 180));
  profile.enabled = false;
  profile.stopFrameSampling();
  scroller.removeEventListener("scroll", onScroll);

  const frames = [...profile.frameIntervals];
  const sortedFrames = [...frames].sort((a, b) => a - b);
  const percentile = (values, p) => values.length
    ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * p))]
    : 0;
  const scrollLayoutShifts = profile.layoutShifts.filter(entry => entry.phase === "scroll");
  const startupLayoutShifts = profile.layoutShifts.filter(entry => entry.phase === "startup");
  const startupCls = startupLayoutShifts.reduce((sum, entry) => sum + entry.value, 0);
  const scrollCls = scrollLayoutShifts.reduce((sum, entry) => sum + entry.value, 0);
  const longTaskTotalMs = profile.longTasks.reduce((sum, task) => sum + task.duration, 0);

  return {
    viewport: { width: innerWidth, height: innerHeight },
    initialRowCount,
    finalRowCount: scroller.querySelectorAll(".ayat-row").length,
    paginationAddedRows: scroller.querySelectorAll(".ayat-row").length > beforePaginationRows,
    initialScrollHeight,
    finalScrollHeight: scroller.scrollHeight,
    scrollEvents: profile.scrollEvents - scrollEventsBefore,
    sampledFrames: frames.length,
    missedFramesOver25ms: frames.filter(value => value > 25).length,
    missedFramesOver50ms: frames.filter(value => value > 50).length,
    maxFrameGapMs: frames.length ? Math.max(...frames) : 0,
    p95FrameGapMs: percentile(sortedFrames, 0.95),
    longTaskCount: profile.longTasks.length,
    longTaskTotalMs: Number(longTaskTotalMs.toFixed(2)),
    maxLongTaskMs: profile.longTasks.length ? Math.max(...profile.longTasks.map(task => task.duration)) : 0,
    startupLayoutShiftCount: startupLayoutShifts.length,
    startupCumulativeLayoutShift: Number(startupCls.toFixed(5)),
    scrollLayoutShiftCount: scrollLayoutShifts.length,
    scrollCumulativeLayoutShift: Number(scrollCls.toFixed(5)),
    layoutShiftSamples: scrollLayoutShifts.slice(0, 6),
  };
});

test.describe("QuranAI /quran/2 runtime performance", () => {
  test("profiles missed frames, long tasks and layout shifts during desktop scrolling", async ({ page }) => {
    await installRuntimeProfiler(page);
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1440, height: 900 });
    const profile = await collectScrollProfile(page);
    console.info("[QURANAI_RUNTIME_PROFILE][desktop]", JSON.stringify(profile));

    expect(profile.sampledFrames).toBeGreaterThan(10);
    expect(profile.scrollEvents).toBeGreaterThan(0);
    expect(profile.finalRowCount).toBeGreaterThan(profile.initialRowCount);
    expect(profile.paginationAddedRows).toBe(true);
    expect(pageErrors).toEqual([]);
    await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  });

  test("profiles missed frames, long tasks and layout shifts during mobile scrolling", async ({ page }) => {
    await installRuntimeProfiler(page);
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 390, height: 844 });
    const profile = await collectScrollProfile(page);
    console.info("[QURANAI_RUNTIME_PROFILE][mobile]", JSON.stringify(profile));

    expect(profile.sampledFrames).toBeGreaterThan(10);
    expect(profile.scrollEvents).toBeGreaterThan(0);
    expect(profile.finalRowCount).toBeGreaterThanOrEqual(profile.initialRowCount);
    expect(pageErrors).toEqual([]);
    await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  });

  test("profiles fullscreen modal readiness, frame gaps and long tasks", async ({ page }) => {
    await installRuntimeProfiler(page);
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1440, height: 900 });
    const firstAyat = page.locator(".ayat-row").first();
    let focusButton = firstAyat.getByTitle("Afficher en plein écran (Focus)");
    if (await focusButton.count() === 0) {
      await firstAyat.locator(".ayat-main").click();
      focusButton = firstAyat.getByTitle("Afficher en plein écran (Focus)");
    }
    await expect(focusButton).toBeVisible({ timeout: 10_000 });
    const startedAt = await page.evaluate(() => {
      const profile = window.__quranRuntimeProfile;
      profile.phase = "fullscreen";
      profile.enabled = true;
      profile.startFrameSampling();
      return performance.now();
    });
    await focusButton.click();
    await expect(page.locator("#ayat-fullscreen-modal")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("#fs-arabic-text")).toBeVisible({ timeout: 10_000 });
    const modalReadyMs = await page.evaluate(
      startTime => Number((performance.now() - startTime).toFixed(2)),
      startedAt
    );
    const profile = await page.evaluate(async (readyMs) => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise(resolve => setTimeout(resolve, 350));
      const profiler = window.__quranRuntimeProfile;
      profiler.enabled = false;
      profiler.stopFrameSampling();
      const frames = [...profiler.frameIntervals];
      const sorted = [...frames].sort((a, b) => a - b);
      const percentile = (values, p) => values.length ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * p))] : 0;
      const tasks = [...profiler.longTasks];
      return {
        modalReadyMs: readyMs,
        sampledFrames: frames.length,
        missedFramesOver25ms: frames.filter(value => value > 25).length,
        missedFramesOver50ms: frames.filter(value => value > 50).length,
        maxFrameGapMs: frames.length ? Math.max(...frames) : 0,
        p95FrameGapMs: Number(percentile(sorted, 0.95).toFixed(2)),
        longTaskCount: tasks.length,
        maxLongTaskMs: tasks.length ? Math.max(...tasks.map(task => task.duration)) : 0,
        arabicTextCharacters: document.querySelector("#fs-arabic-text")?.textContent?.trim().length || 0,
      };
    }, modalReadyMs);
    console.info("[QURANAI_RUNTIME_PROFILE][fullscreen]", JSON.stringify(profile));
    expect(profile.modalReadyMs).toBeLessThan(8000);
    expect(profile.sampledFrames).toBeGreaterThan(10);
    expect(profile.p95FrameGapMs).toBeLessThan(150);
    expect(profile.maxFrameGapMs).toBeLessThan(300);
    expect(profile.arabicTextCharacters).toBeGreaterThan(0);
    expect(pageErrors).toEqual([]);
    await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  });

  test("opens and applies the dedicated Quran page performance options", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1440, height: 900 });

    const openPerformance = page.getByRole("button", { name: "Performance Coran" });
    await expect(openPerformance).toBeVisible();
    await openPerformance.click();

    const dialog = page.getByRole("dialog", { name: "Performance de la page Coran" });
    await expect(dialog).toBeVisible();

    const switchLabels = [
      "TIMESTAMPS AUDIO",
      "LETTRE PAR LETTRE",
      "ANIMATIONS DE TRANSITION",
      "CALCULS AVANCÉS",
    ];
    for (const label of switchLabels) {
      await expect(dialog.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "true");
    }

    await dialog.getByRole("button", { name: "ACTIVER LE MODE PERFORMANCE" }).click();
    await expect(dialog.getByTestId("quran-performance-status")).toHaveText("Mode performance actif");
    for (const label of switchLabels) {
      await expect(dialog.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "false");
    }

    await dialog.getByRole("switch", { name: "CALCULS AVANCÉS" }).click();
    await expect(dialog.getByRole("switch", { name: "CALCULS AVANCÉS" })).toHaveAttribute("aria-checked", "true");
    await expect(dialog.getByRole("switch", { name: "TIMESTAMPS AUDIO" })).toHaveAttribute("aria-checked", "false");

    await dialog.getByRole("button", { name: "RÉTABLIR LA QUALITÉ COMPLÈTE" }).click();
    for (const label of switchLabels) {
      await expect(dialog.getByRole("switch", { name: label })).toHaveAttribute("aria-checked", "true");
    }
    await expect(dialog.getByTestId("quran-performance-status")).toHaveText("Qualité complète active");
    expect(pageErrors).toEqual([]);
  });

  test("toggles ayat auto-scroll from the submenu and keeps the preference for following ayats", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1440, height: 900 });
    const firstAyat = page.locator(".ayat-row").first();
    const ayatMain = firstAyat.locator(".ayat-main");
    await ayatMain.click();

    const toggle = firstAyat.getByTestId("ayat-auto-scroll-debug-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveAttribute("aria-label", "Désactiver le défilement automatique");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).toHaveAttribute("aria-label", "Activer le défilement automatique");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("quran_disable_ayat_auto_scroll"))).toBe("true");

    await ayatMain.click();
    await ayatMain.click();
    const reopenedToggle = firstAyat.getByTestId("ayat-auto-scroll-debug-toggle");
    await expect(reopenedToggle).toBeVisible();
    await expect(reopenedToggle).toHaveAttribute("aria-pressed", "true");

    await reopenedToggle.click();
    await expect(reopenedToggle).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => page.evaluate(() => localStorage.getItem("quran_disable_ayat_auto_scroll"))).toBe("false");
    expect(pageErrors).toEqual([]);
  });

});
