import React, { useEffect, useMemo, useRef, useState } from "react";

/** DOM inspector: select a clicked node or highlight every node matching tag/name filters. */
export function ControlIdOverlay({ active }) {
  const [tagFilter, setTagFilter] = useState("*");
  const [nameFilter, setNameFilter] = useState("");
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);
  const highlightedRef = useRef(new Map());

  const getId = (element) => {
    const stableId = element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id");
    if (stableId) return stableId;
    let id = idsRef.current.get(element);
    if (!id) {
      const scope = (window.location.pathname.split("/").filter(Boolean).join("-") || "app")
        .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 32);
      id = `dom-${scope}-${element.tagName.toLowerCase()}-${nextIdRef.current++}`;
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
      highlightedRef.current.set(element, {
        outline: element.style.outline,
        outlineOffset: element.style.outlineOffset,
      });
      element.style.outline = "2px solid rgba(34, 199, 165, .9)";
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
      setSelected({ id: getId(element), tag: element.tagName.toLowerCase() });
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      restoreHighlights();
    };
  }, [active, tagFilter, nameFilter]);

  if (!active) return null;

  const panelStyle = {
    position: "fixed", right: 12, bottom: 12, zIndex: 10002, width: "min(340px, calc(100vw - 24px))",
    padding: 12, border: "1px solid rgba(34,199,165,.65)", borderRadius: 10,
    background: "rgba(8, 18, 24, .97)", color: "#e7fffa",
    boxShadow: "0 8px 28px rgba(0,0,0,.4)", font: "12px/1.4 system-ui, sans-serif",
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
          padding: "5px 9px", borderRadius: 5, border: "1px solid #22c7a5",
          background: "rgba(8,24,25,.96)", color: "#8fffe1",
          font: "700 11px/1.4 ui-monospace, monospace",
        }}>{selected.tag} · {selected.id}</span>
      )}
      <section data-control-id-overlay="true" aria-label="Sélecteur d'éléments DOM" style={panelStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
          <strong>INSPECTEUR DOM</strong>
          <span>{matches.length} élément(s)</span>
        </div>
        <label style={{ display: "block", marginBottom: 4 }}>Type d'élément</label>
        <select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)} style={fieldStyle}>
          {["*", "button", "a", "input", "select", "textarea", "form", "label", "div", "span", "p", "section", "article", "header", "footer", "nav", "main", "img", "svg", "li", "ul", "ol", "h1", "h2", "h3"].map((tag) => (
            <option key={tag} value={tag}>{tag === "*" ? "Tous les types" : `<${tag}>`}</option>
          ))}
        </select>
        <label style={{ display: "block", margin: "8px 0 4px" }}>Nom, ID, classe ou texte contient</label>
        <input value={nameFilter} onChange={(event) => setNameFilter(event.target.value)}
          placeholder="Ex. btn-play, player, Valider…" style={fieldStyle} />
        <div style={{ marginTop: 8, color: "#9bc8bf" }}>
          Tous les éléments correspondants sont encadrés. Cliquez sur un élément de la page pour afficher son identifiant.
        </div>
        {selected && <div style={{ marginTop: 6, overflowWrap: "anywhere" }}>Sélection : <strong>{selected.tag} · {selected.id}</strong></div>}
      </section>
    </>
  );
}
