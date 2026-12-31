import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { loadSubmenuModuleWithRetry } from "../src/components/modes/Submenu.jsx";

const readSource = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("sélection d'un groupe de parties depuis l'Ayat", () => {
  it("declares imports before the components created with React.lazy", () => {
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    const firstLazyComponent = submenu.indexOf("const ToRevisePanel = lazy(");
    const reactImport = submenu.indexOf('import React, { useState, useRef, useEffect, useCallback, Suspense, lazy } from "react";');
    expect(reactImport).toBeGreaterThanOrEqual(0);
    expect(firstLazyComponent).toBeGreaterThan(reactImport);
  });
  it("transmet le callback de sélection de groupe de Submenu vers ApprentissageMode", () => {
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    expect(submenu).toMatch(/onStartPartGroupSelection,\s*disableAutoScroll = false,\s*onToggleAutoScroll,\s*collections/);
    expect(submenu).toMatch(/<ApprentissageMode[\s\S]*?onStartPartGroupSelection=\{\(groupId\)\s*=>\s*onStartPartGroupSelection\?\.\(surahNum,\s*ayat\.numberInSurah,\s*groupId\)\}/);
  });

  it("déclenche le callback lorsqu'un groupe est choisi comme cible", () => {
    const learningMode = readSource("../src/components/modes/ApprentissageMode.jsx");
    expect(learningMode).toMatch(/onStartPartGroupSelection/);
    expect(learningMode).toMatch(/const startPartInGroup\s*=\s*groupId\s*=>\s*\{[\s\S]*?onStartPartGroupSelection\?\.\(groupId\)/);
  });
  it("affiche les annotations et mots ciblés avant le bloc de l'Ayat principale", () => {
    const learningMode = readSource("../src/components/modes/ApprentissageMode.jsx");
    const annotations = learningMode.indexOf("ANNOTATIONS : MOTS À SURLIGNER & MOTS INCONNUS");
    const mainAyat = learningMode.indexOf("Workflow Ayat Principale (Écouter, Mémoriser, Réciter)");
    expect(annotations).toBeGreaterThanOrEqual(0);
    expect(mainAyat).toBeGreaterThan(annotations);
  });

  it("expose un toggle debug persistant qui neutralise les deux scrollIntoView automatiques", () => {
    const app = readSource("../src/App.jsx");
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    expect(app).toContain('safeGetItem("quran_disable_ayat_auto_scroll", false)');
    expect(app).toContain('safeSetItem("quran_disable_ayat_auto_scroll", disableAyatAutoScroll)');
    expect(app).toContain("if (!disableAyatAutoScroll) requestAnimationFrame(() => ayatRefs.current[ayatNum]?.scrollIntoView?.(");
    expect(app).toContain("if (!disableAyatAutoScroll) requestAnimationFrame(() => ayatBodyRefs.current[getAyatSelectionKey(surahNum, ayatNum)]?.scrollIntoView?.(");
    expect(app).toContain("disableAutoScroll={disableAyatAutoScroll}");
    expect(submenu).toContain('elementId="studyAutoScrollToggle"');
    expect(submenu).toContain('data-testid="ayat-auto-scroll-debug-toggle"');
    expect(submenu).toContain('aria-label={disableAutoScroll ? "Activer le défilement automatique" : "Désactiver le défilement automatique"}');
    expect(submenu).toContain("aria-pressed={Boolean(disableAutoScroll)}");
  });

  it("place le sous-menu apprentissage entre lecture et mémorisation", () => {
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    const primaryModesBlock = submenu.slice(
      submenu.indexOf("const PRIMARY_MODES = ["),
      submenu.indexOf("const SECONDARY_MODES = [")
    );
    const lectureIdx = primaryModesBlock.indexOf('id: "lecture"');
    const apprentissageIdx = primaryModesBlock.indexOf('id: "apprentissage"');
    const memorisationIdx = primaryModesBlock.indexOf('id: "progression"');
    expect(lectureIdx).toBeGreaterThanOrEqual(0);
    expect(apprentissageIdx).toBeGreaterThan(lectureIdx);
    expect(memorisationIdx).toBeGreaterThan(apprentissageIdx);
  });

  it("réessaie automatiquement le chargement dynamique d'un onglet en cas d'échec réseau transitoire", async () => {
    const importer = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch dynamically imported module: /src/components/modes/DecouverteMode.jsx"))
      .mockResolvedValueOnce({ default: () => null });

    const loaded = await loadSubmenuModuleWithRetry(importer, 2, 1);
    expect(importer).toHaveBeenCalledTimes(2);
    expect(loaded).toHaveProperty("default");

    const fatalImporter = vi.fn().mockRejectedValue(new ReferenceError("boom"));
    await expect(loadSubmenuModuleWithRetry(fatalImporter, 2, 1)).rejects.toThrow("boom");
    expect(fatalImporter).toHaveBeenCalledTimes(1);

    const alwaysFailing = vi.fn().mockRejectedValue(new TypeError("Failed to fetch dynamically imported module"));
    await expect(loadSubmenuModuleWithRetry(alwaysFailing, 1, 1)).rejects.toThrow("Failed to fetch dynamically imported module");
    expect(alwaysFailing).toHaveBeenCalledTimes(2);
  });

  it("applique une transition de scène activable et respectant reduced-motion lors du changement d'onglet vers Découverte", () => {
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    expect(submenu).toContain('data-testid="submenu-mode-stage"');
    expect(submenu).toContain("data-submenu-mode={submenuMode}");
    expect(submenu).toContain('className={modeTransitionEnabled ? "inline-mode-transition" : undefined}');
    expect(submenu).toContain("prefersReducedMotion()");
  });

  it("assure la parité de découverte mot à mot dans l'ayat principale en plein écran sans rupture visuelle", () => {
    const fsModal = readSource("../src/components/common/AyatFullScreenModal.jsx");
    expect(fsModal).toContain('id="btn-fs-inline-discovery"');
    expect(fsModal).toContain('data-testid={`fs-inline-discovery-toggle-${currentAyatNum}`}');
    expect(fsModal).toContain("<InlineWordDiscovery");
    expect(fsModal).toContain("animEnabled={storeSubmenuAnimEnabled}");
    expect(fsModal).toContain("isClosing={isDiscoveryClosingHere}");
    expect(fsModal).toContain("prefersReducedMotion()");
  });

});

it("protège les transitions plein écran et mémorise la maîtrise du sous-menu sans recalcul inutile", () => {
  const modal = readSource("../src/components/common/AyatFullScreenModal.jsx");
  const submenu = readSource("../src/components/modes/Submenu.jsx");
  expect(modal).toContain("useLayoutEffect");
  expect(modal).toContain("playFullscreenAyatChangeTransition");
  expect(modal).toContain("enableAnimations !== false");
  expect(submenu).toContain("React.useMemo(() => computeMastery(ld, ayat.text), [ld, ayat.text])");
});
