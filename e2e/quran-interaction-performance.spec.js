import { expect, test } from "@playwright/test";

const installInteractionProfiler = async (page) => {
  await page.addInitScript(() => {
    const profile = {
      enabled: false,
      phase: "idle",
      frameIntervals: [],
      longTasks: [],
      layoutShifts: [],
      scrollEvents: 0,
      previousFrame: 0,
      startFrameSampling() {
        if (this.sampling) return;
        this.sampling = true;
        this.previousFrame = 0;
        const sample = (now) => {
          if (!this.sampling) return;
          if (this.enabled && this.previousFrame > 0) {
            this.frameIntervals.push(now - this.previousFrame);
            if (this.frameIntervals.length > 2000) this.frameIntervals.shift();
          }
          this.previousFrame = now;
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      },
      stopFrameSampling() {
        this.sampling = false;
      },
    };
    window.__quranInteractionProfile = profile;

    try {
      new PerformanceObserver((list) => {
        if (!profile.enabled) return;
        for (const entry of list.getEntries()) {
          if (entry.startTime < profile.startedAt) continue;
          profile.longTasks.push({
            duration: Number(entry.duration.toFixed(2)),
            startTime: Number(entry.startTime.toFixed(2)),
          });
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {}

    try {
      new PerformanceObserver((list) => {
        if (!profile.enabled) return;
        for (const entry of list.getEntries()) {
          if (entry.startTime < profile.startedAt) continue;
          const sources = Array.from(entry.sources || []).slice(0, 4).map((source) => {
            const node = source.node;
            const element = node instanceof Element ? node : node?.parentElement;
            const rect = value => value ? {
              x: Number(value.x.toFixed(1)),
              y: Number(value.y.toFixed(1)),
              width: Number(value.width.toFixed(1)),
              height: Number(value.height.toFixed(1)),
            } : null;
            return {
              target: element?.className?.toString?.() || element?.id || element?.tagName || null,
              previousRect: rect(source.previousRect),
              currentRect: rect(source.currentRect),
            };
          });
          profile.layoutShifts.push({
            value: Number(entry.value.toFixed(5)),
            hadRecentInput: Boolean(entry.hadRecentInput),
            startTime: Number(entry.startTime.toFixed(2)),
            sources,
          });
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}

    document.addEventListener("scroll", (event) => {
      if (profile.enabled && event.target instanceof Element && event.target.matches(".ayat-scroll")) {
        profile.scrollEvents += 1;
      }
    }, true);
  });
};

const enterReader = async (page, viewport = { width: 1440, height: 900 }) => {
  await page.setViewportSize(viewport);
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.goto("/");
  const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
  await expect(guestButton).toBeVisible({ timeout: 15_000 });
  await guestButton.click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 15_000 });

  await page.evaluate(() => { window.location.hash = "#/quran/2"; });
  const reader = page.locator(".ayat-scroll");
  await expect(reader).toBeVisible({ timeout: 30_000 });
  await expect(reader.locator(".ayat-row").first()).toHaveAttribute("data-ayat-key", /^2:/, { timeout: 30_000 });
  await expect(page.locator('.ayat-row[data-ayat-key="2:1"] .ayat-main')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(async () => {
    await document.fonts?.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  return pageErrors;
};

const measureInteraction = async (page, name, action, completion, settleMs = 120) => {
  const baseline = await page.evaluate((phase) => {
    const profile = window.__quranInteractionProfile;
    const scroller = document.querySelector(".ayat-scroll");
    if (!profile || !scroller) throw new Error("Le profileur ou le lecteur Coran est indisponible.");

    profile.enabled = false;
    profile.stopFrameSampling();
    profile.frameIntervals.length = 0;
    profile.longTasks.length = 0;
    profile.layoutShifts.length = 0;
    profile.scrollEvents = 0;
    profile.phase = phase;
    profile.startedAt = performance.now();

    const rows = Array.from(scroller.querySelectorAll(".ayat-row"));
    const anchor = rows.find(row => {
      const rect = row.getBoundingClientRect();
      const bounds = scroller.getBoundingClientRect();
      return rect.bottom > bounds.top && rect.top < bounds.bottom;
    }) || rows[0];
    const scrollerRect = scroller.getBoundingClientRect();
    const anchorRect = anchor?.getBoundingClientRect();

    profile.enabled = true;
    profile.startFrameSampling();
    return {
      startedAt: performance.now(),
      scrollTop: scroller.scrollTop,
      anchorKey: anchor?.getAttribute("data-ayat-key") || null,
      anchorOffset: anchorRect && scrollerRect ? anchorRect.top - scrollerRect.top : null,
      readerTop: scrollerRect.top,
    };
  }, name);

  await action();
  await completion();
  const readyAt = await page.evaluate(() => performance.now());
  await page.waitForTimeout(settleMs);

  return page.evaluate(({ baseline, phase, readyAt }) => {
    const profile = window.__quranInteractionProfile;
    const scroller = document.querySelector(".ayat-scroll");
    profile.enabled = false;
    profile.stopFrameSampling();

    const frames = [...profile.frameIntervals].filter(Number.isFinite).sort((a, b) => a - b);
    const percentile = (values, p) => values.length
      ? Number(values[Math.min(values.length - 1, Math.floor((values.length - 1) * p))].toFixed(2))
      : 0;
    const longTasks = profile.longTasks;
    const shifts = profile.layoutShifts;
    const noInputCls = shifts.filter(item => !item.hadRecentInput).reduce((sum, item) => sum + item.value, 0);
    const allShiftScore = shifts.reduce((sum, item) => sum + item.value, 0);
    const anchor = baseline.anchorKey
      ? Array.from(scroller?.querySelectorAll(".ayat-row") || [])
        .find(row => row.getAttribute("data-ayat-key") === baseline.anchorKey)
      : null;
    const scrollerRect = scroller?.getBoundingClientRect();
    const anchorRect = anchor?.getBoundingClientRect();
    const sortedTasks = longTasks.map(task => task.duration).sort((a, b) => a - b);

    return {
      phase,
      actionReadyMs: Number((readyAt - baseline.startedAt).toFixed(2)),
      sampledFrames: frames.length,
      p95FrameGapMs: percentile(frames, 0.95),
      maxFrameGapMs: frames.length ? Number(Math.max(...frames).toFixed(2)) : 0,
      missedFramesOver25ms: frames.filter(value => value > 25).length,
      missedFramesOver50ms: frames.filter(value => value > 50).length,
      longTaskCount: longTasks.length,
      maxLongTaskMs: sortedTasks.length ? Number(sortedTasks[sortedTasks.length - 1].toFixed(2)) : 0,
      noInputCls: Number(noInputCls.toFixed(5)),
      interactionShiftScore: Number(allShiftScore.toFixed(5)),
      layoutShiftCount: shifts.length,
      scrollEvents: profile.scrollEvents,
      scrollTopDelta: scroller ? Number((scroller.scrollTop - baseline.scrollTop).toFixed(2)) : null,
      anchorOffsetDelta: anchor && scrollerRect && anchorRect && baseline.anchorOffset != null
        ? Number(((anchorRect.top - scrollerRect.top) - baseline.anchorOffset).toFixed(2))
        : null,
      readerTopDelta: scrollerRect ? Number((scrollerRect.top - baseline.readerTop).toFixed(2)) : null,
      layoutShiftTargets: [...new Set(shifts.flatMap(item => (item.sources || []).map(source => source.target).filter(Boolean)))].slice(0, 20),
      layoutShiftSamples: shifts.slice(0, 5),
    };
  }, { baseline, phase: name, readyAt });
};

const assertInteractionBudget = (profile, { maxInteractionShift = 0.15, expectedFlowReflow = false } = {}) => {
  console.info("[QURANAI_INTERACTION_PERFORMANCE]", JSON.stringify(profile));
  expect(profile.sampledFrames, profile.phase + " doit réellement traverser plusieurs frames").toBeGreaterThanOrEqual(6);
  expect(profile.actionReadyMs, profile.phase + " doit rester réactif").toBeLessThan(1_500);
  expect(profile.p95FrameGapMs, profile.phase + " : p95 des frames manquées").toBeLessThan(50);
  expect(profile.maxFrameGapMs, profile.phase + " : pause maximale d'une frame").toBeLessThan(500);
  expect(profile.maxLongTaskMs, profile.phase + " : longue tâche maximale").toBeLessThan(250);
  expect(profile.noInputCls, profile.phase + " : CLS hors interaction").toBeLessThanOrEqual(0.02);
  expect(profile.interactionShiftScore, profile.phase + " : déplacement cumulé pendant l'action").toBeLessThanOrEqual(maxInteractionShift);
  if (expectedFlowReflow) {
    expect(
      profile.layoutShiftTargets.every(target => /(^|\s)(ayat-row|ayat-mastery-col|submenu-anim-wrap)(\s|$)|^(BUTTON|SELECT)$/.test(target)),
      profile.phase + " ne doit déplacer que le sous-menu et les versets qui le suivent"
    ).toBe(true);
  }
  expect(Math.abs(profile.scrollTopDelta ?? 0), profile.phase + " doit préserver le scroll").toBeLessThanOrEqual(2);
  expect(Math.abs(profile.readerTopDelta ?? 0), profile.phase + " ne doit pas déplacer le lecteur").toBeLessThanOrEqual(2);
  expect(Math.abs(profile.anchorOffsetDelta ?? 0), profile.phase + " doit préserver l'ancre visible").toBeLessThanOrEqual(3);
};

test.describe("QuranAI / interactions, animations et budget de fluidité", () => {
  test("profiles presentation controls and inline header panels on desktop", async ({ page }) => {
    await installInteractionProfiler(page);
    const pageErrors = await enterReader(page, { width: 1440, height: 900 });

    const tuneToggle = page.getByTestId("verse-presentation-toggle-tune");
    const tunePanel = page.getByTestId("verse-presentation-tune-panel");
    await expect(tuneToggle).toBeVisible();

    let profile = await measureInteraction(
      page,
      "desktop-tune-open",
      () => tuneToggle.click(),
      () => expect(tunePanel).toBeVisible()
    );
    assertInteractionBudget(profile);

    profile = await measureInteraction(
      page,
      "desktop-tune-close",
      () => tuneToggle.click(),
      () => expect(tunePanel).toHaveCount(0)
    );
    assertInteractionBudget(profile);

    const mushafMode = page.getByTestId("verse-presentation-mode-mushaf");
    profile = await measureInteraction(
      page,
      "desktop-presentation-mode-change",
      () => mushafMode.click(),
      () => expect(mushafMode).toHaveAttribute("aria-checked", "true")
    );
    assertInteractionBudget(profile);

    const resetPresentation = page.getByTestId("verse-presentation-reset");
    profile = await measureInteraction(
      page,
      "desktop-presentation-reset",
      () => resetPresentation.click(),
      () => expect(page.getByTestId("verse-presentation-mode-classic")).toHaveAttribute("aria-checked", "true")
    );
    assertInteractionBudget(profile);

    const fontSlider = page.getByTestId("vp-slider-font-size");
    profile = await measureInteraction(
      page,
      "desktop-keyboard-font-slider",
      async () => {
        await tuneToggle.click();
        await expect(tunePanel).toBeVisible();
        await fontSlider.focus();
        await fontSlider.press("ArrowRight");
      },
      () => expect.poll(() => fontSlider.inputValue()).toBe("34")
    );
    assertInteractionBudget(profile);

    await tuneToggle.click();
    await expect(tunePanel).toHaveCount(0);

    const rootButton = page.getByTestId("surah-header-root-btn");
    const rootPanel = page.getByTestId("surah-header-root-panel");
    profile = await measureInteraction(
      page,
      "desktop-header-root-panel-open",
      () => rootButton.click(),
      () => expect(rootPanel).toBeVisible()
    );
    assertInteractionBudget(profile);

    profile = await measureInteraction(
      page,
      "desktop-header-root-panel-close",
      () => rootPanel.getByRole("button", { name: "Fermer" }).click(),
      () => expect(rootPanel).toHaveCount(0)
    );
    assertInteractionBudget(profile);

    expect(pageErrors).toEqual([]);
  });

  test("profiles submenu open, learning-mode switch and close animations", async ({ page }) => {
    await installInteractionProfiler(page);
    const pageErrors = await enterReader(page);
    const firstAyatMain = page.locator('.ayat-row[data-ayat-key="2:1"] .ayat-main');
    const submenu = page.getByTestId("animated-submenu");

    // Warm up the lazy submenu module before measuring its recurring animation cost.
    await firstAyatMain.click();
    await expect(submenu).toHaveAttribute("data-submenu-state", "open");
    await firstAyatMain.click();
    await expect(submenu).toHaveCount(0);

    let profile = await measureInteraction(
      page,
      "submenu-open-animation",
      () => firstAyatMain.click(),
      () => expect(submenu).toHaveAttribute("data-submenu-state", "open")
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });

    const discoveryTab = submenu.locator(".submenu-header .mode-btn").filter({ hasText: "DÉCOUVERTE" });
    await expect(discoveryTab).toBeVisible();
    profile = await measureInteraction(
      page,
      "submenu-learning-mode-switch",
      () => discoveryTab.click(),
      async () => {
        await expect(discoveryTab).toHaveClass(/active/);
        await expect(submenu.getByText(/SUIVANT/)).toBeVisible({ timeout: 1_500 });
      }
    );
    assertInteractionBudget(profile);

    profile = await measureInteraction(
      page,
      "submenu-close-animation",
      () => firstAyatMain.click(),
      () => expect(submenu).toHaveCount(0)
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });
    expect(pageErrors).toEqual([]);
  });

  test("honors reduced motion without delayed submenu mounting or removal", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await installInteractionProfiler(page);
    const pageErrors = await enterReader(page);
    const firstAyatMain = page.locator('.ayat-row[data-ayat-key="2:1"] .ayat-main');
    const submenu = page.getByTestId("animated-submenu");

    let profile = await measureInteraction(
      page,
      "reduced-motion-submenu-open",
      () => firstAyatMain.click(),
      async () => {
        await expect(submenu).toHaveAttribute("data-submenu-anim", "off", { timeout: 300 });
        await expect(submenu).toHaveAttribute("data-submenu-state", "open", { timeout: 150 });
      }
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });

    profile = await measureInteraction(
      page,
      "reduced-motion-submenu-close",
      () => firstAyatMain.click(),
      () => expect(submenu).toHaveCount(0, { timeout: 150 })
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });
    expect(pageErrors).toEqual([]);
  });
});

test.describe("QuranAI / mobile touch interaction performance", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });

  test("profiles touch opening and closing of the presentation panel and Ayat submenu", async ({ page }) => {
    await installInteractionProfiler(page);
    const pageErrors = await enterReader(page, { width: 390, height: 844 });

    const tuneToggle = page.getByTestId("verse-presentation-toggle-tune");
    const tunePanel = page.getByTestId("verse-presentation-tune-panel");
    let profile = await measureInteraction(
      page,
      "mobile-touch-tune-open",
      () => tuneToggle.tap(),
      () => expect(tunePanel).toBeVisible()
    );
    assertInteractionBudget(profile);

    profile = await measureInteraction(
      page,
      "mobile-touch-tune-close",
      () => tuneToggle.tap(),
      () => expect(tunePanel).toHaveCount(0)
    );
    assertInteractionBudget(profile);

    const firstAyatMain = page.locator('.ayat-row[data-ayat-key="2:1"] .ayat-main');
    const submenu = page.getByTestId("animated-submenu");
    profile = await measureInteraction(
      page,
      "mobile-touch-submenu-open",
      () => firstAyatMain.tap(),
      () => expect(submenu).toHaveAttribute("data-submenu-state", "open")
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });

    profile = await measureInteraction(
      page,
      "mobile-touch-submenu-close",
      () => firstAyatMain.tap({ position: { x: 8, y: 8 } }),
      async () => {
        await expect(submenu).toHaveAttribute("data-submenu-state", "closing", { timeout: 500 });
        await expect(submenu).toHaveCount(0, { timeout: 1_000 });
      }
    );
    assertInteractionBudget(profile, { maxInteractionShift: 0.25, expectedFlowReflow: true });
    expect(pageErrors).toEqual([]);
  });
});
