// Tajweed letter detection rules and word category classifiers
// Conforme aux règles authentiques des sciences du Tajweed (Hafs 'an 'Asim)

// ─── Unicode Diacritics & Special Marks ──────────────────────────────────────
export const SUKUN = 'ْ'; // standard sukun U+0652
export const SUKUN_CHARS = new Set(['\u0652', '\u06E1']); // standard sukun ْ and Uthmani jazm ۡ; rounded zero ۟ (U+06DF) is NOT sukun
export const TANWIN = new Set(['ً', 'ٌ', 'ٍ']); // standard tanwin
export const TANWIN_CHARS = new Set(['\u064B', '\u064C', '\u064D', '\u08F0', '\u08F1', '\u08F2']); // tanwin fath, damm, kasr & uthmani open forms
export const SHORT_VOWELS = new Set(['\u064E', '\u064F', '\u0650', '\u064B', '\u064C', '\u064D']);
export const SHADDAH = '\u0651'; // ّ
export const SMALL_MIM = '\u06E2'; // ۢ (sign of Iqlab in Uthmani text)
export const MADD_MARK = new Set(['ٓ', 'ٰ', '\u0653', '\u06E4', '~', 'آ']);
export const MADD_CHARS = new Set(['ا', 'و', 'ي', 'آ', '\u0670']);
export const MADD_SIGNS = new Set(['\u0653', '\u06E4', '~', 'ٓ']);
export const LONG_VOWEL = new Set(['َ', 'ُ', 'ِ']);
export const MADD_LETTER = new Set(['ا', 'و', 'ي']);
export const HAMZA_SET = new Set(['ء', 'أ', 'إ', 'ؤ', 'ئ', 'آ', 'ٱ']);

// ─── Rule Letter Sets ────────────────────────────────────────────────────────
// 1. Qalqala letters: ق ط ب ج د (قطب جد)
export const QALQALA_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);

// 1.1 Tafkhim permanent letters (Isti'laa): خ ص ض غ ط ق ظ (خص ضغط قظ)
export const TAFKHIM_LETTERS = new Set(['خ', 'ص', 'ض', 'غ', 'ط', 'ق', 'ظ']);

// 2. Izhar halqi letters: 6 throat letters (ء هـ ع غ ح خ)
export const IZHAR_LETTERS = new Set(['ء', 'ه', 'ع', 'غ', 'ح', 'خ', 'أ', 'إ', 'ؤ', 'ئ', 'آ', 'ٱ']);

// 3. Idgham letters: يرملون
export const IDGHAM_GHUNNAH_LETTERS = new Set(['ي', 'ن', 'م', 'و']); // ينمو
export const IDGHAM_NO_GHUNNAH_LETTERS = new Set(['ل', 'ر']);        // ل، ر
export const IDGHAM_LETTERS = new Set(['ي', 'ن', 'م', 'و', 'ل', 'ر']); // يرملون

// 4. Iqlab letter: ب (devant Ba)
export const IQLAB_LETTERS = new Set(['ب']);

// 5. Ikhfa haqiqi letters: 15 letters
export const IKHFA_LETTERS = new Set([
  'ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك'
]);

// Helper: is Arabic base consonant or letter
export function isArabicLetter(c) {
  if (!c) return false;
  return (c >= '\u0621' && c <= '\u064A') || c === '\u0671';
}

// Helper: is Arabic vowel/shadda/tanwin combining mark in the same consonant cluster
function isClusterMark(c) {
  if (!c) return false;
  const code = c.charCodeAt(0);
  return code >= 0x064B && code <= 0x065F;
}

// ─── Shadda Detection (شَدَّة) ──────────────────────────────────────────────────
// Returns true for any base Arabic letter carrying a Shadda (ّ, U+0651),
// the Shadda mark itself, or vowels/tanwin attached to that Shadda'd cluster.
export function isShadda(arr, i) {
  if (!arr || i < 0 || i >= arr.length) return false;
  const ch = arr[i];
  if (!ch) return false;
  if (ch === SHADDAH) return true;

  if (isArabicLetter(ch)) {
    for (let j = i + 1; j < arr.length && isClusterMark(arr[j]); j++) {
      if (arr[j] === SHADDAH) return true;
    }
    return false;
  }

  if (isClusterMark(ch)) {
    for (let k = i - 1; k >= 0 && isClusterMark(arr[k]); k--) {
      if (arr[k] === SHADDAH) return true;
    }
    for (let j = i + 1; j < arr.length && isClusterMark(arr[j]); j++) {
      if (arr[j] === SHADDAH) return true;
    }
  }

  return false;
}

export function hasShaddaInWord(word) {
  return typeof word === 'string' && word.includes(SHADDAH);
}

// ─── Qalqala Detection (قلقلة) ───────────────────────────────────────────────
export function isQalqala(arr, i) {
  if (!arr || !QALQALA_LETTERS.has(arr[i])) return false;
  // Look forward for sukun or waqf (end of word / end of ayah without a vowel)
  let hasSukun = false;
  let hasVowel = false;
  let atWaqf = false;
  for (let j = i + 1; j < arr.length; j++) {
    const nc = arr[j];
    if (SUKUN_CHARS.has(nc)) { hasSukun = true; break; }
    if (SHORT_VOWELS.has(nc)) { hasVowel = true; break; }
    if (nc === ' ' || j === arr.length - 1) { atWaqf = true; break; }
    if (isArabicLetter(nc)) break;
  }
  return hasSukun || (atWaqf && !hasVowel);
}

