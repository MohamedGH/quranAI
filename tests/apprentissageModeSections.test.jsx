// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Provider } from "react-redux";
import { store } from "../src/store.js";
import { resolve } from "node:path";

vi.mock("../src/components/audio/CreatePartFromAudio.jsx", () => ({
  CreatePartFromAudio: ({ onCreatePart, partTemplates = [], selectedTemplateId = "", onSelectTemplate }) => (
    <div data-testid="mock-create-part-from-audio">
      {partTemplates.length > 0 && (
        <select
          data-testid="mock-cpa-template-select"
          value={selectedTemplateId}
          onChange={e => onSelectTemplate?.(e.target.value)}
        >
          <option value="">Sans modèle</option>
          {partTemplates.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      )}
      <button
        type="button"
        data-testid="mock-cpa-create-btn"
        onClick={() => onCreatePart({
          wordIndices: [0, 1],
          text: "بِسْمِ اللَّهِ",
          startMs: 100,
          endMs: 500,
          templateId: selectedTemplateId || null,
        })}
      >
        Créer via audio
      </button>
    </div>
  ),
}));
vi.mock("../src/components/audio/PartAudioPlayer.jsx", () => ({
  PartAudioPlayer: () => null,
}));
vi.mock("../src/components/modes/RecitationChecker.jsx", () => ({
  RecitationChecker: () => null,
}));
vi.mock("../src/components/debug/TranslationDebugModal.jsx", () => ({
  TranslationDebugModal: () => null,
}));
vi.mock("../src/components/common/EditableUiSlot.jsx", () => ({
  EditableUiSlot: ({ children }) => children,
}));
vi.mock("../src/components/modes/Submenu.jsx", async () => {
  const ReactModule = await import("react");
  return {
    Submenu: ({ onStartPartGroupSelection }) => ReactModule.createElement(
      "button",
      {
        type: "button",
        "data-testid": "mock-start-group-selection",
        onClick: () => onStartPartGroupSelection?.("group-1"),
      },
      "Ajouter au groupe"
    ),
  };
});
vi.mock("../src/components/common/TajweedColorPickerModal.jsx", () => ({ TajweedColorPickerModal: () => null }));
vi.mock("../src/components/audio/SilenceReviseControl.jsx", () => ({ SilenceReviseControl: () => null }));
vi.mock("../src/components/audio/TajweedAudioCoachControl.jsx", () => ({ TajweedAudioCoachControl: () => null }));
vi.mock("../src/components/audio/PlaybackSpeedControl.jsx", () => ({ PlaybackSpeedControl: () => null }));

import { ApprentissageMode } from "../src/components/modes/ApprentissageMode.jsx";
import { PartItem } from "../src/components/audio/PartItem.jsx";
import { AyatFullScreenModal } from "../src/components/common/AyatFullScreenModal.jsx";

const readSource = () => readFileSync(resolve(process.cwd(), "src/components/modes/ApprentissageMode.jsx"), "utf8");

afterEach(() => cleanup());

function GroupRenameHarness({ groups = [{ id: "group-1", name: "Bloc initial", color: "#5bc8f5" }], parts = [] } = {}) {
  const [data, setData] = useState({
    learned: false,
    readCount: 0,
    parts,
    partGroups: groups,
    wordsLearned: {},
    unknownWords: [],
    highlight: "",
  });
  const setLData = (_surahNum, _ayatNum, updater) => setData(current => updater(current));

  return (
    <>
      <output data-testid="persisted-learning-data">{JSON.stringify(data)}</output>
      <ApprentissageMode
        ayat={{ text: "بِسْمِ اللَّهِ", numberInSurah: 1 }}
        surahNum={1}
        ld={data}
        setLData={setLData}
        timestamps={null}
        audioUrl={null}
        isSelectingThisAyat={false}
        partSelectStep={null}
        onStartPartCreate={() => {}}
        onStartPartGroupSelection={() => {}}
        clickMode={null}
        setClickMode={() => {}}
        translationLang={null}
        ayatTranslation={null}
        wbwWords={null}
      />
    </>
  );
}

const initialPart = {
  id: "part-1",
  name: "Ancien nom",
  text: "بِسْمِ اللَّهِ",
  wordIndices: [0, 1],
  startMs: 120,
  endMs: 450,
  learned: true,
  groupId: "group-1",
  color: "#123456",
  translations: { fr: "Au nom de Dieu" },
  customTranslations: { fr: "Au nom de Dieu" },
  recitAttempts: [{ date: "2026-12-20T10:00:00.000Z", score: 80 }],
};

function PartRenameHarness({ partTemplates = [] } = {}) {
  const [data, setData] = useState({ parts: [initialPart] });
  return (
    <>
      <output data-testid="persisted-learning-data">{JSON.stringify(data)}</output>
      {data.parts[0] && (
        <PartItem
          part={data.parts[0]}
          surahNum={1}
          ayatNum={1}
          pi={0}
          allParts={data.parts}
          words={["بِسْمِ", "اللَّهِ"]}
          timestamps={null}
          audioUrl={null}
          update={updater => setData(current => updater(current))}
          translationLang={null}
          ayatTranslation={null}
          wbwWords={null}
          onOpenDebug={() => {}}
          chainMode="none"
          onSetChainMode={() => {}}
          groups={[{ id: "group-1", name: "Bloc initial" }, { id: "global-group-2", name: "Commun" }]}
          partTemplates={partTemplates}
        />
      )}
    </>
  );
}

const readSavedState = () => JSON.parse(screen.getByTestId("persisted-learning-data").textContent);


const fullscreenLearnData = {
  learned: false,
  readCount: 0,
  wordsLearned: {},
  unknownWords: [],
  highlight: "",
  partGroups: [{ id: "group-1", name: "Bloc test", color: "#5bc8f5" }],
  parts: [{
    id: "part-1",
    name: "Partie test",
    wordIndices: [0, 1],
    text: "بِسْمِ اللَّهِ",
    groupId: null,
    learned: false,
  }],
};

function FullscreenLearningHarness({ initialData = fullscreenLearnData, submenuMode = "apprentissage" }) {
  const [ld, setLd] = useState(initialData);
  const [targetGroupId, setTargetGroupId] = useState(null);
  const setLData = (_surahNum, _ayatNum, updater) => setLd(current => updater(current));
  return (
    <Provider store={store}>
      <output data-testid="fullscreen-learn-data">{JSON.stringify(ld)}</output>
      <AyatFullScreenModal
        isOpen
        onClose={() => {}}
        onExitToNormalMode={() => {}}
        ayat={{ text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ", numberInSurah: 1 }}
        selectedSurah={{ number: 1, numberOfAyahs: 7, englishName: "Al-Fatiha" }}
        ayats={[{ text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ", numberInSurah: 1 }]}
        translationLang="fr"
        translationText=""
        timestamps={null}
        isPlaying={false}
        onTogglePlay={() => {}}
        onSelectAyat={() => {}}
        ld={ld}
        setLData={setLData}
        showParts
        partSelectAyat={null}
        partSelectStep={null}
        partSelectStart={null}
        partGroupSelectionId={targetGroupId}
        aideMemoireClickMode={null}
        setAideMemoireClickMode={() => {}}
        onStartPartCreate={() => {}}
        onStartPartGroupSelection={setTargetGroupId}
        submenuMode={submenuMode}
        setSubmenuMode={() => {}}
        audioUrl=""
        translations={{}}
        wbwTranslations={{}}
        collections={[]}
        ayatInCollections={[]}
        onOpenCollModal={() => {}}
      />
    </Provider>
  );
}

const groupedFullscreenLearnData = {
  ...fullscreenLearnData,
  parts: fullscreenLearnData.parts.map(part => ({ ...part, groupId: "group-1" })),
};

describe("sections repliables indépendamment dans le mode Apprentissage", () => {
  it("affiche les blocs et leurs parties en plein écran même si le sous-menu est sur Lecture", () => {
    render(<FullscreenLearningHarness initialData={groupedFullscreenLearnData} submenuMode="lecture" />);
    expect(screen.getByTestId("fullscreen-part-groups")).toBeTruthy();
    expect(screen.getByTestId("fullscreen-part-group-group-1")).toBeTruthy();
    expect(screen.getByTestId("fullscreen-group-part-part-1")).toBeTruthy();
    expect(screen.getByText("Partie test")).toBeTruthy();
    expect(screen.getByText("بِسْمِ اللَّهِ")).toBeTruthy();
  });

  it("affiche aussi un bloc vide en plein écran lorsque le sous-menu est sur Lecture", () => {
    const emptyBlockData = {
      ...fullscreenLearnData,
      partGroups: [{ id: "group-empty", name: "Bloc sans partie", color: "#5bc8f5" }],
      parts: [],
    };
    render(<FullscreenLearningHarness initialData={emptyBlockData} submenuMode="lecture" />);
    expect(screen.getByTestId("fullscreen-part-group-group-empty")).toBeTruthy();
    expect(screen.getByText(/Bloc vide/)).toBeTruthy();
  });

  it("ajoute une partie à un groupe en sélectionnant directement son segment dans l'ayat plein écran", () => {
    render(<FullscreenLearningHarness />);
    fireEvent.click(screen.getByTestId("mock-start-group-selection"));
    fireEvent.click(screen.getByTestId("fullscreen-part-part-1"));
    const saved = JSON.parse(screen.getByTestId("fullscreen-learn-data").textContent);
    expect(saved.parts[0].groupId).toBe("group-1");
  });

  it("désactive DÉCOUPER lorsque chaque mot du verset appartient déjà à une partie", () => {
    render(<FullscreenLearningHarness initialData={{
      ...fullscreenLearnData,
      parts: [{ ...fullscreenLearnData.parts[0], wordIndices: [0, 1, 2] }],
    }} />);
    const button = screen.getByRole("button", { name: /DÉCOUPER/i });
    expect(button.disabled).toBe(true);
    expect(button.title).toBe("Tous les mots sont déjà découpés");
  });

  it("laisse DÉCOUPER actif s'il reste au moins un mot non affecté", () => {
    render(<FullscreenLearningHarness />);
    expect(screen.getByRole("button", { name: /DÉCOUPER/i }).disabled).toBe(false);
  });

  it("permet de supprimer une partie en plein écran (bloc ou clic direct) avec tombstone et annulation", () => {
    localStorage.removeItem("quran_sync_tombstones");
    render(<FullscreenLearningHarness initialData={groupedFullscreenLearnData} />);

    // Suppression directe depuis la carte du bloc
    fireEvent.click(screen.getByTestId("fs-group-delete-part-btn-part-1"));
    let saved = JSON.parse(screen.getByTestId("fullscreen-learn-data").textContent);
    expect(saved.parts).toEqual([]);
    expect(saved.partTombstones["part-1"]).toMatchObject({ id: "part-1", version: 1 });
    const tombstones = JSON.parse(localStorage.getItem("quran_sync_tombstones"));
    expect(tombstones.learnParts["1:1:part-1"]).toMatchObject({ id: "1:1:part-1", version: 1 });

    // Annulation via le bandeau feedback plein écran
    fireEvent.click(screen.getByTestId("fs-part-delete-undo"));
    saved = JSON.parse(screen.getByTestId("fullscreen-learn-data").textContent);
    expect(saved.parts).toHaveLength(1);
    expect(saved.parts[0].id).toBe("part-1");
    expect(saved.parts[0].updatedAt).toBeTruthy();

    // Suppression par clic direct sur le segment dans #fs-arabic-text via SUPPR. PARTIE
    fireEvent.click(screen.getByTestId("fs-delete-part-mode-btn-1"));
    fireEvent.click(screen.getByTestId("fullscreen-part-part-1"));
    saved = JSON.parse(screen.getByTestId("fullscreen-learn-data").textContent);
    expect(saved.parts).toEqual([]);
  });

  it("déplie et replie toutes les sections en une action sans supprimer leurs données", () => {
    render(<GroupRenameHarness />);
    fireEvent.click(screen.getByTestId("expand-all-learning-sections"));

    expect(screen.getByTestId("parts-content")).toBeTruthy();
    expect(screen.getByTestId("annotations-content")).toBeTruthy();
    expect(screen.getByTestId("main-ayat-content")).toBeTruthy();
    expect(screen.getByTestId("highlight-annotations-content")).toBeTruthy();
    expect(screen.getByTestId("unknown-words-content")).toBeTruthy();
    expect(screen.getByTestId("part-group-content-group-1")).toBeTruthy();

    fireEvent.click(screen.getByTestId("collapse-all-learning-sections"));
    expect(screen.queryByTestId("parts-content")).toBeNull();
    expect(screen.queryByTestId("annotations-content")).toBeNull();
    expect(screen.queryByTestId("main-ayat-content")).toBeNull();

    expect(readSavedState().partGroups).toEqual([
      { id: "group-1", name: "Bloc initial", color: "#5bc8f5" },
    ]);
  });

  it("garde chaque bloc indépendant et laisse ses commandes accessibles lorsqu'il est replié", () => {
    render(<GroupRenameHarness groups={[
      { id: "group-1", name: "Bloc un", color: "#5bc8f5" },
      { id: "group-2", name: "Bloc deux", color: "#c878ff" },
    ]} />);
    const firstToggle = screen.getByTestId("toggle-part-group-group-1");
    const secondToggle = screen.getByTestId("toggle-part-group-group-2");

    fireEvent.click(firstToggle);
    expect(screen.queryByTestId("part-group-content-group-1")).toBeNull();
    expect(screen.getByTestId("part-group-content-group-2")).toBeTruthy();
    expect(screen.getByTestId("toggle-part-group-group-1").getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("toggle-part-group-group-2").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("button", { name: /Ajouter une partie/i })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Renommer le bloc Bloc un" })).toBeTruthy();
  });

  it("permet de replier les sous-sections d'annotations séparément", () => {
    render(<GroupRenameHarness />);
    fireEvent.click(screen.getByTestId("expand-all-learning-sections"));

    fireEvent.click(screen.getByTestId("toggle-highlight-annotations"));
    expect(screen.queryByTestId("highlight-annotations-content")).toBeNull();
    expect(screen.getByTestId("unknown-words-content")).toBeTruthy();

    fireEvent.click(screen.getByTestId("toggle-unknown-words"));
    expect(screen.queryByTestId("unknown-words-content")).toBeNull();
    expect(screen.queryByTestId("highlight-annotations-content")).toBeNull();
  });

  it("affiche les compteurs de blocs et de parties dans les en-têtes", () => {
    render(<GroupRenameHarness />);
    expect(screen.getByTestId("learning-section-toolbar-details").textContent).toBe("1 bloc · 0 partie");
    expect(screen.getByTestId("part-group-count-group-1").textContent).toContain("0 partie");
  });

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

  it("renomme réellement un groupe depuis l'interface et enregistre le nom dans les données", () => {
    render(<GroupRenameHarness />);

    fireEvent.click(screen.getByTestId("edit-part-group-name"));
    const input = screen.getByTestId("edit-part-group-name-input");
    fireEvent.change(input, { target: { value: "  Bloc de révision  " } });
    fireEvent.click(screen.getByTestId("save-part-group-name"));

    expect(readSavedState().partGroups).toEqual([
      { id: "group-1", name: "Bloc de révision", color: "#5bc8f5" },
    ]);
    expect(screen.getByRole("button", { name: "Renommer le bloc Bloc de révision" })).toBeTruthy();
  });

  it("n'affiche plus les contrôles de couleur dans le mode Apprentissage ni sur les parties", () => {
    render(<GroupRenameHarness />);
    expect(screen.queryByTestId("global-word-color")).toBeNull();
    expect(screen.queryByTestId("toggle-global-word-colors-manager")).toBeNull();
    expect(screen.queryByTestId("toggle-global-word-color-mode")).toBeNull();
    expect(screen.queryByTestId("part-group-color-input-group-1")).toBeNull();
    expect(screen.queryByLabelText(/Couleur/i)).toBeNull();
    render(<PartRenameHarness />);
    expect(screen.queryByLabelText("Couleur de la partie 1")).toBeNull();
  });

  it("refuse un nom de groupe vide et permet d'annuler le renommage", () => {
    render(<GroupRenameHarness />);

    fireEvent.click(screen.getByTestId("edit-part-group-name"));
    fireEvent.change(screen.getByTestId("edit-part-group-name-input"), { target: { value: "   " } });
    fireEvent.click(screen.getByTestId("save-part-group-name"));

    expect(readSavedState().partGroups[0].name).toBe("Bloc initial");
    expect(screen.getByTestId("edit-part-group-name-input")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Annuler le renommage du bloc" }));
    expect(readSavedState().partGroups[0].name).toBe("Bloc initial");
    expect(screen.queryByTestId("edit-part-group-name-input")).toBeNull();
  });

  it("renomme réellement une partie et conserve ses mots, timestamps, couleur, groupe et progression", () => {
    render(<PartRenameHarness />);

    fireEvent.click(screen.getByTestId("edit-part-name"));
    fireEvent.change(screen.getByTestId("part-name-input"), { target: { value: "  Partie de révision  " } });
    fireEvent.keyDown(screen.getByTestId("part-name-input"), { key: "Enter" });

    const savedPart = readSavedState().parts[0];
    expect(savedPart).toMatchObject({
      id: "part-1",
      name: "Partie de révision",
      text: "بِسْمِ اللَّهِ",
      wordIndices: [0, 1],
      startMs: 120,
      endMs: 450,
      learned: true,
      groupId: "group-1",
      color: "#123456",
      translations: { fr: "Au nom de Dieu" },
      customTranslations: { fr: "Au nom de Dieu" },
      recitAttempts: [{ date: "2026-12-20T10:00:00.000Z", score: 80 }],
    });
    expect(screen.getByText("Partie de révision · 2 MOTS")).toBeTruthy();
  });

  it("applique un modèle de partie commun depuis l'éditeur de nom sans écraser les données propres à l'ayat", () => {
    render(
      <PartRenameHarness
        partTemplates={[{ id: "tpl-1", name: "Basmala", color: "#6fcf9a", groupId: "global-group-2" }]}
      />
    );

    fireEvent.click(screen.getByTestId("edit-part-name"));
    fireEvent.change(screen.getByTestId("part-template-select"), { target: { value: "tpl-1" } });

    const savedPart = readSavedState().parts[0];
    expect(savedPart).toMatchObject({
      id: "part-1",
      templateId: "tpl-1",
      name: "Basmala",
      color: "#6fcf9a",
      groupId: "global-group-2",
      text: "بِسْمِ اللَّهِ",
      wordIndices: [0, 1],
      startMs: 120,
      endMs: 450,
      learned: true,
      translations: { fr: "Au nom de Dieu" },
      customTranslations: { fr: "Au nom de Dieu" },
      recitAttempts: [{ date: "2026-12-20T10:00:00.000Z", score: 80 }],
    });
    expect(screen.getByText("Basmala · 2 MOTS")).toBeTruthy();
  });

  it("attribue et retire directement un modèle de partie depuis l'en-tête après création sans perdre les données de l'ayat", () => {
    render(
      <PartRenameHarness
        partTemplates={[
          { id: "tpl-1", name: "Basmala", color: "#6fcf9a", groupId: "global-group-2" },
          { id: "tpl-2", name: "Ouverture", color: "#ffd166", groupId: "group-1" },
        ]}
      />
    );

    const headerSelect = screen.getByTestId("part-header-template-select");
    expect(headerSelect.value).toBe("");

    fireEvent.change(headerSelect, { target: { value: "tpl-1" } });
    expect(readSavedState().parts[0]).toMatchObject({
      id: "part-1",
      templateId: "tpl-1",
      name: "Basmala",
      color: "#6fcf9a",
      groupId: "global-group-2",
      startMs: 120,
      endMs: 450,
      learned: true,
      recitAttempts: [{ date: "2026-12-20T10:00:00.000Z", score: 80 }],
    });
    expect(headerSelect.value).toBe("tpl-1");
    expect(screen.getByTestId("part-template-badge").textContent).toBe("Basmala");
    const partCard = headerSelect.closest(".part-item");
    expect(partCard?.style.borderColor).toBeTruthy();

    fireEvent.click(screen.getByTestId("part-header-clear-template"));
    expect(readSavedState().parts[0]).toMatchObject({
      id: "part-1",
      templateId: null,
      name: "Basmala",
      color: null,
      groupId: "global-group-2",
      startMs: 120,
      endMs: 450,
      learned: true,
    });
    expect(headerSelect.value).toBe("");
    expect(screen.queryByTestId("part-template-badge")).toBeNull();
    expect(screen.queryByTestId("part-header-clear-template")).toBeNull();
    expect(partCard?.style.borderColor).toBe("");

    // Re-applying then selecting "Sans modèle" in the dropdown also clears the template color back to default
    fireEvent.change(headerSelect, { target: { value: "tpl-2" } });
    expect(readSavedState().parts[0].color).toBe("#ffd166");
    expect(partCard?.style.borderColor).toBeTruthy();
    fireEvent.change(headerSelect, { target: { value: "" } });
    expect(readSavedState().parts[0].templateId).toBeNull();
    expect(readSavedState().parts[0].color).toBeNull();
    expect(partCard?.style.borderColor).toBe("");
  });

  it("applique le modèle sélectionné lors de la création d'une partie via l'audio dans ApprentissageMode", () => {
    function AudioCreationHarness() {
      const [data, setData] = useState({
        learned: false,
        readCount: 0,
        parts: [],
        partGroups: [],
        wordsLearned: {},
        unknownWords: [],
        highlight: "",
      });
      return (
        <>
          <output data-testid="persisted-learning-data">{JSON.stringify(data)}</output>
          <ApprentissageMode
            ayat={{ text: "بِسْمِ اللَّهِ", numberInSurah: 1 }}
            surahNum={1}
            ld={data}
            setLData={(_s, _a, updater) => setData(current => updater(current))}
            timestamps={null}
            audioUrl="https://example.com/audio.mp3"
            isSelectingThisAyat={false}
            partSelectStep={null}
            onStartPartCreate={() => {}}
            onStartPartGroupSelection={() => {}}
            clickMode={null}
            setClickMode={() => {}}
            translationLang={null}
            ayatTranslation={null}
            wbwWords={null}
            globalPartGroups={[{ id: "global-group-2", name: "Commun", color: "#6fcf9a" }]}
            globalPartTemplates={[{ id: "tpl-1", name: "Basmala", color: "#6fcf9a", groupId: "global-group-2" }]}
          />
        </>
      );
    }

    render(<AudioCreationHarness />);
    fireEvent.click(screen.getByTestId("toggle-parts"));
    fireEvent.change(screen.getByTestId("create-part-template-select"), { target: { value: "tpl-1" } });
    fireEvent.click(screen.getByText("🎵 CRÉER VIA AUDIO"));
    expect(screen.getByTestId("mock-cpa-template-select").value).toBe("tpl-1");

    fireEvent.click(screen.getByTestId("mock-cpa-create-btn"));
    expect(readSavedState().parts).toHaveLength(1);
    expect(readSavedState().parts[0]).toMatchObject({
      templateId: "tpl-1",
      name: "Basmala",
      color: "#6fcf9a",
      groupId: "global-group-2",
      wordIndices: [0, 1],
      text: "بِسْمِ اللَّهِ",
      startMs: 100,
      endMs: 500,
    });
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

  it("crée, modifie et supprime les groupes d'ayat localement sans les rendre communs à tous les ayats", () => {
    const onCreateGlobalPartGroup = vi.fn();
    const onUpdateGlobalPartGroup = vi.fn();
    const onDeleteGlobalPartGroup = vi.fn();
    const globalGroups = [{ id: "global-group-1", name: "Groupe commun", color: "#ffd166" }];

    function ScopedGroupsHarness() {
      const [data, setData] = useState({
        learned: false,
        readCount: 0,
        parts: [],
        partGroups: [{ id: "group-local-1", name: "Bloc local", color: "#5bc8f5" }],
        wordsLearned: {},
        unknownWords: [],
        highlight: "",
      });
      const setLData = (_surahNum, _ayatNum, updater) => setData(current => updater(current));
      return (
        <>
          <output data-testid="scoped-learning-data">{JSON.stringify(data)}</output>
          <ApprentissageMode
            ayat={{ text: "بِسْمِ اللَّهِ", numberInSurah: 1 }}
            surahNum={1}
            ld={data}
            setLData={setLData}
            timestamps={null}
            audioUrl={null}
            isSelectingThisAyat={false}
            partSelectStep={null}
            onStartPartCreate={() => {}}
            onStartPartGroupSelection={() => {}}
            clickMode={null}
            setClickMode={() => {}}
            translationLang={null}
            ayatTranslation={null}
            wbwWords={null}
            globalPartGroups={globalGroups}
            onCreateGlobalPartGroup={onCreateGlobalPartGroup}
            onUpdateGlobalPartGroup={onUpdateGlobalPartGroup}
            onDeleteGlobalPartGroup={onDeleteGlobalPartGroup}
          />
        </>
      );
    }

    render(<ScopedGroupsHarness />);

    // 1. Créer un nouveau groupe dans l'ayat => stocké localement uniquement
    fireEvent.click(screen.getByTestId("toggle-parts"));
    fireEvent.change(screen.getByPlaceholderText("Nom du nouveau bloc…"), { target: { value: "Mon groupe d'ayat" } });
    fireEvent.click(screen.getByRole("button", { name: /CRÉER UN BLOC/i }));

    expect(onCreateGlobalPartGroup).not.toHaveBeenCalled();
    const afterCreate = JSON.parse(screen.getByTestId("scoped-learning-data").textContent);
    expect(afterCreate.partGroups.some(g => g.name === "Mon groupe d'ayat")).toBe(true);

    // 2. Renommer et supprimer le groupe local => aucun appel global, et pas de sélecteur couleur
    fireEvent.click(screen.getByRole("button", { name: "Renommer le bloc Bloc local" }));
    fireEvent.change(screen.getByTestId("edit-part-group-name-input"), { target: { value: "Bloc local renommé" } });
    fireEvent.click(screen.getByTestId("save-part-group-name"));
    expect(onUpdateGlobalPartGroup).not.toHaveBeenCalled();
    expect(screen.queryByTestId("part-group-color-input-group-local-1")).toBeNull();

    const localSection = screen.getByTestId("part-group-group-local-1");
    fireEvent.click([...localSection.querySelectorAll("button")].find(b => b.textContent.includes("DÉGROUPER")));
    expect(onDeleteGlobalPartGroup).not.toHaveBeenCalled();

    // 3. Modifier et supprimer le groupe commun => passe par les callbacks globaux
    fireEvent.click(screen.getByRole("button", { name: "Renommer le bloc Groupe commun" }));
    fireEvent.change(screen.getByTestId("edit-part-group-name-input"), { target: { value: "Commun modifié" } });
    fireEvent.click(screen.getByTestId("save-part-group-name"));
    expect(onUpdateGlobalPartGroup).toHaveBeenCalledWith("global-group-1", { name: "Commun modifié" });
    expect(screen.queryByTestId("part-group-color-input-global-group-1")).toBeNull();

    const globalSection = screen.getByTestId("part-group-global-group-1");
    fireEvent.click([...globalSection.querySelectorAll("button")].find(b => b.textContent.includes("DÉGROUPER")));
    expect(onDeleteGlobalPartGroup).toHaveBeenCalledWith("global-group-1");
  });

  it("affiche d'emblée la section PARTIES & GROUPES lorsqu'un verset possède déjà des parties", () => {
    render(
      <ApprentissageMode
        ayat={{ text: "بِسْمِ اللَّهِ", numberInSurah: 1 }}
        surahNum={1}
        ld={{
          learned: false,
          readCount: 0,
          parts: [initialPart],
          partGroups: [{ id: "group-1", name: "Bloc existant", color: "#5bc8f5" }],
          wordsLearned: {},
          unknownWords: [],
          highlight: "",
        }}
        setLData={() => {}}
        timestamps={null}
        audioUrl={null}
        isSelectingThisAyat={false}
        partSelectStep={null}
        onStartPartCreate={() => {}}
        onStartPartGroupSelection={() => {}}
        clickMode={null}
        setClickMode={() => {}}
        translationLang={null}
        ayatTranslation={null}
        wbwWords={null}
      />
    );

    expect(screen.getByTestId("parts-content")).toBeTruthy();
    expect(screen.getByTestId("part-group-group-1")).toBeTruthy();
    expect(screen.getByText(/Ancien nom/)).toBeTruthy();
  });
  it("synchronise la suppression individuelle d'une partie avec un tombstone versionné", () => {
    localStorage.removeItem("quran_sync_tombstones");
    render(<PartRenameHarness />);

    fireEvent.click(screen.getByTestId("delete-learning-part"));

    const saved = readSavedState();
    expect(saved.parts).toEqual([]);
    expect(saved.partTombstones["part-1"]).toMatchObject({ id: "part-1", version: 1 });
    const tombstones = JSON.parse(localStorage.getItem("quran_sync_tombstones"));
    expect(tombstones.learnParts["1:1:part-1"]).toMatchObject({
      id: "1:1:part-1",
      version: 1,
    });
  });

  it("synchronise VIDER LES PARTIES pour chaque partie supprimée", () => {
    localStorage.removeItem("quran_sync_tombstones");
    const parts = [
      { ...initialPart, id: "part-a" },
      { ...initialPart, id: "part-b" },
    ];
    render(<GroupRenameHarness parts={parts} />);

    fireEvent.click(screen.getByTestId("clear-learning-parts"));

    const saved = readSavedState();
    expect(saved.parts).toEqual([]);
    expect(saved.partTombstones["part-a"]).toMatchObject({ id: "part-a" });
    expect(saved.partTombstones["part-b"]).toMatchObject({ id: "part-b" });
    const tombstones = JSON.parse(localStorage.getItem("quran_sync_tombstones"));
    expect(tombstones.learnParts["1:1:part-a"]).toBeDefined();
    expect(tombstones.learnParts["1:1:part-b"]).toBeDefined();
  });

  it("ouvre automatiquement PARTIES & GROUPES lorsque les parties arrivent après le montage (hydratation cloud) sans forcer la réouverture après repli manuel", () => {
    const baseProps = {
      ayat: { text: "بِسْمِ اللَّهِ", numberInSurah: 1 },
      surahNum: 1,
      setLData: () => {},
      timestamps: null,
      audioUrl: null,
      isSelectingThisAyat: false,
      partSelectStep: null,
      onStartPartCreate: () => {},
      onStartPartGroupSelection: () => {},
      clickMode: null,
      setClickMode: () => {},
      translationLang: null,
      ayatTranslation: null,
      wbwWords: null,
    };
    const emptyLd = { learned: false, readCount: 0, parts: [], partGroups: [], wordsLearned: {}, unknownWords: [], highlight: "" };
    const { rerender } = render(<ApprentissageMode {...baseProps} ld={emptyLd} />);

    // Avant hydratation : aucune partie, section repliée
    expect(screen.queryByTestId("parts-content")).toBeNull();

    // Hydratation asynchrone : les parties arrivent du cloud
    const hydratedLd = {
      ...emptyLd,
      parts: [{ ...initialPart, id: "part-cloud-1", name: "Partie cloud" }],
    };
    rerender(<ApprentissageMode {...baseProps} ld={hydratedLd} />);

    expect(screen.getByTestId("parts-content")).toBeTruthy();
    expect(screen.getByText(/Partie cloud/)).toBeTruthy();

    // L'utilisateur replie manuellement la section : une mise à jour ultérieure ne doit pas la rouvrir
    fireEvent.click(screen.getByTestId("toggle-parts"));
    expect(screen.queryByTestId("parts-content")).toBeNull();

    rerender(
      <ApprentissageMode
        {...baseProps}
        ld={{
          ...hydratedLd,
          parts: [
            ...hydratedLd.parts,
            { ...initialPart, id: "part-cloud-2", name: "Partie cloud 2" },
          ],
        }}
      />
    );
    expect(screen.queryByTestId("parts-content")).toBeNull();
  });

  it("enregistre une clé de tombstone valide (surahNum:ayatNum:partId) lors de la suppression d'une partie dans un bloc", () => {
    localStorage.removeItem("quran_sync_tombstones");
    const groupedPart = { ...initialPart, id: "part-grouped-1", groupId: "group-1", name: "Partie groupée" };
    render(<GroupRenameHarness parts={[groupedPart]} />);

    fireEvent.click(screen.getByTestId("delete-learning-part"));

    const saved = readSavedState();
    expect(saved.parts).toEqual([]);
    expect(saved.partTombstones["part-grouped-1"]).toMatchObject({ id: "part-grouped-1", version: 1 });
    const tombstones = JSON.parse(localStorage.getItem("quran_sync_tombstones"));
    expect(tombstones.learnParts["1:1:part-grouped-1"]).toMatchObject({
      id: "1:1:part-grouped-1",
      version: 1,
    });
    expect(tombstones.learnParts["undefined:undefined:part-grouped-1"]).toBeUndefined();
  });
});

