import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applyPartTemplate,
  assignPartToGroup,
  buildGlobalPhraseWordMap,
  buildGlobalWordVisualStyle,
  buildRootInfoEntries,
  clearPartTemplate,
  computeRootHighlightMap,
  computeSavedWordOccurrences,
  getAyatSelectionKey,
  getAyatsForRootHighlightScope,
  isPartGroupSelectionForAyat,
  matchesGlobalWordRule,
  normalizeWordStyle,
  removeLearningPartFromEntry,
  resolveEffectivePartColor,
  resolveGlobalWordStyle,
  resolveWordRootHighlight,
  restoreDeletedLearningPartToEntry,
  unassignGroupParts,
  unassignPartFromGroup,
} from "../src/utils/partGroupSelection.js";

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
    expect(app).toContain("isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah))");
    expect(app).toContain('{(isSelecting || isPartGroupSelectionForAyat(partGroupSelectionId, partGroupSelectionAyat, getAyatSelectionKey(ayatSurahNum, ayat.numberInSurah))) && (');
    expect(app).toContain('data-testid="part-group-selection-hint" data-ayat-number={ayat.numberInSurah}');
    expect(app).toContain('setPartGroupSelectionAyat(getAyatSelectionKey(surahNum, ayatNum))');
    expect(app).toContain('setPartGroupSelectionAyat(getAyatSelectionKey(selectedSurah.number, currentAyat.numberInSurah))');
  });

  it("affiche chaque groupe comme une enveloppe contenant ses parties dans le corps de l'Ayat", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain("const partGroupCatalog = new Map(");
    expect(app).toContain("partGroupCatalog.get(run.groupId)");
    expect(app).toContain('data-testid={`ayat-group-${group.id}`}');
    expect(app).toContain('data-testid={`inline-part-group-name-${group.id}`}');
    expect(app).toContain('display:"block", width:"100%", boxSizing:"border-box"');
    expect(app).toContain('maxWidth:"100%",');
    expect(app).toContain('borderRadius:9');
    expect(app).toContain('run.segments.map(({seg,index}) => renderAyatPartSegment(seg,index))');
    expect(app).not.toContain('data-testid={"inline-part-group-name-" + group.id}');
  });

  it("le clic sur le nom du groupe dans son enveloppe lance l'ajout pour cet Ayat uniquement", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain('handleStartPartGroupSelection(ayatSurahNum, ayat.numberInSurah, group.id)');
    expect(app).toContain('setPartGroupSelectionAyat(getAyatSelectionKey(surahNum, ayatNum))');
  });

  it("permet de créer, modifier, supprimer et restaurer un groupe directement dans le texte de l'Ayat avec feedbacks visuels", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain('data-testid={`inline-group-feedback-${ayat.numberInSurah}`}');
    expect(app).toContain('data-testid={`inline-group-undo-${ayat.numberInSurah}`}');
    expect(app).toContain('data-testid={`ayat-inline-group-toolbar-${ayat.numberInSurah}`}');
    expect(app).toContain('safeGetItem("quran_show_inline_group_controls", true)');
    expect(app).toContain('safeSetItem("quran_show_inline_group_controls", showInlineGroupControls)');
    expect(app).toContain('inlineGroupCreate, inlineGroupEdit, inlineGroupFeedback, showInlineGroupControls,');
    expect(app).toContain('data-testid={`toggle-inline-group-controls-${ayat.numberInSurah}`}');
    expect(app).toContain('<span aria-hidden="true">✂</span>');
    expect(app).not.toContain('GROUPES & PARTIES');
    expect(app).toContain('data-testid={`inline-create-part-btn-${ayat.numberInSurah}`}');
    expect(app).toContain('data-testid={`inline-create-group-btn-${ayat.numberInSurah}`}');
    expect(app).not.toContain('data-testid={`inline-assign-existing-group-${ayat.numberInSurah}`}');
    expect(app).not.toContain('Assigner à un groupe…');
    expect(app).toContain('data-testid={`inline-create-group-form-${ayat.numberInSurah}`}');
    expect(app).toContain('data-testid={`inline-edit-group-btn-${group.id}`}');
    expect(app).toContain('data-testid={`inline-edit-group-form-${group.id}`}');
    expect(app).toContain('data-testid={`inline-delete-group-btn-${group.id}`}');
    expect(app).toContain('data-testid={`inline-remove-part-from-group-${part.id}`}');
    expect(app).toContain('{inlineIconsPosition === "center" && (isOpen || isCreatingGroupHere) && showParts && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, "full")}');
    expect(app).toContain('{inlineIconsPosition === "center" && (isOpen || isCreatingGroupHere) && renderInlineGroupToolbar(false, "full")}');
    expect(app).toContain('handleCreateInlineGroup');
    expect(app).toContain('handleSaveInlineGroupEdit');
    expect(app).toContain('handleDeleteInlineGroup');
    expect(app).toContain('handleUndoInlineGroupDelete');
  });

  it("garde locaux les groupes créés dans un ayat et réserve les groupes communs à la modale globale", () => {
    const app = source("../src/App.jsx");
    const updateGlobalBlock = app.slice(
      app.indexOf("const updateGlobalPartGroup ="),
      app.indexOf("const deleteGlobalPartGroup =")
    );
    expect(updateGlobalBlock).toContain("if (!groups.some(group => group.id === groupId)) return groups;");
    expect(updateGlobalBlock).not.toContain('name: "Bloc", color: "#5bc8f5", ...changes');

    const createInlineBlock = app.slice(
      app.indexOf("const handleCreateInlineGroup ="),
      app.indexOf("const handleSaveInlineGroupEdit =")
    );
    expect(createInlineBlock).not.toContain("createGlobalPartGroup");
    expect(createInlineBlock).toContain("partGroups: [...(Array.isArray(d.partGroups) ? d.partGroups : []), localGroup]");
    expect(createInlineBlock).toContain('const newGroupId = "group-" + Date.now();');

    const saveInlineBlock = app.slice(
      app.indexOf("const handleSaveInlineGroupEdit ="),
      app.indexOf("const handleDeleteInlineGroup =")
    );
    expect(saveInlineBlock).toContain("const isGlobalGroup = Array.isArray(globalPartGroups) && globalPartGroups.some(g => g.id === targetId);");
    expect(saveInlineBlock).toContain("if (isGlobalGroup) {\n      updateGlobalPartGroup(targetId, { name: trimmed, color: nextColor });\n    } else {");

    const deleteInlineBlock = app.slice(
      app.indexOf("const handleDeleteInlineGroup ="),
      app.indexOf("const handleUndoInlineGroupDelete =")
    );
    expect(deleteInlineBlock).toContain("const isGlobalGroup = Array.isArray(globalPartGroups) && globalPartGroups.some(g => g.id === group.id);");
    expect(deleteInlineBlock).toContain("if (isGlobalGroup) {\n      deleteGlobalPartGroup(group.id);\n    }");

    const undoInlineBlock = app.slice(
      app.indexOf("const handleUndoInlineGroupDelete ="),
      app.indexOf("const setGlobalWordColor =")
    );
    expect(undoInlineBlock).toContain("if (snap.isGlobalGroup && Array.isArray(snap.prevGlobalGroups))");
  });

  it("donne priorité à la couleur individuelle de la partie sur celle du groupe", () => {
    const item = source("../src/components/audio/PartItem.jsx");
    const app = source("../src/App.jsx");
    expect(resolveEffectivePartColor({ color: "#ff7eb3" }, { group: { color: "#5bc8f5" } })).toBe("#ff7eb3");
    expect(resolveEffectivePartColor({ color: null }, { group: { color: "#5bc8f5" } })).toBe("#5bc8f5");
    expect(item).toContain("resolveEffectivePartColor(part, { template: assignedTemplate, group: inheritedGroup })");
    expect(app).toContain("const effectivePartColor = resolveEffectivePartColor(part, { template: assignedTemplate, group });");
  });

  it("conserve les mots colorés globalement même à l'intérieur d'un groupe ou d'une partie (avec ou sans Tajwid)", () => {
    const app = source("../src/App.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    const segmentBlock = app.slice(
      app.indexOf("const renderAyatPartSegment = (seg, si) => {"),
      app.indexOf("return (\n                            <div className=\"ayat-arabic\">")
    );
    expect(segmentBlock).toContain("const globalWordColor = globalWordColors[normalizeAr(w)] || null;");
    expect(segmentBlock).toContain("const resolvedStyle = resolveGlobalWordStyle({");
    expect(segmentBlock).toContain("const accentColor = resolvedStyle?.color || null;");
    expect(segmentBlock).toContain("if(!effectiveTajweed.priority&&(isUnk||isHl||accentColor)) return <span key={ci}>{ch}</span>;");
    expect(segmentBlock).toContain("data-global-word-color={globalWordColor || undefined}");
    expect(segmentBlock).toContain("data-global-phrase-id={resolvedStyle?.phraseId || undefined}");
    expect(segmentBlock).toContain("data-global-rule-id={resolvedStyle?.ruleId || undefined}");
    expect(segmentBlock).toContain("data-global-hide-mode={visual.hideMode !== \"none\" ? visual.hideMode : undefined}");

    const discovery = source("../src/components/common/InlineWordDiscovery.jsx");
    expect(discovery).toContain('color = globalWordColor || "var(--text2)";');
    expect(discovery).toContain('cursor = "default";');
    expect(fullScreen).toContain("ayatWords.some(word => globalWordColors[normalizeAr(word)])");
    expect(fullScreen).toContain('color = globalWordColor || "var(--text2)";');
    expect(fullScreen).toContain("anyTajweedActive && (effectiveTajweed.priority || (!isUnk && !isHl && !accentColor))");
    expect(fullScreen).toContain("data-global-word-color={globalWordColor || undefined}");
    expect(fullScreen).toContain("data-global-phrase-id={resolvedStyle?.phraseId || undefined}");
    expect(fullScreen).toContain("data-global-rule-id={resolvedStyle?.ruleId || undefined}");
  });

  it("applique une couleur par forme arabe normalisée dans tous les Ayat sans exposer les contrôles couleur dans Apprentissage", () => {
    const app = source("../src/App.jsx");
    const learning = source("../src/components/modes/ApprentissageMode.jsx");
    const item = source("../src/components/audio/PartItem.jsx");
    expect(app).toContain('safeSetItem("quran_global_word_colors", globalWordColors)');
    expect(app).toContain("setGlobalWordColor(ayatWords[wi], selectedGlobalWordColor)");
    expect(app).toContain("globalWordColors[normalizeAr(w)]");
    expect(learning).not.toContain('data-testid="toggle-global-word-color-mode"');
    expect(learning).not.toContain('data-testid="global-word-color"');
    expect(learning).not.toContain("GroupColorPicker");
    expect(item).not.toContain("Couleur de cette partie");
  });

  it("gère la recherche, la modification et la suppression des couleurs globales dans la modale dédiée plutôt que dans Apprentissage", () => {
    const app = source("../src/App.jsx");
    const submenu = source("../src/components/modes/Submenu.jsx");
    const learning = source("../src/components/modes/ApprentissageMode.jsx");
    const modal = source("../src/components/common/GlobalWordColorsModal.jsx");
    expect(app).toContain("onUpdateGlobalWordColor={setGlobalWordColor}");
    expect(submenu).toContain("onUpdateGlobalWordColor={onUpdateGlobalWordColor}");
    expect(learning).not.toContain('data-testid="toggle-global-word-colors-manager"');
    expect(learning).not.toContain('data-testid="global-word-colors-manager"');
    expect(learning).not.toContain('data-testid="global-word-color-search"');
    expect(learning).not.toContain('data-testid="clear-global-word-colors"');
    expect(modal).toContain('data-testid="modal-global-word-color-search"');
    expect(modal).toContain('data-testid="modal-clear-global-word-colors"');
  });

  it("donne un retour visuel immédiat et conserve le mode coloration après chaque clic", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain('if (aideMemoireClickMode === "wordColor")');
    expect(app).toContain('data-testid={`global-word-color-word-${wi}`}');
    expect(app).toContain('title={appliedColor');
    expect(app).toContain('background: appliedColor ? appliedColor + "24" : selectedGlobalWordColor + "12"');
    expect(app).toContain("setGlobalWordColor(ayatWords[wi], selectedGlobalWordColor)");
    const clickHandlerStart = app.indexOf("const handleInlineWordClick");
    const clickHandlerEnd = app.indexOf("const isAyatTajweedModeHere", clickHandlerStart);
    expect(clickHandlerEnd).toBeGreaterThan(clickHandlerStart);
    const clickHandler = app.slice(clickHandlerStart, clickHandlerEnd);
    expect(clickHandler).not.toContain("setAideMemoireClickMode");
    expect(clickHandler).not.toContain("delete next[ayat.numberInSurah]");
    expect(app).not.toContain('data-testid={`inline-global-word-colors-btn-${ayat.numberInSurah}`}');
    expect(app).toContain('id="header-nav-global-colors-groups"');
    expect(app).toContain('data-testid="header-nav-global-colors-groups"');
    expect(app).toContain('data-testid={`inline-stop-word-color-mode-${ayat.numberInSurah}`}');
    expect(app).toContain('unifiedInlineMode === "discovery" || unifiedInlineMode === "wordColor" || unifiedInlineMode === "revise"');
    expect(app).toContain("renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0, inlineToolbarMode)");
    expect(app).toContain("<GlobalWordColorsModal");
    expect(app).toContain("onOpenGlobalWordColorsModal={(tab = \"colors\") => setGlobalWordColorsModalTarget({");
    expect(app).toContain("globalPartGroups={globalPartGroups}");
    expect(app).toContain("onCreateGroup={createGlobalPartGroup}");
    expect(app).toContain("onUpdateGroup={updateGlobalPartGroup}");
    expect(app).toContain("onDeleteGroup={deleteGlobalPartGroup}");
    expect(app).toContain("surahs={surahs || []}");
    expect(app).toContain("loadSurahAyats={fetchAyats}");
  });

  it("défile vers le corps de l'Ayat lors de l'activation du mode d'ajout au groupe", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain("const ayatBodyRefs = useRef({})");
    expect(app).toContain('ayatBodyRefs.current[getAyatSelectionKey(surahNum, ayatNum)]?.scrollIntoView?.({ behavior: "smooth", block: "center" })');
    expect(app).toContain("ayatBodyRefs.current[ayatCompositeKey] = el;");
  });

  it("ne provoque pas de défilement vertical vers l'onglet actif du sous-menu", () => {
    const submenu = source("../src/components/modes/Submenu.jsx");
    expect(submenu).not.toContain("activeBtn.scrollIntoView");
    expect(submenu).toContain('el.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" })');
  });

  it("expose dans l'éditeur UI les contrôles ajoutés dans l'en-tête, les groupes inline et le lecteur sans masquer le bouton d'édition", () => {
    const app = source("../src/App.jsx");
    [
      'elementId="headerNavRevisionMetadata"',
      'elementId="headerNavAyatMastery"',
      'elementId="headerNavGlobalColorsGroups"',
      'elementId="headerNavHistory"',
      'elementId="headerQuranPerformance"',
      'elementId="ayatInlineGroupToolbar"',
      'elementId="ayatInlineGroupToggle"',
      'elementId="ayatInlineGroupFeedback"',
      'elementId="playerSpeedSelect"',
      'elementId="playerProgressBar"',
    ].forEach((slot) => {
      expect(app).toContain(slot);
    });
    const navBlock = app.slice(
      app.indexOf('<nav className="header-nav"'),
      app.indexOf("</nav>")
    );
    expect(navBlock).not.toContain("headerNavGlobalColorsGroups");
    expect(navBlock).not.toContain('id="header-nav-global-colors-groups"');

    const editBtnBlock = app.slice(
      app.indexOf("Direct Inline UI Edit Mode Toggle"),
      app.indexOf("Global Word Colors & Common Groups Quick Trigger")
    );
    expect(editBtnBlock).toContain('id="header-ui-edit-btn"');
    expect(editBtnBlock).not.toContain("EditableUiSlot");

    const colorsTriggerBlock = app.slice(
      app.indexOf("Global Word Colors & Common Groups Quick Trigger"),
      app.indexOf("Toggleable Coran 3D Quick Launcher")
    );
    expect(colorsTriggerBlock).toContain('elementId="headerNavGlobalColorsGroups"');
    expect(colorsTriggerBlock).toContain('id="header-nav-global-colors-groups"');
    expect(colorsTriggerBlock).toContain('header-ui-edit-btn');
    expect(colorsTriggerBlock).toContain('<span className="desktop-only">COULEURS</span>');
  });
});