// ─── Tafkhim & Tarqiq (Graves & Aiguës) ─────────────────────────────────────
export function isTafkhim(arr, i) {
  if (!arr || i < 0 || i >= arr.length) return false;
  const ch = arr[i];
  if (!isArabicLetter(ch)) return false;

  // 1. Permanent Tafkhim letters: خص ضغط قظ
  if (TAFKHIM_LETTERS.has(ch)) return true;

  // 2. Letter Raa (ر)
  if (ch === 'ر') {
    // Check direct diacritics on Raa
    let hasFathaOrDamma = false;
    let hasKasra = false;
    let hasSukun = false;
    for (let j = i + 1; j < arr.length && j <= i + 3; j++) {
      const c = arr[j];
      if (c === '\u064E' || c === '\u064F' || c === '\u064B' || c === '\u064C') {
        hasFathaOrDamma = true;
        break;
      }
      if (c === '\u0650' || c === '\u064D') {
        hasKasra = true;
        break;
      }
      if (SUKUN_CHARS.has(c)) {
        hasSukun = true;
      }
      if (isArabicLetter(c)) break;
    }
    if (hasFathaOrDamma) return true;
    if (hasKasra) return false;

    // If Raa is Sakin (or unvoweled at Waqf), inspect the previous vowel
    let prevVowel = null;
    for (let k = i - 1; k >= 0 && k >= i - 4; k--) {
      const pc = arr[k];
      if (pc === '\u064E' || pc === '\u064F' || pc === '\u064B' || pc === '\u064C') {
        prevVowel = 'fatha_damma';
        break;
      }
      if (pc === '\u0650' || pc === '\u064D') {
        prevVowel = 'kasra';
        break;
      }
      if (isArabicLetter(pc)) break;
    }
    if (prevVowel === 'fatha_damma') return true;
    if (prevVowel === 'kasra') return false;
    return true; // default Raa leans tafkhim
  }

  // 3. Letter Lam (ل) in Allah (الله / اللهم)
  if (ch === 'ل') {
    // Check if in Allah
    let inAllah = false;
    for (let w = Math.max(0, i - 3); w <= Math.min(arr.length - 4, i); w++) {
      const seg = arr.slice(w, w + 4).join('').replace(/[\u064B-\u065F\u0670]/g, '');
      if (seg.includes('الله') || seg.includes('اللهم')) {
        inAllah = true;
        break;
      }
    }
    if (inAllah) {
      // Find previous vowel before the word Allah
      let prevVowel = null;
      for (let k = i - 1; k >= 0 && k >= i - 6; k--) {
        const pc = arr[k];
        if (pc === '\u064E' || pc === '\u064F') { prevVowel = 'fatha_damma'; break; }
        if (pc === '\u0650') { prevVowel = 'kasra'; break; }
      }
      return prevVowel !== 'kasra'; // Tafkhim except if preceded by kasra (e.g. Bismillāh)
    }
  }

  // 4. Letter Alif (ا / ى / ٰ) follows the previous letter
  if (ch === 'ا' || ch === 'ى' || ch === '\u0670' || ch === 'آ') {
    let prevLetter = null;
    let prevIdx = -1;
    for (let k = i - 1; k >= 0; k--) {
      if (isArabicLetter(arr[k])) {
        prevLetter = arr[k];
        prevIdx = k;
        break;
      }
    }
    if (prevLetter && isTafkhim(arr, prevIdx)) {
      return true;
    }
  }

  return false;
}

export function isTarqiq(arr, i) {
  if (!arr || i < 0 || i >= arr.length) return false;
  const ch = arr[i];
  if (!isArabicLetter(ch)) return false;
  return !isTafkhim(arr, i);
}

export function getTajweedTone(arr, i) {
  if (!arr || i < 0 || i >= arr.length) return null;
  const ch = arr[i];
  if (!isArabicLetter(ch)) return null;
  return isTafkhim(arr, i) ? 'tafkhim' : 'tarqiq';
}

// ─── Ghunnah Mushaddadah Detection (غنة مشددة) ──────────────────────────────
export function isGhunnah(arr, i) {
  if (!arr) return false;
  const ch = arr[i];
  if (ch !== 'ن' && ch !== 'م') return false;
  for (let j = i + 1; j < arr.length && j <= i + 3; j++) {
    if (arr[j] === SHADDAH) return true;
    if (isArabicLetter(arr[j])) break;
  }
  return false;
}

// Helper: check if char is Nun Sakina or Tanwin
export function isNunSakinOrTanwin(arr, i) {
  if (!arr) return false;
  const ch = arr[i];
  if (TANWIN_CHARS.has(ch)) return true;
  if (ch === SMALL_MIM) return true;
  if (ch === 'ن') {
    let hasVowel = false;
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[j] === SMALL_MIM) return true;
      if (SUKUN_CHARS.has(arr[j])) return true;
      if (SHORT_VOWELS.has(arr[j])) { hasVowel = true; break; }
      if (arr[j] === ' ') return true; // unvoweled nun at end of word
      if (isArabicLetter(arr[j])) {
        if (!hasVowel) return true; // unvoweled nun before next letter (Idgham/Ikhfa in Uthmani)
        break;
      }
    }
  }
  return false;
}

// Helper: get the next significant consonant after char at i
function getNextSignificantLetter(arr, i) {
  let nextL = null;
  let hadSpace = false;
  let hadSmallMim = false;
  for (let j = i + 1; j < arr.length; j++) {
    const nc = arr[j];
    if (nc === ' ') { hadSpace = true; continue; }
    if (nc === SMALL_MIM) { hadSmallMim = true; continue; }
    if (isArabicLetter(nc)) {
      nextL = nc;
      break;
    }
  }
  return { nextL, hadSpace, hadSmallMim };
}

// ─── Izhar Halqi (إظهار حلقي) ────────────────────────────────────────────────
export function isIzhar(arr, i) {
  if (!isNunSakinOrTanwin(arr, i)) return false;
  const { nextL } = getNextSignificantLetter(arr, i);
  return !!(nextL && IZHAR_LETTERS.has(nextL));
}

// ─── Idgham (إدغام بغنة وبغير غنة) ──────────────────────────────────────────
export function isIdgham(arr, i) {
  if (!isNunSakinOrTanwin(arr, i)) return false;
  const { nextL, hadSpace } = getNextSignificantLetter(arr, i);
  const isTanwin = TANWIN_CHARS.has(arr[i]);
  // In Hafs, Idgham occurs across word boundary (or with tanwin)
  return !!(nextL && IDGHAM_LETTERS.has(nextL) && (hadSpace || isTanwin));
}

// ─── Iqlab (إقلاب) ──────────────────────────────────────────────────────────
export function isIqlab(arr, i) {
  if (!isNunSakinOrTanwin(arr, i)) return false;
  const { nextL, hadSmallMim } = getNextSignificantLetter(arr, i);
  return hadSmallMim || (nextL && IQLAB_LETTERS.has(nextL));
}

// ─── Ikhfa Haqiqi (إخفاء حقيقي) ─────────────────────────────────────────────
export function isIkhfa(arr, i) {
  if (!isNunSakinOrTanwin(arr, i)) return false;
  const { nextL } = getNextSignificantLetter(arr, i);
  return !!(nextL && IKHFA_LETTERS.has(nextL));
}

