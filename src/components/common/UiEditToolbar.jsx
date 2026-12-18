import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ControlIdOverlay } from "./ControlIdOverlay.jsx";
import { useSelector, useDispatch } from "react-redux";
import { sel, uiActions } from "../../store.js";
import { getVisibilityStats } from "../../utils/uiVisibilityManager.js";

const EMPTY_UI_ELEMENT_POSITIONS = Object.freeze({});

/**
 * Floating UI editor toolbar.
 * Provides direct selection and move modes, plus persistent local/cloud page layout.
 */
export function UiEditToolbar() {
  const dispatch = useDispatch();
  const uiEditMode = useSelector(sel.uiEditMode);
  const visibilityMap = useSelector(sel.uiElementsVisibility);
  const uiElementPositions = useSelector((state) => state.ui.uiElementPositions || EMPTY_UI_ELEMENT_POSITIONS);
  const [showControlIds, setShowControlIds] = useState(false);
  const [interactionMode, setInteractionMode] = useState("select");

  const stats = useMemo(() => getVisibilityStats(visibilityMap), [visibilityMap]);

  // UI edit mode temporarily changes the height of several flex items above
  // the Quran scroller. Re-measure the complete stack after React has inserted
  // or removed EditableUiSlot wrappers so the scroller cannot retain a stale
  // viewport (visible as an empty dark band above .ayat-scroll).
  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;

    let firstFrame = 0;
    let secondFrame = 0;
    const refreshLayout = () => {
      const app = document.querySelector(".app");
      const page = app?.querySelector(".page-container");
      const main = page?.querySelector(".main");
      const ayatScroll = main?.querySelector(".ayat-scroll");
      // Reading the final boxes forces the browser to resolve the updated flex
      // sizes after the edit-mode class and temporary wrappers have settled.
      app?.getBoundingClientRect();
      main?.getBoundingClientRect();
      ayatScroll?.getBoundingClientRect();
      window.dispatchEvent(new Event("quran:ui-layout-updated"));
    };

    refreshLayout();
    if (typeof window.requestAnimationFrame === "function") {
      firstFrame = window.requestAnimationFrame(() => {
        refreshLayout();
        secondFrame = window.requestAnimationFrame(refreshLayout);
      });
    }

    return () => {
      if (firstFrame) window.cancelAnimationFrame?.(firstFrame);
      if (secondFrame) window.cancelAnimationFrame?.(secondFrame);
    };
  }, [uiEditMode]);

  const persistElementPosition = useCallback((position) => {
    if (!position?.key) return;
    if (position.remove) {
      dispatch(uiActions.setUiElementPosition({ key: position.key, remove: true }));
    } else {
      dispatch(uiActions.setUiElementPosition(position));
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("quran:preferences-updated"));
    }
  }, [dispatch]);

  useEffect(() => {
    if (!uiEditMode) {
      setShowControlIds(false);
      setInteractionMode("select");
      return;
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (showControlIds) {
          setShowControlIds(false);
          setInteractionMode("select");
        } else {
          dispatch(uiActions.setUiEditMode(false));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [uiEditMode, showControlIds, dispatch]);

  if (!uiEditMode) return null;

  const activateMode = (mode) => {
    setInteractionMode(mode);
    setShowControlIds(true);
  };
  const exitSelection = () => {
    setShowControlIds(false);
    setInteractionMode("select");
    // Reapply after the overlay has cleaned up its temporary highlight styles.
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("quran:ui-layout-updated"));
    }
  };

  return (
    <>
      <div id="ui-edit-floating-toolbar" data-testid="ui-edit-toolbar" role="region"
        aria-label="Barre d'édition directe de l'interface" className="ui-edit-toolbar">
        <div className="ui-edit-toolbar-info">
          <span className="ui-edit-toolbar-title">✏️ ÉDITION UI</span>
          <span className="ui-edit-toolbar-count" data-testid="ui-edit-active-count">
            {stats.visible}/{stats.total} actifs
          </span>
        </div>
        <div className="ui-edit-toolbar-actions">
          <button type="button" id="btn-ui-edit-control-ids"
            className={"ui-edit-tb-btn ui-edit-tb-control-ids" + (showControlIds && interactionMode === "select" ? " is-teal" : "")}
            aria-label="Activer le mode de sélection des éléments"
            aria-pressed={showControlIds && interactionMode === "select"}
            onClick={() => activateMode("select")}
            title="Sélectionner un élément et afficher son identifiant">
            🎯 Sélection ID
          </button>
          <button type="button" id="btn-ui-edit-element-move" data-testid="ui-edit-element-move"
            className="ui-edit-tb-btn"
            style={{
              borderColor: "rgba(251,146,60,.7)",
              background: showControlIds && interactionMode === "move" ? "rgba(251,146,60,.28)" : "rgba(251,146,60,.11)",
              color: "#fdba74",
              fontWeight: 800,
              boxShadow: showControlIds && interactionMode === "move" ? "0 0 0 2px rgba(251,146,60,.2)" : "none",
            }}
            aria-label="Activer le mode de déplacement des éléments"
            aria-pressed={showControlIds && interactionMode === "move"}
            onClick={() => activateMode("move")}
            title="Faire glisser un élément pour changer sa position et la sauvegarder">
            ✥ Déplacement
          </button>
          <button type="button" id="btn-ui-edit-preset-zen" className="ui-edit-tb-btn"
            onClick={() => dispatch(uiActions.applyUiVisibilityPreset("zen"))} title="Appliquer le mode Zen">🧘 Zen</button>
          <button type="button" id="btn-ui-edit-preset-minimal" className="ui-edit-tb-btn"
            onClick={() => dispatch(uiActions.applyUiVisibilityPreset("minimal"))} title="Appliquer le mode Minimaliste">🌿 Minimal</button>
          <button type="button" id="btn-ui-edit-show-all" className="ui-edit-tb-btn is-teal"
            onClick={() => dispatch(uiActions.setAllUiElementsVisibility(true))} title="Réafficher tous les éléments">+ Tout ({stats.total})</button>
          <button type="button" id="btn-ui-edit-open-modal" className="ui-edit-tb-btn"
            onClick={() => dispatch(uiActions.setShowUiVisibilityModal(true))}
            title={"Ouvrir la liste complète des " + stats.total + " éléments"}>🎛️ Liste</button>
          <button type="button" id="btn-ui-edit-done" className="ui-edit-tb-done"
            onClick={() => {
              exitSelection();
              dispatch(uiActions.setUiEditMode(false));
              if (typeof window !== "undefined") {
                window.dispatchEvent(new Event("quran:ui-layout-updated"));
              }
            }}
            aria-label="Terminer l'édition de l'interface">✓ Terminer</button>
        </div>
      </div>
      <ControlIdOverlay
        active={showControlIds}
        onExit={exitSelection}
        interactionMode={interactionMode}
        onModeChange={setInteractionMode}
        uiElementPositions={uiElementPositions}
        onPositionChange={persistElementPosition}
      />
    </>
  );
}
