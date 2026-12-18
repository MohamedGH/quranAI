import { describe, expect, it } from 'vitest';
import { getMaddType, scanAyatTajweed } from './tajweedRules.js';

describe('getMaddType word boundaries', () => {
  it('does not classify the ya in يُكْفَرُ as Madd Lazim because the previous word ends in kasra', () => {
    const ayah = 'إِذَا سَمِعْتُمْ ءَايَاتِ ٱللَّهِ يُكْفَرُ بِهَا';
    const chars = [...ayah];
    const targetIndex = [...ayah.slice(0, ayah.indexOf('يُكْفَرُ'))].length;

    expect(getMaddType(chars, targetIndex)).not.toBe('madd_lazim');
    expect(scanAyatTajweed(ayah).filter((item) => item.ruleId === 'madd_lazim')).toHaveLength(0);
  });

  it('still detects a genuine Madd Lazim inside the same word', () => {
    const word = 'الضَّالِّينَ';
    const chars = [...word];
    const alifIndex = chars.lastIndexOf('ا');

    expect(getMaddType(chars, alifIndex)).toBe('madd_lazim');
  });
});


describe('Madd classification around Hamzat al-wasl and silent alif', () => {
  it('does not classify a madd letter before Hamzat al-wasl as Madd Munfasil', () => {
    const ayah = 'قَالُوا ٱلْحَقَّ';
    const chars = [...ayah];
    const wawIndex = chars.indexOf('و');

    expect(getMaddType(chars, wawIndex)).toBe('normal');
    expect(scanAyatTajweed(ayah).some((item) =>
      item.idx === wawIndex && ['madd_lazim', 'madd_munfasil', 'madd_muttasil'].includes(item.ruleId)
    )).toBe(false);
  });

  it('does not treat Hamzat al-wasl as a hamza that creates Madd Muttasil', () => {
    const word = 'قَاٱلْحَقُّ';
    const chars = [...word];
    const alifIndex = chars.indexOf('ا');

    expect(getMaddType(chars, alifIndex)).not.toBe('madd_muttasil');
    expect(getMaddType(chars, alifIndex)).not.toBe('madd_lazim');
  });

  it('does not treat the silent plural alif after waw as a madd carrier', () => {
    const word = 'قَالُوا';
    const chars = [...word];
    const silentAlifIndex = chars.lastIndexOf('ا');

    expect(getMaddType(chars, silentAlifIndex)).toBeNull();
  });

  it('keeps genuine Madd Lazim caused by an original sukun or shaddah', () => {
    const words = ['الضَّالِّينَ', 'الْحَاقَّةُ'];
    for (const word of words) {
      const chars = [...word];
      const carrierIndex = chars.findIndex((ch, index) =>
        ['ا', 'و', 'ي'].includes(ch) && getMaddType(chars, index) === 'madd_lazim'
      );
      expect(carrierIndex).toBeGreaterThanOrEqual(0);
    }
  });
});


describe('Rounded zero (sifr mustadir) is not sukun', () => {
  it('does not turn the plural alif marker in Al-Baqara 2:231 into Madd Lazim', () => {
    // The rounded zero ۟ (U+06DF) marks the written plural alif as silent.
    // It is not a sukun and must not create Madd Lazim on the preceding waw.
    for (const word of ['تَعْتَدُوا۟', 'تَتَّخِذُوا۟', 'وَاذْكُرُوا۟']) {
      const chars = [...word];
      const wawIndex = chars.lastIndexOf('و');
      expect(getMaddType(chars, wawIndex)).toBe('normal');
    }
  });

  it('still recognizes a genuine sukun as a cause of Madd Lazim', () => {
    const word = 'الضَّالِّينَ';
    const chars = [...word];
    const alifIndex = chars.lastIndexOf('ا');
    expect(getMaddType(chars, alifIndex)).toBe('madd_lazim');
  });
});