// ─── Madd Detection (المدود) ────────────────────────────────────────────────
// Returns 'madd_lazim', 'madd_muttasil', 'madd_munfasil', 'madd' (tabii), or null
export function getMaddType(arr, i) {
  if (!arr) return null;
  const ch = arr[i];
  if (!MADD_CHARS.has(ch)) return null;

  let hasMaddMark = (ch === 'آ' || ch === '\u0670');
  if (!hasMaddMark) {
    for (let j = i + 1; j < arr.length && j <= i + 2; j++) {
      if (MADD_SIGNS.has(arr[j])) { hasMaddMark = true; break; }
      if (isArabicLetter(arr[j])) break;
    }
  }

  // Also check natural vowel prolongation
  let isVowelMadd = false;
  if (!hasMaddMark && i > 0) {
    let prevVowel = null;
    for (let k = i - 1; k >= 0 && k >= i - 3; k--) {
      // A long-vowel candidate must be preceded by its matching short vowel
      // in the same word. Never borrow a kasra/damma/fatha from the previous word.
      if (arr[k] === ' ') break;
      if (SHORT_VOWELS.has(arr[k])) { prevVowel = arr[k]; break; }
      if (isArabicLetter(arr[k])) break;
    }
    isVowelMadd = (ch === 'ا' && prevVowel === '\u064E') ||
                  (ch === 'و' && prevVowel === '\u064F') ||
                  (ch === 'ي' && prevVowel === '\u0650');
  }

  if (!hasMaddMark && !isVowelMadd) return null;

  // Look forward for Hamza, Shaddah, or Sukun
  let hasHamzaSameWord = false;
  let hasHamzaNextWord = false;
  let nextLetterHasShaddahOrSukun = false;
  let hitSpace = false;

  for (let j = i + 1; j < arr.length; j++) {
    const nc = arr[j];
    if (nc === ' ') { hitSpace = true; continue; }
    if (isArabicLetter(nc)) {
      // Hamzat al-wasl (ٱ) is not a pronounced hamza during connected
      // recitation, so it must never create Madd Muttasil/Munfasil.
      // Stop at it: the sukun on the following lam belongs to the article
      // and is not a permanent sukun after the preceding madd letter.
      if (nc === 'ٱ') break;

      const isHamza = HAMZA_SET.has(nc) && nc !== 'ٱ';
      if (isHamza) {
        if (hitSpace) hasHamzaNextWord = true;
        else hasHamzaSameWord = true;
      } else if (!hitSpace) {
        // Check if this letter carries Shaddah or Sukun -> Madd Lazim (6 temps)
        for (let k = j + 1; k < arr.length && k <= j + 3; k++) {
          if (arr[k] === SHADDAH || SUKUN_CHARS.has(arr[k])) {
            nextLetterHasShaddahOrSukun = true;
            break;
          }
          if (isArabicLetter(arr[k])) break;
        }
      }
      break;
    }
  }

  if (nextLetterHasShaddahOrSukun) return 'madd_lazim';
  if (hasHamzaSameWord) return 'madd_muttasil';
  if (hasHamzaNextWord) return 'madd_munfasil';
  if (hasMaddMark) return 'madd';
  if (isVowelMadd) return 'normal';
  return null;
}

// ─── Unified Tajweed Mode & Priority Option Resolver ────────────────────────
// When tajweedMode is enabled, all core Tajwid color rules are activated and
// Tajwid letter colors take priority over word/group/highlight/revise colors.
export function resolveTajweedRenderOptions(options = {}) {
  const tajweedMode = Boolean(options.tajweedMode);
  const colorsEnabled = options.tajweedColorsEnabled !== false;
  const showQalqala = tajweedMode ? true : Boolean(options.showQalqala);
  const showMadd = tajweedMode ? true : Boolean(options.showMadd);
  const showIzhar = tajweedMode ? true : Boolean(options.showIzhar);
  const showIdgham = tajweedMode ? true : Boolean(options.showIdgham);
  const showIkhfa = tajweedMode ? true : Boolean(options.showIkhfa);
  const showIqlab = tajweedMode ? true : Boolean(options.showIqlab);
  const showGhunnah = tajweedMode ? true : Boolean(options.showGhunnah);
  const showShadda = tajweedMode ? true : (options.showShadda !== false);
  const showTajweedTone = Boolean(options.showTajweedTone);
  const palette = options.palette || 'classic';
  const customColors = options.customColors || {};
  const enabled = tajweedMode ? true : colorsEnabled;
  const hasAnyRule = showQalqala || showMadd || showIzhar || showIdgham || showIkhfa || showIqlab || showGhunnah || showShadda || showTajweedTone;
  return {
    tajweedMode,
    priority: tajweedMode,
    enabled,
    active: enabled && hasAnyRule,
    showQalqala,
    showMadd,
    showIzhar,
    showIdgham,
    showIkhfa,
    showIqlab,
    showGhunnah,
    showShadda,
    showTajweedTone,
    palette,
    customColors,
    colors: getActiveTajweedColors(palette, customColors),
  };
}

// Precomputes full-ayah character array and word start offsets so word-by-word
// renderers accurately evaluate cross-word rules (Idgham, Iqlab, Ikhfa, Izhar, Madd Munfasil).
export function buildAyatTajweedContext(words = []) {
  const fullChars = [];
  const wordOffsets = [];
  const list = Array.isArray(words) ? words : [];
  for (let wi = 0; wi < list.length; wi += 1) {
    wordOffsets.push(fullChars.length);
    const chars = [...String(list[wi] || '')];
    for (let ci = 0; ci < chars.length; ci += 1) {
      fullChars.push(chars[ci]);
    }
    if (wi < list.length - 1) fullChars.push(' ');
  }
  return { fullChars, wordOffsets };
}

export function getTajweedWordCharEntries(word, wordIndex, ayatContext, resolvedOptions) {
  const chars = [...String(word || '')];
  if (!resolvedOptions?.active || chars.length === 0) return null;
  const fullChars = ayatContext?.fullChars || chars;
  const startOffset = ayatContext?.wordOffsets?.[wordIndex] ?? 0;
  return chars.map((ch, ci) => ({
    ch,
    style: getTajweedStyleForChar(fullChars, startOffset + ci, resolvedOptions),
  }));
}


// Backward-compat single-char check
export function isMaddChar(arr, i) {
  return getMaddType(arr, i) !== null;
}

