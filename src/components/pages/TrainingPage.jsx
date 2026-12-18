import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { getUxProfile } from "../../utils/uxProfileManager.js";
import { QUESTION_TYPES } from "../../utils/questionTypes.js";
import { getTrainingOverview, getTrainingProfileConfig, getTrainingRecommendation, readTrainingState } from "../../utils/trainingEngine.js";
import { MemorizationPlanPanel } from "./MemorizationPlanPanel.jsx";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

const PROFILE_COPY = {
  beginner: { title: "Apprendre pas à pas", intro: "Choisissez un exercice : QuranAI vous accompagne progressivement.", primary: "Commencer" },
  standard: { title: "Votre entraînement quotidien", intro: "Mémorisez, entraînez-vous et consolidez vos acquis à votre rythme.", primary: "S'entraîner" },
  expert: { title: "Centre d'entraînement avancé", intro: "Travail ciblé, maîtrise par exercice et révisions pilotées par vos résultats.", primary: "Lancer l'exercice" },
  child: { title: "Mon espace d'apprentissage", intro: "Choisis un petit défi et gagne des étoiles en progressant !", primary: "Jouer" },
};

export const TRAINING_PAGE_SCROLL_STYLE = Object.freeze({
  flex: "1 1 auto",
  minHeight: 0,
  minWidth: 0,
  width: "100%",
  overflowY: "auto",
  overflowX: "hidden",
  WebkitOverflowScrolling: "touch",
  overscrollBehaviorY: "contain",
  touchAction: "pan-y",
  boxSizing: "border-box",
});

const styles = {
  page: {
    ...TRAINING_PAGE_SCROLL_STYLE,
    maxWidth: 1120,
    margin: "0 auto",
    padding: "clamp(12px, 3vw, 28px)",
    paddingBottom: "max(clamp(12px, 3vw, 28px), env(safe-area-inset-bottom, 0px))",
    color: "var(--text1)",
    display: "flex",
    flexDirection: "column",
    gap: 18,
  },
  hero: { border: "1px solid var(--border2)", borderRadius: 18, padding: "clamp(18px, 3vw, 28px)", background: "linear-gradient(135deg, rgba(201,168,76,.12), rgba(20,24,33,.5))" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 245px), 1fr))", gap: 12 },
  card: { textAlign: "left", border: "1px solid var(--border2)", borderRadius: 14, padding: 16, background: "var(--surface2)", color: "var(--text1)", cursor: "pointer", minHeight: 170, display: "flex", flexDirection: "column", gap: 9, transition: "border-color .15s, transform .15s" },
  muted: { color: "var(--text3)", fontSize: 13, lineHeight: 1.5 },
  button: { border: "1px solid var(--gold)", background: "rgba(201,168,76,.12)", color: "var(--gold2)", borderRadius: 10, padding: "11px 15px", fontWeight: 700, cursor: "pointer" },
};

