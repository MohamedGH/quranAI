// ─── Shared-Element Per-Word FLIP Transition for Ayat ↔ Fullscreen ───────────
// Animates the real word DOM nodes (<span class="ayat-word-node" data-ayat-word-index="i">)
// individually from their exact list line positions into their exact fullscreen positions
// (and back on exit) with zero line-break jump, zero text distortion, and pure GPU
// transform/opacity. Falls back cleanly to whole-block .ayat-arabic FLIP when word nodes
// are unavailable or exceed MAX_FLIP_WORDS.

import { prefersReducedMotion } from "./animatedMotionFallback.js";

const MAX_ORIGIN_AGE_MS = 2000;
const MAX_FLIP_WORDS = 80;
const ENTER_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const EXIT_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

function cloneRect(el) {
  if (!el || typeof el.getBoundingClientRect !== "function") return null;
  const r = el.getBoundingClientRect();
  if (!r || !Number.isFinite(r.width) || !Number.isFinite(r.height)) return null;
  if (r.width <= 0 || r.height <= 0) return null;
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

const SKIP_TEXT_MEASURE_SELECTOR =
  ".inline-discovery-part-header, .inline-discovery-group-header, .inline-discovery-bar, .inline-group-toolbar, button, sup";

function measureWordRectsFromTextNodes(arabicRootEl) {
  if (
    !arabicRootEl ||
    typeof document === "undefined" ||
    typeof document.createTreeWalker !== "function" ||
    typeof document.createRange !== "function"
  ) {
    return {};
  }

  const filterShowText = typeof NodeFilter !== "undefined" ? NodeFilter.SHOW_TEXT : 4;
  const walker = document.createTreeWalker(arabicRootEl, filterShowText, null);
  const words = {};
  let wordIndex = 0;
  let inWord = false;
  let startNode = null;
  let startOffset = 0;
  let endNode = null;
  let endOffset = 0;

  const flushWord = () => {
    if (!inWord || !startNode || !endNode) {
      inWord = false;
      return;
    }
    inWord = false;
    if (wordIndex >= MAX_FLIP_WORDS) {
      wordIndex += 1;
      return;
    }
    try {
      const range = document.createRange();
      range.setStart(startNode, startOffset);
      range.setEnd(endNode, endOffset);
      const rect = range.getBoundingClientRect();
      if (
        rect &&
        Number.isFinite(rect.width) &&
        Number.isFinite(rect.height) &&
        rect.width > 0 &&
        rect.height > 0
      ) {
        words[String(wordIndex)] = {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      }
      wordIndex += 1;
    } catch {
      // Ignore invalid text ranges if DOM changed mid-measure.
    }
  };

  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && typeof parent.closest === "function" && parent.closest(SKIP_TEXT_MEASURE_SELECTOR)) {
      flushWord();
      node = walker.nextNode();
      continue;
    }
    const text = node.nodeValue || "";
    for (let i = 0; i < text.length; i += 1) {
      const isSpace = /\s/.test(text[i]);
      if (isSpace) {
        flushWord();
      } else {
        if (!inWord) {
          inWord = true;
          startNode = node;
          startOffset = i;
        }
        endNode = node;
        endOffset = i + 1;
      }
    }
    node = walker.nextNode();
  }
  flushWord();

  if (wordIndex === 0 || wordIndex > MAX_FLIP_WORDS) return {};
  return words;
}

function captureWordRects(arabicRootEl) {
  if (!arabicRootEl || typeof arabicRootEl.querySelectorAll !== "function") return {};
  const nodes = arabicRootEl.querySelectorAll("[data-ayat-word-index]");
  if (nodes && nodes.length > 0) {
    if (nodes.length > MAX_FLIP_WORDS) return {};
    const words = {};
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const idx = node.getAttribute?.("data-ayat-word-index");
      if (idx == null || idx === "") continue;
      const rect = cloneRect(node);
      if (rect) words[idx] = rect;
    }
    return words;
  }
  return measureWordRectsFromTextNodes(arabicRootEl);
}

export function isFreshTransitionOrigin(origin, maxAgeMs = MAX_ORIGIN_AGE_MS) {
  if (!origin || typeof origin !== "object") return false;
  if (!Number.isFinite(origin.capturedAt)) return false;
  if (Date.now() - origin.capturedAt > maxAgeMs) return false;
  const hasWords = origin.words && Object.keys(origin.words).length > 0;
  return Boolean(hasWords || origin.arabic || origin.badge || origin.row);
}