// ─── Combined Character-Level Detector ──────────────────────────────────────
export function detectTajweedAt(arr, i) {
  if (!arr || i < 0 || i >= arr.length) return null;
  const ch = arr[i];
  if (ch === ' ' || !ch) return null;

  // 1. Ghunnah on noon or meem with shaddah
  if (isGhunnah(arr, i)) {
    return TAJWEED_RULES.find(r => r.id === 'ghunnah') || null;
  }

  // 2. Qalqala
  if (isQalqala(arr, i)) {
    return TAJWEED_RULES.find(r => r.id === 'qalqala') || null;
  }

  // 3. Nun Sakina & Tanwin rules
  if (isNunSakinOrTanwin(arr, i)) {
    const { nextL, hadSmallMim, hadSpace } = getNextSignificantLetter(arr, i);
    const isTanwin = TANWIN_CHARS.has(ch);

    if (hadSmallMim || (nextL && IQLAB_LETTERS.has(nextL))) {
      return { ...TAJWEED_RULES.find(r => r.id === 'iqlab'), matchedWith: nextL || 'ب' };
    }
    if (nextL && IZHAR_LETTERS.has(nextL)) {
      return { ...TAJWEED_RULES.find(r => r.id === 'izhar'), matchedWith: nextL };
    }
    if (nextL && IDGHAM_GHUNNAH_LETTERS.has(nextL) && (hadSpace || isTanwin)) {
      return { ...TAJWEED_RULES.find(r => r.id === 'idgham_ghunnah' || r.id === 'idgham'), matchedWith: nextL };
    }
    if (nextL && IDGHAM_NO_GHUNNAH_LETTERS.has(nextL) && (hadSpace || isTanwin)) {
      return { ...TAJWEED_RULES.find(r => r.id === 'idgham_no_ghunnah' || r.id === 'idgham'), matchedWith: nextL };
    }
    if (nextL && IKHFA_LETTERS.has(nextL)) {
      return { ...TAJWEED_RULES.find(r => r.id === 'ikhfa'), matchedWith: nextL };
    }
  }

  // 4. Madd rules
  const madd = getMaddType(arr, i);
  if (madd) {
    if (madd === 'madd_lazim')   return TAJWEED_RULES.find(r => r.id === 'madd_lazim') || null;
    if (madd === 'madd_muttasil') return TAJWEED_RULES.find(r => r.id === 'madd_muttasil') || null;
    if (madd === 'madd_munfasil') return TAJWEED_RULES.find(r => r.id === 'madd_munfasil') || null;
    if (madd === 'madd' || madd === 'normal') return TAJWEED_RULES.find(r => r.id === 'madd') || null;
  }

  return null;
}

// ─── Simple In-Memory Cache for scanAyatTajweed ─────────────────────────────
const _scanCache = new Map();
const MAX_CACHE_SIZE = 250;

// ─── Scan Full Ayat for Tajweed Occurrences ──────────────────────────────────
export function scanAyatTajweed(text) {
  if (!text) return [];
  if (_scanCache.has(text)) {
    return _scanCache.get(text);
  }

  const arr = [...text];
  const results = [];
  let wordIdx = 0;

  for (let i = 0; i < arr.length; i++) {
    if (arr[i] === ' ') {
      wordIdx++;
      continue;
    }
    const detected = detectTajweedAt(arr, i);
    if (detected) {
      results.push({
        idx: i,
        char: arr[i],
        ruleId: detected.id,
        rule: detected,
        wordIdx,
        matchedWith: detected.matchedWith || ''
      });
    }
  }

  if (_scanCache.size >= MAX_CACHE_SIZE) {
    const firstKey = _scanCache.keys().next().value;
    _scanCache.delete(firstKey);
  }
  _scanCache.set(text, results);
  return results;
}