export function TrainingPage() {
  const navigate = useNavigate();
  const uxMode = useSelector(sel.uxMode);
  const profile = getUxProfile(uxMode);
  const config = getTrainingProfileConfig(uxMode);
  const copy = PROFILE_COPY[uxMode] || PROFILE_COPY.standard;
  const [dueOnly, setDueOnly] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  useEffect(() => {
    const refresh = () => setRefreshKey((value) => value + 1);
    if (typeof window !== "undefined") {
      window.addEventListener("quran:training-updated", refresh);
      window.addEventListener("storage", refresh);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("quran:training-updated", refresh);
        window.removeEventListener("storage", refresh);
      }
    };
  }, []);
  const state = useMemo(() => readTrainingState(), [refreshKey]);
  const overview = useMemo(() => getTrainingOverview(state), [state]);
  const launch = (type) => navigate("/revision/questions?trainingType=" + encodeURIComponent(type));
  const visibleTypes = QUESTION_TYPES.filter((type) => !dueOnly || overview.types.find((item) => item.type === type.id)?.isDue);
  const visibleGroups = [...new Set(visibleTypes.map((type) => type.category))];

  return (
    <main style={styles.page} className={"training-page ux-training-" + (uxMode || "standard")}>
      <EditableUiSlot elementId="trainingHero" inline={false} className="ui-edit-header-container">
      <section style={{ ...styles.hero, borderColor: profile.colorTheme?.cardBorder || "var(--border2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0, flex: "1 1 300px" }}>
            <div style={{ color: profile.colorTheme?.accent || "var(--gold2)", fontSize: 12, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase" }}>{profile.icon} {profile.shortLabel} · MOTEUR D'APPRENTISSAGE</div>
            <h1 style={{ margin: "9px 0 7px", fontSize: "clamp(25px, 4vw, 36px)", lineHeight: 1.15 }}>{copy.title}</h1>
            <p style={{ ...styles.muted, maxWidth: 660, margin: 0 }}>{copy.intro}</p>
          </div>
          <div style={{ border: "1px solid var(--border2)", borderRadius: 14, padding: "12px 16px", minWidth: 128, textAlign: "center" }}>
            <div style={{ fontSize: 27, fontWeight: 800, color: profile.colorTheme?.accent || "var(--gold2)" }}>{overview.dueTypes.length}</div>
            <div style={styles.muted}>à réviser</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 9, marginTop: 18 }}>
          {[
            { label: "Exercices faits", value: overview.attempts },
            { label: "Réussite globale", value: overview.accuracy + "%" },
            { label: "Types pratiqués", value: overview.practicedTypes + "/" + QUESTION_TYPES.length },
            { label: "Objectif quotidien", value: config.dailyTarget },
          ].map((item) => <div key={item.label} style={{ borderRadius: 10, background: "rgba(0,0,0,.13)", padding: "10px 12px" }}><div style={{ fontSize: 20, fontWeight: 800 }}>{item.value}</div><div style={styles.muted}>{item.label}</div></div>)}
        </div>
      </section>
      </EditableUiSlot>

      <EditableUiSlot elementId="trainingTypeControls" inline={false} className="ui-edit-header-container">
      <section style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div><h2 style={{ margin: 0, fontSize: 20 }}>Entraînement par type</h2><p style={{ ...styles.muted, margin: "4px 0 0" }}>Chaque exercice possède son propre historique, son niveau et son calendrier de révision.</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => setDueOnly((value) => !value)} aria-pressed={dueOnly} style={{ ...styles.button, background: dueOnly ? "rgba(201,168,76,.24)" : "transparent" }}>{dueOnly ? "Afficher tous" : "À réviser (" + overview.dueTypes.length + ")"}</button>
          <button type="button" onClick={() => { setRefreshKey((value) => value + 1); setDueOnly(false); }} style={{ ...styles.button, borderColor: "var(--border2)", color: "var(--text2)", background: "transparent" }}>Actualiser</button>
        </div>
      </section>
      </EditableUiSlot>

      <EditableUiSlot elementId="trainingActivities" inline={false}>
      {visibleTypes.length === 0 ? <div style={{ ...styles.hero, textAlign: "center" }}><div style={{ fontSize: 28 }}>🌱</div><strong>Aucun exercice à réviser pour le moment.</strong><p style={styles.muted}>Continuez votre entraînement : les prochaines révisions apparaîtront ici automatiquement.</p></div> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }} aria-label="Activités indépendantes">
          {visibleGroups.map((category) => (
            <section key={category} aria-label={category} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: 15, color: "var(--gold2)", letterSpacing: .4 }}>{category}</h3>
              <div style={styles.grid}>
                {visibleTypes.filter((type) => type.category === category).map((type) => {
            const stats = overview.types.find((item) => item.type === type.id);
            const level = stats.difficulty === "advanced" ? "Avancé" : stats.difficulty === "intermediate" ? "Intermédiaire" : "Débutant";
            const progressText = stats.attempts ? stats.accuracy + "% de réussite · " + stats.attempts + " tentatives" : "Pas encore commencé";
            const recommendation = getTrainingRecommendation(type.id, state);
            return <button type="button" key={type.id} onClick={() => launch(type.id)} style={{ ...styles.card, borderColor: stats.isDue ? "var(--gold)" : profile.colorTheme?.cardBorder || "var(--border2)" }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ fontSize: uxMode === "child" ? 29 : 23 }}>{type.icon}</span>{stats.isDue && <span style={{ fontSize: 11, color: "var(--gold2)", fontWeight: 800 }}>À RÉVISER</span>}{uxMode === "child" && <span aria-label="étoiles gagnées">{"⭐".repeat(Math.min(5, Math.floor(stats.accuracy / 20)))}</span>}</span>
              <strong style={{ fontSize: uxMode === "child" ? 17 : 15 }}>{type.label}</strong>
              <span style={styles.muted}>{type.description}</span>
              <span style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span style={{ fontSize: 12, color: "var(--text2)" }}>{config.showDetailedStats ? progressText : (stats.attempts ? "Progression : " + stats.accuracy + "%" : "À découvrir")}</span><span style={{ fontSize: 11, fontWeight: 800, color: profile.colorTheme?.accent || "var(--gold2)" }}>{copy.primary} →</span></span>
              {config.showDetailedStats && stats.attempts > 0 && <span style={{ ...styles.muted, fontSize: 11 }}>Niveau {level} · Série {stats.streak} · Révision {stats.intervalDays} j</span>}
              {stats.attempts > 0 && <span style={{ ...styles.muted, fontSize: 11 }}>{recommendation.reason}</span>}
            </button>;
                })}
              </div>
            </section>
          ))}
        </div>
      )}
      </EditableUiSlot>

      <EditableUiSlot elementId="trainingMemorizationPlan" inline={false}>
        <MemorizationPlanPanel />
      </EditableUiSlot>

      <EditableUiSlot elementId="trainingQuickLinks" inline={false}>
      <section style={{ ...styles.hero, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 280px" }}><h2 style={{ margin: "0 0 5px", fontSize: 19 }}>Mémorisation et maîtrise des ayats</h2><p style={{ ...styles.muted, margin: 0 }}>Retrouvez la carte de maîtrise, les révisions classiques et les exercices d’écriture déjà présents dans QuranAI.</p></div>
        <button type="button" onClick={() => navigate("/revision")} style={{ ...styles.button, borderColor: "var(--border2)", background: "transparent" }}>Ouvrir la révision</button>
      </section>

      <section style={{ ...styles.hero, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0, flex: "1 1 280px" }}><h2 style={{ margin: "0 0 5px", fontSize: 19 }}>Quiz général</h2><p style={{ ...styles.muted, margin: 0 }}>Un mode d'évaluation distinct pour mesurer vos connaissances, sans mélanger ses résultats avec les historiques d'entraînement par exercice.</p></div>
        <button type="button" onClick={() => navigate("/revision/questions")} style={styles.button}>Lancer une évaluation</button>
      </section>
      </EditableUiSlot>
    </main>
  );
}
