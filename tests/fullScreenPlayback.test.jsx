// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { Provider } from "react-redux";
import { PartAudioPlayer } from "../src/components/audio/PartAudioPlayer.jsx";
import { AyatFullScreenModal } from "../src/components/common/AyatFullScreenModal.jsx";
import { SUBMENU_OPEN_DURATION_MS } from "../src/components/common/AnimatedWrappers.jsx";
import { Submenu } from "../src/components/modes/Submenu.jsx";
import { store, uiActions, playerActions } from "../src/store.js";
import {
  FULLSCREEN_AUDIO_STOP_EVENT,
  stopQuranAudioForFullscreen,
} from "../src/utils/fullScreenAudio.js";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  store.dispatch(uiActions.setSubmenuAnimationEnabled(true));
  store.dispatch(uiActions.setUiElementVisibility({ id: "ayatPlayBtn", visible: true }));
  store.dispatch(playerActions.setSilenceWordsToRevise(false));
  store.dispatch(playerActions.setSilenceMode("mute"));
});

describe("arrêt des lecteurs audio lors de l'ouverture du plein écran", () => {
  it("met en pause tous les éléments audio actifs et publie l'événement d'arrêt", () => {
    document.body.innerHTML = "<audio></audio><audio></audio>";
    const audios = Array.from(document.querySelectorAll("audio"));
    const pauseSpies = audios.map(audio => {
      Object.defineProperty(audio, "paused", { configurable: true, writable: true, value: false });
      return vi.spyOn(audio, "pause").mockImplementation(() => { audio.paused = true; });
    });
    const onStop = vi.fn();
    window.addEventListener(FULLSCREEN_AUDIO_STOP_EVENT, onStop);

    expect(stopQuranAudioForFullscreen()).toBe(2);
    expect(pauseSpies.every(spy => spy.mock.calls.length === 1)).toBe(true);
    expect(onStop).toHaveBeenCalledTimes(1);

    window.removeEventListener(FULLSCREEN_AUDIO_STOP_EVENT, onStop);
  });

  it("réinitialise le lecteur de partie lorsqu'il reçoit l'arrêt du plein écran", async () => {
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function play() {
      Object.defineProperty(this, "paused", { configurable: true, writable: true, value: false });
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function pause() {
      Object.defineProperty(this, "paused", { configurable: true, writable: true, value: true });
    });

    render(
      <PartAudioPlayer
        part={{ id: "part-audio-1", wordIndices: [0], startMs: 100, endMs: 900 }}
        words={["بِسْمِ"]}
        timestamps={null}
        audioUrl="/audio-test.mp3"
        chainMode="none"
      />
    );

    fireEvent.click(screen.getByTitle("Lire cette partie"));
    expect(await screen.findByTitle("Arrêter la lecture")).toBeTruthy();

    stopQuranAudioForFullscreen();
    expect(await screen.findByTitle("Lire cette partie")).toBeTruthy();
  });

  it("connecte l'arrêt global au passage du conteneur de l'application en plein écran", () => {
    const source = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    expect(source).toContain("stopQuranAudioForFullscreen()");
    expect(source).toContain("dispatch(playerActions.setIsMainPlaying(false))");
    expect(source).toContain('import { stopQuranAudioForFullscreen } from "./utils/fullScreenAudio.js";');
    expect(source).toContain("stopQuranAudioForFullscreen()");
  });

  it("applique en plein écran les transitions fluides de découpage, sous-menu et scroll post-animation", () => {
    vi.useFakeTimers();
    store.dispatch(uiActions.setSubmenuAnimationEnabled(true));

    const surah = { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 7 };
    const ayat = { number: 1, numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", page: 1, juz: 1 };
    const scrollIntoViewMock = vi.fn();

    const { rerender } = render(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );

    const submenuEl = document.getElementById("fs-submenu-section");
    expect(submenuEl).toBeTruthy();
    submenuEl.scrollIntoView = scrollIntoViewMock;

    // Collapse submenu smoothly then jump to it -> scroll waits for opening animation completion
    fireEvent.click(document.getElementById("btn-fs-toggle-submenu-collapse"));
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("closing");

    fireEvent.click(document.getElementById("btn-fs-jump-submenu"));
    expect(screen.getByTestId("animated-submenu").getAttribute("data-submenu-state")).toBe("opening");
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    vi.advanceTimersByTime(SUBMENU_OPEN_DURATION_MS + 20);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });

    // Enter part cutting mode -> fullscreen-selection-banner renders inside AnimatedCollapsible
    rerender(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          partSelectAyat={1}
          partSelectStep="start"
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );

    const collapsible = screen.getByTestId("fullscreen-selection-collapsible");
    expect(collapsible.getAttribute("data-collapsible-anim")).toBe("on");
    expect(collapsible.getAttribute("data-collapsible-state")).toBe("opening");
    expect(screen.getByTestId("fullscreen-selection-banner")).toBeTruthy();

    // Verify reduced motion disables animation and uses instant scroll behavior
    vi.stubGlobal("matchMedia", vi.fn((query) => ({
      matches: String(query).includes("prefers-reduced-motion: reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));
    scrollIntoViewMock.mockClear();
    fireEvent.click(document.getElementById("btn-fs-toggle-submenu-collapse"));
    fireEvent.click(document.getElementById("btn-fs-jump-submenu"));
    vi.advanceTimersByTime(0);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: "auto", block: "start" });

    const fsSource = readFileSync(resolve(cwd(), "src/components/common/AyatFullScreenModal.jsx"), "utf8");
    expect(fsSource).toContain("<AnimatedSubmenu isOpen={showSubmenu}>");
    expect(fsSource).toContain('testId="fullscreen-selection-collapsible"');
    expect(fsSource).toContain("getSubmenuAnimationDelayMs(storeSubmenuAnimEnabled)");
    expect(fsSource).toContain("getPostAnimationScrollBehavior()");
  });

  it("n'appelle pas importAyatTimestampsFile lors du clic sur SilenceReviseControl sans timestamps en plein écran", () => {
    const surah = { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 7 };
    const ayat = { number: 1, numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", page: 1, juz: 1 };
    const onLoadTimestamps = vi.fn((data) => {
      if (!data?.words) {
        throw new Error("Format JSON non reconnu : aucun tableau words contenant les timings n’a été trouvé.");
      }
    });
    const onFetchTimestamps = vi.fn(async () => null);

    render(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          timestamps={null}
          onLoadTimestamps={onLoadTimestamps}
          onFetchTimestamps={onFetchTimestamps}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );

    const silenceBtn = document.getElementById("btn-silence-revise");
    expect(silenceBtn).toBeTruthy();
    expect(() => fireEvent.click(silenceBtn)).not.toThrow();
    expect(onFetchTimestamps).toHaveBeenCalledTimes(1);
    expect(onLoadTimestamps).not.toHaveBeenCalled();

    const loadHintBtn = screen.getByRole("button", { name: "Charger" });
    expect(() => fireEvent.click(loadHintBtn)).not.toThrow();
    expect(onFetchTimestamps).toHaveBeenCalledTimes(2);
    expect(onLoadTimestamps).not.toHaveBeenCalled();

    const appSource = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    expect(appSource).toContain("onFetchTimestamps={async () =>");
    expect(appSource).toContain("isSyntheticOrDomEvent");

    const fsSource = readFileSync(resolve(cwd(), "src/components/common/AyatFullScreenModal.jsx"), "utf8");
    expect(fsSource).toContain("onLoadTimestamps={onFetchTimestamps || onLoadTimestamps}");
  });

  it("affiche un bouton Lire/Pause de secours dans Submenu et garde le bouton lecture visible sur mobile en plein écran lorsque ayatPlayBtn est masqué", () => {
    const surah = { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 7 };
    const ayat = { number: 1, numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", page: 1, juz: 1 };
    const onToggleAyatPlay = vi.fn();

    // 1. Submenu fallback play/pause trigger appears only when ayatPlayBtn is hidden
    store.dispatch(uiActions.setUiElementVisibility({ id: "ayatPlayBtn", visible: true }));
    const { rerender, queryByTestId, getByTestId } = render(
      <Provider store={store}>
        <Submenu
          ayat={ayat}
          surahNum={1}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          audioUrl="/test.mp3"
          isMainPlaying={false}
          isAyatPlaying={false}
          onToggleAyatPlay={onToggleAyatPlay}
          collections={[]}
          ayatInCollections={[]}
        />
      </Provider>
    );
    expect(queryByTestId("submenu-ayat-play-fallback-btn")).toBeNull();

    store.dispatch(uiActions.setUiElementVisibility({ id: "ayatPlayBtn", visible: false }));
    rerender(
      <Provider store={store}>
        <Submenu
          ayat={ayat}
          surahNum={1}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          audioUrl="/test.mp3"
          isMainPlaying={false}
          isAyatPlaying={false}
          onToggleAyatPlay={onToggleAyatPlay}
          collections={[]}
          ayatInCollections={[]}
        />
      </Provider>
    );
    const fallbackBtn = getByTestId("submenu-ayat-play-fallback-btn");
    expect(fallbackBtn.textContent).toContain("LIRE");
    fireEvent.click(fallbackBtn);
    expect(onToggleAyatPlay).toHaveBeenCalledTimes(1);

    rerender(
      <Provider store={store}>
        <Submenu
          ayat={ayat}
          surahNum={1}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          audioUrl="/test.mp3"
          isMainPlaying={true}
          isAyatPlaying={true}
          onToggleAyatPlay={onToggleAyatPlay}
          collections={[]}
          ayatInCollections={[]}
        />
      </Provider>
    );
    expect(getByTestId("submenu-ayat-play-fallback-btn").textContent).toContain("PAUSE");

    // 2. Fullscreen mobile footer wraps cleanly and protects #btn-fs-play-pause with flexShrink: 0
    const prevInnerWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 375 });
    fireEvent(window, new Event("resize"));
    render(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          onTogglePlay={vi.fn()}
          onToggleLoop={vi.fn()}
          onFastBackward={vi.fn()}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );
    const fsFooter = document.querySelector(".fs-footer");
    const fsPlayBtn = document.getElementById("btn-fs-play-pause");
    expect(fsFooter.style.flexWrap).toBe("wrap");
    expect(fsPlayBtn).toBeTruthy();
    expect(fsPlayBtn.style.flexShrink).toBe("0");
    Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: prevInnerWidth });
    fireEvent(window, new Event("resize"));

    // 3. App.jsx wires unified play/pause toggle, fallback toolbar button, and recovery on open/current/playing ayats
    const appSource = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    expect(appSource).toContain("const handleToggleThisAyatPlay = (e) => {");
    expect(appSource).toContain("showPlaceholder={visIdx === 0 || isOpen || isCurrent || isPlaying}");
    expect(appSource).toContain("showRemove={visIdx === 0 || isOpen || isCurrent || isPlaying}");
    expect(appSource).toContain("data-testid={`ayat-play-btn-${ayat.numberInSurah}`}");
    expect(appSource).toContain("data-testid={`ayat-play-fallback-btn-${ayat.numberInSurah}`}");
    expect(appSource).toContain("onToggleAyatPlay={handleToggleThisAyatPlay}");
  });

  it("conserve les contrôles inline et le rail d'icônes pendant la lecture lettre par lettre avec timestamps chargés", () => {
    const appSource = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    expect(appSource).not.toContain("if (!isLetterHighlightPlaying || isAudioMuteModeHere)");
    expect(appSource).not.toContain("const inlineToolbarHasPartsArg = (!isLetterHighlightPlaying || isAudioMuteModeHere)");
    expect(appSource).toContain("const wrapPlayingWithInlineControls = (playingNode) => {");
    expect(appSource).toContain('data-letter-highlight-playing="true"');
    expect(appSource).toContain("if (isPlaying && ts && enableLetterByLetter && !isAudioMuteModeHere)");
    expect(appSource).toContain('return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="main"');
    expect(appSource).toContain('return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="part"');
    expect(appSource).toContain('return wrapPlayingWithInlineControls(<PlayingArabicHighlighted className={playingTextClassName} text={ayat.text} timestamps={ts} mode="local"');
  });

  it("met en évidence les mots passés sous silence en plein écran et dans la vue Coran lorsque le mode global ou inline est activé", () => {
    const surah = { number: 1, englishName: "Al-Fatihah", name: "الفاتحة", numberOfAyahs: 7 };
    const ayat = { number: 1, numberInSurah: 1, text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", page: 1, juz: 1 };
    const ld = { parts: [], toRevise: { words: [1, 3] } };

    // 1. Neither global nor inline silence active -> no silenced word markers
    store.dispatch(playerActions.setSilenceWordsToRevise(false));
    store.dispatch(playerActions.setSilenceMode("mute"));
    const { rerender } = render(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={ld}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          isInlineAudioMuteActive={false}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );
    const fsArabic = document.getElementById("fs-arabic-text");
    expect(fsArabic.querySelectorAll(".is-silenced-word")).toHaveLength(0);

    // 2. Global player silence active -> marks words 1 and 3 with data-global-silenced and skip mode
    store.dispatch(playerActions.setSilenceWordsToRevise(true));
    store.dispatch(playerActions.setSilenceMode("skip"));
    rerender(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={ld}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          isInlineAudioMuteActive={false}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );
    const fsGlobalWord1 = fsArabic.querySelector('[data-ayat-word-index="1"]');
    const fsGlobalWord3 = fsArabic.querySelector('[data-ayat-word-index="3"]');
    expect(fsGlobalWord1.className).toContain("is-silenced-word");
    expect(fsGlobalWord1.className).toContain("is-global-silenced-word");
    expect(fsGlobalWord1.getAttribute("data-global-silenced")).toBe("true");
    expect(fsGlobalWord1.getAttribute("data-silence-mode")).toBe("skip");
    expect(fsGlobalWord3.querySelector(".silenced-word-inline-badge")?.textContent).toBe("🔇");

    // 3. Inline audio mute active in fullscreen -> highlights custom silenced word even if global silence is off
    store.dispatch(playerActions.setSilenceWordsToRevise(false));
    store.dispatch(playerActions.setSilenceMode("mute"));
    store.dispatch(playerActions.setCustomSilencedWords({ key: "1:1", wordIndices: [0] }));
    rerender(
      <Provider store={store}>
        <AyatFullScreenModal
          isOpen={true}
          onClose={vi.fn()}
          ayat={ayat}
          selectedSurah={surah}
          ayats={[ayat]}
          ld={{ parts: [] }}
          setLData={vi.fn()}
          submenuMode="lecture"
          setSubmenuMode={vi.fn()}
          isInlineAudioMuteActive={true}
          partSelectAyat={null}
          partSelectStep={null}
          onStartPartCreate={vi.fn()}
        />
      </Provider>
    );
    const fsInlineWord0 = document.getElementById("fs-arabic-text").querySelector('[data-ayat-word-index="0"]');
    expect(fsInlineWord0.className).toContain("is-silenced-word");
    expect(fsInlineWord0.getAttribute("data-silenced")).toBe("true");

    // 4. App.jsx & AyatFullScreenModal.jsx wiring for Quran list, row memoization, and 60fps global pulse
    const appSource = readFileSync(resolve(cwd(), "src/App.jsx"), "utf8");
    const fsSource = readFileSync(resolve(cwd(), "src/components/common/AyatFullScreenModal.jsx"), "utf8");
    expect(appSource).toContain("resolveHighlightedSilencedWords({");
    expect(appSource).toContain("silencedWordIndices={highlightedSilence.combinedIndices}");
    expect(appSource).toContain("globalSilencedSet={globalSilencedSetHere}");
    expect(appSource).toContain("silenceWordsToRevise,");
    expect(appSource).toContain("isInlineAudioMuteActive={Boolean(inlineAudioMuteByAyat[`${selectedSurah.number}:${currentAyat.numberInSurah}`])}");
    expect(appSource).toContain(".is-global-silenced-word[data-ayat-word-index]");
    expect(fsSource).toContain("resolveHighlightedSilencedWords({");
  });
});

