// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../src/utils/reciterAudio.js", () => ({
  fetchAyahMeta: vi.fn().mockResolvedValue(null),
}));

import { AideMemoireMode } from "../src/components/modes/AideMemoireMode.jsx";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderAideMemoire({ surahNum = 1, ayatNum = 1, subject = "" , setLData = vi.fn() } = {}) {
  const props = {
    ayat: { text: "بِسْمِ اللَّهِ", numberInSurah: ayatNum },
    surahNum,
    ld: { subject, highlight: "", unknownWords: [], pagePosition: null },
    setLData,
    clickMode: null,
    setClickMode: () => {},
  };
  return { ...render(<AideMemoireMode {...props} />), setLData };
}

describe("Mode Aide-mémoire — édition du sujet", () => {
  it("préserve le brouillon local pendant qu'une mise à jour cloud arrive", () => {
    const setLData = vi.fn();
    const { rerender } = renderAideMemoire({ subject: "Sujet initial", setLData });

    fireEvent.click(screen.getByRole("button", { name: "MODIFIER" }));
    const input = screen.getByPlaceholderText(/Tawakkul/);
    fireEvent.change(input, { target: { value: "Brouillon local" } });

    rerender(
      <AideMemoireMode
        ayat={{ text: "بِسْمِ اللَّهِ", numberInSurah: 1 }}
        surahNum={1}
        ld={{ subject: "Sujet reçu du cloud", highlight: "", unknownWords: [], pagePosition: null }}
        setLData={setLData}
        clickMode={null}
        setClickMode={() => {}}
      />
    );

    expect(screen.getByPlaceholderText(/Tawakkul/).value).toBe("Brouillon local");

    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(setLData).toHaveBeenCalledTimes(1);
    const updater = setLData.mock.calls[0][2];
    expect(updater({ subject: "Sujet reçu du cloud", retained: true })).toMatchObject({
      subject: "Brouillon local",
      retained: true,
    });
  });

  it("réinitialise le brouillon à partir du sujet du nouvel Ayat après fermeture de l'éditeur", () => {
    const { rerender } = renderAideMemoire({ surahNum: 1, ayatNum: 1, subject: "Sujet du premier Ayat" });

    fireEvent.click(screen.getByRole("button", { name: "MODIFIER" }));
    fireEvent.change(screen.getByPlaceholderText(/Tawakkul/), {
      target: { value: "Ancien brouillon" },
    });
    fireEvent.click(screen.getByRole("button", { name: "FERMER" }));

    rerender(
      <AideMemoireMode
        ayat={{ text: "الْحَمْدُ لِلَّهِ", numberInSurah: 2 }}
        surahNum={1}
        ld={{ subject: "Sujet du deuxième Ayat", highlight: "", unknownWords: [], pagePosition: null }}
        setLData={() => {}}
        clickMode={null}
        setClickMode={() => {}}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "MODIFIER" }));
    expect(screen.getByPlaceholderText(/Tawakkul/).value).toBe("Sujet du deuxième Ayat");
  });
});
