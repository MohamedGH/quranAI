// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const mockState = vi.hoisted(() => ({
  ui: {
    tajweedPalette: "classic",
    tajweedCustomColors: {},
    showShadda: false,
    tajweedColorsEnabled: true,
  },
}));

vi.mock("react-redux", () => ({
  useSelector: (selector) => selector(mockState),
}));

import {
  ArabicHighlighted,
  PlayingArabicHighlighted,
} from "../src/components/common/ArabicHighlighted.jsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete window.__quranMainAudio;
  delete window.__quranPartAudio;
  delete window.__quranLocalAudio;
});

const disabledTajweed = {
  showQalqala: false,
  showMadd: false,
  showIzhar: false,
  showIdgham: false,
  showIkhfa: false,
  showIqlab: false,
  showGhunnah: false,
  showShadda: false,
  showTajweedTone: false,
};

describe("Arabic highlighted text DOM footprint", () => {
  it("renders plain text without per-character spans when Tajweed styling is disabled", () => {
    const text = "بِسْمِ اللَّهِ الرَّحْمَٰنِ";
    const { container } = render(
      <ArabicHighlighted text={text} {...disabledTajweed} />
    );
    const arabic = container.querySelector(".ayat-arabic");

    expect(arabic?.textContent).toBe(text);
    expect(arabic?.querySelectorAll(".char-span")).toHaveLength(0);
    expect(arabic?.children).toHaveLength(0);
  });

  it("wraps only characters that actually receive a Tajweed style", () => {
    const text = "رَّب";
    const { container } = render(
      <ArabicHighlighted
        text={text}
        {...disabledTajweed}
        showShadda
      />
    );
    const arabic = container.querySelector(".ayat-arabic");
    const styledCharacters = Array.from(arabic?.querySelectorAll(".char-span") || []);

    expect(arabic?.textContent).toBe(text);
    expect(styledCharacters.map((node) => node.textContent)).toEqual(["ر", "َ", "ّ"]);
    expect(styledCharacters.some((node) => node.textContent === "ب")).toBe(false);
  });

  it("preserves one span per timestamp character during letter-by-letter playback", () => {
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const timestamps = {
      words: [{
        chars: [
          { char: "ر", start: 0, end: 100 },
          { char: "ب", start: 100, end: 200 },
        ],
      }],
    };
    const { container } = render(
      <PlayingArabicHighlighted
        text="رب"
        timestamps={timestamps}
        mode="main"
        {...disabledTajweed}
      />
    );
    const spans = Array.from(container.querySelectorAll(".ayat-arabic .char-span"));

    expect(spans).toHaveLength(2);
    expect(spans.map((node) => node.textContent).join("")).toBe("رب");
  });
});
