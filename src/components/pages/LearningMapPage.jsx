import { fetchSurahDefault } from "../../utils/reciterAudio.js";
import React, { useState, useMemo, useCallback, useEffect } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { getTrainingProfileConfig, readTrainingState } from "../../utils/trainingEngine.js";
import { SurahProgressInsights } from "./SurahProgressInsights.jsx";
import { computeMastery, masteryColor } from "../common/Mastery.jsx";
import { filterAndSortLearningSurahs, getSurahLearningStatus, LEARNING_MAP_STATUS_META } from "../../utils/learningMap.js";
import { SurahAyatsMasteryRibbon } from "../common/SurahAyatsMasteryRibbon.jsx";
import { REVISION_LEVEL_LEGEND } from "../../utils/ayatRevisionLevel.js";

export function LearningMapPage({ surahs, learnData, surahTextCache = {}, onNavigate, setLData = null }) {
  const [selectedSns, setSelectedSns] = useState(new Set()); // selected / expanded surahs
  const [pageData, setPageData] = useState({}); // sn -> [{numberInSurah, page, text}]
  const [filterMode, setFilterMode] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState("number");
  const [viewMode, setViewMode] = useState("map"); // "map" | "list"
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

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:14, padding:'12px 0' }}>
      {/* Global learning snapshot */}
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

      {/* Progress bar overall */}
      <div style={{ height:6, borderRadius:3, background:'var(--surface3)', overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${globalMastery}%`,
          background: `linear-gradient(90deg, var(--teal), ${masteryColor(globalMastery)})`, borderRadius:3, transition:'width .5s' }} />
      </div>

      {/* Filter Mode Buttons, Search & Selection controls */}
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
            {[{ id: "map", label: "▦ Carte" }, { id: "list", label: "☷ Liste" }].map(mode => (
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

      {viewMode === "map" && (
        <section aria-label="Carte interactive des sourates" style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px", border: "1px solid var(--border2)", borderRadius: 14, background: "var(--surface2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 15 }}>Carte d'apprentissage</h3>
              <p style={{ margin: "3px 0 0", color: "var(--text3)", fontSize: 11 }}>Chaque tuile représente une sourate. La couleur indique son état.</p>
            </div>
            <span style={{ fontSize: 10, color: "var(--text3)" }}>{displayedSurahs.length} / {surahs.length} sourates affichées</span>
          </div>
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

          {selectedSns.size > 0 && surahStats.filter(s => selectedSns.has(s.sn)).map((surah) => {
            const si = surahs.find(s => s.number === surah.sn);
            const meta = LEARNING_MAP_STATUS_META[surah.status] || LEARNING_MAP_STATUS_META.notStarted;
            return (
              <article key={surah.sn} style={{ padding: "12px", borderRadius: 11, border: "1px solid " + meta.border, background: "rgba(0,0,0,.08)", display: "flex", flexDirection: "column", gap: 9 }}>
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
                {onNavigate && <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="button" onClick={() => onNavigate(surah.sn, 1)} style={{ border: "1px solid var(--teal)", background: "rgba(62,184,160,.12)", color: "var(--teal2)", borderRadius: 8, padding: "8px 11px", fontWeight: 700, fontSize: 11, cursor: "pointer" }}>Ouvrir la sourate dans le Coran →</button>
                </div>}
              </article>
            );
          })}
        </section>
      )}

      {/* Legend showing all revision levels */}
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

      {/* Detailed accordion list */}
      {viewMode === "list" && <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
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
                </div>
              )}
            </div>
          );
        })}
      </div>}
    </div>
  );
}



// ─── RevisionPage ─────────────────────────────────────────────────────────────
// Page dédiée à la révision de tous les ayats marqués comme appris.
// Pour chaque ayat, on propose l'exercice d'écriture (RevisionEcritureMode)
// directement sur cette page, sans ouvrir le submenu.
