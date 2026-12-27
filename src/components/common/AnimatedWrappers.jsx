import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";

export const SUBMENU_OPEN_DURATION_MS = 280;
export const SUBMENU_CLOSE_DURATION_MS = 240;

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
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? (animEnabled ? "opening" : "open") : "closed"));
  const lastChildrenRef = useRef(children);

  if (isOpen && children != null) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      if (!animEnabled) {
        setPhase("open");
        return undefined;
      }
      setPhase("opening");
      const openTimer = setTimeout(() => {
        setPhase("open");
      }, SUBMENU_OPEN_DURATION_MS);
      return () => clearTimeout(openTimer);
    }

    if (!animEnabled || !shouldRender) {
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
  }, [isOpen, animEnabled, shouldRender]);

  if (!shouldRender) return null;

  const isClosing = phase === "closing";
  const animClass = animEnabled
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
