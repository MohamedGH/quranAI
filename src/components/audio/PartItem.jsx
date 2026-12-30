import { RecitationChecker } from "../modes/RecitationChecker.jsx";
import React, { useState, useMemo } from "react";
import { PartAudioPlayer } from "./PartAudioPlayer.jsx";
import { getPartTranslation } from "../../utils/translationUtils.js";
import { applyPartTemplate, clearPartTemplate, resolveEffectivePartColor } from "../../utils/partGroupSelection.js";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";
import { TOMBSTONE_SCOPES, recordLocalTombstone } from "../../utils/syncTombstones.js";

export function PartItem({
  part,
  surahNum,
  ayatNum,
  pi,
  allParts,
  words,
  timestamps,
  audioUrl,
  update,
  translationLang,
  ayatTranslation,
  wbwWords,
  onOpenDebug,
  chainMode,
  onSetChainMode,
  groups = [],
  partTemplates = [],
}) {
  const [learningStep, setLearningStep] = useState(0); // 0=idle 1=écoute(audio+texte) 2=mémo(audio sans texte) 3=récit
  const [isEditingTranslation, setIsEditingTranslation] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editPartName, setEditPartName] = useState(part.name || "");

  const [editTransText, setEditTransText] = useState("");
  const inheritedGroup = groups.find(group => group.id === part.groupId) || null;
  const assignedTemplate = part.templateId ? partTemplates.find(t => t.id === part.templateId) || null : null;
  const effectivePartColor = resolveEffectivePartColor(part, { template: assignedTemplate, group: inheritedGroup });

  const fakeAyat = useMemo(() => ({ text: part.text, numberInSurah: part.id }), [part.text, part.id]);

  const STEPS = [
    { label: '① ÉCOUTER',   color: '#5bc8f5', bg: 'rgba(91,200,245,.12)' },
    { label: '② MÉMORISER', color: '#ffd166', bg: 'rgba(255,209,102,.12)' },
    { label: '③ RÉCITER',   color: '#c878ff', bg: 'rgba(200,120,255,.12)' },
    { label: '↺ RESET',     color: 'var(--text3)', bg: 'transparent' },
  ];
  const btnStep = learningStep < 3 ? STEPS[learningStep] : STEPS[3];
  const advance = () => setLearningStep(s => s >= 3 ? 0 : s + 1);
  const removePart = () => {
    const partId = String(part.id);
    const tombstone = recordLocalTombstone(
      TOMBSTONE_SCOPES.LEARN_PARTS,
      String(surahNum) + ":" + String(ayatNum) + ":" + partId
    );
    update(d => ({
      ...d,
      parts: (d.parts || []).filter(p => String(p.id) !== partId),
      partTombstones: {
        ...(d.partTombstones || {}),
        ...(tombstone ? { [partId]: { ...tombstone, id: partId } } : {}),
      },
    }));
  };

  // Traduction spécifique de cette partie dans la langue sélectionnée (fr, de, es, ru, en, etc.)
  const displayTranslation = useMemo(() => {
    return getPartTranslation({
      part,
      allParts,
      totalWords: words?.length || (part.text ? part.text.split(" ").filter(Boolean).length : 0),
      ayatTranslation,
      translationLang,
      wbwWords,
      words,
    });
  }, [part, allParts, words, ayatTranslation, translationLang, wbwWords]);

  const saveEditedName = () => {
    const name = editPartName.trim();
    update(d => ({
      ...d,
      parts: (d.parts || []).map(p => p.id === part.id ? { ...p, name } : p),
    }));
    setIsEditingName(false);
  };

  const saveEditedTranslation = () => {
    const text = editTransText.trim();
    const langKey = translationLang || 'custom';
    update(d => ({
      ...d,
      parts: d.parts.map(p => {
        if (p.id !== part.id) return p;
        return {
          ...p,
          customTranslations: { ...(p.customTranslations || {}), [langKey]: text },
          manualTranslations: { ...(p.manualTranslations || {}), [langKey]: text },
          translations: { ...(p.translations || {}), [langKey]: text },
          translation: text,
        };
      })
    }));
    setIsEditingTranslation(false);
  };

  return (
    <div className={`part-item${part.learned ? " part-learned" : ""}`} data-template-id={assignedTemplate?.id || undefined} style={effectivePartColor ? { borderColor:effectivePartColor, background:effectivePartColor + "0d" } : undefined}>
      <div className="part-header" style={effectivePartColor ? { borderLeft:"3px solid " + effectivePartColor, paddingLeft:8, background:effectivePartColor + "12" } : undefined}>
        <div className="part-label">
          {part.name?.trim() || `PARTIE ${pi + 1}`} · {part.wordIndices?.length || 0} MOTS
          {assignedTemplate && (
            <EditableUiSlot elementId="partTemplatePicker" inline={true}>
              <span
                title={`Partie modèle associée : ${assignedTemplate.name}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  marginInlineStart: 6,
                  fontSize: 9.5,
                  fontWeight: 600,
                  color: assignedTemplate.color || "var(--gold2)",
                  verticalAlign: "middle",
                  whiteSpace: "nowrap",
                }}
              >
                <span aria-hidden="true" style={{ color: "var(--text3)", fontWeight: 400 }}>·</span>
                <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 2, background: assignedTemplate.color || "var(--gold)", flexShrink: 0 }} />
                <span data-testid="part-template-badge">{assignedTemplate.name}</span>
              </span>
            </EditableUiSlot>
          )}
        </div>
        <div className="part-header-actions">
          <button type="button" className="btn-small" data-testid="edit-part-name"
            aria-label={"Renommer la partie " + (pi + 1)}
            title="Nommer ou modifier le nom de cette partie"
            onClick={() => {
              setEditPartName(part.name || "");
              setIsEditingName(true);
            }}>✎ NOM</button>
          <select aria-label={"Bloc de la partie " + (pi + 1)} value={part.groupId || ""}
            onChange={e => update(d => ({ ...d, parts:d.parts.map(p => p.id === part.id ? { ...p, groupId:e.target.value || null } : p) }))}
            style={{ maxWidth:105, minWidth:72, fontSize:8, padding:"3px 4px", borderRadius:5, background:"var(--surface2)", color:"var(--text2)", border:"1px solid var(--border2)" }}>
            <option value="">Sans bloc</option>
            {groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
          </select>
          {partTemplates.length > 0 && (
            <EditableUiSlot elementId="partTemplatePicker" inline={true}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 4, flexWrap: "nowrap" }}>
                {assignedTemplate && (
                  <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 2, background: assignedTemplate.color || "#c878ff", flexShrink: 0 }} />
                )}
                <select
                  data-testid="part-header-template-select"
                  aria-label={"Modèle de la partie " + (pi + 1)}
                  value={assignedTemplate ? assignedTemplate.id : ""}
                  onChange={e => {
                    const nextId = e.target.value;
                    if (!nextId) {
                      update(d => ({
                        ...d,
                        parts: (d.parts || []).map(p => p.id === part.id ? clearPartTemplate(p) : p),
                      }));
                      return;
                    }
                    const chosen = partTemplates.find(t => t.id === nextId);
                    if (!chosen) return;
                    update(d => ({
                      ...d,
                      parts: (d.parts || []).map(p => p.id === part.id ? applyPartTemplate(p, chosen) : p),
                    }));
                  }}
                  style={{
                    maxWidth: 136, minWidth: 86, fontSize: 9.5, padding: "4px 6px", minHeight: 26,
                    borderRadius: 6, background: "var(--surface2)",
                    color: assignedTemplate ? (assignedTemplate.color || "var(--gold2)") : "var(--text2)",
                    border: assignedTemplate ? `1px solid ${assignedTemplate.color || "var(--gold)"}88` : "1px solid var(--border2)",
                  }}
                >
                  <option value="">Sans modèle</option>
                  {partTemplates.map(template => (
                    <option key={template.id} value={template.id}>{template.name}</option>
                  ))}
                </select>
                {assignedTemplate && (
                  <button
                    type="button"
                    className="btn-small"
                    data-testid="part-header-clear-template"
                    aria-label="Dissocier le modèle de cette partie"
                    title={`Dissocier le modèle « ${assignedTemplate.name} »`}
                    onClick={() => update(d => ({
                      ...d,
                      parts: (d.parts || []).map(p => p.id === part.id ? clearPartTemplate(p) : p),
                    }))}
                    style={{ fontSize: 9.5, padding: "3px 6px", color: "var(--text3)", borderColor: "var(--border2)" }}
                  >✕</button>
                )}
              </div>
            </EditableUiSlot>
          )}
          <button onClick={advance} style={{
            fontSize:8, letterSpacing:1, padding:'3px 8px', borderRadius:6, cursor:'pointer',
            fontFamily:"'Cinzel',serif", transition:'all .2s', whiteSpace:'nowrap',
            background: btnStep.bg, border:`1px solid ${btnStep.color}`, color: btnStep.color,
          }}>{btnStep.label}</button>
          <button className={`btn-small${part.learned ? " done" : ""}`}
            onClick={() => update(d => ({ ...d, parts: d.parts.map(p => p.id === part.id ? { ...p, learned: !p.learned } : p) }))}>
            {part.learned ? "✓" : "APPRIS"}
          </button>
          <button className="btn-small" data-testid="delete-learning-part" aria-label="Supprimer la partie" style={{ color:"var(--red)", borderColor:"var(--red)" }}
            onClick={removePart}>✕</button>
        </div>
      </div>

      {isEditingName && (
        <div data-testid="part-name-editor" style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap", padding:"6px 8px", borderTop:"1px solid var(--border)" }}>
          <input
            type="text"
            data-testid="part-name-input"
            aria-label={"Nom de la partie " + (pi + 1)}
            value={editPartName}
            maxLength={60}
            autoFocus
            onChange={event => setEditPartName(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter") saveEditedName();
              if (event.key === "Escape") setIsEditingName(false);
            }}
            placeholder="Nom de cette partie…"
            style={{ flex:"1 1 180px", minWidth:0, padding:"6px 8px", borderRadius:5, border:"1px solid var(--gold)", background:"var(--surface2)", color:"var(--text)", fontSize:10 }}
          />
          {partTemplates.length > 0 && (
            <EditableUiSlot elementId="partTemplatePicker" inline={true}>
              <select
                data-testid="part-template-select"
                aria-label="Appliquer un modèle de partie commun"
                value={assignedTemplate ? assignedTemplate.id : ""}
                onChange={event => {
                  const chosen = partTemplates.find(t => t.id === event.target.value);
                  if (!chosen) return;
                  update(d => ({
                    ...d,
                    parts: (d.parts || []).map(p => p.id === part.id ? applyPartTemplate(p, chosen) : p),
                  }));
                  setEditPartName(chosen.name || "");
                  setIsEditingName(false);
                }}
                style={{ flex:"1 1 150px", minWidth:0, padding:"5px 6px", borderRadius:5, border:"1px solid var(--border2)", background:"var(--surface2)", color:"var(--text2)", fontSize:9 }}
              >
                <option value="">Modèle commun…</option>
                {partTemplates.map(template => (
                  <option key={template.id} value={template.id}>{template.name}</option>
                ))}
              </select>
            </EditableUiSlot>
          )}
          <button type="button" className="btn-small" data-testid="save-part-name" onClick={saveEditedName}>ENREGISTRER</button>
          <button type="button" className="btn-small" onClick={() => setIsEditingName(false)}>ANNULER</button>
        </div>
      )}

      {/* Progress bar steps 1-3 */}
      {learningStep > 0 && (
        <div style={{ display:'flex', gap:4, padding:'4px 8px 0' }}>
          {STEPS.slice(0,3).map((s,i) => (
            <div key={i} style={{ flex:1, height:3, borderRadius:2, transition:'background .3s',
              background: i < learningStep ? s.color : 'rgba(255,255,255,.08)' }} />
          ))}
        </div>
      )}

      {/* Audio player — always shown except step 3 */}
      {learningStep < 3 && (
        <div style={{ padding: learningStep === 0 ? "4px 8px 8px" : "6px 8px 6px" }}>
          <PartAudioPlayer
            key={`step-${learningStep}`}
            part={part}
            pi={pi}
            allParts={allParts}
            words={words}
            timestamps={timestamps}
            audioUrl={audioUrl}
            autoPlay={learningStep > 0}
            hideText={learningStep === 2}
            chainMode={chainMode}
            onSetChainMode={onSetChainMode}
          />
        </div>
      )}

      {/* Step 2: masked hint */}
      {learningStep === 2 && (
        <div style={{ margin:'0 12px 8px', padding:'8px', borderRadius:6,
          background:'rgba(255,209,102,.04)', border:'1px dashed rgba(255,209,102,.2)',
          textAlign:'center', fontSize:8, letterSpacing:2, color:'rgba(255,209,102,.35)',
          fontFamily:"'Cinzel',serif" }}>
          TEXTE MASQUÉ — RÉCITEZ DE MÉMOIRE
        </div>
      )}

      {/* Traduction spécifique de la partie quand activée */}
      {(translationLang || displayTranslation) && (
        <div className="part-translation" style={{
          margin: '0 12px 8px',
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
          {isEditingTranslation ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontStyle: 'normal' }}>
              <input
                type="text"
                value={editTransText}
                onChange={e => setEditTransText(e.target.value)}
                placeholder="Traduction de cette partie..."
                autoFocus
                style={{
                  width: '100%',
                  background: 'var(--surface2)',
                  border: '1px solid #5bc8f5',
                  borderRadius: 4,
                  padding: '4px 8px',
                  color: '#fff',
                  fontSize: 11,
                  fontFamily: 'inherit',
                  outline: 'none',
                }}
              />
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setIsEditingTranslation(false)}
                  style={{
                    fontSize: 8, padding: '2px 8px', borderRadius: 4,
                    background: 'transparent', border: '1px solid var(--border2)',
                    color: 'var(--text3)', cursor: 'pointer', fontFamily: "'Cinzel',serif"
                  }}>
                  ANNULER
                </button>
                <button
                  onClick={saveEditedTranslation}
                  style={{
                    fontSize: 8, padding: '2px 8px', borderRadius: 4,
                    background: 'rgba(91,200,245,.2)', border: '1px solid #5bc8f5',
                    color: '#5bc8f5', cursor: 'pointer', fontFamily: "'Cinzel',serif"
                  }}>
                  ENREGISTRER
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <div>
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
                  🌐 PARTIE {pi + 1} {translationLang ? `(${translationLang.toUpperCase()})` : ''} :
                </span>
                {displayTranslation || <span style={{ opacity: 0.6 }}>(Traduction non disponible)</span>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <button
                  onClick={() => {
                    setEditTransText(displayTranslation || "");
                    setIsEditingTranslation(true);
                  }}
                  title="Modifier la traduction de cette partie"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(91,200,245,.7)',
                    cursor: 'pointer',
                    fontSize: 10,
                    padding: '1px 4px',
                    borderRadius: 3,
                  }}
                >
                  ✎
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3: recitation checker */}
      {learningStep === 3 && (
        <div style={{ padding:"4px 12px 12px" }}>
          <RecitationChecker ayat={fakeAyat} attempts={part.recitAttempts||[]} saveScore={s => update(d => ({
            ...d, parts: d.parts.map(p => {
              if (p.id !== part.id) return p;
              const prev    = p.recitAttempts || [];
              const merged  = [...prev, s];
              const bestIdx = merged.reduce((bi, a, i) => a.score > merged[bi].score ? i : bi, 0);
              const kept    = [...new Set([0, bestIdx, merged.length-1])].sort((a,b)=>a-b).map(i => merged[i]);
              return { ...p, recitAttempts: kept, ...(s.score === 100 ? { learned: true } : {}) };
            })
          }))} />
        </div>
      )}
    </div>
  );
}
