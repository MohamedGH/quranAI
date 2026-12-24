import { IS_ANDROID } from './audioRecorder.js';
import { splitArabicWords, stripBasmalaFromAyah, SURAH_INFO } from './arabicUtils.js';
import { safeGetItem, safeSetItem } from './safeStorage.js';
import { getHizbForSurahAyah } from './hizbUtils.js';
import { getQuarterHizbForSurahAyah } from './quarterHizbUtils.js';

export { stripBasmalaFromAyah };

export const API = "https://api.alquran.cloud/v1";
export const AUDIO_CDN_ROOT = 'https://cdn.islamic.network/quran/audio'; // bitrate is appended dynamically, see getAudioBase()
// Bitrate list: see BITRATE_FALLBACK_ORDER below (auto-detected per reciter).

export const RECITATORS = [
  { id: 'ar.alafasy',            label: 'Mishary Al-Afasy',            flag: '🇰🇼' },
  { id: 'ar.abdulbasitmurattal', label: 'Abdul Basit (Murattal)',      flag: '🇪🇬' },
  { id: 'ar.abdullahbasfar',     label: 'Abdullah Basfar',             flag: '🇸🇦' },
  { id: 'ar.abdurrahmaansudais', label: 'Abdul Rahman Al-Sudais',      flag: '🇸🇦' },
  { id: 'ar.shaatree',           label: 'Abu Bakr Ash-Shaatree',       flag: '🇸🇦' },
  { id: 'ar.ahmedajamy',         label: 'Ahmed Al-Ajamy',              flag: '🇸🇦' },
  { id: 'ar.hanirifai',          label: 'Hani Ar-Rifai',               flag: '🇸🇦' },
  { id: 'ar.husary',             label: 'Mahmoud Khalil Al-Husary',    flag: '🇪🇬' },
  { id: 'ar.husarymujawwad',     label: 'Al-Husary (Mujawwad)',        flag: '🇪🇬' },
  { id: 'ar.hudhaify',           label: 'Ali Al-Hudhaify',             flag: '🇸🇦' },
  { id: 'ar.ibrahimakhbar',      label: 'Ibrahim Al-Akhdar',           flag: '🇸🇦' },
  { id: 'ar.mahermuaiqly',       label: 'Maher Al-Muaiqly',            flag: '🇸🇦' },
  { id: 'ar.minshawi',           label: 'Mohamed Siddiq Al-Minshawi',  flag: '🇪🇬' },
  { id: 'ar.minshawimujawwad',   label: 'Al-Minshawi (Mujawwad)',      flag: '🇪🇬' },
  { id: 'ar.muhammadayyoub',     label: 'Muhammad Ayyoub',             flag: '🇸🇦' },
  { id: 'ar.muhammadjibreel',    label: 'Muhammad Jibreel',            flag: '🇪🇬' },
  { id: 'ar.saoodshuraym',       label: 'Saud Al-Shuraim',             flag: '🇸🇦' },
  { id: 'ar.parhizgar',          label: 'Shahriar Parhizgar',          flag: '🇮🇷' },
  { id: 'ar.aymanswoaid',        label: 'Ayman Sowaid',                flag: '🇸🇾' },
];

