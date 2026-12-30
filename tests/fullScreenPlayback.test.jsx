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
import { store, uiActions } from "../src/store.js";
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
});
