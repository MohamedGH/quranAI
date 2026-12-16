import React, { useEffect, useRef, useState } from "react";

const DOM_COLOR_GROUPS = [
  { label: "Interactifs", color: "#2dd4bf", tags: ["button", "input", "select", "textarea", "form", "label", "option", "fieldset", "legend", "output", "datalist", "optgroup"] },
  { label: "Navigation", color: "#60a5fa", tags: ["a", "nav", "menu"] },
  { label: "Structure", color: "#c084fc", tags: ["div", "main", "section", "article", "header", "footer", "aside", "body"] },
  { label: "Texte", color: "#fbbf24", tags: ["p", "span", "h1", "h2", "h3", "h4", "h5", "h6", "b", "strong", "em", "i", "small", "code", "pre", "blockquote", "q", "time", "abbr", "cite", "mark", "del", "ins", "sub", "sup"] },
  { label: "Listes", color: "#4ade80", tags: ["ul", "ol", "li", "dl", "dt", "dd"] },
  { label: "Médias", color: "#f472b6", tags: ["img", "svg", "video", "audio", "canvas", "picture", "source", "iframe", "embed", "object"] },
  { label: "Autres", color: "#cbd5e1", tags: [] },
];

const DOM_TAG_OPTIONS = [
  "*", "button", "a", "input", "select", "textarea", "form", "label",
  "div", "span", "p", "section", "article", "header", "footer", "nav",
  "main", "aside", "img", "svg", "video", "audio", "canvas", "li",
  "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6",
];

const TEMPORARY_STYLE_PROPERTIES = ["outline", "outline-offset", "box-shadow", "background-color", "color"];
const positionBaseCache = new WeakMap();

function getElementColor(element) {
  const tag = element?.tagName?.toLowerCase() || "";
  return DOM_COLOR_GROUPS.find((group) => group.tags.includes(tag)) || DOM_COLOR_GROUPS[DOM_COLOR_GROUPS.length - 1];
}

function getElementLabel(element) {
  const attributeLabel = element.getAttribute("aria-label")
    || element.getAttribute("name")
    || element.getAttribute("title")
    || element.getAttribute("data-testid")
    || element.getAttribute("placeholder");
  const visibleText = element.innerText || element.textContent || "";
  return String(attributeLabel || visibleText || element.tagName.toLowerCase())
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}

const escapeAttributeValue = (value) => String(value)
  .replace(/\\/g, "\\\\")
  .replace(/"/g, '\\"')
  .replace(/\n/g, "\\a ");

const escapeCssIdentifier = (value) => {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(String(value));
  return String(value).replace(/[^a-zA-Z0-9_-]/g, (character) => "\\" + character.codePointAt(0).toString(16) + " ");
};

/**
 * Prefer an unambiguous semantic selector. Fall back to an ancestor/nth-of-type
 * path when the element has no unique id, test id, name or accessible label.
 */
export function getStableElementSelector(element) {
  if (!(element instanceof Element) || typeof document === "undefined") return "";
  const tag = element.tagName.toLowerCase();
  const candidates = [
    element.id ? '[id="' + escapeAttributeValue(element.id) + '"]' : null,
    element.getAttribute("data-testid") ? '[data-testid="' + escapeAttributeValue(element.getAttribute("data-testid")) + '"]' : null,
    element.getAttribute("data-debug-control-id") ? '[data-debug-control-id="' + escapeAttributeValue(element.getAttribute("data-debug-control-id")) + '"]' : null,
    element.getAttribute("name") ? tag + '[name="' + escapeAttributeValue(element.getAttribute("name")) + '"]' : null,
    element.getAttribute("aria-label") ? tag + '[aria-label="' + escapeAttributeValue(element.getAttribute("aria-label")) + '"]' : null,
  ].filter(Boolean);

  for (const selector of candidates) {
    try {
      const matches = document.querySelectorAll(selector);
      if (matches.length === 1 && matches[0] === element) return selector;
    } catch {
      // Ignore malformed/unsupported candidate selectors and use the DOM path.
    }
  }

  const segments = [];
  let node = element;
  let depth = 0;
  while (node instanceof Element && depth < 24) {
    const nodeTag = node.tagName.toLowerCase();
    if (node.id) {
      segments.unshift('[id="' + escapeAttributeValue(node.id) + '"]');
      break;
    }
    let index = 1;
    for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.tagName === node.tagName) index += 1;
    }
    segments.unshift(nodeTag + ":nth-of-type(" + index + ")");
    if (node === document.body || node === document.documentElement) break;
    node = node.parentElement;
    depth += 1;
  }
  return segments.join(" > ");
}

