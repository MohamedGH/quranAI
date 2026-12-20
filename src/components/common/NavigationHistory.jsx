import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { safeGetItem, safeSetItem } from "../../utils/safeStorage.js";
import {
  createNavigationHistoryEntry,
  getNavigationHistoryStorageKey,
  normalizeNavigationHistory,
  recordNavigationHistoryEntry,
} from "../../utils/navigationHistory.js";

const formatVisitedAt = (timestamp) => {
  if (!timestamp) return "Date inconnue";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
};

export function NavigationHistory({ storageScope = "guest" }) {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const storageKey = useMemo(() => getNavigationHistoryStorageKey(storageScope), [storageScope]);
  const [entries, setEntries] = useState(() => normalizeNavigationHistory(safeGetItem(storageKey, [])));
  const [isOpen, setIsOpen] = useState(false);
  const getHistoryIndex = () => {
    if (typeof window === "undefined") return 0;
    const value = Number(window.history.state?.idx);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  };
  const maxHistoryIndexKey = storageKey + ":max-index";
  const [historyPosition, setHistoryPosition] = useState(() => {
    const index = getHistoryIndex();
    let maxIndex = index;
    try {
      const savedMax = Number(window.sessionStorage.getItem(maxHistoryIndexKey));
      if (Number.isFinite(savedMax) && savedMax >= index) maxIndex = savedMax;
    } catch {}
    return { index, maxIndex };
  });
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const index = getHistoryIndex();
    setHistoryPosition((current) => {
      // PUSH crée une nouvelle branche et invalide l'ancienne branche avant.
      const maxIndex = navigationType === "PUSH" ? index : Math.max(current.maxIndex, index);
      try {
        window.sessionStorage.setItem(maxHistoryIndexKey, String(maxIndex));
      } catch {}
      return { index, maxIndex };
    });
    const entry = createNavigationHistoryEntry(location);
    if (!entry) return;
    setEntries((current) => recordNavigationHistoryEntry(current, entry, navigationType));
  }, [location.pathname, location.search, navigationType, maxHistoryIndexKey]);

  useEffect(() => {
    safeSetItem(storageKey, entries);
  }, [entries, storageKey]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    const onPointerDown = (event) => {
      if (triggerRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      setIsOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname, location.search]);

  const currentPath = location.pathname + location.search;
  const countLabel = entries.length + (entries.length > 1 ? " visites" : " visite");

  const panel = isOpen && typeof document !== "undefined"
    ? createPortal(
        <section
          ref={panelRef}
          id="navigation-history-panel"
          className="nav-history-panel"
          role="dialog"
          aria-label="Historique de navigation"
          data-testid="navigation-history-panel"
        >
          <div className="nav-history-panel-header">
            <div>
              <strong>Historique de navigation</strong>
              <span>{countLabel} conservées sur cet appareil</span>
            </div>
            <div className="nav-history-header-actions">
              <button type="button" className="nav-history-step" aria-label="Retour" title="Retour"
                disabled={historyPosition.index <= 0}
                onClick={() => { setIsOpen(false); window.history.back(); }}>←</button>
              <button type="button" className="nav-history-step" aria-label="Avancer" title="Avancer"
                disabled={historyPosition.index >= historyPosition.maxIndex}
                onClick={() => { setIsOpen(false); window.history.forward(); }}>→</button>
                <button type="button" className="nav-history-close" onClick={() => setIsOpen(false)} aria-label="Fermer l’historique">×</button>
            </div>
          </div>
          {entries.length ? (
            <>
              <div className="nav-history-list" role="list" aria-label="Pages récemment visitées">
                {entries.slice().reverse().map((entry, index) => (
                  <button
                    key={entry.path + "-" + entry.visitedAt + "-" + index}
                    type="button"
                    className={"nav-history-item" + (entry.path === currentPath ? " is-current" : "")}
                    onClick={() => {
                      setIsOpen(false);
                      if (entry.path !== currentPath) navigate(entry.path);
                    }}
                    aria-label={"Ouvrir " + entry.title}
                    aria-current={entry.path === currentPath ? "page" : undefined}
                  >
                    <span className="nav-history-item-icon" aria-hidden="true">{entry.icon}</span>
                    <span className="nav-history-item-copy">
                      <strong>{entry.title}</strong>
                      {entry.subtitle ? <small>{entry.subtitle}</small> : null}
                      <time dateTime={entry.visitedAt ? new Date(entry.visitedAt).toISOString() : undefined}>{formatVisitedAt(entry.visitedAt)}</time>
                    </span>
                    {entry.path === currentPath ? <span className="nav-history-current">Actuelle</span> : <span className="nav-history-open" aria-hidden="true">↗</span>}
                  </button>
                ))}
              </div>
              <div className="nav-history-footer">
                <span>Les visites sont enregistrées localement.</span>
                <button type="button" onClick={() => setEntries([])}>Effacer l’historique</button>
              </div>
            </>
          ) : (
            <div className="nav-history-empty">
              <span aria-hidden="true">🧭</span>
              <strong>Aucune navigation enregistrée</strong>
              <p>Les pages consultées apparaîtront ici.</p>
            </div>
          )}
        </section>,
        document.body
      )
    : null;

  return (
    <>
      <div className="nav-history-root" ref={triggerRef} data-nav-history-root>
        <button
          type="button"
          className={"nav-history-trigger" + (isOpen ? " is-open" : "")}
          onClick={() => setIsOpen((open) => !open)}
          aria-label="Historique de navigation"
          aria-expanded={isOpen}
          aria-controls="navigation-history-panel"
          title="Historique de navigation"
          data-testid="navigation-history-trigger"
        >
          <span aria-hidden="true">🕘</span>
          {entries.length > 0 ? <span className="nav-history-count">{entries.length}</span> : null}
        </button>
      </div>
      {panel}
    </>
  );
}
