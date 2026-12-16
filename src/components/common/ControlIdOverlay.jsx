import React, { useEffect, useRef, useState } from "react";

/**
 * Temporary visual locator for interactive controls.
 * IDs prefer existing DOM ids / test ids; otherwise a stable session ID is assigned.
 */
export function ControlIdOverlay({ active }) {
  const [markers, setMarkers] = useState([]);
  const idsRef = useRef(new WeakMap());
  const nextIdRef = useRef(1);

  useEffect(() => {
    if (!active) {
      setMarkers([]);
      return undefined;
    }

    const selector = 'button, input, select, textarea, a[href], [role="button"], [role="switch"], [role="tab"]';
    let frame = 0;

    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = [];
        const seenIds = new Map();
        document.querySelectorAll(selector).forEach((element) => {
          if (element.closest("#ui-edit-floating-toolbar, [data-control-id-overlay]")) return;

          // Do not display locator badges on controls whose purpose is removing UI/items.
          const removeIntent = [
            element.id,
            element.getAttribute("data-testid"),
            element.getAttribute("aria-label"),
            element.getAttribute("title"),
            element.getAttribute("name"),
            element.className?.baseVal || element.className,
            element.textContent,
          ].filter(Boolean).join(" ").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
          if (/(^|[\\s_-])(remove|delete|destroy|supprimer|supprime|retirer|enlever|effacer)([\\s_-]|$)/.test(removeIntent) ||
              /(?:^|\\b)(remove|delete|supprimer|retirer|enlever|effacer)(?:\\b|$)/.test(removeIntent)) return;

          const rect = element.getBoundingClientRect();
          if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight ||
              rect.right < 0 || rect.left > window.innerWidth) return;

          const baseId = element.id || element.getAttribute("data-testid") || element.getAttribute("data-debug-control-id");
          let id = baseId;
          if (!id) {
            id = idsRef.current.get(element);
            if (!id) {
              const slot = element.closest("[data-element-id]")?.getAttribute("data-element-id");
              const scope = (slot || window.location.pathname.split("/").filter(Boolean).join("-") || "app")
                .toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 32);
              const tag = element.tagName.toLowerCase();
              id = `ctl-${scope}-${tag}-${nextIdRef.current++}`;
              idsRef.current.set(element, id);
            }
          }
          const occurrence = (seenIds.get(id) || 0) + 1;
          seenIds.set(id, occurrence);
          if (occurrence > 1) id = `${id}-${occurrence}`;
          element.setAttribute("data-debug-control-id", id);
          next.push({
            id,
            top: Math.max(2, rect.top - 15),
            left: Math.max(2, Math.min(rect.left, window.innerWidth - 150)),
          });
        });

        setMarkers((current) => {
          if (current.length === next.length && current.every((item, index) =>
            item.id === next[index].id && item.top === next[index].top && item.left === next[index].left
          )) return current;
          return next;
        });
      });
    };

    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("scroll", refresh, true);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh, true);
      document.querySelectorAll("[data-debug-control-id]").forEach((element) => {
        element.removeAttribute("data-debug-control-id");
      });
    };
  }, [active]);

  if (!active) return null;

  return (
    <>
      {markers.map((marker) => (
        <span
          key={marker.id}
          data-control-id-overlay="true"
          title={marker.id}
          aria-hidden="true"
          style={{
            position: "fixed",
            top: marker.top,
            left: marker.left,
            zIndex: 10000,
            maxWidth: 148,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            pointerEvents: "none",
            padding: "1px 4px",
            borderRadius: 4,
            border: "1px solid rgba(255, 209, 102, .8)",
            background: "rgba(12, 16, 25, .94)",
            color: "#ffe08a",
            font: "700 9px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace",
            boxShadow: "0 1px 5px rgba(0,0,0,.45)",
          }}
        >
          {marker.id}
        </span>
      ))}
    </>
  );
}
