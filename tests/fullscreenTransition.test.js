// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import {
  captureAyatTransitionOrigin,
  captureFullscreenTransitionOrigin,
  computeFlipKeyframe,
  isFreshTransitionOrigin,
  playFullscreenEnterFlip,
  playFullscreenExitFlip,
  playFullscreenAyatChangeTransition,
} from "../src/utils/fullscreenTransition.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function mockRect(el, rect) {
  el.getBoundingClientRect = () => ({
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
  });
}

function makeWordNode(index, text, rect) {
  const span = document.createElement("span");
  span.className = "ayat-word-node";
  span.setAttribute("data-ayat-word-index", String(index));
  span.textContent = text;
  mockRect(span, rect);
  return span;
}

describe("Shared-element per-word FLIP fullscreen transition using real ayat DOM elements", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("captures per-word live DOM rects alongside arabic/badge rects from both list and fullscreen", () => {
    const ayatMain = document.createElement("div");
    ayatMain.className = "ayat-main";
    const arabic = document.createElement("div");
    arabic.className = "ayat-arabic";
    const w0 = makeWordNode(0, "بِسْمِ", { left: 260, top: 210, width: 60, height: 42 });
    const w1 = makeWordNode(1, "ٱللَّهِ", { left: 190, top: 210, width: 62, height: 42 });
    const w2 = makeWordNode(2, "ٱلرَّحْمَٰنِ", { left: 100, top: 260, width: 88, height: 42 });
    arabic.append(w0, w1, w2);
    const badge = document.createElement("div");
    badge.className = "ayat-number-badge";
    ayatMain.append(badge, arabic);
    mockRect(ayatMain, { left: 10, top: 200, width: 380, height: 110 });
    mockRect(arabic, { left: 60, top: 210, width: 280, height: 92 });
    mockRect(badge, { left: 16, top: 216, width: 32, height: 32 });

    const origin = captureAyatTransitionOrigin(ayatMain);
    expect(origin.kind).toBe("ayat");
    expect(Object.keys(origin.words)).toEqual(["0", "1", "2"]);
    expect(origin.words["2"]).toMatchObject({ left: 100, top: 260, width: 88, height: 42 });
    expect(isFreshTransitionOrigin(origin)).toBe(true);
    expect(isFreshTransitionOrigin({ ...origin, capturedAt: Date.now() - 5000 })).toBe(false);

    const modal = document.createElement("div");
    modal.id = "ayat-fullscreen-modal";
    const fsArabic = document.createElement("div");
    fsArabic.id = "fs-arabic-text";
    fsArabic.append(
      makeWordNode(0, "بِسْمِ", { left: 560, top: 280, width: 90, height: 63 }),
      makeWordNode(1, "ٱللَّهِ", { left: 450, top: 280, width: 93, height: 63 }),
    );
    const fsBadge = document.createElement("div");
    fsBadge.className = "fs-header-title-badge";
    modal.append(fsBadge, fsArabic);
    mockRect(modal, { left: 0, top: 0, width: 1000, height: 700 });
    mockRect(fsArabic, { left: 100, top: 260, width: 800, height: 100 });
    mockRect(fsBadge, { left: 40, top: 14, width: 120, height: 28 });

    const fsOrigin = captureFullscreenTransitionOrigin(modal);
    expect(fsOrigin.kind).toBe("fullscreen");
    expect(Object.keys(fsOrigin.words)).toEqual(["0", "1"]);
  });

  it("computes uniform center-aligned FLIP transform without distorting Arabic typography", () => {
    const from = { left: 100, top: 100, width: 200, height: 60 };
    const to = { left: 100, top: 300, width: 400, height: 120 };
    const flip = computeFlipKeyframe(from, to, { uniform: true });
    expect(flip.dx).toBe(-100);
    expect(flip.dy).toBe(-230);
    expect(flip.scaleX).toBe(0.5);
    expect(flip.scaleY).toBe(0.5);
    expect(flip.transform).toBe("translate3d(-100.0px, -230.0px, 0) scale(0.5000)");
  });

  it("animates each real fullscreen word node individually from its exact list rect over a fading .fs-backdrop", () => {
    const modal = document.createElement("div");
    modal.id = "ayat-fullscreen-modal";
    const backdrop = document.createElement("div");
    backdrop.className = "fs-backdrop";
    const header = document.createElement("header");
    header.className = "fs-header";
    const footer = document.createElement("footer");
    footer.className = "fs-footer";
    const fsArabic = document.createElement("div");
    fsArabic.id = "fs-arabic-text";
    const fw0 = makeWordNode(0, "بِسْمِ", { left: 560, top: 280, width: 90, height: 63 });
    const fw1 = makeWordNode(1, "ٱللَّهِ", { left: 450, top: 280, width: 93, height: 63 });
    const fw2 = makeWordNode(2, "ٱلرَّحْمَٰنِ", { left: 300, top: 280, width: 132, height: 63 });
    fsArabic.append(fw0, fw1, fw2);
    const fsBadge = document.createElement("div");
    fsBadge.className = "fs-header-title-badge";
    modal.append(backdrop, header, fsBadge, fsArabic, footer);
    document.body.appendChild(modal);

    mockRect(fsArabic, { left: 100, top: 250, width: 600, height: 140 });
    mockRect(fsBadge, { left: 20, top: 12, width: 100, height: 28 });

    const cancelSpy = vi.fn();
    const animateCalls = [];
    const makeAnimate = (el) => vi.fn((keyframes, timing) => {
      animateCalls.push({ el, keyframes, timing });
      return { cancel: cancelSpy, finished: Promise.resolve() };
    });
    [modal, backdrop, header, footer, fsArabic, fw0, fw1, fw2, fsBadge].forEach((el) => {
      el.animate = makeAnimate(el);
    });

    const sourceRow = document.createElement("div");
    sourceRow.className = "ayat-main";
    const onComplete = vi.fn();
    const origin = {
      kind: "ayat",
      capturedAt: Date.now(),
      sourceEl: sourceRow,
      arabic: { left: 60, top: 180, width: 300, height: 100 },
      badge: { left: 16, top: 190, width: 32, height: 32 },
      row: { left: 10, top: 170, width: 380, height: 120 },
      words: {
        0: { left: 260, top: 180, width: 60, height: 42 },
        1: { left: 190, top: 180, width: 62, height: 42 },
        2: { left: 100, top: 230, width: 88, height: 42 },
      },
    };

    const cleanup = playFullscreenEnterFlip({ modalEl: modal, origin, enabled: true, durationMs: 360, onComplete });
    expect(modal.dataset.fsTransition).toBe("enter");
    expect(modal.dataset.fsFlipMode).toBe("words");
    expect(sourceRow.dataset.fsFlightSource).toBe("true");
    // Backdrop fades in separately while every word node flies crisp at opacity 1
    expect(animateCalls.map((c) => c.el)).toEqual([backdrop, fw0, fw1, fw2, fsBadge, header, footer]);
    expect(animateCalls[1].keyframes[0].opacity).toBe(1);
    expect(animateCalls[1].keyframes[0].transform).toContain("translate3d(");
    expect(animateCalls[1].keyframes[1].transform).toBe("translate3d(0, 0, 0) scale(1)");
    // Word 2 moved from a DIFFERENT line (top 230) to fullscreen line (top 280) with its own dy
    expect(animateCalls[3].keyframes[0].transform).not.toBe(animateCalls[1].keyframes[0].transform);

    cleanup();
    expect(cancelSpy).toHaveBeenCalledTimes(7);
    expect(onComplete).not.toHaveBeenCalled();
    expect(sourceRow.dataset.fsFlightSource).toBeUndefined();
    expect(modal.dataset.fsTransition).toBeUndefined();
    expect(modal.dataset.fsFlipMode).toBeUndefined();

    // Replaying after StrictMode cancel succeeds and invokes onComplete on natural finish
    vi.useFakeTimers();
    const cleanup2 = playFullscreenEnterFlip({ modalEl: modal, origin, enabled: true, durationMs: 360, onComplete });
    expect(modal.dataset.fsTransition).toBe("enter");
    expect(sourceRow.dataset.fsFlightSource).toBe("true");
    vi.advanceTimersByTime(500);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(sourceRow.dataset.fsFlightSource).toBeUndefined();
    expect(modal.dataset.fsTransition).toBeUndefined();
    cleanup2();
    vi.useRealTimers();
  });

  it("falls back to whole-block FLIP when no word nodes match and handles per-word exit FLIP", () => {
    const modal = document.createElement("div");
    modal.id = "ayat-fullscreen-modal";
    const fsArabic = document.createElement("div");
    fsArabic.id = "fs-arabic-text";
    modal.append(fsArabic);
    mockRect(fsArabic, { left: 100, top: 250, width: 600, height: 140 });
    const blockAnim = vi.fn(() => ({ cancel: vi.fn() }));
    fsArabic.animate = blockAnim;

    const cleanupBlock = playFullscreenEnterFlip({
      modalEl: modal,
      origin: { kind: "ayat", capturedAt: Date.now(), arabic: { left: 60, top: 180, width: 300, height: 70 }, words: {} },
    });
    expect(modal.dataset.fsFlipMode).toBe("block");
    expect(blockAnim).toHaveBeenCalledTimes(1);
    cleanupBlock();

    // Exit FLIP animates each real list word node back from its fullscreen position
    const row = document.createElement("div");
    row.className = "ayat-row";
    const ayatMain = document.createElement("div");
    ayatMain.className = "ayat-main";
    const arabic = document.createElement("div");
    arabic.className = "ayat-arabic";
    const lw0 = makeWordNode(0, "بِسْمِ", { left: 260, top: 180, width: 60, height: 42 });
    const lw1 = makeWordNode(1, "ٱللَّهِ", { left: 190, top: 180, width: 62, height: 42 });
    arabic.append(lw0, lw1);
    const badge = document.createElement("div");
    badge.className = "ayat-number-badge";
    mockRect(badge, { left: 16, top: 190, width: 32, height: 32 });
    ayatMain.append(badge, arabic);
    row.append(ayatMain);
    document.body.appendChild(row);

    const calls = [];
    [lw0, lw1, badge].forEach((el) => {
      el.animate = vi.fn((keyframes) => {
        calls.push({ el, keyframes });
        return { cancel: vi.fn() };
      });
    });

    const cleanupExit = playFullscreenExitFlip({
      targetAyatEl: ayatMain,
      origin: {
        kind: "fullscreen",
        capturedAt: Date.now(),
        badge: { left: 20, top: 12, width: 100, height: 28 },
        words: {
          0: { left: 560, top: 280, width: 90, height: 63 },
          1: { left: 450, top: 280, width: 93, height: 63 },
        },
      },
      enabled: true,
    });
    expect(row.dataset.fsExitRow).toBe("true");
    expect(row.dataset.fsFlipMode).toBe("words");
    expect(calls.map((c) => c.el)).toEqual([lw0, lw1, badge]);
    cleanupExit();
    expect(row.dataset.fsExitRow).toBeUndefined();
    expect(row.dataset.fsFlipMode).toBeUndefined();

    // Respects prefers-reduced-motion: reduce
    calls.length = 0;
    vi.stubGlobal("matchMedia", vi.fn((q) => ({ matches: String(q).includes("prefers-reduced-motion: reduce") })));
    playFullscreenExitFlip({ targetAyatEl: ayatMain, origin: { kind: "fullscreen", capturedAt: Date.now(), words: { 0: { left: 0, top: 0, width: 10, height: 10 } } } });
    expect(calls).toHaveLength(0);
  });

  it("captures per-word rects from flat text and Tajweed spans via Range fallback when word wrappers are absent", () => {
    const ayatMain = document.createElement("div");
    ayatMain.className = "ayat-main";
    const arabic = document.createElement("div");
    arabic.className = "ayat-arabic";
    const tajSpan = document.createElement("span");
    tajSpan.className = "char-span";
    tajSpan.textContent = "سْ";
    arabic.append(document.createTextNode("بِ"), tajSpan, document.createTextNode("مِ ٱللَّهِ"));
    ayatMain.append(arabic);
    document.body.appendChild(ayatMain);

    mockRect(ayatMain, { left: 0, top: 100, width: 400, height: 60 });
    mockRect(arabic, { left: 20, top: 105, width: 320, height: 48 });

    const origCreateRange = document.createRange.bind(document);
    vi.spyOn(document, "createRange").mockImplementation(() => {
      const range = origCreateRange();
      range.getBoundingClientRect = () => {
        const text = range.toString();
        if (text === "بِسْمِ") return { left: 220, top: 105, right: 280, bottom: 147, width: 60, height: 42 };
        if (text === "ٱللَّهِ") return { left: 140, top: 105, right: 210, bottom: 147, width: 70, height: 42 };
        return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
      };
      return range;
    });

    const origin = captureAyatTransitionOrigin(ayatMain);
    expect(Object.keys(origin.words)).toEqual(["0", "1"]);
    expect(origin.words["0"]).toMatchObject({ left: 220, top: 105, width: 60, height: 42 });
    expect(origin.words["1"]).toMatchObject({ left: 140, top: 105, width: 70, height: 42 });
  });

  it("wires .fs-backdrop, universal data-ayat-word-index hooks, inline-block flight CSS, and exit word wrapping", () => {
    const fsSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/AyatFullScreenModal.jsx"), "utf8");
    const appSrc = readFileSync(resolve(REPO_ROOT, "src/App.jsx"), "utf8");
    const ahSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/ArabicHighlighted.jsx"), "utf8");
    const cssSrc = readFileSync(resolve(REPO_ROOT, "src/components/common/app.css"), "utf8");

    expect(fsSrc).toContain('className="fs-backdrop"');
    expect(fsSrc).toContain("completedOriginRef");
    expect(fsSrc).not.toContain("enterFlipPlayedRef");
    expect((fsSrc.match(/data-ayat-word-index=\{wi\}/g) || []).length).toBeGreaterThanOrEqual(9);
    expect(fsSrc).toContain("wrapWordsWithIndex");
    expect(ahSrc).toContain("wrapWordsWithIndex = false");
    expect(ahSrc).toContain("data-ayat-word-index={wi}");
    expect(appSrc).toContain("wrapWordsWithIndex={fsExitAyatKey === ayatCompositeKey}");
    expect((appSrc.match(/data-ayat-word-index=\{wi\}/g) || []).length).toBeGreaterThanOrEqual(7);
    expect(cssSrc).toContain('#ayat-fullscreen-modal[data-fs-transition="enter"] .fs-body');
    expect(cssSrc).toContain('#ayat-fullscreen-modal[data-fs-transition="enter"] #fs-arabic-text [data-ayat-word-index]');
    expect(cssSrc).toContain('#ayat-fullscreen-modal[data-fs-transition="enter"] #fs-arabic-text [data-ayat-word-index]:not(.inline-discovery-word)');
    expect(cssSrc).toContain('.ayat-main[data-fs-flight-source="true"] .ayat-arabic');
    expect(cssSrc).toContain("display: inline-block;");
    expect(cssSrc).toContain('.ayat-row[data-fs-exit-row="true"]');
    expect(fsSrc).toContain('className="fs-ayat-text-frame"');
    expect(fsSrc).toContain('data-fs-ayat-badge="true"');
    expect(cssSrc).toContain('.fs-ayat-text-frame[data-fs-ayat-changing="true"]');
  });

  it("smoothly interpolates frame height and applies directional slide without layout break when changing ayat in fullscreen", () => {
    const frame = document.createElement("div");
    frame.className = "fs-ayat-text-frame";
    const arabic = document.createElement("div");
    arabic.id = "fs-arabic-text";
    const badge = document.createElement("div");
    badge.setAttribute("data-fs-ayat-badge", "true");
    const translation = document.createElement("div");
    translation.id = "fs-translation-text";
    frame.append(arabic);
    document.body.append(badge, frame, translation);

    const cancelSpy = vi.fn();
    const calls = [];
    [frame, arabic, badge, translation].forEach((el) => {
      el.animate = vi.fn((keyframes, timing) => {
        calls.push({ el, keyframes, timing });
        return { cancel: cancelSpy };
      });
    });

    // Forward navigation (1 -> 2): positive X slide + smooth height morph 110px -> 220px
    const cleanup = playFullscreenAyatChangeTransition({
      frameEl: frame,
      arabicEl: arabic,
      badgeEl: badge,
      translationEl: translation,
      prevHeight: 110,
      nextHeight: 220,
      direction: 1,
      enabled: true,
    });
    expect(frame.dataset.fsAyatChanging).toBe("true");
    expect(calls.map((c) => c.el)).toEqual([frame, arabic, badge, translation]);
    expect(calls[0].keyframes).toEqual([{ height: "110px" }, { height: "220px" }]);
    expect(calls[1].keyframes[0].transform).toBe("translate3d(26px, 0, 0)");

    cleanup();
    expect(cancelSpy).toHaveBeenCalledTimes(4);
    expect(frame.dataset.fsAyatChanging).toBeUndefined();

    // Backward navigation (2 -> 1): negative X slide, skips height anim when height delta <= 4px
    calls.length = 0;
    const cleanupBack = playFullscreenAyatChangeTransition({
      frameEl: frame,
      arabicEl: arabic,
      badgeEl: badge,
      prevHeight: 120,
      nextHeight: 122,
      direction: -1,
      enabled: true,
    });
    expect(frame.dataset.fsAyatChanging).toBeUndefined();
    expect(calls.map((c) => c.el)).toEqual([arabic, badge]);
    expect(calls[0].keyframes[0].transform).toBe("translate3d(-26px, 0, 0)");
    cleanupBack();

    // Respects prefers-reduced-motion: reduce
    calls.length = 0;
    vi.stubGlobal("matchMedia", vi.fn((q) => ({ matches: String(q).includes("prefers-reduced-motion: reduce") })));
    playFullscreenAyatChangeTransition({ frameEl: frame, arabicEl: arabic, prevHeight: 100, nextHeight: 240, direction: 1, enabled: true });
    expect(calls).toHaveLength(0);
  });
});
