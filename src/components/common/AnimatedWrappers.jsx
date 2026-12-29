import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";

export const SUBMENU_OPEN_DURATION_MS = 280;
export const SUBMENU_CLOSE_DURATION_MS = 240;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

// Read the system preference before starting a transition so reduced-motion users never see a delayed close.
function readPrefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(REDUCED_MOTION_QUERY).matches === true;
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
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(readPrefersReducedMotion);
  const shouldAnimate = animEnabled && !prefersReducedMotion;
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? (shouldAnimate ? "opening" : "open") : "closed"));
  const lastChildrenRef = useRef(children);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches === true);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updatePreference);
      return () => mediaQuery.removeEventListener("change", updatePreference);
    }

    mediaQuery.addListener?.(updatePreference);
    return () => mediaQuery.removeListener?.(updatePreference);
  }, []);

  if (isOpen && children != null) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      if (!shouldAnimate) {
        setPhase("open");
        return undefined;
      }
      setPhase("opening");
      const openTimer = setTimeout(() => {
        setPhase("open");
      }, SUBMENU_OPEN_DURATION_MS);
      return () => clearTimeout(openTimer);
    }

    if (!shouldAnimate || !shouldRender) {
      setShouldRender(false);
      setPhase("closed");
      return undefined;
    }

    setPhase("closing");
    const closeTimer = setTimeout(() => {
      setShouldRender(false);
      setPhase("closed");
    }, SUBMENU_CLOSE_DURATION_MS);
    return () => clearTimeout(closeTimer);
  }, [isOpen, shouldAnimate, shouldRender]);

  if (!shouldRender) return null;

  const isClosing = phase === "closing";
  const animClass = shouldAnimate
    ? `submenu-anim-wrap ${phase}`
    : "submenu-anim-wrap no-anim";

  return (
    <div
      className={animClass}
      data-testid="animated-submenu"
      data-submenu-anim={shouldAnimate ? "on" : "off"}
      data-submenu-state={phase}
      aria-hidden={isClosing || undefined}
    >
      <div className="submenu-anim-inner">
        {isOpen ? children : lastChildrenRef.current}
      </div>
    </div>
  );
}
