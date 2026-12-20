import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readSource = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("sélection d'un groupe de parties depuis l'Ayat", () => {
  it("transmet le callback de sélection de groupe de Submenu vers ApprentissageMode", () => {
    const submenu = readSource("../src/components/modes/Submenu.jsx");
    expect(submenu).toMatch(/onStartPartGroupSelection\s*\}\s*,\s*collections/);
    expect(submenu).toMatch(/<ApprentissageMode[\s\S]*?onStartPartGroupSelection=\{onStartPartGroupSelection\}/);
  });

  it("déclenche le callback lorsqu'un groupe est choisi comme cible", () => {
    const learningMode = readSource("../src/components/modes/ApprentissageMode.jsx");
    expect(learningMode).toMatch(/onStartPartGroupSelection/);
    expect(learningMode).toMatch(/const startPartInGroup\s*=\s*groupId\s*=>\s*\{[\s\S]*?onStartPartGroupSelection\?\.\(groupId\)/);
  });
});
