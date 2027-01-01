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

const enterQuranAndWaitForReader = async (page, viewport, { fullSurahList = false } = {}) => {
  if (fullSurahList) {
    await page.addInitScript(() => {
      // Start from the regular list view with all navigation modes and filters disabled.
      for (const key of [
        "quran_page_mode",
        "quran_hizb_mode",
        "quran_quarter_hizb_mode",
        "quran_juz_mode",
        "quran_masteryFilterActive",
        "quran_ayatFilterActive",
      ]) localStorage.setItem(key, "false");
      localStorage.setItem("quran_study_recency_filter", JSON.stringify("all"));
      // Exercise the memory-sensitive per-character Tajweed renderer in the
      // full-surah benchmark, while the actual Arabic text remains available.
      localStorage.setItem("quran_showQalqala", "true");
      for (const key of [
        "quran_activePageCoran",
        "quran_activeHizbCoran",
        "quran_activeQuarterHizbCoran",
        "quran_activeJuzCoran",
      ]) localStorage.removeItem(key);
    });
  }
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
  const visitedAyatKeys = new Set();
  let maxMountedRowCount = initialRowCount;
  const collectMountedRows = () => {
    const mountedRows = Array.from(scroller.querySelectorAll(".ayat-row"));
    maxMountedRowCount = Math.max(maxMountedRowCount, mountedRows.length);
    mountedRows.forEach(row => {
      const key = row.getAttribute("data-ayat-key");
      if (key) visitedAyatKeys.add(key);
    });
  };
  collectMountedRows();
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
      collectMountedRows();
      if (now - startedAt < 2200) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  // Let the virtual window settle near the end of the list.
  scroller.scrollTop = Math.max(0, scroller.scrollHeight - scroller.clientHeight - 120);
  scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 180));
  collectMountedRows();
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
    visitedAyatCount: visitedAyatKeys.size,
    maxMountedRowCount,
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

const summarizeDetachedDomHeapSnapshot = snapshot => {
  const meta = snapshot?.snapshot?.meta;
  const nodes = snapshot?.nodes || [];
  const edges = snapshot?.edges || [];
  const strings = snapshot?.strings || [];
  const nodeFields = meta?.node_fields || [];
  const edgeFields = meta?.edge_fields || [];
  const nodeWidth = nodeFields.length;
  const edgeWidth = edgeFields.length;
  const nodeField = Object.fromEntries(nodeFields.map((name, index) => [name, index]));
  const edgeField = Object.fromEntries(edgeFields.map((name, index) => [name, index]));
  const nodeTypes = meta?.node_types?.[nodeField.type] || [];
  const edgeTypes = meta?.edge_types?.[edgeField.type] || [];

  if (!nodeWidth || !edgeWidth || nodeField.detachedness == null) {
    return {
      supported: false,
      reason: "Heap snapshot does not expose the expected V8 detachedness fields.",
      nodeFields,
    };
  }

  const getNodeName = offset => strings[nodes[offset + nodeField.name]] || "(unnamed)";
  const getNodeType = offset => nodeTypes[nodes[offset + nodeField.type]] || "unknown";
  const counts = new Map();
  const sampledOffsets = new Map();
  let detachedNativeNodeCount = 0;
  let detachedNativeBytes = 0;

  // V8 detachedness: 0 = unknown, 1 = attached, 2 = detached.
  for (let offset = 0; offset < nodes.length; offset += nodeWidth) {
    if (getNodeType(offset) !== "native" || nodes[offset + nodeField.detachedness] !== 2) continue;
    const name = getNodeName(offset);
    const bytes = nodes[offset + nodeField.self_size] || 0;
    detachedNativeNodeCount += 1;
    detachedNativeBytes += bytes;
    const current = counts.get(name) || { name, count: 0, selfSizeBytes: 0 };
    current.count += 1;
    current.selfSizeBytes += bytes;
    counts.set(name, current);
    if (!sampledOffsets.has(name)) sampledOffsets.set(name, []);
    if (sampledOffsets.get(name).length < 2) sampledOffsets.get(name).push(offset);
  }

  const topDetachedNativeTypes = [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 12)
    .map(item => ({
      name: item.name,
      count: item.count,
      selfSizeMB: Number((item.selfSizeBytes / 1024 / 1024).toFixed(2)),
    }));

  const sampleTargets = [...sampledOffsets.entries()]
    .sort((a, b) => (counts.get(b[0])?.count || 0) - (counts.get(a[0])?.count || 0))
    .slice(0, 6)
    .flatMap(([, offsets]) => offsets);
  const targetSet = new Set(sampleTargets);
  const retainers = new Map(sampleTargets.map(offset => [offset, []]));

  // Walk the heap graph once and record a few immediate strong retainers for
  // representative detached native nodes; weak edges do not keep nodes alive.
  let edgeOffset = 0;
  for (let sourceOffset = 0; sourceOffset < nodes.length; sourceOffset += nodeWidth) {
    const sourceName = getNodeName(sourceOffset);
    const sourceType = getNodeType(sourceOffset);
    const edgeCount = nodes[sourceOffset + nodeField.edge_count] || 0;
    for (let edgeIndex = 0; edgeIndex < edgeCount; edgeIndex += 1, edgeOffset += edgeWidth) {
      const targetOffset = edges[edgeOffset + edgeField.to_node];
      if (!targetSet.has(targetOffset)) continue;
      const edgeType = edgeTypes[edges[edgeOffset + edgeField.type]] || "unknown";
      if (edgeType === "weak") continue;
      const bucket = retainers.get(targetOffset);
      if (!bucket || bucket.length >= 5) continue;
      const rawEdgeName = edges[edgeOffset + edgeField.name_or_index];
      const edgeName = ["property", "shortcut"].includes(edgeType)
        ? strings[rawEdgeName] || String(rawEdgeName)
        : String(rawEdgeName);
      bucket.push({ sourceName, sourceType, edgeType, edgeName });
    }
  }

  const sampleRetainers = sampleTargets.map(offset => ({
    nodeName: getNodeName(offset),
    nodeId: nodes[offset + nodeField.id],
    retainers: retainers.get(offset) || [],
  }));

  return {
    supported: true,
    snapshotNodeCount: nodes.length / nodeWidth,
    snapshotEdgeCount: edges.length / edgeWidth,
    detachedNativeNodeCount,
    detachedNativeSelfSizeMB: Number((detachedNativeBytes / 1024 / 1024).toFixed(2)),
    topDetachedNativeTypes,
    sampleRetainers,
  };
};

