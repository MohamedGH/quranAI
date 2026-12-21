import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
    expect(submenu).toMatch(/onStartPartGroupSelection,\s*collections/);
    expect(submenu).toMatch(/<ApprentissageMode[\s\S]*?onStartPartGroupSelection=\{\(groupId\)\s*=>\s*onStartPartGroupSelection\?\.\(ayat\.numberInSurah,\s*groupId\)\}/);
  });

  it("déclenche le callback lorsqu'un groupe est choisi comme cible", () => {
    const learningMode = readSource("../src/components/modes/ApprentissageMode.jsx");
    expect(learningMode).toMatch(/onStartPartGroupSelection/);
    expect(learningMode).toMatch(/const startPartInGroup\s*=\s*groupId\s*=>\s*\{[\s\S]*?onStartPartGroupSelection\?\.\(groupId\)/);
  });
});
