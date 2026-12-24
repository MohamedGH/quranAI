import React, { useEffect, useMemo, useState } from "react";

const defaultNormalizeAr = (s) => (s ? s.replace(/[ً-ٰٟ]/g, "").replace(/آ|أ|إ|ٱ/g, "ا").replace(/ى/g, "ي").trim() : "");

const GLOBAL_WORD_COLOR_PRESETS = [
  "#ffd166",
  "#5bc8f5",
  "#6fcf9a",
  "#ff7eb3",
  "#c878ff",
  "#f59e0b",
  "#e05a5a",
  "#2dd4bf",
];

/**
 * Modal unifié de gestion des couleurs globales des mots et des groupes communs à tous les ayats.
 * Accessible depuis la barre d'actions d'un Ayat sélectionné ainsi que depuis le menu Outils.
 */
export function GlobalWordColorsModal({
  isOpen,
  onClose,
  ayatTarget = null,
  initialTab = "colors",
  globalWordColors = {},
  selectedColor = "#ffd166",
  onSelectedColorChange,
  onUpdateWordColor,
  onClearAllWordColors,
  isWordColorModeActive = false,
  onToggleWordColorMode,
  globalPartGroups = [],
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
  onStartGroupSelection,
  normalizeWord = defaultNormalizeAr,
}) {
  const [activeTab, setActiveTab] = useState(initialTab === "groups" ? "groups" : "colors");
  const [search, setSearch] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Common groups management state
  const [groupSearch, setGroupSearch] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupColor, setNewGroupColor] = useState("#5bc8f5");
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [groupDraftNames, setGroupDraftNames] = useState({});
  const [groupFeedback, setGroupFeedback] = useState(null);

  const safeColors = globalWordColors && typeof globalWordColors === "object" ? globalWordColors : {};
  const totalCount = Object.keys(safeColors).length;
  const activeHex = /^#[0-9a-f]{6}$/i.test(selectedColor) ? selectedColor : "#ffd166";

  const safeGroups = useMemo(
    () => (Array.isArray(globalPartGroups) ? globalPartGroups : []),
    [globalPartGroups]
  );
  const groupsCount = safeGroups.length;
  const activeNewGroupHex = /^#[0-9a-f]{6}$/i.test(newGroupColor) ? newGroupColor : "#5bc8f5";

  const managedEntries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return Object.entries(safeColors)
      .filter(([word]) => !query || word.toLocaleLowerCase().includes(query))
      .sort(([a], [b]) => a.localeCompare(b, "ar"));
  }, [safeColors, search]);

  const filteredGroups = useMemo(() => {
    const query = groupSearch.trim().toLocaleLowerCase();
    return safeGroups.filter((group) => {
      if (!query) return true;
      return String(group?.name || "").toLocaleLowerCase().includes(query);
    });
  }, [safeGroups, groupSearch]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab === "groups" ? "groups" : "colors");
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClearAll(false);
      setSearch("");
      setGroupSearch("");
      setNewGroupName("");
      setConfirmDeleteGroupId(null);
      setGroupDraftNames({});
      setGroupFeedback(null);
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasAyatTarget = Boolean(ayatTarget?.surahNum && ayatTarget?.ayatNum);
  const ayatWords = Array.isArray(ayatTarget?.words) ? ayatTarget.words : [];
  const ayatLabel = hasAyatTarget ? `S.${ayatTarget.surahNum} · V.${ayatTarget.ayatNum}` : null;

  const handleCreateGroupSubmit = (event) => {
    event.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    onCreateGroup?.(trimmed, activeNewGroupHex);
    setNewGroupName("");
    setGroupFeedback(`Groupe « ${trimmed} » créé.`);
  };

  const handleGroupNameChange = (groupId, value) => {
    setGroupDraftNames((prev) => ({ ...prev, [groupId]: value }));
    const trimmed = value.trim();
    if (trimmed) {
      onUpdateGroup?.(groupId, { name: trimmed });
    }
  };

  const handleGroupNameBlur = (groupId) => {
    setGroupDraftNames((prev) => {
      if (!(groupId in prev)) return prev;
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
  };

  const tabButtonStyle = (isSelected) => ({
    flex: "1 1 0",
    padding: "8px 10px",
    borderRadius: 8,
    border: isSelected ? "1.5px solid var(--gold)" : "1px solid var(--border)",
    background: isSelected ? "rgba(201, 168, 76, 0.2)" : "var(--surface)",
    color: isSelected ? "var(--gold2)" : "var(--text2)",
    fontSize: 10.5,
    fontWeight: isSelected ? 700 : 600,
    fontFamily: "'Cinzel', serif",
    letterSpacing: 0.5,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    whiteSpace: "nowrap",
    transition: "all .15s",
  });

  return (
    <div
      data-testid="global-word-colors-modal-backdrop"
      onClick={() => onClose?.()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9500,
        background: "rgba(5, 8, 15, 0.78)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="global-word-colors-modal-title"
        data-testid="global-word-colors-modal"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: "min(580px, 100%)",
          maxHeight: "min(88vh, 740px)",
          display: "flex",
          flexDirection: "column",
          borderRadius: 14,
          border: "1px solid var(--border2)",
          background: "var(--surface)",
          boxShadow: "0 20px 60px rgba(0, 0, 0, 0.65)",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "14px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--surface2)",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              id="global-word-colors-modal-title"
              style={{
                margin: 0,
                fontFamily: "'Cinzel', serif",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: 1,
                color: "var(--gold2)",
              }}
            >
              🎨 COULEURS & GROUPES GLOBAUX
            </h2>
            <div style={{ fontSize: 10, color: "var(--text3)", marginTop: 3 }}>
              {ayatLabel ? `${ayatLabel} · ` : ""}
              {totalCount} mot{totalCount > 1 ? "s" : ""} coloré{totalCount > 1 ? "s" : ""} · {groupsCount} groupe{groupsCount > 1 ? "s" : ""} commun{groupsCount > 1 ? "s" : ""}
            </div>
          </div>
          <button
            type="button"
            className="btn-small"
            data-testid="close-global-word-colors-modal"
            aria-label="Fermer la fenêtre des couleurs et groupes globaux"
            onClick={() => onClose?.()}
            style={{ minWidth: 34, minHeight: 34, padding: "4px 8px", fontSize: 12 }}
          >
            ✕
          </button>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Navigation couleurs globales et groupes communs"
          style={{
            display: "flex",
            gap: 8,
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
            background: "var(--surface2)",
          }}
        >
          <button
            type="button"
            role="tab"
            id="modal-tab-global-colors"
            data-testid="modal-tab-global-colors"
            aria-selected={activeTab === "colors"}
            aria-controls="modal-panel-global-colors"
            onClick={() => setActiveTab("colors")}
            style={tabButtonStyle(activeTab === "colors")}
          >
            🎨 Couleurs globales ({totalCount})
          </button>
          <button
            type="button"
            role="tab"
            id="modal-tab-global-groups"
            data-testid="modal-tab-global-groups"
            aria-selected={activeTab === "groups"}
            aria-controls="modal-panel-global-groups"
            onClick={() => setActiveTab("groups")}
            style={tabButtonStyle(activeTab === "groups")}
          >
            ▦ Groupes communs ({groupsCount})
          </button>
        </div>

        {/* Scrollable Content */}
        <div style={{ padding: 16, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
          {activeTab === "colors" && (
            <div
              id="modal-panel-global-colors"
              role="tabpanel"
              aria-labelledby="modal-tab-global-colors"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Active Color & Direct Click Mode */}
              <section
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <label
                    htmlFor="modal-global-word-color-picker"
                    style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 600, color: "var(--text)" }}
                  >
                    <span>Couleur active</span>
                    <input
                      id="modal-global-word-color-picker"
                      data-testid="modal-global-word-color-picker"
                      aria-label="Couleur globale active des mots"
                      type="color"
                      value={activeHex}
                      onChange={(event) => onSelectedColorChange?.(event.target.value)}
                      style={{ width: 34, height: 26, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                    />
                    <span style={{ fontSize: 10, color: "var(--text3)", fontFamily: "monospace" }}>{activeHex}</span>
                  </label>

                  {hasAyatTarget && (
                    <button
                      type="button"
                      className="btn-small"
                      data-testid="modal-toggle-word-color-mode"
                      aria-pressed={isWordColorModeActive}
                      onClick={() => onToggleWordColorMode?.(!isWordColorModeActive)}
                      style={{
                        fontSize: 10,
                        padding: "6px 10px",
                        borderColor: isWordColorModeActive ? activeHex : "var(--gold)",
                        background: isWordColorModeActive ? `${activeHex}28` : "transparent",
                        color: isWordColorModeActive ? activeHex : "var(--gold2)",
                        fontWeight: 700,
                      }}
                    >
                      {isWordColorModeActive ? "✓ Arrêter le mode clic" : "🎨 Cliquer les mots sur l’ayat"}
                    </button>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                    const isSelected = activeHex.toLowerCase() === swatch.toLowerCase();
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Choisir la couleur ${swatch}`}
                        data-testid={`modal-global-word-swatch-${swatch.replace("#", "")}`}
                        onClick={() => onSelectedColorChange?.(swatch)}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 6,
                          border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                          background: swatch,
                          boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      />
                    );
                  })}
                </div>
              </section>

              {/* Quick Word Picker for Selected Ayat */}
              {ayatWords.length > 0 && (
                <section
                  aria-label="Mots de l'ayat sélectionné"
                  data-testid="modal-ayat-words-picker"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    padding: 12,
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface2)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                      CLIQUEZ UN MOT POUR LE COLORER PARTOUT
                    </strong>
                    <span style={{ fontSize: 9.5, color: "var(--text3)" }}>Re-cliquez avec la même couleur pour retirer</span>
                  </div>
                  <div dir="rtl" style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "flex-start" }}>
                    {ayatWords.map((word, index) => {
                      const normalized = normalizeWord(word);
                      const currentColor = normalized ? safeColors[normalized] || null : null;
                      const sameColor = Boolean(currentColor && currentColor.toLowerCase() === activeHex.toLowerCase());
                      return (
                        <button
                          key={`${normalized}-${index}`}
                          type="button"
                          lang="ar"
                          data-testid={`modal-ayat-word-${index}`}
                          aria-pressed={Boolean(currentColor)}
                          title={sameColor
                            ? "Cliquer pour retirer la couleur globale"
                            : `Appliquer ${activeHex} à toutes les occurrences de « ${word} »`}
                          onClick={() => onUpdateWordColor?.(word, sameColor ? null : activeHex)}
                          style={{
                            fontFamily: "'Amiri Quran', serif",
                            fontSize: 20,
                            lineHeight: 1.6,
                            padding: "3px 9px",
                            borderRadius: 7,
                            cursor: "pointer",
                            border: currentColor ? `2px solid ${currentColor}` : "1px solid var(--border2)",
                            background: currentColor ? `${currentColor}24` : "var(--surface)",
                            color: currentColor || "var(--text)",
                            transition: "border-color .15s, background .15s",
                          }}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Registered Global Word Colors Manager */}
              <section
                data-testid="modal-global-word-colors-manager"
                aria-label="Gestion des couleurs globales enregistrées"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    MOTS ENREGISTRÉS
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    {managedEntries.length} affiché{managedEntries.length > 1 ? "s" : ""} / {totalCount}
                  </span>
                </div>

                <input
                  type="search"
                  data-testid="modal-global-word-color-search"
                  aria-label="Rechercher un mot coloré"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Rechercher un mot arabe…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 11.5,
                  }}
                />

                {managedEntries.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "12px 8px", textAlign: "center" }}>
                    {totalCount > 0
                      ? "Aucun mot ne correspond à la recherche."
                      : "Aucune couleur globale enregistrée pour le moment."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 230, overflowY: "auto" }}>
                    {managedEntries.map(([word, color]) => {
                      const entryHex = /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffd166";
                      const encoded = encodeURIComponent(word);
                      return (
                        <div
                          key={word}
                          data-testid={`modal-managed-global-word-color-${encoded}`}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            padding: "6px 10px",
                            borderRadius: 7,
                            background: "var(--surface)",
                            border: `1px solid ${entryHex}66`,
                          }}
                        >
                          <span
                            lang="ar"
                            dir="rtl"
                            style={{
                              flex: 1,
                              minWidth: 0,
                              fontFamily: "'Amiri Quran', serif",
                              color: entryHex,
                              fontSize: 20,
                              textAlign: "right",
                            }}
                          >
                            {word}
                          </span>
                          <input
                            type="color"
                            aria-label={`Modifier la couleur de ${word}`}
                            data-testid={`modal-edit-global-word-color-${encoded}`}
                            value={entryHex}
                            onChange={(event) => onUpdateWordColor?.(word, event.target.value)}
                            style={{ width: 32, height: 24, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                          />
                          <button
                            type="button"
                            className="btn-small"
                            aria-label={`Supprimer la couleur de ${word}`}
                            data-testid={`modal-delete-global-word-color-${encoded}`}
                            onClick={() => onUpdateWordColor?.(word, null)}
                            style={{ padding: "4px 8px", fontSize: 10, color: "var(--red)" }}
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {totalCount > 0 && (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingTop: 4 }}>
                    {confirmClearAll ? (
                      <>
                        <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                          Effacer les {totalCount} couleur{totalCount > 1 ? "s" : ""} ?
                        </span>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-cancel-clear-global-word-colors"
                          onClick={() => setConfirmClearAll(false)}
                          style={{ fontSize: 9.5, padding: "4px 9px" }}
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          className="btn-small"
                          data-testid="modal-confirm-clear-global-word-colors"
                          onClick={() => {
                            onClearAllWordColors?.();
                            setConfirmClearAll(false);
                          }}
                          style={{ fontSize: 9.5, padding: "4px 9px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                        >
                          Confirmer
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn-small"
                        data-testid="modal-clear-global-word-colors"
                        onClick={() => setConfirmClearAll(true)}
                        style={{ fontSize: 9.5, padding: "5px 10px" }}
                      >
                        🗑 Effacer toutes les couleurs
                      </button>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === "groups" && (
            <div
              id="modal-panel-global-groups"
              role="tabpanel"
              aria-labelledby="modal-tab-global-groups"
              style={{ display: "flex", flexDirection: "column", gap: 14 }}
            >
              {/* Create Shared Group */}
              <form
                data-testid="modal-create-group-form"
                onSubmit={handleCreateGroupSubmit}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    NOUVEAU GROUPE COMMUN
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    Disponible sur tous les ayats
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="text"
                    data-testid="modal-create-group-name-input"
                    aria-label="Nom du nouveau groupe commun"
                    value={newGroupName}
                    onChange={(event) => setNewGroupName(event.target.value)}
                    placeholder="Ex: Promesse, Récit, Rappel…"
                    style={{
                      flex: "1 1 180px",
                      minWidth: 0,
                      boxSizing: "border-box",
                      background: "var(--surface)",
                      color: "var(--text)",
                      border: "1px solid var(--border2)",
                      borderRadius: 7,
                      padding: "7px 10px",
                      fontSize: 11.5,
                    }}
                  />
                  <input
                    type="color"
                    data-testid="modal-create-group-color-picker"
                    aria-label="Couleur du nouveau groupe commun"
                    value={activeNewGroupHex}
                    onChange={(event) => setNewGroupColor(event.target.value)}
                    style={{ width: 34, height: 28, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                  />
                  <button
                    type="submit"
                    className="btn-small"
                    data-testid="modal-create-group-submit"
                    disabled={!newGroupName.trim()}
                    style={{
                      padding: "7px 12px",
                      fontSize: 10.5,
                      fontWeight: 700,
                      borderColor: activeNewGroupHex,
                      color: activeNewGroupHex,
                      background: `${activeNewGroupHex}1c`,
                      opacity: newGroupName.trim() ? 1 : 0.5,
                    }}
                  >
                    ＋ Créer
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  {GLOBAL_WORD_COLOR_PRESETS.map((swatch) => {
                    const isSelected = activeNewGroupHex.toLowerCase() === swatch.toLowerCase();
                    return (
                      <button
                        key={swatch}
                        type="button"
                        aria-label={`Choisir la couleur de groupe ${swatch}`}
                        data-testid={`modal-create-group-swatch-${swatch.replace("#", "")}`}
                        onClick={() => setNewGroupColor(swatch)}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          border: isSelected ? "2px solid #fff" : "1px solid rgba(255,255,255,0.22)",
                          background: swatch,
                          boxShadow: isSelected ? `0 0 0 2px ${swatch}88` : "none",
                          cursor: "pointer",
                          padding: 0,
                        }}
                      />
                    );
                  })}
                </div>
              </form>

              {groupFeedback && (
                <div
                  role="status"
                  data-testid="modal-group-feedback"
                  style={{
                    fontSize: 10.5,
                    padding: "7px 10px",
                    borderRadius: 8,
                    border: "1px solid rgba(111, 207, 154, 0.45)",
                    background: "rgba(111, 207, 154, 0.12)",
                    color: "#6fcf9a",
                  }}
                >
                  ✓ {groupFeedback}
                </div>
              )}

              {/* Existing Shared Groups Manager */}
              <section
                data-testid="modal-global-groups-manager"
                aria-label="Catalogue des groupes communs"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: 12,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--surface2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: 10, letterSpacing: 0.7, color: "var(--gold2)", fontFamily: "'Cinzel', serif" }}>
                    GROUPES COMMUNS ENREGISTRÉS
                  </strong>
                  <span style={{ fontSize: 9.5, color: "var(--text3)" }}>
                    {filteredGroups.length} affiché{filteredGroups.length > 1 ? "s" : ""} / {groupsCount}
                  </span>
                </div>

                <input
                  type="search"
                  data-testid="modal-global-group-search"
                  aria-label="Rechercher un groupe commun"
                  value={groupSearch}
                  onChange={(event) => setGroupSearch(event.target.value)}
                  placeholder="Rechercher un groupe…"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    background: "var(--surface)",
                    color: "var(--text)",
                    border: "1px solid var(--border2)",
                    borderRadius: 7,
                    padding: "7px 10px",
                    fontSize: 11.5,
                  }}
                />

                {filteredGroups.length === 0 ? (
                  <div role="status" style={{ color: "var(--text3)", fontSize: 10.5, padding: "12px 8px", textAlign: "center" }}>
                    {groupsCount > 0
                      ? "Aucun groupe ne correspond à la recherche."
                      : "Aucun groupe commun créé pour le moment."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 260, overflowY: "auto" }}>
                    {filteredGroups.map((group) => {
                      const groupHex = /^#[0-9a-f]{6}$/i.test(group?.color) ? group.color : "#5bc8f5";
                      const isConfirmingDelete = confirmDeleteGroupId === group.id;
                      const inputValue = group.id in groupDraftNames ? groupDraftNames[group.id] : (group.name || "");
                      return (
                        <div
                          key={group.id}
                          data-testid={`modal-global-group-${group.id}`}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                            padding: "8px 10px",
                            borderRadius: 8,
                            background: "var(--surface)",
                            border: `1px solid ${groupHex}66`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <input
                              type="color"
                              data-testid={`modal-edit-group-color-${group.id}`}
                              aria-label={`Modifier la couleur du groupe ${group.name}`}
                              value={groupHex}
                              onChange={(event) => onUpdateGroup?.(group.id, { color: event.target.value })}
                              style={{ width: 30, height: 24, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
                            />
                            <input
                              type="text"
                              data-testid={`modal-edit-group-name-${group.id}`}
                              aria-label={`Renommer le groupe ${group.name}`}
                              value={inputValue}
                              onChange={(event) => handleGroupNameChange(group.id, event.target.value)}
                              onBlur={() => handleGroupNameBlur(group.id)}
                              style={{
                                flex: "1 1 140px",
                                minWidth: 0,
                                boxSizing: "border-box",
                                background: "var(--surface2)",
                                color: groupHex,
                                fontWeight: 600,
                                border: "1px solid var(--border)",
                                borderRadius: 6,
                                padding: "5px 8px",
                                fontSize: 11.5,
                              }}
                            />
                            {hasAyatTarget && onStartGroupSelection && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-assign-group-${group.id}`}
                                onClick={() => onStartGroupSelection(group.id)}
                                style={{
                                  fontSize: 9.5,
                                  padding: "4px 8px",
                                  borderColor: groupHex,
                                  color: groupHex,
                                  background: `${groupHex}1a`,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                ＋ Assigner
                              </button>
                            )}
                            {!isConfirmingDelete && (
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-delete-group-${group.id}`}
                                aria-label={`Supprimer le groupe ${group.name}`}
                                onClick={() => setConfirmDeleteGroupId(group.id)}
                                style={{ padding: "4px 8px", fontSize: 10, color: "var(--red)" }}
                              >
                                🗑
                              </button>
                            )}
                          </div>

                          {isConfirmingDelete && (
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 6, paddingTop: 2 }}>
                              <span style={{ fontSize: 10, color: "var(--red)", marginRight: "auto" }}>
                                Supprimer « {group.name} » de tous les ayats ?
                              </span>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-cancel-delete-group-${group.id}`}
                                onClick={() => setConfirmDeleteGroupId(null)}
                                style={{ fontSize: 9.5, padding: "4px 8px" }}
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                className="btn-small"
                                data-testid={`modal-confirm-delete-group-${group.id}`}
                                onClick={() => {
                                  onDeleteGroup?.(group.id);
                                  setConfirmDeleteGroupId(null);
                                  setGroupFeedback(`Groupe « ${group.name} » supprimé.`);
                                }}
                                style={{ fontSize: 9.5, padding: "4px 8px", borderColor: "var(--red)", color: "var(--red)", fontWeight: 700 }}
                              >
                                Confirmer
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

