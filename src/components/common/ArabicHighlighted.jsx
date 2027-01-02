import React, { useMemo, useRef, useEffect, useState, useCallback } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { fixChars } from "../../utils/reciterAudio.js";
import {
  isQalqala,
  getMaddType,
  isIzhar,
  isIdgham,
  isIqlab,
  isIkhfa,
  isGhunnah,
  isTafkhim,
  isTarqiq,
  getTajweedStyleForChar,
  getActiveTajweedColors,
} from "../../utils/tajweedRules.js";

// ─── PlayingArabicHighlighted — zero-rerender highlight via DOM refs ─────────
// Renders chars once, then updates active/done classes via direct RAF + DOM refs only.
export const PlayingArabicHighlighted = React.memo(function PlayingArabicHighlighted({
  text, timestamps, mode, playingPart, ld, showQalqala, showMadd, showIzhar, showIdgham, showIkhfa, showIqlab, showGhunnah, showShadda, showTajweedTone,
  palette, customColors, colors, className = "ayat-arabic", silencedWordIndices = null, silenceMode = "mute", isGlobalSilence = false,
}) {
  const containerRef  = useRef(null);
  const charDataRef   = useRef(null); // flat array of {start,end,el}

  // Build flat char metadata once per timestamps change
  const charData = useMemo(() => {
    if (!timestamps?.words) return null;
    const flat = [];
    timestamps.words.forEach(word => {
      const chars = fixChars(word.chars || []);
      chars.forEach(c => flat.push({ start: c.start, end: c.end }));
    });
    return flat;
  }, [timestamps]);

  charDataRef.current = charData;

  // Direct DOM highlight loop driven by RAF + events — zero React re-renders, zero Redux overhead
  useEffect(() => {
    const flat = charDataRef.current;
    if (!flat || !containerRef.current) return;

    let rangeStartMs = null;
    if (mode === 'part') {
      const activePart = (ld?.parts || []).find(p => p.id === playingPart?.partId);
      const firstWordIdx = activePart?.wordIndices?.[0];
      rangeStartMs = firstWordIdx != null ? timestamps?.words?.[firstWordIdx]?.chars?.[0]?.start : null;
    }

    let rafId = null;
    let lastMs = -1;

    const getCurMs = () => {
      if (mode === 'main') {
        const audio = window.__quranMainAudio;
        return audio ? audio.currentTime * 1000 : 0;
      } else if (mode === 'part') {
        const audio = window.__quranPartAudio;
        return audio ? audio.currentTime * 1000 : 0;
      } else {
        const audio = window.__quranLocalAudio;
        return audio ? audio.currentTime * 1000 : (window.__quranLocalMs ?? 0);
      }
    };

    const updateDomClasses = (curMs) => {
      const spans = containerRef.current ? containerRef.current.querySelectorAll('.char-span') : null;
      if (spans && spans.length === flat.length) {
        for (let i = 0; i < flat.length; i++) {
          const { start, end } = flat[i];
          const active = curMs >= start && curMs <= end;
          const done   = curMs > end && curMs > 0 && (rangeStartMs == null || end > rangeStartMs);
          const el = spans[i];
          if (active) {
            if (!el.classList.contains('char-active')) {
              el.classList.add('char-active');
              el.classList.remove('char-done');
            }
          } else if (done) {
            if (!el.classList.contains('char-done')) {
              el.classList.add('char-done');
              el.classList.remove('char-active');
            }
          } else {
            if (el.classList.contains('char-active') || el.classList.contains('char-done')) {
              el.classList.remove('char-active', 'char-done');
            }
          }
        }
      }
    };

    const tick = () => {
      const curMs = getCurMs();
      if (Math.abs(curMs - lastMs) >= 12) {
        lastMs = curMs;
        updateDomClasses(curMs);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    // Event-based immediate sync for mobile wake/focus/timeupdate
    const handleSync = () => {
      const curMs = getCurMs();
      lastMs = curMs;
      updateDomClasses(curMs);
    };

    document.addEventListener('visibilitychange', handleSync);
    window.addEventListener('pageshow', handleSync);
    window.addEventListener('focus', handleSync);

    const targetAudio = mode === 'main' ? window.__quranMainAudio : mode === 'part' ? window.__quranPartAudio : window.__quranLocalAudio;
    if (targetAudio) {
      targetAudio.addEventListener('timeupdate', handleSync);
      targetAudio.addEventListener('seeked', handleSync);
      targetAudio.addEventListener('play', handleSync);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleSync);
      window.removeEventListener('pageshow', handleSync);
      window.removeEventListener('focus', handleSync);
      if (targetAudio) {
        targetAudio.removeEventListener('timeupdate', handleSync);
        targetAudio.removeEventListener('seeked', handleSync);
        targetAudio.removeEventListener('play', handleSync);
      }
      if (containerRef.current) {
        const spans = containerRef.current.querySelectorAll('.char-span');
        spans.forEach(s => s.classList.remove('char-active', 'char-done'));
      }
    };
  }, [mode, timestamps, ld, playingPart]);

  // Render static chars (no active/done — DOM handles it)
  return (
    <ArabicHighlighted
      ref={containerRef}
      className={className}
      text={text}
      timestamps={timestamps}
      currentMs={-1}
      preserveCharSpans
      showQalqala={showQalqala}
      showMadd={showMadd}
      showIzhar={showIzhar}
      showIdgham={showIdgham}
      showIkhfa={showIkhfa}
      showIqlab={showIqlab}
      showGhunnah={showGhunnah}
      showShadda={showShadda}
      showTajweedTone={showTajweedTone}
      palette={palette}
      customColors={customColors}
      colors={colors}
      silencedWordIndices={silencedWordIndices}
      silenceMode={silenceMode}
      isGlobalSilence={isGlobalSilence}
    />
  );
});

const STATIC_TAJWEED_CACHE_LIMIT = 600;
const staticTajweedCache = new Map();
const customColorKeyCache = new WeakMap();

function getCustomColorCacheKey(customObj) {
  if (!customObj || typeof customObj !== "object") return "";
  let cached = customColorKeyCache.get(customObj);
  if (cached !== undefined) return cached;
  cached = JSON.stringify(customObj);
  customColorKeyCache.set(customObj, cached);
  return cached;
}

// Share one IntersectionObserver for all Ayat in the active reader. Each row
// keeps its text in the DOM, but expensive per-character Tajweed metadata is
// materialized only close to the visible scroll window.
const ayatVisibilityObservers = new WeakMap();

function observeAyatNearViewport(element, onChange) {
  const root = element?.closest?.(".ayat-scroll");
  if (!root || typeof IntersectionObserver === "undefined") return null;

  let shared = ayatVisibilityObservers.get(root);
  if (!shared) {
    const callbacks = new Map();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => callbacks.get(entry.target)?.(entry.isIntersecting));
    }, { root, rootMargin: "700px 0px", threshold: 0 });
    shared = { observer, callbacks };
    ayatVisibilityObservers.set(root, shared);
  }

  shared.callbacks.set(element, onChange);
  shared.observer.observe(element);

  return () => {
    shared.observer.unobserve(element);
    shared.callbacks.delete(element);
    if (shared.callbacks.size === 0) {
      shared.observer.disconnect();
      ayatVisibilityObservers.delete(root);
    }
  };
}

