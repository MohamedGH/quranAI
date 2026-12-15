import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexedDB } from "fake-indexeddb";

const reciterMocks = vi.hoisted(() => ({
  fetchAyats: vi.fn(),
  fetchSurahSimple: vi.fn(),
  fetchSurahDefault: vi.fn(),
  fetchSurahMeta: vi.fn(),
  fetchSurahTranslation: vi.fn(),
  fetchSurahWbw: vi.fn(),
  loadTimestampsForSurah: vi.fn(),
  getAudioBase: vi.fn(() => "https://cdn.example.test/128/ar.test"),
  getGlobalRecitator: vi.fn(() => "ar.test"),
}));

vi.mock("../src/utils/reciterAudio.js", () => reciterMocks);

import { downloadSurahOffline } from "../src/utils/offlineManager.js";
import { clearAudioCache, getAudioCacheKey, getCachedAudioBuffer } from "../src/utils/audioCache.js";

if (typeof globalThis.indexedDB === "undefined") globalThis.indexedDB = indexedDB;

describe("offline download regression checks", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await clearAudioCache(indexedDB);

    const ayahs = Array.from({ length: 7 }, (_, index) => ({
      number: index + 1,
      numberInSurah: index + 1,
      text: `ayat ${index + 1}`,
    }));
    reciterMocks.fetchAyats.mockResolvedValue({ number: 1, ayahs });
    reciterMocks.fetchSurahSimple.mockResolvedValue(
      ayahs.map((ayah) => ({ num: ayah.numberInSurah, text: ayah.text }))
    );
    reciterMocks.fetchSurahDefault.mockResolvedValue(ayahs);
    reciterMocks.fetchSurahMeta.mockResolvedValue({ wordCount: 7 });
    reciterMocks.fetchSurahTranslation.mockResolvedValue([]);
    reciterMocks.fetchSurahWbw.mockResolvedValue([]);
    reciterMocks.loadTimestampsForSurah.mockResolvedValue([]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports success only after every verse audio is cached", async () => {
    const result = await downloadSurahOffline(1, () => {}, null, { customIndexedDB: indexedDB });

    expect(result).toEqual({ success: true, count: 7, totalCount: 7 });
    const firstAudioKey = getAudioCacheKey("https://cdn.example.test/128/ar.test/1.mp3");
    expect(await getCachedAudioBuffer(firstAudioKey, indexedDB)).toBeTruthy();
  });

  it("rejects incomplete text instead of reporting a successful download", async () => {
    reciterMocks.fetchSurahSimple.mockResolvedValue([]);

    await expect(
      downloadSurahOffline(1, () => {}, null, { customIndexedDB: indexedDB })
    ).rejects.toThrow(/Texte incomplet/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects when one or more audio files cannot be downloaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      arrayBuffer: async () => new ArrayBuffer(0),
    }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      downloadSurahOffline(1, () => {}, null, { customIndexedDB: indexedDB })
    ).rejects.toThrow(/Téléchargement audio incomplet.*0\/7/);

    expect(fetch).toHaveBeenCalledTimes(7);
    warn.mockRestore();
  });
});
