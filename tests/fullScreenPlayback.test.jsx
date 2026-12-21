// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PartAudioPlayer } from "../src/components/audio/PartAudioPlayer.jsx";
import {
  FULLSCREEN_AUDIO_STOP_EVENT,
  stopQuranAudioForFullscreen,
} from "../src/utils/fullScreenAudio.js";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
    const source = readFileSync(resolve(process.cwd(), "src/App.jsx"), "utf8");
    expect(source).toContain("stopQuranAudioForFullscreen()");
    expect(source).toContain("dispatch(playerActions.setIsMainPlaying(false))");
    expect(source).toContain('import { stopQuranAudioForFullscreen } from "./utils/fullScreenAudio.js";');
    expect(source).toContain("stopQuranAudioForFullscreen()");
  });
});