export const GLOBAL_RECITERS = [
  { key: 'alafasy', id: 'ar.alafasy', name: 'Mishary Al-Afasy', url: 'https://everyayah.com/data/Alafasy_128kbps' },
  { key: 'abdulbasit', id: 'ar.abdulbasitmurattal', name: 'Abdul Basit Murattal', url: 'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps' },
  { key: 'husary', id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', url: 'https://everyayah.com/data/Husary_128kbps' },
  { key: 'minshawi', id: 'ar.minshawi', name: 'Mohamed Siddiq Al-Minshawi', url: 'https://everyayah.com/data/Minshawy_Murattal_128kbps' },
  { key: 'ghamadi', id: 'ar.ghamadi', name: 'Saad Al-Ghamadi', url: 'https://everyayah.com/data/Ghamadi_40kbps' },
  { key: 'sudais', id: 'ar.abdurrahmaansudais', name: 'Abdur-Rahman As-Sudais', url: 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps' },
  { key: 'hudhaify', id: 'ar.hudhaify', name: 'Ali Al-Hudhaify', url: 'https://everyayah.com/data/Hudhaify_128kbps' },
];

export let _recitatorId = safeGetItem('quran_recitator', 'ar.alafasy') || 'ar.alafasy';

// Bitrate is automatic and per-reciter — not every reciter's audio is hosted at every bitrate.
// The official per-ayah API response (`audio` + `audioSecondary` fields) reports exactly which
// bitrate URLs actually exist for a given reciter — this is the same source data that backs
// cdn.islamic.network's info.json, fetched live via the API instead of parsing a static dump.
export const BITRATE_FALLBACK_ORDER = [128, 64, 192, 48, 40, 32]; // generic guess, used only until the official list arrives
export let _officialBitrates = safeGetItem('quran_official_bitrates', {}) || {};
export let _bitrateByReciter  = safeGetItem('quran_bitrate_by_reciter', {}) || {};

export const bitrateOrderFor  = (id) => (_officialBitrates[id]?.length ? _officialBitrates[id] : BITRATE_FALLBACK_ORDER);
export const getReciterBitrate = (id) => _bitrateByReciter[id] ?? bitrateOrderFor(id)[0];
export const setReciterBitrate = (id, kbps) => {
  _bitrateByReciter = { ..._bitrateByReciter, [id]: kbps };
  safeSetItem('quran_bitrate_by_reciter', _bitrateByReciter);
};
// Called when the current bitrate 404s for a reciter — advances to the next candidate in its
// (ideally official) list and remembers it, so this reciter "just works" from then on. Returns
// the new bitrate, or null if every candidate has already been exhausted.
export const markBitrateBad = (id) => {
  const order = bitrateOrderFor(id);
  const cur   = getReciterBitrate(id);
  const next  = order[order.indexOf(cur) + 1];
  if (next == null) return null;
  setReciterBitrate(id, next);
  return next;
};
// Queries the official API for the bitrates actually available for a reciter and caches the
// result. `data.audio` is the primary URL, `data.audioSecondary` lists the rest — together they
// enumerate every working `{bitrate}` for that edition, straight from the source.
export async function fetchOfficialBitrates(id) {
  if (_officialBitrates[id]) return _officialBitrates[id];
  try {
    const r = await fetch(`${API}/ayah/1/${id}`);
    const j = await r.json();
    const urls = [j?.data?.audio, ...(j?.data?.audioSecondary || [])].filter(Boolean);
    const kbps = [...new Set(urls
      .map(u => parseInt((u.match(/\/audio\/(\d+)\//) || [])[1], 10))
      .filter(n => !isNaN(n)))];
    if (!kbps.length) return null;
    kbps.sort((a, b) => (a === 128 ? -1 : b === 128 ? 1 : a - b)); // prefer 128 when it's an option
    _officialBitrates = { ..._officialBitrates, [id]: kbps };
    safeSetItem('quran_official_bitrates', _officialBitrates);
    // if what we had remembered for this reciter turns out not to be real, snap to the true default
    if (!kbps.includes(getReciterBitrate(id))) setReciterBitrate(id, kbps[0]);
    return kbps;
  } catch { return null; }
}
export const getAudioBase = () => `${AUDIO_CDN_ROOT}/${getReciterBitrate(_recitatorId)}/${_recitatorId}`;
export const setGlobalRecitator = (id) => { _recitatorId = id; safeSetItem('quran_recitator', id); };
export const getGlobalRecitator = () => _recitatorId;

// AUDIO_BASE removed — use getAudioBase() (dynamic, follows the selected reciter, bitrate is automatic)



export async function fetchSurahs() {
  const idbKey = 'surahs';
  try {
    const c = await idbGetQuran(idbKey);
    if (Array.isArray(c) && c.length === 114) return c;
  } catch {}

  try {
    const r = await fetch(`${API}/surah`);
    if (r.ok) {
      const data = (await r.json())?.data || [];
      if (Array.isArray(data) && data.length > 0) {
        await idbSetQuran(idbKey, data);
        return data;
      }
    }
  } catch (err) {
    console.warn("fetchSurahs network error:", err);
  }

  const fallback = safeGetItem(`quran_fallback_surahs`, null);
  if (Array.isArray(fallback) && fallback.length > 0) return fallback;

  // Complete offline fallback for all 114 surahs
  return SURAH_INFO.map(s => ({
    number: s.n,
    name: s.ar,
    englishName: s.en,
    numberOfAyahs: s.count,
    revelationType: s.rev === 'med' ? 'Medinan' : 'Meccan',
  }));
}

// Translation editions keyed by lang code
export const TRANS_EDITIONS = {
  fr: 'fr.hamidullah',
  en: 'en.sahih',
  tr: 'tr.diyanet',
  ur: 'ur.jalandhry',
  de: 'de.aburida',
  es: 'es.asad',
  id: 'id.indonesian',
  ru: 'ru.kuliev',
};
export const TRANS_LABELS = { fr:'🇫🇷 FR', en:'🇬🇧 EN', tr:'🇹🇷 TR', ur:'🇵🇰 UR', de:'🇩🇪 DE', es:'🇪🇸 ES', id:'🇮🇩 ID', ru:'🇷🇺 RU' };

// fetchSurahTranslation(sn, lang) → [{numberInSurah, text}] cached in IDB
export async function fetchSurahTranslation(sn, lang) {
  const edition = TRANS_EDITIONS[lang];
  if (!edition) return [];
  const idbKey = `trans:${lang}:${sn}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (Array.isArray(c) && c.length > 0) return c;
  } catch {}

  try {
    const r = await fetch(`${API}/surah/${sn}/${edition}`);
    if (r.ok) {
      const ayahs = (await r.json())?.data?.ayahs || [];
      const result = ayahs.map(a => ({ numberInSurah: a.numberInSurah, text: a.text }));
      if (result.length > 0) {
        idbSetQuran(idbKey, result).catch(() => {});
        return result;
      }
    }
  } catch {}

  const fallback = safeGetItem(`quran_fallback_trans_${lang}_${sn}`, null);
  return Array.isArray(fallback) ? fallback : [];
}

// fetchSurahWbw(sn, lang) → { [numberInSurah]: [word1Trans, word2Trans, ...] } cached in IDB
export async function fetchSurahWbw(sn, lang = 'fr') {
  if (!lang) return {};
  const idbKey = `wbw:${lang}:${sn}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (c && Object.keys(c).length > 0) return c;
  } catch {}

  try {
    const r = await fetch(`https://api.quran.com/api/v4/verses/by_chapter/${sn}?words=true&language=${encodeURIComponent(lang)}&word_translation_language=${encodeURIComponent(lang)}&per_page=300`);
    if (r.ok) {
      const j = await r.json();
      const verses = j.verses || [];
      const result = {};
      verses.forEach(v => {
        const realWords = (v.words || []).filter(w => w.char_type_name !== 'end');
        result[v.verse_number] = realWords.map(w => {
          const t = w.translation?.text || '';
          return t.replace(/<[^>]*>?/gm, '').trim();
        });
      });
      if (Object.keys(result).length > 0) {
        idbSetQuran(idbKey, result).catch(() => {});
        return result;
      }
    }
  } catch (err) {
    console.warn("fetchSurahWbw error:", err);
  }

  const fallback = safeGetItem(`quran_fallback_wbw_${lang}_${sn}`, null);
  return fallback && typeof fallback === 'object' ? fallback : {};
}

function _cleanAyahsArray(ayahs, fallbackSurahNum = null) {
  if (!Array.isArray(ayahs)) return [];
  const seen = new Set();
  const out = [];
  for (const a of ayahs) {
    if (!a) continue;
    const sn = a.surahNumber ?? a.surah?.number ?? fallbackSurahNum;
    const dedupKey = a.numberInSurah != null
      ? `${sn ?? ""}:${a.numberInSurah}`
      : (a.number != null ? `g:${a.number}` : null);
    if (dedupKey != null) {
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
    }
    const hizbQuarterVal = a.hizbQuarter ?? (sn != null && a.numberInSurah != null ? getQuarterHizbForSurahAyah(sn, a.numberInSurah) : undefined);
    const hizbVal = a.hizb ?? (hizbQuarterVal != null ? Math.ceil(hizbQuarterVal / 4) : (sn != null ? getHizbForSurahAyah(sn, a.numberInSurah) : undefined));
    const cleaned = (a.numberInSurah === 1 && a.text)
      ? stripBasmalaFromAyah(a.text, sn, a.numberInSurah)
      : a.text;
    if (cleaned !== a.text || (hizbVal !== undefined && a.hizb !== hizbVal) || (hizbQuarterVal !== undefined && a.hizbQuarter !== hizbQuarterVal) || (sn != null && a.surahNumber !== sn)) {
      out.push({
        ...a,
        ...(cleaned !== a.text ? { text: cleaned } : {}),
        ...(hizbVal !== undefined ? { hizb: hizbVal } : {}),
        ...(hizbQuarterVal !== undefined ? { hizbQuarter: hizbQuarterVal } : {}),
        ...(sn != null ? { surahNumber: sn } : {}),
      });
    } else {
      out.push(a);
    }
  }
  return out;
}

function _cleanSimpleAyatsArray(ayats, surahNum = null) {
  if (!Array.isArray(ayats)) return [];
  return ayats.map(a => {
    if (!a || a.num !== 1 || !a.text) return a;
    const cleaned = stripBasmalaFromAyah(a.text, surahNum, a.num);
    return cleaned !== a.text ? { ...a, text: cleaned } : a;
  });
}

export async function fetchAyats(n) {
  const idbKey = `alafasy:${n}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (c && Array.isArray(c.ayahs) && c.ayahs.length > 0) {
      return { ...c, ayahs: _cleanAyahsArray(c.ayahs, n) };
    }
  } catch {}

  try {
    const r = await fetch(`${API}/surah/${n}/ar.alafasy`);
    if (r.ok) {
      const rawData = (await r.json())?.data || { ayahs: [] };
      if (Array.isArray(rawData.ayahs) && rawData.ayahs.length > 0) {
        const data = { ...rawData, ayahs: _cleanAyahsArray(rawData.ayahs, n) };
        await idbSetQuran(idbKey, data);
        return data;
      }
    }
  } catch (err) {
    console.warn(`fetchAyats(${n}) error, checking fallbacks:`, err);
  }

  // Resilient fallback: Try default uthmani text
  try {
    const defAyahs = await fetchSurahDefault(n);
    if (Array.isArray(defAyahs) && defAyahs.length > 0) {
      const constructed = { number: n, ayahs: _cleanAyahsArray(defAyahs, n) };
      await idbSetQuran(idbKey, constructed);
      return constructed;
    }
  } catch {}

  const fallback = safeGetItem(`quran_fallback_alafasy_${n}`, null);
  if (fallback && Array.isArray(fallback.ayahs) && fallback.ayahs.length > 0) {
    const recovered = { ...fallback, ayahs: _cleanAyahsArray(fallback.ayahs, n) };
    await idbSetQuran(idbKey, recovered);
    return recovered;
  }

  // Resilient fallback: Try simple concordance text if available in cache
  try {
    const simple = await fetchSurahSimple(n);
    if (Array.isArray(simple) && simple.length > 0) {
      const recovered = {
        number: n,
        ayahs: _cleanAyahsArray(
          simple.map(a => ({
            numberInSurah: a.num,
            text: a.text,
            surahNumber: n,
            hizb: getHizbForSurahAyah(n, a.num),
            hizbQuarter: getQuarterHizbForSurahAyah(n, a.num),
          })),
          n
        ),
      };
      return recovered;
    }
  } catch {}

  return { ayahs: [] };
}

// /surah/${n}/quran-simple  →  [{num, text}, …]
export async function fetchSurahSimple(n) {
  const idbKey = `text:${n}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (Array.isArray(c) && c.length > 0) return _cleanSimpleAyatsArray(c, n);
  } catch {}

  try {
    const r = await fetch(`${API}/surah/${n}/quran-simple`);
    if (r.ok) {
      const data = (await r.json())?.data?.ayahs || [];
      const ayats = _cleanSimpleAyatsArray(
        data.map(a => ({ num: a.numberInSurah, text: a.text })),
        n
      );
      if (ayats.length > 0) {
        await idbSetQuran(idbKey, ayats);
        return ayats;
      }
    }
  } catch {}

  const fallback = safeGetItem(`quran_fallback_text_${n}`, null);
  if (!Array.isArray(fallback) || fallback.length === 0) return [];
  const recovered = _cleanSimpleAyatsArray(fallback, n);
  await idbSetQuran(idbKey, recovered);
  return recovered;
}

// /surah/${n}  (default edition — used for ayat texts in MemoriseMode etc.)
export async function fetchSurahDefault(n) {
  const idbKey = `simple:${n}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (Array.isArray(c) && c.length > 0) return _cleanAyahsArray(c, n);
  } catch {}

  try {
    const r = await fetch(`${API}/surah/${n}`);
    if (r.ok) {
      const rawAyahs = (await r.json())?.data?.ayahs || [];
      const ayahs = _cleanAyahsArray(rawAyahs, n);
      if (ayahs.length > 0) {
        await idbSetQuran(idbKey, ayahs);
        return ayahs;
      }
    }
  } catch {}

  const fallback = safeGetItem(`quran_fallback_simple_${n}`, null);
  if (!Array.isArray(fallback) || fallback.length === 0) return [];
  const recovered = _cleanAyahsArray(fallback, n);
  await idbSetQuran(idbKey, recovered);
  return recovered;
}

// Static surah metadata cache: hizb, juz, page (from ayat 1) + total word count
export async function fetchSurahMeta(n) {
  const idbKey = `smeta:${n}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (c && c.wordCount != null) return c;
  } catch {}

  const ayahs = await fetchSurahDefault(n);
  const a1 = ayahs[0] || {};
  const wordCount = ayahs.reduce((s, a) => s + splitArabicWords(a.text || '').length, 0);
  const meta = {
    hizb:      a1.hizbQuarter != null ? Math.ceil(a1.hizbQuarter / 4) : null,
    juz:       a1.juz  ?? null,
    page:      a1.page ?? null,
    wordCount,
  };
  if (wordCount > 0) await idbSetQuran(idbKey, meta);
  return meta;
}

// Single-ayah meta (page, juz, hizb, manzil, ruku, sajda) — cached per-surah
export async function fetchAyahMeta(sn, an) {
  const ayahs = await fetchSurahDefault(sn);
  return ayahs.find(a => a.numberInSurah === an) || null;
}
export const fetchAyatMeta = fetchAyahMeta;

export async function fetchQuranPage(pageNum) {
  const key = `mushaf_page:${pageNum}`;
  try {
    const c = await idbGetQuran(key);
    if (Array.isArray(c) && c.length > 0) return _cleanAyahsArray(c);
  } catch {}

  try {
    const r = await fetch(`${API}/page/${pageNum}/quran-uthmani`);
    if (r.ok) {
      const rawAyahs = (await r.json())?.data?.ayahs || [];
      const ayahs = _cleanAyahsArray(rawAyahs);
      if (ayahs.length > 0) {
        idbSetQuran(key, ayahs).catch(() => {});
        return ayahs;
      }
    }
  } catch {}

  const fallback = safeGetItem(`quran_fallback_page_${pageNum}`, null);
  return Array.isArray(fallback) ? _cleanAyahsArray(fallback) : [];
}

// Static page-level metadata: hizb, juz, word count — cached in IDB as pmeta:N
export async function fetchPageMeta(pageNum) {
  const idbKey = `pmeta:${pageNum}`;
  try {
    const c = await idbGetQuran(idbKey);
    if (c && c.wordCount != null) return c;
  } catch {}

  const ayahs = await fetchQuranPage(pageNum);
  const a1 = ayahs[0] || {};
  const wordCount = ayahs.reduce((s, a) => s + splitArabicWords(a.text || '').length, 0);
  const meta = {
    hizb:      a1.hizbQuarter != null ? Math.ceil(a1.hizbQuarter / 4) : null,
    juz:       a1.juz  ?? null,
    ayatCount: ayahs.length,
    wordCount,
  };
  if (wordCount > 0) idbSetQuran(idbKey, meta).catch(() => {});
  return meta;
}

export function _stripBasmalaWords(words, sn) {
  // Strip first 4 words (basmala) from ayat 1 timestamps for non-Fatiha/Tawba surahs
  if (!words || words.length <= 4 || sn === 1 || sn === 9) return words;
  const stripD = s => s.replace(/[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED\ufeff\u200B-\u200F]/g, '');
  const firstWord = words[0]?.chars?.map(c => c.char).join('') || '';
  if (stripD(firstWord).startsWith('بسم')) return words.slice(4);
  return words;
}

export function parseTimestampsFile(data, surahNum, keyPrefix, defaultAyatNum = null) {
  const result = {};
  const pfx = keyPrefix ? `${keyPrefix}:` : "";
  // Accept the app's one-ayat export ({ words }), the full-surah array format,
  // and common field aliases used by timestamp exporters.
  let source = data;
  if (source && !Array.isArray(source) && typeof source === "object") {
    if (source.timestamps && (Array.isArray(source.timestamps) || source.timestamps.words)) {
      source = source.timestamps;
    } else if (source.data && (Array.isArray(source.data) || source.data.words)) {
      source = source.data;
    }
  }

  const records = Array.isArray(source) ? source : [source];
  records.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const words = item.words || item.wordTimings || item.word_timestamps || item.word_timings;
    if (!Array.isArray(words) || words.length === 0) return;

    const rawSurah = item.surah ?? item.surahNum ?? item.chapter ?? surahNum;
    const rawAyat = item.ayat ?? item.ayah ?? item.verse ?? item.numberInSurah ?? defaultAyatNum;
    const sn = Number(rawSurah);
    const ayatNum = Number(rawAyat);
    if (!Number.isInteger(sn) || sn < 1 || sn > 114) return;
    if (!Number.isInteger(ayatNum) || ayatNum < 1) return;

    const processedWords = ayatNum === 1 ? _stripBasmalaWords(words, sn) : words;
    result[`${pfx}${sn}:${ayatNum}`] = { words: processedWords };
  });
  return result;
}

const hasUsableTimestampWord = (word) => {
  if (!word || typeof word !== "object") return false;
  if (Number.isFinite(Number(word.start)) && Number.isFinite(Number(word.end)) && Number(word.end) > Number(word.start)) {
    return true;
  }
  const chars = Array.isArray(word.chars) ? word.chars : [];
  if (!chars.length) return false;
  const firstStart = Number(chars[0]?.start);
  const lastEnd = Number(chars[chars.length - 1]?.end);
  return Number.isFinite(firstStart) && Number.isFinite(lastEnd) && lastEnd > firstStart;
};

/**
 * Imports an uploaded JSON file for the currently open ayat.
 * A one-ayat export without surah/ayat metadata is bound to the selected ayat.
 * Imported data is merged into the reciter/surah cache and persisted in IndexedDB.
 */
export async function importAyatTimestampsFile(data, surahNum, ayatNum, recitatorId = "ar.alafasy") {
  const surah = Number(surahNum);
  const ayat = Number(ayatNum);
  const reciter = String(recitatorId || "ar.alafasy");
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayat) || ayat < 1) {
    throw new Error("Sourate ou ayat sélectionné invalide : impossible d’associer le fichier.");
  }

  const parsed = parseTimestampsFile(data, surah, reciter, ayat);
  const currentKey = `${reciter}:${surah}:${ayat}`;
  const currentTimestamps = parsed[currentKey];
  if (!currentTimestamps?.words?.length) {
    const found = Object.keys(parsed);
    throw new Error(found.length
      ? `Le fichier contient des timestamps pour ${found.join(", ")}, mais pas pour l’ayat ${surah}:${ayat} sélectionné.`
      : "Format JSON non reconnu : aucun tableau words contenant les timings n’a été trouvé.");
  }
  if (!currentTimestamps.words.some(hasUsableTimestampWord)) {
    throw new Error("Le fichier contient des mots, mais aucun timestamp de début/fin valide. Vérifiez les champs start/end ou chars[].start/end (en millisecondes).");
  }

  const memKey = `${reciter}:${surah}`;
  const cacheKey = `ts:${reciter}:${surah}`;
  const cached = tsMemCache[memKey] || await idbGet(cacheKey) || {};
  const merged = { ...cached, ...parsed };
  tsMemCache[memKey] = merged;
  delete tsMissingCache[memKey];
  await idbSet(cacheKey, merged);

  return {
    ok: true,
    timestamps: currentTimestamps,
    allTimestamps: merged,
    loadedAyats: Object.keys(parsed).length,
    wordCount: currentTimestamps.words.length,
    surahNum: surah,
    ayatNum: ayat,
    recitatorId: reciter,
  };
}

