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
    const alifIndex = chars.indexOf('ا');

    expect(getMaddType(chars, alifIndex)).toBe('madd_lazim');
  });
});