describe("sélection d'une partie existante dans un Ayat", () => {
  it("n'active le mode ajout au bloc que pour l'Ayat ciblé", () => {
    expect(isPartGroupSelectionForAyat("group-1", getAyatSelectionKey(2, 7), getAyatSelectionKey(2, 7))).toBe(true);
    expect(isPartGroupSelectionForAyat("group-1", getAyatSelectionKey(2, 7), getAyatSelectionKey(2, 8))).toBe(false);
    expect(isPartGroupSelectionForAyat("group-1", getAyatSelectionKey(2, 7), getAyatSelectionKey(3, 7))).toBe(false);
    expect(isPartGroupSelectionForAyat(null, 7, 7)).toBe(false);
  });

  it("permet d'ajouter successivement les parties restantes sans modifier les autres", () => {
    const initial = [
      { id: "part-1", groupId: null, start: 0, end: 2 },
      { id: "part-2", groupId: null, start: 3, end: 5 },
      { id: "part-3", groupId: "other-group", start: 6, end: 8 },
    ];

    const afterFirstClick = assignPartToGroup(initial, "part-1", "target-group");
    expect(afterFirstClick).not.toBe(initial);
    expect(afterFirstClick.map(part => part.groupId)).toEqual(["target-group", null, "other-group"]);
    expect(initial[0].groupId).toBe(null);

    const afterSecondClick = assignPartToGroup(afterFirstClick, "part-2", "target-group");
    expect(afterSecondClick.map(part => part.groupId)).toEqual(["target-group", "target-group", "other-group"]);
    expect(afterSecondClick[2]).toBe(afterFirstClick[2]);

    expect(assignPartToGroup(afterSecondClick, "missing-part", "target-group")).toBe(afterSecondClick);
  });

  it("retire une partie ou dissout un groupe sans modifier ni supprimer les autres parties", () => {
    const initial = [
      { id: "part-1", groupId: "group-a", start: 0, end: 2 },
      { id: "part-2", groupId: "group-a", start: 3, end: 5 },
      { id: "part-3", groupId: "group-b", start: 6, end: 8 },
    ];

    const detachedOne = unassignPartFromGroup(initial, "part-1");
    expect(detachedOne).not.toBe(initial);
    expect(detachedOne.map(p => p.groupId)).toEqual([null, "group-a", "group-b"]);
    expect(unassignPartFromGroup(detachedOne, "part-1")).toBe(detachedOne);

    const dissolvedGroupA = unassignGroupParts(initial, "group-a");
    expect(dissolvedGroupA.map(p => p.groupId)).toEqual([null, null, "group-b"]);
    expect(dissolvedGroupA[2]).toBe(initial[2]);
    expect(unassignGroupParts(dissolvedGroupA, "group-a")).toBe(dissolvedGroupA);
  });
});

