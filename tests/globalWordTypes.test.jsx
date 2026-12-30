// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import {
  addWordsToGlobalWordType,
  buildWordTypeLookupMap,
  createDefaultGlobalWordTypes,
  createGlobalWordTypeEntry,
  deleteGlobalWordTypeEntry,
  fetchServerWordTypeCatalog,
  fetchWordTypesFromServerFile,
  importGlobalWordTypesFromServerData,
  normalizeServerWordTypeFilePath,
  parseServerWordTypesPayload,
  removeWordFromGlobalWordType,
  resolveGlobalWordStyle,
  restoreDefaultGlobalWordTypes,
  toggleWordInGlobalWordType,
  updateGlobalWordTypeEntry,
} from "../src/utils/partGroupSelection.js";
import { GlobalWordColorsModal } from "../src/components/common/GlobalWordColorsModal.jsx";
import { InlineWordDiscovery } from "../src/components/common/InlineWordDiscovery.jsx";

const normalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");
const source = (relPath) => readFileSync(new URL(relPath, import.meta.url), "utf8");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Types grammaticaux et sémantiques des mots", () => {
  it("crée, modifie, supprime et restaure des types avec gestion de l'appartenance unique des mots", () => {
    const starter = createDefaultGlobalWordTypes();
    expect(starter.map((t) => t.name)).toEqual(["Sujet", "Verbe", "Liaison", "Nom"]);

    // Create a custom type with initial words (deduplicated & normalized)
    const { nextTypes: afterCreate, createdType } = createGlobalWordTypeEntry(
      starter,
      { name: "Adjectif", color: "#ff7eb3", words: "الرَّحِيمِ، الْعَظِيمِ الرَّحِيمِ" },
      normalizeAr
    );
    expect(createdType).toMatchObject({
      name: "Adjectif",
      color: "#ff7eb3",
      words: ["الرحيم", "العظيم"],
    });

    // Update name, color, and advanced style options
    const afterUpdate = updateGlobalWordTypeEntry(
      afterCreate,
      createdType.id,
      { name: "Attribut", color: "#f59e0b", bold: true, underline: "wavy" },
      normalizeAr
    );
    const updated = afterUpdate.find((t) => t.id === createdType.id);
    expect(updated).toMatchObject({
      name: "Attribut",
      color: "#f59e0b",
      bold: true,
      underline: "wavy",
      words: ["الرحيم", "العظيم"],
    });

    // Add word "الله" to Sujet, then move it to Nom -> automatically removed from Sujet
    const withAllahInSujet = addWordsToGlobalWordType(afterUpdate, "word-type-sujet", "اللَّهِ", normalizeAr);
    expect(withAllahInSujet.find((t) => t.id === "word-type-sujet").words).toEqual(["الله"]);

    const movedToNom = addWordsToGlobalWordType(withAllahInSujet, "word-type-nom", ["اللَّهُ", "الْمَلِكِ"], normalizeAr);
    expect(movedToNom.find((t) => t.id === "word-type-sujet").words).toEqual([]);
    expect(movedToNom.find((t) => t.id === "word-type-nom").words).toEqual(["الله", "الملك"]);

    // Toggle removes if present, adds if absent
    const toggledOff = toggleWordInGlobalWordType(movedToNom, "word-type-nom", "اللَّهِ", normalizeAr);
    expect(toggledOff.action).toBe("removed");
    expect(toggledOff.nextTypes.find((t) => t.id === "word-type-nom").words).toEqual(["الملك"]);

    const toggledOn = toggleWordInGlobalWordType(toggledOff.nextTypes, "word-type-verbe", "خَلَقَ", normalizeAr);
    expect(toggledOn.action).toBe("added");
    expect(toggledOn.nextTypes.find((t) => t.id === "word-type-verbe").words).toEqual(["خلق"]);

    // Explicit remove
    const removedOne = removeWordFromGlobalWordType(toggledOn.nextTypes, "word-type-nom", "الْمَلِكِ", normalizeAr);
    expect(removedOne.find((t) => t.id === "word-type-nom").words).toEqual([]);

    // Delete starter type and restore missing defaults without touching existing custom types
    const withoutSujet = deleteGlobalWordTypeEntry(removedOne, "word-type-sujet");
    expect(withoutSujet.some((t) => t.id === "word-type-sujet")).toBe(false);
    const restored = restoreDefaultGlobalWordTypes(withoutSujet);
    expect(restored.some((t) => t.id === "word-type-sujet")).toBe(true);
    expect(restored.find((t) => t.id === createdType.id)?.name).toBe("Attribut");
  });

  it("résout les styles selon la priorité mot direct > type de mot > règle > expression > racine", () => {
    const types = [
      { id: "word-type-verbe", name: "Verbe", color: "#6fcf9a", bold: true, underline: "dashed", words: ["خلق"] },
    ];
    const wordTypeMap = buildWordTypeLookupMap(types, normalizeAr);

    const byType = resolveGlobalWordStyle({
      word: "خَلَقَ",
      globalWordColors: {},
      globalWordRules: [{ id: "rule-1", matchType: "contains", pattern: "خلق", color: "#5bc8f5" }],
      globalWordTypes: types,
      wordTypeMap,
      phraseMatch: { pattern: { id: "phr-1", name: "Expr", color: "#c878ff" } },
      normalizeWord: normalizeAr,
    });
    expect(byType).toMatchObject({
      source: "type",
      typeId: "word-type-verbe",
      typeName: "Verbe",
      label: "Verbe",
      color: "#6fcf9a",
    });
    expect(byType.style.bold).toBe(true);
    expect(byType.style.underline).toBe("dashed");

    // Direct manual per-word color overrides word type
    const byDirectWord = resolveGlobalWordStyle({
      word: "خَلَقَ",
      globalWordColors: { [normalizeAr("خَلَقَ")]: "#ffd166" },
      globalWordTypes: types,
      wordTypeMap,
      normalizeWord: normalizeAr,
    });
    expect(byDirectWord.source).toBe("word");
    expect(byDirectWord.color).toBe("#ffd166");
  });

  it("permet de créer, modifier, supprimer des types et ajouter/retirer des mots dans GlobalWordColorsModal", () => {
    const onCreateWordType = vi.fn();
    const onUpdateWordType = vi.fn();
    const onDeleteWordType = vi.fn();
    const onAddWordsToWordType = vi.fn();
    const onRemoveWordFromWordType = vi.fn();
    const onToggleWordInWordType = vi.fn();
    const onRestoreDefaultWordTypes = vi.fn();
    const onSelectedWordTypeIdChange = vi.fn();
    const onToggleWordColorMode = vi.fn();

    const sampleTypes = [
      { id: "word-type-sujet", name: "Sujet", color: "#5bc8f5", words: ["الله"] },
      { id: "word-type-verbe", name: "Verbe", color: "#6fcf9a", words: [] },
    ];

    const { rerender } = render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="types"
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words: ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"] }}
        globalWordColors={{}}
        globalWordTypes={sampleTypes}
        selectedWordTypeId="word-type-sujet"
        onSelectedWordTypeIdChange={onSelectedWordTypeIdChange}
        onCreateWordType={onCreateWordType}
        onUpdateWordType={onUpdateWordType}
        onDeleteWordType={onDeleteWordType}
        onAddWordsToWordType={onAddWordsToWordType}
        onRemoveWordFromWordType={onRemoveWordFromWordType}
        onToggleWordInWordType={onToggleWordInWordType}
        onRestoreDefaultWordTypes={onRestoreDefaultWordTypes}
        onToggleWordColorMode={onToggleWordColorMode}
        normalizeWord={normalizeAr}
      />
    );

    expect(screen.getByTestId("modal-panel-global-word-types")).toBeTruthy();

    // Create a new word type with color & initial words
    fireEvent.change(screen.getByTestId("modal-create-word-type-name-input"), { target: { value: "Particule" } });
    fireEvent.change(screen.getByTestId("modal-create-word-type-words-input"), { target: { value: "فِي، مِنْ" } });
    fireEvent.submit(screen.getByTestId("modal-create-word-type-form"));
    expect(onCreateWordType).toHaveBeenCalledWith(expect.objectContaining({
      name: "Particule",
      words: ["في", "من"],
    }));

    // Rename & recolor an existing type
    fireEvent.change(screen.getByTestId("modal-edit-word-type-name-word-type-sujet"), { target: { value: "Acteur" } });
    expect(onUpdateWordType).toHaveBeenCalledWith("word-type-sujet", { name: "Acteur" });
    fireEvent.change(screen.getByTestId("modal-edit-word-type-color-word-type-sujet"), { target: { value: "#ff7eb3" } });
    expect(onUpdateWordType).toHaveBeenCalledWith("word-type-sujet", { color: "#ff7eb3" });

    // Remove a word chip from inside the type card
    fireEvent.click(screen.getByTestId(`modal-word-type-remove-word-word-type-sujet-${encodeURIComponent("الله")}`));
    expect(onRemoveWordFromWordType).toHaveBeenCalledWith("word-type-sujet", "الله");

    // Add words via the type card input form
    fireEvent.change(screen.getByTestId("modal-word-type-add-word-input-word-type-verbe"), { target: { value: "قَالَ" } });
    fireEvent.submit(screen.getByTestId("modal-word-type-add-word-form-word-type-verbe"));
    expect(onAddWordsToWordType).toHaveBeenCalledWith("word-type-verbe", ["قال"]);

    // Pick a word directly from the displayed Ayat inside the type card
    fireEvent.click(screen.getByTestId("modal-word-type-pick-ayat-word-type-verbe"));
    fireEvent.click(screen.getByTestId("modal-word-type-ayat-word-word-type-verbe-0"));
    expect(onToggleWordInWordType).toHaveBeenCalledWith("word-type-verbe", "بِسْمِ");

    // Click inline mode launcher for a type
    fireEvent.click(screen.getByTestId("modal-activate-word-type-mode-word-type-verbe"));
    expect(onSelectedWordTypeIdChange).toHaveBeenCalledWith("word-type-verbe");
    expect(onToggleWordColorMode).toHaveBeenCalledWith(true);

    // 2-step delete confirmation
    fireEvent.click(screen.getByTestId("modal-delete-word-type-word-type-sujet"));
    expect(onDeleteWordType).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("modal-confirm-delete-word-type-word-type-sujet"));
    expect(onDeleteWordType).toHaveBeenCalledWith("word-type-sujet");

    // Restore default types button
    fireEvent.click(screen.getByTestId("modal-restore-default-word-types"));
    expect(onRestoreDefaultWordTypes).toHaveBeenCalledTimes(1);

    // Search filters types by word or name
    fireEvent.change(screen.getByTestId("modal-word-types-search"), { target: { value: "الله" } });
    expect(screen.getByTestId("modal-word-type-word-type-sujet")).toBeTruthy();
    expect(screen.queryByTestId("modal-word-type-word-type-verbe")).toBeNull();
    fireEvent.change(screen.getByTestId("modal-word-types-search"), { target: { value: "" } });

    // Switch to Colors tab and click an Ayat word with selectedWordTypeId active
    fireEvent.click(screen.getByTestId("modal-tab-global-colors"));
    expect(screen.getByTestId("modal-ayat-word-type-selector")).toBeTruthy();
    fireEvent.click(screen.getByTestId("modal-ayat-word-0"));
    expect(onToggleWordInWordType).toHaveBeenCalledWith("word-type-sujet", "بِسْمِ");

    // Hiding wordTypesColoring removes the Types tab & selector cleanly
    rerender(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        showWordTypes={false}
        globalWordColors={{}}
        globalWordTypes={sampleTypes}
        selectedWordTypeId="word-type-sujet"
      />
    );
    expect(screen.queryByTestId("modal-tab-global-word-types")).toBeNull();
    expect(screen.queryByTestId("modal-ayat-word-type-selector")).toBeNull();
  });

  it("affiche les métadonnées de type et le mode clic interactif dans InlineWordDiscovery", () => {
    const onWordAction = vi.fn();
    render(
      <InlineWordDiscovery
        ayatNum={1}
        mode="wordColor"
        words={["بِسْمِ", "اللَّهِ"]}
        activeWordType={{ id: "word-type-verbe", name: "Verbe", color: "#6fcf9a" }}
        wordDecorations={[
          {
            globalWordColor: null,
            resolvedStyle: {
              source: "type",
              typeId: "word-type-sujet",
              typeName: "Sujet",
              label: "Sujet",
              color: "#5bc8f5",
            },
          },
          { globalWordColor: null, resolvedStyle: null },
        ]}
        onWordAction={onWordAction}
      />
    );

    const w0 = screen.getByTestId("global-word-color-word-0");
    expect(w0.getAttribute("data-global-word-type-id")).toBe("word-type-sujet");
    expect(w0.getAttribute("data-global-word-type-name")).toBe("Sujet");
    expect(w0.getAttribute("title")).toContain("Type « Sujet »");

    const w1 = screen.getByTestId("global-word-color-word-1");
    expect(w1.getAttribute("title")).toContain("Verbe");
    fireEvent.click(w1);
    expect(onWordAction).toHaveBeenCalledTimes(1);
    expect(onWordAction.mock.calls[0][1]).toBe(1);
  });

  it("câble quran_global_word_types dans App.jsx, l'éditeur UI et le mode plein écran", () => {
    const app = source("../src/App.jsx");
    const fullScreen = source("../src/components/common/AyatFullScreenModal.jsx");

    expect(app).toContain('safeGetItem("quran_global_word_types", null)');
    expect(app).toContain('safeGetItem("quran_global_word_types", [])');
    expect(app).toContain('safeSetItem("quran_global_word_types", globalWordTypes)');
    expect(app).toContain("TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES");
    expect(app).toContain('elementId="wordTypesColoring"');
    expect(app).toContain("data-testid={`inline-word-types-toggle-${ayat.numberInSurah}`}");
    expect(app).toContain("data-testid={`inline-word-types-bar-${ayat.numberInSurah}`}");

    expect(app).toContain("importGlobalWordTypesHandler");
    expect(app).toContain("onImportWordTypes={importGlobalWordTypesHandler}");

    expect(fullScreen).toContain("buildWordTypeLookupMap(globalWordTypes, normalizeAr)");
    expect(fullScreen).toContain('elementId="wordTypesColoring"');
    expect(fullScreen).toContain('data-testid={`fs-word-types-toggle-${currentAyatNum}`}');
    expect(fullScreen).toContain('data-testid="fullscreen-word-types-bar"');
    expect(fullScreen).toContain("data-testid={`fullscreen-word-color-word-${wi}`}");
    expect(fullScreen).toContain('data-testid="fs-load-word-types-server-btn"');
  });

  it("valide les fichiers serveur sous public/word-types/, parse plusieurs formats JSON et fusionne/remplace proprement", async () => {
    // 1. Validate real manifest + JSON files hosted under public/word-types/
    const manifestRaw = JSON.parse(source("../public/word-types/manifest.json"));
    expect(Array.isArray(manifestRaw.files)).toBe(true);
    expect(manifestRaw.files.length).toBeGreaterThanOrEqual(3);

    for (const fileEntry of manifestRaw.files) {
      const resolvedPath = normalizeServerWordTypeFilePath(fileEntry.path);
      expect(resolvedPath).toBe(fileEntry.path);
      const rawJson = JSON.parse(source(`../public${resolvedPath}`));
      const parsed = parseServerWordTypesPayload(rawJson, normalizeAr);
      expect(parsed.wordTypes.length).toBeGreaterThan(0);
      expect(parsed.wordTypes.every((t) => Array.isArray(t.words) && t.words.length > 0)).toBe(true);
    }

    // 2. Path normalization & safety checks
    expect(normalizeServerWordTypeFilePath("custom-types.json")).toBe("/word-types/custom-types.json");
    expect(normalizeServerWordTypeFilePath("/data/arabe.json")).toBe("/data/arabe.json");
    expect(normalizeServerWordTypeFilePath("javascript:alert(1)")).toBeNull();
    expect(normalizeServerWordTypeFilePath("../secret.json")).toBeNull();

    // 3. Parse object-map and array formats
    const fromMap = parseServerWordTypesPayload(
      {
        "Complément": ["الْكِتَابَ", "الْحَقَّ"],
        "Particule": { color: "#ffd166", words: "إِنَّمَا، كَلَّا" },
      },
      normalizeAr
    );
    expect(fromMap.wordTypes).toHaveLength(2);
    expect(fromMap.wordTypes[0]).toMatchObject({ name: "Complément", words: ["الكتاب", "الحق"] });
    expect(fromMap.wordTypes[1]).toMatchObject({ name: "Particule", color: "#ffd166", words: ["انما", "كلا"] });

    // 4. Merge & replace behaviors with cross-type deduplication & tombstones
    const existing = [
      { id: "word-type-sujet", name: "Sujet", color: "#5bc8f5", words: ["الله", "هو"] },
      { id: "word-type-old", name: "Ancien", color: "#c878ff", words: ["قديم"] },
    ];
    const incoming = [
      { id: "word-type-sujet", name: "Sujet", color: "#5bc8f5", words: ["نحن", "هم"] },
      { id: "word-type-nom", name: "Nom", color: "#c878ff", words: ["الله"] },
    ];

    const merged = importGlobalWordTypesFromServerData(existing, incoming, { mode: "merge" }, normalizeAr);
    expect(merged.addedTypesCount).toBe(1);
    expect(merged.nextTypes.find((t) => t.id === "word-type-sujet").words).toEqual(["هو", "نحن", "هم"]);
    expect(merged.nextTypes.find((t) => t.id === "word-type-nom").words).toEqual(["الله"]);
    expect(merged.nextTypes.some((t) => t.id === "word-type-old")).toBe(true);

    const replaced = importGlobalWordTypesFromServerData(existing, incoming, { mode: "replace" }, normalizeAr);
    expect(replaced.removedIds).toEqual(["word-type-old"]);
    expect(replaced.nextTypes.map((t) => t.id)).toEqual(["word-type-sujet", "word-type-nom"]);

    // 5. Catalog & file fetcher error handling
    const mockFetcher = vi.fn(async (url) => {
      if (url === "/word-types/manifest.json") {
        return {
          ok: true,
          json: async () => manifestRaw,
        };
      }
      if (url === "/word-types/custom.json") {
        return {
          ok: true,
          json: async () => ({
            title: "Fichier perso",
            types: [{ name: "Attribut", color: "#6fcf9a", words: ["رَحِيمٌ"] }],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const catalog = await fetchServerWordTypeCatalog({ fetcher: mockFetcher });
    expect(catalog.fromServer).toBe(true);
    expect(catalog.files.length).toBeGreaterThanOrEqual(3);

    const fetchedCustom = await fetchWordTypesFromServerFile("custom.json", {
      fetcher: mockFetcher,
      normalizeWord: normalizeAr,
    });
    expect(fetchedCustom.title).toBe("Fichier perso");
    expect(fetchedCustom.wordTypes[0]).toMatchObject({ name: "Attribut", words: ["رحيم"] });

    await expect(
      fetchWordTypesFromServerFile("/word-types/absent.json", { fetcher: mockFetcher, normalizeWord: normalizeAr })
    ).rejects.toThrow("404");
  });

  it("charge un fichier serveur depuis GlobalWordColorsModal et affiche les erreurs réseau", async () => {
    const onImportWordTypes = vi.fn(() => ({
      addedTypesCount: 1,
      updatedTypesCount: 1,
      importedWordsCount: 2,
      removedIds: [],
      importedWords: ["هو", "قال"],
    }));

    const serverFilesFetcher = vi.fn(async (url) => {
      if (url === "/word-types/manifest.json") {
        return {
          ok: true,
          json: async () => ({
            files: [
              {
                id: "grammaire-arabe-base",
                name: "Grammaire arabe de base",
                description: "Sujet, Verbe, Liaison, Nom",
                path: "/word-types/grammaire-arabe-base.json",
              },
            ],
          }),
        };
      }
      if (url === "/word-types/grammaire-arabe-base.json") {
        return {
          ok: true,
          json: async () => ({
            title: "Grammaire arabe de base",
            wordTypes: [
              { id: "word-type-sujet", name: "Sujet", color: "#5bc8f5", words: ["هُوَ"] },
              { id: "word-type-verbe", name: "Verbe", color: "#6fcf9a", words: ["قَالَ"] },
            ],
          }),
        };
      }
      if (url === "/word-types/persos.json") {
        return {
          ok: true,
          json: async () => ({
            title: "Perso serveur",
            wordTypes: [{ id: "word-type-perso", name: "Perso", color: "#f59e0b", words: ["الله"] }],
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="types"
        globalWordColors={{}}
        globalWordTypes={createDefaultGlobalWordTypes()}
        onImportWordTypes={onImportWordTypes}
        serverFilesFetcher={serverFilesFetcher}
        normalizeWord={normalizeAr}
      />
    );

    expect(screen.getByTestId("modal-load-word-types-server-section")).toBeTruthy();

    // Load default preset file in merge mode
    fireEvent.submit(screen.getByTestId("modal-load-word-types-server-form"));
    await waitFor(() => {
      expect(onImportWordTypes).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: "word-type-sujet", words: ["هو"] }),
          expect.objectContaining({ id: "word-type-verbe", words: ["قال"] }),
        ]),
        expect.objectContaining({ mode: "merge", path: "/word-types/grammaire-arabe-base.json" })
      );
    });
    expect(screen.getByTestId("modal-word-type-feedback").textContent).toContain("Grammaire arabe de base");

    // Switch to custom server file path & replace mode
    fireEvent.change(screen.getByTestId("modal-server-word-types-path"), { target: { value: "persos.json" } });
    fireEvent.change(screen.getByTestId("modal-server-word-types-mode"), { target: { value: "replace" } });
    fireEvent.submit(screen.getByTestId("modal-load-word-types-server-form"));
    await waitFor(() => {
      expect(onImportWordTypes).toHaveBeenLastCalledWith(
        expect.arrayContaining([expect.objectContaining({ id: "word-type-perso", words: ["الله"] })]),
        expect.objectContaining({ mode: "replace", path: "/word-types/persos.json" })
      );
    });

    // Missing server file shows explicit error alert
    fireEvent.change(screen.getByTestId("modal-server-word-types-path"), { target: { value: "/word-types/introuvable.json" } });
    fireEvent.submit(screen.getByTestId("modal-load-word-types-server-form"));
    await waitFor(() => {
      expect(screen.getByTestId("modal-server-word-types-error").textContent).toContain("404");
    });
  });
});


describe("Synchronisation des préférences d'aide inline", () => {
  it("synchronise les dismissals et réapplique les dismissals restaurés du cloud", () => {
    const app = source("../src/App.jsx");
    expect(app).toContain("QURAN_PREFERENCE_STORAGE_KEYS.dismissedInlineHints");
    expect(app).toContain("QURAN_PREFERENCE_STORAGE_KEYS[DISMISSED_INLINE_HINTS_PREFERENCE]");
    expect(app).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');
    expect(app).toContain('window.addEventListener("quran:preferences-restored"');
  });
});
