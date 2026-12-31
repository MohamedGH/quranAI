import { describe, it, expect, vi, afterEach } from "vitest";
import {
  API,
  AUDIO_CDN_ROOT,
  RECITATORS,
  getReciterBitrate,
  setReciterBitrate,
  getAudioBase,
  setGlobalRecitator,
  getGlobalRecitator,
  fixChars,
  _stripBasmalaWords,
  parseTimestampsFile,
  stripBasmalaFromAyah,
  loadTimestampsForSurah,
  importAyatTimestampsFile,
  tsMemCache,
} from "../src/utils/reciterAudio.js";

describe("Reciter & Audio Utilities", () => {
  it("exports correct base API and CDN URLs", () => {
    expect(API).toContain("api.alquran.cloud");
    expect(AUDIO_CDN_ROOT).toContain("cdn.islamic.network");
  });

  it("contains catalog of recitators", () => {
    expect(RECITATORS.length).toBeGreaterThan(5);
    expect(RECITATORS.some(r => r.id === "ar.alafasy")).toBe(true);
  });

  it("manages global recitator and audio base URL", () => {
    setGlobalRecitator("ar.alafasy");
    expect(getGlobalRecitator()).toBe("ar.alafasy");
    const base = getAudioBase();
    expect(base).toContain("ar.alafasy");
  });

  it("fixes degenerate timestamp characters", () => {
    const chars = [
      { char: "ب", start: 100, end: 100 },
      { char: "س", start: 150, end: 200 },
    ];
    const fixed = fixChars(chars);
    expect(fixed[0].end).toBe(150);
  });

  it("parses timestamps files properly", () => {
    const data = {
      surah: 1,
      ayat: 1,
      words: [
        { chars: [{ char: "ب" }, { char: "س" }, { char: "م" }] },
      ],
    };
    const parsed = parseTimestampsFile(data, 1, "test");
    expect(parsed["test:1:1"]).toBeDefined();
    expect(parsed["test:1:1"].words.length).toBe(1);
  });

  it("assigns the app's standalone { words } export to the currently selected ayat", () => {
    const data = {
      words: [
        { text: "قُلْ", start: 0, end: 420 },
        { text: "هُوَ", start: 430, end: 700 },
      ],
    };
    const parsed = parseTimestampsFile(data, 112, "ar.test", 1);
    expect(parsed["ar.test:112:1"]?.words).toHaveLength(2);
  });

  it("accepts ayah aliases in full-surah timestamp files", () => {
    const parsed = parseTimestampsFile([
      { surah: "112", ayah: "1", words: [{ text: "قُلْ", start: 0, end: 420 }] },
      { surah: 112, ayat: 2, words: [{ text: "اللَّهُ", start: 0, end: 500 }] },
    ], 112, "ar.test");
    expect(Object.keys(parsed)).toEqual(["ar.test:112:1", "ar.test:112:2"]);
  });

  it("imports, validates and persists standalone ayat files in the reciter cache", async () => {
    const reciter = "ar.test-file-import";
    delete tsMemCache[`${reciter}:112`];
    const imported = await importAyatTimestampsFile({
      words: [{ text: "قُلْ", start: 10, end: 450 }],
    }, 112, 1, reciter);

    expect(imported.ok).toBe(true);
    expect(imported.wordCount).toBe(1);
    expect(imported.allTimestamps[`${reciter}:112:1`].words[0].start).toBe(10);
    expect(tsMemCache[`${reciter}:112`][`${reciter}:112:1`]).toBeDefined();
    delete tsMemCache[`${reciter}:112`];
  });

  it("handles verse and surah caching with multi-tier storage", async () => {
    const { idbGetQuran, idbSetQuran } = await import("../src/utils/reciterAudio.js");
    const testAyats = { number: 1, ayahs: [{ numberInSurah: 1, text: "بِسْمِ اللَّهِ" }] };

    await idbSetQuran("alafasy:1", testAyats);
    const retrieved = await idbGetQuran("alafasy:1");

    expect(retrieved).not.toBeNull();
    expect(retrieved.number).toBe(1);
    expect(retrieved.ayahs[0].text).toBe("بِسْمِ اللَّهِ");
  });

  it("strips Bismillah from verse 1 across all editions and Mushaf pages", () => {
    expect(
      stripBasmalaFromAyah("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ الٓمٓ", 2, 1)
    ).toBe("الٓمٓ");
    expect(
      stripBasmalaFromAyah("بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِیمِ قُلۡ هُوَ ٱللَّهُ أَحَدٌ", 112, 1)
    ).toBe("قُلۡ هُوَ ٱللَّهُ أَحَدٌ");
    // Keeps Surah 1 (Al-Fatiha) verse 1 intact
    expect(
      stripBasmalaFromAyah("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ", 1, 1)
    ).toBe("بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ");
    // Strips 4 Basmala words from timestamps for Surah 2
    const tsWords = [
      { chars: [{ char: "بِ" }, { char: "سْ" }, { char: "مِ" }] },
      { chars: [{ char: "ٱ" }, { char: "ل" }, { char: "لَّ" }, { char: "هِ" }] },
      { chars: [{ char: "ٱ" }, { char: "ل" }, { char: "رَّ" }, { char: "حْ" }] },
      { chars: [{ char: "ٱ" }, { char: "ل" }, { char: "رَّ" }, { char: "حِ" }] },
      { chars: [{ char: "ا" }, { char: "لٓ" }, { char: "مٓ" }] },
    ];
    expect(_stripBasmalaWords(tsWords, 2)).toHaveLength(1);
  });
});


describe("Timestamp loading diagnostics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("reports Firebase HTML fallback instead of silently treating it as missing JSON", async () => {
    const reciter = "ar.test-html-fallback";
    delete tsMemCache[`${reciter}:114`];
    const fetchMock = vi.fn(async () => new Response(
      "<!doctype html><html><body>Firebase app shell</body></html>",
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }
    ));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const onStatus = vi.fn();

    const result = await loadTimestampsForSurah(114, reciter, { onStatus });

    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalled();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("localhost"))).toBe(false);
    const finalStatus = onStatus.mock.calls.map(([status]) => status).findLast((status) => status.status === "error");
    expect(finalStatus).toBeDefined();
    expect(finalStatus.message).toMatch(/Firebase|HTML|JSON/i);
    expect(finalStatus.attempts.length).toBeGreaterThan(0);
  });

  it("loads and reports a valid timestamp JSON source", async () => {
    const reciter = "ar.test-valid-source";
    delete tsMemCache[`${reciter}:114`];
    const data = [{ surah: 114, ayat: 1, words: [{ text: "قُلْ", start: 0, end: 420 }] }];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(data), {
      status: 200, headers: { "content-type": "application/json" },
    })));
    const onStatus = vi.fn();

    const result = await loadTimestampsForSurah(114, reciter, { onStatus });

    expect(result).toBeDefined();
    expect(result[`${reciter}:114:1`].words).toHaveLength(1);
    expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({ status: "loaded", count: 1 }));
  });
});

it("keeps LectureMode timestamp editing synchronized with the selected ayat", async () => {
  const { readFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const { dirname, resolve } = await import("node:path");
  const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../src/components/modes/LectureMode.jsx"), "utf8");
  expect(source).toContain("if (!showEditor || !timestamps) return;");
  expect(source).toContain("[showEditor, timestamps]");
  expect(source).toContain("onLoadTimestamps(data, file, surahNum, ayat?.numberInSurah)");
  expect(source).toContain("onUpdateTimestamps");
});
