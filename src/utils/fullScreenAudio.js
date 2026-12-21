export const FULLSCREEN_AUDIO_STOP_EVENT = "quran:stop-audio-for-fullscreen";

export function stopQuranAudioForFullscreen(root = (typeof document !== "undefined" ? document : null)) {
  const audios = root?.querySelectorAll?.("audio") || [];
  let stopped = 0;
  for (const audio of audios) {
    if (!audio || audio.paused) continue;
    try {
      audio.pause();
      stopped += 1;
    } catch (error) {
      console.warn("[QuranAI][Audio] Unable to pause an audio player for fullscreen.", error);
    }
  }

  const view = root?.defaultView || (typeof window !== "undefined" ? window : null);
  const EventConstructor = view?.Event || (typeof Event !== "undefined" ? Event : null);
  if (view?.dispatchEvent && EventConstructor) {
    view.dispatchEvent(new EventConstructor(FULLSCREEN_AUDIO_STOP_EVENT));
  }
  return stopped;
}
