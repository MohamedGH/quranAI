import React, { useEffect, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { sel, uiActions } from "../../store.js";
import { getElementSlotState } from "../../utils/uiVisibilityManager.js";
import {
  AnimatedCollapsible,
  INLINE_COLLAPSIBLE_OPEN_MS,
  INLINE_COLLAPSIBLE_CLOSE_MS,
  prefersReducedMotion,
} from "./AnimatedWrappers.jsx";

function AnimatedHorizontalBar({ isOpen, className = "", children }) {
  const animEnabled = useSelector(sel.submenuAnimationEnabled);
  const effectiveAnim = Boolean(animEnabled) && !prefersReducedMotion();
  const hasMountedRef = useRef(false);
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [phase, setPhase] = useState(() => (isOpen ? "open" : "closed"));
  const shouldRenderRef = useRef(shouldRender);
  const lastChildrenRef = useRef(children);
  const openTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  shouldRenderRef.current = shouldRender;
  if (isOpen && children != null) {
    lastChildrenRef.current = children;
  }

  useEffect(() => {
    const isInitialMount = !hasMountedRef.current;
    hasMountedRef.current = true;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (isOpen) {
      shouldRenderRef.current = true;
      setShouldRender(true);
      if (!effectiveAnim || isInitialMount) {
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
      }, INLINE_COLLAPSIBLE_OPEN_MS);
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
    }, INLINE_COLLAPSIBLE_CLOSE_MS);
    return undefined;
  }, [isOpen, effectiveAnim]);

  useEffect(() => () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  if (!shouldRender) return null;

  const isClosing = phase === "closing";
  return (
    <div
      className={`ui-bar-h-collapse ${effectiveAnim ? phase : "no-anim"}${className ? ` ${className}` : ""}`}
      data-bar-anim={effectiveAnim ? "on" : "off"}
      data-bar-state={phase}
      aria-hidden={isClosing || undefined}
    >
      <div className="ui-bar-h-inner">
        {isOpen ? children : lastChildrenRef.current}
      </div>
    </div>
  );
}

/**
 * EditableUiSlot
 * Modular wrapper enabling direct inline add (+) and remove (−) UI customization.
 *
 * CRITICAL ZERO-REGRESSION GUARANTEE:
 * When `uiEditMode` is false and `animatePresence` is false (default), this component
 * returns `children` directly (or `null` if hidden) with ZERO wrapper DOM elements,
 * preserving all existing layouts and CSS selectors.
 */
