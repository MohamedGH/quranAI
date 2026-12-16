import { useEffect } from "react";
import { useSelector } from "react-redux";
import { applyPersistedUiElementPositions } from "./ControlIdOverlay.jsx";

const EMPTY_POSITIONS = Object.freeze({});

/**
 * Always-on layout restorer, mounted at the authenticated application root.
 * It never depends on the UI editor or DOM selection mode being open.
 */
export function UiElementPositionRestorer() {
  const positions = useSelector((state) => state?.ui?.uiElementPositions || EMPTY_POSITIONS);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;

    let disposed = false;
    let frameId = 0;

    const applyNow = () => {
      if (!disposed) applyPersistedUiElementPositions(positions);
    };

    const scheduleApply = () => {
      if (disposed || frameId) return;
      if (typeof window.requestAnimationFrame === "function") {
        frameId = window.requestAnimationFrame(() => {
          frameId = 0;
          applyNow();
        });
      } else {
        applyNow();
      }
    };

    // Restore local layout on first application render.
    applyNow();

    // Re-apply when React mounts/replaces content or creates a late DOM id.
    const observer = typeof MutationObserver !== "undefined" && document.body
      ? new MutationObserver(scheduleApply)
      : null;
    observer?.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["id", "data-testid", "data-debug-control-id", "name", "aria-label", "style"],
    });

    // Firestore hydration and app navigation can make previously missing nodes available.
    window.addEventListener("quran:preferences-restored", scheduleApply);
    window.addEventListener("quran:ui-layout-updated", scheduleApply);
    window.addEventListener("hashchange", scheduleApply);
    window.addEventListener("popstate", scheduleApply);
    window.addEventListener("pageshow", scheduleApply);
    document.addEventListener("visibilitychange", scheduleApply);

    return () => {
      disposed = true;
      observer?.disconnect();
      if (frameId && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(frameId);
      }
      window.removeEventListener("quran:preferences-restored", scheduleApply);
      window.removeEventListener("quran:ui-layout-updated", scheduleApply);
      window.removeEventListener("hashchange", scheduleApply);
      window.removeEventListener("popstate", scheduleApply);
      window.removeEventListener("pageshow", scheduleApply);
      document.removeEventListener("visibilitychange", scheduleApply);
    };
  }, [positions]);

  return null;
}
