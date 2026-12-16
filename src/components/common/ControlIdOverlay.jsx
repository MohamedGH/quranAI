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

function getElementColor(element) {
  const tag = element?.tagName?.toLowerCase() || "";
  return DOM_COLOR_GROUPS.find((group) => group.tags.includes(tag)) || DOM_COLOR_GROUPS[DOM_COLOR_GROUPS.length - 1];
}

/** DOM inspector: select a clicked node or highlight every node matching tag/name filters. */
export function ControlIdOverlay({ active }) {
  const [tagFilter, setTagFilter] = useState("*");
  const [nameFilter, setNameFilter] = useState("");
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [panelPosition, setPanelPosition] = useState(null);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);
  const highlightedRef = useRef(new Map());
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

  const restoreHighlights = () => {
    highlightedRef.current.forEach((original, element) => {
      element.style.outline = original.outline;
      element.style.outlineOffset = original.outlineOffset;
      element.removeAttribute("data-dom-inspector-match");
    });
    highlightedRef.current.clear();
  };

  useEffect(() => {
    if (!active) {
      restoreHighlights();
      setMatches([]);
      setSelected(null);
      setPanelPosition(null);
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

    restoreHighlights();
    const found = getMatches();
    setMatches(found);
    found.forEach((element) => {
      const group = getElementColor(element);
      highlightedRef.current.set(element, {
        outline: element.style.outline,
        outlineOffset: element.style.outlineOffset,
      });
      element.style.outline = "2px solid " + group.color;
      element.style.outlineOffset = "1px";
      element.setAttribute("data-dom-inspector-match", "true");
    });

    const onClick = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const element = target?.closest("*");
      if (!element || excluded(element)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      const group = getElementColor(element);
      setSelected({ id: getId(element), tag: element.tagName.toLowerCase(), color: group.color, category: group.label });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      restoreHighlights();
    };
  }, [active, tagFilter, nameFilter]);

  const startDragging = (event) => {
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
    const width = panel?.offsetWidth || 340;
    const height = panel?.offsetHeight || 300;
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

  if (!active) return null;

  const panelStyle = {
    position: "fixed",
    ...(panelPosition ? { left: panelPosition.left, top: panelPosition.top } : { right: 12, bottom: 12 }),
    zIndex: 10002,
    width: "min(360px, calc(100vw - 24px))",
    maxHeight: "min(72vh, 640px)",
    overflowY: "auto",
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid rgba(148,163,184,.55)",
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
          padding: "5px 9px", borderRadius: 5, border: "1px solid " + selected.color,
          background: "rgba(8,24,25,.96)", color: selected.color,
          font: "700 11px/1.4 ui-monospace, monospace",
        }}>{selected.tag} · {selected.id}</span>
      )}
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
          <span>{matches.length} élément(s)</span>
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
          Chaque famille possède sa couleur. Cliquez sur un élément de la page pour afficher son identifiant ; faites glisser cet en-tête pour déplacer la fenêtre.
        </div>
        {selected && (
          <div style={{
            display: "flex", alignItems: "center", gap: 7, marginTop: 8,
            padding: "7px 8px", borderRadius: 6,
            background: "rgba(255,255,255,.06)", overflowWrap: "anywhere",
          }}>
            <span style={{ width: 9, height: 9, flex: "0 0 9px", borderRadius: 3, background: selected.color }} />
            <span>Sélection : <strong>{selected.tag} · {selected.id}</strong></span>
          </div>
        )}
      </section>
    </>
  );
}