const renderAndProfileFullSurah = async (page, expectedAyatCount = 286, { captureHeapSnapshot = false } = {}) => {
  const rows = page.locator(".ayat-scroll .ayat-row");
  const scroller = page.locator(".ayat-scroll");
  await expect(scroller).toBeVisible();
  await expect(rows.first()).toHaveAttribute("data-ayat-key", "2:1");
  const modeState = await page.evaluate(() => ({
    route: window.location.hash,
    page: localStorage.getItem("quran_page_mode"),
    hizb: localStorage.getItem("quran_hizb_mode"),
    quarter: localStorage.getItem("quran_quarter_hizb_mode"),
    juz: localStorage.getItem("quran_juz_mode"),
    masteryFilter: localStorage.getItem("quran_masteryFilterActive"),
    recencyFilter: JSON.parse(localStorage.getItem("quran_study_recency_filter") || '"all"'),
  }));
  expect(modeState).toMatchObject({
    route: "#/quran/2", page: "false", hizb: "false", quarter: "false", juz: "false",
    masteryFilter: "false", recencyFilter: "all",
  });
  const initialRowCount = await rows.count();
  expect(initialRowCount).toBeGreaterThan(0);
  expect(initialRowCount).toBeLessThan(expectedAyatCount);
  expect(initialRowCount).toBeLessThanOrEqual(60);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("HeapProfiler.enable");
  const readMemorySnapshot = async phase => {
    const [runtimeHeap, performanceResult, domCounters, legacyMemory, connectedDocumentNodeCount] = await Promise.all([
      cdp.send("Runtime.getHeapUsage"),
      cdp.send("Performance.getMetrics"),
      cdp.send("Memory.getDOMCounters").catch(() => null),
      page.evaluate(() => {
        const memory = performance.memory;
        return memory ? {
          usedJSHeapSize: memory.usedJSHeapSize,
          totalJSHeapSize: memory.totalJSHeapSize,
          jsHeapSizeLimit: memory.jsHeapSizeLimit,
        } : null;
      }),
      page.evaluate(() => {
        const walker = document.createTreeWalker(document, NodeFilter.SHOW_ALL);
        let count = 1;
        while (walker.nextNode()) count += 1;
        return count;
      }),
    ]);
    const metrics = Object.fromEntries((performanceResult.metrics || []).map(({ name, value }) => [name, value]));
    const mb = value => value == null ? null : Number((value / 1024 / 1024).toFixed(1));
    return {
      phase,
      isolateHeapUsedMB: mb(runtimeHeap.usedSize),
      isolateHeapTotalMB: mb(runtimeHeap.totalSize),
      embedderHeapUsedMB: mb(runtimeHeap.embedderHeapUsedSize),
      backingStorageMB: mb(runtimeHeap.backingStorageSize),
      performanceMetricsHeapUsedMB: mb(metrics.JSHeapUsedSize),
      legacyPerformanceMemoryUsedMB: mb(legacyMemory?.usedJSHeapSize),
      legacyPerformanceMemoryTotalMB: mb(legacyMemory?.totalJSHeapSize),
      domDocuments: domCounters?.documents ?? null,
      domNodes: domCounters?.nodes ?? null,
      jsEventListeners: domCounters?.jsEventListeners ?? null,
      connectedDocumentNodeCount,
    };
  };
  const median = values => {
    const sorted = [...values].filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length) return null;
    const middle = Math.floor(sorted.length / 2);
    return Number((sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2).toFixed(1));
  };
  const numericSpread = values => values.length ? Number((Math.max(...values) - Math.min(...values)).toFixed(1)) : null;
  const baselineHeapSamples = [];
  for (let pass = 1; pass <= 3; pass += 1) {
    await cdp.send("HeapProfiler.collectGarbage");
    await page.waitForTimeout(100);
    baselineHeapSamples.push(await readMemorySnapshot(`initial-window-after-gc-${pass}`));
  }
  const baselineStableSamples = baselineHeapSamples.slice(-2);
  const baselineHeapMedianMB = median(baselineStableSamples.map(sample => sample.isolateHeapUsedMB));
  const baselineDomNodesMedian = median(baselineStableSamples.map(sample => sample.domNodes));
  const baselineConnectedNodesMedian = median(baselineStableSamples.map(sample => sample.connectedDocumentNodeCount));

  await page.evaluate(() => {
    const runtime = window.__quranRuntimeProfile;
    const scrollerElement = document.querySelector(".ayat-scroll");
    if (!runtime || !scrollerElement) throw new Error("Full-surah runtime profiler is unavailable.");
    runtime.phase = "virtualized-full-surah-traversal";
    runtime.enabled = true;
    runtime.frameIntervals.length = 0;
    runtime.longTasks.length = 0;
    runtime.layoutShifts.length = 0;
    runtime.scrollEvents = 0;
    runtime.previousFrame = 0;
    runtime.startedAt = performance.now();
    runtime.countScroll = () => { runtime.scrollEvents += 1; };
    scrollerElement.addEventListener("scroll", runtime.countScroll, { passive: true });
    runtime.startFrameSampling();
  });

  const traversal = await page.evaluate(async expectedCount => {
    const runtime = window.__quranRuntimeProfile;
    const scrollerElement = document.querySelector(".ayat-scroll");
    if (!scrollerElement) throw new Error("The Quran reader disappeared before traversal.");
    const visited = new Map();
    let maxMountedRowCount = 0;
    const collectMountedRows = () => {
      const mountedRows = Array.from(scrollerElement.querySelectorAll(".ayat-row"));
      maxMountedRowCount = Math.max(maxMountedRowCount, mountedRows.length);
      mountedRows.forEach(row => {
        const key = row.getAttribute("data-ayat-key");
        if (!key || visited.has(key)) return;
        const arabic = row.querySelector(".ayat-arabic");
        visited.set(key, {
          arabicTextLength: (arabic?.textContent || "").trim().length,
          contentVisibility: getComputedStyle(row).contentVisibility,
          tajweedRendered: arabic?.dataset?.tajweedRendered === "true",
          tajweedDeferred: arabic?.dataset?.tajweedDeferred === "true" && arabic?.dataset?.tajweedRendered === "false",
          descendants: row.querySelectorAll("*").length,
        });
      });
    };
    const waitForVirtualCommit = async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise(resolve => setTimeout(resolve, 10));
    };
    collectMountedRows();
    const traversalStartedAt = performance.now();
    const step = Math.max(180, scrollerElement.clientHeight * 0.55);
    let targetTop = 0;
    let bottomRetries = 0;
    for (let pass = 0; pass < 800; pass += 1) {
      const maxScroll = Math.max(0, scrollerElement.scrollHeight - scrollerElement.clientHeight);
      const nextTop = Math.min(targetTop, maxScroll);
      scrollerElement.scrollTop = nextTop;
      scrollerElement.dispatchEvent(new Event("scroll", { bubbles: true }));
      await waitForVirtualCommit();
      collectMountedRows();
      const refreshedMaxScroll = Math.max(0, scrollerElement.scrollHeight - scrollerElement.clientHeight);
      if (nextTop >= refreshedMaxScroll - 2) {
        if (visited.has(`2:${expectedCount}`)) break;
        bottomRetries += 1;
        if (bottomRetries >= 10) break;
        targetTop = refreshedMaxScroll;
      } else {
        targetTop = nextTop + step;
      }
    }
    scrollerElement.scrollTop = Math.max(0, scrollerElement.scrollHeight - scrollerElement.clientHeight);
    scrollerElement.dispatchEvent(new Event("scroll", { bubbles: true }));
    await waitForVirtualCommit();
    collectMountedRows();
    runtime.rowsReadyAt = performance.now();
    const renderAllMs = Number((runtime.rowsReadyAt - traversalStartedAt).toFixed(1));

    // A second smooth pass records frame gaps while exercising recycled DOM rows.
    const maxScroll = Math.max(0, scrollerElement.scrollHeight - scrollerElement.clientHeight);
    const durationMs = 1800;
    await new Promise(resolve => {
      let startedAt = null;
      const animate = now => {
        if (startedAt == null) startedAt = now;
        const progress = Math.min(1, (now - startedAt) / durationMs);
        const phase = progress * Math.PI * 4;
        scrollerElement.scrollTop = maxScroll * (1 - Math.cos(phase)) / 2;
        collectMountedRows();
        if (progress < 1) requestAnimationFrame(animate);
        else resolve();
      };
      requestAnimationFrame(animate);
    });
    await waitForVirtualCommit();
    collectMountedRows();

    const visitedKeys = [...visited.keys()];
    const details = [...visited.values()];
    const finalRows = Array.from(scrollerElement.querySelectorAll(".ayat-row"));
    const rowNodeCounts = finalRows.map(row => ({
      key: row.getAttribute("data-ayat-key"),
      elements: row.querySelectorAll("*").length,
      textCharacters: (row.textContent || "").length,
      arabicElements: row.querySelectorAll(".ayat-arabic *").length,
    })).sort((a,b) => b.elements - a.elements);
    const readerElements = Array.from(scrollerElement.querySelectorAll("*"));
    const tagCounts = {};
    const classCounts = {};
    readerElements.forEach(element => {
      const tag = element.tagName.toLowerCase();
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      element.classList.forEach(className => { classCounts[className] = (classCounts[className] || 0) + 1; });
    });
    const topEntries = (record, limit = 20) => Object.entries(record).sort((a,b) => b[1]-a[1]).slice(0,limit);
    const countNodes = root => {
      const counts = { elements: 0, text: 0, comments: 0, other: 0 };
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ALL);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.nodeType === Node.ELEMENT_NODE) counts.elements += 1;
        else if (node.nodeType === Node.TEXT_NODE) counts.text += 1;
        else if (node.nodeType === Node.COMMENT_NODE) counts.comments += 1;
        else counts.other += 1;
      }
      return counts;
    };
    const readerNodeCounts = countNodes(scrollerElement);
    const wholeDocumentNodeCounts = countNodes(document);
    return {
      expectedCount,
      visitedAyatKeys: visitedKeys,
      uniqueAyatKeys: new Set(visitedKeys).size,
      firstAyatKey: visitedKeys[0] || null,
      lastAyatKey: visitedKeys[visitedKeys.length - 1] || null,
      finalRowCount: finalRows.length,
      maxMountedRowCount,
      contentVisibilityAutoCount: details.filter(item => item.contentVisibility === "auto").length,
      contentVisibilityVisibleCount: details.filter(item => item.contentVisibility === "visible").length,
      arabicTextRowCount: details.filter(item => item.arabicTextLength > 0).length,
      arabicTextCharacterCount: details.reduce((sum,item) => sum + item.arabicTextLength, 0),
      tajweedRenderedRows: details.filter(item => item.tajweedRendered).length,
      tajweedDeferredRows: details.filter(item => item.tajweedDeferred).length,
      scrollHeight: scrollerElement.scrollHeight,
      scrollEvents: runtime.scrollEvents,
      renderAllMs,
      totalProfileMs: Number((performance.now() - traversalStartedAt).toFixed(1)),
      domStructure: {
        readerElementCount: readerElements.length,
        wholeDocumentElementCount: document.querySelectorAll("*").length,
        readerNodeCounts,
        wholeDocumentNodeCounts,
        connectedDocumentNodeCount: 1 + wholeDocumentNodeCounts.elements + wholeDocumentNodeCounts.text + wholeDocumentNodeCounts.comments + wholeDocumentNodeCounts.other,
        tagCounts: topEntries(tagCounts, 16),
        classCounts: topEntries(classCounts, 24),
        selectorCounts: {
          ayatRows: finalRows.length,
          arabicContainers: scrollerElement.querySelectorAll(".ayat-arabic").length,
          arabicDescendants: scrollerElement.querySelectorAll(".ayat-arabic *").length,
          arabicSpans: scrollerElement.querySelectorAll(".ayat-arabic span").length,
          buttons: scrollerElement.querySelectorAll("button").length,
          svg: scrollerElement.querySelectorAll("svg").length,
          editableSlots: scrollerElement.querySelectorAll(".ui-edit-slot").length,
        },
        rowDescendants: {
          total: rowNodeCounts.reduce((sum,row) => sum + row.elements, 0),
          mean: Number((rowNodeCounts.reduce((sum,row) => sum + row.elements, 0) / Math.max(1,rowNodeCounts.length)).toFixed(1)),
          maximum: rowNodeCounts[0]?.elements || 0,
          largestRows: rowNodeCounts.slice(0,5),
        },
      },
    };
  }, expectedAyatCount);

  const profile = await page.evaluate(traversalResult => {
    const runtime = window.__quranRuntimeProfile;
    const scrollerElement = document.querySelector(".ayat-scroll");
    runtime.enabled = false;
    runtime.stopFrameSampling();
    scrollerElement?.removeEventListener("scroll", runtime.countScroll);
    const frames = [...runtime.frameIntervals];
    const sortedFrames = [...frames].sort((a,b) => a-b);
    const percentile = (values,p) => values.length ? values[Math.min(values.length-1,Math.floor((values.length-1)*p))] : 0;
    const tasks = [...runtime.longTasks];
    const shifts = [...runtime.layoutShifts];
    return {
      ...traversalResult,
      sampledFrames: frames.length,
      missedFramesOver25ms: frames.filter(value => value > 25).length,
      missedFramesOver50ms: frames.filter(value => value > 50).length,
      maxFrameGapMs: frames.length ? Number(Math.max(...frames).toFixed(1)) : 0,
      p95FrameGapMs: Number(percentile(sortedFrames, 0.95).toFixed(1)),
      longTaskCount: tasks.length,
      maxLongTaskMs: tasks.length ? Number(Math.max(...tasks.map(task => task.duration)).toFixed(1)) : 0,
      longTaskTotalMs: Number(tasks.reduce((sum,task) => sum + task.duration, 0).toFixed(1)),
      layoutShiftCount: shifts.length,
      cumulativeLayoutShift: Number(shifts.reduce((sum,entry) => sum + entry.value, 0).toFixed(5)),
      heapUsedMB: performance.memory?.usedJSHeapSize
        ? Number((performance.memory.usedJSHeapSize / 1024 / 1024).toFixed(1))
        : null,
    };
  }, traversal);

  const heapSamples = [await readMemorySnapshot("virtual-window-before-gc")];
  for (let pass = 1; pass <= 3; pass += 1) {
    await cdp.send("HeapProfiler.collectGarbage");
    await page.waitForTimeout(100);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    heapSamples.push(await readMemorySnapshot(`virtual-window-after-gc-${pass}`));
  }
  const stablePostGcSamples = heapSamples.slice(-2);
  const postGcHeapValues = stablePostGcSamples.map(sample => sample.isolateHeapUsedMB);
  const postGcLegacyValues = stablePostGcSamples.map(sample => sample.legacyPerformanceMemoryUsedMB);
  const postGcDomNodes = median(stablePostGcSamples.map(sample => sample.domNodes));
  const postGcConnectedNodes = median(stablePostGcSamples.map(sample => sample.connectedDocumentNodeCount));
  profile.heapMeasurement = {
    canonicalScope: "V8 isolate via Runtime.getHeapUsage",
    samples: heapSamples,
    postGcIsolateHeapMedianMB: median(postGcHeapValues),
    postGcIsolateHeapSpreadMB: numericSpread(postGcHeapValues),
    baseline: {
      rowCount: initialRowCount,
      samples: baselineHeapSamples,
      postGcIsolateHeapMedianMB: baselineHeapMedianMB,
      postGcIsolateHeapSpreadMB: numericSpread(baselineStableSamples.map(sample => sample.isolateHeapUsedMB)),
      postGcDomNodesMedian: baselineDomNodesMedian,
      postGcConnectedDocumentNodesMedian: baselineConnectedNodesMedian,
    },
    fullList: {
      rowCount: expectedAyatCount,
      mountedRowCount: profile.finalRowCount,
      maxMountedRowCount: profile.maxMountedRowCount,
      samples: heapSamples,
      postGcIsolateHeapMedianMB: median(postGcHeapValues),
      postGcIsolateHeapSpreadMB: numericSpread(postGcHeapValues),
      postGcDomNodesMedian: postGcDomNodes,
      postGcConnectedDocumentNodesMedian: postGcConnectedNodes,
    },
    incrementalCost: {
      isolateHeapMB: baselineHeapMedianMB == null ? null : Number((median(postGcHeapValues) - baselineHeapMedianMB).toFixed(1)),
      domNodes: baselineDomNodesMedian == null || postGcDomNodes == null ? null : postGcDomNodes - baselineDomNodesMedian,
      connectedDocumentNodes: baselineConnectedNodesMedian == null || postGcConnectedNodes == null ? null : postGcConnectedNodes - baselineConnectedNodesMedian,
    },
    postGcLegacyPerformanceMemoryMedianMB: median(postGcLegacyValues),
    note: "The complete logical surah is traversed while only a bounded DOM window is mounted; performance.memory is deprecated/non-standard.",
  };

  if (captureHeapSnapshot) {
    const chunks = [];
    const onSnapshotChunk = ({ chunk }) => chunks.push(chunk);
    try {
      cdp.on("HeapProfiler.addHeapSnapshotChunk", onSnapshotChunk);
      await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false });
      const snapshot = JSON.parse(chunks.join(""));
      profile.heapMeasurement.detachedDomSnapshot = summarizeDetachedDomHeapSnapshot(snapshot);
    } catch (error) {
      profile.heapMeasurement.detachedDomSnapshot = { supported: false, error: String(error?.message || error) };
    } finally {
      chunks.length = 0;
      cdp.off("HeapProfiler.addHeapSnapshotChunk", onSnapshotChunk);
    }
  }
  await cdp.detach();
  return { profile, modeState };
};

