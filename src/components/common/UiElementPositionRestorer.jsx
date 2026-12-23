import { useLayoutEffect } from "react";
import { useSelector } from "react-redux";
import { applyPersistedUiElementPositions } from "./ControlIdOverlay.jsx";

const EMPTY_POSITIONS = Object.freeze({});

/**
 * Restore saved DOM positions while the normal application DOM is mounted.
 * UI edit mode temporarily inserts EditableUiSlot wrappers, so nth-of-type
 * fallback selectors can resolve to those wrappers instead of their content.
 * Pause restoration until the editor closes and React has removed the wrappers.
 */
export function UiElementPositionRestorer() {
  const positions = useSelector((state) => state?.ui?.uiElementPositions || EMPTY_POSITIONS);
  const uiEditMode = useSelector((state) => Boolean(state?.ui?.uiEditMode));

  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined" || uiEditMode) return undefined;
    if (!positions || Object.keys(positions).length === 0) return undefined;

    let disposed = false;
    let frameIds = [];

    const applyNow = () => {
      if (!disposed) applyPersistedUiElementPositions(positions);
    };

    const scheduleApply = () => {
      if (disposed || frameIds.length) return;
      applyNow();
      if (typeof window.requestAnimationFrame !== "function") return;
      const first = window.requestAnimationFrame(() => {
        frameIds = frameIds.filter((id) => id !== first);
        applyNow();
        const second = window.requestAnimationFrame(() => {
          frameIds = frameIds.filter((id) => id !== second);
          applyNow();
        });
        frameIds.push(second);
      });
      frameIds.push(first);
    };

    // Restore local positions before the first visible paint.
    applyNow();

    // Observe the whole app root so replaced nodes and late-rendered controls
    // are repositioned even when the editor overlay is closed.
    const observer = typeof MutationObserver !== "undefined" && document.documentElement
      ? new MutationObserver(scheduleApply)
      : null;
    observer?.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["id", "data-testid", "data-debug-control-id", "name", "aria-label", "style"],
    });

    window.addEventListener("quran:preferences-restored", scheduleApply);
    window.addEventListener("quran:ui-layout-updated", scheduleApply);
    window.addEventListener("hashchange", scheduleApply);
    window.addEventListener("popstate", scheduleApply);
    window.addEventListener("pageshow", scheduleApply);
    document.addEventListener("visibilitychange", scheduleApply);

    return () => {
      disposed = true;
      observer?.disconnect();
      frameIds.forEach((id) => window.cancelAnimationFrame?.(id));
      frameIds = [];
      window.removeEventListener("quran:preferences-restored", scheduleApply);
      window.removeEventListener("quran:ui-layout-updated", scheduleApply);
      window.removeEventListener("hashchange", scheduleApply);
      window.removeEventListener("popstate", scheduleApply);
      window.removeEventListener("pageshow", scheduleApply);
      document.removeEventListener("visibilitychange", scheduleApply);
    };
  }, [positions, uiEditMode]);

  return null;
}
