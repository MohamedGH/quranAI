import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  assignPartToGroup,
  getAyatSelectionKey,
  isPartGroupSelectionForAyat,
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
    expect(app).toContain('{(isOpen || isCreatingGroupHere) && showParts && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0)}');
    expect(app).toContain('{(isOpen || isCreatingGroupHere) && renderInlineGroupToolbar(false)}');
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
    expect(item).toContain("part.color || inheritedGroupColor || null");
    expect(app).toContain("const effectivePartColor = part?.color || group?.color");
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
    const clickHandler = app.slice(app.indexOf("const handleInlineWordClick"), app.indexOf("// Revise highlighting"));
    expect(clickHandler).not.toContain("setAideMemoireClickMode");
    expect(clickHandler).not.toContain("delete next[ayat.numberInSurah]");
    expect(app).not.toContain('data-testid={`inline-global-word-colors-btn-${ayat.numberInSurah}`}');
    expect(app).toContain('id="header-nav-global-colors-groups"');
    expect(app).toContain('data-testid="header-nav-global-colors-groups"');
    expect(app).toContain('data-testid={`inline-stop-word-color-mode-${ayat.numberInSurah}`}');
    expect(app).toContain('{aideMemoireClickMode === "wordColor" && renderInlineGroupToolbar(Object.keys(wordPartMap).length > 0)}');
    expect(app).toContain("<GlobalWordColorsModal");
    expect(app).toContain("onOpenGlobalWordColorsModal={(tab = \"colors\") => setGlobalWordColorsModalTarget({");
    expect(app).toContain("globalPartGroups={globalPartGroups}");
    expect(app).toContain("onCreateGroup={createGlobalPartGroup}");
    expect(app).toContain("onUpdateGroup={updateGlobalPartGroup}");
    expect(app).toContain("onDeleteGroup={deleteGlobalPartGroup}");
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
    const editBtnBlock = app.slice(
      app.indexOf("Direct Inline UI Edit Mode Toggle"),
      app.indexOf("Toggleable Coran 3D Quick Launcher")
    );
    expect(editBtnBlock).toContain('id="header-ui-edit-btn"');
    expect(editBtnBlock).not.toContain("EditableUiSlot");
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
