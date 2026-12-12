import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { fetchSurahDefault, fetchSurahs } from "../../utils/reciterAudio.js";
import { getUxProfile } from "../../utils/uxProfileManager.js";
import {
  createMemorizationPlan,
  getDueAyatReviews,
  getMemorizationPlanStats,
  getMemorizationPlans,
  getTrainingProfileConfig,
  readTrainingState,
  recordAyatReview,
  updateMemorizationPlan,
} from "../../utils/trainingEngine.js";

const cardStyle = {
  border: "1px solid var(--border2)",
  borderRadius: 13,
  background: "var(--surface2)",
  padding: 14,
  minWidth: 0,
};
const muted = { color: "var(--text3)", fontSize: 12, lineHeight: 1.5 };
const actionStyle = {
  border: "1px solid var(--gold)",
  borderRadius: 9,
  background: "rgba(201,168,76,.12)",
  color: "var(--gold2)",
  padding: "9px 12px",
  fontWeight: 700,
  cursor: "pointer",
};

export function MemorizationPlanPanel() {
  const uxMode = useSelector(sel.uxMode);
  const profile = getUxProfile(uxMode);
  const config = getTrainingProfileConfig(uxMode);
  const [surahs, setSurahs] = useState([]);
  const [state, setState] = useState(() => readTrainingState());
  const [surahNum, setSurahNum] = useState(1);
  const [startAyat, setStartAyat] = useState(1);
  const [endAyat, setEndAyat] = useState(7);
  const [dailyTarget, setDailyTarget] = useState(config.dailyTarget);
  const [title, setTitle] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [ayatText, setAyatText] = useState("");
  const [notice, setNotice] = useState("");
  const [loadingText, setLoadingText] = useState(false);

  useEffect(() => {
    const refresh = () => setState(readTrainingState());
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

  useEffect(() => {
    let cancelled = false;
    fetchSurahs().then((items) => {
      if (!cancelled && Array.isArray(items)) setSurahs(items);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setDailyTarget(config.dailyTarget);
  }, [config.dailyTarget]);

  const selectedSurah = surahs.find((item) => Number(item.number) === Number(surahNum));
  const plans = useMemo(() => getMemorizationPlans(state), [state]);
  const activePlans = plans.filter((plan) => plan.status === "active");
  const selectedPlan = selectedPlanId ? state.plans[selectedPlanId] : null;
  const dueReviews = useMemo(
    () => getDueAyatReviews(state, new Date(), { planId: selectedPlanId || undefined, limit: Math.min(selectedPlan?.dailyTarget || config.reviewBatchSize, config.reviewBatchSize) }),
    [state, selectedPlanId, selectedPlan?.dailyTarget, config.reviewBatchSize]
  );
  const currentReview = dueReviews.find((item) => item.key === selectedPlan?.currentReviewKey) || dueReviews[0] || null;
  const currentReviewKey = currentReview?.key || null;
  const currentSurahNum = currentReview?.surahNum || null;
  const currentAyatNum = currentReview?.ayatNum || null;

  useEffect(() => {
    let cancelled = false;
    setAyatText("");
    setRevealed(false);
    if (!currentSurahNum || !currentAyatNum) return () => { cancelled = true; };
    setLoadingText(true);
    fetchSurahDefault(currentSurahNum).then((ayahs) => {
      if (cancelled) return;
      const match = (ayahs || []).find((ayah) => Number(ayah.numberInSurah) === Number(currentAyatNum));
      setAyatText(match?.text || "");
    }).catch(() => {
      if (!cancelled) setAyatText("");
    }).finally(() => {
      if (!cancelled) setLoadingText(false);
    });
    return () => { cancelled = true; };
  }, [currentReviewKey, currentSurahNum, currentAyatNum]);

  const refresh = () => setState(readTrainingState());
  const handleCreatePlan = (event) => {
    event.preventDefault();
    const plan = createMemorizationPlan({
      title: title.trim() || (selectedSurah ? "Mémorisation · " + selectedSurah.englishName : "Mon parcours de mémorisation"),
      surahNum,
      startAyat,
      endAyat,
      dailyTarget: config.allowCustomTargets ? dailyTarget : config.dailyTarget,
      profile: uxMode,
    });
    if (!plan) {
      setNotice("Vérifiez la plage choisie ou le nombre de parcours actifs (maximum 12).");
      return;
    }
    setSelectedPlanId(plan.id);
    setTitle("");
    setNotice("Parcours créé : ses ayats sont ajoutés à votre file de révision.");
    refresh();
  };

  const handleReview = (quality) => {
    if (!currentReview) return;
    recordAyatReview({
      surahNum: currentReview.surahNum,
      ayatNum: currentReview.ayatNum,
      quality,
      source: "memorization-plan",
    });
    setRevealed(false);
    setNotice(quality < 3 ? "Ayat à retravailler : il reviendra dans votre calendrier." : "Révision enregistrée. Le prochain ayat est prêt.");
    refresh();
  };

  const updatePlanStatus = (plan, status) => {
    updateMemorizationPlan(plan.id, { status });
    refresh();
  };

  const accent = profile.colorTheme?.accent || "var(--gold2)";
  const gradeLabels = uxMode === "child"
    ? [{ quality: 1, label: "Encore" }, { quality: 3, label: "Un peu dur" }, { quality: 4, label: "Réussi" }, { quality: 5, label: "Facile !" }]
    : [{ quality: 1, label: "À revoir" }, { quality: 3, label: "Difficile" }, { quality: 4, label: "Bien" }, { quality: 5, label: "Facile" }];

  return (
    <section className={"memorization-plan-panel ux-training-" + (uxMode || "standard")} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
      <div style={{ ...cardStyle, borderColor: profile.colorTheme?.cardBorder || "var(--border2)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ minWidth: 0, flex: "1 1 270px" }}>
            <div style={{ color: accent, fontSize: 11, letterSpacing: 1.3, fontWeight: 800, textTransform: "uppercase" }}>🧠 MÉMORISATION PAR AYAT</div>
            <h2 style={{ margin: "6px 0", fontSize: 20 }}>Vos parcours personnalisés</h2>
            <p style={{ ...muted, margin: 0 }}>
              {uxMode === "child"
                ? "Choisis une petite partie, récite-la, puis découvre si tu la connais."
                : uxMode === "beginner"
                  ? "Crée un parcours guidé. QuranAI planifie les reprises de chaque ayat séparément."
                  : uxMode === "expert"
                    ? "Pilotez vos plages, vos objectifs et la consolidation individuelle de chaque ayat."
                    : "Organisez vos plages de mémorisation et révisez chaque ayat au bon moment."}
            </p>
          </div>
          <div style={{ ...cardStyle, padding: "9px 13px", textAlign: "center", minWidth: 110 }}>
            <div style={{ fontSize: 25, fontWeight: 800, color: accent }}>{getDueAyatReviews(state, new Date()).length}</div>
            <div style={muted}>ayats dus</div>
          </div>
        </div>

        <form onSubmit={handleCreatePlan} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))", gap: 9, marginTop: 16 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 5, ...muted }}>
            <span>Parcours</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder={selectedSurah ? "Mémorisation · " + selectedSurah.englishName : "Nom du parcours"} style={{ width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text1)" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 5, ...muted }}>
            <span>Sourate</span>
            <select value={surahNum} onChange={(event) => { const nextSurah = Number(event.target.value); const nextInfo = surahs.find((item) => Number(item.number) === nextSurah); setSurahNum(nextSurah); setStartAyat(1); setEndAyat(Math.min(7, Number(nextInfo?.numberOfAyahs) || 286)); }} style={{ width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text1)" }}>
              {surahs.map((surah) => <option key={surah.number} value={surah.number}>{surah.number}. {surah.englishName || surah.name}</option>)}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 5, ...muted }}>
            <span>Du ayat</span>
            <input type="number" min="1" max={selectedSurah?.numberOfAyahs || 286} value={startAyat} onChange={(event) => { const maximum = Number(selectedSurah?.numberOfAyahs) || 286; const next = Math.min(maximum, Math.max(1, Number(event.target.value) || 1)); setStartAyat(next); if (endAyat < next) setEndAyat(next); }} style={{ width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text1)" }} />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 5, ...muted }}>
            <span>Au ayat</span>
            <input type="number" min={startAyat} max={selectedSurah?.numberOfAyahs || 286} value={endAyat} onChange={(event) => setEndAyat(Math.min(Number(selectedSurah?.numberOfAyahs) || 286, Math.max(startAyat, Number(event.target.value) || startAyat)))} style={{ width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text1)" }} />
          </label>
          {config.allowCustomTargets && (
            <label style={{ display: "flex", flexDirection: "column", gap: 5, ...muted }}>
              <span>Objectif quotidien</span>
              <input type="number" min="1" max="50" value={dailyTarget} onChange={(event) => setDailyTarget(Math.max(1, Math.min(50, Number(event.target.value) || 1)))} style={{ width: "100%", boxSizing: "border-box", padding: 9, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text1)" }} />
            </label>
          )}
          <button type="submit" disabled={!surahs.length} style={{ ...actionStyle, alignSelf: "end", minHeight: 39 }}>＋ Créer le parcours</button>
        </form>
        <p style={{ ...muted, margin: "8px 0 0" }}>Chaque parcours couvre jusqu'à 286 ayats d'une sourate. Vos calendriers restent distincts par ayat, même lorsque plusieurs parcours se recoupent.</p>
        {notice && <p role="status" aria-live="polite" style={{ color: accent, margin: "10px 0 0", fontSize: 12 }}>{notice}</p>}
      </div>

      {plans.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 230px), 1fr))", gap: 10 }}>
          {plans.map((plan) => {
            const stats = getMemorizationPlanStats(plan, state);
            const surah = surahs.find((item) => Number(item.number) === plan.surahNum);
            return (
              <article key={plan.id} style={{ ...cardStyle, borderColor: selectedPlanId === plan.id ? accent : "var(--border2)", opacity: plan.status === "paused" ? 0.75 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{plan.title}</strong>
                  <span style={{ ...muted, whiteSpace: "nowrap" }}>{plan.status === "active" ? "Actif" : "En pause"}</span>
                </div>
                <div style={muted}>{surah?.englishName || "Sourate " + plan.surahNum} · ayats {plan.startAyat}–{plan.endAyat}</div>
                <div style={{ height: 7, borderRadius: 10, background: "var(--surface3)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: stats.progress + "%", background: accent, borderRadius: 10 }} />
                </div>
                <div style={{ ...muted, display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span>{stats.studied}/{stats.total} travaillés</span>
                  <span>{stats.mastered} maîtrisés · {stats.due} à revoir</span>
                </div>
                <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 4 }}>
                  <button type="button" onClick={() => { setSelectedPlanId(plan.id); setNotice("Parcours sélectionné."); }} disabled={plan.status !== "active"} style={actionStyle}>Réviser ce parcours</button>
                  <button type="button" onClick={() => updatePlanStatus(plan, plan.status === "active" ? "paused" : "active")} style={{ ...actionStyle, borderColor: "var(--border2)", background: "transparent", color: "var(--text2)" }}>{plan.status === "active" ? "Mettre en pause" : "Reprendre"}</button>
                </div>
                {config.showAyatAnalytics && <div style={muted}>Objectif : {plan.dailyTarget} ayats/jour · progression maîtrisée : {stats.progress}%</div>}
              </article>
            );
          })}
        </div>
      )}

      <div style={{ ...cardStyle, borderColor: dueReviews.length ? accent : "var(--border2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div>
            <strong>{selectedPlan ? "Révision · " + selectedPlan.title : "File de révision des ayats"}</strong>
            <div style={muted}>{dueReviews.length ? dueReviews.length + " ayat(s) dans cette séance" : "Aucun ayat échu : votre prochain passage sera planifié automatiquement."}</div>
          </div>
          {selectedPlanId && <button type="button" onClick={() => setSelectedPlanId(null)} style={{ ...actionStyle, borderColor: "var(--border2)", background: "transparent", color: "var(--text2)" }}>Toutes les révisions</button>}
        </div>

        {currentReview ? (
          <div style={{ marginTop: 13, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 10 }}>
            <div style={{ textAlign: "center", borderRadius: 10, background: "var(--surface3)", padding: 12 }}>
              <div style={muted}>Sourate {currentReview.surahNum} · Ayat {currentReview.ayatNum}</div>
              <div dir="rtl" lang="ar" style={{ fontFamily: "'Amiri Quran', serif", fontSize: uxMode === "child" ? 23 : 27, lineHeight: 1.9, color: "var(--text1)", minHeight: 44 }}>
                {!revealed ? "اقرأ من ذاكرتك ثم اكشف النص" : (loadingText ? "…" : (ayatText || "Texte non disponible hors ligne."))}
              </div>
              {!revealed && <button type="button" onClick={() => setRevealed(true)} style={actionStyle}>Afficher le texte après récitation</button>}
              {revealed && <div style={{ ...muted, marginTop: 6 }}>Évaluez honnêtement votre rappel pour calculer la prochaine révision.</div>}
            </div>
            {revealed && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8 }}>
                {gradeLabels.map((grade) => (
                  <button key={grade.quality} type="button" onClick={() => handleReview(grade.quality)} style={actionStyle}>{grade.label}</button>
                ))}
              </div>
            )}
            {config.showAyatAnalytics && (
              <div style={muted}>
                Répétitions réussies : {currentReview.repetition} · Intervalle actuel : {currentReview.intervalDays} j · Difficulté : {currentReview.lapses} échec(s)
              </div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
