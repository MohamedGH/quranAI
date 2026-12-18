import { fetchSurahDefault } from "../../utils/reciterAudio.js";
import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { getTrainingProfileConfig, readTrainingState } from "../../utils/trainingEngine.js";
import { SurahProgressInsights } from "./SurahProgressInsights.jsx";
import { computeMastery, masteryColor } from "../common/Mastery.jsx";
import { filterAndSortLearningSurahs, getSurahLearningStatus, getSurahComparisonMetrics, LEARNING_MAP_STATUS_META } from "../../utils/learningMap.js";
import { SurahAyatsMasteryRibbon } from "../common/SurahAyatsMasteryRibbon.jsx";
import { REVISION_LEVEL_LEGEND } from "../../utils/ayatRevisionLevel.js";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";

export function LearningMapPage({ surahs, learnData, surahTextCache = {}, onNavigate, setLData = null }) {
  const [selectedSns, setSelectedSns] = useState(new Set()); // selected / expanded surahs
  const [mapCollapsed, setMapCollapsed] = useState(false);
  const selectedSurahDetailRef = useRef(null);
  const [pageData, setPageData] = useState({}); // sn -> [{numberInSurah, page, text}]
  const [filterMode, setFilterMode] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState("number");
  const [viewMode, setViewMode] = useState("map"); // "map" | "list" | "compare"
  const [comparisonSns, setComparisonSns] = useState([]);
  const [comparisonPeriod, setComparisonPeriod] = useState(30);
  const uxMode = useSelector(sel.uxMode);
  const profileConfig = useMemo(() => getTrainingProfileConfig(uxMode), [uxMode]);
  const [trainingState, setTrainingState] = useState(() => readTrainingState());

  useEffect(() => {
    const refreshTraining = () => setTrainingState(readTrainingState());
    if (typeof window !== "undefined") {
      window.addEventListener("quran:training-updated", refreshTraining);
      window.addEventListener("storage", refreshTraining);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("quran:training-updated", refreshTraining);
        window.removeEventListener("storage", refreshTraining);
      }
    };
  }, []);

  // Compute per-surah stats with mastery and toRevise breakdown
  const surahStats = useMemo(() => {
    return surahs.map(s => {
      const total = s.numberOfAyahs || 0;
      let learned = 0;
      let toReviseCount = 0;
      let perfect = 0;
      let questioned = 0;
      let started = 0;
      let sumAyatMastery = 0;

      for (let a = 1; a <= total; a++) {
        const k = `${s.number}:${a}`;
        const ld = learnData[k];
        const text = surahTextCache[s.number]?.[a] || (pageData[s.number]?.find(x => x.numberInSurah === a)?.text);
        if (ld) {
          if (ld.learned) learned++;
          if (ld.toRevise) toReviseCount++;
          const attempts = ld.writingAttempts || [];
          if (ld.learned && attempts.some(att => att.score === 100)) perfect++;
          const hasQuestionScores = Boolean(ld.questionScores && Object.keys(ld.questionScores).length > 0);
          if (hasQuestionScores) questioned++;
          const memorisation = ld.memorisationState || {};
          if (ld.learned || ld.toRevise || (ld.parts || []).length > 0 || Object.keys(ld.wordsLearned || {}).length > 0 || (memorisation.learnedWordIndices || []).length > 0 || (memorisation.verifiedWordIndices || []).length > 0 || attempts.length > 0 || (ld.readCount || 0) > 0 || ld.firstContact || hasQuestionScores) started++;
        }
        sumAyatMastery += computeMastery(ld, text);
      }

      const masteryPct = total > 0 ? Math.min(100, Math.round(sumAyatMastery / total)) : 0;

      const stats = {
        sn: s.number,
        name: s.name,
        ename: s.englishName,
        revelationType: s.revelationType || null,
        total,
        learned,
        toReviseCount,
        perfect,
        questioned,
        started,
        masteryPct
      };
      return { ...stats, status: getSurahLearningStatus(stats) };
    });
  }, [surahs, learnData, surahTextCache, pageData]);

  useEffect(() => {
    if (!mapCollapsed || selectedSns.size === 0) return;
    const frame = requestAnimationFrame(() => {
      const node = selectedSurahDetailRef.current;
      if (!node) return;
      const top = node.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [mapCollapsed, selectedSns]);

  const toggleSn = (sn) => setSelectedSns(prev => {
    const next = new Set(prev);
    if (next.has(sn)) next.delete(sn); else next.add(sn);
    return next;
  });

  // Fetch page mapping and text when a surah is expanded
  const ensurePageData = useCallback((sn) => {
    if (pageData[sn]) return;
    fetchSurahDefault(sn).then(ayahs => {
      setPageData(p => ({
        ...p,
        [sn]: ayahs.map(a => ({ numberInSurah: a.numberInSurah, page: a.page, text: a.text }))
      }));
    }).catch(() => {});
  }, [pageData]);

  const handleSelectAll = () => {
    // Do not launch 114 network requests at once. The ayat details remain lazy-loaded.
    setSelectedSns(new Set(surahs.map(s => s.number)));
  };

  const handleClearAll = () => setSelectedSns(new Set());

  const totalLearned   = surahStats.reduce((a, s) => a + s.learned, 0);
  const totalAyat      = surahStats.reduce((a, s) => a + s.total, 0);
  const totalToRevise  = surahStats.reduce((a, s) => a + s.toReviseCount, 0);
  const totalQuestion  = surahStats.reduce((a, s) => a + s.questioned, 0);
  const globalMastery  = totalAyat > 0
    ? Math.round(surahStats.reduce((a, s) => a + (s.masteryPct * s.total), 0) / totalAyat)
    : 0;
  const statusCounts = useMemo(() => ({
    toRevise: surahStats.filter(s => s.status === "toRevise").length,
    mastered: surahStats.filter(s => s.status === "mastered").length,
    inProgress: surahStats.filter(s => s.status === "inProgress").length,
    notStarted: surahStats.filter(s => s.status === "notStarted").length,
  }), [surahStats]);
  const displayedSurahs = useMemo(
    () => filterAndSortLearningSurahs(surahStats, { filterMode, searchQuery, sortMode }),
    [surahStats, filterMode, searchQuery, sortMode]
  );
  const comparisonRows = useMemo(
    () => getSurahComparisonMetrics(surahStats, trainingState, learnData, new Date(), comparisonPeriod),
    [surahStats, trainingState, learnData, comparisonPeriod]
  );
  const comparisonItems = useMemo(
    () => comparisonSns.map((sn) => comparisonRows.find((item) => item.sn === sn)).filter(Boolean),
    [comparisonSns, comparisonRows]
  );
  const bestComparisonValues = useMemo(() => ({
    masteryPct: Math.max(-1, ...comparisonItems.map((item) => item.masteryPct)),
    regularityPct: Math.max(-1, ...comparisonItems.map((item) => item.regularityPct ?? -1)),
    memorizationRatePerWeek: Math.max(-1, ...comparisonItems.map((item) => item.memorizationRatePerWeek ?? -1)),
  }), [comparisonItems]);
  const toggleComparisonSurah = (sn) => {
    setComparisonSns((current) => {
      if (current.includes(sn)) return current.filter((value) => value !== sn);
      if (current.length >= 5) return current;
      return [...current, sn];
    });
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14, padding:'12px 0' }}>
      {/* Global learning snapshot */}
      <EditableUiSlot elementId="learningMapOverview" inline={false} className="ui-edit-header-container">
      <section style={{ display: "flex", flexDirection: "column", gap: 10, padding: "clamp(14px, 2.5vw, 20px)", borderRadius: 16, border: "1px solid var(--border2)", background: "linear-gradient(135deg, rgba(62,184,160,.08), rgba(201,168,76,.045))" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 1.5, color: "var(--teal2)", fontWeight: 800, textTransform: "uppercase" }}>Visualisation de l'apprentissage</div>
            <h2 style={{ margin: "5px 0", fontSize: "clamp(19px, 3vw, 25px)", color: "var(--text1)" }}>Votre carte des sourates</h2>
            <p style={{ margin: 0, color: "var(--text3)", fontSize: 12, lineHeight: 1.5 }}>Explorez les 114 sourates, repérez les acquis et identifiez les prochaines révisions.</p>
          </div>
          <div style={{ padding: "9px 13px", borderRadius: 12, background: "var(--surface2)", border: "1px solid var(--border2)", textAlign: "center", minWidth: 100 }}>
            <div style={{ fontSize: 25, fontWeight: 800, color: masteryColor(globalMastery) }}>{globalMastery}%</div>
            <div style={{ fontSize: 9, color: "var(--text3)" }}>Maîtrise globale</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 112px), 1fr))", gap: 8 }}>
          {[
            { label: "Ayats appris", value: totalLearned + "/" + totalAyat, color: "var(--teal2)" },
            { label: "Ayats à réviser", value: totalToRevise, color: totalToRevise ? "#ff7eb3" : "var(--text3)" },
            { label: "Sourates maîtrisées", value: statusCounts.mastered, color: "var(--green)" },
            { label: "Sourates engagées", value: surahStats.length - statusCounts.notStarted, color: "var(--gold2)" },
            { label: "Ayats évalués", value: totalQuestion, color: "var(--text2)" },
          ].map((item) => (
            <div key={item.label} style={{ padding: "10px 11px", borderRadius: 10, background: "var(--surface2)", border: "1px solid var(--border)", minWidth: 0 }}>
              <div style={{ color: item.color, fontSize: 19, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{item.value}</div>
              <div style={{ color: "var(--text3)", fontSize: 10, marginTop: 2 }}>{item.label}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", height: 8, gap: 2, overflow: "hidden", borderRadius: 8, background: "var(--surface3)" }} aria-label="Répartition des sourates par état d'apprentissage">
          {[
            { id: "mastered", count: statusCounts.mastered, color: "var(--green)" },
            { id: "inProgress", count: statusCounts.inProgress, color: "var(--teal)" },
            { id: "toRevise", count: statusCounts.toRevise, color: "#ff7eb3" },
            { id: "notStarted", count: statusCounts.notStarted, color: "var(--border2)" },
          ].filter(item => item.count > 0).map(item => (
            <div key={item.id} title={item.id + " : " + item.count} style={{ width: (item.count / Math.max(1, surahStats.length) * 100) + "%", background: item.color, transition: "width .3s" }} />
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", color: "var(--text3)", fontSize: 10 }}>
          <span>{statusCounts.mastered} maîtrisées</span>
          <span>{statusCounts.inProgress} en cours</span>
          <span>{statusCounts.toRevise} à réviser</span>
          <span>{statusCounts.notStarted} à découvrir</span>
        </div>
      </section>
      </EditableUiSlot>

      {/* Progress bar overall */}
      <EditableUiSlot elementId="learningMapProgress" inline={false}>
      <div style={{ height:6, borderRadius:3, background:'var(--surface3)', overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${globalMastery}%`,
          background: `linear-gradient(90deg, var(--teal), ${masteryColor(globalMastery)})`, borderRadius:3, transition:'width .5s' }} />
      </div>
      </EditableUiSlot>

      {/* Filter Mode Buttons, Search & Selection controls */}
      <EditableUiSlot elementId="learningMapFilters" inline={false} className="ui-edit-header-container">
      <div style={{ display:'flex', gap:8, alignItems:'center', justifyContent:'space-between', flexWrap:'wrap' }}>
        {/* Filter Pills */}
        <div style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap' }}>
          {[
            { id: "all", label: `TOUTES (${surahs.length})` },
            { id: "notStarted", label: `À DÉCOUVRIR (${statusCounts.notStarted})` },
            { id: "inProgress", label: `EN COURS (${statusCounts.inProgress})` },
            { id: "mastered", label: `MAÎTRISÉES (${statusCounts.mastered})` },
            { id: "toRevise", label: `🔖 À RÉVISER (${statusCounts.toRevise})`, color: '#ff7eb3' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterMode(tab.id)}
              style={{
                fontSize: 8.5,
                letterSpacing: 1,
                padding: '5px 11px',
                borderRadius: 6,
                border: `1px solid ${filterMode === tab.id ? (tab.color || 'var(--teal)') : 'var(--border2)'}`,
                background: filterMode === tab.id ? (tab.color ? 'rgba(255,126,179,0.18)' : 'rgba(62,184,160,.14)') : 'transparent',
                color: filterMode === tab.id ? (tab.color || 'var(--teal2)') : 'var(--text3)',
                fontFamily: "'Cinzel',serif",
                cursor: 'pointer',
                transition: 'all .15s'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search, sort and view controls */}
        <div style={{ display:'flex', gap:6, alignItems:'center', flexWrap:'wrap' }}>
          <input
            type="text"
            placeholder="🔍 Chercher sourate (nom, n°)..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              padding: '4px 9px',
              fontSize: 8.5,
              background: 'var(--surface2)',
              border: '1px solid var(--border2)',
              borderRadius: 6,
              color: 'var(--text)',
              width: 170,
              fontFamily: "'Cinzel',serif",
            }}
          />

          <select aria-label="Trier les sourates" value={sortMode} onChange={event => setSortMode(event.target.value)} style={{ padding: "5px 8px", fontSize: 10, borderRadius: 6, border: "1px solid var(--border2)", background: "var(--surface2)", color: "var(--text1)" }}>
            <option value="number">Ordre du Coran</option>
            <option value="masteryAsc">Maîtrise croissante</option>
            <option value="masteryDesc">Maîtrise décroissante</option>
            <option value="revisionDesc">Plus à réviser</option>
          </select>
          <div role="group" aria-label="Mode d’affichage" style={{ display: "flex", gap: 3, padding: 3, borderRadius: 8, border: "1px solid var(--border2)", background: "var(--surface2)" }}>
            {[{ id: "map", label: "▦ Carte" }, { id: "list", label: "☷ Liste" }, { id: "compare", label: "⇄ Comparer" }].map(mode => (
              <button key={mode.id} type="button" aria-pressed={viewMode === mode.id} onClick={() => setViewMode(mode.id)} style={{ padding: "6px 9px", border: 0, borderRadius: 6, background: viewMode === mode.id ? "rgba(62,184,160,.18)" : "transparent", color: viewMode === mode.id ? "var(--teal2)" : "var(--text3)", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>{mode.label}</button>
            ))}
          </div>
          {viewMode === "list" && <button
            onClick={() => {
              if (selectedSns.size > 0) {
                handleClearAll();
              } else {
                handleSelectAll();
              }
            }}
            style={{
              fontSize: 7.5,
              letterSpacing: 1,
              padding: '4px 9px',
              borderRadius: 6,
              border: '1px solid var(--teal)',
              background: 'rgba(62,184,160,.08)',
              color: 'var(--teal2)',
              fontFamily: "'Cinzel',serif",
              cursor: 'pointer'
            }}
          >
            {selectedSns.size > 0 ? "TOUT RÉDUIRE" : "DÉPLIER TOUT"}
          </button>}
        </div>
      </div>
      </EditableUiSlot>

      {viewMode === "compare" && (
        <EditableUiSlot elementId="learningMapComparison" inline={false}>
        <section aria-label="Comparateur de progression des sourates" style={{ display: "flex", flexDirection: "column", gap: 13, padding: "13px", border: "1px solid var(--border2)", borderRadius: 14, background: "var(--surface2)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>Comparer plusieurs sourates</h3>
              <p style={{ margin: "4px 0 0", color: "var(--text3)", fontSize: 11, lineHeight: 1.5 }}>Choisissez de 2 à 5 sourates. La régularité et la vitesse utilisent la même période pour chaque sourate.</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <label htmlFor="surah-comparison-period" style={{ color: "var(--text2)", fontSize: 10 }}>Période</label>
              <select id="surah-comparison-period" value={comparisonPeriod} onChange={(event) => setComparisonPeriod(Number(event.target.value))} style={{ border: "1px solid var(--border2)", borderRadius: 7, padding: "6px 8px", color: "var(--text1)", background: "var(--surface3)", fontSize: 10 }}>
                <option value={30}>30 derniers jours</option>
                <option value={60}>60 derniers jours</option>
                <option value={90}>90 derniers jours</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ color: "var(--text1)", fontSize: 11 }}>Sélection des sourates · {comparisonSns.length}/5</strong>
            <button type="button" onClick={() => setComparisonSns([])} disabled={comparisonSns.length === 0} style={{ border: "1px solid var(--border2)", borderRadius: 7, padding: "6px 9px", background: "transparent", color: "var(--text2)", cursor: comparisonSns.length ? "pointer" : "not-allowed", opacity: comparisonSns.length ? 1 : .45, fontSize: 10 }}>Effacer la sélection</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 185px), 1fr))", gap: 7 }}>
            {displayedSurahs.map((surah) => {
              const checked = comparisonSns.includes(surah.sn);
              const limitReached = comparisonSns.length >= 5 && !checked;
              const meta = LEARNING_MAP_STATUS_META[surah.status] || LEARNING_MAP_STATUS_META.notStarted;
              return (
                <label key={surah.sn} style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, padding: "9px 10px", borderRadius: 9, border: "1px solid " + (checked ? "var(--teal)" : "var(--border2)"), background: checked ? "rgba(62,184,160,.09)" : "var(--surface3)", opacity: limitReached ? .45 : 1, cursor: limitReached ? "not-allowed" : "pointer" }}>
                  <input type="checkbox" checked={checked} disabled={limitReached} onChange={() => toggleComparisonSurah(surah.sn)} style={{ accentColor: "var(--teal)", flexShrink: 0 }} />
                  <span style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1, gap: 2 }}>
                    <strong style={{ color: "var(--text1)", fontSize: 10, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{surah.sn}. {surah.ename}</strong>
                    <span style={{ color: "var(--text3)", fontSize: 9 }}>{surah.learned}/{surah.total} ayats appris</span>
                  </span>
                  <span style={{ color: meta.color, fontSize: 10, fontWeight: 800, flexShrink: 0 }}>{surah.masteryPct}%</span>
                </label>
              );
            })}
          </div>
          {displayedSurahs.length === 0 && <p style={{ color: "var(--text3)", fontSize: 11, textAlign: "center" }}>Aucune sourate ne correspond aux filtres.</p>}

          {comparisonItems.length < 2 ? (
            <div style={{ padding: "20px 12px", border: "1px dashed var(--border2)", borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 22, marginBottom: 5 }}>⇄</div>
              <strong style={{ color: "var(--text1)", fontSize: 12 }}>Sélectionnez au moins deux sourates</strong>
              <p style={{ margin: "5px auto 0", maxWidth: 440, color: "var(--text3)", fontSize: 10, lineHeight: 1.5 }}>Vous pourrez alors comparer leur maîtrise actuelle, leurs jours de révision et les ayats nouvellement mémorisés par semaine.</p>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ color: "var(--text1)", fontSize: 12 }}>Résultats comparés</strong>
                <span style={{ color: "var(--text3)", fontSize: 9 }}>Période commune : {comparisonPeriod} jours · classement indépendant par indicateur</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 9 }}>
                {comparisonItems.map((item) => {
                  const isBest = (key, value) => value !== null && value !== undefined && value >= 0 && value === bestComparisonValues[key];
                  const metric = (label, key, value, display, detail, scale = 100) => (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 5 }}>
                        <span style={{ color: "var(--text3)", fontSize: 9 }}>{label}</span>
                        <strong style={{ color: "var(--text1)", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>{display}</strong>
                      </div>
                      <div style={{ height: 6, overflow: "hidden", borderRadius: 5, background: "var(--surface3)" }}>
                        <div style={{ height: "100%", width: value === null || value === undefined ? "0%" : Math.max(0, Math.min(100, (value / Math.max(1, scale)) * 100)) + "%", borderRadius: 5, background: "var(--teal2)" }} />
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 5 }}>
                        <span style={{ color: "var(--text3)", fontSize: 8 }}>{detail}</span>
                        {isBest(key, value) && <span style={{ color: "var(--gold2)", fontSize: 8, fontWeight: 800 }}>MEILLEUR RÉSULTAT</span>}
                      </div>
                    </div>
                  );
                  const speedScale = Math.max(1, ...comparisonItems.map((entry) => entry.memorizationRatePerWeek || 0));
                  return (
                    <article key={item.sn} style={{ display: "flex", flexDirection: "column", gap: 11, padding: "12px", borderRadius: 11, border: "1px solid var(--border2)", background: "var(--surface3)", minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ color: "var(--text3)", fontSize: 9 }}>Sourate {item.sn}</div>
                          <strong style={{ color: "var(--text1)", fontSize: 14, display: "block", overflowWrap: "anywhere" }}>{item.ename}</strong>
                          <span lang="ar" dir="rtl" style={{ color: "var(--gold2)", fontSize: 15, fontFamily: "'Amiri Quran',serif" }}>{item.name}</span>
                        </div>
                        <button type="button" aria-label={"Retirer " + item.ename + " de la comparaison"} onClick={() => toggleComparisonSurah(item.sn)} style={{ border: "1px solid var(--border2)", borderRadius: 6, padding: "4px 7px", background: "transparent", color: "var(--text3)", cursor: "pointer", flexShrink: 0 }}>✕</button>
                      </div>
                      {metric("Maîtrise actuelle", "masteryPct", item.masteryPct, item.masteryPct + "%", item.learned + " / " + item.total + " ayats appris")}
                      {metric("Régularité des révisions", "regularityPct", item.regularityPct, item.regularityPct === null ? "Non disponible" : item.regularityPct + "%", item.regularityPct === null ? "Aucune trace datée" : item.reviewDays + " jour(s) de révision sur " + comparisonPeriod)}
                      {metric("Vitesse de mémorisation", "memorizationRatePerWeek", item.memorizationRatePerWeek, item.memorizationRatePerWeek === null ? "Non disponible" : item.memorizationRatePerWeek.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " ayat/sem.", item.memorizationRatePerWeek === null ? "Dates de mémorisation absentes" : item.newlyLearned + " nouvel(le)(s) ayat(s) sur la période", speedScale)}
                      <div style={{ paddingTop: 7, borderTop: "1px solid var(--border2)", color: "var(--text3)", fontSize: 9 }}>
                        {item.reviewCount} révision(s) · {item.averageGapDays === null ? "intervalle non calculable" : "écart moyen : " + item.averageGapDays + " j entre jours révisés"}
                      </div>
                    </article>
                  );
                })}
              </div>
              <p style={{ margin: 0, color: "var(--text3)", fontSize: 9, lineHeight: 1.5 }}>
                La vitesse se base sur les dates de première mémorisation enregistrées par QuranAI, pas sur le nombre de simples consultations. Les indicateurs sans historique daté restent indisponibles et ne sont pas assimilés à zéro.
              </p>
            </>
          )}
        </section>
        </EditableUiSlot>
      )}

      {viewMode === "map" && (
        <EditableUiSlot elementId="learningMapCanvas" inline={false}>
        <section aria-label="Carte interactive des sourates" style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px", border: "1px solid var(--border2)", borderRadius: 14, background: "var(--surface2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15 }}>Carte d'apprentissage</h3>
              <p style={{ margin: "3px 0 0", color: "var(--text3)", fontSize: 11 }}>{mapCollapsed ? "Carte masquée · le détail des ayats reste accessible ci-dessous." : "Chaque tuile représente une sourate. La couleur indique son état."}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span style={{ fontSize: 10, color: "var(--text3)" }}>{displayedSurahs.length} / {surahs.length} sourates affichées</span>
              <button type="button" onClick={() => setMapCollapsed(value => !value)} aria-expanded={!mapCollapsed} aria-controls="learning-map-content" style={{ border: "1px solid var(--border2)", borderRadius: 7, padding: "6px 10px", background: mapCollapsed ? "rgba(62,184,160,.12)" : "var(--surface3)", color: "var(--text2)", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>{mapCollapsed ? "Afficher la carte ▾" : "Masquer la carte ▴"}</button>
            </div>
          </div>
          {!mapCollapsed && <div id="learning-map-content">
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px" }}>
            {["mastered", "inProgress", "toRevise", "notStarted"].map(id => {
              const meta = LEARNING_MAP_STATUS_META[id];
              return <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: "var(--text2)" }}><span style={{ width: 9, height: 9, borderRadius: 3, background: meta.color, border: "1px solid " + meta.border }} />{meta.label}</span>;
            })}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 88px), 1fr))", gap: 7 }}>
            {displayedSurahs.map((surah) => {
              const selected = selectedSns.has(surah.sn);
              const meta = LEARNING_MAP_STATUS_META[surah.status] || LEARNING_MAP_STATUS_META.notStarted;
              return (
                <button
                  key={surah.sn}
                  type="button"
                  aria-pressed={selected}
                  aria-label={"Sourate " + surah.sn + " " + surah.ename + ", " + meta.label + ", maîtrise " + surah.masteryPct + "%"}
                  title={"Sourate " + surah.sn + " · " + meta.label + " · " + surah.masteryPct + "% · " + surah.learned + "/" + surah.total + " ayats appris"}
                  onClick={() => {
                    setSelectedSns(new Set([surah.sn]));
                    ensurePageData(surah.sn);
                    setMapCollapsed(true);
                  }}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: 5,
                    minWidth: 0,
                    minHeight: 94,
                    padding: "8px",
                    borderRadius: 10,
                    border: "1px solid " + (selected ? "var(--gold)" : meta.border),
                    background: selected ? "rgba(201,168,76,.12)" : meta.background,
                    color: "var(--text1)",
                    cursor: "pointer",
                    textAlign: "left",
                    boxShadow: selected ? "0 0 0 2px rgba(201,168,76,.16)" : "none",
                    transition: "border-color .15s, background .15s, transform .15s",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4 }}>
                    <span style={{ color: "var(--text3)", fontSize: 9, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>#{String(surah.sn).padStart(3, "0")}</span>
                    <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: "50%", background: meta.color, flexShrink: 0 }} />
                  </span>
                  <span style={{ fontSize: 10, fontWeight: 800, lineHeight: 1.2, minHeight: 24, overflowWrap: "anywhere" }}>{surah.ename}</span>
                  <span lang="ar" dir="rtl" style={{ fontFamily: "'Amiri Quran',serif", textAlign: "right", color: "var(--gold2)", fontSize: 15, lineHeight: 1.1 }}>{surah.name}</span>
                  <span style={{ height: 4, borderRadius: 5, overflow: "hidden", background: "var(--surface3)" }}>
                    <span style={{ display: "block", height: "100%", width: surah.masteryPct + "%", borderRadius: 5, background: meta.color, transition: "width .3s" }} />
                  </span>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: 3, color: meta.color, fontSize: 9, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    <span>{surah.learned}/{surah.total}</span>
                    <span>{surah.masteryPct}%</span>
                  </span>
                  <span style={{ color: "var(--text3)", fontSize: 8, lineHeight: 1.1 }}>{meta.shortLabel}{surah.toReviseCount > 0 ? " · " + surah.toReviseCount + " ↻" : ""}</span>
                </button>
              );
            })}
          </div>
          {displayedSurahs.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: "var(--text3)", fontSize: 12 }}>Aucune sourate ne correspond à cette recherche.</div>
          )}

          </div>}

          {selectedSns.size > 0 && surahStats.filter(s => selectedSns.has(s.sn)).map((surah) => {
            const si = surahs.find(s => s.number === surah.sn);
            const meta = LEARNING_MAP_STATUS_META[surah.status] || LEARNING_MAP_STATUS_META.notStarted;
            return (
              <article key={surah.sn} ref={selectedSurahDetailRef} style={{ padding: "12px", borderRadius: 11, border: "1px solid " + meta.border, background: "rgba(0,0,0,.08)", display: "flex", flexDirection: "column", gap: 9 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ color: "var(--text3)", fontSize: 10 }}>Sourate {surah.sn} · {surah.total} ayats</div>
                    <strong style={{ fontSize: 15 }}>{surah.ename}</strong>
                    <span lang="ar" dir="rtl" style={{ marginLeft: 9, fontFamily: "'Amiri Quran',serif", color: "var(--gold2)", fontSize: 17 }}>{surah.name}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ color: meta.color, fontSize: 12, fontWeight: 800 }}>{surah.masteryPct}% · {meta.label}</span>
                    <button type="button" aria-label="Fermer le détail de la sourate" onClick={() => setSelectedSns(new Set())} style={{ border: "1px solid var(--border2)", borderRadius: 7, padding: "6px 9px", background: "transparent", color: "var(--text2)", cursor: "pointer" }}>✕</button>
                  </div>
                </div>
                <SurahAyatsMasteryRibbon
                  surah={si}
                  learnData={learnData}
                  surahTextCache={surahTextCache}
                  pageDataForSurah={pageData[surah.sn]}
                  compact={false}
                  onNavigate={onNavigate}
                  setLData={setLData}
                />
                <EditableUiSlot elementId="learningMapSurahInsights" inline={false}>
                <SurahProgressInsights
                  surahNum={surah.sn}
                  surahName={surah.ename}
                  total={surah.total}
                  learned={surah.learned}
                  masteryPct={surah.masteryPct}
                  trainingState={trainingState}
                  learnData={learnData}
                  defaultDailyTarget={profileConfig.dailyTarget}
                  allowCustomTargets={profileConfig.allowCustomTargets}
                />
                </EditableUiSlot>
                {onNavigate && <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="button" onClick={() => onNavigate(surah.sn, 1)} style={{ border: "1px solid var(--teal)", background: "rgba(62,184,160,.12)", color: "var(--teal2)", borderRadius: 8, padding: "8px 11px", fontWeight: 700, fontSize: 11, cursor: "pointer" }}>Ouvrir la sourate dans le Coran →</button>
                </div>}
              </article>
            );
          })}
        </section>
        </EditableUiSlot>
      )}

      {/* Legend showing all revision levels */}
      <EditableUiSlot elementId="learningMapLegend" inline={false}>
      <div style={{
        display:'flex',
        gap: 12,
        flexWrap:'wrap',
        padding:'8px 12px',
        background:'rgba(255,255,255,0.015)',
        borderRadius: 8,
        border:'1px solid var(--border)',
        alignItems:'center'
      }}>
        <span style={{ fontSize:7.5, letterSpacing:1, color:'var(--gold2)', fontFamily:"'Cinzel',serif", fontWeight:600 }}>
          NIVEAU DU RÉVISEUR :
        </span>
        {REVISION_LEVEL_LEGEND.map(({ id, label, bg, border, color, glow }) => (
          <div key={id} style={{ display:'flex', alignItems:'center', gap:5 }}>
            <div style={{
              width: 12,
              height: 12,
              borderRadius: 3,
              background: bg,
              border: `1.5px solid ${border}`,
              boxShadow: glow || 'none',
              flexShrink: 0
            }} />
            <span style={{ fontSize: 7.5, color: color || 'var(--text2)', letterSpacing: 0.5, fontFamily: "'Cinzel',serif" }}>
              {label}
            </span>
          </div>
        ))}
      </div>
      </EditableUiSlot>

      {/* Detailed accordion list */}
      {viewMode === "list" && (
        <EditableUiSlot elementId="learningMapList" inline={false}>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {displayedSurahs.length === 0 && (
          <div style={{ textAlign:'center', padding:'40px 20px', color:'var(--text3)', fontSize:11, letterSpacing:1 }}>
            Aucune sourate trouvée dans ce filtre.
          </div>
        )}

        {displayedSurahs.map(({ sn, name, ename, total, learned, toReviseCount, perfect, masteryPct }) => {
          const isSelected = selectedSns.has(sn);
          const si = surahs.find(s => s.number === sn);

          return (
            <div key={sn}
              style={{
                borderRadius: 10,
                border: `1px solid ${isSelected ? 'var(--teal)' : toReviseCount > 0 ? 'rgba(255,126,179,0.35)' : 'var(--border)'}`,
                background: isSelected ? 'rgba(62,184,160,.03)' : 'var(--surface2)',
                overflow: 'hidden',
                transition: 'border-color .15s, background .15s',
              }}
            >
              {/* Surah header row */}
              <div
                style={{
                  display:'flex',
                  alignItems:'center',
                  gap: 10,
                  padding:'10px 14px',
                  cursor:'pointer',
                  userSelect:'none'
                }}
                onClick={() => { toggleSn(sn); ensurePageData(sn); }}
                onMouseEnter={() => ensurePageData(sn)}
              >
                {/* Checkbox / Chevron */}
                <div style={{
                  width: 20,
                  height: 20,
                  borderRadius: 5,
                  flexShrink: 0,
                  background: isSelected ? 'var(--teal)' : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${isSelected ? 'var(--teal)' : 'var(--border2)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 10,
                  color: isSelected ? 'var(--surface)' : 'var(--text3)',
                  fontWeight: 700
                }}>
                  {isSelected ? '▲' : '▼'}
                </div>

                {/* Surah Number */}
                <div style={{
                  fontSize: 10,
                  color: 'var(--text3)',
                  fontFamily: "'Cinzel',serif",
                  fontWeight: 600,
                  width: 24,
                  flexShrink: 0
                }}>
                  #{sn}
                </div>
                
                {/* Name and English Title */}
                <div style={{ minWidth: 120, flexShrink: 0 }}>
                  <div style={{ fontSize: 11, color: 'var(--text)', fontFamily: "'Cinzel',serif", fontWeight: 700 }}>
                    {ename}
                  </div>
                  <div style={{ fontSize: 8, color: 'var(--text3)', letterSpacing: 0.5, marginTop: 1 }}>
                    {total} AYATS · {learned} APPRIS
                  </div>
                </div>

                {/* Surah Mastery Bar */}
                <div style={{ flex: 1, minWidth: 80, maxWidth: 220 }}>
                  <div style={{ height: 6, borderRadius: 3, background: 'var(--surface3)', overflow: 'hidden', marginBottom: 2 }}>
                    <div style={{
                      height: '100%',
                      width: `${masteryPct}%`,
                      borderRadius: 3,
                      background: masteryColor(masteryPct),
                      transition: 'width .3s'
                    }} />
                  </div>
                </div>

                {/* To Revise Badge if any */}
                {toReviseCount > 0 && (
                  <div style={{
                    fontSize: 8,
                    color: '#ff7eb3',
                    background: 'rgba(255, 126, 179, 0.15)',
                    border: '1px solid rgba(255, 126, 179, 0.5)',
                    padding: '2px 8px',
                    borderRadius: 6,
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 600,
                    letterSpacing: 0.5,
                    boxShadow: '0 0 6px rgba(255,126,179,0.3)',
                    flexShrink: 0
                  }}>
                    🔖 {toReviseCount} À RÉVISER
                  </div>
                )}

                {/* Mastery Percentage */}
                <div style={{ textAlign:'right', minWidth: 50, flexShrink: 0 }}>
                  <div style={{ fontSize: 12, color: masteryColor(masteryPct), fontFamily: "'Cinzel',serif", fontWeight: 700 }}>
                    {masteryPct}%
                  </div>
                  <div style={{ fontSize: 7.5, color: 'var(--text3)', letterSpacing: 0.5 }}>
                    MAÎTRISE
                  </div>
                </div>

                {/* Arabic Calligraphy Name */}
                <div style={{
                  fontFamily: "'Amiri Quran',serif",
                  fontSize: 18,
                  color: 'var(--gold)',
                  direction: 'rtl',
                  minWidth: 80,
                  textAlign: 'left',
                  flexShrink: 0
                }}>
                  {name}
                </div>
              </div>

              {/* Compact Preview Ribbon when collapsed: allows viewing all ayats colors at a glance */}
              {!isSelected && (
                <div style={{ padding: '0 14px 8px', borderTop: '1px solid rgba(255,255,255,0.03)' }}>
                  <SurahAyatsMasteryRibbon
                    surah={si}
                    learnData={learnData}
                    surahTextCache={surahTextCache}
                    pageDataForSurah={pageData[sn]}
                    compact={true}
                  />
                </div>
              )}

              {/* Expanded Detailed Ayat Mastery Ribbon: all ayats number with level-dependent color */}
              {isSelected && (
                <div style={{
                  borderTop: '1px solid var(--border)',
                  padding: '12px 14px 14px',
                  background: 'rgba(0,0,0,0.15)'
                }}>
                  <SurahAyatsMasteryRibbon
                    surah={si}
                    learnData={learnData}
                    surahTextCache={surahTextCache}
                    pageDataForSurah={pageData[sn]}
                    compact={false}
                    onNavigate={onNavigate}
                    setLData={setLData}
                  />
                  <EditableUiSlot elementId="learningMapSurahInsights" inline={false}>
                  <SurahProgressInsights
                    surahNum={sn}
                    surahName={ename}
                    total={total}
                    learned={learned}
                    masteryPct={surahStats.find((item) => item.sn === sn)?.masteryPct || 0}
                    trainingState={trainingState}
                    learnData={learnData}
                    defaultDailyTarget={profileConfig.dailyTarget}
                    allowCustomTargets={profileConfig.allowCustomTargets}
                  />
                  </EditableUiSlot>
                </div>
              )}
            </div>
          );
        })}
        </div>
        </EditableUiSlot>
      )}
    </div>
  );
}



// ─── RevisionPage ─────────────────────────────────────────────────────────────
// Page dédiée à la révision de tous les ayats marqués comme appris.
// Pour chaque ayat, on propose l'exercice d'écriture (RevisionEcritureMode)
// directement sur cette page, sans ouvrir le submenu.
