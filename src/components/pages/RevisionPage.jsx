import { LearningMapPage } from "./LearningMapPage.jsx";
import { QuestionsModePage } from "./QuestionsModePage.jsx";
import { useParams, useSearchParams } from "react-router-dom";
import { fetchSurahDefault } from "../../utils/reciterAudio.js";
import React, { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { sel } from "../../store.js";
import { RevisionEcritureMode } from "../modes/RevisionEcritureMode.jsx";
import { TajweedExercice } from "../modes/TajweedExercice.jsx";
import { ErrorBoundary } from "../common/ErrorBoundary.jsx";
import { splitArabicWords, splitArabicChars } from "../../utils/arabicUtils.js";
import { computeMastery, MasteryBar, MasteryBadge, masteryColor } from "../common/Mastery.jsx";
import { LearningEvolutionChart } from "../common/LearningEvolutionChart.jsx";
import { SurahAyatsMasteryRibbon } from "../common/SurahAyatsMasteryRibbon.jsx";
import { getAyatRevisionInfo, REVISION_LEVEL_LEGEND } from "../../utils/ayatRevisionLevel.js";
import { EditableUiSlot } from "../common/EditableUiSlot.jsx";
import { appendWordRevisionEvents } from "../../utils/toRevise.js";

export function RevisionPage({ learnData, surahs, setLData, activity = {}, goals = {}, surahTextCache = {}, onNavigate, initialFilter }) {
  const { surahNum: urlSn, rangeFrom: urlRf, rangeTo: urlRt, qIdx: urlQIdx } = useParams();
  const [searchParams] = useSearchParams();
  const trainingType = searchParams.get("trainingType");
  const [filter, setFilter]         = useState(initialFilter || "carte"); // "carte" | "exercices" | "toRevise" | "evolution" | "questions"
  const [openSurahs, setOpenSurahs] = useState({});    // surahNum → bool
  const [openAyat,   setOpenAyat]   = useState(null);  // "surahNum:ayatNum" | null
  const [ayatTab,    setAyatTab]    = useState({});    // key -> "ecriture" | "tajweed"
  const [surahSearchQuery, setSurahSearchQuery] = useState("");

  // ── Data repair: close orphaned reviseHistory entries ──────────────────────
  // Ayats where toRevise=false but reviseHistory still has an item with endDate
  // null (left open by a code path that cleared toRevise without closing it).
  useEffect(() => {
    const now = new Date().toISOString();
    Object.entries(learnData).forEach(([key, val]) => {
      if (val?.toRevise) return; // still active, nothing to fix
      const hist = val?.reviseHistory;
      if (!hist || hist.length === 0) return;
      const openIdx = hist.findIndex(e => !e.endDate);
      if (openIdx === -1) return;
      const [sn, an] = key.split(":").map(Number);
      setLData(sn, an, d => {
        const h = [...(d.reviseHistory || [])];
        const idx = h.findIndex(e => !e.endDate);
        if (idx === -1 || d.toRevise) return { ...d }; // already fixed / re-activated meanwhile — never return the frozen object as-is
        const session = h[idx];
        h[idx] = { ...session, endDate: now };
        const ayatText = surahTextCache?.[sn]?.[an] || "";
        const wordCount = ayatText.split(/\s+/).filter(Boolean).length;
        const previousRevise = session.words === "all"
          ? true
          : {
              words: Array.isArray(session.words) ? session.words : [],
              parts: Array.isArray(session.parts) ? session.parts : [],
              chars: session.chars || {},
            };
        const wordRevisionHistory = appendWordRevisionEvents({
          learnEntry: d,
          previousRevise,
          nextRevise: false,
          wordCount,
          now,
        });
        return { ...d, reviseHistory: h, wordRevisionHistory };
      });
    });
  }, []);

  // Construire la liste des ayats appris groupés par sourate
  const learnedBySurah = useMemo(() => {
    const map = {};
    Object.entries(learnData).forEach(([key, val]) => {
      if (!val?.learned) return;
      const [sn, an] = key.split(":").map(Number);
      if (!map[sn]) map[sn] = [];
      map[sn].push({ surahNum: sn, ayatNum: an, ld: val });
    });
    // Sort by surah then ayat
    Object.values(map).forEach(arr => arr.sort((a, b) => a.ayatNum - b.ayatNum));
    return map;
  }, [learnData]);

  const surahNums = Object.keys(learnedBySurah).map(Number).sort((a, b) => a - b);

  // Stats globales
  const totalLearned = useMemo(() => Object.values(learnedBySurah).reduce((s, a) => s + a.length, 0), [learnedBySurah]);
  const totalPerfect = useMemo(() =>
    Object.values(learnedBySurah).flat().filter(({ ld }) => {
      const attempts = ld.writingAttempts || [];
      return attempts.some(a => a.score === 100);
    }).length,
  [learnedBySurah]);
  const totalNone = useMemo(() =>
    Object.values(learnedBySurah).flat().filter(({ ld }) => !(ld.writingAttempts?.length > 0)).length,
  [learnedBySurah]);
  const totalToRevise = useMemo(() =>
    Object.values(learnData).filter(ld => ld?.toRevise).length,
  [learnData]);

  // Filtrage par statut de révision
  const getRevStatus = (ld) => {
    const attempts = ld.writingAttempts || [];
    if (attempts.length === 0) return "none";
    const best = Math.max(...attempts.map(a => a.score));
    if (best === 100) return "perfect";
    if (best >= 70)  return "good";
    return "bad";
  };

  const filteredBySurah = useMemo(() => {
    if (filter === "all" || filter === "exercices") return learnedBySurah;
    if (filter === "toRevise") {
      // Include ALL ayats (learned or not) that have toRevise flag
      const out = {};
      Object.entries(learnData).forEach(([key, val]) => {
        if (!val?.toRevise) return;
        const [sn, an] = key.split(":").map(Number);
        if (!out[sn]) out[sn] = [];
        out[sn].push({ surahNum: sn, ayatNum: an, ld: val });
      });
      Object.values(out).forEach(arr => arr.sort((a, b) => a.ayatNum - b.ayatNum));
      return out;
    }
    const out = {};
    surahNums.forEach(sn => {
      const arr = (learnedBySurah[sn] || []).filter(({ ld }) => {
        const st = getRevStatus(ld);
        if (filter === "perfect") return st === "perfect";
        if (filter === "todo")    return st === "bad" || st === "good";
        if (filter === "none")    return st === "none";
        return true;
      });
      if (arr.length > 0) out[sn] = arr;
    });
    return out;
  }, [filter, learnedBySurah, surahNums, learnData]);

  const filteredSurahNums = Object.keys(filteredBySurah)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((sn) => {
      const query = surahSearchQuery.trim().toLocaleLowerCase("fr");
      if (!query) return true;
      const surah = surahs.find((item) => item.number === sn);
      return String(sn).includes(query)
        || (surah?.englishName || "").toLocaleLowerCase("fr").includes(query)
        || (surah?.name || "").includes(surahSearchQuery.trim());
    });
  const visibleAyatCount = filteredSurahNums.reduce(
    (count, sn) => count + (filteredBySurah[sn]?.length || 0),
    0
  );
  const allVisibleSurahsExpanded = filteredSurahNums.length > 0
    && filteredSurahNums.every((sn) => Boolean(openSurahs[sn]));

  const toggleAllVisibleSurahs = () => {
    const shouldExpand = !allVisibleSurahsExpanded;
    setOpenSurahs((previous) => {
      const next = { ...previous };
      filteredSurahNums.forEach((sn) => { next[sn] = shouldExpand; });
      return next;
    });
  };

  const toggleSurah = (sn) => setOpenSurahs(p => ({ ...p, [sn]: !p[sn] }));
  const toggleAyat  = (key) => setOpenAyat(p => p === key ? null : key);

  // Récupérer le texte de l'ayat depuis l'API (cache local)
  const [ayatTexts, setAyatTexts] = useState({}); // "sn:an" → text
  useEffect(() => {
    const missing = [];
    filteredSurahNums.forEach(sn => {
      (filteredBySurah[sn] || []).forEach(({ ayatNum }) => {
        const k = `${sn}:${ayatNum}`;
        if (!ayatTexts[k]) missing.push({ sn, an: ayatNum, k });
      });
    });
    if (missing.length === 0) return;
    // Group by surah to batch
    const bySurah = {};
    missing.forEach(({ sn, an, k }) => { if (!bySurah[sn]) bySurah[sn] = []; bySurah[sn].push({ an, k }); });
    Object.entries(bySurah).forEach(([sn, items]) => {
      fetchSurahDefault(Number(sn))
        .then(ayahs => {
          if (!ayahs?.length) return;
          const newTexts = {};
          ayahs.forEach(a => {
            const k = `${sn}:${a.numberInSurah}`;
            newTexts[k] = a.text;
          });
          setAyatTexts(p => ({ ...p, ...newTexts }));
        })
        .catch(() => {});
    });
  }, [filteredSurahNums.join(",")]);

  // Faux objet ayat pour RevisionEcritureMode
  const makeAyat = (sn, an) => ({ numberInSurah: an, text: ayatTexts[`${sn}:${an}`] || "" });

  const statusColor = {
    perfect: "var(--green)",
    good:    "var(--gold)",
    bad:     "var(--red)",
    none:    "var(--border2)",
  };
  const statusLabel = {
    perfect: "✓ PARFAIT",
    good:    "~ BON",
    bad:     "✗ À REVOIR",
    none:    "— NON RÉVISÉ",
  };

  return (
    <div className="rev-page">
      {/* Header & live learning overview */}
      <EditableUiSlot elementId="revHeader" inline={false} className="ui-edit-header-container">
        <div className="rev-header-block">
          <EditableUiSlot elementId="revTitle" inline={true}>
            <div className="rev-heading-copy">
              <div className="rev-eyebrow">ESPACE D'ENTRAÎNEMENT</div>
              <div className="rev-title-row">
                <span className="rev-title-icon" aria-hidden="true">✏</span>
                <div>
                  <h1 className="rev-title">RÉVISION</h1>
                  <p className="rev-subtitle">Mémorisation, entraînement et suivi de maîtrise</p>
                </div>
              </div>
              <p className="rev-description">
                Retrouvez vos versets, lancez un exercice et suivez votre progression sans perdre le fil.
              </p>
            </div>
          </EditableUiSlot>
          <EditableUiSlot elementId="revStats" inline={true}>
            <div className="rev-stats-row" aria-label="Indicateurs de progression">
              {[
                { id: "exercices", icon: "📖", value: totalLearned, label: "VERS. APPRIS", color: "var(--gold2)", hint: "Voir les versets appris" },
                { id: "perfect", icon: "✓", value: totalPerfect, label: "MAÎTRISÉS", color: "var(--green2)", hint: "Voir les versets parfaits" },
                { id: "none", icon: "✎", value: totalNone, label: "À DÉBUTER", color: "var(--text2)", hint: "Voir les versets sans tentative" },
                { id: "toRevise", icon: "🔖", value: totalToRevise, label: "À RÉVISER", color: "#ff9fbd", hint: "Voir les versets à réviser" },
              ].map((stat) => (
                <button
                  key={stat.id}
                  type="button"
                  className={`rev-stat-pill${filter === stat.id ? " active" : ""}`}
                  onClick={() => setFilter(stat.id)}
                  aria-pressed={filter === stat.id}
                  title={stat.hint}
                  data-testid={`revision-stat-${stat.id}`}
                >
                  <span className="rev-stat-icon" aria-hidden="true">{stat.icon}</span>
                  <span className="rev-stat-num" style={{ color: stat.color }}>{stat.value}</span>
                  <span className="rev-stat-label">{stat.label}</span>
                </button>
              ))}
            </div>
          </EditableUiSlot>
        </div>
      </EditableUiSlot>

      {/* Main revision modes */}
      <EditableUiSlot elementId="revFilterTabs" inline={false}>
        <div className="rev-filter-row" role="tablist" aria-label="Modes de révision">
          {[
            { id:"carte", icon:"▦", label:"Carte de maîtrise" },
            { id:"exercices", icon:"✎", label:`Exercices · ${totalLearned}` },
            ...(totalToRevise > 0 || filter === "toRevise" ? [{ id:"toRevise", icon:"🔖", label:`À réviser · ${totalToRevise}`, color:"#ff9fbd" }] : []),
            { id:"evolution", icon:"↗", label:"Progression" },
            { id:"questions", icon:"?", label:"Questions" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`rev-filter-btn${filter === tab.id ? " active" : ""}`}
              style={tab.color && filter === tab.id ? { borderColor: tab.color, color: tab.color, background: "rgba(255,159,189,0.12)" } : undefined}
              onClick={() => setFilter(tab.id)}
              data-testid={`revision-tab-${tab.id}`}
            >
              <span className="rev-filter-icon" aria-hidden="true">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </EditableUiSlot>

      {filter !== "carte" && filter !== "evolution" && filter !== "questions" && (
        <div className="rev-list-toolbar" data-testid="revision-list-toolbar">
          <label className="rev-search-control">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              value={surahSearchQuery}
              onChange={(event) => setSurahSearchQuery(event.target.value)}
              placeholder="Rechercher une sourate…"
              aria-label="Rechercher une sourate par nom ou numéro"
            />
            {surahSearchQuery && (
              <button type="button" onClick={() => setSurahSearchQuery("")} aria-label="Effacer la recherche">×</button>
            )}
          </label>
          <div className="rev-list-actions">
            <div className="rev-list-counts" aria-live="polite">
              <strong>{filteredSurahNums.length}</strong><span>sourates</span>
              <i aria-hidden="true" />
              <strong>{visibleAyatCount}</strong><span>versets</span>
            </div>
            {filteredSurahNums.length > 0 && (
              <button type="button" className="rev-expand-all-btn" onClick={toggleAllVisibleSurahs} aria-expanded={allVisibleSurahsExpanded}>
                {allVisibleSurahsExpanded ? "− Tout replier" : "+ Tout déplier"}
              </button>
            )}
          </div>
        </div>
      )}

      {filter === "carte" && (
        <LearningMapPage
          surahs={surahs}
          learnData={learnData}
          surahTextCache={surahTextCache}
          onNavigate={onNavigate}
          setLData={setLData}
        />
      )}

      {filter === "evolution" && (
        <div style={{ padding: "8px 0" }}>
          <LearningEvolutionChart
            learnData={learnData}
            activity={activity}
            surahs={surahs}
            surahTextCache={surahTextCache}
            goals={goals}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {filter === "questions" && (
        <QuestionsModePage surahs={surahs} learnData={learnData} setLData={setLData}
          initialSurahNum={urlSn ? Number(urlSn) : undefined}
          initialRangeFrom={urlRf || undefined}
          initialRangeTo={urlRt || undefined}
          initialQIdx={urlQIdx ? Number(urlQIdx) : 0}
          trainingType={trainingType}
        />
      )}

      {filter !== "questions" && filter !== "carte" && filter !== "evolution" && totalLearned === 0 && !(filter === "toRevise" && totalToRevise > 0) && (
        <div className="rev-empty">
          Aucun ayat appris.<br />
          Marquez des ayats comme appris dans l'onglet CORAN ou consultez la CARTE DE MAÎTRISE pour explorer tous les versets.
        </div>
      )}

      {filter !== "questions" && filter !== "carte" && filter !== "evolution" && filteredSurahNums.length === 0 && (
        <div className="rev-empty">{surahSearchQuery.trim() ? "Aucune sourate ne correspond à cette recherche." : "Aucun verset dans ce filtre."}</div>
      )}

      {/* Surah blocks */}
      {(filter !== "questions" && filter !== "carte" && filter !== "evolution") && filteredSurahNums.map((sn, snIdx) => {
        const surahInfo  = surahs.find(s => s.number === sn);
        let ayatItems    = filteredBySurah[sn] || [];
        const isOpen     = !!openSurahs[sn];

        // Ensure clicked ayat from ribbon is displayed in ayatItems
        if (openAyat && openAyat.startsWith(`${sn}:`)) {
          const selAn = Number(openAyat.split(":")[1]);
          if (!ayatItems.some(x => x.ayatNum === selAn)) {
            ayatItems = [...ayatItems, { surahNum: sn, ayatNum: selAn, ld: learnData[openAyat] || {} }];
            ayatItems.sort((a, b) => a.ayatNum - b.ayatNum);
          }
        }

        const perfectCnt = ayatItems.filter(({ ld }) => getRevStatus(ld) === "perfect").length;
        const pct        = ayatItems.length > 0 ? Math.round((perfectCnt / ayatItems.length) * 100) : 0;
        const toReviseCount = ayatItems.filter(({ ld }) => ld?.toRevise).length;

        return (
          <div key={sn} className="rev-surah-block" style={{ marginBottom: 12 }}>
            {/* Surah header */}
            <EditableUiSlot elementId="revSurahHeaders" inline={false} showRemove={snIdx === 0} showPlaceholder={snIdx === 0}>
              <div className="rev-surah-header" role="button" tabIndex={0} onClick={() => toggleSurah(sn)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleSurah(sn); } }} aria-expanded={isOpen} aria-controls={`rev-surah-content-${sn}`} title={isOpen ? "Replier cette sourate" : "Déplier cette sourate"}>
                <div className="rev-surah-num">{sn}</div>
                <div className="rev-surah-name">
                  <div className="rev-surah-name-ar">{surahInfo?.name ?? `Sourate ${sn}`}</div>
                  <div className="rev-surah-name-en">{surahInfo?.englishName?.toUpperCase() ?? ""}</div>
                  <div className="rev-progress-bar" style={{ width: 130, marginTop: 6 }}>
                    <div className="rev-progress-fill" style={{ width:`${pct}%`, background: pct===100?"var(--green)":pct>0?"var(--gold)":"var(--border2)" }} />
                  </div>
                </div>

                {toReviseCount > 0 && (
                  <div style={{
                    fontSize: 8,
                    color: '#ff7eb3',
                    background: 'rgba(255, 126, 179, 0.15)',
                    border: '1px solid rgba(255, 126, 179, 0.4)',
                    padding: '2px 8px',
                    borderRadius: 6,
                    fontFamily: "'Cinzel',serif",
                    fontWeight: 600,
                    letterSpacing: 0.5,
                    marginRight: 6
                  }}>
                    🔖 {toReviseCount} À RÉVISER
                  </div>
                )}

                <div className="rev-surah-badge" style={{ borderColor: pct===100?"var(--green)":"var(--border2)", color: pct===100?"var(--green)":"var(--text3)" }}>
                  {perfectCnt}/{ayatItems.length} PARFAIT{perfectCnt!==1?"S":""}
                </div>
                <span className="rev-surah-chevron" aria-hidden="true">{isOpen ? "−" : "+"}</span>
              </div>
            </EditableUiSlot>

            {/* Surah Ayats Mastery Ribbon - Displaying all ayats numbers with color depending on level of reviser */}
            <div style={{ padding: isOpen ? '4px 16px 14px' : '0 16px 10px' }}>
              <SurahAyatsMasteryRibbon
                surah={surahInfo}
                learnData={learnData}
                surahTextCache={surahTextCache}
                activeAyatNum={openAyat && openAyat.startsWith(`${sn}:`) ? Number(openAyat.split(':')[1]) : null}
                compact={!isOpen}
                onSelectAyat={(sNum, an) => {
                  setOpenSurahs(p => ({ ...p, [sNum]: true }));
                  setOpenAyat(`${sNum}:${an}`);
                  setTimeout(() => {
                    const el = document.getElementById(`rev-card-${sNum}-${an}`);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 80);
                }}
                onNavigate={onNavigate}
                setLData={setLData}
              />
            </div>

            {/* Ayat list */}
            {isOpen && (
              <div id={`rev-surah-content-${sn}`} className="rev-ayat-grid">
                {ayatItems.map(({ surahNum: sNum, ayatNum: an, ld }) => {
                  const key        = `${sNum}:${an}`;
                  const attempts   = ld.writingAttempts || [];
                  const best       = attempts.length > 0 ? Math.max(...attempts.map(a => a.score)) : null;
                  const isExpanded = openAyat === key;
                  const text       = ayatTexts[key];
                  const ayat       = makeAyat(sNum, an);
                  const revInfo    = getAyatRevisionInfo(ld, text);

                  return (
                    <div
                      key={key}
                      id={`rev-card-${sNum}-${an}`}
                      className={`rev-ayat-card${isExpanded?" rev-ayat-active":""}`}
                      style={{
                        borderColor: isExpanded
                          ? "var(--gold)"
                          : revInfo.isToRevise
                          ? "rgba(255, 126, 179, 0.6)"
                          : revInfo.border,
                        boxShadow: isExpanded
                          ? "0 0 12px rgba(201,168,76,0.3)"
                          : revInfo.glow !== "none"
                          ? revInfo.glow
                          : "none",
                        transition: "all .2s ease",
                      }}
                    >
                      {/* Card header */}
                      <div className="rev-ayat-card-header">
                        <button
                          type="button"
                          className="rev-ayat-expand"
                          onClick={() => toggleAyat(key)}
                          aria-expanded={isExpanded}
                          aria-controls={`rev-ayat-body-${sNum}-${an}`}
                          title={isExpanded ? "Replier l'exercice" : "Afficher l'exercice"}
                        >
                          <span
                            className="rev-ayat-num"
                            style={{
                              borderColor: revInfo.border,
                              color: revInfo.color,
                              fontWeight: 700,
                              background: revInfo.bg,
                            }}
                          >
                            {an}
                          </span>
                          <span className="rev-ayat-text-preview">{text || "Texte en chargement…"}</span>
                          <span
                            className="rev-ayat-score-badge"
                            style={{
                              background: revInfo.bg,
                              border: `1px solid ${revInfo.border}`,
                              color: revInfo.color,
                            }}
                          >
                            {best !== null ? `${best}% · ${revInfo.label}` : revInfo.label}
                          </span>
                          <span className="rev-ayat-chevron" aria-hidden="true">{isExpanded ? "−" : "+"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(sNum, an)}
                          className="rev-ayat-open-button"
                          title="Ouvrir ce verset dans le Coran"
                          aria-label={`Ouvrir le verset ${an} dans la sourate ${sNum}`}
                        >↗</button>
                      </div>

                      {/* Expanded: tab switcher + exercise */}
                      {isExpanded && (
                        <div id={`rev-ayat-body-${sNum}-${an}`} className="rev-ayat-body">
                          {/* Tab buttons */}
                          <div style={{ display:"flex", gap:6, marginBottom:10 }}>
                            {[["ecriture","✏ RÉVISION"],["tajweed","☪ TAJWEED"]].map(([t,l]) => (
                              <button key={t}
                                onClick={e => { e.stopPropagation(); setAyatTab(p => ({ ...p, [key]: t })); }}
                                style={{ padding:"4px 12px", fontSize:8, letterSpacing:1, fontFamily:"'Cinzel',serif",
                                  cursor:"pointer", borderRadius:6, border:"none",
                                  borderBottom:"2px solid " + ((ayatTab[key]||"ecriture")===t ? "var(--teal)" : "transparent"),
                                  background:(ayatTab[key]||"ecriture")===t ? "rgba(62,184,160,.1)" : "transparent",
                                  color:(ayatTab[key]||"ecriture")===t ? "var(--teal2)" : "var(--text3)",
                                  transition:"all .15s" }}>
                                {l}
                              </button>
                            ))}
                          </div>
                          {text
                            ? <div className="rev-ayat-arabic">{text}</div>
                            : <div style={{ fontSize:9, color:"var(--text3)", letterSpacing:1 }}>Chargement…</div>
                          }
                          {text && (ayatTab[key]||"ecriture") === "ecriture" && (
                            <RevisionEcritureMode
                              ayat={ayat}
                              surahNum={sNum}
                              ld={ld}
                              setLData={setLData}
                            />
                          )}
                          {text && (ayatTab[key]||"ecriture") === "tajweed" && (
                            <ErrorBoundary>
                              <TajweedExercice ayat={ayat} />
                            </ErrorBoundary>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── MemoriseMode ─────────────────────────────────────────────────────────────
// Mastery helpers (exported so surah list can use them)
// Non-letter Quranic marks that must never count as a "letter" for mastery:
// waqf/pause signs, sajda place marker, rub-el-hizb marker, end-of-ayah marker,
// small Quranic annotation ligatures (U+06D6–U+06ED), Arabic-Indic digits
// (juz/hizb/ayah numerals) and ornate ayah-number parentheses.
const QURAN_NON_LETTER_RE = /[\u06D6-\u06ED\u0660-\u0669\u06F0-\u06F9\uFD3E\uFD3F]/;

// Split Arabic text into grapheme clusters (letter + harakat), skipping
// non-letter Quranic annotation marks (juz/hizb/sajda/pause/etc.) entirely —
// they neither form their own cluster nor attach to a neighbouring letter.
function splitArabicClusters(text) {
  if (!text) return [];
  const clusters = [];
  const base = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const diac = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
  let cur = '';
  for (const ch of text) {
    if (QURAN_NON_LETTER_RE.test(ch)) { continue; } // ignore entirely — not a letter or harakat
    if (ch === ' ') { if (cur) { clusters.push(cur); cur = ''; } }
    else if (base.test(ch)) { if (cur) clusters.push(cur); cur = ch; }
    else if (diac.test(ch) && cur) { cur += ch; }
    else { if (cur) clusters.push(cur); cur = ch; }
  }
  if (cur) clusters.push(cur);
  return clusters;
}
