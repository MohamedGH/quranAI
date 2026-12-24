import { describe, expect, it } from "vitest";
import {
  DEFAULT_AYAT_FONT_SIZE,
  MAX_AYAT_FONT_SIZE,
  MIN_AYAT_FONT_SIZE,
  clampAyatFontSize,
  estimateAyatRowIntrinsicSize,
  buildAyatIndexByNumber,
  buildAyatVirtualLayout,
  findAyatVirtualIndexAtOffset,
  getAyatVirtualRange,
  getAyatVirtualRangeAroundIndex,
} from "../src/utils/readingPerformance.js";

describe("Quran reading runtime layout estimates", () => {
  it("builds a reusable numeric index for every valid Ayat number", () => {
    const ayats = [
      { numberInSurah: 1, text: "بسم الله" },
      { numberInSurah: "2", text: "الحمد لله" },
      { numberInSurah: null, text: "invalid" },
      { numberInSurah: 4, text: "قل هو الله أحد" },
    ];

    const indexByNumber = buildAyatIndexByNumber(ayats);

    expect([...indexByNumber.entries()]).toEqual([[1, 0], [2, 1], [4, 3]]);
    expect(indexByNumber.get(1)).toBe(0);
    expect(indexByNumber.get(2)).toBe(1);
    expect(indexByNumber.get(4)).toBe(3);
    expect(indexByNumber.size).toBe(3);
  });

  it("allocates more intrinsic height to longer ayats", () => {
    const short = estimateAyatRowIntrinsicSize({ text: "بِسْمِ اللَّهِ", viewportWidth: 390 });
    const long = estimateAyatRowIntrinsicSize({
      text: "إِنَّ فِي خَلْقِ السَّمَاوَاتِ وَالْأَرْضِ وَاخْتِلَافِ اللَّيْلِ وَالنَّهَارِ لَآيَاتٍ لِأُولِي الْأَلْبَابِ ".repeat(3),
      viewportWidth: 390,
    });
    expect(long).toBeGreaterThan(short);
  });

  it("accounts for narrow mobile layouts without estimating less height than desktop", () => {
    const text = "إِنَّ فِي خَلْقِ السَّمَاوَاتِ وَالْأَرْضِ وَاخْتِلَافِ اللَّيْلِ وَالنَّهَارِ لَآيَاتٍ لِأُولِي الْأَلْبَابِ ".repeat(2);
    const mobile = estimateAyatRowIntrinsicSize({ text, viewportWidth: 390 });
    const desktop = estimateAyatRowIntrinsicSize({ text, viewportWidth: 1440 });
    expect(mobile).toBeGreaterThanOrEqual(desktop);
  });

  it("ignores Quranic annotation marks when estimating line count", () => {
    const plain = estimateAyatRowIntrinsicSize({ text: "بسم الله الرحمن الرحيم", viewportWidth: 390 });
    const marked = estimateAyatRowIntrinsicSize({ text: "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ الرَّحِيمِ", viewportWidth: 390 });
    expect(marked).toBe(plain);
  });

  it("builds stable cumulative offsets and uses measured row heights when available", () => {
    const ayats = [
      { surahNumber: 2, numberInSurah: 1, text: "بسم الله" },
      { surahNumber: 2, numberInSurah: 2, text: "الحمد لله" },
      { surahNumber: 2, numberInSurah: 3, text: "قل هو الله أحد" },
    ];
    const layout = buildAyatVirtualLayout(ayats, {
      fallbackSurahNum: 2, viewportWidth: 1440, heightByKey: { "2:2": 240 },
    });
    expect(layout.keys).toEqual(["2:1", "2:2", "2:3"]);
    expect(layout.heights[1]).toBe(240);
    expect(layout.offsets[0]).toBe(0);
    expect(layout.offsets[3]).toBe(layout.totalHeight);
    expect(layout.offsets[2] - layout.offsets[1]).toBe(240);
  });

  it("returns a bounded overscanned window with exact top and bottom spacers", () => {
    const ayats = Array.from({ length: 100 }, (_, index) => ({
      surahNumber: 2, numberInSurah: index + 1, text: "آية قصيرة",
    }));
    const layout = buildAyatVirtualLayout(ayats, { fallbackSurahNum: 2 });
    const range = getAyatVirtualRange(layout, layout.offsets[50] + 4, 280, 180);
    expect(range.startIndex).toBeLessThanOrEqual(50);
    expect(range.endIndex).toBeGreaterThan(50);
    expect(range.endIndex - range.startIndex).toBeLessThan(12);
    expect(range.topSpacerHeight + layout.heights.slice(range.startIndex, range.endIndex).reduce((sum, h) => sum + h, 0) + range.bottomSpacerHeight)
      .toBe(layout.totalHeight);
  });

  it("includes a far-away target and keeps its estimated position", () => {
    const ayats = Array.from({ length: 286 }, (_, index) => ({
      surahNumber: 2, numberInSurah: index + 1,
      text: index === 199 ? "آية طويلة ".repeat(20) : "آية قصيرة",
    }));
    const layout = buildAyatVirtualLayout(ayats, { fallbackSurahNum: 2, viewportWidth: 390 });
    const range = getAyatVirtualRangeAroundIndex(layout, 199, 10);
    expect(range.startIndex).toBe(189);
    expect(range.endIndex).toBe(210);
    expect(range.topSpacerHeight).toBe(layout.offsets[189]);
    expect(range.bottomSpacerHeight).toBe(layout.totalHeight - layout.offsets[210]);
  });

  it("reuses precomputed baseHeights while still preferring measured row heights", () => {
    const ayats = [
      { surahNumber: 2, numberInSurah: 1, text: "أ" },
      { surahNumber: 2, numberInSurah: 2, text: "ب" },
      { surahNumber: 2, numberInSurah: 3, text: "ج" },
    ];
    const layout = buildAyatVirtualLayout(ayats, {
      fallbackSurahNum: 2,
      baseHeights: [120, 150, 180],
      heightByKey: { "2:2": 210 },
    });
    expect(layout.heights).toEqual([120, 210, 180]);
    expect(layout.offsets).toEqual([0, 120, 330, 510]);
    expect(layout.totalHeight).toBe(510);
  });

  it("finds the virtual ayat index at a given scroll offset via binary search", () => {
    const ayats = Array.from({ length: 286 }, (_, index) => ({
      surahNumber: 2, numberInSurah: index + 1, text: "آية",
    }));
    const layout = buildAyatVirtualLayout(ayats, { fallbackSurahNum: 2 });
    expect(findAyatVirtualIndexAtOffset(layout, 0)).toBe(0);
    expect(findAyatVirtualIndexAtOffset(layout, layout.offsets[140] + 10)).toBe(140);
    expect(findAyatVirtualIndexAtOffset(layout, layout.totalHeight + 500)).toBe(285);
    expect(findAyatVirtualIndexAtOffset({ itemCount: 0, offsets: [0] }, 0)).toBe(-1);
  });

  it("exposes larger 32px default and 72px maximum Ayat font size bounds", () => {
    expect(MIN_AYAT_FONT_SIZE).toBe(16);
    expect(DEFAULT_AYAT_FONT_SIZE).toBe(32);
    expect(MAX_AYAT_FONT_SIZE).toBe(72);
    expect(clampAyatFontSize(10)).toBe(16);
    expect(clampAyatFontSize(72)).toBe(72);
    expect(clampAyatFontSize(96)).toBe(72);
    expect(clampAyatFontSize("bad")).toBe(32);

    const standardHeight = estimateAyatRowIntrinsicSize({ text: "بِسْمِ اللَّهِ ".repeat(8), viewportWidth: 600, fontSize: 32 });
    const giantHeight = estimateAyatRowIntrinsicSize({ text: "بِسْمِ اللَّهِ ".repeat(8), viewportWidth: 600, fontSize: 72 });
    expect(giantHeight).toBeGreaterThan(standardHeight);
  });
});