test.describe("QuranAI /quran/2 runtime performance", () => {
  test("profiles missed frames, long tasks and layout shifts during desktop scrolling", async ({ page }) => {
    await installRuntimeProfiler(page);
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1440, height: 900 });
    const profile = await collectScrollProfile(page);
    console.info("[QURANAI_RUNTIME_PROFILE][desktop]", JSON.stringify(profile));

    expect(profile.sampledFrames).toBeGreaterThan(10);
    expect(profile.scrollEvents).toBeGreaterThan(0);
    expect(profile.maxMountedRowCount).toBeLessThanOrEqual(60);
    expect(profile.visitedAyatCount).toBeGreaterThan(profile.initialRowCount);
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
    expect(profile.maxMountedRowCount).toBeLessThanOrEqual(60);
    expect(profile.visitedAyatCount).toBeGreaterThan(profile.initialRowCount);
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
    await openPerformance.scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator(".header-actions").evaluate((element) => getComputedStyle(element).overflowX)).toBe("auto");
    const performanceReceivesPointer = await openPerformance.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const topmost = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return topmost === element || element.contains(topmost);
    });
    expect(performanceReceivesPointer).toBe(true);
    await openPerformance.click();

    const dialog = page.getByRole("dialog", { name: "Performance de la page Coran" });
    await expect(dialog).toBeVisible();

    const switchLabels = [
      "TIMESTAMPS AUDIO",
      "LETTRE PAR LETTRE",
      "ANIMATIONS DE TRANSITION",
      "CALCULS AVANCÉS",
    ];
    // Account preferences persist across offline sessions; establish a deterministic
    // full-quality precondition through the UI instead of assuming default storage values.
    await dialog.getByRole("button", { name: "RÉTABLIR LA QUALITÉ COMPLÈTE" }).click();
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

  test("renders each part group on its own horizontal line(s) and wraps long groups across multiple lines", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("quran_showParts", "true");
      localStorage.setItem("quran_learnData", JSON.stringify({
        "2:255": {
          learned: false,
          partGroups: [
            { id: "group-short", name: "Début", color: "#5bc8f5" },
            { id: "group-long", name: "Suite longue", color: "#ffd166" },
          ],
          parts: [
            { id: "p-short", groupId: "group-short", wordIndices: [0, 1], learned: false },
            {
              id: "p-long",
              groupId: "group-long",
              wordIndices: Array.from({ length: 28 }, (_, index) => index + 2),
              learned: false,
            },
          ],
        },
      }));
    });

    const pageErrors = await enterQuranAndWaitForReader(page, { width: 900, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });

    const targetRow = page.locator('.ayat-row[data-ayat-key="2:255"]');
    await expect(targetRow).toBeVisible({ timeout: 20_000 });

    const shortGroup = targetRow.getByTestId("ayat-group-group-short");
    const longGroup = targetRow.getByTestId("ayat-group-group-long");
    await expect(shortGroup).toBeVisible();
    await expect(longGroup).toBeVisible();

    const geometry = await targetRow.evaluate((row) => {
      const arabic = row.querySelector(".ayat-arabic");
      const first = row.querySelector('[data-testid="ayat-group-group-short"]');
      const second = row.querySelector('[data-testid="ayat-group-group-long"]');
      const firstButton = first?.querySelector("button");
      const secondButton = second?.querySelector("button");
      const rArabic = arabic.getBoundingClientRect();
      const r1 = first.getBoundingClientRect();
      const r2 = second.getBoundingClientRect();
      const r1Btn = firstButton.getBoundingClientRect();
      const r2Btn = secondButton.getBoundingClientRect();
      return {
        arabicWidth: rArabic.width,
        arabicLeft: rArabic.left,
        arabicRight: rArabic.right,
        first: { top: r1.top, bottom: r1.bottom, left: r1.left, right: r1.right, width: r1.width, height: r1.height, headerHeight: r1Btn.height },
        second: { top: r2.top, bottom: r2.bottom, left: r2.left, right: r2.right, width: r2.width, height: r2.height, headerHeight: r2Btn.height },
      };
    });

    // Only one group on the same line: second group starts strictly below first group.
    expect(geometry.second.top).toBeGreaterThanOrEqual(geometry.first.bottom - 1);
    expect(geometry.first.width).toBeGreaterThan(geometry.arabicWidth * 0.9);
    expect(geometry.second.width).toBeGreaterThan(geometry.arabicWidth * 0.9);

    // Long group wraps cleanly onto multiple lines inside the Ayat container without horizontal overflow.
    const secondContentHeight = geometry.second.height - geometry.second.headerHeight;
    const firstContentHeight = geometry.first.height - geometry.first.headerHeight;
    expect(secondContentHeight).toBeGreaterThan(firstContentHeight * 1.4);
    expect(geometry.second.left).toBeGreaterThanOrEqual(geometry.arabicLeft - 2);
    expect(geometry.second.right).toBeLessThanOrEqual(geometry.arabicRight + 2);
    expect(pageErrors).toEqual([]);
  });

  test("creates, edits, deletes and undoes groups directly inside Ayat text with visual feedback", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("quran_showParts", "true");
      localStorage.setItem("quran_learnData", JSON.stringify({
        "2:255": {
          learned: false,
          partGroups: [],
          parts: [
            { id: "p-inline-1", groupId: null, wordIndices: [0, 1, 2], learned: false },
            { id: "p-inline-2", groupId: null, wordIndices: [3, 4, 5], learned: false },
          ],
        },
      }));
    });

    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1000, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });

    const targetRow = page.locator('.ayat-row[data-ayat-key="2:255"]');
    await expect(targetRow).toBeVisible({ timeout: 20_000 });

    // Unselected adjacent Ayat must NOT display the inline group/part action bar
    const unselectedRow = page.locator('.ayat-row[data-ayat-key="2:254"]');
    await expect(unselectedRow).toBeVisible();
    await expect(unselectedRow.getByTestId("ayat-inline-group-toolbar-254")).toHaveCount(0);

    // 0. Verify "Nouvelle partie" sits right beside "Nouveau groupe" on the same horizontal row when selected
    const newPartBtn = targetRow.getByTestId("inline-create-part-btn-255");
    const newGroupBtn = targetRow.getByTestId("inline-create-group-btn-255");
    await expect(newPartBtn).toBeVisible();
    await expect(newGroupBtn).toBeVisible();

    // Closing/deselecting the Ayat hides the inline action bar even when parts exist; clicking re-opens it
    await targetRow.locator(".ayat-number-badge").click();
    await expect(targetRow.getByTestId("ayat-inline-group-toolbar-255")).toHaveCount(0);
    await targetRow.locator(".ayat-number-badge").click();
    await expect(targetRow.getByTestId("ayat-inline-group-toolbar-255")).toBeVisible();

    const [partBox, groupBox] = await Promise.all([newPartBtn.boundingBox(), newGroupBtn.boundingBox()]);
    expect(Math.abs(partBox.y - groupBox.y)).toBeLessThan(8);
    expect(partBox.x + partBox.width).toBeLessThanOrEqual(groupBox.x + 2);

    // 1. Create a group directly inside the Ayat text
    await newGroupBtn.click();
    const createForm = targetRow.getByTestId("inline-create-group-form-255");
    await expect(createForm).toBeVisible();
    await targetRow.getByTestId("inline-create-group-name-input-255").fill("Thème 1");
    await targetRow.getByTestId("inline-create-group-submit-255").click();

    const feedback = targetRow.getByTestId("inline-group-feedback-255");
    await expect(feedback).toContainText("Thème 1");
    await expect(feedback).toContainText("créé");

    // 2. Assign an existing part directly inside the Ayat text and verify feedback + group card
    await targetRow.getByTestId("inline-ayat-part-p-inline-1").click();
    await expect(feedback).toContainText("ajoutée");

    const groupEnvelope = targetRow.locator('[data-testid^="ayat-group-"]').first();
    await expect(groupEnvelope).toBeVisible();
    await expect(groupEnvelope).toContainText("Thème 1");

    const groupIdAttr = await groupEnvelope.getAttribute("data-testid");
    const groupId = groupIdAttr.replace("ayat-group-", "");

    await targetRow.getByTestId("inline-stop-group-selection-255").click();
    await expect(feedback).toContainText("Sélection terminée");

    // 3. Edit group name & color directly inside the Ayat text
    await targetRow.getByTestId(`inline-edit-group-btn-${groupId}`).click();
    await expect(targetRow.getByTestId(`inline-edit-group-form-${groupId}`)).toBeVisible();

    // Validation feedback if cleared
    await targetRow.getByTestId(`inline-edit-group-name-input-${groupId}`).fill("   ");
    await targetRow.getByTestId(`inline-save-group-${groupId}`).click();
    await expect(targetRow.getByTestId(`inline-edit-group-error-${groupId}`)).toBeVisible();

    // Save valid edit
    await targetRow.getByTestId(`inline-edit-group-name-input-${groupId}`).fill("Thème modifié");
    await targetRow.getByTestId(`inline-edit-group-color-${groupId}`).fill("#ff7eb3");
    await targetRow.getByTestId(`inline-save-group-${groupId}`).click();

    await expect(feedback).toContainText("Thème modifié");
    await expect(feedback).toContainText("modifié");
    await expect(groupEnvelope).toContainText("Thème modifié");

    // 4. Delete group directly inside Ayat text while keeping parts, then Undo via feedback banner
    await targetRow.getByTestId(`inline-delete-group-btn-${groupId}`).click();
    await expect(targetRow.locator('[data-testid^="ayat-group-"]')).toHaveCount(0);
    await expect(targetRow.getByTestId("inline-ayat-part-p-inline-1")).toBeVisible();
    await expect(feedback).toContainText("supprimé");

    await targetRow.getByTestId("inline-group-undo-255").click();
    await expect(feedback).toContainText("restauré");
    await expect(targetRow.getByTestId(`ayat-group-${groupId}`)).toContainText("Thème modifié");

    // 5. Create a new part directly from "＋ Nouvelle partie" button beside "＋ Nouveau groupe"
    await targetRow.getByTestId("inline-create-part-btn-255").click();
    await expect(feedback).toContainText("Découpage actif");
    await expect(targetRow.getByTestId("part-group-selection-hint")).toBeVisible();
    const firstNewWord = targetRow.locator('.ayat-arabic [data-ayat-word-index="6"]');
    const secondNewWord = targetRow.locator('.ayat-arabic [data-ayat-word-index="7"]');
    await expect(firstNewWord).toHaveAttribute("data-word-mode", "decoupage");
    await expect(secondNewWord).toHaveAttribute("data-word-mode", "decoupage");
    await expect(firstNewWord).toHaveAttribute("role", "button");
    await expect(secondNewWord).toHaveAttribute("role", "button");
    await firstNewWord.click();
    await secondNewWord.click();
    await expect(feedback).toContainText("Nouvelle partie créée");
    await targetRow.getByTestId("part-group-selection-hint").getByRole("button", { name: "ANNULER" }).click();
    await expect(targetRow.locator('[data-testid^="inline-ayat-part-"]')).toHaveCount(3);
    expect(pageErrors).toEqual([]);
  });

  test("deletes and undoes learning parts inline, in fullscreen modal, and toggles via UI Editor", async ({ page }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem("quran_e2e_del_seeded") === "1") return;
      localStorage.setItem("quran_e2e_del_seeded", "1");
      localStorage.setItem("quran_showParts", "true");
      localStorage.setItem("quran_learnData", JSON.stringify({
        "2:255": {
          learned: false,
          partGroups: [
            { id: "g-del-1", name: "Bloc Suppression", color: "#5ec492", order: 0 },
          ],
          parts: [
            { id: "p-del-1", name: "Partie 1", groupId: "g-del-1", wordIndices: [0, 1, 2], learned: false },
            { id: "p-del-2", name: "Partie 2", groupId: null, wordIndices: [3, 4, 5], learned: false },
          ],
        },
      }));
    });

    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1000, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });

    const targetRow = page.locator('.ayat-row[data-ayat-key="2:255"]');
    await expect(targetRow).toBeVisible({ timeout: 20_000 });

    // 1. Direct 1-click inline delete removes part, records LEARN_PARTS tombstone, and Undo restores it
    await expect(targetRow.getByTestId("inline-delete-part-btn-p-del-1")).toBeVisible();
    await targetRow.getByTestId("inline-delete-part-btn-p-del-1").click();

    const feedback = targetRow.getByTestId("inline-group-feedback-255");
    await expect(feedback).toContainText("supprim");
    await expect(targetRow.getByTestId("inline-ayat-part-p-del-1")).toHaveCount(0);

    const tombstonesAfterDelete = await page.evaluate(() => {
      try {
        return JSON.parse(localStorage.getItem("quran_sync_tombstones") || "{}");
      } catch {
        return {};
      }
    });
    expect(tombstonesAfterDelete?.learnParts?.["2:255:p-del-1"]).toBeTruthy();

    await targetRow.getByTestId("inline-group-undo-255").click();
    await expect(targetRow.getByTestId("inline-ayat-part-p-del-1")).toBeVisible();

    // 2. Toggle inline part-delete mode on toolbar & click part badge directly to delete p-del-2
    const modeBtn = targetRow.getByTestId("inline-delete-part-mode-btn-255");
    await expect(modeBtn).toBeVisible();
    await modeBtn.click();
    await targetRow.getByTestId("inline-ayat-part-p-del-2").click();
    await expect(targetRow.getByTestId("inline-ayat-part-p-del-2")).toHaveCount(0);
    await expect(feedback).toContainText("supprim");

    // Exit delete mode cleanly and confirm persisted learnData + partTombstones state
    await modeBtn.click();
    const persistedEntry = await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem("quran_learnData") || "{}");
      return data["2:255"] || null;
    });
    expect((persistedEntry?.parts || []).map((p) => p.id)).toEqual(["p-del-1"]);
    expect(persistedEntry?.partTombstones?.["p-del-2"]).toBeTruthy();

    // 3. Open Fullscreen modal on 2:255 and verify fullscreen parity (group delete + undo + mode delete)
    await targetRow.getByTitle("Afficher en plein écran (Focus)").click();
    const fsGroupDeleteBtn = page.getByTestId("fs-group-delete-part-btn-p-del-1");
    await expect(fsGroupDeleteBtn).toBeVisible({ timeout: 10_000 });
    await fsGroupDeleteBtn.click();

    await expect(page.getByTestId("fs-part-delete-feedback")).toContainText("supprim");
    await expect(page.getByTestId("fullscreen-part-p-del-1")).toHaveCount(0);

    await page.getByTestId("fs-part-delete-undo").click();
    await expect(page.getByTestId("fullscreen-part-p-del-1")).toBeVisible();

    await page.getByTestId("fs-delete-part-mode-btn-255").click();
    await page.getByTestId("fullscreen-part-p-del-1").click();
    await expect(page.getByTestId("fullscreen-part-p-del-1")).toHaveCount(0);

    // Restore p-del-1 via undo before closing fullscreen so UI editor visibility check can verify both inline buttons
    await page.getByTestId("fs-part-delete-undo").click();
    await expect(page.getByTestId("fullscreen-part-p-del-1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("fs-delete-part-mode-btn-255")).toHaveCount(0);

    // 4. Verify live UI Editor toggle (ayatInlinePartDelete) hides and re-shows inline delete controls
    await page.locator("#header-tools-btn").click();
    await page.locator("#btn-open-ui-visibility-modal").click();
    const uiSwitch = page.getByTestId("switch-ui-ayatInlinePartDelete");
    await uiSwitch.scrollIntoViewIfNeeded();
    await expect(uiSwitch).toHaveAttribute("aria-checked", "true");
    await uiSwitch.click();
    await expect(uiSwitch).toHaveAttribute("aria-checked", "false");
    await page.locator("#btn-close-ui-elements-modal").click();

    await expect(targetRow.getByTestId("inline-ayat-part-p-del-1")).toBeVisible();
    await expect(targetRow.getByTestId("inline-delete-part-mode-btn-255")).toHaveCount(0);
    await expect(targetRow.getByTestId("inline-delete-part-btn-p-del-1")).toHaveCount(0);

    // Re-enable via UI Editor and confirm controls return
    await page.locator("#header-tools-btn").click();
    await page.locator("#btn-open-ui-visibility-modal").click();
    await uiSwitch.scrollIntoViewIfNeeded();
    await uiSwitch.click();
    await expect(uiSwitch).toHaveAttribute("aria-checked", "true");
    await page.locator("#btn-close-ui-elements-modal").click();

    await expect(targetRow.getByTestId("inline-delete-part-mode-btn-255")).toBeVisible();
    await expect(targetRow.getByTestId("inline-delete-part-btn-p-del-1")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((err) => !err.includes("WebSocket"))).toEqual([]);
  });

  test.describe("Full Surah list virtualization (all Ayats reachable, bounded mounted DOM)", () => {
    test.setTimeout(120_000);


    test("mounts a far-away Ayat on direct route navigation without expanding the DOM", async ({ page }) => {
      const pageErrors = await enterQuranAndWaitForReader(
        page,
        { width: 390, height: 844 },
        { fullSurahList: true }
      );
      await page.evaluate(() => { window.location.hash = "#/quran/2/200"; });
      await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("#/quran/2/200");
      const target = page.locator('.ayat-row[data-ayat-key="2:200"]');
      await expect(target).toBeVisible({ timeout: 15_000 });
      // Keep the explicit verse route after Redux and the virtual window settle.
      await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("#/quran/2/200");
      const readTargetMetrics = () => page.evaluate(() => {
        const container = document.querySelector(".ayat-scroll");
        const row = container?.querySelector('.ayat-row[data-ayat-key="2:200"]');
        if (!container) return null;
        const containerRect = container.getBoundingClientRect();
        const rowRect = row?.getBoundingClientRect();
        const topSpacer = container.querySelector('[data-quran-virtual-spacer="top"]');
        const bottomSpacer = container.querySelector('[data-quran-virtual-spacer="bottom"]');
        return {
          mountedRows: container.querySelectorAll(".ayat-row").length,
          rowMounted: Boolean(row),
          rowInViewport: Boolean(rowRect && rowRect.bottom > containerRect.top && rowRect.top < containerRect.bottom),
          scrollTop: Math.round(container.scrollTop),
          scrollHeight: container.scrollHeight,
          clientHeight: container.clientHeight,
          targetTop: rowRect ? Math.round(rowRect.top - containerRect.top) : null,
          targetHeight: rowRect ? Math.round(rowRect.height) : null,
          firstMountedKey: container.querySelector(".ayat-row")?.getAttribute("data-ayat-key") || null,
          lastMountedKey: container.querySelector(".ayat-row:last-of-type")?.getAttribute("data-ayat-key") || null,
          topSpacerHeight: topSpacer ? Math.round(topSpacer.getBoundingClientRect().height) : null,
          bottomSpacerHeight: bottomSpacer ? Math.round(bottomSpacer.getBoundingClientRect().height) : null,
          route: window.location.hash,
        };
      });
      await expect.poll(async () => {
        const current = await readTargetMetrics();
        if (!current) return { state: "reader-missing" };
        if (!current.rowMounted) return { state: "not-mounted", ...current };
        if (current.mountedRows > 60) return { state: "too-many-mounted", ...current };
        return { state: current.rowInViewport ? "visible" : "offscreen", ...current };
      }, { timeout: 5_000 }).toMatchObject({ state: "visible" });
      const metrics = await readTargetMetrics();
      expect(metrics).not.toBeNull();
      expect(metrics.mountedRows).toBeLessThanOrEqual(60);
      expect(metrics.rowInViewport, `Le verset 2:200 doit être visible après le saut : ${JSON.stringify(metrics)}`).toBe(true);
      expect(pageErrors).toEqual([]);
    });

    test("profiles all 286 Al-Baqara Ayats through a bounded desktop window", async ({ page }) => {
      await installRuntimeProfiler(page);
      const pageErrors = await enterQuranAndWaitForReader(
        page,
        { width: 1440, height: 900 },
        { fullSurahList: true }
      );
      const { profile, modeState } = await renderAndProfileFullSurah(page, 286, { captureHeapSnapshot: true });
      console.info("[QURANAI_FULL_SURAH_PROFILE][desktop]", JSON.stringify({ ...profile, modeState }));

      expect(profile.finalRowCount).toBeLessThanOrEqual(60);
      expect(profile.maxMountedRowCount).toBeLessThanOrEqual(60);
      expect(profile.uniqueAyatKeys).toBe(286);
      // React windowing mounts at most 60 rows; virtualized rows intentionally override
      // native content-visibility:auto and use explicit layout/paint/style containment.
      expect(profile.contentVisibilityAutoCount).toBe(0);
      expect(profile.contentVisibilityVisibleCount).toBe(286);
      expect(profile.arabicTextRowCount).toBe(286);
      expect(profile.arabicTextCharacterCount).toBeGreaterThan(10_000);
      // The full-surah traversal visits every verse inside the observer's viewport margin.
      // Deferral while off-screen and re-render on visibility are covered by ArabicHighlighted unit tests.
      expect(profile.tajweedRenderedRows).toBe(286);
      expect(profile.tajweedDeferredRows).toBe(0);
      expect(profile.heapMeasurement.fullList.samples).toHaveLength(4);
      expect(profile.heapMeasurement.fullList.postGcIsolateHeapMedianMB).toBeGreaterThan(0);
      expect(profile.heapMeasurement.fullList.samples[3].domNodes).toBeGreaterThan(0);
      expect(profile.heapMeasurement.baseline.postGcIsolateHeapMedianMB).toBeGreaterThan(0);
      expect(profile.heapMeasurement.incrementalCost.isolateHeapMB).not.toBeNull();
      expect(profile.heapMeasurement.detachedDomSnapshot?.supported).toBe(true);
      expect(profile.heapMeasurement.detachedDomSnapshot?.snapshotNodeCount).toBeGreaterThan(0);
      expect(profile.firstAyatKey).toBe("2:1");
      expect(profile.lastAyatKey).toBe("2:286");
      expect(profile.scrollEvents).toBeGreaterThan(20);
      expect(profile.sampledFrames).toBeGreaterThan(60);
      expect(profile.renderAllMs).toBeLessThan(20_000);
      expect(profile.p95FrameGapMs).toBeLessThan(250);
      expect(profile.maxFrameGapMs).toBeLessThan(1_500);
      expect(profile.maxLongTaskMs).toBeLessThan(2_000);
      expect(pageErrors).toEqual([]);
      await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
    });

    test("profiles all 286 Al-Baqara Ayats through a bounded mobile window", async ({ page }) => {
      await installRuntimeProfiler(page);
      const pageErrors = await enterQuranAndWaitForReader(
        page,
        { width: 390, height: 844 },
        { fullSurahList: true }
      );
      const { profile, modeState } = await renderAndProfileFullSurah(page, 286);
      console.info("[QURANAI_FULL_SURAH_PROFILE][mobile]", JSON.stringify({ ...profile, modeState }));

      expect(profile.finalRowCount).toBeLessThanOrEqual(60);
      expect(profile.maxMountedRowCount).toBeLessThanOrEqual(60);
      expect(profile.uniqueAyatKeys).toBe(286);
      // React windowing mounts at most 60 rows; virtualized rows intentionally override
      // native content-visibility:auto and use explicit layout/paint/style containment.
      expect(profile.contentVisibilityAutoCount).toBe(0);
      expect(profile.contentVisibilityVisibleCount).toBe(286);
      expect(profile.arabicTextRowCount).toBe(286);
      expect(profile.arabicTextCharacterCount).toBeGreaterThan(10_000);
      // The full-surah traversal visits every verse inside the observer's viewport margin.
      // Deferral while off-screen and re-render on visibility are covered by ArabicHighlighted unit tests.
      expect(profile.tajweedRenderedRows).toBe(286);
      expect(profile.tajweedDeferredRows).toBe(0);
      expect(profile.heapMeasurement.fullList.samples).toHaveLength(4);
      expect(profile.heapMeasurement.fullList.postGcIsolateHeapMedianMB).toBeGreaterThan(0);
      expect(profile.heapMeasurement.fullList.samples[3].domNodes).toBeGreaterThan(0);
      expect(profile.heapMeasurement.baseline.postGcIsolateHeapMedianMB).toBeGreaterThan(0);
      expect(profile.heapMeasurement.incrementalCost.isolateHeapMB).not.toBeNull();
      expect(profile.firstAyatKey).toBe("2:1");
      expect(profile.lastAyatKey).toBe("2:286");
      expect(profile.scrollEvents).toBeGreaterThan(20);
      expect(profile.sampledFrames).toBeGreaterThan(60);
      expect(profile.renderAllMs).toBeLessThan(20_000);
      expect(profile.p95FrameGapMs).toBeLessThan(250);
      expect(profile.maxFrameGapMs).toBeLessThan(1_500);
      expect(profile.maxLongTaskMs).toBeLessThan(2_000);
      expect(pageErrors).toEqual([]);
      await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
    });
  });

  test("defaults Ayat font size to 32px, scales up to 72px, and toggles low_vision high-contrast mode", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1280, height: 900 });
    const firstArabic = page.locator(".ayat-row .ayat-arabic").first();
    await expect(firstArabic).toBeVisible();

    // 1. Fresh load defaults to 32px on desktop
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("32px");

    // 2. Open SurahHeader display drawer and scale up to the new 72px maximum
    await page.locator("button.m-action-btn.options").click();
    const fontSlider = page.getByLabel("Curseur de taille du texte des versets");
    await expect(fontSlider).toBeVisible();
    await expect(fontSlider).toHaveAttribute("max", "72");
    await fontSlider.fill("72");
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("72px");

    // 3. Toggle Mode Malvoyant in one click inside the drawer
    const lowVisionBtn = page.getByTestId("surah-drawer-toggle-low-vision");
    await expect(lowVisionBtn).toBeVisible();
    await lowVisionBtn.click();

    await expect(page.locator(".app.ux-profile-low_vision")).toBeVisible();
    await expect(page.locator(".header-ux-badge.ux-low_vision")).toBeVisible();
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("48px");
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");

    // Still allows scaling up to 72px inside low_vision mode
    await fontSlider.fill("72");
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("72px");

    // Disabling Mode Malvoyant restores standard 32px default
    await lowVisionBtn.click();
    await expect(page.locator(".app.ux-profile-standard")).toBeVisible();
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("32px");

    // Verify 32px default also holds on mobile viewport without hard cap
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => firstArabic.evaluate(el => getComputedStyle(el).fontSize)).toBe("32px");

    expect(pageErrors).toEqual([]);
  });

  test("opens global word colors and groups modal from the main menu and hides it from the selected Ayat inline bar", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1100, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });

    const targetRow = page.locator('.ayat-row[data-ayat-key="2:255"]');
    const unselectedRow = page.locator('.ayat-row[data-ayat-key="2:254"]');
    await expect(targetRow).toBeVisible({ timeout: 20_000 });
    await expect(unselectedRow).toBeVisible();

    // Neither selected nor unselected Ayat should expose the global modal button in its inline toolbar
    await expect(targetRow.getByTestId("inline-global-word-colors-btn-255")).toHaveCount(0);
    await expect(unselectedRow.getByTestId("inline-global-word-colors-btn-254")).toHaveCount(0);
    // Selected Ayat toolbar itself should still render other controls (e.g. create group)
    await expect(targetRow.getByTestId("inline-create-group-btn-255")).toBeVisible();

    // Open the global modal directly from the main navigation menu
    const mainMenuBtn = page.getByTestId("header-nav-global-colors-groups");
    await mainMenuBtn.scrollIntoViewIfNeeded();
    await expect(mainMenuBtn).toBeVisible();
    await mainMenuBtn.click();

    const modal = page.getByTestId("global-word-colors-modal");
    await expect(modal).toBeVisible();
    await expect(modal.getByTestId("modal-tab-global-colors")).toHaveAttribute("aria-selected", "true");
    // The global colors tab must expose the Ayat picker even when opened from the main menu, so words can be selected without first selecting an inline Ayat.
    await expect(modal.getByTestId("modal-ayat-words-picker")).toBeVisible();
    await expect(modal.getByTestId("modal-toggle-word-color-mode")).toHaveCount(0);

    // Switch to common groups tab and back, then close
    await modal.getByTestId("modal-tab-global-groups").click();
    await expect(modal.getByTestId("modal-tab-global-groups")).toHaveAttribute("aria-selected", "true");
    await modal.getByTestId("close-global-word-colors-modal").click();
    await expect(modal).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("opens global colors and common groups modal from the dedicated OUTILS menu without selecting an Ayat", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1100, height: 900 });

    // The independently visible bar toggle must not overlap the horizontally scrollable action strip.
    const toolsButton = page.locator("#header-tools-btn");
    await toolsButton.scrollIntoViewIfNeeded();
    await expect.poll(() => page.locator(".header-actions").evaluate((element) => getComputedStyle(element).overflowX)).toBe("auto");
    const toolsReceivesPointer = await toolsButton.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const topmost = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return topmost === element || element.contains(topmost);
    });
    expect(toolsReceivesPointer).toBe(true);

    // Open dedicated header tools menu without selecting any Ayat
    await toolsButton.click();
    await expect(page.getByTestId("tools-open-global-colors-groups")).toBeVisible();
    await expect(page.getByTestId("tools-open-global-groups")).toBeVisible();

    // Launch directly on the common groups tab
    await page.getByTestId("tools-open-global-groups").click();
    const modal = page.getByTestId("global-word-colors-modal");
    await expect(modal).toBeVisible();
    await expect(modal.getByTestId("modal-tab-global-groups")).toHaveAttribute("aria-selected", "true");
    await expect(modal.getByTestId("modal-ayat-words-picker")).toHaveCount(0);

    // Create a shared group
    await modal.getByTestId("modal-create-group-name-input").fill("Thème Test");
    await modal.getByTestId("modal-create-group-swatch-ff7eb3").click();
    await modal.getByTestId("modal-create-group-submit").click();
    const createdItem = modal.locator('[data-testid^="modal-global-group-global-group-"]').first();
    await expect(createdItem).toBeVisible();

    // Verify switching back to global colors tab works seamlessly in standalone mode
    await modal.getByTestId("modal-tab-global-colors").click();
    await expect(modal.getByTestId("modal-tab-global-colors")).toHaveAttribute("aria-selected", "true");
    await expect(modal.getByTestId("modal-toggle-word-color-mode")).toHaveCount(0);

    // Switch back to groups, rename, reload to verify persistence, then delete with 2-step confirmation
    await modal.getByTestId("modal-tab-global-groups").click();
    const nameInput = createdItem.locator('[data-testid^="modal-edit-group-name-"]');
    await nameInput.fill("Thème Renommé");
    await expect(modal.getByTestId("modal-tab-global-groups")).toContainText("(1)");

    await page.reload();
    await expect(page.locator("#header-tools-btn")).toBeVisible({ timeout: 20_000 });
    await page.locator("#header-tools-btn").click();
    await page.getByTestId("tools-open-global-groups").click();
    await expect(modal).toBeVisible();

    const persistedItem = modal.locator('[data-testid^="modal-global-group-global-group-"]').first();
    await expect(persistedItem.locator('[data-testid^="modal-edit-group-name-"]')).toHaveValue("Thème Renommé");

    await persistedItem.locator('[data-testid^="modal-delete-group-"]').click();
    await persistedItem.locator('[data-testid^="modal-confirm-delete-group-"]').click();
    await expect(modal.locator('[data-testid^="modal-global-group-global-group-"]')).toHaveCount(0);
    await modal.getByTestId("close-global-word-colors-modal").click();
    await expect(modal).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("toggles groups and parts controls on the selected Ayat and persists preference", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1100, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });

    const targetRow = page.locator('.ayat-row[data-ayat-key="2:255"]');
    await expect(targetRow).toBeVisible({ timeout: 20_000 });

    const toggleBtn = targetRow.getByTestId("toggle-inline-group-controls-255");
    await expect(toggleBtn).toBeVisible();
    await expect(toggleBtn).toHaveText("✂");
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "true");
    await expect(targetRow.getByTestId("inline-create-part-btn-255")).toBeVisible();
    await expect(targetRow.getByTestId("inline-create-group-btn-255")).toBeVisible();

    // Collapse groups & parts controls immediately without changing submenu mode
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute("aria-pressed", "false");
    await expect(toggleBtn).toHaveText("✂");
    await expect(targetRow.getByTestId("inline-create-part-btn-255")).toHaveCount(0);
    await expect(targetRow.getByTestId("inline-create-group-btn-255")).toHaveCount(0);

    // Persists across reload
    await page.reload();
    await page.evaluate(() => { window.location.hash = "#/quran/2/255"; });
    await expect(targetRow).toBeVisible({ timeout: 20_000 });
    await expect(targetRow.getByTestId("toggle-inline-group-controls-255")).toHaveAttribute("aria-pressed", "false");
    await expect(targetRow.getByTestId("inline-create-group-btn-255")).toHaveCount(0);

    // Restore controls in one click
    await targetRow.getByTestId("toggle-inline-group-controls-255").click();
    await expect(targetRow.getByTestId("toggle-inline-group-controls-255")).toHaveAttribute("aria-pressed", "true");
    await expect(targetRow.getByTestId("inline-create-part-btn-255")).toBeVisible();
    await expect(targetRow.getByTestId("inline-create-group-btn-255")).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test("smoothly transitions cutting/discovery modes and scrolls after verse selection animation in normal and fullscreen modes", async ({ page }) => {
    const pageErrors = await enterQuranAndWaitForReader(page, { width: 1100, height: 900 });
    await page.evaluate(() => { window.location.hash = "#/quran/2/1"; });

    const row1 = page.locator('.ayat-row[data-ayat-key="2:1"]');
    await expect(row1).toBeVisible({ timeout: 20_000 });

    // Start observing layout shifts
    await page.evaluate(() => {
      window.__clsEntries = [];
      if (typeof PerformanceObserver !== "undefined") {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) window.__clsEntries.push(entry.value);
          }
        });
        obs.observe({ type: "layout-shift", buffered: false });
      }
    });

    // Selecting verse 2 should open animated submenu and place verse 2 at the top of the visible list after animation finishes (~300ms)
    const row2 = page.locator('.ayat-row[data-ayat-key="2:2"]');
    await row2.locator(".ayat-main").click();
    await expect(row2.getByTestId("animated-submenu")).toBeVisible();
    await expect(row2.getByTestId("animated-submenu")).toHaveAttribute("data-submenu-state", "open");
    const scrollAlignmentError = (ayatNum) => page.evaluate((number) => {
      const scroller = document.querySelector(".ayat-scroll");
      const row = document.querySelector(`.ayat-row[data-ayat-key="2:${number}"]`);
      if (!scroller || !row) return null;
      const rowStyle = window.getComputedStyle(row);
      const scrollerStyle = window.getComputedStyle(scroller);
      const expectedInset = Math.max(
        parseFloat(rowStyle.scrollMarginTop) || 0,
        parseFloat(scrollerStyle.scrollPaddingTop) || 0,
        16
      );
      const visibleTop = scroller.getBoundingClientRect().top + scroller.clientTop;
      const actualInset = row.getBoundingClientRect().top - visibleTop;
      return Math.abs(actualInset - expectedInset);
    }, ayatNum);
    // Browser sub-pixel layout can leave a residual below 4 CSS px after the
    // animated scroll has settled; larger offsets still indicate misalignment.
    await expect.poll(() => scrollAlignmentError(2), { timeout: 5_000 }).toBeLessThanOrEqual(4);

    // Switching to verse 4 closes verse 2's submenu, opens verse 4's submenu, and places verse 4 at the top of the visible list
    const row4 = page.locator('.ayat-row[data-ayat-key="2:4"]');
    await row4.locator(".ayat-main").click();
    await expect(row4.getByTestId("animated-submenu")).toHaveAttribute("data-submenu-state", "open");
    await expect.poll(() => scrollAlignmentError(4), { timeout: 5_000 }).toBeLessThanOrEqual(4);
    await row2.locator(".ayat-main").click();
    await expect(row2.getByTestId("animated-submenu")).toHaveAttribute("data-submenu-state", "open");

    // Toggle cutting mode ("couper en partie") smoothly
    await row2.getByTestId("inline-create-part-btn-2").click();
    await expect(row2.getByTestId("part-group-selection-hint")).toBeVisible();
    await row2.getByRole("button", { name: "Annuler" }).click();
    await expect(row2.getByTestId("part-group-selection-hint")).toHaveCount(0);

    // Toggle word-by-word discovery ("découvrir ce verset mot à mot") in main Ayat smoothly
    await row2.getByTestId("inline-discovery-toggle-2").click();
    const discoveryPanel = row2.getByTestId("inline-discovery-panel-2");
    await expect(discoveryPanel).toBeVisible();
    await expect(discoveryPanel).toHaveAttribute("data-discovery-anim", "on");
    await expect(discoveryPanel).toHaveAttribute("data-discovery-state", "open");
    await row2.getByTestId("inline-discovery-next-2").click();
    await expect(row2.getByTestId("inline-discovery-word-2-0")).toHaveAttribute("data-revealed", "true");
    await row2.getByTestId("inline-discovery-close-2").click();
    await expect(discoveryPanel).toHaveCount(0);

    // Switch to Découverte tab inside normal Submenu and verify smooth drawers without layout shift
    await row2.locator(".submenu-header button", { hasText: "DÉCOUVERTE" }).click();
    const decouvertePanel = row2.getByTestId("decouverte-mode-panel");
    await expect(decouvertePanel).toBeVisible();
    await expect(decouvertePanel).toHaveAttribute("data-decouverte-anim", "on");
    await row2.getByTestId("decouverte-next-word").click();
    await expect(row2.getByTestId("decouverte-word-0")).toHaveAttribute("data-revealed", "true");
    await row2.getByTestId("decouverte-word-expand-0").click();
    await expect(row2.getByTestId("decouverte-letter-picker")).toBeVisible();
    await row2.getByTestId("decouverte-letter-picker-close").click();
    await expect(row2.getByTestId("decouverte-letter-picker")).toHaveCount(0);
    const decouverteQuizToggle = row2.getByTestId("decouverte-quiz-toggle");
    // The fixed marking-mode CTA intentionally overlays the lower viewport; use the
    // button's native keyboard activation to exercise its accessible interaction.
    await decouverteQuizToggle.focus();
    await decouverteQuizToggle.press("Enter");
    await expect(row2.getByTestId("decouverte-quiz-collapsible")).toHaveAttribute("data-collapsible-anim", "on");
    await decouverteQuizToggle.focus();
    await decouverteQuizToggle.press("Enter");
    await expect(row2.getByTestId("decouverte-quiz-collapsible")).toHaveCount(0);

    // Open Fullscreen and verify cutting banner, inline main-ayat discovery parity, Découverte tab parity, and submenu toggle parity
    await row2.getByTitle("Afficher en plein écran (Focus)").click();
    await expect(page.locator("#fs-submenu-section")).toBeVisible();
    await expect(page.locator("#fs-submenu-section").getByTestId("decouverte-mode-panel")).toBeVisible();
    await expect(page.locator("#fs-submenu-section").getByTestId("decouverte-mode-panel")).toHaveAttribute("data-decouverte-anim", "on");

    // Inline discovery in Fullscreen main Ayat
    await page.getByTestId("fs-inline-discovery-toggle-2").click();
    const fsDiscoveryPanel = page.locator("#fs-arabic-text").getByTestId("inline-discovery-panel-2");
    await expect(fsDiscoveryPanel).toBeVisible();
    await expect(fsDiscoveryPanel).toHaveAttribute("data-discovery-anim", "on");
    await fsDiscoveryPanel.getByTestId("inline-discovery-next-2").click();
    await expect(fsDiscoveryPanel.getByTestId("inline-discovery-word-2-0")).toHaveAttribute("data-revealed", "true");
    await fsDiscoveryPanel.getByTestId("inline-discovery-close-2").click();
    await expect(fsDiscoveryPanel).toHaveCount(0);

    await page.locator("#btn-fs-create-part").click();
    await expect(page.getByTestId("fullscreen-selection-banner")).toBeVisible();
    await expect(page.getByTestId("fullscreen-selection-collapsible")).toHaveAttribute("data-collapsible-anim", "on");
    await page.getByTestId("fullscreen-selection-banner").getByRole("button", { name: "ANNULER" }).click();
    await expect(page.getByTestId("fullscreen-selection-banner")).toHaveCount(0);

    // Reduced-motion media preference disables animations cleanly in submenu, Découverte, and main-ayat discovery
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByTestId("fs-inline-discovery-toggle-2").click();
    await expect(fsDiscoveryPanel).toHaveClass(/no-anim/);
    await fsDiscoveryPanel.getByTestId("inline-discovery-close-2").click();
    await expect(fsDiscoveryPanel).toHaveCount(0);
    await page.locator("#btn-fs-toggle-submenu-collapse").click();
    const fullscreenSubmenu = page.locator("#fs-submenu-section").getByTestId("animated-submenu");
    await expect(fullscreenSubmenu).toHaveCount(0);
    await page.locator("#btn-fs-jump-submenu").click();
    await expect(fullscreenSubmenu).toHaveClass(/no-anim/);
    await expect(page.locator("#fs-submenu-section").getByTestId("decouverte-mode-panel")).toHaveClass(/no-anim/);

    const totalUnexpectedCls = await page.evaluate(() =>
      (window.__clsEntries || []).reduce((sum, v) => sum + v, 0)
    );
    expect(totalUnexpectedCls).toBeLessThan(0.15);
    expect(pageErrors).toEqual([]);
  });

});

