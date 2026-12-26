// @vitest-environment jsdom
import React from "react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { store } from "../src/store.js";

vi.mock("../src/utils/reciterAudio.js", () => ({
  fetchSurahSimple: vi.fn(async (surahNum) => {
    if (surahNum === 1) {
      return [
        { num: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ" },
        { num: 2, text: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ" },
      ];
    }
    return [];
  }),
  fetchSurahs: vi.fn(async () => []),
}));

import { ConcordancePage } from "../src/components/pages/ConcordancePage.jsx";

const originalScrollToDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollTo");

afterEach(() => {
  cleanup();
  if (originalScrollToDescriptor) {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", originalScrollToDescriptor);
  } else {
    delete HTMLElement.prototype.scrollTo;
  }
});

describe("ConcordancePage regression — highlightText with fetchSurahSimple array cache", () => {
  it("renders matching ayats when the result container has no scrollTo API", async () => {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    render(
      <Provider store={store}>
        <ConcordancePage
          surahs={[{ number: 1, englishName: "Al-Faatiha", name: "الفاتحة" }]}
          onNavigate={vi.fn()}
          collections={[]}
          onOpenCollModal={vi.fn()}
          ayatInCollectionsFn={() => []}
          initialQuery="الحمد"
        />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/الْحَمْدُ/)).toBeTruthy();
    });
    expect(document.body.textContent).toContain("الْحَمْدُ");
    expect(document.body.textContent).toContain("الْعَالَمِينَ");
    // Must not render the wrong verse (index shift bug)
    expect(document.body.textContent).not.toContain("بِسْمِ");
  });

  it("reloads linked ayats on cloud restore and writes empty array with sync event when cleared", async () => {
    const onUpdated = vi.fn();
    window.addEventListener("quran:preferences-updated", onUpdated);
    try {
      render(
        <Provider store={store}>
          <ConcordancePage
            surahs={[{ number: 1, englishName: "Al-Faatiha", name: "الفاتحة" }]}
            onNavigate={vi.fn()}
            collections={[]}
            onOpenCollModal={vi.fn()}
            ayatInCollectionsFn={() => []}
          />
        </Provider>
      );

      localStorage.setItem(
        "quran_concordLinks",
        JSON.stringify([{ key: "1:2", surahNum: 1, surahEn: "Al-Faatiha", ayatNum: 2, text: "الْحَمْدُ" }])
      );
      window.dispatchEvent(new Event("quran:preferences-restored"));

      await waitFor(() => {
        expect(screen.getByText(/AYATS LIÉS · 1/)).toBeTruthy();
      });

      screen.getByText("EFFACER TOUS LES LIENS").click();
      await waitFor(() => {
        expect(localStorage.getItem("quran_concordLinks")).toBe("[]");
      });
      expect(onUpdated).toHaveBeenCalled();
    } finally {
      window.removeEventListener("quran:preferences-updated", onUpdated);
      localStorage.removeItem("quran_concordLinks");
    }
  });
});
