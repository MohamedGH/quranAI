// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { InlineWordDiscovery } from "../src/components/common/InlineWordDiscovery.jsx";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("Inline audio mute mode (requires loaded timestamps)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders interactive words with mute badges and fires audioMuteState callbacks", () => {
    const words = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ", "ٱلرَّحِيمِ"];
    const onToggleMuteWord = vi.fn();
    const onTogglePlay = vi.fn();
    const onToggleSilenceMode = vi.fn();
    const onMuteAll = vi.fn();
    const onClearAll = vi.fn();
    const onClose = vi.fn();

    const { getByTestId, queryByTestId } = render(
      <InlineWordDiscovery
        ayatNum={1}
        mode="audioMute"
        words={words}
        animEnabled={false}
        audioMuteState={{
          isPlaying: false,
          hasTimestamps: true,
          silencedSet: new Set([1, 3]),
          silenceMode: "mute",
          onToggleMuteWord,
          onTogglePlay,
          onToggleSilenceMode,
          onMuteAll,
          onClearAll,
          onClose,
        }}
      />
    );

    expect(queryByTestId("inline-audio-mute-panel-1")).not.toBeNull();
    expect(queryByTestId("inline-audio-mute-bar-1")).not.toBeNull();
    expect(getByTestId("inline-audio-mute-progress-1").textContent).toContain("2/4 mots muets");
    expect(getByTestId("inline-audio-mute-progress-1").textContent).toContain("✓ TS");

    expect(getByTestId("inline-mute-word-1-0").getAttribute("data-silenced")).toBe("false");
    expect(getByTestId("inline-mute-word-1-1").getAttribute("data-silenced")).toBe("true");
    expect(queryByTestId("inline-mute-badge-1-0")).toBeNull();
    expect(queryByTestId("inline-mute-badge-1-1")).not.toBeNull();

    fireEvent.click(getByTestId("inline-mute-word-1-2"));
    expect(onToggleMuteWord).toHaveBeenCalledWith(2);

    fireEvent.click(getByTestId("inline-audio-mute-play-1"));
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    fireEvent.click(getByTestId("inline-audio-mute-mode-1"));
    expect(onToggleSilenceMode).toHaveBeenCalledTimes(1);

    fireEvent.click(getByTestId("inline-audio-mute-all-1"));
    expect(onMuteAll).toHaveBeenCalledTimes(1);

    fireEvent.click(getByTestId("inline-audio-mute-clear-1"));
    expect(onClearAll).toHaveBeenCalledTimes(1);

    fireEvent.click(getByTestId("inline-audio-mute-close-1"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("docks audio mute controls into the narrow-screen right rail while keeping progress inline", () => {
    const dockEl = document.createElement("aside");
    dockEl.id = "ayat-inline-right-dock";
    document.body.appendChild(dockEl);

    const { container, unmount } = render(
      <InlineWordDiscovery
        ayatNum={2}
        mode="audioMute"
        words={["ٱلْحَمْدُ", "لِلَّهِ"]}
        animEnabled={false}
        dockSubControlsToEl={dockEl}
        audioMuteState={{
          isPlaying: true,
          hasTimestamps: true,
          silencedSet: new Set([0]),
          silenceMode: "skip",
          onToggleMuteWord: vi.fn(),
          onTogglePlay: vi.fn(),
          onToggleSilenceMode: vi.fn(),
          onMuteAll: vi.fn(),
          onClearAll: vi.fn(),
          onClose: vi.fn(),
        }}
      />
    );

    expect(container.querySelector('[data-testid="inline-audio-mute-progress-2"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="inline-audio-mute-play-2"]')).toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-right-dock-audio-mute-2"]')).not.toBeNull();
    expect(dockEl.querySelector('[data-testid="inline-audio-mute-play-2"]')?.textContent).toContain("Pause");
    expect(dockEl.querySelector('[data-testid="inline-audio-mute-mode-2"]')?.textContent).toContain("Saut");

    unmount();
    dockEl.remove();
  });

  it("enforces the loaded timestamps constraint and reuses customSilencedWordsMap + startRaf muting in App.jsx", () => {
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    // Strict timestamp gate + on-demand timestamp loader fallback
    expect(appSrc).toContain("const hasTsHere = hasAyatTimestamps(ts);");
    expect(appSrc).toContain("const isAudioMuteModeHere = Boolean(inlineAudioMuteByAyat[ayatCompositeKey]) && hasTsHere;");
    expect(appSrc).toContain("const handleToggleInlineAudioMute = useCallback(async");
    expect(appSrc).toContain("if (inlineAudioMuteByAyatRef.current[ayatCompositeKey] && hasTsHere)");
    expect(appSrc).toContain("loadTimestampsForSurah(ayatSurahNum, recitatorId)");
    expect(appSrc).toContain('data-testid={`inline-audio-mute-toggle-${ayat.numberInSurah}`}');
    expect(appSrc).toContain('data-ts-ready={hasTsHere ? "true" : "false"}');

    // Keeps interactive word nodes visible while playing so words can be muted/unmuted live
    expect(appSrc).toContain("if (isPlaying && ts && enableLetterByLetter && !isAudioMuteModeHere)");
    expect(appSrc).toContain("currentInlineMuteIntervalsRef.current = inlineAudioMuteByAyat[ldKey]");
    expect(appSrc).toContain("dispatch(playerActions.toggleCustomSilencedWord(");
    expect(appSrc).toContain("dispatch(playerActions.setCustomSilencedWords(");
    expect(appSrc).toContain("dispatch(playerActions.clearCustomSilencedWords(");
    expect(appSrc).toContain("inlineMuteInterval && silenceModeRef.current === \"skip\"");
    expect(appSrc).toContain("inlineMuteInterval && silenceModeRef.current !== \"skip\"");

    // Animated CSS with explicit properties and reduced-motion opt-out
    expect(cssSrc).toContain(".inline-audio-mute-bar {");
    expect(cssSrc).toContain(".ayat-word-node--audioMute.is-audio-active-word {");
    expect(cssSrc).toContain(".ayat-word-node--audioMute.is-silenced-word.is-audio-silenced-now");
    expect(cssSrc).toContain("@keyframes audioMutePulse {");
  });

  it("highlights global silenced words inside inline audio mute mode and pulses active global silenced words in App.jsx", () => {
    const words = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَٰنِ"];
    const { getByTestId } = render(
      <InlineWordDiscovery
        ayatNum={3}
        mode="audioMute"
        words={words}
        animEnabled={false}
        globalSilencedSet={new Set([2])}
        globalSilenceMode="skip"
        audioMuteState={{
          isPlaying: false,
          hasTimestamps: true,
          silencedSet: new Set([0]),
          silenceMode: "mute",
          onToggleMuteWord: vi.fn(),
          onTogglePlay: vi.fn(),
          onToggleSilenceMode: vi.fn(),
          onMuteAll: vi.fn(),
          onClearAll: vi.fn(),
          onClose: vi.fn(),
        }}
      />
    );

    const w0 = getByTestId("inline-mute-word-3-0");
    const w1 = getByTestId("inline-mute-word-3-1");
    const w2 = getByTestId("inline-mute-word-3-2");
    expect(w0.getAttribute("data-silenced")).toBe("true");
    expect(w0.className).toContain("is-silenced-word");
    expect(w1.getAttribute("data-silenced")).toBe("false");
    expect(w2.getAttribute("data-silenced")).toBe("true");
    expect(w2.getAttribute("data-global-silenced")).toBe("true");
    expect(w2.className).toContain("is-global-silenced-word");
    expect(getByTestId("inline-mute-badge-3-2")).toBeTruthy();

    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");
    expect(appSrc).toContain("const isGlobalSilenceActiveHere = Boolean(silenceWordsToRevise);");
    expect(appSrc).toContain("const activeGlobalSilenceInv = isGlobalSilenceActiveHere ? findActiveSilenceInterval(ms, currentSilenceIntervalsRef.current) : null;");
    expect(cssSrc).toContain(".is-silenced-word.is-audio-silenced-now,");
  });
});