// ─── IndexedDB timestamps cache ───────────────────────────────────────────────
export const IDB_NAME        = 'quran-ts-cache';
export const IDB_STORE       = 'timestamps';
export const IDB_QURAN_STORE = 'quran';
export const tsMemCache     = {};
export const tsMissingCache = {};
export const quranMemCache  = {};
export let _tsDbPromise = null;

export function openTsDb() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error("No indexedDB"));
  if (!_tsDbPromise) {
    _tsDbPromise = new Promise((res, rej) => {
      try {
        const req = indexedDB.open(IDB_NAME, 3);
        req.onupgradeneeded = e => {
          try {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(IDB_STORE))       db.createObjectStore(IDB_STORE);
            if (!db.objectStoreNames.contains(IDB_QURAN_STORE)) db.createObjectStore(IDB_QURAN_STORE);
            if (!db.objectStoreNames.contains('audio'))         db.createObjectStore('audio');
          } catch (err) {
            rej(err);
          }
        };
        req.onsuccess = e => {
          const db = e.target.result;
          db.onversionchange = () => { db.close(); _tsDbPromise = null; };
          db.onclose = () => { _tsDbPromise = null; };
          res(db);
        };
        req.onerror = e => { _tsDbPromise = null; rej(e.target.error || new Error("IDB Open Error")); };
        req.onblocked = () => { _tsDbPromise = null; rej(new Error("IDB Blocked")); };
      } catch (err) {
        _tsDbPromise = null;
        rej(err);
      }
    });
  }
  return _tsDbPromise;
}

