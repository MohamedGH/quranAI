import React from "react";
import { useSelector, useDispatch } from "react-redux";
import { sel, uiActions } from "../../store.js";
import { getElementSlotState } from "../../utils/uiVisibilityManager.js";

/**
 * EditableUiSlot
 * Modular wrapper enabling direct inline add (+) and remove (−) UI customization.
 *
 * CRITICAL ZERO-REGRESSION GUARANTEE:
 * When `uiEditMode` is false, this component returns `children` directly (or `null`
 * if hidden) with ZERO wrapper DOM elements, preserving all existing layouts and CSS selectors.
 */
export function EditableUiSlot({
  elementId,
  condition = true,
  inline = true,
  showPlaceholder = true,
  showRemove = true,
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

  // Standard viewing mode: zero wrapper overhead
  if (!slot.isEditMode) {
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