export function getElementPositionKey(element) {
  const selector = getStableElementSelector(element);
  if (!selector || typeof window === "undefined") return "";
  return window.location.pathname + "::" + selector;
}

function readBaseTranslate(element) {
  const inlineValue = element.style.getPropertyValue("translate");
  const inlinePriority = element.style.getPropertyPriority("translate");
  let computed = "none";
  try {
    computed = window.getComputedStyle(element).getPropertyValue("translate") || "none";
  } catch {
    // Older browsers without the individual translate property use 0px offsets.
  }
  const parts = computed === "none" ? [] : computed.trim().split(/\s+/);
  return {
    x: parts[0] || "0px",
    y: parts[1] || "0px",
    originalInlineValue: inlineValue,
    originalInlinePriority: inlinePriority,
  };
}

export function applyUiElementPosition(element, position) {
  if (!(element instanceof Element) || !position) return false;
  const x = Number(position.x);
  const y = Number(position.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  let base = positionBaseCache.get(element);
  if (!base) {
    base = readBaseTranslate(element);
    positionBaseCache.set(element, base);
  }
  const desiredTranslate = "calc(" + base.x + " + " + x + "px) calc(" + base.y + " + " + y + "px)";
  if (
    element.style.getPropertyValue("translate") !== desiredTranslate ||
    element.style.getPropertyPriority("translate") !== "important"
  ) {
    element.style.setProperty("translate", desiredTranslate, "important");
  }
  return true;
}

export function restoreUiElementPosition(element) {
  if (!(element instanceof Element)) return;
  const base = positionBaseCache.get(element);
  if (!base) return;
  if (base.originalInlineValue) {
    element.style.setProperty("translate", base.originalInlineValue, base.originalInlinePriority);
  } else {
    element.style.removeProperty("translate");
  }
  positionBaseCache.delete(element);
}

export function applyPersistedUiElementPositions(positions) {
  if (typeof document === "undefined" || typeof window === "undefined" || !positions) return 0;
  const routePrefix = window.location.pathname + "::";
  let applied = 0;
  for (const [key, record] of Object.entries(positions)) {
    if (!key.startsWith(routePrefix) || !record || typeof record.selector !== "string") continue;
    try {
      const matches = document.querySelectorAll(record.selector);
      if (matches.length !== 1) continue;
      const element = matches[0];
      if (element.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]")) continue;
      if (applyUiElementPosition(element, record)) applied += 1;
    } catch {
      // A stale selector is ignored; the rest of the user's saved layout remains valid.
    }
  }
  return applied;
}

function getSelectionInfo(element) {
  const group = getElementColor(element);
  const label = getElementLabel(element);
  const text = String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim().slice(0, 1200);
  const selector = getStableElementSelector(element);
  return {
    element,
    id: element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id") || selector,
    tag: element.tagName.toLowerCase(),
    color: group.color,
    category: group.label,
    label,
    text: text || label,
    selector,
    positionKey: getElementPositionKey(element),
  };
}

/** DOM inspector: select page elements and move them independently of the React/DOM tree. */
export function ControlIdOverlay({
  active,
  onExit,
  interactionMode = "select",
  onModeChange,
  uiElementPositions = {},
  onPositionChange,
}) {
  const [tagFilter, setTagFilter] = useState("*");
  const [nameFilter, setNameFilter] = useState("");
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [panelPosition, setPanelPosition] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [copyStatus, setCopyStatus] = useState("");
  const [moveNotice, setMoveNotice] = useState("");
  const [selectedOutlineColor, setSelectedOutlineColor] = useState("#ff4d4f");
  const [selectedOutlineWidth, setSelectedOutlineWidth] = useState(8);
  const [hoverPreview, setHoverPreview] = useState(null);
  const hoveredElementRef = useRef(null);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);
  const temporaryStylesRef = useRef(new Map());
  const selectedRef = useRef(null);
  const panelRef = useRef(null);
  const dragPanelRef = useRef(null);
  const moveDragRef = useRef(null);

  const getId = (element) => {
    const stableId = element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id");
    if (stableId) return stableId;
    let id = idsRef.current.get(element);
    if (!id) {
      const scope = (window.location.pathname.split("/").filter(Boolean).join("-") || "app")
        .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 32);
      id = "dom-" + scope + "-" + element.tagName.toLowerCase() + "-" + nextIdRef.current++;
      idsRef.current.set(element, id);
    }
    return id;
  };

  const captureOriginalStyles = (element) => {
    if (temporaryStylesRef.current.has(element)) return;
    temporaryStylesRef.current.set(element, {
      styles: TEMPORARY_STYLE_PROPERTIES.map((property) => ({
        property,
        value: element.style.getPropertyValue(property),
        priority: element.style.getPropertyPriority(property),
      })),
      hadMatchAttribute: element.hasAttribute("data-dom-inspector-match"),
      matchAttribute: element.getAttribute("data-dom-inspector-match"),
    });
  };

  const restoreTemporaryStyles = () => {
    temporaryStylesRef.current.forEach((original, element) => {
      original.styles.forEach(({ property, value, priority }) => {
        if (value) element.style.setProperty(property, value, priority);
        else element.style.removeProperty(property);
      });
      if (original.hadMatchAttribute) {
        element.setAttribute("data-dom-inspector-match", original.matchAttribute ?? "");
      } else {
        element.removeAttribute("data-dom-inspector-match");
      }
    });
    temporaryStylesRef.current.clear();
  };

  const selectElement = (element) => {
    if (!(element instanceof Element)) return;
    const info = getSelectionInfo(element);
    info.id = element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id") || getId(element);
    selectedRef.current = info;
    setCopyStatus("");
    setSelected(info);
  };

  // Temporary visual selection is fully restored when selection mode closes.
  useEffect(() => {
    if (!active) {
      restoreTemporaryStyles();
      setMatches([]);
      setSelected(null);
      selectedRef.current = null;
      setPanelPosition(null);
      setPanelOpen(true);
      return undefined;
    }

    const excluded = (element) => element.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]");
    const needle = nameFilter.trim().toLocaleLowerCase();
    const found = Array.from(document.querySelectorAll("*")).filter((element) => {
      if (excluded(element)) return false;
      if (tagFilter !== "*" && element.tagName.toLowerCase() !== tagFilter) return false;
      if (!needle) return true;
      const searchable = [
        element.id, element.getAttribute("name"), element.getAttribute("aria-label"),
        element.getAttribute("title"), element.getAttribute("data-testid"),
        typeof element.className === "string" ? element.className : "",
        element.textContent?.trim().slice(0, 160),
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return searchable.includes(needle);
    });

    restoreTemporaryStyles();
    setMatches(found);
    found.forEach((element) => {
      const group = getElementColor(element);
      captureOriginalStyles(element);
      element.style.setProperty("outline", "2px solid " + group.color, "important");
      element.style.setProperty("outline-offset", "1px", "important");
      element.setAttribute("data-dom-inspector-match", "true");
    });

    const currentSelection = selectedRef.current;
    if (currentSelection?.element?.isConnected) {
      captureOriginalStyles(currentSelection.element);
      currentSelection.element.style.setProperty("outline", selectedOutlineWidth + "px solid " + selectedOutlineColor, "important");
      currentSelection.element.style.setProperty("outline-offset", Math.max(6, selectedOutlineWidth + 3) + "px", "important");
      currentSelection.element.style.setProperty(
        "box-shadow",
        "0 0 0 " + (selectedOutlineWidth + 7) + "px " + selectedOutlineColor + "77, 0 0 34px 10px " + selectedOutlineColor + "dd, inset 0 0 0 3px #ffffff",
        "important"
      );
      currentSelection.element.style.setProperty("background-color", "rgba(255, 235, 59, .34)", "important");
    }

    return () => restoreTemporaryStyles();
  }, [active, tagFilter, nameFilter, selected, selectedOutlineColor, selectedOutlineWidth]);

  // Interaction listeners are separate from highlight effects so selection updates
  // never interrupt an active drag operation.
  useEffect(() => {
    if (!active) return undefined;
    const excluded = (element) => element.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]");
    const updateHoverPreview = (element) => {
      if (!element) {
        hoveredElementRef.current = null;
        setHoverPreview(null);
        return;
      }
      hoveredElementRef.current = element;
      const rect = element.getBoundingClientRect();
      const info = {
        element,
        tag: element.tagName.toLowerCase(),
        id: element.id || element.getAttribute("data-testid") ||
          element.getAttribute("data-debug-control-id") || getId(element),
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      };
      setHoverPreview((current) => {
        if (
          current?.element === info.element &&
          current.rect.left === info.rect.left &&
          current.rect.top === info.rect.top &&
          current.rect.width === info.rect.width &&
          current.rect.height === info.rect.height
        ) return current;
        return info;
      });
    };

    const onSelectPointerMove = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (
        !element ||
        excluded(element) ||
        element === document.body ||
        element === document.documentElement
      ) {
        updateHoverPreview(null);
        return;
      }
      updateHoverPreview(element);
    };

    const refreshHoverAfterScroll = () => {
      const element = hoveredElementRef.current;
      if (!element?.isConnected || excluded(element)) {
        updateHoverPreview(null);
        return;
      }
      updateHoverPreview(element);
    };

    const onSelectPointerOut = (event) => {
      if (!event.relatedTarget) updateHoverPreview(null);
    };
    const onWindowBlur = () => updateHoverPreview(null);

    const onSelectClick = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (!element || excluded(element)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      selectElement(element);
    };

    const onMovePointerDown = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (!element || excluded(element) || event.button !== 0 || moveDragRef.current) return;
      const selector = getStableElementSelector(element);
      const key = getElementPositionKey(element);
      if (!selector || !key) return;

      selectElement(element);
      const saved = uiElementPositions[key] || {};
      const originalCursor = element.style.getPropertyValue("cursor");
      const originalCursorPriority = element.style.getPropertyPriority("cursor");
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      moveDragRef.current = {
        element,
        key,
        selector,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startOffsetX: Number(saved.x) || 0,
        startOffsetY: Number(saved.y) || 0,
        x: Number(saved.x) || 0,
        y: Number(saved.y) || 0,
        moved: false,
        originalCursor,
        originalCursorPriority,
      };
      element.style.setProperty("cursor", "grabbing", "important");
      setMoveNotice("Fais glisser l'élément sous le pointeur. La nouvelle position sera enregistrée localement et synchronisée au cloud.");
    };

    const onMovePointerMove = (event) => {
      const drag = moveDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      if (!drag.moved && Math.abs(deltaX) + Math.abs(deltaY) < 3) return;
      event.preventDefault();
      event.stopPropagation();
      drag.moved = true;
      drag.x = Math.round((drag.startOffsetX + deltaX) * 100) / 100;
      drag.y = Math.round((drag.startOffsetY + deltaY) * 100) / 100;
      applyUiElementPosition(drag.element, { x: drag.x, y: drag.y });
    };

    const finishMove = (event) => {
      const drag = moveDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      moveDragRef.current = null;
      if (drag.originalCursor) drag.element.style.setProperty("cursor", drag.originalCursor, drag.originalCursorPriority);
      else drag.element.style.removeProperty("cursor");

      if (drag.moved) {
        const updatedAt = new Date().toISOString();
        onPositionChange?.({
          key: drag.key,
          selector: drag.selector,
          x: drag.x,
          y: drag.y,
          updatedAt,
        });
        setMoveNotice("Position enregistrée localement. Synchronisation cloud demandée.");
      } else {
        setMoveNotice("Élément sélectionné. Fais-le glisser pour modifier sa position.");
      }
    };

    const suppressMoveClick = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (!element || excluded(element)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
    };

    if (interactionMode === "move") {
      document.addEventListener("pointerdown", onMovePointerDown, true);
      document.addEventListener("pointermove", onMovePointerMove, true);
      document.addEventListener("pointerup", finishMove, true);
      document.addEventListener("pointercancel", finishMove, true);
      document.addEventListener("click", suppressMoveClick, true);
    } else {
      document.addEventListener("click", onSelectClick, true);
      document.addEventListener("pointermove", onSelectPointerMove, true);
      document.addEventListener("pointerout", onSelectPointerOut, true);
      window.addEventListener("scroll", refreshHoverAfterScroll, true);
      window.addEventListener("resize", refreshHoverAfterScroll);
      window.addEventListener("blur", onWindowBlur);
    }

    return () => {
      document.removeEventListener("click", onSelectClick, true);
      document.removeEventListener("pointermove", onSelectPointerMove, true);
      document.removeEventListener("pointerout", onSelectPointerOut, true);
      window.removeEventListener("scroll", refreshHoverAfterScroll, true);
      window.removeEventListener("resize", refreshHoverAfterScroll);
      window.removeEventListener("blur", onWindowBlur);
      updateHoverPreview(null);
      document.removeEventListener("pointerdown", onMovePointerDown, true);
      document.removeEventListener("pointermove", onMovePointerMove, true);
      document.removeEventListener("pointerup", finishMove, true);
      document.removeEventListener("pointercancel", finishMove, true);
      document.removeEventListener("click", suppressMoveClick, true);
      const pending = moveDragRef.current;
      if (pending) {
        if (pending.originalCursor) pending.element.style.setProperty("cursor", pending.originalCursor, pending.originalCursorPriority);
        else pending.element.style.removeProperty("cursor");
        moveDragRef.current = null;
      }
    };
  }, [active, interactionMode, uiElementPositions, onPositionChange]);

  const startDraggingPanel = (event) => {
    if (event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    dragPanelRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
    };
    setPanelPosition({ left: rect.left, top: rect.top });
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const dragPanel = (event) => {
    const drag = dragPanelRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panel = panelRef.current;
    const width = panel?.offsetWidth || 380;
    const height = panel?.offsetHeight || 320;
    const left = Math.min(Math.max(8, drag.left + event.clientX - drag.startX), Math.max(8, window.innerWidth - width - 8));
    const top = Math.min(Math.max(8, drag.top + event.clientY - drag.startY), Math.max(8, window.innerHeight - height - 8));
    setPanelPosition({ left, top });
  };

  const stopDraggingPanel = (event) => {
    if (dragPanelRef.current?.pointerId !== event.pointerId) return;
    dragPanelRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const copyText = async (value, kind) => {
    const content = String(value || "").trim();
    if (!content) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(content);
      else throw new Error("Clipboard API unavailable");
      setCopyStatus(kind);
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = content;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("Copy failed");
        setCopyStatus(kind);
      } catch {
        setCopyStatus("error");
      }
    }
    window.setTimeout(() => setCopyStatus(""), 1800);
  };

  if (!active) return null;

  const resetSelectedPosition = () => {
    const current = selectedRef.current;
    if (!current?.element || !current.positionKey) return;
    restoreUiElementPosition(current.element);
    onPositionChange?.({ key: current.positionKey, remove: true });
    setMoveNotice("Position initiale restaurée et suppression synchronisée.");
  };

  const smallButtonStyle = {
    border: "1px solid rgba(255,255,255,.2)",
    borderRadius: 6,
    padding: "6px 8px",
    background: "#17252c",
    color: "#f8fafc",
    cursor: "pointer",
    font: "600 11px/1.3 system-ui, sans-serif",
  };
  const panelStyle = {
    position: "fixed",
    ...(panelPosition ? { left: panelPosition.left, top: panelPosition.top } : { right: 12, bottom: 12 }),
    zIndex: 10002,
    width: "min(400px, calc(100vw - 24px))",
    height: 390,
    minWidth: "min(280px, calc(100vw - 16px))",
    minHeight: 230,
    maxWidth: "calc(100vw - 16px)",
    maxHeight: "min(82vh, 760px)",
    overflow: "auto",
    resize: "both",
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid rgba(148,163,184,.65)",
    borderRadius: 10,
    background: "rgba(8, 18, 24, .98)",
    color: "#e7fffa",
    boxShadow: "0 8px 28px rgba(0,0,0,.4)",
    font: "12px/1.4 system-ui, sans-serif",
  };
  const fieldStyle = {
    minWidth: 0, width: "100%", boxSizing: "border-box", padding: "8px 9px",
    border: "1px solid rgba(255,255,255,.2)", borderRadius: 6,
    background: "#17252c", color: "#fff",
  };
  const selectedPosition = selected?.positionKey ? uiElementPositions[selected.positionKey] : null;

  return (
    <>
      {interactionMode === "select" && hoverPreview && (
        <>
          <div
            data-control-id-overlay="true"
            aria-hidden="true"
            style={{
              position: "fixed",
              pointerEvents: "none",
              zIndex: 10001,
              left: hoverPreview.rect.left - 3,
              top: hoverPreview.rect.top - 3,
              width: Math.max(6, hoverPreview.rect.width + 6),
              height: Math.max(6, hoverPreview.rect.height + 6),
              boxSizing: "border-box",
              border: "3px solid #38bdf8",
              borderRadius: 4,
              background: "rgba(56,189,248,.10)",
              boxShadow: "0 0 0 2px rgba(14,165,233,.32), 0 0 22px 5px rgba(56,189,248,.72)",
            }}
          />
          <span
            data-control-id-overlay="true"
            aria-hidden="true"
            style={{
              position: "fixed",
              pointerEvents: "none",
              zIndex: 10004,
              left: Math.max(8, hoverPreview.rect.left),
              top: Math.max(4, hoverPreview.rect.top - 29),
              maxWidth: "min(360px, calc(100vw - 16px))",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              padding: "4px 8px",
              border: "1px solid #38bdf8",
              borderRadius: 5,
              background: "rgba(3, 25, 39, .97)",
              color: "#e0f2fe",
              boxShadow: "0 3px 14px rgba(0,0,0,.4)",
              font: "800 11px/1.3 ui-monospace, monospace",
            }}
          >
            SURVOL · {hoverPreview.tag} · {hoverPreview.id}
          </span>
        </>
      )}

      {selected && (
        <span data-control-id-overlay="true" title={selected.id} style={{
          position: "fixed", top: 8, left: 8, zIndex: 10003, pointerEvents: "none",
          padding: "8px 12px", borderRadius: 7, border: selectedOutlineWidth + "px solid " + selectedOutlineColor,
          background: "rgba(0,0,0,.97)", color: "#fff",
          boxShadow: "0 0 0 5px " + selectedOutlineColor + "77, 0 0 28px " + selectedOutlineColor + "dd, 0 4px 18px rgba(0,0,0,.7)",
          font: "900 13px/1.4 ui-monospace, monospace",
        }}>{selected.tag} · {selected.id}</span>
      )}

      {panelOpen ? (
        <section ref={panelRef} data-control-id-overlay="true" aria-label="Sélecteur d'éléments DOM" style={panelStyle}>
          <div
            onPointerDown={startDraggingPanel}
            onPointerMove={dragPanel}
            onPointerUp={stopDraggingPanel}
            onPointerCancel={stopDraggingPanel}
            title="Glisser pour déplacer la fenêtre"
            style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              gap: 8, marginBottom: 10, padding: "3px 2px 8px",
              borderBottom: "1px solid rgba(255,255,255,.14)",
              cursor: "move", userSelect: "none", touchAction: "none",
            }}
          >
            <strong><span style={{ color: "#94a3b8", marginRight: 6 }}>⠿</span>INSPECTEUR DOM</strong>
            <span style={{ marginLeft: "auto" }}>{matches.length} élément(s)</span>
            <button type="button" onClick={() => setPanelOpen(false)} style={smallButtonStyle}
              title="Réduire la fenêtre" aria-label="Réduire la fenêtre">—</button>
            <button type="button" onClick={onExit} style={{ ...smallButtonStyle, color: "#fda4af", borderColor: "rgba(251,113,133,.6)" }}
              title="Quitter le mode de sélection" aria-label="Quitter le mode de sélection">×</button>
          </div>

          <label style={{ display: "block", marginBottom: 4 }}>Type d'élément</label>
          <select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)} style={fieldStyle}>
            {DOM_TAG_OPTIONS.map((tag) => (
              <option key={tag} value={tag}>{tag === "*" ? "Tous les types" : "<" + tag + ">"}</option>
            ))}
          </select>
          <label style={{ display: "block", margin: "8px 0 4px" }}>Nom, ID, classe ou texte contient</label>
          <input value={nameFilter} onChange={(event) => setNameFilter(event.target.value)}
            placeholder="Ex. btn-play, player, Valider…" style={fieldStyle} />

          <div style={{ display: "flex", gap: 7, marginTop: 10 }}>
            <button type="button" onClick={() => { onModeChange?.("select"); setMoveNotice(""); }}
              aria-pressed={interactionMode === "select"}
              style={{ ...smallButtonStyle, flex: 1, borderColor: interactionMode === "select" ? "#2dd4bf" : "rgba(255,255,255,.2)", background: interactionMode === "select" ? "rgba(45,212,191,.18)" : "#17252c" }}>
              🎯 Sélection
            </button>
            <button type="button" onClick={() => { onModeChange?.("move"); setMoveNotice("Fais glisser directement l'élément à repositionner."); }}
              aria-pressed={interactionMode === "move"}
              style={{ ...smallButtonStyle, flex: 1, borderColor: interactionMode === "move" ? "#fb923c" : "rgba(255,255,255,.2)", background: interactionMode === "move" ? "rgba(251,146,60,.18)" : "#17252c" }}>
              ✥ Déplacement
            </button>
          </div>
          {interactionMode === "move" && (
            <div role="status" style={{ marginTop: 7, padding: "7px 8px", borderRadius: 6, background: "rgba(251,146,60,.12)", border: "1px solid rgba(251,146,60,.45)", color: "#fed7aa" }}>
              {moveNotice || "Fais glisser directement l'élément à déplacer. Le déplacement sera enregistré automatiquement."}
            </div>
          )}

          <div style={{ marginTop: 10, paddingTop: 8, borderTop: "1px solid rgba(255,255,255,.14)" }}>
            <strong style={{ display: "block", marginBottom: 7 }}>LÉGENDE DES COULEURS</strong>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 10px" }}>
              {DOM_COLOR_GROUPS.map((group) => (
                <div key={group.label} style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <span aria-hidden="true" style={{
                    display: "inline-block", flex: "0 0 10px", width: 10, height: 10,
                    borderRadius: 3, background: group.color, boxShadow: "0 0 0 1px rgba(255,255,255,.25)",
                  }} />
                  <span style={{ color: "#d5e5e8" }}>{group.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 9, color: "#9bc8bf" }}>
            {interactionMode === "move"
              ? "Mode déplacement actif : attrape l'élément sur la page et dépose-le à sa nouvelle place."
              : "Sélectionne un élément ici ou sur la page, puis utilise le bouton Déplacement dans la barre principale."}
            {" "}Glisse l'en-tête pour déplacer la fenêtre ou utilise sa poignée pour la redimensionner.
          </div>

          {selected && (
            <div style={{
              marginTop: 10, padding: 9, borderRadius: 7,
              border: "1px solid " + selectedOutlineColor,
              background: "rgba(255,255,255,.07)",
              boxShadow: "inset 4px 0 0 " + selectedOutlineColor + ", 0 0 0 1px " + selectedOutlineColor + "55",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 5 }}>
                <span style={{ width: 11, height: 11, flex: "0 0 11px", borderRadius: 3, background: selectedOutlineColor }} />
                <strong style={{ color: selectedOutlineColor }}>ÉLÉMENT SÉLECTIONNÉ</strong>
                <span style={{ marginLeft: "auto", color: "#a7bdc3" }}>{selected.category}</span>
              </div>
              <div style={{ fontWeight: 800, color: "#fff", overflowWrap: "anywhere", marginBottom: 4 }}>
                {selected.label || "<" + selected.tag + ">"}
              </div>
              <div style={{ color: "#d5e5e8", overflowWrap: "anywhere", font: "11px/1.4 ui-monospace, monospace" }}>
                {"<" + selected.tag + ">"} · {selected.id}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: "7px 10px", marginTop: 10, paddingTop: 9, borderTop: "1px solid rgba(255,255,255,.12)" }}>
                <label htmlFor="dom-inspector-selected-border-color" style={{ color: "#d5e5e8" }}>Couleur du contour sélectionné</label>
                <input id="dom-inspector-selected-border-color" aria-label="Couleur du contour sélectionné"
                  type="color" value={selectedOutlineColor}
                  onChange={(event) => setSelectedOutlineColor(event.target.value)}
                  style={{ width: 42, height: 28, padding: 2, border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, background: "#17252c", cursor: "pointer" }} />
                <label htmlFor="dom-inspector-selected-border-width" style={{ color: "#d5e5e8" }}>Épaisseur du contour</label>
                <span style={{ color: selectedOutlineColor, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{selectedOutlineWidth} px</span>
                <input id="dom-inspector-selected-border-width" aria-label="Épaisseur du contour sélectionné"
                  type="range" min="1" max="12" step="1" value={selectedOutlineWidth}
                  onChange={(event) => setSelectedOutlineWidth(Number(event.target.value))}
                  style={{ gridColumn: "1 / -1", width: "100%", accentColor: selectedOutlineColor, cursor: "pointer" }} />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                <button type="button" style={smallButtonStyle} onClick={() => copyText(selected.id, "id")}>
                  {copyStatus === "id" ? "✓ ID copié" : "Copier l'ID"}
                </button>
                <button type="button" style={smallButtonStyle} onClick={() => copyText(selected.label, "label")}>
                  {copyStatus === "label" ? "✓ Nom copié" : "Copier le nom"}
                </button>
                <button type="button" style={smallButtonStyle} onClick={() => copyText(selected.text, "text")}>
                  {copyStatus === "text" ? "✓ Texte copié" : "Copier le texte"}
                </button>
                {copyStatus === "error" && <span role="status" style={{ color: "#fda4af" }}>Copie impossible</span>}
              </div>
              {selectedPosition && (
                <button type="button" onClick={() => {
                  restoreUiElementPosition(selected.element);
                  onPositionChange?.({ key: selected.positionKey, remove: true });
                  setMoveNotice("Position initiale restaurée et suppression synchronisée.");
                }} style={{ ...smallButtonStyle, marginTop: 8, color: "#fed7aa", borderColor: "rgba(251,146,60,.5)" }}>
                  ↶ Réinitialiser la position
                </button>
              )}
            </div>
          )}
        </section>
      ) : (
        <div data-control-id-overlay="true" style={{
          position: "fixed",
          ...(panelPosition ? { left: panelPosition.left, top: panelPosition.top } : { right: 12, bottom: 12 }),
          zIndex: 10002, display: "flex", alignItems: "center", gap: 7,
          padding: 8, borderRadius: 9, border: "1px solid rgba(45,212,191,.7)",
          background: "rgba(8,18,24,.98)", color: "#e7fffa",
          boxShadow: "0 6px 22px rgba(0,0,0,.35)", font: "12px system-ui, sans-serif",
        }}>
          <button type="button" style={smallButtonStyle} onClick={() => setPanelOpen(true)}>Ouvrir l'inspecteur · {matches.length}</button>
          <button type="button" style={{ ...smallButtonStyle, color: "#fda4af" }} onClick={onExit} title="Quitter le mode de sélection">Quitter</button>
        </div>
      )}
    </>
  );
}
