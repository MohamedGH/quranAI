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
});