export function captureAyatTransitionOrigin(ayatBodyEl) {
  if (!ayatBodyEl || ayatBodyEl.nodeType !== 1) return null;
  const rowEl = ayatBodyEl.classList?.contains?.("ayat-main")
    ? ayatBodyEl
    : (ayatBodyEl.querySelector?.(".ayat-main") || ayatBodyEl);
  const arabicEl = rowEl.querySelector?.(".ayat-arabic") || null;
  const badgeEl = rowEl.querySelector?.(".ayat-number-badge") || null;

  const row = cloneRect(rowEl);
  const arabic = cloneRect(arabicEl);
  const badge = cloneRect(badgeEl);
  const words = captureWordRects(arabicEl);
  if (!row && !arabic && !badge && Object.keys(words).length === 0) return null;

  return {
    kind: "ayat",
    capturedAt: Date.now(),
    sourceEl: rowEl,
    row,
    arabic,
    badge,
    words,
  };
}

export function captureFullscreenTransitionOrigin(modalEl) {
  if (!modalEl || modalEl.nodeType !== 1) return null;
  const arabicEl = modalEl.querySelector?.("#fs-arabic-text") || null;
  const badgeEl = modalEl.querySelector?.(".fs-header-title-badge") || null;
  const row = cloneRect(modalEl);
  const arabic = cloneRect(arabicEl);
  const badge = cloneRect(badgeEl);
  const words = captureWordRects(arabicEl);
  if (!row && !arabic && !badge && Object.keys(words).length === 0) return null;

  return {
    kind: "fullscreen",
    capturedAt: Date.now(),
    row,
    arabic,
    badge,
    words,
  };
}