export async function idbGetQuran(key) {
  if (quranMemCache[key] != null) return quranMemCache[key];
  try {
    const db = await openTsDb();
    const result = await new Promise((res) => {
      try {
        const tx  = db.transaction(IDB_QURAN_STORE, 'readonly');
        const req = tx.objectStore(IDB_QURAN_STORE).get(key);
        req.onsuccess = () => res(req.result ?? null);
        req.onerror   = () => res(null);
      } catch {
        res(null);
      }
    });
    if (result != null) {
      quranMemCache[key] = result;
      return result;
    }
  } catch {}

  // Local fallback
  try {
    const local = safeGetItem(`quran_fallback_${key}`, null);
    if (local != null) {
      quranMemCache[key] = local;
      return local;
    }
  } catch {}

  return null;
}

export async function idbSetQuran(key, val) {
  if (val == null) return;
  quranMemCache[key] = val;
  try {
    safeSetItem(`quran_fallback_${key}`, val);
  } catch {}
  try {
    const db = await openTsDb();
    await new Promise((res) => {
      try {
        const tx = db.transaction(IDB_QURAN_STORE, 'readwrite');
        tx.objectStore(IDB_QURAN_STORE).put(val, key);
        tx.oncomplete = () => res();
        tx.onerror    = () => res();
      } catch {
        res();
      }
    });
  } catch {}
}

