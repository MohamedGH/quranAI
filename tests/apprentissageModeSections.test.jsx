import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const readSource = () => readFileSync(new URL("../src/components/modes/ApprentissageMode.jsx", import.meta.url), "utf8");

describe("sections repliables indépendamment dans le mode Apprentissage", () => {
  it("expose des commandes accessibles pour les trois sections principales", () => {
    const source = readSource();
    for (const id of ["toggle-annotations", "toggle-main-ayat", "toggle-parts"]) {
      expect(source).toContain(`data-testid="${id}"`);
    }
    for (const id of ["annotations-content", "main-ayat-content", "parts-content"]) {
      expect(source).toContain(`data-testid="${id}"`);
    }
    expect(source).toContain("aria-expanded=");
    expect(source).toContain("aria-controls=");
  });

  it("place le panneau PARTIES avant les annotations et l'ayat principal", () => {
    const source = readSource();
    const partsIndex = source.indexOf('data-testid="toggle-parts"');
    const annotationsIndex = source.indexOf('data-testid="toggle-annotations"');
    const mainAyatIndex = source.indexOf('data-testid="toggle-main-ayat"');

    expect(partsIndex).toBeGreaterThanOrEqual(0);
    expect(annotationsIndex).toBeGreaterThanOrEqual(0);
    expect(mainAyatIndex).toBeGreaterThanOrEqual(0);
    expect(partsIndex).toBeLessThan(annotationsIndex);
    expect(partsIndex).toBeLessThan(mainAyatIndex);
  });

  it("permet de replier séparément les deux groupes d'annotations", () => {
    const source = readSource();
    expect(source).toContain('data-testid="toggle-highlight-annotations"');
    expect(source).toContain('data-testid="toggle-unknown-words"');
    expect(source).toContain('data-testid="highlight-annotations-content"');
    expect(source).toContain('data-testid="unknown-words-content"');
    expect(source).toContain('highlightOpen || clickMode === "highlight"');
    expect(source).toContain('unknownWordsOpen || clickMode === "unknown"');
  });

  it("permet de replier chaque bloc de parties sans replier les autres", () => {
    const source = readSource();
    expect(source).toContain("const [openPartGroups, setOpenPartGroups] = useState({});");
    expect(source).toContain('data-testid={"toggle-part-group-" + group.id}');
    expect(source).toContain('data-testid={"part-group-content-" + group.id}');
    expect(source).toContain("openPartGroups[group.id] !== false");
  });

  it("conserve l'accès au groupe d'annotation correspondant pendant une sélection de mot", () => {
    const source = readSource();
    expect(source).toContain("(annotationsOpen || clickMode)");
    expect(source).toContain('highlightOpen || clickMode === "highlight"');
    expect(source).toContain('unknownWordsOpen || clickMode === "unknown"');
  });
});
