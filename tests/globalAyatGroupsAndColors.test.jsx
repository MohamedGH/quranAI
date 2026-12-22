import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = path => readFileSync(new URL(path, import.meta.url), "utf8");

describe("groupes partagés et couleurs globales des Ayat", () => {
  it("persiste un catalogue de groupes partagé et le transmet au mode apprentissage", () => {
    const app = source("../src/App.jsx");
    const submenu = source("../src/components/modes/Submenu.jsx");
    const learning = source("../src/components/modes/ApprentissageMode.jsx");
    expect(app).toContain('safeGetItem("quran_global_part_groups", [])');
    expect(app).toContain('safeSetItem("quran_global_part_groups", globalPartGroups)');
    expect(submenu).toContain("globalPartGroups={globalPartGroups}");
    expect(learning).toContain("[...(Array.isArray(ld.partGroups) ? ld.partGroups : []), ...(Array.isArray(globalPartGroups) ? globalPartGroups : [])]");
  });

  it("limite l'ajout d'une partie au groupe à l'Ayat qui a lancé le mode", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain("const [partGroupSelectionAyat, setPartGroupSelectionAyat] = useState(null)");
    expect(app).toContain("partGroupSelectionAyat === ayat.numberInSurah");
    expect(app).toContain('setPartGroupSelectionAyat(ayatNum)');
  });

  it("donne priorité à la couleur individuelle de la partie sur celle du groupe", () => {
    const item = source("../src/components/audio/PartItem.jsx");
    const app = source("../src/App.jsx");
    expect(item).toContain("part.color || inheritedGroupColor || null");
    expect(app).toContain("const effectivePartColor = part?.color || group?.color");
  });

  it("applique une couleur par forme arabe normalisée dans tous les Ayat", () => {
    const app = source("../src/App.jsx");
    const learning = source("../src/components/modes/ApprentissageMode.jsx");
    expect(app).toContain('safeSetItem("quran_global_word_colors", globalWordColors)');
    expect(app).toContain("setGlobalWordColor(ayatWords[wi], selectedGlobalWordColor)");
    expect(app).toContain("globalWordColors[normalizeAr(w)]");
    expect(learning).toContain('data-testid="toggle-global-word-color-mode"');
    expect(learning).toContain('data-testid="global-word-color"');
  });

  it("amène le texte de l'Ayat à l'écran lors du lancement de l'ajout d'une partie", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain('ayatRefs.current[ayatNum]?.scrollIntoView?.({ behavior: "smooth", block: "center" })');
  });
});
