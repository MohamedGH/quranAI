// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GlobalWordColorsModal } from "../src/components/common/GlobalWordColorsModal.jsx";

const normalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

afterEach(() => {
  cleanup();
});

describe("GlobalWordColorsModal", () => {
  it("ne rend rien lorsque isOpen vaut false", () => {
    const { container } = render(
      <GlobalWordColorsModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it("affiche les contrôles de couleur, les mots de l'ayat et permet de colorer/retirer un mot", () => {
    const onSelectedColorChange = vi.fn();
    const onUpdateWordColor = vi.fn();
    const onToggleWordColorMode = vi.fn();
    const onClose = vi.fn();
    const words = ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"];
    const normalizedFirst = normalizeAr(words[0]);

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={onClose}
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words }}
        globalWordColors={{ [normalizedFirst]: "#ffd166" }}
        selectedColor="#ffd166"
        onSelectedColorChange={onSelectedColorChange}
        onUpdateWordColor={onUpdateWordColor}
        onClearAllWordColors={vi.fn()}
        isWordColorModeActive={false}
        onToggleWordColorMode={onToggleWordColorMode}
      />
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByTestId("global-word-colors-modal").textContent).toContain("S.1 · V.1");

    // Pick a preset swatch
    fireEvent.click(screen.getByTestId("modal-global-word-swatch-5bc8f5"));
    expect(onSelectedColorChange).toHaveBeenCalledWith("#5bc8f5");

    // Clicking an already-colored word with the same active color removes its color
    fireEvent.click(screen.getByTestId("modal-ayat-word-0"));
    expect(onUpdateWordColor).toHaveBeenCalledWith(words[0], null);

    // Clicking an uncolored word applies the active color
    fireEvent.click(screen.getByTestId("modal-ayat-word-1"));
    expect(onUpdateWordColor).toHaveBeenCalledWith(words[1], "#ffd166");

    // Activating click mode on the Ayat calls onToggleWordColorMode(true)
    fireEvent.click(screen.getByTestId("modal-toggle-word-color-mode"));
    expect(onToggleWordColorMode).toHaveBeenCalledWith(true);

    // Pressing Escape closes the modal
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("permet de rechercher, modifier, supprimer et tout effacer avec confirmation intégrée", () => {
    const onUpdateWordColor = vi.fn();
    const onClearAllWordColors = vi.fn();
    const wordA = normalizeAr("اللَّهِ");
    const wordB = normalizeAr("الْعَالَمِينَ");

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        globalWordColors={{
          [wordA]: "#5bc8f5",
          [wordB]: "#ff7eb3",
        }}
        selectedColor="#ffd166"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={onUpdateWordColor}
        onClearAllWordColors={onClearAllWordColors}
      />
    );

    // Filter search narrows results
    const searchInput = screen.getByTestId("modal-global-word-color-search");
    fireEvent.change(searchInput, { target: { value: wordA } });
    expect(screen.getByTestId(`modal-managed-global-word-color-${encodeURIComponent(wordA)}`)).toBeTruthy();
    expect(screen.queryByTestId(`modal-managed-global-word-color-${encodeURIComponent(wordB)}`)).toBeNull();

    // Edit color
    fireEvent.change(screen.getByTestId(`modal-edit-global-word-color-${encodeURIComponent(wordA)}`), {
      target: { value: "#6fcf9a" },
    });
    expect(onUpdateWordColor).toHaveBeenCalledWith(wordA, "#6fcf9a");

    // Delete single entry
    fireEvent.click(screen.getByTestId(`modal-delete-global-word-color-${encodeURIComponent(wordA)}`));
    expect(onUpdateWordColor).toHaveBeenCalledWith(wordA, null);

    // 2-step inline clear-all confirmation (no window.confirm)
    fireEvent.click(screen.getByTestId("modal-clear-global-word-colors"));
    fireEvent.click(screen.getByTestId("modal-cancel-clear-global-word-colors"));
    expect(onClearAllWordColors).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("modal-clear-global-word-colors"));
    fireEvent.click(screen.getByTestId("modal-confirm-clear-global-word-colors"));
    expect(onClearAllWordColors).toHaveBeenCalledTimes(1);
  });

  it("permet de gérer les groupes communs (créer, rechercher, modifier, supprimer avec confirmation et assigner)", () => {
    const onCreateGroup = vi.fn();
    const onUpdateGroup = vi.fn();
    const onDeleteGroup = vi.fn();
    const onStartGroupSelection = vi.fn();
    const groups = [
      { id: "g-1", name: "Promesse", color: "#5bc8f5" },
      { id: "g-2", name: "Rappel", color: "#6fcf9a" },
    ];

    const { rerender } = render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="groups"
        ayatTarget={null}
        globalWordColors={{}}
        globalPartGroups={groups}
        onCreateGroup={onCreateGroup}
        onUpdateGroup={onUpdateGroup}
        onDeleteGroup={onDeleteGroup}
        onStartGroupSelection={onStartGroupSelection}
      />
    );

    // Standalone mode opens directly on groups tab and hides Ayat word picker / assign button
    expect(screen.getByTestId("modal-tab-global-groups").getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByTestId("modal-assign-group-g-1")).toBeNull();

    // Create a new shared group
    fireEvent.change(screen.getByTestId("modal-create-group-name-input"), { target: { value: "Miséricorde" } });
    fireEvent.click(screen.getByTestId("modal-create-group-swatch-ff7eb3"));
    fireEvent.click(screen.getByTestId("modal-create-group-submit"));
    expect(onCreateGroup).toHaveBeenCalledWith("Miséricorde", "#ff7eb3");
    expect(screen.getByTestId("modal-group-feedback").textContent).toContain("Miséricorde");

    // Search filters shared groups
    fireEvent.change(screen.getByTestId("modal-global-group-search"), { target: { value: "Rappel" } });
    expect(screen.queryByTestId("modal-global-group-g-1")).toBeNull();
    expect(screen.getByTestId("modal-global-group-g-2")).toBeTruthy();

    fireEvent.change(screen.getByTestId("modal-global-group-search"), { target: { value: "" } });

    // Edit name and color
    fireEvent.change(screen.getByTestId("modal-edit-group-name-g-1"), { target: { value: "Promesse divine" } });
    expect(onUpdateGroup).toHaveBeenCalledWith("g-1", { name: "Promesse divine" });
    fireEvent.change(screen.getByTestId("modal-edit-group-color-g-1"), { target: { value: "#ffd166" } });
    expect(onUpdateGroup).toHaveBeenCalledWith("g-1", { color: "#ffd166" });

    // 2-step inline delete confirmation (no window.confirm)
    fireEvent.click(screen.getByTestId("modal-delete-group-g-2"));
    fireEvent.click(screen.getByTestId("modal-cancel-delete-group-g-2"));
    expect(onDeleteGroup).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("modal-delete-group-g-2"));
    fireEvent.click(screen.getByTestId("modal-confirm-delete-group-g-2"));
    expect(onDeleteGroup).toHaveBeenCalledWith("g-2");

    // When opened with an Ayat target, assign button appears and triggers callback
    rerender(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="colors"
        ayatTarget={{ surahNum: 2, ayatNum: 255, ayatKey: "2:255", words: ["اللَّهُ"] }}
        globalWordColors={{}}
        globalPartGroups={groups}
        onCreateGroup={onCreateGroup}
        onUpdateGroup={onUpdateGroup}
        onDeleteGroup={onDeleteGroup}
        onStartGroupSelection={onStartGroupSelection}
      />
    );
    fireEvent.click(screen.getByTestId("modal-tab-global-groups"));
    fireEvent.click(screen.getByTestId("modal-assign-group-g-1"));
    expect(onStartGroupSelection).toHaveBeenCalledWith("g-1");
  });

  it("permet de sélectionner une sourate et un ayat dans Couleurs globales pour afficher et colorer ses mots", async () => {
    const onUpdateWordColor = vi.fn();
    const surahs = [
      { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 2 },
      { number: 112, englishName: "Al-Ikhlas", name: "الإخلاص", numberOfAyahs: 2 },
    ];
    const dataBySurah = {
      1: {
        ayahs: [
          { numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
          { numberInSurah: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
        ],
      },
      112: {
        ayahs: [
          { numberInSurah: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ" },
          { numberInSurah: 2, text: "اللَّهُ الصَّمَدُ" },
        ],
      },
    };
    const loadSurahAyats = vi.fn(async (surahNum) => dataBySurah[surahNum]);

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        ayatTarget={null}
        surahs={surahs}
        defaultSurahNum={1}
        defaultAyatNum={1}
        loadSurahAyats={loadSurahAyats}
        globalWordColors={{ [normalizeAr("اللَّهِ")]: "#5bc8f5" }}
        selectedColor="#5bc8f5"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={onUpdateWordColor}
        onClearAllWordColors={vi.fn()}
      />
    );

    // Default surah 1 ayat 1 loads and displays its 4 words
    expect(await screen.findByTestId("modal-ayat-word-0")).toBeTruthy();
    expect(screen.getByTestId("modal-ayat-word-0").textContent).toBe("بِسْمِ");
    expect(screen.getByTestId("modal-ayat-word-3").textContent).toBe("الرَّحِيمِ");
    expect(screen.getByTestId("modal-ayat-words-count").textContent).toContain("4 mots · 1 coloré");
    expect(screen.getByTestId("global-word-colors-modal").textContent).toContain("S.1 · V.1");

    // Clicking an already-colored word removes it
    fireEvent.click(screen.getByTestId("modal-ayat-word-1"));
    expect(onUpdateWordColor).toHaveBeenCalledWith("اللَّهِ", null);

    // Navigate to next Ayat (S.1 · V.2)
    fireEvent.click(screen.getByTestId("modal-next-ayat"));
    expect(screen.getByTestId("modal-ayat-word-0").textContent).toBe("الْحَمْدُ");
    expect(screen.getByTestId("global-word-colors-modal").textContent).toContain("S.1 · V.2");

    // Switch to another Surah (112) => resets to Ayat 1 and loads its words
    fireEvent.change(screen.getByTestId("modal-select-surah"), { target: { value: "112" } });
    expect(await screen.findByText("قُلْ")).toBeTruthy();
    expect(loadSurahAyats).toHaveBeenCalledWith(112);
    expect(screen.getByTestId("global-word-colors-modal").textContent).toContain("S.112 · V.1");

    // Select Ayat 2 directly from dropdown
    fireEvent.change(screen.getByTestId("modal-select-ayat"), { target: { value: "2" } });
    expect(screen.getByTestId("modal-ayat-word-1").textContent).toBe("الصَّمَدُ");
    fireEvent.click(screen.getByTestId("modal-ayat-word-1"));
    expect(onUpdateWordColor).toHaveBeenCalledWith("الصَّمَدُ", "#5bc8f5");
  });

  it("permet de créer, modifier et supprimer des expressions et modèles de parties communs dans l'onglet Parties", () => {
    const onCreatePhrasePattern = vi.fn();
    const onUpdatePhrasePattern = vi.fn();
    const onDeletePhrasePattern = vi.fn();
    const onCreatePartTemplate = vi.fn();
    const onUpdatePartTemplate = vi.fn();
    const onDeletePartTemplate = vi.fn();

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="parts"
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words: ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ"] }}
        globalPartGroups={[{ id: "g-1", name: "Ouverture", color: "#5bc8f5" }]}
        globalPhrasePatterns={[{ id: "ph-1", text: "بِسْمِ اللَّهِ", label: "Basmala", color: "#ffd166", groupId: "g-1" }]}
        onCreatePhrasePattern={onCreatePhrasePattern}
        onUpdatePhrasePattern={onUpdatePhrasePattern}
        onDeletePhrasePattern={onDeletePhrasePattern}
        globalPartTemplates={[{ id: "tpl-1", name: "Exhortation", color: "#6fcf9a", groupId: "g-1" }]}
        onCreatePartTemplate={onCreatePartTemplate}
        onUpdatePartTemplate={onUpdatePartTemplate}
        onDeletePartTemplate={onDeletePartTemplate}
      />
    );

    expect(screen.getByTestId("modal-tab-global-parts").getAttribute("aria-selected")).toBe("true");

    // Pick words from displayed Ayat to build a phrase pattern
    fireEvent.click(screen.getByTestId("modal-phrase-pick-word-0"));
    fireEvent.click(screen.getByTestId("modal-phrase-pick-word-1"));
    expect(screen.getByTestId("modal-create-phrase-text-input").value).toBe("بِسْمِ اللَّهِ");
    fireEvent.change(screen.getByTestId("modal-create-phrase-label-input"), { target: { value: "Formule" } });
    fireEvent.change(screen.getByTestId("modal-create-phrase-group-select"), { target: { value: "g-1" } });
    fireEvent.change(screen.getByTestId("modal-create-phrase-color-picker"), { target: { value: "#ff7eb3" } });
    fireEvent.click(screen.getByTestId("modal-create-phrase-submit"));
    expect(onCreatePhrasePattern).toHaveBeenCalledWith({
      text: "بِسْمِ اللَّهِ",
      label: "Formule",
      color: "#ff7eb3",
      groupId: "g-1",
    });

    // Edit and delete existing phrase (2-step)
    fireEvent.change(screen.getByTestId("modal-edit-phrase-color-ph-1"), { target: { value: "#2dd4bf" } });
    expect(onUpdatePhrasePattern).toHaveBeenCalledWith("ph-1", { color: "#2dd4bf" });
    fireEvent.click(screen.getByTestId("modal-delete-phrase-ph-1"));
    expect(onDeletePhrasePattern).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("modal-confirm-delete-phrase-ph-1"));
    expect(onDeletePhrasePattern).toHaveBeenCalledWith("ph-1");

    // Create, edit and delete reusable part template
    fireEvent.change(screen.getByTestId("modal-create-template-name-input"), { target: { value: "Promesse" } });
    fireEvent.change(screen.getByTestId("modal-create-template-group-select"), { target: { value: "g-1" } });
    fireEvent.change(screen.getByTestId("modal-create-template-color-picker"), { target: { value: "#c878ff" } });
    expect(screen.getByTestId("modal-create-template-preview").textContent).toContain("Promesse");
    fireEvent.click(screen.getByTestId("modal-create-template-submit"));
    expect(onCreatePartTemplate).toHaveBeenCalledWith({
      name: "Promesse",
      color: "#c878ff",
      groupId: "g-1",
    });

    fireEvent.change(screen.getByTestId("modal-edit-template-name-tpl-1"), { target: { value: "Rappel" } });
    expect(onUpdatePartTemplate).toHaveBeenCalledWith("tpl-1", { name: "Rappel" });
    fireEvent.change(screen.getByTestId("modal-edit-template-color-tpl-1"), { target: { value: "#f59e0b" } });
    expect(onUpdatePartTemplate).toHaveBeenCalledWith("tpl-1", { color: "#f59e0b" });
    fireEvent.change(screen.getByTestId("modal-edit-template-group-tpl-1"), { target: { value: "" } });
    expect(onUpdatePartTemplate).toHaveBeenCalledWith("tpl-1", { groupId: null });
    fireEvent.change(screen.getByTestId("modal-edit-template-group-tpl-1"), { target: { value: "g-1" } });
    expect(onUpdatePartTemplate).toHaveBeenCalledWith("tpl-1", { groupId: "g-1" });
    fireEvent.click(screen.getByTestId("modal-delete-template-tpl-1"));
    expect(onDeletePartTemplate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("modal-confirm-delete-template-tpl-1"));
    expect(onDeletePartTemplate).toHaveBeenCalledWith("tpl-1");
  });

  it("permet de configurer les paramètres visuels/fonctionnels et les règles intelligentes de mots", () => {
    const onUpdateWordColor = vi.fn();
    const onUpdateWordStyle = vi.fn();
    const onCreateWordRule = vi.fn();
    const onUpdateWordRule = vi.fn();
    const onDeleteWordRule = vi.fn();
    const wordNorm = normalizeAr("اللَّهِ");
    const encoded = encodeURIComponent(wordNorm);

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words: ["بِسْمِ", "اللَّهِ"] }}
        globalWordColors={{ [wordNorm]: "#ffd166" }}
        globalWordStyles={{ [wordNorm]: { color: "#ffd166", bgMode: "soft", underline: "solid", border: "none", icon: "★", label: "Nom divin", hideMode: "none" } }}
        onUpdateWordStyle={onUpdateWordStyle}
        globalWordRules={[{ id: "r-1", matchType: "root", pattern: "رحم", color: "#5bc8f5", hideMode: "none" }]}
        onCreateWordRule={onCreateWordRule}
        onUpdateWordRule={onUpdateWordRule}
        onDeleteWordRule={onDeleteWordRule}
        globalPartGroups={[{ id: "g-1", name: "Noms divins", color: "#ffd166" }]}
        selectedColor="#5bc8f5"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={onUpdateWordColor}
        onClearAllWordColors={vi.fn()}
      />
    );

    // Toggle preset style panel and apply a stylized word click
    fireEvent.click(screen.getByTestId("modal-toggle-word-style-options"));
    fireEvent.change(screen.getByTestId("modal-word-preset-border"), { target: { value: "pill" } });
    fireEvent.change(screen.getByTestId("modal-word-preset-hide-mode"), { target: { value: "blur" } });
    fireEvent.click(screen.getByTestId("modal-ayat-word-0"));
    expect(onUpdateWordColor).toHaveBeenCalledWith("بِسْمِ", "#5bc8f5");
    expect(onUpdateWordStyle).toHaveBeenCalledWith("بِسْمِ", expect.objectContaining({
      color: "#5bc8f5",
      border: "pill",
      hideMode: "blur",
    }));

    // Edit style of existing saved word
    fireEvent.click(screen.getByTestId(`modal-edit-word-style-${encoded}`));
    fireEvent.change(screen.getByTestId(`modal-word-style-${encoded}-underline`), { target: { value: "wavy" } });
    expect(onUpdateWordStyle).toHaveBeenCalledWith(wordNorm, expect.objectContaining({
      color: "#ffd166",
      underline: "wavy",
    }));

    // Create a smart rule (prefix + mask + bold + icon)
    fireEvent.change(screen.getByTestId("modal-rule-match-type"), { target: { value: "prefix" } });
    fireEvent.change(screen.getByTestId("modal-rule-pattern-input"), { target: { value: "ال" } });
    fireEvent.change(screen.getByTestId("modal-rule-underline"), { target: { value: "dotted" } });
    fireEvent.change(screen.getByTestId("modal-rule-hide-mode"), { target: { value: "mask" } });
    fireEvent.change(screen.getByTestId("modal-rule-icon"), { target: { value: "✦" } });
    fireEvent.click(screen.getByTestId("modal-rule-bold"));
    fireEvent.change(screen.getByTestId("modal-rule-label"), { target: { value: "Défini" } });
    fireEvent.change(screen.getByTestId("modal-rule-group"), { target: { value: "g-1" } });
    fireEvent.click(screen.getByTestId("modal-create-word-rule-submit"));
    expect(onCreateWordRule).toHaveBeenCalledWith(expect.objectContaining({
      matchType: "prefix",
      pattern: "ال",
      underline: "dotted",
      hideMode: "mask",
      icon: "✦",
      bold: true,
      label: "Défini",
      groupId: "g-1",
    }));

    // Edit and delete existing smart rule (2-step)
    fireEvent.change(screen.getByTestId("modal-edit-rule-hide-r-1"), { target: { value: "blur" } });
    expect(onUpdateWordRule).toHaveBeenCalledWith("r-1", { hideMode: "blur" });
    fireEvent.click(screen.getByTestId("modal-delete-rule-r-1"));
    expect(onDeleteWordRule).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("modal-confirm-delete-rule-r-1"));
    expect(onDeleteWordRule).toHaveBeenCalledWith("r-1");
  });

  it("permet de choisir la portée de mise en avant des mêmes racines (verset, page, hizb)", () => {
    const onRootHighlightScopeChange = vi.fn();
    const onSelectedHighlightRootChange = vi.fn();

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        rootHighlightScope="page"
        onRootHighlightScopeChange={onRootHighlightScopeChange}
        selectedHighlightRoot="رحم"
        onSelectedHighlightRootChange={onSelectedHighlightRootChange}
      />
    );

    expect(screen.getByTestId("modal-root-scope-page").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("modal-root-scope-ayat"));
    expect(onRootHighlightScopeChange).toHaveBeenCalledWith("ayat");
    fireEvent.click(screen.getByTestId("modal-root-scope-hizb"));
    expect(onRootHighlightScopeChange).toHaveBeenCalledWith("hizb");
    fireEvent.click(screen.getByTestId("modal-root-scope-none"));
    expect(onRootHighlightScopeChange).toHaveBeenCalledWith("none");
    fireEvent.click(screen.getByTestId("modal-clear-focused-root"));
    expect(onSelectedHighlightRootChange).toHaveBeenCalledWith(null);
  });

  it("affiche les sourates et versets d'occurrence dans MOTS ENREGISTRÉS, permet de scanner le Coran et de naviguer vers un verset", async () => {
    const wordAllah = normalizeAr("اللَّهُ");
    const wordMercy = normalizeAr("الرَّحِيمِ");
    const wordAbsent = normalizeAr("مَلِكِ");
    const encodedAllah = encodeURIComponent(wordAllah);
    const encodedMercy = encodeURIComponent(wordMercy);
    const encodedAbsent = encodeURIComponent(wordAbsent);

    const surahs = [
      { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 3 },
      { number: 112, englishName: "Al-Ikhlas", name: "الإخلاص", numberOfAyahs: 2 },
    ];
    const loadedFatihah = [
      { numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
      { numberInSurah: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
      { numberInSurah: 3, text: "الرَّحْمَٰنِ الرَّحِيمِ" },
    ];
    const ikhlasSimple = [
      { num: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ" },
      { num: 2, text: "اللَّهُ اللَّهُ الصَّمَدُ" },
    ];
    const loadSurahText = vi.fn(async (surahNum) => (surahNum === 112 ? ikhlasSimple : []));
    const loadSurahAyats = vi.fn(async (surahNum) => (surahNum === 112 ? { ayahs: ikhlasSimple.map((a) => ({ numberInSurah: a.num, text: a.text })) } : { ayahs: [] }));

    const { rerender } = render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words: ["بِسْمِ", "اللَّهِ", "الرَّحْمَٰنِ", "الرَّحِيمِ"] }}
        surahs={surahs}
        loadedSurahNum={1}
        loadedAyats={loadedFatihah}
        loadSurahAyats={loadSurahAyats}
        loadSurahText={loadSurahText}
        globalWordColors={{
          [wordAllah]: "#5bc8f5",
          [wordMercy]: "#6fcf9a",
          [wordAbsent]: "#ffd166",
        }}
        selectedColor="#5bc8f5"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={vi.fn()}
      />
    );

    // Deduplicated occurrence in loaded Surah 1 (ayatTarget + loadedFatihah both have 1:1)
    const occMercy = screen.getByTestId(`modal-word-occurrences-${encodedMercy}`);
    expect(occMercy.textContent).toContain("2 occ.");
    expect(occMercy.textContent).toContain("S.1 Al-Fatihah");
    expect(occMercy.textContent).toContain("v.1");
    expect(occMercy.textContent).toContain("v.3");

    // Absent word shows honest fallback for currently loaded surah
    expect(screen.getByTestId(`modal-word-occurrences-${encodedAbsent}`).textContent).toContain("Aucune occurrence dans S.1");

    // Scan remaining surahs via lightweight loadSurahText
    fireEvent.click(screen.getByTestId("modal-scan-all-surahs-occurrences"));
    expect(await screen.findByText(/2 sourates analysées/)).toBeTruthy();
    expect(loadSurahText).toHaveBeenCalledWith(112);

    // Cross-surah occurrences & repeat count (S.1 v.1 + S.112 v.1 + S.112 v.2 ×2 = 4)
    const occAllah = screen.getByTestId(`modal-word-occurrences-${encodedAllah}`);
    expect(occAllah.textContent).toContain("4 occ.");
    expect(occAllah.textContent).toContain("S.1 Al-Fatihah");
    expect(occAllah.textContent).toContain("S.112 Al-Ikhlas");
    expect(occAllah.textContent).toContain("v.2 ×2");

    // Clicking an occurrence verse selects that surah and verse in the modal selector
    fireEvent.click(screen.getByTestId(`modal-word-occurrence-${encodedAllah}-112-2`));
    expect(screen.getByTestId("modal-select-surah").value).toBe("112");
    expect(screen.getByTestId("modal-select-ayat").value).toBe("2");

    // Hidden when UI Editor disables savedWordOccurrences
    rerender(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        surahs={surahs}
        loadedSurahNum={1}
        loadedAyats={loadedFatihah}
        loadSurahAyats={loadSurahAyats}
        loadSurahText={loadSurahText}
        showSavedWordOccurrences={false}
        globalWordColors={{ [wordMercy]: "#6fcf9a" }}
        selectedColor="#5bc8f5"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={vi.fn()}
      />
    );
    expect(screen.queryByTestId(`modal-word-occurrences-${encodedMercy}`)).toBeNull();
    expect(screen.queryByTestId("modal-scan-all-surahs-occurrences")).toBeNull();
  });

  it("permet de déplier et replier les occurrences lorsque la liste dépasse le seuil compact", () => {
    const wordNorm = normalizeAr("اللَّهُ");
    const encoded = encodeURIComponent(wordNorm);
    const loadedMany = Array.from({ length: 8 }, (_, idx) => ({
      numberInSurah: idx + 1,
      text: `قُلْ اللَّهُ ${idx + 1}`,
    }));

    render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        surahs={[{ number: 2, englishName: "Al-Baqarah", name: "البقرة", numberOfAyahs: 8 }]}
        loadedSurahNum={2}
        loadedAyats={loadedMany}
        globalWordColors={{ [wordNorm]: "#ffd166" }}
        selectedColor="#ffd166"
        onSelectedColorChange={vi.fn()}
        onUpdateWordColor={vi.fn()}
      />
    );

    expect(screen.queryByTestId(`modal-word-occurrence-${encoded}-2-8`)).toBeNull();
    const toggleBtn = screen.getByTestId(`modal-word-occurrences-toggle-${encoded}`);
    expect(toggleBtn.textContent).toContain("Voir tout (+2)");

    fireEvent.click(toggleBtn);
    expect(screen.getByTestId(`modal-word-occurrence-${encoded}-2-8`)).toBeTruthy();
    expect(screen.getByTestId(`modal-word-occurrences-toggle-${encoded}`).textContent).toBe("Réduire");

    fireEvent.click(screen.getByTestId(`modal-word-occurrences-toggle-${encoded}`));
    expect(screen.queryByTestId(`modal-word-occurrence-${encoded}-2-8`)).toBeNull();
  });

  it("permet de créer des groupes de versets, d'y ajouter/retirer des versets, de les modifier et de les supprimer", async () => {
    const onCreateVerseGroup = vi.fn();
    const onUpdateVerseGroup = vi.fn();
    const onDeleteVerseGroup = vi.fn();
    const onToggleAyatInVerseGroup = vi.fn();

    const surahs = [
      { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 2 },
      { number: 112, englishName: "Al-Ikhlas", name: "الإخلاص", numberOfAyahs: 2 },
    ];
    const verseGroups = [
      {
        id: "vg-1",
        name: "Patience",
        color: "#c878ff",
        ayats: [{ surahNum: 1, surahEn: "Al-Fatihah", ayatNum: 1, text: "بِسْمِ اللَّهِ" }],
      },
    ];
    const loadSurahText = vi.fn(async (surahNum) => (
      surahNum === 112
        ? [{ num: 1, text: "قُلْ هُوَ اللَّهُ أَحَدٌ" }, { num: 2, text: "اللَّهُ الصَّمَدُ" }]
        : []
    ));

    const { rerender } = render(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="groups"
        ayatTarget={{ surahNum: 1, ayatNum: 1, ayatKey: "1:1", words: ["بِسْمِ", "اللَّهِ"] }}
        surahs={surahs}
        loadSurahText={loadSurahText}
        verseGroups={verseGroups}
        onCreateVerseGroup={onCreateVerseGroup}
        onUpdateVerseGroup={onUpdateVerseGroup}
        onDeleteVerseGroup={onDeleteVerseGroup}
        onToggleAyatInVerseGroup={onToggleAyatInVerseGroup}
      />
    );

    // Create a new verse group with chosen color
    fireEvent.change(screen.getByTestId("modal-create-verse-group-name-input"), { target: { value: "Douas" } });
    fireEvent.click(screen.getByTestId("modal-create-verse-group-swatch-6fcf9a"));
    fireEvent.click(screen.getByTestId("modal-create-verse-group-submit"));
    expect(onCreateVerseGroup).toHaveBeenCalledWith("Douas", "#6fcf9a");

    // Rename & recolor existing verse group
    fireEvent.change(screen.getByTestId("modal-edit-verse-group-name-vg-1"), { target: { value: "Rappel" } });
    expect(onUpdateVerseGroup).toHaveBeenCalledWith("vg-1", { name: "Rappel" });
    fireEvent.change(screen.getByTestId("modal-edit-verse-group-color-vg-1"), { target: { value: "#5bc8f5" } });
    expect(onUpdateVerseGroup).toHaveBeenCalledWith("vg-1", { color: "#5bc8f5" });

    // One-click toggle current verse (already in vg-1 -> removes it)
    fireEvent.click(screen.getByTestId("modal-verse-group-toggle-current-vg-1"));
    expect(onToggleAyatInVerseGroup).toHaveBeenCalledWith(
      "vg-1",
      expect.objectContaining({ surahNum: 1, ayatNum: 1, surahEn: "Al-Fatihah" })
    );

    // Expand group, pick another surah/verse (112:2), and add it
    fireEvent.click(screen.getByTestId("modal-toggle-verse-group-vg-1"));
    expect(screen.getByTestId("modal-verse-group-ayats-vg-1").textContent).toContain("S.1 Al-Fatihah · v.1");
    fireEvent.change(screen.getByTestId("modal-verse-group-pick-surah-vg-1"), { target: { value: "112" } });
    fireEvent.change(screen.getByTestId("modal-verse-group-pick-ayat-vg-1"), { target: { value: "2" } });
    fireEvent.click(screen.getByTestId("modal-verse-group-add-ayat-vg-1"));
    expect(await screen.findByText(/S\.112 Al-Ikhlas · v\.2 ajouté/)).toBeTruthy();
    expect(loadSurahText).toHaveBeenCalledWith(112);
    expect(onToggleAyatInVerseGroup).toHaveBeenCalledWith(
      "vg-1",
      expect.objectContaining({ surahNum: 112, ayatNum: 2, surahEn: "Al-Ikhlas", text: "اللَّهُ الصَّمَدُ" })
    );

    // Remove existing verse from inside expanded group
    fireEvent.click(screen.getByTestId("modal-verse-group-remove-vg-1-1-1"));
    expect(onToggleAyatInVerseGroup).toHaveBeenCalledWith("vg-1", verseGroups[0].ayats[0]);

    // 2-step inline delete confirmation (no window.confirm)
    fireEvent.click(screen.getByTestId("modal-delete-verse-group-vg-1"));
    fireEvent.click(screen.getByTestId("modal-cancel-delete-verse-group-vg-1"));
    expect(onDeleteVerseGroup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("modal-delete-verse-group-vg-1"));
    fireEvent.click(screen.getByTestId("modal-confirm-delete-verse-group-vg-1"));
    expect(onDeleteVerseGroup).toHaveBeenCalledWith("vg-1");

    // Quick-add selector in Couleurs globales tab
    fireEvent.click(screen.getByTestId("modal-tab-global-colors"));
    fireEvent.change(screen.getByTestId("modal-ayat-add-to-verse-group"), { target: { value: "vg-1" } });
    expect(onToggleAyatInVerseGroup).toHaveBeenCalledTimes(4);

    // Hidden when UI Editor disables verseGroupsPanel
    rerender(
      <GlobalWordColorsModal
        isOpen
        onClose={vi.fn()}
        initialTab="groups"
        showVerseGroups={false}
        verseGroups={verseGroups}
        onCreateVerseGroup={onCreateVerseGroup}
      />
    );
    expect(screen.queryByTestId("modal-verse-groups-section")).toBeNull();
  });
});
