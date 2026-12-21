import { describe, expect, it } from "vitest";
import { estimateAyatRowIntrinsicSize } from "../src/utils/readingPerformance.js";

describe("Quran reading runtime layout estimates", () => {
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
});