export async function idbGet(key) {
  if (tsMemCache[key] != null) return tsMemCache[key];
  try {
    const db = await openTsDb();
    return await new Promise((res) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => res(req.result ?? null);
        req.onerror = () => res(null);
      } catch {
        res(null);
      }
    });
  } catch {
    return null;
  }
}

export async function idbSet(key, val) {
  if (val == null) return;
  tsMemCache[key] = val;
  try {
    const db = await openTsDb();
    await new Promise((res) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      } catch {
        res();
      }
    });
  } catch {}
}

// ─── Auto-load timestamps for a surah (per reciter) ──────────────────────────
// Optional remote source configured at build time. Never point production users
// at localhost: on Firebase Hosting that is the user's own device, not our server.
export const TS_SERVER_BASE = (import.meta.env?.VITE_TIMESTAMPS_BASE_URL || "").replace(/\/$/, "");
export const TS_ANDROID_BASE = "/assets/timestamps";

const emitTimestampStatus = (callback, status, details = {}, { silent = false } = {}) => {
  const payload = { status, ...details };
  try { callback?.(payload); } catch (error) {
    console.warn("[QuranAI][Timestamps] Status callback failed:", error);
  }
  if (silent) return;
  if (status === "error") console.warn("[QuranAI][Timestamps] Optional timestamps unavailable:", payload);
  else if (status === "attempt-failed") console.info("[QuranAI][Timestamps] Source skipped:", payload);
  else console.info("[QuranAI][Timestamps]", payload);
};