describe("expressions et modèles de parties communs", () => {
  const norm = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

  it("détecte les séquences arabes normalisées avec priorité à l'expression la plus longue sans chevauchement", () => {
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"];
    const patterns = [
      { id: "short", text: "بسم الله", color: "#5bc8f5" },
      { id: "long", text: "بسم الله الرحمن", color: "#ffd166" },
    ];
    const map = buildGlobalPhraseWordMap(words, patterns, norm);
    expect(map.size).toBe(3);
    expect(map.get(0)).toMatchObject({ pattern: { id: "long" }, isStart: true, isEnd: false });
    expect(map.get(1)).toMatchObject({ pattern: { id: "long" }, isStart: false, isEnd: false });
    expect(map.get(2)).toMatchObject({ pattern: { id: "long" }, isStart: false, isEnd: true });
    expect(map.has(3)).toBe(false);

    expect(buildGlobalPhraseWordMap([], patterns, norm).size).toBe(0);
    expect(buildGlobalPhraseWordMap(words, [], norm).size).toBe(0);
  });

  it("applique un modèle de partie en préservant les données spécifiques à l'Ayat", () => {
    const part = {
      id: "part-7",
      name: "Ancien",
      wordIndices: [2, 3, 4],
      startMs: 500,
      endMs: 1800,
      learned: true,
      color: "#111111",
      groupId: null,
      translations: { fr: "Sens local" },
      recitAttempts: [{ score: 92 }],
    };
    const template = { id: "tpl-1", name: "Promesse", color: "#6fcf9a", groupId: "global-group-1" };
    const updated = applyPartTemplate(part, template);

    expect(updated).toEqual({
      ...part,
      templateId: "tpl-1",
      name: "Promesse",
      color: "#6fcf9a",
      groupId: "global-group-1",
    });
    expect(applyPartTemplate(part, null)).toBe(part);
  });

  it("persiste globalPhrasePatterns et globalPartTemplates et nettoie groupId lors de la suppression d'un groupe commun", () => {
    const app = source("../src/App.jsx");
    const submenu = source("../src/components/modes/Submenu.jsx");
    const learning = source("../src/components/modes/ApprentissageMode.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    expect(app).toContain('safeGetItem("quran_global_phrase_patterns", [])');
    expect(app).toContain('safeSetItem("quran_global_phrase_patterns", globalPhrasePatterns)');
    expect(app).toContain('safeGetItem("quran_global_part_templates", [])');
    expect(app).toContain('safeSetItem("quran_global_part_templates", globalPartTemplates)');

    const deleteGlobalBlock = app.slice(
      app.indexOf("const deleteGlobalPartGroup ="),
      app.indexOf("const createGlobalPhrasePattern =")
    );
    expect(deleteGlobalBlock).toContain("setGlobalPhrasePatterns(");
    expect(deleteGlobalBlock).toContain("setGlobalPartTemplates(");
    expect(deleteGlobalBlock).toContain("item.groupId === groupId ? { ...item, groupId: null } : item");

    expect(app).toContain("globalPhrasePatterns={globalPhrasePatterns}");
    expect(app).toContain("globalPartTemplates={globalPartTemplates}");
    expect(app).toContain("onCreatePhrasePattern={createGlobalPhrasePattern}");
    expect(app).toContain("onCreatePartTemplate={createGlobalPartTemplate}");
    expect(submenu).toContain("globalPartTemplates={globalPartTemplates}");
    expect(learning).toContain("partTemplates={globalPartTemplates}");
    expect(fullScreen).toContain("globalPartTemplates={globalPartTemplates}");
    expect(fullScreen).toContain("buildGlobalPhraseWordMap(ayatWords, globalPhrasePatterns, normalizeAr)");
  });

  it("identifie les mots par forme normalisée, voyelles exactes, racine, préfixe, suffixe, sous-chaîne et traduction", () => {
    const getRoot = (w) => {
      const n = norm(w);
      return n.startsWith("ال") ? n.slice(2) : n;
    };

    expect(matchesGlobalWordRule({ matchType: "normalized", pattern: "بسم" }, { word: "بِسْمِ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "exact", pattern: "بِسْمِ" }, { word: "بِسْمِ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "exact", pattern: "بِسْمَ" }, { word: "بِسْمِ", normalizeWord: norm, getRoot })).toBe(false);
    expect(matchesGlobalWordRule({ matchType: "root", pattern: "رحمن" }, { word: "الرَّحْمَٰنِ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "prefix", pattern: "ال" }, { word: "الْعَالَمِينَ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "suffix", pattern: "ين" }, { word: "الْعَالَمِينَ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "contains", pattern: "عالم" }, { word: "الْعَالَمِينَ", normalizeWord: norm, getRoot })).toBe(true);
    expect(matchesGlobalWordRule({ matchType: "translation", pattern: "miséricordieux" }, { word: "الرَّحِيمِ", wbwWord: "Le Très Miséricordieux", normalizeWord: norm, getRoot })).toBe(true);
  });

  it("résout les styles par priorité (mot direct > règle spécifique > expression) et applique les options visuelles/masquage", () => {
    const resolvedFromRule = resolveGlobalWordStyle({
      word: "الْعَالَمِينَ",
      globalWordColors: {},
      globalWordStyles: {},
      globalWordRules: [
        { id: "r-contains", matchType: "contains", pattern: "عالم", color: "#5bc8f5", underline: "dotted" },
        { id: "r-prefix", matchType: "prefix", pattern: "ال", color: "#6fcf9a", border: "pill", bold: true, hideMode: "blur", icon: "★" },
      ],
      normalizeWord: norm,
      getRoot: norm,
    });
    expect(resolvedFromRule.ruleId).toBe("r-prefix");
    expect(resolvedFromRule.icon).toBe("★");

    const visualBlur = buildGlobalWordVisualStyle(resolvedFromRule, { isRevealed: false });
    expect(visualBlur.filter).toBe("blur(5px)");
    expect(visualBlur.borderRadius).toBe(999);
    expect(visualBlur.fontWeight).toBe(700);
    expect(visualBlur.isBlurred).toBe(true);

    const visualRevealed = buildGlobalWordVisualStyle(resolvedFromRule, { isRevealed: true });
    expect(visualRevealed.filter).toBeUndefined();
    expect(visualRevealed.isBlurred).toBe(false);

    const maskedStyle = normalizeWordStyle({ color: "#ffd166", bgMode: "solid", underline: "wavy", hideMode: "mask", scale: "lg" });
    const visualMasked = buildGlobalWordVisualStyle({ color: "#ffd166", style: maskedStyle });
    expect(visualMasked.isMasked).toBe(true);
    expect(visualMasked.textDecoration).toBe("underline wavy #ffd166");
    expect(visualMasked.fontSize).toBe("1.12em");
    expect(visualMasked.background).toBe("#ffd16644");

    const app = source("../src/App.jsx");
    expect(app).toContain('safeGetItem("quran_global_word_styles", {})');
    expect(app).toContain('safeSetItem("quran_global_word_styles", globalWordStyles)');
    expect(app).toContain('safeGetItem("quran_global_word_rules", [])');
    expect(app).toContain('safeSetItem("quran_global_word_rules", globalWordRules)');
    expect(app).toContain("setGlobalWordRules(current =>");
    expect(app).toContain("setGlobalWordStyles(current =>");
  });

  it("met en avant les mots ayant la même racine dans un verset, une page ou un hizb", () => {
    const simpleRoot = (w) => {
      const n = norm(w);
      return n.startsWith("ال") && n.length > 3 ? n.slice(2) : n;
    };
    const ayats = [
      { numberInSurah: 1, page: 1, hizbQuarter: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ فِي" },
      { numberInSurah: 2, page: 1, hizbQuarter: 1, text: "الْحَمْدُ لِلَّهِ رَبِّ الرَّحْمَٰنِ فِي" },
      { numberInSurah: 3, page: 2, hizbQuarter: 1, text: "الْعَلِيمُ الْحَكِيمُ" },
      { numberInSurah: 4, page: 2, hizbQuarter: 5, text: "الْعَلِيمُ وَالرَّحْمَٰنِ" },
    ];
    const hizbCross = [
      ayats[0],
      ayats[1],
      ayats[2],
      { numberInSurah: 1, surahNumber: 2, page: 2, hizbQuarter: 2, text: "الْحَكِيمُ الْعَلِيمُ" },
    ];

    expect(getAyatsForRootHighlightScope({ scope: "none", targetAyat: ayats[0], allAyats: ayats })).toEqual([]);
    expect(getAyatsForRootHighlightScope({ scope: "ayat", targetAyat: ayats[0], allAyats: ayats })).toEqual([ayats[0]]);
    expect(getAyatsForRootHighlightScope({ scope: "page", targetAyat: ayats[0], allAyats: ayats })).toHaveLength(2);
    expect(getAyatsForRootHighlightScope({ scope: "hizb", targetAyat: ayats[0], allAyats: ayats })).toHaveLength(3);
    expect(getAyatsForRootHighlightScope({ scope: "hizb", targetAyat: ayats[0], allAyats: ayats, hizbCrossAyats: hizbCross })).toHaveLength(4);

    // Stop word "في" is ignored unless explicitly focused
    const pageMap = computeRootHighlightMap(
      getAyatsForRootHighlightScope({ scope: "page", targetAyat: ayats[0], allAyats: ayats }),
      { getRoot: simpleRoot, normalizeWord: norm, scope: "page" }
    );
    expect(pageMap.has(simpleRoot("الرَّحْمَٰنِ"))).toBe(true);
    expect(pageMap.get(simpleRoot("الرَّحْمَٰنِ")).count).toBe(2);
    expect(pageMap.get(simpleRoot("الرَّحْمَٰنِ")).scopeLabel).toBe("page");
    expect(pageMap.has(simpleRoot("فِي"))).toBe(false);

    // Cross-surah hizb detects repeated root across verses
    const hizbMap = computeRootHighlightMap(
      getAyatsForRootHighlightScope({ scope: "hizb", targetAyat: ayats[0], allAyats: ayats, hizbCrossAyats: hizbCross }),
      { getRoot: simpleRoot, normalizeWord: norm, scope: "hizb" }
    );
    expect(hizbMap.get(simpleRoot("الْعَلِيمُ"))?.count).toBe(2);
    expect(hizbMap.get(simpleRoot("الْحَكِيمُ"))?.count).toBe(2);

    // Focused root works even for a single occurrence
    const focusedMap = computeRootHighlightMap([ayats[0]], { getRoot: simpleRoot, normalizeWord: norm, scope: "ayat", focusRoot: "الله" });
    expect(focusedMap.size).toBe(1);
    const rootInfo = resolveWordRootHighlight({ word: "اللَّهِ", rootMap: focusedMap, getRoot: simpleRoot });
    expect(rootInfo?.count).toBe(1);

    // Priority: direct color overrides shared-root highlight; otherwise shared-root highlight applies
    const fallbackStyled = resolveGlobalWordStyle({
      word: "اللَّهِ",
      globalWordColors: {},
      rootHighlight: rootInfo,
      normalizeWord: norm,
      getRoot: simpleRoot,
    });
    expect(fallbackStyled.source).toBe("root-scope");
    expect(fallbackStyled.sharedRoot).toBe(simpleRoot("اللَّهِ"));
    expect(fallbackStyled.style.underline).toBe("dashed");

    const directStyled = resolveGlobalWordStyle({
      word: "اللَّهِ",
      globalWordColors: { [norm("اللَّهِ")]: "#ff7eb3" },
      rootHighlight: rootInfo,
      normalizeWord: norm,
      getRoot: simpleRoot,
    });
    expect(directStyled.source).toBe("word");
    expect(directStyled.color).toBe("#ff7eb3");

    const app = source("../src/App.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");
    expect(app).toContain('safeGetItem("quran_root_highlight_scope", "none")');
    expect(app).toContain('safeSetItem("quran_root_highlight_scope", rootHighlightScope)');
    expect(app).toContain("const rootHighlightScopeCache = useMemo(");
    expect(app).not.toContain("data-testid={`inline-root-highlight-scope-${ayat.numberInSurah}`}");
    expect(app).not.toContain("sur l’ayat</span>");
    expect(app).toContain("data-shared-root={resolvedStyle?.sharedRoot || undefined}");
    expect(fullScreen).toContain('data-testid="fullscreen-root-highlight-scope"');
    expect(fullScreen).toContain("data-shared-root={resolvedStyle?.sharedRoot || undefined}");
  });

  it("synchronise et restaure avec le cloud les états durables de l'application, du plein écran et du lecteur de parties", () => {
    const app = source("../src/App.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");
    const partAudioPlayer = source("../src/components/audio/PartAudioPlayer.jsx");
    const apprentissageMode = source("../src/components/modes/ApprentissageMode.jsx");

    expect(app).toContain("const lastGlobalPrefsSnapshotRef = useRef(null);");
    expect(app).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');
    expect(app).toContain('window.addEventListener("quran:preferences-restored", restoreGlobalPreferences)');
    expect(app).toContain('setGlobalWordColors(nextColors)');
    expect(app).toContain('setGlobalWordStyles(nextStyles)');
    expect(app).toContain('setGlobalWordRules(nextRules)');
    expect(app).toContain('setRootHighlightScope(nextScope)');
    expect(app).toContain('setGlobalPhrasePatterns(nextPhrases)');
    expect(app).toContain('setGlobalPartTemplates(nextTemplates)');
    expect(app).toContain('setGlobalPartGroups(nextGroups)');
    expect(app).toContain('setDisableAyatAutoScroll(nextDisableAutoScroll)');
    expect(app).toContain('setShowInlineGroupControls(nextShowInlineGroupControls)');

    expect(fullScreen).toContain('window.addEventListener("quran:preferences-restored", restoreFontSize)');
    expect(fullScreen).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');

    expect(partAudioPlayer).toContain('window.addEventListener("quran:preferences-restored", restoreChainMode)');
    expect(partAudioPlayer).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');

    expect(apprentissageMode).toContain('window.addEventListener("quran:preferences-restored", restoreChainMode)');
    expect(apprentissageMode).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');

    expect(app).toContain("rootHighlightScope={rootHighlightScope}");
    expect(app).toContain("onRootHighlightScopeChange={(nextScope) => {");
    expect(app).toContain("selectedHighlightRoot={selectedHighlightRoot}");
    expect(app).toContain("onSelectedHighlightRootChange={setSelectedHighlightRoot}");
    expect(app).toContain("rootInfoTabOpen={rootInfoTabOpen}");
    expect(app).toContain('safeSetItem("quran_root_info_tab_open", rootInfoTabOpen)');
    expect(app).toContain("setRootInfoTabOpen(nextRootInfoTabOpen)");

    const infoSummary = buildRootInfoEntries(
      [
        { numberInSurah: 1, surahNumber: 1, page: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
        { numberInSurah: 3, surahNumber: 1, page: 1, text: "الرَّحْمَٰنِ الرَّحِيمِ" },
      ],
      {
        getRoot: (w) => {
          const n = String(w || "").replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").trim();
          if (n.includes("رحم") || n.includes("رحيم")) return "رحم";
          if (n === "الله" || n === "لله") return "الله";
          return n;
        },
        getMeaning: (root) => (root === "رحم" ? "Miséricorde" : ""),
        scope: "page",
      }
    );
    expect(infoSummary.repeatedRootsCount).toBe(1);
    expect(infoSummary.distinctRootsCount).toBe(3);
    expect(infoSummary.repeatedEntries[0]).toMatchObject({
      root: "رحم",
      count: 4,
      verseCount: 2,
      meaning: "Miséricorde",
      isHighlighted: true,
    });
    expect(infoSummary.repeatedEntries[0].forms.map((f) => f.count)).toEqual([2, 2]);
    expect(infoSummary.repeatedEntries[0].verses.map((v) => v.numberInSurah)).toEqual([1, 3]);
  });

  it("permet de sélectionner un modèle de partie à la création et de l'attribuer après création, avec écoute cloud-restored", () => {
    const app = source("../src/App.jsx");
    const submenu = source("../src/components/modes/Submenu.jsx");
    const apprentissage = source("../src/components/modes/ApprentissageMode.jsx");
    const partItem = source("../src/components/audio/PartItem.jsx");
    const createAudio = source("../src/components/audio/CreatePartFromAudio.jsx");

    // Helper persists templateId while preserving part-specific data
    const applied = applyPartTemplate(
      { id: "p-1", name: "Ancien", wordIndices: [0, 1], text: "بِسْمِ اللَّهِ", startMs: 10, endMs: 50, learned: true },
      { id: "tpl-9", name: "Introduction", color: "#5bc8f5", groupId: "grp-1" }
    );
    expect(applied).toMatchObject({
      id: "p-1",
      templateId: "tpl-9",
      name: "Introduction",
      color: "#5bc8f5",
      groupId: "grp-1",
      wordIndices: [0, 1],
      text: "بِسْمِ اللَّهِ",
      startMs: 10,
      endMs: 50,
      learned: true,
    });

    // App listens to quran:cloud-restored and cleans it up
    expect(app).toContain('window.addEventListener("quran:cloud-restored", restoreGlobalPreferences)');
    expect(app).toContain('window.removeEventListener("quran:cloud-restored", restoreGlobalPreferences)');

    // Inline word-by-word creation supports template selection and forwards to Submenu
    expect(app).toContain('const [partSelectTemplateId, setPartSelectTemplateId] = useState("")');
    expect(app).toContain('data-testid="inline-create-part-template-select"');
    expect(app).toContain("applyPartTemplate(basePartObj, chosenTemplate)");
    expect(app).toContain("selectedPartTemplateId={partSelectTemplateId}");
    expect(app).toContain("onSelectedPartTemplateIdChange={setPartSelectTemplateId}");
    expect(submenu).toContain("selectedPartTemplateId={selectedPartTemplateId}");
    expect(submenu).toContain("onSelectedPartTemplateIdChange={onSelectedPartTemplateIdChange}");

    // Audio creation & post-creation header expose template selectors wrapped in UI Editor slot
    expect(createAudio).toContain('data-testid="cpa-template-select"');
    expect(createAudio).toContain('elementId="partTemplatePicker"');
    expect(createAudio).toContain("templateId: activeTemplateId || null");
    expect(apprentissage).toContain('data-testid="create-part-template-select"');
    expect(apprentissage).toContain("applyPartTemplate(basePart, chosenTemplate)");
    expect(partItem).toContain('data-testid="part-header-template-select"');
    expect(partItem).toContain('data-testid="part-header-clear-template"');
    expect(partItem).toContain('data-testid="part-template-badge"');
    expect(partItem).toContain('elementId="partTemplatePicker"');

    // Inline ayat view allows associating/dissociating a part template directly on an existing part
    expect(app).toContain("const [partTemplateAssignTarget, setPartTemplateAssignTarget] = useState(null);");
    expect(app).toContain('if (e.key === "Escape") setPartTemplateAssignTarget(null);');
    expect(app).toContain("partSelectAyat, partSelectStep, partSelectStart, partSelectGroupId, partSelectTemplateId, partTemplateAssignTarget,");
    expect(app).toContain("const partTemplateCatalog = new Map(");
    expect(app).toContain("data-testid={`inline-template-assign-banner-${ayat.numberInSurah}`}");
    expect(app).toContain("data-testid={`inline-assign-template-select-${ayat.numberInSurah}`}");
    expect(app).toContain("data-testid={`inline-stop-template-assign-${ayat.numberInSurah}`}");
    expect(app).toContain("data-testid={`inline-part-template-badge-${part.id}`}");
    expect(app).toContain("const showInlineTemplateBadge = Boolean(assignedTemplate && !isEditingThisPartsGroup && part && uiElementsVisibility.partTemplatePicker !== false);");
    const partRenderBlock = app.slice(
      app.indexOf("const renderAyatPartSegment = (seg, si) => {"),
      app.indexOf("return (\n                            <div className=\"ayat-arabic\">")
    );
    const badgeIdx = partRenderBlock.indexOf("inline-part-template-badge-${part.id}");
    const wordsIdx = partRenderBlock.indexOf("{seg.words.map(");
    expect(badgeIdx).toBeGreaterThan(-1);
    expect(wordsIdx).toBeGreaterThan(badgeIdx);
    expect(partRenderBlock).toContain('flexDirection: showInlineTemplateBadge ? "column" : undefined');
    expect(partRenderBlock).toContain('dir="ltr"');
    expect(partRenderBlock).toContain('justifyContent: "flex-start"');
    expect(app).toContain("applyPartTemplate(p, activeAssignTemplateObj)");
    expect(app).toContain("uiElementsVisibility.partTemplatePicker !== false");
  });

  it("calcule les occurrences (sourate et versets) des mots enregistrés et câble la modal dans App.jsx", () => {
    const app = source("../src/App.jsx");
    const modal = source("../src/components/common/GlobalWordColorsModal.jsx");

    const wordAllah = "الله";
    const wordMercy = "الرحيم";
    const wordMissing = "ملك";
    const result = computeSavedWordOccurrences({
      words: [wordAllah, wordMercy, wordMissing],
      surahs: [
        { number: 1, englishName: "Al-Fatihah", name: "الفاتحة" },
        { number: 112, englishName: "Al-Ikhlas", name: "الإخلاص" },
      ],
      ayatsBySurah: new Map([
        [1, [
          { numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
          // Duplicate 1:1 entry must not be double-counted
          { numberInSurah: 1, words: ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"] },
          { numberInSurah: 3, text: "الرَّحْمَٰنِ الرَّحِيمِ" },
        ]],
        [112, [
          { num: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ" },
          { num: 2, text: "اللَّهُ اللَّهُ الصَّمَدُ" },
        ]],
      ]),
    });

    expect(result.scannedSurahNums).toEqual([1, 112]);
    expect(result.byWord.get(wordAllah)).toEqual({
      totalOccurrences: 4,
      totalVerses: 3,
      surahs: [
        { surahNum: 1, surahName: "Al-Fatihah", surahNameAr: "الفاتحة", ayats: [{ ayatNum: 1, count: 1 }] },
        { surahNum: 112, surahName: "Al-Ikhlas", surahNameAr: "الإخلاص", ayats: [{ ayatNum: 1, count: 1 }, { ayatNum: 2, count: 2 }] },
      ],
    });
    expect(result.byWord.get(wordMercy)?.totalOccurrences).toBe(2);
    expect(result.byWord.get(wordMissing)).toEqual({ totalOccurrences: 0, totalVerses: 0, surahs: [] });

    expect(app).toContain("loadSurahText={fetchSurahSimple}");
    expect(app).toContain('showSavedWordOccurrences={isElementVisible(uiElementsVisibility, "savedWordOccurrences")}');
    expect(app).toContain('showVerseGroups={isElementVisible(uiElementsVisibility, "verseGroupsPanel")}');
    expect(app).toContain("verseGroups={collections}");
    expect(app).toContain("onToggleAyatInVerseGroup={toggleAyatInCollection}");
    expect(app).toContain("collectionsActions.updateCollection({ id, ...changes })");
    expect(modal).toContain("computeSavedWordOccurrences");
    expect(modal).toContain('data-testid="modal-verse-groups-section"');
  });

  it("rend les 5 barres de contrôles (dont Ancienneté et Style des versets) toggleables depuis un menu compact ancré à droite", () => {
    const app = source("../src/App.jsx");
    const surahHeader = source("../src/components/common/SurahHeader.jsx");
    const css = source("../src/components/common/app.css");

    const actionsSlotIdx = app.indexOf('elementId="headerActions"');
    const actionsDivIdx = app.indexOf('<div className="header-actions">');
    const toggleSlotIdx = app.indexOf('elementId="headerBarsToggle"');
    const toggleIdx = app.indexOf('data-testid="header-bars-toggle"');
    const headerCloseIdx = app.indexOf('</header>', actionsDivIdx);

    expect(actionsSlotIdx).toBeGreaterThan(-1);
    expect(actionsDivIdx).toBeGreaterThan(actionsSlotIdx);
    // Anchored at the far right edge of <header>, outside .header-actions so its position stays stable
    expect(toggleSlotIdx).toBeGreaterThan(actionsDivIdx);
    expect(toggleIdx).toBeGreaterThan(toggleSlotIdx);
    expect(headerCloseIdx).toBeGreaterThan(toggleIdx);

    expect(app).toContain('data-testid="header-bars-menu-btn"');
    expect(app).toContain('data-testid="header-bars-menu"');
    expect(app).toContain('data-testid="header-bars-show-all"');
    expect(app).toContain('data-testid="header-bars-hide-all"');
    expect(app).toContain('testId: "header-bar-toggle-actions"');
    expect(app).toContain('testId: "header-bar-toggle-surah"');
    expect(app).toContain('testId: "header-bar-toggle-controls"');
    expect(app).toContain('testId: "header-bar-toggle-recency"');
    expect(app).toContain('testId: "header-bar-toggle-presentation"');
    expect(app).toContain('uiActions.toggleUiElementVisibility("headerActions")');
    expect(app).toContain('uiActions.toggleUiElementVisibility("surahHeaderCard")');
    expect(app).toContain('uiActions.toggleUiElementVisibility("surahActionsBar")');
    expect(app).toContain('uiActions.toggleUiElementVisibility("versePresentationPicker")');
    expect(app).toContain('isElementVisible(uiElementsVisibility, "studyRecencyBar") && showStudyRecency');
    expect(app).toContain('dispatch(uiActions.setShowStudyRecency(true))');
    expect(app).toContain('if (e.key === "Escape") setShowHeaderBarsMenu(false);');
    expect(app).toContain('activePage === "quran"');

    expect(surahHeader).toContain('elementId="surahHeaderCard"');
    expect(surahHeader).toContain('elementId="surahActionsBar"');
    expect(app).toContain('elementId="studyRecencyBar"');
    expect(css).toContain(".header-bars-trigger{");
    expect(css).toContain(".header-bars-popover{");
    expect(css).toContain(".header-bars-switch{");
    expect(css).toContain(".app.is-ui-edit-mode .header-actions");
    expect(css).toContain(".m-surah-header-container:empty");
    expect(css).toContain(".ayat-scroll.is-virtualized{contain:layout style paint;}");
    expect(css).not.toContain(".ayat-scroll.is-virtualized{contain:strict;}");
    expect(css).toMatch(/\.study-recency-legend-bar\{[^}]*flex-shrink:0;/);
    expect(css).toMatch(/\.vp-live-bar\s*\{[^}]*flex-shrink:\s*0;/);
    expect(app).toContain("virtualListOffsetMeasuredRef.current = false;");
    expect(app).toContain("updateAyatVirtualWindow(scrollEl, true);");
  });

  it("applique les modes de présentation sur .ayat-scroll avec barre en direct juste au-dessus sans casser les fonctionnalités des versets", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain('import { VersePresentationPicker } from "./components/common/VersePresentationPicker.jsx";');
    const pickerIdx = app.indexOf("<VersePresentationPicker />");
    const ayatScrollIdx = app.indexOf("ref={ayatScrollRef}", pickerIdx);
    expect(pickerIdx).toBeGreaterThan(-1);
    expect(ayatScrollIdx).toBeGreaterThan(pickerIdx);
    expect(ayatScrollIdx - pickerIdx).toBeLessThan(260);
    expect(app).toContain("resolveVersePresentation(versePresentationMode, versePresentationOverrides)");
    expect(app).toContain("buildVersePresentationStyle(resolvedVersePresentation)");
    expect(app).toContain("data-verse-presentation={resolvedVersePresentation.id}");
    expect(app).toContain("data-vp-border={resolvedVersePresentation.borderStyle}");
    expect(app).toContain("data-vp-num-shape={resolvedVersePresentation.numberShape}");
    expect(app).toContain("data-vp-selection={resolvedVersePresentation.selectionThemeId}");
    expect(app).toContain('style={{ overflowAnchor: "none", ...versePresentationStyle }}');
    expect(app).toContain("resolvedVersePresentation.lineHeight");
    expect(app).toContain("resolvedVersePresentation.verseGap");
    // Selection highlight tracks the clicked/open verse and never falls back to verse 1 (mainAyatIdx = 0) on deselect
    expect(app).toContain("const hasOpenAyat = openAyatNum != null || openCrossAyatKey != null;");
    expect(app).toContain("const isCurrent = !isOtherSurah && !crossPlayingAyat && playingAyatNum != null && playingAyatNum === ayat.numberInSurah && !isPlaying && !hasOpenAyat;");
    expect(app).not.toContain("ayats[mainAyatIdx]?.numberInSurah === ayat.numberInSurah && !isPlaying && !hasOpenAyat");
    expect(app).toContain('${isOpen ? " active selected" : ""}');
    expect(app).toContain('data-ayat-selected={isOpen ? "true" : "false"}');
    expect(app).toContain("inLoop && !isPlaying && !isSelecting && !isOpen");
    expect(app).toContain("setOpenCrossAyatKey(ayatCompositeKey);\n                                  setOpenAyatNum(null);");
    expect(app).toContain("setOpenAyatNum(ayat.numberInSurah);\n                                  setOpenCrossAyatKey(null);");
    // Interactive features inside ayat rows remain intact
    expect(app).toContain('data-testid={`ayat-group-${group.id}`}');
    expect(app).toContain('data-testid={`inline-create-part-btn-${ayat.numberInSurah}`}');
    // Submenu stays wrapped in AnimatedSubmenu so closing animation plays cleanly
    expect(app).toContain("<AnimatedSubmenu isOpen={isOpen}>");
    expect(app).toContain("{isOpen ? (");
    // Inline word-by-word discovery toggle sits inside the main ayat toolbar with UI Editor slot
    expect(app).toContain('elementId="ayatInlineDiscoveryToggle"');
    expect(app).toContain("data-testid={`inline-discovery-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain("<InlineWordDiscovery");
    expect(app).toContain("wordDecorations={discoveryWordDecorations}");
    expect(app).toContain("showParts={showParts}");
    expect(app).toContain('elementId="ayatInlineReviseToggle"');
    expect(app).toContain("data-testid={`inline-revise-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain('elementId="ayatInlineTajweedToggle"');
    expect(app).toContain("data-testid={`inline-tajweed-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain("const isAyatTajweedModeHere = Boolean(ld?.tajweedMode);");
    expect(app).toContain("tajweedMode: Boolean(tajweedMode || isAyatTajweedModeHere)");
    expect(app).toContain("tajweedMode: !d?.tajweedMode");
    const inlineTajweedBlock = app.slice(
      app.indexOf('data-testid={`inline-tajweed-toggle-${ayat.numberInSurah}`}'),
      app.indexOf("{selectedHighlightRoot && (")
    );
    expect(inlineTajweedBlock).not.toContain("dispatch(uiActions.toggleTajweedMode())");
    expect(inlineTajweedBlock).toContain("setLData(ayatSurahNum, ayat.numberInSurah");
    expect(app).toContain("effectiveTajweed.priority || (!isUnk && !isHl && !accentColor)");
    expect(app).toContain("effectiveTajweed.priority ? renderPriorityTajweedWord(w, wi) : w");
    expect(app).toContain("toggleWordInRevision(d, wi, ayatWords.length)");
    expect(app).toContain("closeDiscoveryForAyat(prev, ayatCompositeKey)");
  });

  it("conserve l'affichage des parties et groupes en mode révision, aide-mémoire, plein écran et lorsque les groupes locaux sont vides", () => {
    const app = source("../src/App.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    expect(app).toContain("const localPartGroupsForAyat = Array.isArray(ld.partGroups) ? ld.partGroups.filter(g => g && g.id) : [];");
    expect(app).toContain("const hasPartsOrLocalGroupsInline = showParts && (Object.keys(wordPartMap).length > 0 || localPartGroupsForAyat.length > 0);");
    expect(app).toContain("const hasInteractiveClickMode = !isSelecting && (isReviseModeHere || aideMemoireClickMode !== null);");
    expect(app).toContain("if (showWordButtons && (isSelecting || !hasPartsOrLocalGroupsInline))");
    expect(app).toContain("const emptyInlineGroups = showParts ?");
    expect(app).toContain("emptyInlineGroups.map(group => renderInlineGroupCard(");
    expect(app).toContain("if (hasInteractiveClickMode && !isGroupTarget && !isTemplateAssignTarget)");

    expect(fullScreen).toContain("const hasPartsInline = showParts && Object.keys(wordPartMap).length > 0;");
    expect(fullScreen).toContain("const hasInteractiveAideMemoire = !isSelecting && (aideMemoireClickMode === 'highlight' || aideMemoireClickMode === 'unknown');");
    expect(fullScreen).toContain("if (showWordButtons && (isSelecting || !hasPartsInline))");
    expect(fullScreen).toContain("if (hasInteractiveAideMemoire && !partGroupSelectionId)");
  });

  it("place l'Ayat en haut de la zone visible à l'ouverture de son menu des sous-modes", () => {
    const app = source("../src/App.jsx");

    const selectionEffectStart = app.indexOf("// Smoothly scroll to the newly selected ayat only after its open/close animation settles.");
    const selectionEffectEnd = app.indexOf("}, [openAyatNum, openCrossAyatKey, submenuAnimationEnabled, disableAyatAutoScroll", selectionEffectStart);
    expect(selectionEffectStart).toBeGreaterThan(-1);
    expect(selectionEffectEnd).toBeGreaterThan(selectionEffectStart);

    const selectionEffectBlock = app.slice(selectionEffectStart, selectionEffectEnd);
    expect(selectionEffectBlock).toContain("getSubmenuAnimationDelayMs(submenuAnimationEnabled)");
    expect(selectionEffectBlock).toContain("behavior: getPostAnimationScrollBehavior()");
    expect(selectionEffectBlock).toContain('block: "start"');
    expect(selectionEffectBlock).not.toContain('block: "center"');

    const jumpStart = app.indexOf("const jumpToAyatNumber =");
    const jumpEnd = app.indexOf("const handleAyatTouchStart =", jumpStart);
    expect(jumpStart).toBeGreaterThan(-1);
    expect(jumpEnd).toBeGreaterThan(jumpStart);
    const jumpBlock = app.slice(jumpStart, jumpEnd);
    expect(jumpBlock).toContain('block: "start"');
    expect(jumpBlock).not.toContain('block: "center"');

    const exitFsStart = app.indexOf("const handleExitToNormalMode = () => {");
    const exitFsEnd = app.indexOf("<Suspense fallback={null}><AyatFullScreenModal", exitFsStart);
    const exitFsBlock = app.slice(exitFsStart, exitFsEnd);
    expect(exitFsBlock).toContain("block: 'start'");
  });

  it("empêche les effets URL et de virtualisation de provoquer un saut sans animation lors de l'ouverture du sous-menu", () => {
    const app = source("../src/App.jsx");

    expect(app).toContain("const selectionDrivenRouteRef = useRef(null);");
    expect(app).toContain("const selectionSmoothScrollUntilRef = useRef(0);");

    const urlSyncStart = app.indexOf("// ── Sync URL → Redux (Surah / Ayat) ──");
    const urlSyncEnd = app.indexOf("parsedRoute.view, lastAyatBySurah, fullScreenSelectedAyat,", urlSyncStart);
    const urlSyncBlock = app.slice(urlSyncStart, urlSyncEnd);
    expect(urlSyncBlock).toContain("selectionDrivenRouteRef.current = null;");
    expect(urlSyncBlock).toContain("if (targetAyat != null && !isSelectionDrivenRoute)");

    const virtualRouteStart = app.indexOf("if (lastVirtualRouteScrollRef.current === routeSignature) return;");
    const virtualRouteEnd = app.indexOf("anchor.scrollIntoView({ behavior: \"auto\", block: \"start\" });", virtualRouteStart);
    const virtualRouteBlock = app.slice(virtualRouteStart, virtualRouteEnd);
    expect(virtualRouteBlock).toContain("if (isSelectionDrivenRoute) return;");
    expect(virtualRouteBlock).toContain("if (!ayatRefs.current[targetAyatNum]?.nodeType)");

    const resizeStart = app.indexOf("const observer = new ResizeObserver(entries => {");
    const resizeEnd = app.indexOf("virtualResizeObserverRef.current = observer;", resizeStart);
    const resizeBlock = app.slice(resizeStart, resizeEnd);
    expect(resizeBlock).toContain("Date.now() >= selectionSmoothScrollUntilRef.current");
    expect(resizeBlock).toContain("selectionSmoothScrollUntilRef.current - Date.now()");
    expect(resizeBlock).toContain("(listOffset + layout.offsets[index]) <= scrollTop + 120");
    expect(resizeBlock).toContain("rowRect.top < viewportTop && rowRect.bottom <= viewportTop + 48");
    expect(resizeBlock).toContain("container.scrollTop = Math.max(0, container.scrollTop + scrollAdjustment);");

    const clickStart = app.indexOf("const openSubmenuNow = () => {");
    const clickEnd = app.indexOf("const ayatLeftColMarker =", clickStart) > -1
      ? app.indexOf("const ayatLeftColMarker =", clickStart)
      : app.indexOf('<div className="ayat-left-col"', clickStart);
    const clickBlock = app.slice(clickStart, clickEnd);
    expect(clickBlock).toContain("selectionDrivenRouteRef.current = {");
    expect(clickBlock).toContain("surahNum: ayatSurahNum");
    expect(clickBlock).toContain("openSubmenuNow();");
    expect(clickBlock).not.toContain("smoothScrollElementToContainerTop(");
    expect(clickBlock).not.toContain("onComplete: openSubmenuNow");

    const deferredSelectionScroll = app.indexOf("pendingSelectionScrollRef.current = {", clickStart);
    const openSubmenuCall = app.indexOf("openSubmenuNow();", deferredSelectionScroll);
    expect(deferredSelectionScroll).toBeGreaterThan(clickStart);
    expect(openSubmenuCall).toBeGreaterThan(deferredSelectionScroll);
    expect(app).toContain("const delayMs = getSubmenuAnimationDelayMs(submenuAnimationEnabled);");
    expect(app).toContain("Smoothly scroll to the newly selected ayat only after its open/close animation settles.");
    expect(app).toContain("selectionScrollTimerRef.current = setTimeout(() => {");

    const jumpStart = app.indexOf("const jumpToAyatNumber =");
    const jumpEnd = app.indexOf("const handleAyatTouchStart =", jumpStart);
    const jumpBlock = app.slice(jumpStart, jumpEnd);
    expect(jumpBlock).toContain("openTarget();\n      selectionScrollCancelRef.current = smoothScrollElementToContainerTop(");
    expect(jumpBlock).not.toContain("onComplete: openTarget");
    expect(jumpBlock).toContain("durationMinMs: submenuAnimationEnabled ? SUBMENU_OPEN_DURATION_MS : 200");

    expect(app).toContain("smoothScrollElementToContainerTop(");
    expect(app).toContain("onWheel={cancelSelectionScrollAnimation}");
    expect(app).toContain("const handleAyatTouchStart = useCallback((e) => {\n    cancelSelectionScrollAnimation();");
  });

  it("permet de masquer définitivement les messages d'aide de découpage et de sélection via Ne plus afficher", () => {
    const app = source("../src/App.jsx");

    expect(app).toContain("safeGetItem(QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints, {})");
    expect(app).toContain("safeSetItem(QURAN_PREFERENCE_STORAGE_KEYS[DISMISSED_INLINE_HINTS_PREFERENCE], dismissedInlineHints)");
    expect(app).toContain("feedback.dismissKey && dismissedInlineHintsRef.current?.[feedback.dismissKey]");
    expect(app).toContain("const dismissInlineHint = useCallback((dismissKey, ayatKey) => {");
    expect(app).toContain('data-testid={`inline-group-dismiss-hint-${ayat.numberInSurah}`}');
    expect(app).toContain("inlineGroupFeedback.dismissKey && !inlineGroupFeedback.undoSnapshot");
    expect(app).toContain(">Ne plus afficher</button>");

    for (const key of [
      "part_split_active",
      "group_split_active",
      "local_group_created_split",
      "local_group_created_select",
      "group_selection_active",
      "group_add_mode_active",
      "template_assign_active",
      "word_color_mode_active",
      "part_created_continue",
    ]) {
      expect(app).toContain(`"${key}"`);
    }
  });

  it("réutilise les mêmes éléments texte DOM via InlineWordDiscovery entre lecture ouverte, découpage, découverte, révision et modes aide-mémoire", () => {
    const app = source("../src/App.jsx");
    const discovery = source("../src/components/common/InlineWordDiscovery.jsx");

    expect(app).toContain("let unifiedInlineMode = null;");
    expect(app).toContain('unifiedInlineMode = "discovery";');
    expect(app).toContain('unifiedInlineMode = "reading";');
    expect(app).toContain(': "decoupage";');
    expect(app).toContain("if (unifiedInlineMode) {");
    expect(app).toContain("mode={unifiedInlineMode}");
    expect(app).toContain("onWordAction={handleInlineWordClick}");
    expect(discovery).toContain('key={`word-${wi}`}');
    expect(discovery).toContain("data-ayat-word-index={wi}");
    expect(discovery).toContain("data-word-mode={mode}");
    expect(discovery).toContain('className="inline-discovery-word-ghost"');
  });

  it("reprend la couleur par défaut (ou du bloc) lorsqu'une partie sort d'un modèle ou que le modèle est supprimé", () => {
    const app = source("../src/App.jsx");
    const partItem = source("../src/components/audio/PartItem.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    const basePart = { id: "p-1", wordIndices: [0, 1], text: "بِسْمِ اللَّهِ" };
    const template = { id: "tpl-1", name: "Promesse", color: "#6fcf9a", groupId: null };
    const inTemplate = applyPartTemplate(basePart, template);
    expect(inTemplate.color).toBe("#6fcf9a");
    expect(resolveEffectivePartColor(inTemplate, { template })).toBe("#6fcf9a");

    // When detached from template, both templateId and template snapshot color are cleared
    const detached = clearPartTemplate(inTemplate);
    expect(detached.templateId).toBeNull();
    expect(detached.color).toBeNull();
    expect(resolveEffectivePartColor(detached)).toBeNull();
    expect(resolveEffectivePartColor(detached, { group: { id: "g-1", color: "#5bc8f5" } })).toBe("#5bc8f5");

    // When template was deleted externally (orphaned templateId), stale template color is ignored
    expect(resolveEffectivePartColor(inTemplate, { template: null })).toBeNull();
    expect(resolveEffectivePartColor(inTemplate, { template: null, group: { id: "g-1", color: "#5bc8f5" } })).toBe("#5bc8f5");

    // UI and global template deletion all clear/resolve template colors consistently
    expect(partItem).toContain("clearPartTemplate(p)");
    expect(app).toContain("clearPartTemplate(p)");
    expect(app).toContain("p?.templateId === templateId ? clearPartTemplate(p) : p");
    expect(app).toContain("resolveEffectivePartColor(partObj, { template: tplObj, group: groupObj })");
    expect(fullScreen).toContain("resolveEffectivePartColor(part, { template: assignedTemplate, group })");
    expect(fullScreen).toContain("resolveEffectivePartColor(partObj, { template: tplObj, group: groupObj })");
  });

  it("permet de supprimer une partie en inline (lecteur, découverte et plein écran) avec tombstone cloud, annulation et configuration UI Editor", () => {
    const app = source("../src/App.jsx");
    const discovery = source("../src/components/common/InlineWordDiscovery.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    const deletedAt = "2026-04-12T10:00:00.000Z";
    const entry = {
      learned: false,
      parts: [
        { id: "p-1", name: "Partie 1", wordIndices: [0, 1], groupId: "g-1" },
        { id: "p-2", name: "Partie 2", wordIndices: [2, 3], groupId: "g-1" },
      ],
      partGroups: [{ id: "g-1", name: "Bloc 1", color: "#5bc8f5" }],
    };
    const ts = { id: "1:1:p-1", deletedAt, deletedBy: "device-a", version: 1 };

    const afterDelete = removeLearningPartFromEntry(entry, "p-1", ts);
    expect(afterDelete.parts.map((p) => p.id)).toEqual(["p-2"]);
    expect(afterDelete.partGroups).toEqual(entry.partGroups);
    expect(afterDelete.partTombstones["p-1"]).toMatchObject({
      id: "p-1",
      deletedAt,
      deletedBy: "device-a",
      version: 1,
    });

    const afterUndo = restoreDeletedLearningPartToEntry(afterDelete, {
      part: entry.parts[0],
      prevParts: entry.parts,
      prevPartTombstones: null,
      deletedAt,
    });
    expect(afterUndo.parts.map((p) => p.id)).toEqual(["p-1", "p-2"]);
    const restoredPart = afterUndo.parts.find((p) => p.id === "p-1");
    expect(Date.parse(restoredPart.updatedAt)).toBeGreaterThan(Date.parse(deletedAt));
    expect(afterUndo.partTombstones?.["p-1"]).toBeUndefined();

    // App.jsx: bouton direct par partie, mode suppression par clic, tombstone + annulation + UI Editor
    expect(app).toContain("handleDeleteInlinePart");
    expect(app).toContain("TOMBSTONE_SCOPES.LEARN_PARTS");
    expect(app).toContain('data-testid={`inline-delete-part-btn-${part.id}`}');
    expect(app).toContain('data-testid={`inline-delete-part-mode-btn-${ayat.numberInSurah}`}');
    expect(app).toContain('elementId="ayatInlinePartDelete"');

    // InlineWordDiscovery & AyatFullScreenModal parity
    expect(discovery).toContain('data-testid={`inline-discovery-delete-part-btn-${seg.part.id}`}');
    expect(fullScreen).toContain('data-testid={`fs-delete-part-mode-btn-${currentAyatNum}`}');
    expect(fullScreen).toContain('data-testid={"fs-group-delete-part-btn-" + part.id}');
    expect(fullScreen).toContain('data-testid="fs-part-delete-undo"');
  });
});