test("selection-driven ayat route synchronization waits for the submenu transition", async ({ page }) => {
  const { readFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const { dirname, resolve } = await import("node:path");
  const appSource = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../src/App.jsx"), "utf8");
  expect(appSource).toContain("isSelectionDrivenAyatSync");
  expect(appSource).toContain("getSubmenuAnimationDelayMs(submenuAnimationEnabled)");
  expect(appSource).toContain("setTimeout(() => {\n        navigate(syncTarget.targetRoute, { replace });");
  expect(appSource).toContain("return () => clearTimeout(navTimer);");
});

test("click selection scrolls the Ayat into position only after its submenu expansion", async ({ page }) => {
  await enterQuranAndWaitForReader(page, { width: 1100, height: 900 });
  await page.evaluate(() => { window.location.hash = "#/quran/2/1"; });
  const row = page.locator('.ayat-row[data-ayat-key="2:2"]');
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.locator(".ayat-main").click();
  await expect(row.getByTestId("animated-submenu")).toHaveAttribute("data-submenu-state", "open");
  await expect.poll(() => page.evaluate(() => {
    const scroller = document.querySelector(".ayat-scroll");
    const target = document.querySelector('.ayat-row[data-ayat-key="2:2"]');
    if (!scroller || !target) return Number.POSITIVE_INFINITY;
    const inset = Math.max(
      parseFloat(getComputedStyle(target).scrollMarginTop) || 0,
      parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0,
      16
    );
    const visibleTop = scroller.getBoundingClientRect().top + scroller.clientTop;
    return Math.abs(target.getBoundingClientRect().top - visibleTop - inset);
  }), { timeout: 8_000 }).toBeLessThanOrEqual(4);
});