async function fetchTimestampJson(url, timeoutMs = 8000) {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timeoutId = null;
  try {
    if (controller) timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!response.ok) {
      return { ok: false, reason: `HTTP ${response.status} ${response.statusText || ""}`.trim() };
    }

    const contentType = response.headers?.get?.("content-type") || "";
    const body = await response.text();
    if (/text\/html/i.test(contentType) || /^\s*(?:<!doctype\s+html|<html[\s>])/i.test(body)) {
      return {
        ok: false,
        reason: "Réponse HTML au lieu du JSON des timestamps (probable réécriture Firebase vers index.html).",
      };
    }

    let data;
    try {
      data = JSON.parse(body);
    } catch (error) {
      return { ok: false, reason: `JSON invalide : ${error?.message || "erreur de parsing"}` };
    }
    return { ok: true, data };
  } catch (error) {
    const reason = error?.name === "AbortError"
      ? `Délai dépassé après ${timeoutMs} ms`
      : (error?.message || String(error));
    return { ok: false, reason };
  } finally {
    if (timeoutId != null) clearTimeout(timeoutId);
  }
}

export async function loadTimestampsForSurah(surahNum, recitatorId = "ar.alafasy", options = {}) {
  const onStatus = options?.onStatus;
  const silent = options?.silent ?? !onStatus;
  const force = Boolean(options?.force);
  const surah = Number(surahNum);
  const reciter = String(recitatorId || "ar.alafasy");
  const memKey = `${reciter}:${surah}`;
  const cacheKey = `ts:${reciter}:${surah}`;
  const file = `surah_${String(surah).padStart(3, "0")}.json`;
  const report = (status, details = {}) => emitTimestampStatus(
    onStatus,
    status,
    { surahNum: surah, recitatorId: reciter, ...details },
    { silent }
  );

  if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
    const message = `Numéro de sourate invalide : ${surahNum}.`;
    report("error", { message, attempts: [] });
    return null;
  }

  report("loading", { message: `Recherche des timestamps pour ${reciter}, sourate ${surah}…` });

  const memoryCache = tsMemCache[memKey];
  if (memoryCache && Object.keys(memoryCache).length > 0) {
    report("loaded", { source: "mémoire", count: Object.keys(memoryCache).length, message: "Timestamps récupérés depuis la mémoire." });
    return memoryCache;
  }

  const cached = await idbGet(cacheKey);
  if (cached && typeof cached === "object" && Object.keys(cached).length > 0) {
    tsMemCache[memKey] = cached;
    delete tsMissingCache[memKey];
    report("loaded", { source: "IndexedDB", count: Object.keys(cached).length, message: "Timestamps récupérés depuis le cache local." });
    return cached;
  }

  if (!force && !onStatus && tsMissingCache[memKey]) {
    return null;
  }

  const reciterPath = encodeURIComponent(reciter);
  const configuredUrl = TS_SERVER_BASE ? `${TS_SERVER_BASE}/${reciterPath}/${file}` : null;
  const urlsToTry = [
    ...(configuredUrl ? [configuredUrl] : []),
    `${TS_ANDROID_BASE}/${reciterPath}/${file}`,
    `/sourate/${reciterPath}/${file}`,
  ].filter((url, index, list) => list.indexOf(url) === index);

  const attempts = [];
  for (const url of urlsToTry) {
    report("attempt", { url, message: `Test de la source : ${url}` });
    const fetched = await fetchTimestampJson(url);
    if (!fetched.ok) {
      const attempt = { url, reason: fetched.reason };
      attempts.push(attempt);
      report("attempt-failed", { ...attempt, message: `Échec de ${url} : ${fetched.reason}` });
      continue;
    }

    const parsed = parseTimestampsFile(fetched.data, surah, reciter);
    if (!parsed || Object.keys(parsed).length === 0) {
      const attempt = { url, reason: "JSON reçu, mais aucun ayat/words reconnu dans le format attendu." };
      attempts.push(attempt);
      report("attempt-failed", { ...attempt, message: attempt.reason });
      continue;
    }

    tsMemCache[memKey] = parsed;
    delete tsMissingCache[memKey];
    idbSet(cacheKey, parsed).catch((error) => {
      console.warn("[QuranAI][Timestamps] IndexedDB cache write failed:", { cacheKey, error });
    });
    report("loaded", {
      source: url,
      count: Object.keys(parsed).length,
      message: `${Object.keys(parsed).length} ayat avec timestamps chargés depuis ${url}.`,
    });
    return parsed;
  }

  tsMissingCache[memKey] = true;
  const htmlFallback = attempts.some((attempt) => /Réponse HTML/.test(attempt.reason));
  const message = htmlFallback
    ? `Aucun fichier de timestamps disponible pour ${reciter}, sourate ${surah}. Firebase renvoie la page HTML de l’application à la place du JSON : le fichier doit être ajouté dans public/assets/timestamps/${reciter}/${file} ou une source VITE_TIMESTAMPS_BASE_URL doit être configurée.`
    : `Impossible de charger les timestamps de ${reciter}, sourate ${surah}. Aucune source n’a fourni un JSON valide. Consultez les détails des sources testées.`;
  report("error", { message, attempts });
  return null;
}

// Fix degenerate timestamp chars where start===end by extending to next real boundary
export function fixChars(chars) {
  if (!chars?.length) return [];
  const wordEnd = chars[chars.length - 1].end;
  return chars.map((c, ci) => {
    if (c.start === c.end) {
      const nextReal = chars.slice(ci + 1).find(x => x.end > c.start);
      return { ...c, end: nextReal ? nextReal.start : wordEnd };
    }
    return c;
  });
}