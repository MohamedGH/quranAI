import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";

export const SUBMENU_OPEN_DURATION_MS = 280;
export const SUBMENU_CLOSE_DURATION_MS = 240;
export const INLINE_COLLAPSIBLE_OPEN_MS = 220;
export const INLINE_COLLAPSIBLE_CLOSE_MS = 180;

export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)")?.matches);
  } catch {
    return false;
  }
}

export function getPostAnimationScrollBehavior() {
  return prefersReducedMotion() ? "auto" : "smooth";
}

export function getSubmenuAnimationDelayMs(animEnabled) {
  if (!animEnabled || prefersReducedMotion()) return 0;
  return SUBMENU_OPEN_DURATION_MS + 20;
}

export function smoothScrollElementToContainerTop(container, targetEl, options = {}) {
  const behavior = options.behavior || getPostAnimationScrollBehavior();
  const durationMinMs = options.durationMinMs ?? 200;
  const durationMaxMs = options.durationMaxMs ?? 520;
  const onDuration = options.onDuration;
  const onComplete = options.onComplete;
  let completed = false;
  const finish = () => {
    if (completed) return;
    completed = true;
    if (typeof onComplete === "function") onComplete();
  };

  if (!targetEl) return () => {};

  if (!container || targetEl.nodeType !== 1 || !container.contains?.(targetEl)) {
    if (behavior === "smooth" && typeof onDuration === "function") {
      onDuration(520);
    }
    targetEl.scrollIntoView?.({ behavior, block: "start" });
    finish();
    return () => {};
  }

  const clampToMaxScroll = (top) => {
    const clamped = Math.max(0, top);
    const scrollHeight = container.scrollHeight || 0;
    const clientHeight = container.clientHeight || 0;
    if (scrollHeight > 0 && clientHeight > 0) {
      return Math.min(clamped, Math.max(0, scrollHeight - clientHeight));
    }
    return clamped;
  };

  const getStyle = typeof window !== "undefined" && typeof window.getComputedStyle === "function"
    ? window.getComputedStyle
    : null;
  const computed = getStyle ? getStyle(targetEl) : null;
  const containerComputed = getStyle ? getStyle(container) : null;
  const scrollMarginTop = computed ? (parseFloat(computed.scrollMarginTop) || 0) : 0;
  const scrollPaddingTop = containerComputed ? (parseFloat(containerComputed.scrollPaddingTop) || 0) : 0;
  const optionTopOffset = Number.isFinite(Number(options.topOffset)) ? Math.max(0, Number(options.topOffset)) : 0;
  const topInset = Math.max(scrollMarginTop, scrollPaddingTop, optionTopOffset);
  const initialContainerRect = container.getBoundingClientRect();
  const viewportTop = initialContainerRect.top + (container.clientTop || 0);

  const getDesiredTop = () => {
    const targetRect = targetEl.getBoundingClientRect();
    return clampToMaxScroll(container.scrollTop + targetRect.top - viewportTop - topInset);
  };

  const startTop = container.scrollTop;
  const targetTop = getDesiredTop();
  const delta = targetTop - startTop;

  if (Math.abs(delta) <= 1) {
    finish();
    return () => {};
  }

  if (behavior !== "smooth") {
    container.scrollTop = targetTop;
    finish();
    return () => {};
  }

  const duration = Math.min(durationMaxMs, Math.max(durationMinMs, Math.abs(delta) * 0.45));
  if (typeof onDuration === "function") onDuration(duration);

  let rafId = null;
  let cancelled = false;
  const nowFn = () => (
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now()
  );
  let startTime = nowFn();
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  const step = (now) => {
    if (cancelled) return;
    if (targetEl.isConnected === false || !container.contains?.(targetEl)) {
      rafId = null;
      return;
    }
    const currentTime = typeof now === "number" && Number.isFinite(now) ? now : nowFn();
    if (currentTime < startTime) startTime = currentTime;
    const elapsed = Math.max(0, currentTime - startTime);
    const progress = Math.min(1, elapsed / duration);
    const liveTargetTop = getDesiredTop();
    const nextTop = clampToMaxScroll(startTop + (liveTargetTop - startTop) * easeOutCubic(progress));
    if (Math.abs(nextTop - container.scrollTop) >= 0.25) {
      container.scrollTop = nextTop;
    }
    if (progress < 1) {
      rafId = requestAnimationFrame(step);
    } else {
      rafId = null;
      const finalTop = getDesiredTop();
      if (Math.abs(finalTop - container.scrollTop) > 1) {
        container.scrollTop = finalTop;
      }
      finish();
    }
  };

  rafId = requestAnimationFrame(step);

  return () => {
    cancelled = true;
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

export function AnimatedPage({ children, pageKey }) {
  const enableAnim = useSelector(sel.enableAnimations);
  const contentHeightPage = pageKey === "revision" || pageKey === "revision-metadata" || pageKey === "maitrise-ayat";
  return (
    <div
      key={pageKey}
      className={`page-container${enableAnim ? " page-anim" : ""}${contentHeightPage ? " page-container-content-height" : ""}`}
      style={{
        flex: contentHeightPage ? "0 0 auto" : 1,
        display: "flex",
        flexDirection: "column",
        overflow: contentHeightPage ? "visible" : "hidden",
        minWidth: 0,
        minHeight: contentHeightPage ? "auto" : 0,
        width: "100%",
        height: contentHeightPage ? "auto" : "100%",
      }}
    >
      {children}
    </div>
  );
}

export function AnimatedSubmenu({ isOpen, children }) {
  const animEnabled = useSelector(sel.submenuAnimationEnabled);
  const effectiveAnim = animEnabled && !prefersReducedMotion();
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? (effectiveAnim ? "opening" : "open") : "closed"));
  const shouldRenderRef = useRef(shouldRender);
  const lastChildrenRef = useRef(children);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  shouldRenderRef.current = shouldRender;
  if (isOpen && children != null) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      shouldRenderRef.current = true;
      setShouldRender(true);
      if (!effectiveAnim) {
        if (openTimerRef.current) {
          clearTimeout(openTimerRef.current);
          openTimerRef.current = null;
        }
        setPhase("open");
        return undefined;
      }
      setPhase("opening");
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      openTimerRef.current = setTimeout(() => {
        openTimerRef.current = null;
        setPhase("open");
      }, SUBMENU_OPEN_DURATION_MS);
      return undefined;
    }

    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }

    if (!effectiveAnim) {
      shouldRenderRef.current = false;
      setShouldRender(false);
      setPhase("closed");
      return undefined;
    }

    if (!shouldRenderRef.current) {
      setPhase("closed");
      return undefined;
    }

    setPhase("closing");
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      shouldRenderRef.current = false;
      setShouldRender(false);
      setPhase("closed");
    }, SUBMENU_CLOSE_DURATION_MS);
    return undefined;
  }, [isOpen, effectiveAnim]);

  useEffect(() => () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  if (!shouldRender) return null;

  const isClosing = phase === "closing";
  const animClass = effectiveAnim
    ? `submenu-anim-wrap ${phase}`
    : "submenu-anim-wrap no-anim";

  return (
    <div
      className={animClass}
      data-testid="animated-submenu"
      data-submenu-anim={animEnabled ? "on" : "off"}
      data-submenu-state={phase}
      aria-hidden={isClosing || undefined}
    >
      <div className="submenu-anim-inner">
        {isOpen ? children : lastChildrenRef.current}
      </div>
    </div>
  );
}

