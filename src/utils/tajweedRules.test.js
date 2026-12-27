import { describe, expect, it } from 'vitest';
import {
  getMaddType,
  scanAyatTajweed,
  resolveTajweedRenderOptions,
  buildAyatTajweedContext,
  getTajweedWordCharEntries,
} from './tajweedRules.js';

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

describe('resolveTajweedRenderOptions & cross-word Tajwid priority helpers', () => {
  it('activates core Tajwid rules and priority flag when tajweedMode is enabled, even if individual flags are off', () => {
    const resolved = resolveTajweedRenderOptions({
      tajweedMode: true,
      tajweedColorsEnabled: false,
      showQalqala: false,
      showMadd: false,
      showIzhar: false,
      showIdgham: false,
      showIkhfa: false,
      showIqlab: false,
      showGhunnah: false,
      showShadda: false,
      showTajweedTone: false,
    });
    expect(resolved.priority).toBe(true);
    expect(resolved.enabled).toBe(true);
    expect(resolved.active).toBe(true);
    expect(resolved.showQalqala).toBe(true);
    expect(resolved.showMadd).toBe(true);
    expect(resolved.showIzhar).toBe(true);
    expect(resolved.showIdgham).toBe(true);
    expect(resolved.showIkhfa).toBe(true);
    expect(resolved.showIqlab).toBe(true);
    expect(resolved.showGhunnah).toBe(true);
    expect(resolved.showShadda).toBe(true);
    expect(resolved.showTajweedTone).toBe(false);
  });

  it('respects individual rule flags and tajweedColorsEnabled when tajweedMode is off', () => {
    const disabled = resolveTajweedRenderOptions({
      tajweedMode: false,
      tajweedColorsEnabled: false,
      showQalqala: true,
    });
    expect(disabled.priority).toBe(false);
    expect(disabled.active).toBe(false);

    const selective = resolveTajweedRenderOptions({
      tajweedMode: false,
      tajweedColorsEnabled: true,
      showQalqala: true,
      showMadd: false,
      showShadda: false,
    });
    expect(selective.priority).toBe(false);
    expect(selective.active).toBe(true);
    expect(selective.showQalqala).toBe(true);
    expect(selective.showMadd).toBe(false);
  });

  it('detects cross-word Iqlab via buildAyatTajweedContext and getTajweedWordCharEntries', () => {
    const words = ['مِنۢ', 'بَعْدِ'];
    const ctx = buildAyatTajweedContext(words);
    const resolved = resolveTajweedRenderOptions({ tajweedMode: true });
    const entries = getTajweedWordCharEntries(words[0], 0, ctx, resolved);
    expect(entries).not.toBeNull();
    const nunEntry = entries.find((entry) => entry.ch === 'ن');
    expect(nunEntry?.style?.color).toBe('#2dd4bf');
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
