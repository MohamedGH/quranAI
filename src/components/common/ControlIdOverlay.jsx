import React, { useEffect, useRef, useState } from "react";

/** Click-to-select locator: highlights only the chosen control and displays its ID. */
export function ControlIdOverlay({ active }) {
  const [selected, setSelected] = useState(null);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);
  const selectedElementRef = useRef(null);
  const originalOutlineRef = useRef(null);
  const originalOffsetRef = useRef(null);

  useEffect(() => {
    if (!active) {
      setSelected(null);
      return undefined;
    }

    const selector = 'button, input, select, textarea, a[href], [role="button"], [role="switch"], [role="tab"]';
    const getId = (element) => {
      const baseId = element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id");
      if (baseId) return baseId;
      let id = idsRef.current.get(element);
      if (!id) {
        const slot = element.closest("[data-element-id]")?.getAttribute("data-element-id");
        const scope = (slot || window.location.pathname.split("/").filter(Boolean).join("-") || "app")
          .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 32);
        id = \`ctl-\${scope}-\${element.tagName.toLowerCase()}-\${nextIdRef.current++}\`;
        idsRef.current.set(element, id);
      }
      return id;
    };
    const isRemoveControl = (element) => {
      const intent = [element.id, element.getAttribute("data-testid"), element.getAttribute("aria-label"),
        element.getAttribute("title"), element.getAttribute("name"), element.className?.baseVal || element.className,
        element.textContent].filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      return /(?:^|[\s_-])(remove|delete|destroy|supprimer|supprime|retirer|enlever|effacer)(?:[\s_-]|$)/.test(intent);
    };

    const restoreSelected = () => {
      const element = selectedElementRef.current;
      if (element && originalOutlineRef.current !== null) {
        element.style.outline = originalOutlineRef.current;
        element.style.outlineOffset = originalOffsetRef.current;
      }
      selectedElementRef.current = null;
      originalOutlineRef.current = null;
      originalOffsetRef.current = null;
    };

    const onClick = (event) => {
      const target = event.target instanceof Element ? event.target.closest(selector) : null;
      if (!target || target.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]") || isRemoveControl(target)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation?.();
      restoreSelected();
      selectedElementRef.current = target;
      originalOutlineRef.current = target.style.outline;
      originalOffsetRef.current = target.style.outlineOffset;
      target.style.outline = "3px solid #22c7a5";
      target.style.outlineOffset = "3px";
      const rect = target.getBoundingClientRect();
      setSelected({ id: getId(target), top: Math.max(4, rect.top - 22), left: Math.max(4, Math.min(rect.left, window.innerWidth - 180)) });
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      restoreSelected();
    };
  }, [active]);

  if (!active || !selected) return null;
  return (
    <span data-control-id-overlay="true" title={selected.id} aria-hidden="true" style={{
      position: "fixed", top: selected.top, left: selected.left, zIndex: 10001,
      maxWidth: 176, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      pointerEvents: "none", padding: "3px 7px", borderRadius: 5,
      border: "1px solid #22c7a5", background: "rgba(8, 24, 25, .96)", color: "#8fffe1",
      font: "700 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace",
      boxShadow: "0 2px 8px rgba(0,0,0,.4)",
    }}>{selected.id}</span>
  );
}