const ArabicHighlightedRenderer = React.forwardRef(function ArabicHighlightedRenderer({
  text, timestamps, currentMs, rangeStartMs, showQalqala, showMadd, showIzhar, showIdgham,
  showIkhfa, showIqlab, showGhunnah, showShadda = true, showTajweedTone,
  palette, customColors, colors, tajweedColorsEnabled = true, preserveCharSpans = false,
  deferTajweedUntilVisible = false, wrapWordsWithIndex = false, className = "ayat-arabic",
  silencedWordIndices = null, silenceMode = "mute", isGlobalSilence = false,
}, ref) {
  const elementRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(!deferTajweedUntilVisible);
  const setElementRef = useCallback((node) => {
    elementRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);

  useEffect(() => {
    if (!deferTajweedUntilVisible) {
      setIsNearViewport(true);
      return undefined;
    }
    const stopObserving = observeAyatNearViewport(elementRef.current, setIsNearViewport);
    if (!stopObserving) {
      // Preserve the full Tajweed experience in browsers without IntersectionObserver
      // or when the component is rendered outside the normal Quran reader.
      setIsNearViewport(true);
      return undefined;
    }
    return stopObserving;
  }, [deferTajweedUntilVisible]);

  const effectiveShowShadda = showShadda !== undefined ? showShadda : true;
  const activePalette = palette || "classic";
  const activeCustom = customColors || {};
  const activeColors = colors || getActiveTajweedColors(activePalette, activeCustom);
  const hasTajweed = tajweedColorsEnabled !== false && (
    showQalqala || showMadd || showIzhar || showIdgham || showIkhfa || showIqlab ||
    showGhunnah || effectiveShowShadda || showTajweedTone
  );
  const shouldRenderTajweed = hasTajweed && (!deferTajweedUntilVisible || isNearViewport);
  const silencedSet = useMemo(() => {
    if (!silencedWordIndices) return null;
    if (silencedWordIndices instanceof Set) {
      return silencedWordIndices.size > 0 ? silencedWordIndices : null;
    }
    if (Array.isArray(silencedWordIndices) && silencedWordIndices.length > 0) {
      return new Set(silencedWordIndices);
    }
    return null;
  }, [silencedWordIndices]);
  const hasSilencedWords = Boolean(silencedSet && silencedSet.size > 0);

  // Avoid retaining per-character objects for every off-screen Ayat. The underlying
  // Arabic text remains present; only decorative Tajweed spans are deferred.
  const renderedContent = useMemo(() => {
    if (!shouldRenderTajweed && !preserveCharSpans) return null;

    const canUseStaticFlat = !preserveCharSpans && !wrapWordsWithIndex && !hasSilencedWords;
    const canUseCache = Boolean(
      text && shouldRenderTajweed && canUseStaticFlat && (!timestamps?.words || timestamps.words.length === 0)
    );
    const cacheKey = canUseCache
      ? `${showQalqala ? 1 : 0}${showMadd ? 1 : 0}${showIzhar ? 1 : 0}${showIdgham ? 1 : 0}${showIkhfa ? 1 : 0}${showIqlab ? 1 : 0}${showGhunnah ? 1 : 0}${effectiveShowShadda ? 1 : 0}${showTajweedTone ? 1 : 0}|${activePalette}|${getCustomColorCacheKey(activeCustom)}|${text}`
      : null;
    if (cacheKey && staticTajweedCache.has(cacheKey)) {
      return staticTajweedCache.get(cacheKey);
    }

    let wordsWithChars = [];
    if (timestamps?.words && timestamps.words.length > 0) {
      wordsWithChars = timestamps.words.map(w => fixChars(w.chars || []));
    } else if (text) {
      const rawWords = (wrapWordsWithIndex || hasSilencedWords) ? text.split(" ").filter(Boolean) : text.split(" ");
      wordsWithChars = rawWords.map(w => [...w].map(ch => ({ char: ch, start: 0, end: 0 })));
    } else {
      return null;
    }

    const fullChars = [];
    const wordCharMap = [];
    wordsWithChars.forEach((chars, wi) => {
      wordCharMap[wi] = [];
      chars.forEach((c, ci) => {
        wordCharMap[wi][ci] = fullChars.length;
        fullChars.push(c.char);
      });
      if (wi < wordsWithChars.length - 1) fullChars.push(" ");
    });

    const tajweedOptions = {
      showQalqala, showMadd, showIzhar, showIdgham, showIkhfa, showIqlab,
      showGhunnah, showShadda: effectiveShowShadda, showTajweedTone, colors: activeColors,
    };

    if (canUseStaticFlat) {
      // Static reader path: omit per-word wrapper <span> elements and coalesce
      // consecutive unstyled characters (including spaces) into plain strings,
      // while keeping one .char-span per Tajweed-styled character.
      const flatNodes = [];
      let textBuf = "";
      let spanKey = 0;
      const wordCount = wordsWithChars.length;
      for (let wi = 0; wi < wordCount; wi += 1) {
        const chars = wordsWithChars[wi];
        const mapRow = wordCharMap[wi];
        for (let ci = 0; ci < chars.length; ci += 1) {
          const ch = chars[ci].char;
          const fullIdx = mapRow?.[ci] ?? -1;
          const tajStyle = fullIdx !== -1 && shouldRenderTajweed
            ? getTajweedStyleForChar(fullChars, fullIdx, tajweedOptions) || undefined
            : undefined;
          if (tajStyle) {
            if (textBuf) {
              flatNodes.push(textBuf);
              textBuf = "";
            }
            flatNodes.push(<span key={spanKey++} className="char-span" style={tajStyle}>{ch}</span>);
          } else {
            textBuf += ch;
          }
        }
        if (wi < wordCount - 1) textBuf += " ";
      }
      if (textBuf) flatNodes.push(textBuf);
      const result = { flat: true, nodes: flatNodes };
      if (cacheKey) {
        if (staticTajweedCache.size >= STATIC_TAJWEED_CACHE_LIMIT) {
          const oldestKey = staticTajweedCache.keys().next().value;
          staticTajweedCache.delete(oldestKey);
        }
        staticTajweedCache.set(cacheKey, result);
      }
      return result;
    }

    const computed = wordsWithChars.map((chars, wi) => chars.map((c, ci) => {
      const fullIdx = wordCharMap[wi]?.[ci] ?? -1;
      if (fullIdx === -1) return { char: c.char, start: c.start, end: c.end, tajStyle: undefined };
      const tajStyle = shouldRenderTajweed
        ? getTajweedStyleForChar(fullChars, fullIdx, tajweedOptions) || undefined
        : undefined;
      return { char: c.char, start: c.start, end: c.end, tajStyle };
    }));
    return { flat: false, words: computed };
  }, [
    text, timestamps, showQalqala, showMadd, showIzhar, showIdgham, showIkhfa, showIqlab,
    showGhunnah, effectiveShowShadda, showTajweedTone, shouldRenderTajweed,
    activePalette, activeCustom, activeColors, preserveCharSpans, wrapWordsWithIndex, hasSilencedWords,
  ]);

  const dataAttributes = {
    "data-tajweed-rendered": shouldRenderTajweed ? "true" : "false",
    "data-tajweed-deferred": deferTajweedUntilVisible ? "true" : "false",
  };
  const silenceTitle = silenceMode === "skip"
    ? "Mot sauté pendant la lecture (mode silence)"
    : "Mot passé sous silence pendant la lecture (mode silence)";

  if (!renderedContent) {
    if ((wrapWordsWithIndex || hasSilencedWords) && text) {
      const words = text.split(" ").filter(Boolean);
      return (
        <div className={className} ref={setElementRef} {...dataAttributes}>
          {words.map((w, wi) => {
            const isSilenced = Boolean(silencedSet?.has(wi));
            return (
              <React.Fragment key={wi}>
                <span
                  data-ayat-word-index={wi}
                  className={isSilenced ? "is-silenced-word is-global-silenced-word ayat-word-silenced" : undefined}
                  data-silenced={isSilenced ? "true" : undefined}
                  data-global-silenced={isSilenced && isGlobalSilence ? "true" : undefined}
                  data-silence-mode={isSilenced ? silenceMode : undefined}
                  title={isSilenced ? silenceTitle : undefined}
                >
                  {w}
                  {isSilenced && (
                    <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
                  )}
                </span>
                {wi < words.length - 1 ? " " : ""}
              </React.Fragment>
            );
          })}
        </div>
      );
    }
    return <div className={className} ref={setElementRef} {...dataAttributes}>{text}</div>;
  }

  if (renderedContent.flat) {
    return (
      <div className={className} ref={setElementRef} {...dataAttributes}>
        {renderedContent.nodes}
      </div>
    );
  }

  return (
    <div className={className} ref={setElementRef} {...dataAttributes}>
      {renderedContent.words.map((chars, wi) => {
        const isSilenced = Boolean(silencedSet?.has(wi));
        return (
          <React.Fragment key={wi}>
            <span
              data-ayat-word-index={wi}
              className={isSilenced ? "is-silenced-word is-global-silenced-word ayat-word-silenced" : undefined}
              data-silenced={isSilenced ? "true" : undefined}
              data-global-silenced={isSilenced && isGlobalSilence ? "true" : undefined}
              data-silence-mode={isSilenced ? silenceMode : undefined}
              title={isSilenced ? silenceTitle : undefined}
            >
              {chars.map((c, ci) => (
                preserveCharSpans || c.tajStyle
                  ? <span key={ci} className="char-span" style={c.tajStyle}>{c.char}</span>
                  : c.char
              ))}
              {isSilenced && (
                <span className="silenced-word-inline-badge" aria-hidden="true">🔇</span>
              )}
            </span>
            {wi < renderedContent.words.length - 1 ? " " : ""}
          </React.Fragment>
        );
      })}
    </div>
  );
});

export const ArabicHighlighted = React.memo(React.forwardRef(function ArabicHighlighted(props, ref) {
  let storePalette = "classic";
  let storeCustomColors = {};
  let storeShowShadda = true;
  let storeTajweedColorsEnabled = true;
  try {
    storePalette = useSelector(sel.tajweedPalette) || "classic";
    storeCustomColors = useSelector(sel.tajweedCustomColors) || {};
    storeShowShadda = useSelector(sel.showShadda);
    storeTajweedColorsEnabled = useSelector(sel.tajweedColorsEnabled) !== false;
  } catch {
    // Fallback when rendered outside Redux Provider.
  }

  return (
    <ArabicHighlightedRenderer
      {...props}
      ref={ref}
      palette={props.palette || storePalette}
      customColors={props.customColors || storeCustomColors}
      showShadda={props.showShadda !== undefined ? props.showShadda : storeShowShadda}
      tajweedColorsEnabled={
        props.tajweedColorsEnabled !== undefined
          ? props.tajweedColorsEnabled
          : storeTajweedColorsEnabled
      }
    />
  );
}));

// App-level variant: Tajweed preferences are selected once by App and passed down,
// avoiding four Redux subscriptions for each of the 286 Arabic rows.
export const ArabicHighlightedStatic = React.memo(React.forwardRef(function ArabicHighlightedStatic(props, ref) {
  return <ArabicHighlightedRenderer {...props} ref={ref} />;
}));