// ─── Arabic word categorizer for ReconstructQuestion ─────────────────────────
// Returns a category label for each Arabic word (approximate, pattern-based).
export const ARABIC_WORD_CATS = (() => {
  const n = (s) => {
    if (!s) return '';
    return s
      .replace(/[ٱأإآؤئءٔ]/g, 'ا')   // alef variants
      .replace(/ی/g, 'ي')
      .replace(/[\u0670\u0640]/g, '')  // dagger alef + tatweel
      .replace(/[ـً-ٟؐ-ؚۖ-ۭ\u0870-\u08FF\uFE70-\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Divine names / Allah set
  const ALLAH = new Set(['الله','الرحمن','الرحيم','الملك','القدوس','السلام','المؤمن','المهيمن','العزيز','الجبار','المتكبر','الخالق','البارئ','المصور','الغفور','القهار','ربك','ربه','ربنا','ربكم','إلهكم','إلهنا','إلههم']);

  // Proper nouns — all names of persons, peoples, places, books, angels cited in the Quran
  // Each entry in its base form; normalize() handles diacritics/alef variants at match time
  const PROPER = new Set([
    // ── Prophets (25 named in Quran) ──
    'آدم','ادريس','نوح','هود','صالح','ابراهيم','لوط','اسماعيل','اسحاق','يعقوب',
    'يوسف','شعيب','موسى','هارون','داود','سليمان','ايوب','يونس','ذوالكفل',
    'الياس','اليسع','زكريا','يحيى','عيسى','محمد','احمد',
    // ── Other Quranic persons ──
    'مريم','عمران','فرعون','هامان','قارون','جالوت','طالوت','لقمان',
    'ذوالقرنين','العزيز','ادريس','خضر','ابليس','عزير','لقمان',
    'حابيل','قابيل','اليسع','ارم','عاد','ثمود',
    // ── Angels ──
    'جبريل','جبرائيل','ميكائيل','ميكال','اسرافيل','هاروت','ماروت','مالك',
    // ── Peoples / tribes ──
    'اسرائيل','يهود','نصارى','قريش','اعراب','اصحاب','فرعون',
    'عاد','ثمود','مدين','سبا','ياجوج','ماجوج',
    // ── Places ──
    'مكة','بكة','مدينة','يثرب','طور','سيناء','بابل','مصر','الاحقاف',
    'الرس','ايكة','حجر','بدر','حنين','الاحزاب','تبوك',
    // ── Revealed books ──
    'توراة','انجيل','زبور','صحف',
    // ── Surahs referenced by name in Quran ──
    'الفرقان',
  ]);

  // Pronouns
  const PRON = new Set(['هو','هي','هم','هن','أنت','أنتم','أنتن','نحن','انا','انا','هما','هما','انتما']);

  // Particles / prepositions / conjunctions / negations
  const PART = new Set(['في','من','إلى','على','عن','ب','ل','ك','و','ف','ثم','أن','أنّ','إن','إنّ','ان','ان','لا','ما','لن','لم','لما','إذا','اذا','إذ','اذ','حتى','كي','لكي','قد','سوف','س','هل','أم','أو','ام','بل','لو','لولا','ولو','كم','الذي','التي','الذين','اللواتي','ماذا','متى','كيف','اين','أين','لماذا','عند','مع','بين','دون','تحت','فوق','خلف','امام','وراء','حول','وسط','غير','سوى','إلا','الا','ليس','لكن','لكنّ','لكن','اما','إما','حين','عندما','بعد','قبل','منذ']);

  // Pre-normalize all sets so classify(w) matches normalized input
  const ALLAH_N  = new Set([...ALLAH].map(n));
  const PROPER_N = new Set([...PROPER].map(n));
  // Also build sorted array by length desc for prefix matching
  const PROPER_LIST = [...PROPER_N].sort((a,b) => b.length - a.length);
  const PRON_N   = new Set([...PRON].map(n));
  const PART_N   = new Set([...PART].map(n));

  const isProperNoun = (w) => {
    if (PROPER_N.has(w)) return true;
    // Strip definite article and check
    const wNoAl = w.startsWith('ال') ? w.slice(2) : w;
    if (PROPER_N.has(wNoAl)) return true;
    // Strip vocative prefix يا (appears as يا or merged as first letters يا/يا)
    const wNoYa = w.startsWith('يا') ? w.slice(2) : w.startsWith('يـا') ? w.slice(3) : w;
    if (wNoYa !== w && PROPER_N.has(wNoYa)) return true;
    const wNoYaNoAl = wNoYa.startsWith('ال') ? wNoYa.slice(2) : wNoYa;
    if (wNoYaNoAl !== wNoYa && PROPER_N.has(wNoYaNoAl)) return true;
    // Check if word starts with a proper noun (handles case suffixes like تان، ين، ون)
    for (const p of PROPER_LIST) {
      if (p.length >= 3 && w.startsWith(p) && (w.length - p.length) <= 3) return true;
      if (p.length >= 3 && wNoAl.startsWith(p) && (wNoAl.length - p.length) <= 3) return true;
      if (p.length >= 3 && wNoYa.startsWith(p) && (wNoYa.length - p.length) <= 3) return true;
    }
    return false;
  };

  const classify = (rawWord) => {
    const w = n(rawWord);
    if (!w) return 'autre';

    // Allah / divine names first
    if (ALLAH_N.has(w) || w === 'الله') return 'allah';

    // Proper nouns (before other noun rules)
    if (isProperNoun(w)) return 'propre';

    // Pronouns
    if (PRON_N.has(w)) return 'pronom';

    // Particles (single letter or known set)
    if (PART_N.has(w) || (w.length === 1 && /[فوبلك]/.test(w))) return 'particule';

    // Verb detection: starts with ي / ت / ن / ا (أ normalized) (mudari') or matches madi pattern
    // Strip object pronoun suffixes before testing: هم،هن،ها،كم،كن،نا،ني،ك،ه
    const wNoSuffix = w.replace(/(هم|هن|ها|كم|كن|نا|ني|وا|ك|ه)$/, '');
    const verbRe = /^[يتن][ا-يء-غ]{2,9}$/;
    const verbReA = /^[ا][ن][ا-يء-غ]{1,7}$/; // أَن... imperative/form IV
    if (!w.startsWith('ال') && (verbRe.test(wNoSuffix) || verbRe.test(w) || verbReA.test(wNoSuffix) || verbReA.test(w))) return 'verbe';
    if (!w.startsWith('ال') && w.length === 3) return 'verbe';
    if (!w.startsWith('ال') && !/^[يتناأ]/.test(w)) {
      const madiM = w.match(/(تم|تن|تما|تا|نا|وا|ت)$/);
      if (madiM && (w.length - madiM[0].length) >= 2) return 'verbe';
    }
    // Words with definite article ال = noun
    if (w.startsWith('ال')) return 'nom';

    // Tanwin endings (indefinite nouns): ان، ون، ين
    if (/[ان]$/.test(w) || w.endsWith('ون') || w.endsWith('ين')) return 'nom';

    // Masdar / noun patterns: فِعَال، فُعُول، فَاعِل، مَفْعُول
    if (/^[مف]/.test(w) && w.length >= 4) return 'nom';

    // Default: if longer word, treat as noun; short = particule
    return w.length <= 2 ? 'particule' : 'nom';
  };

  return { classify };
})();

export const Q_CAT_LABELS = {
  allah:    { label: 'الله',   color: 'rgba(201,168,76,.18)',   border: 'var(--gold)',   text: 'var(--gold2)' },
  propre:   { label: 'أعلام',  color: 'rgba(100,160,255,.16)',  border: '#64a0ff',       text: '#64a0ff' },
  verbe:    { label: 'أفعال',  color: 'rgba(62,184,160,.14)',   border: 'var(--teal)',   text: 'var(--teal2)' },
  nom:      { label: 'أسماء',  color: 'rgba(111,207,154,.14)',  border: 'var(--green)',  text: 'var(--green)' },
  pronom:   { label: 'ضمائر',  color: 'rgba(200,120,255,.14)',  border: '#c878ff',       text: '#c878ff' },
  particule:{ label: 'حروف',   color: 'rgba(224,90,90,.12)',    border: 'var(--red)',    text: 'var(--red)' },
  autre:    { label: 'أخرى',   color: 'var(--surface3)',        border: 'var(--border2)',text: 'var(--text3)' },
};

// ─── Tajweed Rules Categories & Comprehensive Metadata ───────────────────────
export const TAJWEED_CATEGORIES = {
  tafkhim_tarqiq: { id: 'tafkhim_tarqiq', name: 'Graves & Aiguës (Tafkhīm / Tarqīq)', nameAr: 'التفخيم والترقيق', color: '#06b6d4' },
  qalqala: { id: 'qalqala', name: 'Qalqala', nameAr: 'القلقلة', color: '#38bdf8' },
  noun_tanwin: { id: 'noun_tanwin', name: 'Noun Sakin & Tanwin', nameAr: 'أحكام النون الساكنة والتنوين', color: '#34d399' },
  madd: { id: 'madd', name: 'Allongements (Madd)', nameAr: 'أحكام المدود', color: '#fb923c' },
  ghunnah: { id: 'ghunnah', name: 'Ghunnah', nameAr: 'الغنة المشددة', color: '#10b981' }
};

export const TAJWEED_RULES = [
  {
    id: 'tafkhim',
    name: 'Tafkhīm (Lettres Graves / Emphatiques)',
    label: 'Tafkhīm (Graves)',
    nameAr: 'تفخيم',
    labelAr: 'تفخيم',
    color: '#06b6d4',
    category: 'tafkhim_tarqiq',
    duration: 'Pleine résonance buccale',
    letters: 'خ، ص، ض، غ، ط، ق، ظ (خُصَّ ضَغْطٍ قِظْ) + ر (selon cas) + ل (nom d\'Allah)',
    desc: 'Prononciation ample et grave où la bouche se remplit de l\'écho de la lettre.',
    ruleSummary: 'Les 7 lettres d\'Isti\'la\' sont toujours graves, plus le Râ et le Lam d\'Allah selon voyelles.',
    example: 'خَلَقَ · صِرَاطَ · الضَّالِّينَ · غَفُورٌ · طَهَ · قَالَ · ظَلَمُوا'
  },
  {
    id: 'tarqiq',
    name: 'Tarqīq (Lettres Aiguës / Amincies)',
    label: 'Tarqīq (Aiguës)',
    nameAr: 'ترقيق',
    labelAr: 'ترقيق',
    color: '#f472b6',
    category: 'tafkhim_tarqiq',
    duration: 'Résonance amincie',
    letters: 'Toutes les autres lettres de l\'alphabet (Istifāl)',
    desc: 'Prononciation claire, fine et amincie de la lettre sans élévation de la langue.',
    ruleSummary: 'Lettres d\'abaissement (Istifal) prononcées avec douceur et clarté.',
    example: 'بِسْمِ · الْحَمْدُ · إِيَّاكَ · نَعْبُدُ'
  },
  {
    id: 'qalqala',
    name: 'Qalqala',
    label: 'Qalqala',
    nameAr: 'قلقلة',
    labelAr: 'قلقلة',
    color: '#38bdf8',
    category: 'qalqala',
    duration: 'Écho / Rebond',
    letters: 'ق، ط، ب، ج، د (قُطْبُ جَدّ)',
    desc: 'Rebondement sonore distinct sur la lettre portant un soukoun ou lors de l’arrêt (Waqf).',
    ruleSummary: 'Sughra en milieu de mot, Kubra lors d’un arrêt.',
    example: 'الفَلَقْ · حَبْلٌ · يَقْطَعُونَ'
  },
  {
    id: 'izhar',
    name: 'Idh-har Halqi',
    label: 'Idh-har',
    nameAr: 'إظهار حلقي',
    labelAr: 'إظهار',
    color: '#34d399',
    category: 'noun_tanwin',
    duration: 'Sans allongement (naturel)',
    letters: 'ء، هـ، ع، ح، غ، خ',
    desc: 'Prononciation claire et distincte du Noun Sakin ou Tanwin devant les 6 lettres de la gorge.',
    ruleSummary: 'Prononciation nette sans nasillement supplémentaire.',
    example: 'مَنْ آمَنَ · أَنْعَمْتَ · عَلِيمٌ حَكِيمٌ'
  },
  {
    id: 'idgham',
    name: 'Idgham',
    label: 'Idgham',
    nameAr: 'إدغام',
    labelAr: 'إدغام',
    color: '#fbbf24',
    category: 'noun_tanwin',
    duration: '2 temps (avec Ghunnah) / 0 temps (sans Ghunnah)',
    letters: 'ي، ر، م، ل، و، ن (يَرْمَلُون)',
    desc: 'Assimilation et fusion du Noun Sakin ou Tanwin dans la lettre suivante.',
    ruleSummary: 'Avec Ghunnah (ي ن م و) ou Sans Ghunnah (ل ر).',
    example: 'مَن يَقُولُ · مِن رَّبِّهِمْ · هُدًى لِّلْمُتَّقِينَ'
  },
  {
    id: 'idgham_ghunnah',
    name: 'Idgham bi-Ghunnah',
    label: 'Idgham + Ghunnah',
    nameAr: 'إدغام بغنة',
    labelAr: 'إدغام بغنة',
    color: '#fbbf24',
    category: 'noun_tanwin',
    duration: '2 temps (harakat)',
    letters: 'ي، ن، م، و (يَنْمُو)',
    desc: 'Fusion du Noun/Tanwin avec nasillement prolongé de 2 temps.',
    ruleSummary: 'Fusion avec résonance nasale (Ghunnah).',
    example: 'مَن يَقُولُ · خَيْرًا يَرَهُ · مِّن مَّالٍ'
  },
  {
    id: 'idgham_no_ghunnah',
    name: 'Idgham bila-Ghunnah',
    label: 'Idgham sans Ghunnah',
    nameAr: 'إدغام بغير غنة',
    labelAr: 'إدغام بغير غنة',
    color: '#94a3b8',
    category: 'noun_tanwin',
    duration: 'Sans Ghunnah (complet)',
    letters: 'ل، ر',
    desc: 'Assimilation complète du Noun ou Tanwin dans Lam ou Ra sans aucun nasillement.',
    ruleSummary: 'Assimilation totale et directe.',
    example: 'مِن رَّبِّهِمْ · غَفُورٌ رَّحِيمٌ · هُدًى لِّلْمُتَّقِينَ'
  },
  {
    id: 'iqlab',
    name: 'Iqlab',
    label: 'Iqlab',
    nameAr: 'إقلاب',
    labelAr: 'إقلاب',
    color: '#2dd4bf',
    category: 'noun_tanwin',
    duration: '2 temps (harakat)',
    letters: 'ب (avec petit مـ)',
    desc: 'Transformation du Noun Sakin ou Tanwin en son Mim (م) doux avec Ghunnah devant la lettre Ba.',
    ruleSummary: 'Transformation en Mim avec léger contact des lèvres.',
    example: 'مِنۢ بَعْدِ · عَلِيمٌۢ بِذَاتِ · أَنۢبِئْهُم'
  },
  {
    id: 'ikhfa',
    name: 'Ikhfa Haqiqi',
    label: 'Ikhfa',
    nameAr: 'إخفاء حقيقي',
    labelAr: 'إخفاء',
    color: '#c084fc',
    category: 'noun_tanwin',
    duration: '2 temps (harakat)',
    letters: 'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
    desc: 'Dissimulation intermédiaire du Noun/Tanwin avec Ghunnah de 2 temps devant les 15 lettres.',
    ruleSummary: 'Prononciation voilée entre Idh-har et Idgham avec Ghunnah.',
    example: 'مِن قَبْلُ · أَنفُسَهُمْ · رِزْقًا كَرِيمًا'
  },
  {
    id: 'ghunnah',
    name: 'Ghunnah Mushaddadah',
    label: 'Ghunnah',
    nameAr: 'غنة مشددة',
    labelAr: 'غنة',
    color: '#10b981',
    category: 'ghunnah',
    duration: '2 temps (harakat)',
    letters: 'نّ، مّ (Noun ou Mim avec Chadda)',
    desc: 'Résonance nasale complète et obligatoire de 2 temps sur Noun et Mim portant une Chaddah.',
    ruleSummary: 'Ghunnah pleine sur les lettres doublées.',
    example: 'إِنَّ · ثُمَّ · النَّاسِ · عَمَّ'
  },
  {
    id: 'madd_muttasil',
    name: 'Madd Muttasil (Obligatoire)',
    label: 'Madd Muttasil',
    nameAr: 'مد متصل واجب',
    labelAr: 'مد متصل',
    color: '#f43f5e',
    category: 'madd',
    duration: '4 à 5 temps (harakat)',
    letters: 'Lettre de Madd + ء dans le MÊME mot',
    desc: 'Allongement obligatoire lorsque la lettre de Madd est suivie d’une Hamza dans le même mot.',
    ruleSummary: 'Allongement obligatoire de 4 à 5 temps.',
    example: 'جَآءَ · السَّمَآءِ · سُوٓءَ'
  },
  {
    id: 'madd_munfasil',
    name: 'Madd Munfasil (Permis)',
    label: 'Madd Munfasil',
    nameAr: 'مد منفصل جائز',
    labelAr: 'مد منفصل',
    color: '#fb923c',
    category: 'madd',
    duration: '2, 4 ou 5 temps (harakat)',
    letters: 'Lettre de Madd en fin de mot + ء au début du mot suivant',
    desc: 'Allongement permis lorsque la lettre de Madd termine un mot et que la Hamza commence le suivant.',
    ruleSummary: 'Allongement permis de 2, 4 ou 5 temps.',
    example: 'يَآ أَيُّهَا · إِنَّآ أَعْطَيْنَاكَ · قُوٓا أَنفُسَكُمْ'
  },
  {
    id: 'madd_lazim',
    name: 'Madd Lazim (Nécessaire)',
    label: 'Madd Lazim',
    nameAr: 'مد لازم',
    labelAr: 'مد لازم',
    color: '#e11d48',
    category: 'madd',
    duration: '6 temps obligatoires',
    letters: 'Lettre de Madd + Soukoun originel ou Chaddah',
    desc: 'Allongement maximal et nécessaire de 6 temps causé par un Soukoun d’origine ou une Chaddah.',
    ruleSummary: 'Allongement maximal de 6 temps non réductible.',
    example: 'الضَّالِّينَ · الحَآقَّةُ · الٓمٓ'
  },
  {
    id: 'madd',
    name: 'Madd Tabii / Asli',
    label: 'Madd Tabii',
    nameAr: 'مد طبيعي / أصلي',
    labelAr: 'مد',
    color: '#eab308',
    category: 'madd',
    duration: '2 temps (harakat)',
    letters: 'ا (après Fatha), و (après Damma), ي (après Kasra)',
    desc: 'Allongement naturel de base de 2 temps sur les voyelles longues.',
    ruleSummary: 'Allongement naturel sans cause (ni hamza ni soukoun).',
    example: 'قَالَ · يَقُولُ · قِيلَ'
  },
];

// ─── Default Tajweed Colors & Presets ────────────────────────────────────────
export const DEFAULT_TAJWEED_COLORS = {
  qalqala: '#38bdf8',          // Qalqala (Rebond) - Cyan ciel
  madd_lazim: '#e11d48',       // Madd Lazim (6 temps) - Rouge rubis
  madd_muttasil: '#f43f5e',    // Madd Muttasil (4-5 temps) - Rose vif
  madd_munfasil: '#fb923c',    // Madd Munfasil (2, 4, 5 temps) - Orange ambré
  madd: '#eab308',             // Madd Tabii / Asli (2 temps) - Jaune doré
  izhar: '#34d399',            // Idh-har (Clarté) - Vert émeraude
  idgham: '#fbbf24',           // Idgham (Assimilation) - Or ambré
  idgham_ghunnah: '#fbbf24',   // Idgham avec Ghunnah
  idgham_no_ghunnah: '#d97706',// Idgham sans Ghunnah
  iqlab: '#2dd4bf',            // Iqlab (Transformation) - Turquoise
  ikhfa: '#c084fc',            // Ikhfa (Dissimulation) - Violet
  ghunnah: '#10b981',          // Ghunnah Mushaddadah - Vert franc
  shadda: '#ef4444',           // Shadda (Doublement) - Rouge vif
  tafkhim: '#06b6d4',          // Tafkhim (Graves) - Bleu profond
  tarqiq: '#f472b6',           // Tarqiq (Aiguës) - Rose pastel
};

export const TAJWEED_PALETTES = {
  classic: {
    id: "classic",
    name: "Standard Médine (Officiel)",
    desc: "Couleurs authentiques des Mushafs Tajweed de Médine & Dar Al-Ma'rifah",
    colors: { ...DEFAULT_TAJWEED_COLORS },
  },
  vibrant: {
    id: "vibrant",
    name: "Haute Visibilité (Néon)",
    desc: "Contraste maximal et éclat lumineux pour une distinction rapide",
    colors: {
      qalqala: '#00f0ff',
      madd_lazim: '#ff0055',
      madd_muttasil: '#ff2d75',
      madd_munfasil: '#ff9100',
      madd: '#ffd600',
      izhar: '#00e676',
      idgham: '#ffc400',
      idgham_ghunnah: '#ffab00',
      idgham_no_ghunnah: '#ff6d00',
      iqlab: '#00e5ff',
      ikhfa: '#d500f9',
      ghunnah: '#00c853',
      shadda: '#ff3b30',
      tafkhim: '#00b0ff',
      tarqiq: '#ff4081',
    },
  },
  pastel: {
    id: "pastel",
    name: "Pastel Doux",
    desc: "Nuances reposantes et feutrées pour les lectures prolongées",
    colors: {
      qalqala: '#7dd3fc',
      madd_lazim: '#fda4af',
      madd_muttasil: '#fbcfe8',
      madd_munfasil: '#fed7aa',
      madd: '#fef08a',
      izhar: '#a7f3d0',
      idgham: '#fde68a',
      idgham_ghunnah: '#fef3c7',
      idgham_no_ghunnah: '#fcd34d',
      iqlab: '#99f6e4',
      ikhfa: '#e9d5ff',
      ghunnah: '#6ee7b7',
      shadda: '#fca5a5',
      tafkhim: '#67e8f9',
      tarqiq: '#fbcfe8',
    },
  },
  gemstone: {
    id: "gemstone",
    name: "Pierres Précieuses (Impérial)",
    desc: "Émeraude, Rubis, Saphir, Ambre et Améthyste impériaux",
    colors: {
      qalqala: '#0284c7',
      madd_lazim: '#dc2626',
      madd_muttasil: '#db2777',
      madd_munfasil: '#d97706',
      madd: '#ca8a04',
      izhar: '#059669',
      idgham: '#b45309',
      idgham_ghunnah: '#d97706',
      idgham_no_ghunnah: '#92400e',
      iqlab: '#0d9488',
      ikhfa: '#7e22ce',
      ghunnah: '#15803d',
      shadda: '#dc2626',
      tafkhim: '#0369a1',
      tarqiq: '#be185d',
    },
  },
  golden: {
    id: "golden",
    name: "Or & Enluminures",
    desc: "Palette d'or, bronze et reflets précieux pour une lecture noble",
    colors: {
      qalqala: '#38bdf8',
      madd_lazim: '#e11d48',
      madd_muttasil: '#f43f5e',
      madd_munfasil: '#f59e0b',
      madd: '#ffd700',
      izhar: '#10b981',
      idgham: '#d4af37',
      idgham_ghunnah: '#eab308',
      idgham_no_ghunnah: '#b45309',
      iqlab: '#14b8a6',
      ikhfa: '#a855f7',
      ghunnah: '#059669',
      shadda: '#ff5722',
      tafkhim: '#0284c7',
      tarqiq: '#ec4899',
    },
  },
};

export function getActiveTajweedColors(paletteId = 'classic', customColors = {}) {
  const base = TAJWEED_PALETTES[paletteId]?.colors || TAJWEED_PALETTES.classic.colors;
  return { ...base, ...(customColors || {}) };
}

// ─── Standard Tajweed Character Styling Helper ──────────────────────────────
export function getTajweedStyleForChar(fullChars, fullIdx, options = {}) {
  const {
    showQalqala,
    showMadd,
    showIzhar,
    showIdgham,
    showIkhfa,
    showIqlab,
    showGhunnah,
    showShadda,
    showTajweedTone,
    palette = 'classic',
    customColors = {},
    colors = null,
  } = options;

  if (!fullChars || fullIdx < 0 || fullIdx >= fullChars.length) return null;

  const activeColors = colors || getActiveTajweedColors(palette, customColors);

  const isQalqalaOn = showQalqala && isQalqala(fullChars, fullIdx);
  const maddType    = showMadd ? getMaddType(fullChars, fullIdx) : null;
  const izharOn     = showIzhar && isIzhar(fullChars, fullIdx);
  const idghamOn    = showIdgham && isIdgham(fullChars, fullIdx);
  const iqlabOn     = showIqlab && isIqlab(fullChars, fullIdx);
  const ikhfaOn     = showIkhfa && isIkhfa(fullChars, fullIdx);
  const ghunnahOn   = showGhunnah && isGhunnah(fullChars, fullIdx);
  const shaddaOn    = showShadda && isShadda(fullChars, fullIdx);
  const tafkhimOn   = showTajweedTone && isTafkhim(fullChars, fullIdx);
  const tarqiqOn    = showTajweedTone && isTarqiq(fullChars, fullIdx);

  if (isQalqalaOn) {
    const c = activeColors.qalqala || DEFAULT_TAJWEED_COLORS.qalqala;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (maddType === 'madd_lazim') {
    const c = activeColors.madd_lazim || DEFAULT_TAJWEED_COLORS.madd_lazim;
    return { color: c, textShadow: `0 0 8px ${c}99`, fontWeight: 700 };
  }
  if (maddType === 'madd_muttasil') {
    const c = activeColors.madd_muttasil || DEFAULT_TAJWEED_COLORS.madd_muttasil;
    return { color: c, textShadow: `0 0 8px ${c}99`, fontWeight: 600 };
  }
  if (maddType === 'madd_munfasil') {
    const c = activeColors.madd_munfasil || DEFAULT_TAJWEED_COLORS.madd_munfasil;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (maddType === 'madd' || maddType === 'normal') {
    const c = activeColors.madd || DEFAULT_TAJWEED_COLORS.madd;
    return { color: c, textShadow: `0 0 6px ${c}88` };
  }
  if (izharOn) {
    const c = activeColors.izhar || DEFAULT_TAJWEED_COLORS.izhar;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (idghamOn) {
    const c = activeColors.idgham || DEFAULT_TAJWEED_COLORS.idgham;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (iqlabOn) {
    const c = activeColors.iqlab || DEFAULT_TAJWEED_COLORS.iqlab;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (ikhfaOn) {
    const c = activeColors.ikhfa || DEFAULT_TAJWEED_COLORS.ikhfa;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (ghunnahOn) {
    const c = activeColors.ghunnah || DEFAULT_TAJWEED_COLORS.ghunnah;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (shaddaOn) {
    const c = activeColors.shadda || DEFAULT_TAJWEED_COLORS.shadda;
    return { color: c, textShadow: `0 0 8px ${c}aa`, fontWeight: 700 };
  }
  if (tafkhimOn) {
    const c = activeColors.tafkhim || DEFAULT_TAJWEED_COLORS.tafkhim;
    return { color: c, textShadow: `0 0 6px ${c}88`, fontWeight: 600 };
  }
  if (tarqiqOn) {
    const c = activeColors.tarqiq || DEFAULT_TAJWEED_COLORS.tarqiq;
    return { color: c, textShadow: `0 0 6px ${c}88` };
  }
  return null;
}
