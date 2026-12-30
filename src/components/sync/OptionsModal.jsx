import React, { useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { sel, act, uiActions } from "../../store.js";
import { RECITATORS, TRANS_EDITIONS, TRANS_LABELS, setGlobalRecitator, getGlobalRecitator } from "../../utils/reciterAudio.js";
import { UX_MODES, getAvailableUxProfiles, getUxProfile } from "../../utils/uxProfileManager.js";
import { DEFAULT_AYAT_FONT_SIZE, MIN_AYAT_FONT_SIZE, MAX_AYAT_FONT_SIZE } from "../../utils/readingPerformance.js";
import { PlaybackSpeedControl } from "../audio/PlaybackSpeedControl.jsx";
import { ExportImport } from "./ExportImport.jsx";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

export function OptionsModal({ onClose, onOpenReminders }) {
  const [activeTab, setActiveTab] = useState("ux"); // "ux" | "settings"
  const dispatch = useDispatch();
  const uxMode                = useSelector(sel.uxMode);
  const showBeginnerGuides    = useSelector(sel.showBeginnerGuides);
  const enableTimestamps      = useSelector(sel.enableTimestamps);
  const enableLetterByLetter  = useSelector(sel.enableLetterByLetter);
  const enableAnimations      = useSelector(sel.enableAnimations);
  const submenuAnimationEnabled = useSelector(sel.submenuAnimationEnabled);
  const enableHeavyCompute    = useSelector(sel.enableHeavyCompute);
  const showQalqala           = useSelector(sel.showQalqala);
  const showMadd              = useSelector(sel.showMadd);
  const showIzhar             = useSelector(sel.showIzhar);
  const showIdgham            = useSelector(sel.showIdgham);
  const showShadda            = useSelector(sel.showShadda);
  const tajweedMode           = useSelector(sel.tajweedMode);
  const showParts             = useSelector(sel.showParts);
  const spellCheck            = useSelector(sel.spellCheck);
  const announceNum           = useSelector(sel.announceNum);
  const fullScreenSelectedAyat= useSelector(sel.fullScreenSelectedAyat);
  const ayatFontSize          = useSelector(sel.ayatFontSize) || DEFAULT_AYAT_FONT_SIZE;
  const glowIntensity         = useSelector(sel.glowIntensity);

  const Row = ({ label, desc, on, onToggle, color = "var(--teal2)", testId }) => (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
      padding:"10px 0", borderBottom:"1px solid var(--border)" }}>
      <div style={{ flex:1, paddingRight:12 }}>
        <div style={{ fontSize:10, letterSpacing:1.5, color:"var(--text)", fontFamily:"'Cinzel',serif" }}>{label}</div>
        {desc && <div style={{ fontSize:8, color:"var(--text3)", marginTop:2, letterSpacing:.5, lineHeight:1.5 }}>{desc}</div>}
      </div>
      <div role="switch" aria-checked={on} data-testid={testId} onClick={onToggle} style={{
        width:42, height:24, borderRadius:12, cursor:"pointer", flexShrink:0,
        background: on ? color : "var(--surface3)",
        border:"1px solid " + (on ? color : "var(--border2)"),
        position:"relative", transition:"background .2s",
      }}>
        <div style={{
          position:"absolute", top:3, left:3,
          width:16, height:16, borderRadius:"50%",
          background: on ? "#fff" : "var(--text3)",
          transform: on ? "translateX(18px)" : "translateX(0)",
          transition:"transform .2s cubic-bezier(.16,1,.3,1), background-color .2s ease",
        }} />
      </div>
    </div>
  );

  const Section = ({ title }) => (
    <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", paddingTop:16, paddingBottom:2 }}>{title}</div>
  );

  const currentProfile = getUxProfile(uxMode);

  return (
    <div onClick={onClose} style={{
      position:"fixed", inset:0, zIndex:2000,
      background:"rgba(0,0,0,.6)", display:"flex", alignItems:"flex-end",
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background:"var(--surface)", borderRadius:"18px 18px 0 0",
        width:"100%", maxWidth:"100vw", minWidth:0, boxSizing:"border-box", maxHeight:"calc(85dvh - env(safe-area-inset-bottom, 0px))", overflowY:"auto", overflowX:"hidden", WebkitOverflowScrolling:"touch",
        boxShadow:"0 -4px 32px rgba(0,0,0,.5)",
      }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
          padding:"14px 20px 10px", borderBottom:"1px solid var(--border)",
          position:"sticky", top:0, background:"var(--surface)", zIndex:1 }}>
          <span style={{ fontSize:10, letterSpacing:3, color:"var(--gold2)", fontFamily:"'Cinzel',serif" }}>⚙ OPTIONS & PROFILS</span>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"var(--text3)", fontSize:18, cursor:"pointer" }}>✕</button>
        </div>

        {/* ── Modal Tabs Bar ────────────────────────────────────────────── */}
        <div style={{
          display: "flex",
          width: "100%",
          minWidth: 0,
          boxSizing: "border-box",
          padding: "8px 14px 0",
          gap: 8,
          overflowX: "auto",
          overflowY: "hidden",
          flexWrap: "nowrap",
          WebkitOverflowScrolling: "touch",
          borderBottom: "1px solid var(--border)",
          background: "var(--surface)",
        }}>
          {[
            { id: "ux", icon: "🧭", label: "MODE & PROFIL" },
            { id: "settings", icon: "⚙️", label: "RÉGLAGES D'AFFICHAGE" },
            { id: "backup", icon: "💾", label: "IMPORT / EXPORT" },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                id={`options-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: "8px 14px",
                  flex: "0 0 auto",
                  whiteSpace: "nowrap",
                  fontFamily: "'Cinzel', serif",
                  fontSize: 10,
                  fontWeight: isActive ? 700 : 500,
                  letterSpacing: 1,
                  background: isActive ? "rgba(201, 168, 76, 0.16)" : "transparent",
                  border: "none",
                  borderBottom: isActive ? "2px solid var(--gold)" : "2px solid transparent",
                  borderRadius: "6px 6px 0 0",
                  color: isActive ? "var(--gold2)" : "var(--text3)",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  transition: "all .15s",
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ width:"100%", minWidth:0, boxSizing:"border-box", overflowX:"hidden", padding:"0 16px calc(32px + env(safe-area-inset-bottom, 0px))" }}>
          {activeTab === "ux" && (
            <>
              <Section title="CHOISIR LE MODE D'INTERFACE" />
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: 8,
                paddingTop: 8,
                paddingBottom: 12,
                borderBottom: "1px solid var(--border)"
              }}>
                {getAvailableUxProfiles().map((p) => {
                  const active = uxMode === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      id={`opt-profile-${p.id}`}
                      onClick={() => dispatch(uiActions.setUxMode(p.id))}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: active ? "1.5px solid var(--gold)" : "1px solid var(--border2)",
                        background: active ? "rgba(201, 168, 76, 0.15)" : "var(--surface2)",
                        color: active ? "var(--gold2)" : "var(--text2)",
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "all .15s",
                      }}
                    >
                      <span style={{ fontSize: 20 }}>{p.icon}</span>
                      <div style={{ minWidth: 0, overflow: "hidden" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, fontFamily: "'Cinzel', serif", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                          {p.shortLabel} {active ? "✓" : ""}
                        </div>
                        <div style={{ fontSize: 8.5, color: "var(--text3)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                          {p.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Profile Details Card */}
              <div style={{
                marginTop: 12,
                padding: "12px 14px",
                borderRadius: 10,
                background: "var(--surface2)",
                border: "1px solid rgba(201, 168, 76, 0.25)",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--gold2)", fontWeight: 700, fontSize: 12, fontFamily: "'Cinzel', serif" }}>
                  <span>{currentProfile.icon}</span>
                  <span>{currentProfile.name}</span>
                </div>
                <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 4, lineHeight: 1.4 }}>
                  {currentProfile.description}
                </div>
                <div style={{ fontSize: 9.5, color: "var(--text3)", marginTop: 4 }}>
                  Public recommandé : {currentProfile.targetAudience}
                </div>
              </div>

              <Row
                label="MODE MALVOYANT (HAUT CONTRASTE)"
                desc="Caractères géants (48px par défaut, jusqu'à 72px), contraste maximal et zéro animation"
                on={uxMode === UX_MODES.LOW_VISION}
                onToggle={() => dispatch(uiActions.setUxMode(uxMode === UX_MODES.LOW_VISION ? UX_MODES.STANDARD : UX_MODES.LOW_VISION))}
                color="#facc15"
                testId="options-toggle-low-vision"
              />
              <Row
                label="AIDES ET CONSEILS PAS-À-PAS"
                desc="Affiche des conseils guidés pour les débutants"
                on={showBeginnerGuides}
                onToggle={() => dispatch(uiActions.toggleBeginnerGuides())}
                color="var(--gold)"
              />
            </>
          )}

          {activeTab === "backup" && (
            <div style={{ paddingTop: 12 }}>
              <Section title="SAUVEGARDE & TRANSFERT DES DONNÉES" />
              <p style={{ margin: "8px 0 12px", color: "var(--text3)", fontSize: 9, lineHeight: 1.6 }}>
                Exportez une copie de vos données, importez une sauvegarde existante ou restaurez les données associées à votre compte cloud.
              </p>
              <ExportImport embedded />
            </div>
          )}

          {activeTab === "settings" && (
            <>
              <Section title="PERFORMANCE" />
              <Row label="TIMESTAMPS" desc="Synchronisation audio — désactiver accélère le chargement" on={enableTimestamps} onToggle={() => dispatch(uiActions.toggleEnableTimestamps())} color="var(--teal2)" />
              <Row label="LETTRE PAR LETTRE" desc="Surlignage animé pendant la lecture audio" on={enableLetterByLetter} onToggle={() => dispatch(uiActions.toggleEnableLetterByLetter())} color="#5bc8f5" />
              <Row label="ANIMATIONS" desc="Transitions entre pages" on={enableAnimations} onToggle={() => dispatch(uiActions.toggleEnableAnimations())} color="var(--gold2)" />
              <EditableUiSlot elementId="submenuAnimationToggle" inline={false}>
                <Row label="ANIMATION SOUS-MENU" desc="Ouverture et fermeture animées du sous-menu de verset" on={submenuAnimationEnabled} onToggle={() => dispatch(uiActions.toggleSubmenuAnimation())} color="var(--gold2)" testId="options-toggle-submenu-animation" />
              </EditableUiSlot>
              <Row label="CALCULS AVANCÉS" desc="Maîtrise par ayat, stats sourates — désactiver accélère le rendu" on={enableHeavyCompute} onToggle={() => dispatch(uiActions.toggleEnableHeavyCompute())} color="#c878ff" />
          <Section title="TAJWEED" />
          <EditableUiSlot elementId="ayatInlineTajweedToggle" inline={false}>
            <Row label="MODE TAJWID (PRIORITAIRE)" desc="Colore les lettres selon les règles de Tajwid, prioritaire sur les autres couleurs" on={tajweedMode} onToggle={() => dispatch(uiActions.toggleTajweedMode())} color="#38bdf8" testId="options-toggle-tajweed-mode" />
          </EditableUiSlot>
          <Row label="QALQALA قلقلة" on={showQalqala} onToggle={() => dispatch(uiActions.toggleQalqala())} color="#5bc8f5" />
          <Row label="MADD مَدّ" on={showMadd} onToggle={() => dispatch(uiActions.toggleMadd())} color="#f09de0" />
          <Row label="IZHAR إظهار" on={showIzhar} onToggle={() => dispatch(uiActions.toggleIzhar())} color="#4caf81" />
          <Row label="IDGHAM إدغام" on={showIdgham} onToggle={() => dispatch(uiActions.toggleIdgham())} color="#ffd166" />
          <Row label="CHADDAH شَدَّة" on={showShadda} onToggle={() => dispatch(uiActions.toggleShadda())} color="#ef4444" />
          <Section title="AFFICHAGE" />
          <Row
            label="MODE MALVOYANT (HAUT CONTRASTE)"
            desc="Contraste maximal WCAG AAA, texte géant (48px à 72px) et boutons élargis"
            on={uxMode === UX_MODES.LOW_VISION}
            onToggle={() => dispatch(uiActions.setUxMode(uxMode === UX_MODES.LOW_VISION ? UX_MODES.STANDARD : UX_MODES.LOW_VISION))}
            color="#facc15"
            testId="options-settings-toggle-low-vision"
          />
          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: "10px 0", borderBottom: "1px solid var(--border)"
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 10, letterSpacing: 1.5, color: "var(--text)", fontFamily: "'Cinzel',serif" }}>
                  TAILLE DU TEXTE DES VERSETS
                </div>
                <div style={{ fontSize: 8, color: "var(--text3)", marginTop: 2, letterSpacing: 0.5 }}>
                  Ajuster la taille de police arabe ({ayatFontSize}px · max {MAX_AYAT_FONT_SIZE}px)
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => dispatch(uiActions.decreaseAyatFontSize())}
                  disabled={ayatFontSize <= MIN_AYAT_FONT_SIZE}
                  aria-label="Réduire la taille du texte"
                  style={{
                    padding: "4px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border2)",
                    background: "var(--surface2)",
                    color: ayatFontSize <= MIN_AYAT_FONT_SIZE ? "var(--text3)" : "var(--gold2)",
                    fontFamily: "'Cinzel',serif",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: ayatFontSize <= MIN_AYAT_FONT_SIZE ? "not-allowed" : "pointer"
                  }}
                >
                  A−
                </button>
                <span
                  onClick={() => dispatch(uiActions.resetAyatFontSize())}
                  title={`Cliquer pour réinitialiser à ${DEFAULT_AYAT_FONT_SIZE}px`}
                  style={{
                    minWidth: 36,
                    textAlign: "center",
                    fontSize: 10,
                    fontWeight: 700,
                    color: "var(--gold2)",
                    fontFamily: "'Cinzel',serif",
                    cursor: "pointer"
                  }}
                >
                  {ayatFontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => dispatch(uiActions.increaseAyatFontSize())}
                  disabled={ayatFontSize >= MAX_AYAT_FONT_SIZE}
                  aria-label="Augmenter la taille du texte"
                  style={{
                    padding: "4px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--border2)",
                    background: "var(--surface2)",
                    color: ayatFontSize >= MAX_AYAT_FONT_SIZE ? "var(--text3)" : "var(--gold2)",
                    fontFamily: "'Cinzel',serif",
                    fontSize: 10,
                    fontWeight: 700,
                    cursor: ayatFontSize >= MAX_AYAT_FONT_SIZE ? "not-allowed" : "pointer"
                  }}
                >
                  A+
                </button>
              </div>
            </div>
            <input
              type="range"
              min={MIN_AYAT_FONT_SIZE}
              max={MAX_AYAT_FONT_SIZE}
              step={2}
              value={ayatFontSize}
              onChange={e => dispatch(uiActions.setAyatFontSize(Number(e.target.value)))}
              aria-label="Taille du texte des versets"
              style={{ width: "100%", accentColor: "var(--gold)", cursor: "pointer" }}
            />
          </div>
          <Row label="PLEIN ÉCRAN VERSET" desc="Afficher le verset sélectionné en plein écran immersif" on={fullScreenSelectedAyat} onToggle={() => dispatch(uiActions.toggleFullScreenSelectedAyat())} color="var(--gold2)" />
          <Row label="PARTIES" desc="Afficher les découpes de mémorisation" on={showParts} onToggle={() => dispatch(uiActions.toggleShowParts())} color="var(--gold2)" />
          <Row label="ORTHOGRAPHE" desc="Vérification en révision écrite" on={spellCheck} onToggle={() => dispatch(uiActions.toggleSpellCheck())} color="var(--gold2)" />
          <Row label="NUMÉROS" desc="Annoncer les numéros d'ayat" on={announceNum} onToggle={() => dispatch(uiActions.toggleAnnounceNum())} color="var(--teal2)" />

          <div style={{
            display: "flex", flexDirection: "column", gap: 8,
            padding: "10px 0", borderBottom: "1px solid var(--border)"
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <div style={{ fontSize: 10, letterSpacing: 1.5, color: "var(--text)", fontFamily: "'Cinzel',serif" }}>
                  🌟 INTENSITÉ DU GLOW (CORAN 3D)
                </div>
                <div style={{ fontSize: 8, color: "var(--text3)", marginTop: 2, letterSpacing: 0.5 }}>
                  Ajuster la luminosité du halo sacré et de la lueur dorée ({Math.round((glowIntensity ?? 1) * 100)}%)
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch(uiActions.resetGlowIntensity())}
                title="Réinitialiser à 100%"
                style={{
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid var(--border2)",
                  background: "var(--surface2)",
                  color: "var(--gold2)",
                  fontFamily: "'Cinzel',serif",
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                {Math.round((glowIntensity ?? 1) * 100)}%
              </button>
            </div>
            <input
              data-testid="options-glow-intensity-slider"
              type="range"
              min={0}
              max={20}
              step={0.05}
              value={glowIntensity ?? 1}
              onChange={e => dispatch(uiActions.setGlowIntensity(Number(e.target.value)))}
              aria-label="Intensité du glow 3D"
              style={{ width: "100%", accentColor: "var(--gold)", cursor: "pointer" }}
            />
          </div>

          <Section title="LECTURE AUDIO" />
          <div style={{ padding: "8px 0 12px", borderBottom: "1px solid var(--border)" }}>
            <PlaybackSpeedControl
              variant="panel"
              testId="options-playback-rate-panel"
              sliderTestId="options-playback-rate-slider"
            />
          </div>

          <Section title="PERSONNALISATION DES ÉLÉMENTS D'INTERFACE" />
          <div style={{ marginTop: 8, padding: "12px 14px", borderRadius: 10, background: "var(--surface2)", border: "1px solid rgba(201, 168, 76, 0.3)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--gold2)", fontFamily: "'Cinzel',serif" }}>
                  🎛️ TOUS LES ÉLÉMENTS SONT ACTIVABLES / DÉSACTIVABLES
                </div>
                <div style={{ fontSize: 8.5, color: "var(--text3)", marginTop: 2 }}>
                  Masquez ou affichez chaque élément (logo, bannières, boutons, traduction, démarcations...)
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  id="btn-options-ui-direct-edit"
                  onClick={() => {
                    dispatch(uiActions.setUiEditMode(true));
                    onClose();
                  }}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: "1px solid var(--teal)",
                    background: "rgba(62, 184, 160, 0.16)",
                    color: "var(--teal2)",
                    fontSize: 9.5,
                    fontWeight: 700,
                    fontFamily: "'Cinzel',serif",
                    cursor: "pointer",
                  }}
                >
                  ✏️ ÉDITER UI
                </button>
                <button
                  type="button"
                  id="btn-options-open-ui-customizer"
                  onClick={() => {
                    onClose();
                    dispatch(uiActions.setShowUiVisibilityModal(true));
                  }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: "1px solid var(--gold)",
                    background: "rgba(201, 168, 76, 0.16)",
                    color: "var(--gold2)",
                    fontSize: 9.5,
                    fontWeight: 700,
                    fontFamily: "'Cinzel',serif",
                    cursor: "pointer",
                  }}
                >
                  GÉRER L'AFFICHAGE →
                </button>
              </div>
            </div>
            {/* Quick presets */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
              <span style={{ fontSize: 8, color: "var(--text3)", letterSpacing: 0.8, alignSelf: "center" }}>PRÉSÉLECTIONS :</span>
              {["all", "zen", "minimal", "audioFocus"].map((pid) => (
                <button
                  key={pid}
                  type="button"
                  id={`btn-options-preset-${pid}`}
                  onClick={() => dispatch(uiActions.applyUiVisibilityPreset(pid))}
                  style={{
                    padding: "3px 8px",
                    borderRadius: 14,
                    border: "1px solid var(--border2)",
                    background: "rgba(255,255,255,0.04)",
                    color: "var(--text2)",
                    fontSize: 8.5,
                    cursor: "pointer",
                  }}
                >
                  {pid === "all" ? "Tout actif" : pid === "zen" ? "Mode Zen" : pid === "minimal" ? "Minimaliste" : "Focus Audio"}
                </button>
              ))}
            </div>
          </div>

          {onOpenReminders && (
            <>
              <Section title="NOTIFICATIONS & RAPPELS" />
              <div style={{ marginTop: 10 }}>
                <button
                  onClick={() => {
                    onClose();
                    onOpenReminders();
                  }}
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    background: "rgba(201,168,76,.1)",
                    border: "1px solid var(--gold)",
                    borderRadius: 8,
                    color: "var(--gold2)",
                    fontSize: 9,
                    fontFamily: "'Cinzel',serif",
                    letterSpacing: 1.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span>⏰</span> CONFIGURER LES RAPPELS PROGRAMMÉS
                  </span>
                  <span>➜</span>
                </button>
              </div>
            </>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CloudSyncManager — auto save/restore Firestore ─────────────────────────
// • onSnapshot  → reçoit les changements en temps réel depuis n'importe quel appareil
// • debounce 4s → pousse les changements locaux vers Firestore