export function EditableUiSlot({
  elementId,
  condition = true,
  inline = true,
  showPlaceholder = true,
  showRemove = true,
  animatePresence = false,
  className = "",
  style = undefined,
  children,
}) {
  const dispatch = useDispatch();
  const visibilityMap = useSelector(sel.uiElementsVisibility);
  const uiEditMode = useSelector(sel.uiEditMode);

  if (!condition) {
    return null;
  }

  const slot = getElementSlotState(
    visibilityMap,
    elementId,
    uiEditMode,
    showPlaceholder
  );

  // Standard viewing mode
  if (!slot.isEditMode) {
    if (animatePresence === "vertical") {
      return (
        <AnimatedCollapsible
          isOpen={slot.shouldRenderContent}
          animateOnMount={false}
          className={`ui-bar-collapse ui-bar-collapse--${elementId}`}
        >
          {slot.shouldRenderContent ? children : null}
        </AnimatedCollapsible>
      );
    }
    if (animatePresence === "horizontal") {
      return (
        <AnimatedHorizontalBar
          isOpen={slot.shouldRenderContent}
          className={`ui-bar-h-collapse--${elementId}`}
        >
          {slot.shouldRenderContent ? children : null}
        </AnimatedHorizontalBar>
      );
    }
    return slot.shouldRenderContent ? <>{children}</> : null;
  }

  const labelText = slot.meta?.label || slot.shortLabel;
  const isHeaderContainer = !inline && String(className).split(/\s+/).includes("ui-edit-header-container");

  const handleHide = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(uiActions.setUiElementVisibility({ id: elementId, visible: false }));
  };

  const handleShow = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(uiActions.setUiElementVisibility({ id: elementId, visible: true }));
  };

  // Hidden standard elements use the lightweight "+ Ajouter" ghost trigger.
  // Header containers keep their wrapper and switch available while hidden.
  if (slot.shouldRenderGhost && !isHeaderContainer) {
    return (
      <button
        type="button"
        className={`ui-edit-add-ghost ${inline ? "is-inline" : "is-block"}${className ? ` ${className}` : ""}`}
        data-testid={`ui-edit-add-${elementId}`}
        data-element-id={elementId}
        aria-label={`Afficher ${labelText}`}
        title={`Ajouter dans l'interface : ${labelText}`}
        onClick={handleShow}
        style={style}
      >
        <span className="ui-edit-add-plus" aria-hidden="true">+</span>
        <span className="ui-edit-add-label">{slot.shortLabel}</span>
      </button>
    );
  }

  if (!slot.shouldRenderContent && !isHeaderContainer) {
    return null;
  }

  const ContainerTag = inline ? "span" : "div";

  const handleHeaderVisibilityToggle = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dispatch(uiActions.setUiElementVisibility({
      id: elementId,
      visible: !slot.isVisible,
    }));
  };

  return (
    <ContainerTag
      className={`ui-edit-slot ${inline ? "is-inline" : "is-block"}${className ? ` ${className}` : ""}${isHeaderContainer && !slot.isVisible ? " is-content-hidden" : ""}`}
      data-testid={`ui-edit-slot-${elementId}`}
      data-element-id={elementId}
      data-ui-edit-visibility-state={isHeaderContainer ? (slot.isVisible ? "visible" : "hidden-preview") : undefined}
      style={style}
    >
      {children}
      {isHeaderContainer ? (
        <button
          type="button"
          role="switch"
          aria-checked={slot.isVisible}
          className={`ui-edit-header-visibility-toggle ${slot.isVisible ? "is-on" : "is-off"}`}
          data-testid={`ui-edit-toggle-${elementId}`}
          aria-label={`${slot.isVisible ? "Masquer" : "Afficher"} ${labelText}`}
          title={`${slot.isVisible ? "Masquer" : "Afficher"} le contenu : ${labelText}`}
          onClick={handleHeaderVisibilityToggle}
        >
          <span className="ui-edit-header-toggle-track" aria-hidden="true">
            <span className="ui-edit-header-toggle-thumb" />
          </span>
          <span className="ui-edit-header-toggle-label">{slot.isVisible ? "Visible" : "Masqué"}</span>
        </button>
      ) : (
        slot.showRemoveControl && showRemove && (
          <button
            type="button"
            className="ui-edit-remove-btn"
            data-testid={`ui-edit-remove-${elementId}`}
            aria-label={`Masquer ${labelText}`}
            title={`Enlever de l'interface : ${labelText}`}
            onClick={handleHide}
          >
            −
          </button>
        )
      )}
    </ContainerTag>
  );
}

/**
 * FastUiSlot
 * Zero-subscription variant for hot repeated lists (114 surahs, 286 ayats).
 * When uiEditMode is false, performs a plain property lookup with zero Redux
 * hooks and zero wrapper elements. Falls back to EditableUiSlot in edit mode.
 */
export function FastUiSlot({
  elementId,
  visibilityMap,
  uiEditMode = false,
  condition = true,
  inline = true,
  showPlaceholder = true,
  showRemove = true,
  className = "",
  style = undefined,
  children,
}) {
  if (!condition) return null;
  if (uiEditMode) {
    return (
      <EditableUiSlot
        elementId={elementId}
        condition={condition}
        inline={inline}
        showPlaceholder={showPlaceholder}
        showRemove={showRemove}
        className={className}
        style={style}
      >
        {children}
      </EditableUiSlot>
    );
  }
  const slot = getElementSlotState(visibilityMap, elementId, false, showPlaceholder);
  return slot.shouldRenderContent ? children : null;
}
