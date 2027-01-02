// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const mockState = vi.hoisted(() => ({
  selectorCalls: 0,
  ui: {
    tajweedPalette: "classic",
    tajweedCustomColors: {},
    showShadda: false,
    tajweedColorsEnabled: true,
  },
}));

vi.mock("react-redux", () => ({
  useSelector: (selector) => {
    mockState.selectorCalls += 1;
    return selector(mockState);
  },
}));

import {
  ArabicHighlighted,
  ArabicHighlightedStatic,
  PlayingArabicHighlighted,
} from "../src/components/common/ArabicHighlighted.jsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  mockState.selectorCalls = 0;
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

const intersectionObservers = [];

class MockIntersectionObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.targets = new Set();
    intersectionObservers.push(this);
  }

  observe(target) {
    this.targets.add(target);
  }

  unobserve(target) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }

  emit(target, isIntersecting) {
    this.callback([{ target, isIntersecting }]);
  }
}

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

  it("keeps all Arabic text while releasing off-screen Tajweed character spans", async () => {
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    intersectionObservers.length = 0;

    const text = "رَّبِّ الْعَالَمِينَ";
    const { container } = render(
      <div className="ayat-scroll">
        <ArabicHighlightedStatic
          text={text}
          {...disabledTajweed}
          showShadda
          palette="classic"
          customColors={{}}
          tajweedColorsEnabled
          deferTajweedUntilVisible
        />
      </div>
    );

    const arabic = container.querySelector(".ayat-arabic");
    expect(intersectionObservers).toHaveLength(1);
    expect(intersectionObservers[0].options).toMatchObject({
      root: container.querySelector(".ayat-scroll"),
      rootMargin: "700px 0px",
    });
    expect(arabic?.textContent).toBe(text);
    expect(arabic?.dataset.tajweedRendered).toBe("false");
    expect(arabic?.dataset.tajweedDeferred).toBe("true");
    expect(arabic?.querySelectorAll(".char-span")).toHaveLength(0);

    await act(async () => {
      intersectionObservers[0].emit(arabic, true);
    });
    expect(arabic?.dataset.tajweedRendered).toBe("true");
    expect(arabic?.textContent).toBe(text);
    expect(arabic?.querySelectorAll(".char-span").length).toBeGreaterThan(0);

    await act(async () => {
      intersectionObservers[0].emit(arabic, false);
    });
    expect(arabic?.dataset.tajweedRendered).toBe("false");
    expect(arabic?.textContent).toBe(text);
    expect(arabic?.querySelectorAll(".char-span")).toHaveLength(0);
  });

  it("shares one visibility observer and avoids per-row Redux subscriptions", () => {
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    intersectionObservers.length = 0;
    mockState.selectorCalls = 0;

    render(
      <div className="ayat-scroll">
        <ArabicHighlightedStatic text="بِسْمِ اللَّهِ" deferTajweedUntilVisible />
        <ArabicHighlightedStatic text="الرَّحْمَٰنِ الرَّحِيمِ" deferTajweedUntilVisible />
      </div>
    );

    expect(intersectionObservers).toHaveLength(1);
    expect(intersectionObservers[0].targets.size).toBe(2);
    expect(mockState.selectorCalls).toBe(0);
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

    const { container: embeddedContainer } = render(
      <div className="ayat-arabic" data-letter-highlight-playing="true">
        <PlayingArabicHighlighted
          className="playing-arabic-inline-text"
          text="رب"
          timestamps={timestamps}
          mode="main"
          {...disabledTajweed}
        />
      </div>
    );
    expect(embeddedContainer.querySelectorAll(".ayat-arabic")).toHaveLength(1);
    const embeddedText = embeddedContainer.querySelector(".playing-arabic-inline-text");
    expect(embeddedText).not.toBeNull();
    expect(embeddedText?.querySelectorAll(".char-span")).toHaveLength(2);
  });

  it("wraps words with data-ayat-word-index only when wrapWordsWithIndex is enabled and keeps spaces outside", () => {
    const text = "رَّبِّ الْعَالَمِينَ";
    const { container: plainContainer } = render(
      <ArabicHighlightedStatic text={text} {...disabledTajweed} wrapWordsWithIndex />
    );
    const plainWords = Array.from(plainContainer.querySelectorAll("[data-ayat-word-index]"));
    expect(plainWords.map((n) => n.textContent)).toEqual(["رَّبِّ", "الْعَالَمِينَ"]);
    expect(plainWords.map((n) => n.getAttribute("data-ayat-word-index"))).toEqual(["0", "1"]);
    expect(plainContainer.querySelector(".ayat-arabic")?.textContent).toBe(text);

    const { container: tajContainer } = render(
      <ArabicHighlightedStatic
        text={text}
        {...disabledTajweed}
        showShadda
        palette="classic"
        customColors={{}}
        tajweedColorsEnabled
        wrapWordsWithIndex
      />
    );
    const tajWords = Array.from(tajContainer.querySelectorAll("[data-ayat-word-index]"));
    expect(tajWords.map((n) => n.textContent)).toEqual(["رَّبِّ", "الْعَالَمِينَ"]);
    expect(tajWords[0].querySelectorAll(".char-span").length).toBeGreaterThan(0);
    expect(tajContainer.querySelector(".ayat-arabic")?.textContent).toBe(text);
  });

  it("highlights silencedWordIndices on ArabicHighlightedStatic and PlayingArabicHighlighted without altering flat char-span indexing", () => {
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const text = "رَّبِّ الْعَالَمِينَ";
    const { container: staticContainer } = render(
      <ArabicHighlightedStatic
        text={text}
        {...disabledTajweed}
        silencedWordIndices={[1]}
        silenceMode="skip"
        isGlobalSilence={true}
      />
    );
    const word0 = staticContainer.querySelector('[data-ayat-word-index="0"]');
    const word1 = staticContainer.querySelector('[data-ayat-word-index="1"]');
    expect(word0?.className).toBe("");
    expect(word0?.getAttribute("data-silenced")).toBeNull();
    expect(word1?.className).toContain("is-silenced-word");
    expect(word1?.className).toContain("is-global-silenced-word");
    expect(word1?.className).toContain("ayat-word-silenced");
    expect(word1?.getAttribute("data-silenced")).toBe("true");
    expect(word1?.getAttribute("data-global-silenced")).toBe("true");
    expect(word1?.getAttribute("data-silence-mode")).toBe("skip");
    expect(word1?.querySelector(".silenced-word-inline-badge")?.textContent).toBe("🔇");

    // Empty silencedWordIndices preserves zero-span optimization
    const { container: flatContainer } = render(
      <ArabicHighlightedStatic text={text} {...disabledTajweed} silencedWordIndices={[]} />
    );
    expect(flatContainer.querySelector(".ayat-arabic")?.children).toHaveLength(0);

    // PlayingArabicHighlighted keeps exact flat .char-span count even with silenced badge rendered outside .char-span
    const timestamps = {
      words: [
        { chars: [{ char: "ر", start: 0, end: 100 }, { char: "ب", start: 100, end: 200 }] },
        { chars: [{ char: "ا", start: 200, end: 300 }, { char: "ل", start: 300, end: 400 }] },
      ],
    };
    const { container: playingContainer } = render(
      <PlayingArabicHighlighted
        text="رب ال"
        timestamps={timestamps}
        mode="main"
        {...disabledTajweed}
        silencedWordIndices={[1]}
        silenceMode="mute"
        isGlobalSilence={true}
      />
    );
    expect(playingContainer.querySelectorAll(".ayat-arabic .char-span")).toHaveLength(4);
    const playingWord1 = playingContainer.querySelector('[data-ayat-word-index="1"]');
    expect(playingWord1?.className).toContain("is-silenced-word");
    expect(playingWord1?.getAttribute("data-silenced")).toBe("true");
    expect(playingWord1?.querySelector(".silenced-word-inline-badge")?.classList.contains("char-span")).toBe(false);
  });
});

