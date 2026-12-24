import React, { useState, useRef, useEffect, useMemo } from "react";
import { CreatePartFromAudio } from "../audio/CreatePartFromAudio.jsx";
import { PartItem } from "../audio/PartItem.jsx";
import { PartAudioPlayer } from "../audio/PartAudioPlayer.jsx";
import { RecitationChecker } from "./RecitationChecker.jsx";
import { TranslationDebugModal } from "../debug/TranslationDebugModal.jsx";
import { arabicRoot } from "../../utils/arabicUtils.js";
import { segmentAyatTranslation } from "../../utils/translationUtils.js";
import { safeGetItem, safeSetItem } from "../../utils/safeStorage.js";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

const GroupColorPicker = React.memo(function GroupColorPicker({ groupId, groupName, value, onSave }) {
  const persistedColor = value || "#5bc8f5";
  const [draftColor, setDraftColor] = useState(persistedColor);
  useEffect(() => setDraftColor(persistedColor), [persistedColor]);
  const hasPendingChange = draftColor.toLowerCase() !== persistedColor.toLowerCase();

  return (
    <>
      <label style={{ fontSize:8, color:"var(--text3)" }}>
        Couleur
        <input data-testid={"part-group-color-input-" + groupId}
          aria-label={"Couleur du bloc " + (groupName || groupId)}
          type="color" value={draftColor}
          onInput={event => setDraftColor(event.currentTarget.value)}
          onChange={event => setDraftColor(event.currentTarget.value)} />
      </label>
      {hasPendingChange && <>
        <button type="button" className="btn-small"
          data-testid={"save-part-group-color-" + groupId}
          aria-label={"Enregistrer la couleur du bloc " + (groupName || groupId)}
          onClick={() => onSave(groupId, draftColor)}>✓</button>
        <button type="button" className="btn-small"
          aria-label={"Annuler la couleur du bloc " + (groupName || groupId)}
          onClick={() => setDraftColor(persistedColor)}>✕</button>
      </>}
    </>
  );
});

