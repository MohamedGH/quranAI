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

const TEMPORARY_STYLE_PROPERTIES = [
  "outline", "outline-offset", "box-shadow", "background-color", "color",
];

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

/** DOM inspector: select a clicked node or highlight every node matching tag/name filters. */
export function ControlIdOverlay({ active, onExit }) {
  const [tagFilter, setTagFilter] = useState("*");
  const [nameFilter, setNameFilter] = useState("");
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [panelPosition, setPanelPosition] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [copyStatus, setCopyStatus] = useState("");
  const [selectedOutlineColor, setSelectedOutlineColor] = useState("#ff4d4f");
  const [selectedOutlineWidth, setSelectedOutlineWidth] = useState(5);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);
  const temporaryStylesRef = useRef(new Map());
  const panelRef = useRef(null);
  const dragRef = useRef(null);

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

  useEffect(() => {
    if (!active) {
      restoreTemporaryStyles();
      setMatches([]);
      setSelected(null);
      setPanelPosition(null);
      setPanelOpen(true);
      dragRef.current = null;
      return undefined;
    }

    const excluded = (element) => element.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]");
    const getMatches = () => {
      const needle = nameFilter.trim().toLocaleLowerCase();
      return Array.from(document.querySelectorAll("*")).filter((element) => {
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
    };

    restoreTemporaryStyles();
    const found = getMatches();
    setMatches(found);
    found.forEach((element) => {
      const group = getElementColor(element);
      captureOriginalStyles(element);
      element.style.setProperty("outline", "2px solid " + group.color, "important");
      element.style.setProperty("outline-offset", "1px", "important");
      element.setAttribute("data-dom-inspector-match", "true");
    });

    if (selected?.element?.isConnected) {
      captureOriginalStyles(selected.element);
      selected.element.style.setProperty("outline", selectedOutlineWidth + "px solid " + selectedOutlineColor, "important");
      selected.element.style.setProperty("outline-offset", Math.max(2, selectedOutlineWidth - 1) + "px", "important");
      selected.element.style.setProperty("box-shadow", "0 0 0 " + (selectedOutlineWidth + 2) + "px " + selectedOutlineColor + "55, 0 0 22px " + selectedOutlineColor + "99", "important");
      selected.element.style.setProperty("background-color", "rgba(255, 255, 255, .18)", "important");
      selected.element.style.setProperty("color", "#ffffff", "important");
    }

    const onClick = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (!element || excluded(element)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      const group = getElementColor(element);
      const label = getElementLabel(element);
      const text = String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim().slice(0, 1200);
      setCopyStatus("");
      setSelected({
        element,
        id: getId(element),
        tag: element.tagName.toLowerCase(),
        color: group.color,
        category: group.label,
        label,
        text: text || label,
      });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      restoreTemporaryStyles();
    };
  }, [active, tagFilter, nameFilter, selected, selectedOutlineColor, selectedOutlineWidth]);

  const startDragging = (event) => {
    if (event.target.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    dragRef.current = {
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
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const panel = panelRef.current;
    const width = panel?.offsetWidth || 380;
    const height = panel?.offsetHeight || 320;
    const left = Math.min(Math.max(8, drag.left + event.clientX - drag.startX), Math.max(8, window.innerWidth - width - 8));
    const top = Math.min(Math.max(8, drag.top + event.clientY - drag.startY), Math.max(8, window.innerHeight - height - 8));
    setPanelPosition({ left, top });
  };

  const stopDragging = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const copyText = async (value, kind) => {
    const content = String(value || "").trim();
    if (!content) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        throw new Error("Clipboard API unavailable");
      }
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
    width: "min(380px, calc(100vw - 24px))",
    height: 340,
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

  return (
    <>
      {selected && (
        <span data-control-id-overlay="true" title={selected.id} style={{
          position: "fixed", top: 8, left: 8, zIndex: 10003, pointerEvents: "none",
          padding: "6px 10px", borderRadius: 6, border: selectedOutlineWidth + "px solid " + selectedOutlineColor,
          background: "rgba(8,24,25,.97)", color: selectedOutlineColor,
          boxShadow: "0 2px 12px rgba(0,0,0,.35)",
          font: "800 12px/1.4 ui-monospace, monospace",
        }}>{selected.tag} · {selected.id}</span>
      )}

      {panelOpen ? (
        <section ref={panelRef} data-control-id-overlay="true" aria-label="Sélecteur d'éléments DOM" style={panelStyle}>
          <div
            onPointerDown={startDragging}
            onPointerMove={dragPanel}
            onPointerUp={stopDragging}
            onPointerCancel={stopDragging}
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
            Sélectionnez un élément sur la page. Faites glisser l'en-tête pour déplacer la fenêtre ou utilisez la poignée en bas à droite pour la redimensionner.
          </div>

          {selected && (
            <div style={{
              marginTop: 10, padding: 9, borderRadius: 7,
              border: "1px solid " + selected.color,
              background: "rgba(255,255,255,.07)",
              boxShadow: "inset 4px 0 0 " + selected.color,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 5 }}>
                <span style={{ width: 11, height: 11, flex: "0 0 11px", borderRadius: 3, background: selected.color }} />
                <strong style={{ color: selected.color }}>ÉLÉMENT SÉLECTIONNÉ</strong>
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
                <input
                  id="dom-inspector-selected-border-color"
                  aria-label="Couleur du contour sélectionné"
                  type="color"
                  value={selectedOutlineColor}
                  onChange={(event) => setSelectedOutlineColor(event.target.value)}
                  style={{ width: 42, height: 28, padding: 2, border: "1px solid rgba(255,255,255,.3)", borderRadius: 5, background: "#17252c", cursor: "pointer" }}
                />
                <label htmlFor="dom-inspector-selected-border-width" style={{ color: "#d5e5e8" }}>Épaisseur du contour</label>
                <span style={{ color: selectedOutlineColor, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{selectedOutlineWidth} px</span>
                <input
                  id="dom-inspector-selected-border-width"
                  aria-label="Épaisseur du contour sélectionné"
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={selectedOutlineWidth}
                  onChange={(event) => setSelectedOutlineWidth(Number(event.target.value))}
                  style={{ gridColumn: "1 / -1", width: "100%", accentColor: selectedOutlineColor, cursor: "pointer" }}
                />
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