export function AnimatedCollapsible({
  isOpen,
  children,
  className = "",
  testId,
  openDurationMs = INLINE_COLLAPSIBLE_OPEN_MS,
  closeDurationMs = INLINE_COLLAPSIBLE_CLOSE_MS,
}) {
  const animEnabled = useSelector(sel.submenuAnimationEnabled);
  const effectiveAnim = animEnabled && !prefersReducedMotion();
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? (effectiveAnim ? "opening" : "open") : "closed"));
  const shouldRenderRef = useRef(shouldRender);
  const lastChildrenRef = useRef(children);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  shouldRenderRef.current = shouldRender;
  if (isOpen && children != null) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      shouldRenderRef.current = true;
      setShouldRender(true);
      if (!effectiveAnim) {
        if (openTimerRef.current) {
          clearTimeout(openTimerRef.current);
          openTimerRef.current = null;
        }
        setPhase("open");
        return undefined;
      }
      setPhase("opening");
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      openTimerRef.current = setTimeout(() => {
        openTimerRef.current = null;
        setPhase("open");
      }, openDurationMs);
      return undefined;
    }

    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }

    if (!effectiveAnim) {
      shouldRenderRef.current = false;
      setShouldRender(false);
      setPhase("closed");
      return undefined;
    }

    if (!shouldRenderRef.current) {
      setPhase("closed");
      return undefined;
    }

    setPhase("closing");
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      shouldRenderRef.current = false;
      setShouldRender(false);
      setPhase("closed");
    }, closeDurationMs);
    return undefined;
  }, [isOpen, effectiveAnim, openDurationMs, closeDurationMs]);

  useEffect(() => () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  if (!shouldRender) return null;

  const isClosing = phase === "closing";
  const animClass = `inline-collapsible-wrap ${effectiveAnim ? phase : "no-anim"}${className ? ` ${className}` : ""}`;

  return (
    <div
      className={animClass}
      data-testid={testId}
      data-collapsible-anim={effectiveAnim ? "on" : "off"}
      data-collapsible-state={phase}
      aria-hidden={isClosing || undefined}
    >
      <div className="inline-collapsible-inner">
        {isOpen ? children : lastChildrenRef.current}
      </div>
    </div>
  );
}