export function ApprentissageMode({ ayat, surahNum, ld, setLData, timestamps, audioUrl, isSelectingThisAyat, partSelectStep, onStartPartCreate, onStartPartGroupSelection, clickMode, setClickMode, translationLang, ayatTranslation, wbwWords, globalPartGroups, globalWordColors, selectedGlobalWordColor, onSelectedGlobalWordColorChange, onUpdateGlobalWordColor, onClearGlobalWordColors, onCreateGlobalPartGroup, onUpdateGlobalPartGroup, onDeleteGlobalPartGroup }) {
  const words  = ayat.text ? ayat.text.split(" ").filter(Boolean) : [];
  const update = fn => setLData(surahNum, ayat.numberInSurah, fn);
  const allWordsLearned = words.length > 0 && words.every((_, i) => ld.wordsLearned?.[i]);
  const allPartsLearned = ld.parts?.length > 0 && ld.parts.every(p => p.learned);
  useEffect(() => { if ((allWordsLearned || allPartsLearned) && !ld.learned) update(d => ({ ...d, learned: true })); }, [allWordsLearned, allPartsLearned]);

  const [showCreateAudio, setShowCreateAudio] = useState(false);
  const [partsOpen, setPartsOpen] = useState(false);
  const [annotationsOpen, setAnnotationsOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(true);
  const [unknownWordsOpen, setUnknownWordsOpen] = useState(true);
  const [mainAyatOpen, setMainAyatOpen] = useState(true);
  const [openPartGroups, setOpenPartGroups] = useState({});
  const togglePartGroup = groupId => setOpenPartGroups(current => ({
    ...current,
    [groupId]: current[groupId] === false,
  }));
  const [showDebugModal, setShowDebugModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [globalWordColorsMenuOpen, setGlobalWordColorsMenuOpen] = useState(false);
  const [globalWordColorSearch, setGlobalWordColorSearch] = useState("");
  const managedGlobalWordColors = useMemo(() => Object.entries(globalWordColors || {})
    .filter(([word]) => word.toLocaleLowerCase().includes(globalWordColorSearch.trim().toLocaleLowerCase()))
    .sort(([a], [b]) => a.localeCompare(b, "ar")), [globalWordColors, globalWordColorSearch]);

  const [editingPartGroupId, setEditingPartGroupId] = useState(null);
  const [editPartGroupName, setEditPartGroupName] = useState("");
  const startPartGroupRename = group => {
    setEditingPartGroupId(group.id);
    setEditPartGroupName(group.name || "");
  };
  const cancelPartGroupRename = () => {
    setEditingPartGroupId(null);
    setEditPartGroupName("");
  };
  const savePartGroupName = groupId => {
    const name = editPartGroupName.trim();
    if (!name) return;
    update(d => ({
      ...d,
      partGroups: (d.partGroups || []).map(group => group.id === groupId ? { ...group, name } : group),
    }));
    onUpdateGlobalPartGroup?.(groupId, { name });
    cancelPartGroupRename();
  };

  const partGroups = useMemo(() => {
    const groupsById = new Map();
    [...(Array.isArray(ld.partGroups) ? ld.partGroups : []), ...(Array.isArray(globalPartGroups) ? globalPartGroups : [])].forEach(group => groupsById.set(group.id, group));
    return [...groupsById.values()];
  }, [ld.partGroups, globalPartGroups]);

  const allGroupsExpanded = partGroups.every(group => openPartGroups[group.id] !== false);
  const allGroupsCollapsed = partGroups.every(group => openPartGroups[group.id] === false);
  const allSectionsExpanded = partsOpen && annotationsOpen && highlightOpen && unknownWordsOpen && mainAyatOpen && allGroupsExpanded;
  const allSectionsCollapsed = !partsOpen && !annotationsOpen && !highlightOpen && !unknownWordsOpen && !mainAyatOpen && allGroupsCollapsed;
  const expandAllSections = () => {
    setPartsOpen(true);
    setAnnotationsOpen(true);
    setHighlightOpen(true);
    setUnknownWordsOpen(true);
    setMainAyatOpen(true);
    setOpenPartGroups({});
  };
  const collapseAllSections = () => {
    setPartsOpen(false);
    setAnnotationsOpen(false);
    setHighlightOpen(false);
    setUnknownWordsOpen(false);
    setMainAyatOpen(false);
    setOpenPartGroups(Object.fromEntries(partGroups.map(group => [group.id, false])));
    if (clickMode) setClickMode?.(null);
  };
  const createPartGroup = () => {
    const id = "group-" + Date.now();
    const name = newGroupName.trim() || `Bloc ${partGroups.length + 1}`;
    if (onCreateGlobalPartGroup) onCreateGlobalPartGroup(name);
    else update(d => ({ ...d, partGroups: [...(d.partGroups || []), { id, name, color: "#5bc8f5" }] }));
    setNewGroupName("");
    setPartsOpen(true);
    return id;
  };
  const startPartInGroup = groupId => {
    setPartsOpen(true);
    onStartPartGroupSelection?.(groupId);
  };
  const setGroupColor = (groupId, color) => {
    if (onUpdateGlobalPartGroup) onUpdateGlobalPartGroup(groupId, { color });
    else update(d => ({ ...d, partGroups: (d.partGroups || []).map(g => g.id === groupId ? { ...g, color } : g) }));
  };
  const deletePartGroup = groupId => {
    update(d => ({ ...d, partGroups: (d.partGroups || []).filter(g => g.id !== groupId), parts: (d.parts || []).map(p => p.groupId === groupId ? { ...p, groupId: null } : p) }));
    if (onDeleteGlobalPartGroup) onDeleteGlobalPartGroup(groupId);
    else update(d => ({ ...d, partGroups: (d.partGroups || []).filter(g => g.id !== groupId) }));
  };

  // Mode d'enchaînement audio des parties ("none" | "prev" | "all")
  const [chainMode, setChainMode] = useState(() => safeGetItem("quran_part_chain_mode", "none"));
  const handleSetChainMode = (mode) => {
    setChainMode(mode);
    safeSetItem("quran_part_chain_mode", mode);
  };

  // Workflow complet pour l'ayat principale (Écouter, Mémoriser, Réciter)
  const [mainLearningStep, setMainLearningStep] = useState(0); // 0=idle 1=écoute(audio+texte) 2=mémo(audio sans texte) 3=récit
  const fullAyatPart = useMemo(() => ({
    id: `full-${ayat.numberInSurah}`,
    text: ayat.text,
    wordIndices: words.map((_, i) => i),
    learned: !!ld.learned,
    recitAttempts: ld.recitAttempts || [],
  }), [ayat.text, ayat.numberInSurah, words, ld.learned, ld.recitAttempts]);

  const STEPS = [
    { label: '① ÉCOUTER',   color: '#5bc8f5', bg: 'rgba(91,200,245,.12)' },
    { label: '② MÉMORISER', color: '#ffd166', bg: 'rgba(255,209,102,.12)' },
    { label: '③ RÉCITER',   color: '#c878ff', bg: 'rgba(200,120,255,.12)' },
    { label: '↺ RESET',     color: 'var(--text3)', bg: 'transparent' },
  ];
  const btnMainStep = mainLearningStep < 3 ? STEPS[mainLearningStep] : STEPS[3];
  const advanceMain = () => setMainLearningStep(s => s >= 3 ? 0 : s + 1);

  const wordsInParts = useMemo(() => {
    const s = new Set();
    (ld.parts || []).forEach(p => p.wordIndices?.forEach(i => s.add(i)));
    return s;
  }, [ld.parts]);

  const nextAvailStart = wordsInParts.size > 0 ? Math.max(...[...wordsInParts]) + 1 : 0;
  const allWordsAssigned = nextAvailStart >= words.length;

  // startMs du prochain découpage = endMs du dernier mot de la dernière partie
  const lastPartEndMs = useMemo(() => {
    if (!timestamps?.words || wordsInParts.size === 0) return null;
    const maxIdx = Math.max(...[...wordsInParts]);
    const w = timestamps.words[maxIdx];
    if (!w) return null;
    return w.chars?.[w.chars.length - 1]?.end ?? null;
  }, [timestamps, wordsInParts]);

  const handleCreateFromAudio = ({ wordIndices, text, startMs, endMs }) => {
    const existingParts = ld.parts || [];
    const newPart = {
      id: Date.now(),
      wordIndices,
      text,
      startMs: startMs != null ? startMs : undefined,
      endMs: endMs != null ? endMs : undefined,
      learned: !!ld.learned,
    };
    const allPartsSimulated = [...existingParts, newPart];
    const autoTrans = ayatTranslation
      ? segmentAyatTranslation(ayatTranslation, wordIndices, words.length, allPartsSimulated, wbwWords, words, translationLang || 'fr')
      : (translationLang === 'en' && wbwWords && wordIndices ? wordIndices.map(i => wbwWords[i]).filter(Boolean).join(" ") : "");

    update(d => ({
      ...d,
      parts: [
        ...(d.parts || []),
        {
          ...newPart,
          translations: translationLang && autoTrans ? { [translationLang]: autoTrans } : {},
        }
      ]
    }));
  };

  return (
    <div className="learn-section">
      <div className="learning-section-toolbar" data-testid="learning-section-toolbar" role="group" aria-label="Commandes d'affichage des sections"
        style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, flexWrap:"wrap", padding:"8px 10px", border:"1px solid var(--border)", borderRadius:8, background:"var(--surface2)" }}>
        <div className="learning-section-toolbar-summary" style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <span className="learning-section-toolbar-title" style={{ fontSize:9, letterSpacing:2, color:"var(--text2)", fontFamily:"'Cinzel',serif", fontWeight:700 }}>AFFICHAGE</span>
          <span className="learning-section-toolbar-details" data-testid="learning-section-toolbar-details" style={{ fontSize:9, color:"var(--text3)" }}>
            {partGroups.length} bloc{partGroups.length > 1 ? "s" : ""} · {(ld.parts || []).length} partie{(ld.parts || []).length > 1 ? "s" : ""}
          </span>
        </div>
        <div className="learning-section-toolbar-actions" style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
          <button
            type="button"
            className="btn-small"
            data-testid="expand-all-learning-sections"
            aria-label="Déplier toutes les sections d'apprentissage"
            title="Afficher toutes les sections, sous-sections et groupes"
            disabled={allSectionsExpanded}
            onClick={expandAllSections}
          >＋ TOUT DÉPLIER</button>
          <button
            type="button"
            className="btn-small"
            data-testid="collapse-all-learning-sections"
            aria-label="Replier toutes les sections d'apprentissage"
            title="Masquer toutes les sections, sous-sections et groupes"
            disabled={allSectionsCollapsed}
            onClick={collapseAllSections}
          >－ TOUT REPLIER</button>
        </div>
      </div>

      {/* MODAL DE DEBUG TRADUCTION */}
      {showDebugModal && (
        <TranslationDebugModal
          isOpen={showDebugModal}
          onClose={() => setShowDebugModal(false)}
          ayat={ayat}
          surahNum={surahNum}
          parts={ld.parts || []}
          translationLang={translationLang}
          ayatTranslation={ayatTranslation}
          wbwWords={wbwWords}
        />
      )}

      <div style={{ border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
        {/* Collapsible header */}
        <EditableUiSlot elementId="studyModeInnerHeaders" inline={false} showPlaceholder={false}>
          <button type="button" data-testid="toggle-parts"
            aria-expanded={partsOpen}
            aria-controls={`study-parts-${ayat.numberInSurah}`}
            onClick={() => setPartsOpen(v => !v)} style={{
            width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between",
            padding:"8px 12px", background:"var(--surface2)", border:"none", cursor:"pointer",
            fontFamily:"'Cinzel',serif"
          }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontSize:9, letterSpacing:2, color:"var(--text3)" }}>PARTIES & GROUPES</span>
              <span className="learning-section-summary-chip" style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 7px", border:"1px solid var(--border)", borderRadius:999, background:"var(--surface3)", color:"var(--text3)", fontSize:8, letterSpacing:.4, whiteSpace:"nowrap" }}>
                {partGroups.length} bloc{partGroups.length > 1 ? "s" : ""} · {(ld.parts || []).length} partie{(ld.parts || []).length > 1 ? "s" : ""}
              </span>
              {ld.parts?.length > 0 && (
                <span style={{ fontSize:8, padding:"2px 8px", borderRadius:10,
                  background: allPartsLearned ? "rgba(76,175,129,.15)" : "rgba(201,168,76,.1)",
                  color: allPartsLearned ? "var(--green)" : "var(--gold2)",
                  border:"1px solid " + (allPartsLearned ? "var(--green)" : "var(--gold)") }}>
                  {ld.parts.filter(p=>p.learned).length}/{ld.parts.length}
                </span>
              )}
            </div>
            <span className="learning-section-chevron" aria-hidden="true">{partsOpen ? "▾" : "▸"}</span>
          </button>
        </EditableUiSlot>

        {partsOpen && (
          <div id={`study-parts-${ayat.numberInSurah}`} data-testid="parts-content" style={{ padding:"12px", display:"flex", flexDirection:"column", gap:8 }}>
            {/* Buttons row */}
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              {!isSelectingThisAyat && !allWordsAssigned && (
                <button className="btn-small" onClick={onStartPartCreate}>
                  ✂ DÉCOUPER PAR MOTS
                </button>
              )}
              {audioUrl && (
                <button className="btn-small"
                  style={showCreateAudio ? { borderColor:"var(--gold)", color:"var(--gold2)" } : {}}
                  onClick={() => setShowCreateAudio(v => !v)}>
                  🎵 CRÉER VIA AUDIO
                </button>
              )}
              {ld.parts?.length > 0 && (
                <button className="btn-small" style={{ marginLeft: "auto" }} onClick={() => update(d => ({ ...d, parts: [], wordsLearned: {} }))}>
                  ↺ VIDER LES PARTIES
                </button>
              )}
              <div style={{ display:"flex", gap:6, width:"100%", flexWrap:"wrap", alignItems:"center" }}>
                <label style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:8, color:"var(--text3)" }}>
                  Couleur globale des mots
                  <input aria-label="Couleur globale des mots" data-testid="global-word-color" type="color" value={selectedGlobalWordColor || "#ffd166"} onChange={event => onSelectedGlobalWordColorChange?.(event.target.value)} />
                </label>
                <button type="button" className="btn-small" data-testid="toggle-global-word-colors-manager" aria-expanded={globalWordColorsMenuOpen} onClick={() => setGlobalWordColorsMenuOpen(value => !value)}>
                  ⚙ GÉRER LES COULEURS ({Object.keys(globalWordColors || {}).length})
                </button>
                {globalWordColorsMenuOpen && (
                  <section data-testid="global-word-colors-manager" aria-label="Gestion des couleurs globales des mots"
                    style={{ width:"100%", display:"flex", flexDirection:"column", gap:8, padding:10, border:"1px solid var(--border2)", borderRadius:9, background:"var(--surface2)" }}>
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexWrap:"wrap" }}>
                      <strong style={{ color:"var(--gold2)", fontSize:10 }}>COULEURS GLOBALES ENREGISTRÉES</strong>
                      <span style={{ color:"var(--text3)", fontSize:9 }}>{managedGlobalWordColors.length} mot(s) affiché(s) / {Object.keys(globalWordColors || {}).length}</span>
                    </div>
                    <input type="search" aria-label="Rechercher un mot coloré" data-testid="global-word-color-search"
                      value={globalWordColorSearch} onChange={event => setGlobalWordColorSearch(event.target.value)}
                      placeholder="Rechercher un mot arabe…" style={{ width:"100%", boxSizing:"border-box", background:"var(--surface)", color:"var(--text)", border:"1px solid var(--border2)", borderRadius:6, padding:"7px 9px", fontSize:11 }} />
                    {managedGlobalWordColors.length === 0 ? (
                      <div role="status" style={{ color:"var(--text3)", fontSize:10, padding:8, textAlign:"center" }}>
                        {Object.keys(globalWordColors || {}).length ? "Aucun mot ne correspond à la recherche." : "Aucune couleur globale enregistrée."}
                      </div>
                    ) : (
                      <div style={{ display:"flex", flexDirection:"column", gap:5, maxHeight:240, overflowY:"auto" }}>
                        {managedGlobalWordColors.map(([word, color]) => (
                          <div key={word} data-testid={"managed-global-word-color-" + encodeURIComponent(word)}
                            style={{ display:"flex", alignItems:"center", gap:8, padding:"5px 7px", borderRadius:6, background:"var(--surface)", border:"1px solid var(--border)" }}>
                            <span lang="ar" dir="rtl" style={{ flex:1, minWidth:0, color:"var(--text)", fontSize:17, textAlign:"right" }}>{word}</span>
                            <input type="color" aria-label={"Modifier la couleur de " + word} data-testid={"edit-global-word-color-" + encodeURIComponent(word)}
                              value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#ffd166"}
                              onChange={event => onUpdateGlobalWordColor?.(word, event.target.value)} />
                            <button type="button" className="btn-small" aria-label={"Supprimer la couleur de " + word}
                              data-testid={"delete-global-word-color-" + encodeURIComponent(word)}
                              onClick={() => onUpdateGlobalWordColor?.(word, null)}>✕</button>
                          </div>
                        ))}
                      </div>
                    )}
                    {Object.keys(globalWordColors || {}).length > 0 && (
                      <button type="button" className="btn-small" data-testid="clear-global-word-colors"
                        onClick={() => { if (window.confirm("Supprimer toutes les couleurs globales des mots ?")) onClearGlobalWordColors?.(); }}>
                        🗑 EFFACER TOUTES LES COULEURS
                      </button>
                    )}
                  </section>
                )}
                <button type="button" className="btn-small" data-testid="toggle-global-word-color-mode" aria-pressed={clickMode === "wordColor"} onClick={() => setClickMode?.(clickMode === "wordColor" ? null : "wordColor")}>
                  {clickMode === "wordColor" ? "✓ CLIQUEZ SUR LES MOTS (ACTIF)" : "🎨 COLORER LES MOTS PARTOUT"}
                </button>
                <input aria-label="Nom du bloc" value={newGroupName} onChange={e => setNewGroupName(e.target.value)}
                  placeholder="Nom du nouveau bloc…" style={{ flex:"1 1 130px", minWidth:0, background:"var(--surface2)", color:"var(--text)", border:"1px solid var(--border2)", borderRadius:6, padding:"6px 8px", fontSize:10 }} />
                <button type="button" className="btn-small" onClick={createPartGroup}>
                  ＋ CRÉER UN BLOC
                </button>
              </div>
            </div>

            {isSelectingThisAyat && (
              <div style={{ fontSize: 9, letterSpacing: 1.5, color: partSelectStep === 'start' ? "var(--gold2)" : "var(--teal2)", fontFamily: "'Cinzel',serif", padding: "4px 0" }}>
                {partSelectStep === 'start' ? "① Cliquez le premier mot sur l'ayat ↑" : "② Cliquez le dernier mot sur l'ayat ↑"}
              </div>
            )}
            {allWordsAssigned && ld.parts?.length > 0 && (
              <div style={{ fontSize: 9, color: "var(--green)", letterSpacing: 1 }}>✓ Tous les mots sont découpés</div>
            )}

            {showCreateAudio && (
              <CreatePartFromAudio
                ayat={ayat}
                timestamps={timestamps}
                audioUrl={audioUrl}
                existingWordIndices={wordsInParts}
                initialSeekMs={lastPartEndMs}
                onCreatePart={handleCreateFromAudio}
              />
            )}

            {/* Barre d'enchaînement audio des parties */}
            <EditableUiSlot elementId="studyChainBar" condition={ld.parts?.length > 1} inline={false}>
              <div className="part-global-chain-bar">
                <div className="part-global-chain-title">
                  ⚡ ENCHAÎNEMENT AUDIO :
                </div>
                <div className="part-global-chain-btns">
                  <button
                    type="button"
                    className={`part-chain-btn ${chainMode === "none" ? "active-none" : ""}`}
                    onClick={() => handleSetChainMode("none")}
                    title="Lire chaque partie seule sans pré-écoute"
                  >
                    SEULE
                  </button>
                  <button
                    type="button"
                    className={`part-chain-btn ${chainMode === "prev" ? "active-prev" : ""}`}
                    onClick={() => handleSetChainMode(chainMode === "prev" ? "none" : "prev")}
                    title="Jouer la partie précédente avant de jouer chaque partie"
                  >
                    ⏮ {chainMode === "prev" ? "✓ + PRÉC." : "+ PRÉC."}
                  </button>
                  <button
                    type="button"
                    className={`part-chain-btn ${chainMode === "all" ? "active-all" : ""}`}
                    onClick={() => handleSetChainMode(chainMode === "all" ? "none" : "all")}
                    title="Jouer toutes les parties précédentes avant de jouer chaque partie"
                  >
                    ⏮ {chainMode === "all" ? "✓ + TOUTES" : "+ TOUTES"}
                  </button>
                </div>
              </div>
            </EditableUiSlot>

            {(ld.parts || []).filter(part => !part.groupId || !partGroups.some(g => g.id === part.groupId)).map(part => {
              const pi = (ld.parts || []).findIndex(p => p.id === part.id);
              return <PartItem key={part.id} part={part} pi={pi} allParts={ld.parts || []} words={words}
                timestamps={timestamps} audioUrl={audioUrl} update={update} translationLang={translationLang}
                ayatTranslation={ayatTranslation} wbwWords={wbwWords} onOpenDebug={() => setShowDebugModal(true)}
                chainMode={chainMode} onSetChainMode={handleSetChainMode} groups={partGroups} />;
            })}
            {ld.parts?.length === 0 && !isSelectingThisAyat && !showCreateAudio && (
              <div style={{ fontSize: 9, color: "var(--text3)", letterSpacing: 1 }}>
                Aucune partie — utilisez ✂ DÉCOUPER PAR MOTS ou 🎵 CRÉER VIA AUDIO
              </div>
            )}
          </div>
        )}
      </div>

      {/* ANNOTATIONS : MOTS À SURLIGNER & MOTS INCONNUS (Collapsible) */}
      <div style={{ border:"1px solid var(--border)", borderRadius:8, overflow:"hidden" }}>
        <button
          type="button"
          data-testid="toggle-annotations"
          aria-expanded={annotationsOpen || !!clickMode}
          aria-controls={`study-annotations-${ayat.numberInSurah}`}
          onClick={() => {
            const wasOpen = annotationsOpen || !!clickMode;
            if (clickMode) setClickMode?.(null);
            setAnnotationsOpen(!wasOpen);
          }}
          style={{
            width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between",
            padding:"8px 12px", background:"var(--surface2)", border:"none", cursor:"pointer",
            fontFamily:"'Cinzel',serif"
          }}
        >
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:9, letterSpacing:2, color:"var(--text3)" }}>ANNOTATIONS & MOTS CIBLÉS</span>
            {(ld?.highlight?.trim() || (ld?.unknownWords || []).length > 0) && (
              <span style={{ fontSize:8, color:"var(--gold2)" }}>
                {[
                  ld?.highlight?.trim() ? "Surlignés" : null,
                  (ld?.unknownWords || []).length > 0 ? `${(ld.unknownWords || []).length} inconnu(s)` : null,
                ].filter(Boolean).join(" · ")}
              </span>
            )}
          </div>
          <span className="learning-section-chevron" aria-hidden="true">{annotationsOpen || clickMode ? "▾" : "▸"}</span>
        </button>

        {(annotationsOpen || clickMode) && (
          <div id={`study-annotations-${ayat.numberInSurah}`} data-testid="annotations-content">
            {/* MOTS À SURLIGNER */}
            <div style={{display:'flex',flexDirection:'column',gap:8,padding:'12px 14px',borderTop:'1px solid var(--border)'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <button type="button" data-testid="toggle-highlight-annotations"
                  aria-expanded={highlightOpen || clickMode === "highlight"}
                  aria-controls={`study-highlight-annotations-${ayat.numberInSurah}`}
                  onClick={() => {
                    const wasOpen = highlightOpen || clickMode === "highlight";
                    if (clickMode === "highlight") setClickMode?.(null);
                    setHighlightOpen(!wasOpen);
                  }}
                  style={{ fontSize:9, letterSpacing:2, color:"var(--text3)", background:"transparent", border:0, padding:0, cursor:"pointer", fontFamily:"'Cinzel',serif" }}
                >MOTS À SURLIGNER <span aria-hidden="true">{highlightOpen || clickMode === "highlight" ? "▾" : "▸"}</span></button>
                <div style={{display:'flex',gap:6}}>
                  <button onClick={()=>setClickMode?.(clickMode==='highlight'?null:'highlight')} style={{
                    fontSize:8,letterSpacing:1,padding:'3px 10px',fontFamily:"'Cinzel',serif",cursor:'pointer',borderRadius:6,
                    background:clickMode==='highlight'?'rgba(255,209,102,.15)':'transparent',
                    border:`1px solid ${clickMode==='highlight'?'var(--gold)':'var(--border2)'}`,
                    color:clickMode==='highlight'?'var(--gold2)':'var(--text3)',
                  }}>{clickMode==='highlight' ? '✕ DÉSACTIVER' : "✏ CLIQUER SUR L'AYAT"}</button>
                  {ld?.highlight?.trim() && (
                    <button onClick={()=>setLData(surahNum,ayat.numberInSurah,d=>({...d,highlight:''}))} style={{
                      fontSize:8,letterSpacing:1,padding:'3px 8px',fontFamily:"'Cinzel',serif",cursor:'pointer',borderRadius:6,
                      background:'transparent',border:'1px solid var(--border2)',color:'var(--text3)',
                    }}>✕</button>
                  )}
                </div>
              </div>
              {(highlightOpen || clickMode === "highlight") && (
                <div id={`study-highlight-annotations-${ayat.numberInSurah}`} data-testid="highlight-annotations-content">
                  {clickMode==='highlight' && (
                    <div style={{fontSize:8,color:'var(--teal2)',letterSpacing:1,padding:'4px 8px',background:'rgba(62,184,160,.08)',borderRadius:6,border:'1px solid var(--teal)'}}>
                      ↑ Cliquez sur les mots dans l'ayat principale ci-dessous
                    </div>
                  )}
                  {ld?.highlight?.trim() ? (
                    <div style={{direction:'rtl',fontFamily:"'Amiri Quran',serif",fontSize:18,color:'#ffd166',letterSpacing:.5,padding:'6px 10px',background:'rgba(255,209,102,.07)',borderRadius:6,border:'1px solid rgba(255,209,102,.2)'}}>
                      {ld.highlight}
                    </div>
                  ) : (
                    <div style={{fontSize:9,color:'var(--text3)',fontStyle:'italic'}}>Aucun mot sélectionné</div>
                  )}
                </div>
              )}
            </div>

            {/* MOTS INCONNUS */}
            <div style={{display:'flex',flexDirection:'column',gap:8,padding:'12px 14px',borderTop:'1px solid var(--border)'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <button type="button" data-testid="toggle-unknown-words"
                  aria-expanded={unknownWordsOpen || clickMode === "unknown"}
                  aria-controls={`study-unknown-words-${ayat.numberInSurah}`}
                  onClick={() => {
                    const wasOpen = unknownWordsOpen || clickMode === "unknown";
                    if (clickMode === "unknown") setClickMode?.(null);
                    setUnknownWordsOpen(!wasOpen);
                  }}
                  style={{ fontSize:9, letterSpacing:2, color:"var(--text3)", background:"transparent", border:0, padding:0, cursor:"pointer", fontFamily:"'Cinzel',serif" }}
                >MOTS INCONNUS <span aria-hidden="true">{unknownWordsOpen || clickMode === "unknown" ? "▾" : "▸"}</span></button>
                <div style={{display:'flex',gap:6,alignItems:'center'}}>
                  <button onClick={()=>setClickMode?.(clickMode==='unknown'?null:'unknown')} style={{
                    fontSize:8,letterSpacing:1,padding:'3px 10px',fontFamily:"'Cinzel',serif",cursor:'pointer',borderRadius:6,
                    background:clickMode==='unknown'?'rgba(255,126,179,.15)':'transparent',
                    border:`1px solid ${clickMode==='unknown'?'#ff7eb3':'var(--border2)'}`,
                    color:clickMode==='unknown'?'#ff7eb3':'var(--text3)',
                  }}>{clickMode==='unknown' ? '✕ DÉSACTIVER' : "✏ CLIQUER SUR L'AYAT"}</button>
                  {(ld?.unknownWords||[]).length > 0 && (
                    <button onClick={()=>setLData(surahNum,ayat.numberInSurah,d=>({...d,unknownWords:[]}))} style={{
                      fontSize:8,letterSpacing:1,padding:'3px 8px',fontFamily:"'Cinzel',serif",cursor:'pointer',borderRadius:6,
                      background:'transparent',border:'1px solid var(--border2)',color:'var(--text3)',
                    }}>✕</button>
                  )}
                </div>
              </div>
              {(unknownWordsOpen || clickMode === "unknown") && (
                <div id={`study-unknown-words-${ayat.numberInSurah}`} data-testid="unknown-words-content">
                  {clickMode==='unknown' && (
                    <div style={{fontSize:8,color:'#ff7eb3',letterSpacing:1,padding:'4px 8px',background:'rgba(255,126,179,.08)',borderRadius:6,border:'1px solid rgba(255,126,179,.3)'}}>
                      ↑ Cliquez sur les mots inconnus dans l'ayat principale ci-dessous
                    </div>
                  )}
                  {(() => {
                const ayatWords2 = ayat.text ? ayat.text.split(' ').filter(Boolean) : [];
                const unkSet = new Set(ld?.unknownWords || []);
                if (unkSet.size === 0) return <div style={{fontSize:9,color:'var(--text3)',fontStyle:'italic'}}>Aucun mot inconnu marqué</div>;
                const unkNorms = new Set([...unkSet].map(i => arabicRoot(ayatWords2[i] || '')).filter(Boolean));
                const autoSet = new Set();
                ayatWords2.forEach((w, i) => { if (!unkSet.has(i) && unkNorms.has(arabicRoot(w))) autoSet.add(i); });
                return (
                  <div style={{display:'flex',flexDirection:'column',gap:8}}>
                    <div style={{direction:'rtl',fontFamily:"'Amiri Quran',serif",fontSize:18,lineHeight:1.8}}>
                      {ayatWords2.map((w, i) => {
                        const manual = unkSet.has(i);
                        const auto   = !manual && autoSet.has(i);
                        if (!manual && !auto) return null;
                        return (
                          <span key={i} style={{display:'inline-block',margin:'2px 4px',padding:'2px 6px',borderRadius:5,
                            background: auto ? 'rgba(255,126,179,.07)' : 'rgba(255,126,179,.15)',
                            border: `1px solid ${auto ? 'rgba(255,126,179,.25)' : 'rgba(255,126,179,.4)'}`,
                            color:'#ff7eb3', opacity: auto ? 0.7 : 1,
                            textDecoration:'underline dotted #ff7eb3',
                            position:'relative',
                          }}>
                            {w}
                            {auto && <span style={{position:'absolute',top:-6,right:2,fontSize:6,letterSpacing:.5,color:'rgba(255,126,179,.6)',fontFamily:"'Cinzel',serif"}}>AUTO</span>}
                          </span>
                        );
                      })}
                    </div>
                    {autoSet.size > 0 && (
                      <div style={{fontSize:8,color:'rgba(255,126,179,.6)',letterSpacing:1,fontFamily:"'Cinzel',serif"}}>
                        +{autoSet.size} AUTRE{autoSet.size>1?'S':''} OCCURRENCE{autoSet.size>1?'S':''} DÉTECTÉE{autoSet.size>1?'S':''}
                      </div>
                    )}
                  </div>
                );
                  })()}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Workflow Ayat Principale (Écouter, Mémoriser, Réciter) ── */}
      <div style={{ border:"1px solid var(--border)", borderRadius:8, overflow:"hidden", background:"var(--surface)", marginBottom:10 }}>
        <EditableUiSlot elementId="studyModeInnerHeaders" inline={false}>
          <div style={{
            display:"flex", alignItems:"center", justifyContent:"space-between",
            padding:"8px 12px", background:"var(--surface2)", borderBottom:"1px solid var(--border)",
            flexWrap:"wrap", gap:6
          }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <button type="button" data-testid="toggle-main-ayat"
                aria-expanded={mainAyatOpen}
                aria-controls={`study-main-ayat-${ayat.numberInSurah}`}
                onClick={() => setMainAyatOpen(value => !value)}
                style={{ display:"flex", alignItems:"center", gap:6, fontSize:9, letterSpacing:2, color:"var(--gold2)", fontFamily:"'Cinzel',serif", fontWeight:700, background:"transparent", border:0, padding:0, cursor:"pointer" }}
              >
                AYAT PRINCIPALE · {words.length} MOTS
                <span aria-hidden="true">{mainAyatOpen ? "▾" : "▸"}</span>
              </button>
              {(ld.readCount || 0) > 0 && (
                <span style={{ fontSize:8, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
                  · {ld.readCount} LECT.
                </span>
              )}
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
              <button onClick={advanceMain} style={{
                fontSize:8, letterSpacing:1, padding:'3px 10px', borderRadius:6, cursor:'pointer',
                fontFamily:"'Cinzel',serif", transition:'all .2s',
                background: btnMainStep.bg, border:`1px solid ${btnMainStep.color}`, color: btnMainStep.color,
              }}>{btnMainStep.label}</button>
              <button className={`btn-small${ld.learned ? " done" : ""}`}
                onClick={() => update(d => {
                  const newLearned = !d.learned;
                  return {
                    ...d,
                    learned: newLearned,
                    parts: newLearned ? (d.parts || []).map(p => ({ ...p, learned: true })) : d.parts,
                  };
                })}>
                {ld.learned ? "✓ APPRIS" : "APPRIS"}
              </button>
            </div>
          </div>
        </EditableUiSlot>

        {mainAyatOpen && (
        <div id={`study-main-ayat-${ayat.numberInSurah}`} data-testid="main-ayat-content">
        {/* Progress bar steps 1-3 */}
        {mainLearningStep > 0 && (
          <div style={{ display:'flex', gap:4, padding:'6px 12px 0' }}>
            {STEPS.slice(0,3).map((s,i) => (
              <div key={i} style={{ flex:1, height:3, borderRadius:2, transition:'background .3s',
                background: i < mainLearningStep ? s.color : 'rgba(255,255,255,.08)' }} />
            ))}
          </div>
        )}

        {/* Audio player & text synchronisé de l'ayat principale */}
        {mainLearningStep < 3 && (
          <div style={{ padding: mainLearningStep === 0 ? "8px 12px 10px" : "6px 12px 8px" }}>
            <PartAudioPlayer
              key={`main-step-${mainLearningStep}`}
              part={fullAyatPart}
              words={words}
              timestamps={timestamps}
              audioUrl={audioUrl}
              autoPlay={mainLearningStep > 0}
              hideText={mainLearningStep === 2}
            />
          </div>
        )}

        {/* Step 2: Texte masqué pour mémorisation */}
        {mainLearningStep === 2 && (
          <div style={{ margin:'0 12px 8px', padding:'8px', borderRadius:6,
            background:'rgba(255,209,102,.04)', border:'1px dashed rgba(255,209,102,.2)',
            textAlign:'center', fontSize:8, letterSpacing:2, color:'rgba(255,209,102,.4)',
            fontFamily:"'Cinzel',serif" }}>
            TEXTE MASQUÉ — RÉCITEZ DE MÉMOIRE
          </div>
        )}

        {/* Step 3: Vérificateur de récitation pour l'ayat principale */}
        {mainLearningStep === 3 && (
          <div style={{ padding:"4px 12px 12px" }}>
            <RecitationChecker ayat={ayat} attempts={ld.recitAttempts||[]} saveScore={s => update(d => ({
              ...d,
              recitAttempts: [...(d.recitAttempts||[]).slice(-49), s],
              ...(s.score === 100 ? { learned: true } : {})
            }))} />
          </div>
        )}

        {/* Traduction de l'ayat principale quand activée */}
        {ayatTranslation && (
          <div style={{
            margin: '0 12px 10px',
            padding: '6px 10px',
            borderRadius: 6,
            background: 'rgba(91,200,245,.06)',
            border: '1px solid rgba(91,200,245,.2)',
            fontSize: 10.5,
            color: 'rgba(91,200,245,.9)',
            fontStyle: 'italic',
            lineHeight: 1.55,
            direction: translationLang === 'ur' ? 'rtl' : 'ltr',
          }}>
            <span style={{
              fontSize: 8,
              fontFamily: "'Cinzel',serif",
              letterSpacing: 1,
              color: '#5bc8f5',
              display: 'inline-block',
              marginRight: 6,
              fontStyle: 'normal',
              fontWeight: 700,
            }}>
              🌐 TRADUCTION {translationLang ? `(${translationLang.toUpperCase()})` : ''} :
            </span>
            {ayatTranslation}
          </div>
        )}
            {partGroups.length > 0 && (
              <div className="ayat-part-groups" style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:10 }}>
                {partGroups.map(group => {
                  const groupedParts = (ld.parts || []).filter(part => part.groupId === group.id);
                  const groupOpen = openPartGroups[group.id] !== false;
                  return (
                    <section key={group.id} data-testid={"part-group-" + group.id} style={{
                      border:"1px solid " + (group.color || "#5bc8f5"), borderRadius:9, overflow:"hidden",
                      background:(group.color || "#5bc8f5") + "12", padding:8, display:"flex", flexDirection:"column", gap:8
                    }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
{editingPartGroupId === group.id ? (
                          <div style={{ display:"flex", alignItems:"center", gap:5, flex:"1 1 190px", minWidth:0 }}>
                            <input
                              type="text"
                              data-testid="edit-part-group-name-input"
                              aria-label="Nom du bloc"
                              value={editPartGroupName}
                              maxLength={60}
                              autoFocus
                              onChange={event => setEditPartGroupName(event.target.value)}
                              onKeyDown={event => {
                                if (event.key === "Enter") savePartGroupName(group.id);
                                if (event.key === "Escape") cancelPartGroupRename();
                              }}
                              style={{ flex:1, minWidth:0, padding:"5px 7px", borderRadius:5, border:"1px solid var(--gold)", background:"var(--surface2)", color:"var(--text)", fontSize:10 }}
                            />
                            <button type="button" className="btn-small" data-testid="save-part-group-name" aria-label="Enregistrer le nom du bloc" onClick={() => savePartGroupName(group.id)}>✓</button>
                            <button type="button" className="btn-small" aria-label="Annuler le renommage du bloc" onClick={cancelPartGroupRename}>✕</button>
                          </div>
                        ) : (
                          <>
                            <button type="button" data-testid={"toggle-part-group-" + group.id}
                              aria-expanded={groupOpen}
                              aria-controls={"study-part-group-content-" + group.id}
                              onClick={() => togglePartGroup(group.id)}
                              style={{ color:group.color || "#5bc8f5", fontSize:10, letterSpacing:1, flex:1, textAlign:"left", background:"transparent", border:0, padding:0, cursor:"pointer", fontWeight:700 }}
                            >▦ {group.name || "Bloc"}
                         <span className="learning-section-chevron" aria-hidden="true">{groupOpen ? "▾" : "▸"}</span>
                       </button>
                       <span className="learning-section-summary-chip" style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 7px", border:"1px solid var(--border)", borderRadius:999, background:"var(--surface3)", color:"var(--text3)", fontSize:8, letterSpacing:.4, whiteSpace:"nowrap" }} data-testid={"part-group-count-" + group.id}>
                         {groupedParts.length} partie{groupedParts.length > 1 ? "s" : ""}
                         {groupedParts.length > 0 ? ` · ${groupedParts.filter(part => part.learned).length}/${groupedParts.length} apprises` : ""}
                       </span>
                            <button type="button" className="btn-small" data-testid="edit-part-group-name"
                              aria-label={"Renommer le bloc " + (group.name || "sans nom")}
                              title="Renommer ce bloc"
                              onClick={() => startPartGroupRename(group)}>✎</button>
                          </>
                        )}
                        <GroupColorPicker groupId={group.id} groupName={group.name} value={group.color} onSave={setGroupColor} />
                        <button type="button" className="btn-small" onClick={() => startPartInGroup(group.id)}>＋ AJOUTER UNE PARTIE</button>
                        <button type="button" className="btn-small" onClick={() => deletePartGroup(group.id)} title="Dissoudre le bloc sans supprimer ses parties">DÉGROUPER</button>
                      </div>
                      {groupOpen && (
                      <div id={"study-part-group-content-" + group.id} data-testid={"part-group-content-" + group.id}>
                      {groupedParts.map(part => {
                        const pi = (ld.parts || []).findIndex(p => p.id === part.id);
                        return <PartItem key={part.id} part={part} pi={pi} allParts={ld.parts || []} words={words}
                          timestamps={timestamps} audioUrl={audioUrl} update={update} translationLang={translationLang}
                          ayatTranslation={ayatTranslation} wbwWords={wbwWords} onOpenDebug={() => setShowDebugModal(true)}
                          chainMode={chainMode} onSetChainMode={handleSetChainMode} groups={partGroups} />;
                      })}
                      {!groupedParts.length && <div style={{ fontSize:9, color:"var(--text3)" }}>Bloc vide — ajoutez directement une partie à cet ayat.</div>}
                      </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
        </div>
        )}
      </div>



    </div>
  );
}