export function computeFlipKeyframe(fromRect, toRect, options = {}) {
  if (!fromRect || !toRect || toRect.width <= 0 || toRect.height <= 0) return null;
  const uniform = options.uniform !== false;
  const minScale = Number.isFinite(options.minScale) ? options.minScale : 0.4;
  const maxScale = Number.isFinite(options.maxScale) ? options.maxScale : 1.65;

  const fromCx = fromRect.left + fromRect.width / 2;
  const fromCy = fromRect.top + fromRect.height / 2;
  const toCx = toRect.left + toRect.width / 2;
  const toCy = toRect.top + toRect.height / 2;
  const dx = fromCx - toCx;
  const dy = fromCy - toCy;

  const rawSx = fromRect.width / toRect.width;
  const rawSy = fromRect.height / toRect.height;
  let scaleX;
  let scaleY;
  if (uniform) {
    const s = clamp(Math.min(rawSx, rawSy), minScale, maxScale);
    scaleX = s;
    scaleY = s;
  } else {
    scaleX = clamp(rawSx, minScale, maxScale);
    scaleY = clamp(rawSy, minScale, maxScale);
  }

  const transform = Math.abs(scaleX - scaleY) < 0.0005
    ? `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scaleX.toFixed(4)})`
    : `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;

  return { transform, dx, dy, scaleX, scaleY };
}

function runWaapi(el, keyframes, timing) {
  if (!el || typeof el.animate !== "function") return null;
  try {
    return el.animate(keyframes, timing);
  } catch {
    return null;
  }
}

function animatePerWordNodes({
  destRootEl,
  originWords,
  durationMs,
  easing,
  minScale,
  maxScale,
  staggerStepMs = 6,
  maxStaggerMs = 54,
  startOpacity = 1,
  fill = "both",
  animatedNodes = null,
}) {
  if (!destRootEl || !originWords || typeof destRootEl.querySelectorAll !== "function") {
    return [];
  }
  const destNodes = destRootEl.querySelectorAll("[data-ayat-word-index]");
  if (!destNodes || destNodes.length === 0 || destNodes.length > MAX_FLIP_WORDS) {
    return [];
  }

  // First pass: batch ALL layout reads before starting ANY animations (zero layout thrash!).
  const pairs = [];
  for (let i = 0; i < destNodes.length; i += 1) {
    const node = destNodes[i];
    const idx = node.getAttribute?.("data-ayat-word-index");
    if (idx == null || idx === "") continue;
    const fromRect = originWords[idx];
    if (!fromRect) continue;
    const toRect = cloneRect(node);
    if (!toRect) continue;
    const flip = computeFlipKeyframe(fromRect, toRect, { uniform: true, minScale, maxScale });
    if (flip) pairs.push({ node, flip, order: i });
  }

  if (pairs.length < 2) return [];

  // Second pass: kick off all GPU compositor animations together.
  const animations = [];
  for (let i = 0; i < pairs.length; i += 1) {
    const { node, flip } = pairs[i];
    const delay = staggerStepMs > 0 ? Math.min(i * staggerStepMs, maxStaggerMs) : 0;
    const anim = runWaapi(
      node,
      [
        { transform: flip.transform, opacity: startOpacity },
        { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
      ],
      { duration: durationMs, delay, easing, fill }
    );
    if (anim) {
      animations.push(anim);
      if (animatedNodes) animatedNodes.add(node);
    }
  }
  return animations;
}

export function playFullscreenEnterFlip({
  modalEl,
  origin,
  enabled = true,
  durationMs = 420,
  onComplete,
} = {}) {
  if (!enabled || !modalEl || !isFreshTransitionOrigin(origin) || prefersReducedMotion()) {
    return () => {};
  }

  const animations = [];
  modalEl.dataset.fsTransition = "enter";

  // Hide the original list verse text/badge while the fullscreen words fly from
  // its exact coordinates so no frozen duplicate stays visible beneath the fading backdrop.
  const sourceEl = origin.sourceEl && origin.sourceEl.nodeType === 1 ? origin.sourceEl : null;
  if (sourceEl?.dataset) {
    sourceEl.dataset.fsFlightSource = "true";
  }

  // Fade in the dedicated backdrop layer behind the crisp flying words so the words
  // remain vivid (opacity: 1) throughout the entire flight instead of turning ghostly.
  const backdropEl = modalEl.querySelector?.(".fs-backdrop");
  if (backdropEl) {
    const anim = runWaapi(
      backdropEl,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: Math.round(durationMs * 0.62), easing: "ease-out", fill: "both" }
    );
    if (anim) animations.push(anim);
  } else {
    const anim = runWaapi(
      modalEl,
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: Math.round(durationMs * 0.62), easing: "ease-out", fill: "both" }
    );
    if (anim) animations.push(anim);
  }

  const fsArabic = modalEl.querySelector?.("#fs-arabic-text");
  let usedPerWord = false;
  if (fsArabic) {
    const animatedNodeSet = new Set();
    const wordAnims = animatePerWordNodes({
      destRootEl: fsArabic,
      originWords: origin.words,
      durationMs,
      easing: ENTER_EASING,
      minScale: 0.42,
      maxScale: 1.5,
      staggerStepMs: 6,
      maxStaggerMs: 54,
      startOpacity: 1,
      fill: "both",
      animatedNodes: animatedNodeSet,
    });

    if (wordAnims.length > 0) {
      usedPerWord = true;
      modalEl.dataset.fsFlipMode = "words";
      animations.push(...wordAnims);

      // Softly fade in non-word chrome inside #fs-arabic-text (part/group labels, end medallion,
      // and zero-width combining pause marks that cannot compute a bounding-box FLIP).
      const chromeSet = new Set(
        fsArabic.querySelectorAll?.(
          ".inline-discovery-part-header, .inline-discovery-group-header, .inline-discovery-bar"
        ) || []
      );
      if (fsArabic.children?.length) {
        for (let i = 0; i < fsArabic.children.length; i += 1) {
          const child = fsArabic.children[i];
          if (child.tagName === "SPAN" && !animatedNodeSet.has(child)) {
            chromeSet.add(child);
          }
        }
      }
      if (chromeSet.size > 0) {
        chromeSet.forEach((node) => {
          const anim = runWaapi(
            node,
            [{ opacity: 0 }, { opacity: 1 }],
            { duration: Math.round(durationMs * 0.45), delay: Math.round(durationMs * 0.45), easing: "ease-out", fill: "both" }
          );
          if (anim) animations.push(anim);
        });
      }

      // Softly reveal secondary controls inside .fs-body slightly after words take flight
      // so the flying words glide cleanly across open space instead of over opaque buttons.
      const fsBody = modalEl.querySelector?.(".fs-body");
      if (fsBody?.children?.length) {
        for (let i = 0; i < fsBody.children.length; i += 1) {
          const child = fsBody.children[i];
          const isFrame = child.classList?.contains?.("fs-ayat-text-frame") || child.contains?.(fsArabic);
          if (isFrame) continue;
          const anim = runWaapi(
            child,
            [
              { opacity: 0, transform: "translate3d(0, 10px, 0)" },
              { opacity: 1, transform: "translate3d(0, 0, 0)" },
            ],
            { duration: Math.round(durationMs * 0.6), delay: Math.round(durationMs * 0.3), easing: ENTER_EASING, fill: "both" }
          );
          if (anim) animations.push(anim);
        }
      }
    } else if (origin.arabic) {
      modalEl.dataset.fsFlipMode = "block";
      const destRect = cloneRect(fsArabic);
      const flip = computeFlipKeyframe(origin.arabic, destRect, { uniform: true, minScale: 0.42, maxScale: 1.5 });
      if (flip) {
        const anim = runWaapi(
          fsArabic,
          [
            { transform: flip.transform, opacity: 0.85 },
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          ],
          { duration: durationMs, easing: ENTER_EASING, fill: "both" }
        );
        if (anim) animations.push(anim);
      }
    }
  }

  const fsBadge = modalEl.querySelector?.(".fs-header-title-badge");
  if (fsBadge && origin.badge) {
    const destRect = cloneRect(fsBadge);
    const flip = computeFlipKeyframe(origin.badge, destRect, { uniform: true, minScale: 0.6, maxScale: 1.4 });
    if (flip) {
      const anim = runWaapi(
        fsBadge,
        [
          { transform: flip.transform, opacity: 0.82 },
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
        ],
        { duration: Math.round(durationMs * 0.88), easing: ENTER_EASING, fill: "both" }
      );
      if (anim) animations.push(anim);
    }
  }

  const fsHeader = modalEl.querySelector?.(".fs-header");
  if (fsHeader) {
    const anim = runWaapi(
      fsHeader,
      [
        { opacity: 0, transform: "translate3d(0, -14px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      { duration: Math.round(durationMs * 0.7), delay: 50, easing: ENTER_EASING, fill: "both" }
    );
    if (anim) animations.push(anim);
  }

  const fsFooter = modalEl.querySelector?.(".fs-footer");
  if (fsFooter) {
    const anim = runWaapi(
      fsFooter,
      [
        { opacity: 0, transform: "translate3d(0, 14px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      { duration: Math.round(durationMs * 0.7), delay: 50, easing: ENTER_EASING, fill: "both" }
    );
    if (anim) animations.push(anim);
  }

  let cleaned = false;
  let cancelled = false;
  const clearFlags = () => {
    if (cleaned) return;
    cleaned = true;
    if (modalEl?.dataset?.fsTransition === "enter") delete modalEl.dataset.fsTransition;
    if (modalEl?.dataset?.fsFlipMode) delete modalEl.dataset.fsFlipMode;
    if (sourceEl?.dataset?.fsFlightSource) delete sourceEl.dataset.fsFlightSource;
  };

  if (animations.length === 0) {
    clearFlags();
    return () => {};
  }

  const totalWait = durationMs + (usedPerWord ? 90 : 40);
  const finishTimer = setTimeout(() => {
    clearFlags();
    if (!cancelled && typeof onComplete === "function") onComplete();
  }, totalWait);

  return () => {
    cancelled = true;
    clearTimeout(finishTimer);
    for (const anim of animations) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animation cancellation errors.
      }
    }
    clearFlags();
  };
}

export function playFullscreenExitFlip({
  targetAyatEl,
  origin,
  enabled = true,
  durationMs = 300,
} = {}) {
  if (!enabled || !targetAyatEl || !isFreshTransitionOrigin(origin) || prefersReducedMotion()) {
    return () => {};
  }

  const animations = [];
  const mainEl = targetAyatEl.classList?.contains?.("ayat-main")
    ? targetAyatEl
    : (targetAyatEl.querySelector?.(".ayat-main") || targetAyatEl);
  const rowEl = mainEl.closest?.(".ayat-row") || targetAyatEl;
  const listArabic = mainEl.querySelector?.(".ayat-arabic");

  if (rowEl?.dataset) rowEl.dataset.fsExitRow = "true";

  if (listArabic) {
    const wordAnims = animatePerWordNodes({
      destRootEl: listArabic,
      originWords: origin.words,
      durationMs,
      easing: EXIT_EASING,
      minScale: 0.65,
      maxScale: 2.0,
      staggerStepMs: 4,
      maxStaggerMs: 40,
      startOpacity: 1,
      fill: "both",
    });

    if (wordAnims.length > 0) {
      if (rowEl?.dataset) rowEl.dataset.fsFlipMode = "words";
      animations.push(...wordAnims);
    } else if (origin.arabic) {
      if (rowEl?.dataset) rowEl.dataset.fsFlipMode = "block";
      const destRect = cloneRect(listArabic);
      const flip = computeFlipKeyframe(origin.arabic, destRect, { uniform: true, minScale: 0.7, maxScale: 1.85 });
      if (flip) {
        const anim = runWaapi(
          listArabic,
          [
            { transform: flip.transform, opacity: 0.9 },
            { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
          ],
          { duration: durationMs, easing: EXIT_EASING, fill: "none" }
        );
        if (anim) animations.push(anim);
      }
    }
  }

  const listBadge = mainEl.querySelector?.(".ayat-number-badge");
  if (listBadge && origin.badge) {
    const destRect = cloneRect(listBadge);
    const flip = computeFlipKeyframe(origin.badge, destRect, { uniform: true, minScale: 0.65, maxScale: 1.5 });
    if (flip) {
      const anim = runWaapi(
        listBadge,
        [
          { transform: flip.transform, opacity: 0.9 },
          { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
        ],
        { duration: Math.round(durationMs * 0.9), easing: EXIT_EASING, fill: "none" }
      );
      if (anim) animations.push(anim);
    }
  }

  let cleaned = false;
  const clearFlags = () => {
    if (cleaned) return;
    cleaned = true;
    if (rowEl?.dataset?.fsExitRow) delete rowEl.dataset.fsExitRow;
    if (rowEl?.dataset?.fsFlipMode) delete rowEl.dataset.fsFlipMode;
  };

  if (animations.length === 0) {
    clearFlags();
    return () => {};
  }

  const finishTimer = setTimeout(clearFlags, durationMs + 70);

  return () => {
    clearTimeout(finishTimer);
    for (const anim of animations) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animation cancellation errors.
      }
    }
    clearFlags();
  };
}

export function playFullscreenAyatChangeTransition({
  frameEl,
  arabicEl,
  badgeEl,
  translationEl,
  prevHeight = 0,
  nextHeight = 0,
  direction = 1,
  enabled = true,
  durationMs = 260,
} = {}) {
  if (!enabled || prefersReducedMotion()) {
    return () => {};
  }

  const animations = [];
  const dir = direction < 0 ? -1 : 1;
  const shouldMorphHeight =
    Boolean(frameEl) &&
    Number.isFinite(prevHeight) &&
    Number.isFinite(nextHeight) &&
    prevHeight > 0 &&
    nextHeight > 0 &&
    Math.abs(nextHeight - prevHeight) > 4;

  if (shouldMorphHeight) {
    if (frameEl.dataset) frameEl.dataset.fsAyatChanging = "true";
    const heightAnim = runWaapi(
      frameEl,
      [
        { height: `${Math.round(prevHeight)}px` },
        { height: `${Math.round(nextHeight)}px` },
      ],
      { duration: durationMs, easing: ENTER_EASING, fill: "none" }
    );
    if (heightAnim) animations.push(heightAnim);
  }

  if (arabicEl) {
    const arabicAnim = runWaapi(
      arabicEl,
      [
        { opacity: 0.12, transform: `translate3d(${dir * 26}px, 0, 0)` },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      { duration: durationMs, easing: ENTER_EASING, fill: "none" }
    );
    if (arabicAnim) animations.push(arabicAnim);
  }

  if (badgeEl) {
    const badgeAnim = runWaapi(
      badgeEl,
      [
        { opacity: 0.25, transform: `translate3d(${dir * 14}px, 0, 0) scale(0.96)` },
        { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
      ],
      { duration: Math.round(durationMs * 0.85), easing: ENTER_EASING, fill: "none" }
    );
    if (badgeAnim) animations.push(badgeAnim);
  }

  if (translationEl) {
    const translationAnim = runWaapi(
      translationEl,
      [
        { opacity: 0.15, transform: `translate3d(${dir * 18}px, 0, 0)` },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      { duration: Math.round(durationMs * 0.92), delay: 18, easing: ENTER_EASING, fill: "none" }
    );
    if (translationAnim) animations.push(translationAnim);
  }

  let cleaned = false;
  const clearFlags = () => {
    if (cleaned) return;
    cleaned = true;
    if (frameEl?.dataset?.fsAyatChanging) delete frameEl.dataset.fsAyatChanging;
  };

  if (animations.length === 0) {
    clearFlags();
    return () => {};
  }

  const finishTimer = setTimeout(clearFlags, durationMs + 40);

  return () => {
    clearTimeout(finishTimer);
    for (const anim of animations) {
      try {
        anim.cancel();
      } catch {
        // Ignore already-finished animation cancellation errors.
      }
    }
    clearFlags();
  };
}

