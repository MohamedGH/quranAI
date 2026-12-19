import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchSurahDefault } from "../../utils/reciterAudio.js";
import React, { useState, useEffect } from "react";
import { QuestionsMode } from "../questions/QuestionsMode.jsx";
import { QuestionTypeLibrary } from "../questions/QuestionTypeLibrary.jsx";
import { getAyatRevisionInfo, REVISION_LEVEL_LEGEND } from "../../utils/ayatRevisionLevel.js";
import { SurahAyatsMasteryRibbon } from "../common/SurahAyatsMasteryRibbon.jsx";
import { safeGetItem, safeSetItem, safeRemoveItem } from "../../utils/safeStorage.js";
import { quizActions, sel } from "../../store.js";
import { buildQuizRoute } from "../../utils/routeManager.js";
import { QUIZ_PRESETS, estimateQuizQuestionCount } from "../../utils/quizUtils.js";
import { QUESTION_TYPES, isQuestionTypeId } from "../../utils/questionTypes.js";

export function QuestionsModePage({ surahs, learnData, setLData, initialSurahNum, initialRangeFrom, initialRangeTo, initialQIdx, initialPreset, trainingType = null }) {
  const Q_PAGE_KEY = 'quran_questions_page_session';
  const loadSession = () => safeGetItem(Q_PAGE_KEY, {});
  const saveSession = (d) => safeSetItem(Q_PAGE_KEY, d);
  const clearPageSession = () => safeRemoveItem(Q_PAGE_KEY);

  const ALL_Q_TYPES = QUESTION_TYPES.map(type => type.id);
  // A launch from Apprendre fixes one exercise type; its type selectors must
  // not be offered again while choosing surahs or ayat ranges.
  const isTrainingTypeLocked = isQuestionTypeId(trainingType);

  const isFirstContactAyat = (v) => !v?.learned && ((v?.readCount || 0) > 0 || v?.firstContact || (v?.parts?.length || 0) > 0);

  const saved = React.useMemo(() => initialSurahNum ? {} : loadSession(), []);

  const [selectedSn,     setSelectedSn]     = React.useState(initialSurahNum ?? saved.selectedSn ?? null);
  const [rangeFrom,      setRangeFrom]      = React.useState(initialRangeFrom ?? saved.rangeFrom ?? "1");
  const [rangeTo,        setRangeTo]        = React.useState(initialRangeTo ?? saved.rangeTo ?? "");
  const [onlyFirstContact, setOnlyFirstContact] = React.useState(initialPreset === 'first_contact' || (saved.onlyFirstContact ?? false));
  const [selectedQTypes, setSelectedQTypes] = React.useState(() => {
    if (isTrainingTypeLocked) return new Set([trainingType]);
    if (initialPreset === 'first_contact') return new Set(["first_contact", "first_word", "missing_word", "reconstruct"]);
    if (saved.selectedQTypes) return new Set(saved.selectedQTypes);
    return new Set(ALL_Q_TYPES);
  });
  const [randomize,      setRandomize]      = React.useState(saved.randomize ?? false);
  const [skipCorrect,    setSkipCorrect]    = React.useState(saved.skipCorrect ?? true);
  const [onlyRevise,     setOnlyRevise]     = React.useState(saved.onlyRevise ?? false);
  const [clickPhase,     setClickPhase]     = React.useState("from"); // "from" | "to"
  const [multiSns,       setMultiSns]       = React.useState(saved.multiSns ?? []);
  const [multiRanges,    setMultiRanges]    = React.useState(saved.multiRanges ?? {}); // { sn: { from, to } }
  const [multiTexts,     setMultiTexts]     = React.useState({});
  const [ayatTexts,      setAyatTexts]      = React.useState({});
  const [qPageData,      setQPageData]      = React.useState({}); // sn -> [{numberInSurah, page}]
  const [showAvancement, setShowAvancement] = React.useState(true);
  const [showPlage,       setShowPlage]      = React.useState(true);
  const [surahTab,       setSurahTab]       = React.useState(initialPreset === 'first_contact' ? "first_contact" : "auto"); // "auto" | "learned" | "first_contact" | "all"
  const [surahSearch,    setSurahSearch]    = React.useState("");
  const [avancementMode, setAvancementMode] = React.useState("ribbon"); // "ribbon" | "grid"
  const [savedMistakesToReview, setSavedMistakesToReview] = React.useState(null);

  const ensureQPageData = React.useCallback((sn) => {
    if (!sn || qPageData[sn]) return;
    fetchSurahDefault(sn).then(ayahs => {
      setQPageData(p => ({ ...p, [sn]: ayahs.map(a => ({ numberInSurah: a.numberInSurah, page: a.page, hizb: a.hizb ?? (a.hizbQuarter != null ? Math.ceil(a.hizbQuarter / 4) : null) })) }));
    }).catch(() => {});
  }, [qPageData]);

  // stage: "surah" | "multi" | "range" | "types" | "session" | "resume"
  const [stage, setStage] = React.useState(() => {
    if (trainingType && !initialSurahNum) return ["find_surah", "compare_verse"].includes(trainingType) ? "multi" : "surah";
    if (initialSurahNum && initialRangeFrom) return "session";
    if (initialSurahNum) return "range";
    // If we have a saved session config, go to resume screen
    if (saved.selectedSn || (saved.multiSns && saved.multiSns.length > 0)) return "resume";
    return "surah";
  });
  const [started, setStarted] = React.useState(!!(initialSurahNum && initialRangeFrom));
  const qNavigate = useNavigate();
  const dispatch = useDispatch();
  const timerMode = useSelector(sel.quizTimerMode);
  const soundEffects = useSelector(sel.quizSoundEffects);
  const bestStreak = useSelector(sel.quizBestStreak);
  const answerMode = useSelector(sel.quizAnswerMode);
  const hapticFeedback = useSelector(sel.quizHapticFeedback);
  const selectedPreset = useSelector(sel.quizSelectedPreset);
  const quizMistakes = useSelector(sel.quizMistakes);

  const learnedSurahs = React.useMemo(() =>
    surahs.filter(s => Object.keys(learnData).some(k => k.startsWith(s.number + ":") && learnData[k].learned))
      .sort((a,b) => a.number - b.number),
  [surahs, learnData]);

  const firstContactSurahs = React.useMemo(() =>
    surahs.filter(s => Object.keys(learnData).some(k => {
      if (!k.startsWith(s.number + ":")) return false;
      return isFirstContactAyat(learnData[k]);
    })).sort((a,b) => a.number - b.number),
  [surahs, learnData]);

  const availableSurahs = learnedSurahs;

  const activeTab = surahTab === "auto" ? (learnedSurahs.length > 0 ? "learned" : "all") : surahTab;

  const displayedSurahs = React.useMemo(() => {
    const baseList = activeTab === "learned" ? learnedSurahs : (activeTab === "first_contact" ? firstContactSurahs : surahs);
    if (!surahSearch.trim()) return baseList;
    const q = surahSearch.trim().toLowerCase();
    return baseList.filter(s =>
      String(s.number).includes(q) ||
      s.englishName?.toLowerCase().includes(q) ||
      s.englishNameTranslation?.toLowerCase().includes(q) ||
      s.name?.includes(q)
    );
  }, [activeTab, learnedSurahs, firstContactSurahs, surahs, surahSearch]);

  const surahInfo = surahs.find(s => s.number === selectedSn);
  const maxAyat   = surahInfo?.numberOfAyahs ?? 1;

  const ayatList = React.useMemo(() => {
    if (!selectedSn) return [];
    const from = Math.max(1, parseInt(rangeFrom) || 1);
    const to   = Math.min(maxAyat, parseInt(rangeTo) || maxAyat);
    const arr = []; for (let i = from; i <= to; i++) arr.push(i);
    return arr;
  }, [selectedSn, surahs, rangeFrom, rangeTo]);

  const multiItems = React.useMemo(() => {
    if (multiSns.length === 0) return null;
    const items = [];
    const isFC = onlyFirstContact || (selectedQTypes instanceof Set && selectedQTypes.has('first_contact'));
    multiSns.forEach(sn => {
      const si = surahs.find(s => s.number === sn);
      const max = si?.numberOfAyahs ?? 1;
      const r = multiRanges[sn];
      const from = r ? Math.max(1, parseInt(r.from) || 1) : 1;
      const to   = r ? Math.min(max, parseInt(r.to) || max) : max;
      if (isFC) {
        let count = 0;
        for (let num = from; num <= to; num++) {
          const ld = learnData[`${sn}:${num}`];
          if (!ld?.learned) { items.push({ sn, ayatNum: num }); count++; }
        }
        if (count === 0) {
          for (let num = from; num <= to; num++) items.push({ sn, ayatNum: num });
        }
      } else {
        const learned = Object.keys(learnData).filter(k => k.startsWith(sn + ':') && learnData[k].learned);
        if (learned.length > 0) {
          learned.forEach(k => {
            const num = parseInt(k.split(':')[1]);
            if (num >= from && num <= to) items.push({ sn, ayatNum: num });
          });
        } else {
          for (let num = from; num <= to; num++) {
            items.push({ sn, ayatNum: num });
          }
        }
      }
    });
    return items;
  }, [multiSns, multiRanges, surahs, learnData, onlyFirstContact, selectedQTypes]);

  React.useEffect(() => {
    if (!selectedSn) return;
    const k = String(selectedSn);
    if (ayatTexts[k]) return;
    fetchSurahDefault(selectedSn).then(ayahs => {
      if (!ayahs?.length) return;
      const m = {};
      ayahs.forEach(a => {
        m[`${selectedSn}:${a.numberInSurah}`] = a.text;
        m[`num:${selectedSn}:${a.numberInSurah}`] = a.number;
      });
      setAyatTexts(p => ({ ...p, ...m, [k]: true }));
    }).catch(() => {});
  }, [selectedSn]);

  React.useEffect(() => {
    multiSns.forEach(sn => {
      const k = String(sn);
      if (multiTexts[k]) return;
      fetchSurahDefault(sn).then(ayahs => {
        if (!ayahs?.length) return;
        const m = {};
        ayahs.forEach(a => {
          m[`${sn}:${a.numberInSurah}`] = a.text;
          m[`num:${sn}:${a.numberInSurah}`] = a.number;
        });
        setMultiTexts(p => ({ ...p, ...m, [k]: true }));
      }).catch(() => {});
    });
  }, [multiSns]);

  React.useEffect(() => {
    saveSession({ selectedSn, rangeFrom, rangeTo, multiSns, multiRanges, selectedQTypes: [...selectedQTypes], randomize, skipCorrect, onlyRevise });
  }, [selectedSn, rangeFrom, rangeTo, multiSns, selectedQTypes, randomize, skipCorrect, onlyRevise]);

  const supportedSavedMistakes = React.useMemo(() => {
    const seen = new Set();
    return (quizMistakes || []).filter(mistake => {
      if (!mistake?.qId || !ALL_Q_TYPES.includes(mistake.type)) return false;
      const key = String(mistake.qId);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [quizMistakes]);

  const handleReviewSavedMistakes = () => {
    if (supportedSavedMistakes.length === 0) return;
    const queue = [...supportedSavedMistakes].sort((a, b) =>
      String(a.timestamp || "").localeCompare(String(b.timestamp || ""))
    );
    const itemsByKey = new Map();
    queue.forEach(mistake => {
      const candidates = Array.isArray(mistake.items) && mistake.items.length
        ? mistake.items
        : [{ sn: mistake.sn, ayatNum: mistake.ayatNum }];
      candidates.forEach(item => {
        const sn = Number(item?.sn ?? mistake.sn);
        const ayatNum = Number(item?.ayatNum ?? mistake.ayatNum);
        if (sn > 0 && ayatNum > 0) itemsByKey.set(`${sn}:${ayatNum}`, { sn, ayatNum });
      });
    });
    const exactItems = [...itemsByKey.values()];
    if (exactItems.length === 0) return;

    const sns = [...new Set([
      ...queue.flatMap(mistake => Array.isArray(mistake.multiSns) ? mistake.multiSns : []),
      ...exactItems.map(item => item.sn),
    ].map(Number).filter(Boolean))].sort((a, b) => a - b);
    const ranges = {};
    sns.forEach(sn => {
      const ayats = exactItems.filter(item => item.sn === sn).map(item => item.ayatNum);
      if (ayats.length) ranges[sn] = { from: String(Math.min(...ayats)), to: String(Math.max(...ayats)) };
    });

    setSelectedSn(sns[0] ?? null);
    setRangeFrom(ranges[sns[0]]?.from || "1");
    setRangeTo(ranges[sns[0]]?.to || "");
    setMultiSns(sns);
    setMultiRanges(ranges);
    setSelectedQTypes(new Set(queue.map(mistake => mistake.type)));
    setOnlyRevise(false);
    setOnlyFirstContact(false);
    setSavedMistakesToReview(queue);
    dispatch(quizActions.resetQuizSession());
    setStarted(true);
    setStage("session");
    qNavigate("/revision/questions");
  };

  const savedMistakesPanel = supportedSavedMistakes.length > 0 ? (
    <section style={{
      display: "flex", flexDirection: "column", gap: 7, padding: "12px 14px",
      borderRadius: 10, border: "1px solid rgba(201,168,76,.35)", background: "rgba(201,168,76,.06)",
    }}>
      <div style={{ color: "var(--gold2)", fontSize: 9, fontWeight: 700, letterSpacing: 1.2 }}>
        📌 ERREURS ENREGISTRÉES · {supportedSavedMistakes.length}
      </div>
      <div style={{ color: "var(--text2)", fontSize: 9, lineHeight: 1.6 }}>
        Les réponses incorrectes sont conservées entre les sessions. Relance ces questions pour les retravailler : une réponse correcte retire automatiquement l'erreur de cette liste ; une nouvelle erreur la conserve.
      </div>
      <button type="button" onClick={handleReviewSavedMistakes} style={{
        width: "100%", padding: "10px 12px", borderRadius: 8, cursor: "pointer",
        border: "1px solid var(--gold)", background: "rgba(201,168,76,.12)", color: "var(--gold2)",
        fontFamily: "'Cinzel',serif", fontSize: 9, letterSpacing: 1, fontWeight: 700,
      }}>
        ↻ REVOIR MES ERREURS ENREGISTRÉES ({supportedSavedMistakes.length})
      </button>
    </section>
  ) : null;

  // ── Resume screen ──
  if (stage === "resume") {
    const isMulti = multiSns.length > 0;
    const surahInfo2 = surahs.find(s => s.number === selectedSn);
    const resumeLabel = isMulti
      ? `${multiSns.length} sourate${multiSns.length > 1 ? "s" : ""}`
      : surahInfo2
        ? `${surahInfo2.englishName.toUpperCase()} — ${rangeFrom}→${rangeTo || surahInfo2.numberOfAyahs}`
        : null;
    const TYPE_LABELS_SHORT = {
      first_contact:"Premier contact", first_word:"1er mot", last_word:"Dernier mot", missing_word:"Mot manquant",
      next_verse:"Verset suiv.", previous_verse:"Verset préc.",
      verse_number:"N° verset", find_ayat:"Trouver verset", reconstruct:"Reconstituer ayat",
      reconstruct_page:"Reconstituer page", match_ayat_number:"Lier ayat / numéro",
      compare_verse:"Comparer", find_surah:"Trouver sourate",
      unknown_word:"Mot inconnu", unknown_pick:"Mots inconnus", page_structure:"Structure page",
      revise_word:"🔖 Mot(s) à réviser", revise_part:"🔖 Partie à réviser",
    };
    const allTypesSelected = [...selectedQTypes].length === ALL_Q_TYPES.length;
    return (
      <div className="quiz-setup-stage quiz-setup-resume" style={{ display:"flex", flexDirection:"column", gap:16, padding:"20px 0" }}>
        {savedMistakesPanel}
        <div style={{ textAlign:"center", display:"flex", flexDirection:"column", gap:6 }}>
          <div style={{ fontSize:8, letterSpacing:3, color:"var(--text3)" }}>SESSION PRÉCÉDENTE</div>
          {!isTrainingTypeLocked && (
            <button type="button" onClick={() => setStage("types")}
              style={{ alignSelf:"center", padding:"6px 12px", borderRadius:20, border:"1px solid var(--teal)", background:"rgba(62,184,160,.08)", color:"var(--teal2)", fontSize:8, letterSpacing:1, cursor:"pointer" }}>
              📚 BIBLIOTHÈQUE DES TYPES DE QUESTIONS
            </button>
          )}
          {resumeLabel && (
            <div style={{ fontFamily:"'Cinzel',serif", fontSize:11, color:"var(--gold2)", letterSpacing:1 }}>{resumeLabel}</div>
          )}
          {isMulti && (
            <div style={{ display:"flex", gap:4, flexWrap:"wrap", justifyContent:"center", marginTop:2 }}>
              {multiSns.map(sn => {
                const si = surahs.find(s => s.number === sn);
                return si ? (
                  <span key={sn} style={{ fontFamily:"'Amiri Quran',serif", fontSize:14, color:"var(--gold)", padding:"2px 6px",
                    background:"rgba(201,168,76,.08)", borderRadius:6, border:"1px solid rgba(201,168,76,.2)" }}>{si.name}</span>
                ) : null;
              })}
            </div>
          )}
          {!isTrainingTypeLocked && (
            <>
              {/* Question types */}
              <div style={{ marginTop:4, display:"flex", flexDirection:"column", gap:4, alignItems:"center" }}>
                <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>TYPES DE QUESTIONS</div>
                {allTypesSelected ? (
                  <div style={{ fontSize:8, color:"var(--teal)", letterSpacing:1, fontFamily:"'Cinzel',serif" }}>TOUS ({ALL_Q_TYPES.length})</div>
                ) : (
                  <div style={{ display:"flex", gap:4, flexWrap:"wrap", justifyContent:"center" }}>
                    {[...selectedQTypes].map(t => (
                      <span key={t} style={{ fontSize:7, letterSpacing:1, padding:"2px 7px",
                        background:"rgba(62,184,160,.08)", border:"1px solid var(--teal)",
                        color:"var(--teal2)", borderRadius:10, fontFamily:"'Cinzel',serif" }}>
                        {TYPE_LABELS_SHORT[t] ?? t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          <div style={{ fontSize:8, color:"var(--text3)", letterSpacing:1, marginTop:2 }}>
            {randomize ? "ORDRE ALÉATOIRE" : "ORDRE SÉQUENTIEL"} · {skipCorrect ? "IGNORER CORRECTES" : "TOUTES LES QUESTIONS"}{onlyRevise ? " · 🔖 RÉVISION" : ""}
          </div>
        </div>

        {/* Answer Mode & Timer Options */}
        <div style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 14px", display:"flex", flexDirection:"column", gap:10 }}>
          {/* Answer Mode Pill Switcher */}
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>MODE DE RÉPONSE</div>
            <div style={{ display:"flex", gap:6 }}>
              <button
                type="button"
                onClick={() => dispatch(quizActions.setQuizAnswerMode("choice"))}
                style={{
                  flex: 1,
                  padding: "7px 6px",
                  fontSize: 8.5,
                  fontFamily: "'Cinzel',serif",
                  letterSpacing: 0.5,
                  borderRadius: 6,
                  cursor: "pointer",
                  background: answerMode === "choice" ? "rgba(201,168,76,.15)" : "var(--surface3)",
                  border: `1px solid ${answerMode === "choice" ? "var(--gold)" : "var(--border2)"}`,
                  color: answerMode === "choice" ? "var(--gold2)" : "var(--text3)",
                  fontWeight: answerMode === "choice" ? 700 : 400,
                }}
              >
                ⚡ Mode QCM (4 Choix)
              </button>
              <button
                type="button"
                onClick={() => dispatch(quizActions.setQuizAnswerMode("free"))}
                style={{
                  flex: 1,
                  padding: "7px 6px",
                  fontSize: 8.5,
                  fontFamily: "'Cinzel',serif",
                  letterSpacing: 0.5,
                  borderRadius: 6,
                  cursor: "pointer",
                  background: answerMode === "free" ? "rgba(62,184,160,.15)" : "var(--surface3)",
                  border: `1px solid ${answerMode === "free" ? "var(--teal)" : "var(--border2)"}`,
                  color: answerMode === "free" ? "var(--teal2)" : "var(--text3)",
                  fontWeight: answerMode === "free" ? 700 : 400,
                }}
              >
                ✍️ Mode Libre / Récitation
              </button>
            </div>
          </div>

          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>⏱ CHRONO PAR QUESTION</div>
            <div style={{ display:"flex", gap:6 }}>
              <button
                type="button"
                onClick={() => dispatch(quizActions.toggleQuizSound())}
                style={{
                  fontSize:8, padding:"3px 8px", borderRadius:6,
                  background: soundEffects ? "rgba(62,184,160,.12)" : "var(--surface3)",
                  border: `1px solid ${soundEffects ? "var(--teal)" : "var(--border2)"}`,
                  color: soundEffects ? "var(--teal2)" : "var(--text3)",
                  cursor: "pointer", fontFamily: "'Cinzel',serif"
                }}
                title="Activer ou couper les effets sonores"
              >
                {soundEffects ? "🔊 Sons ON" : "🔇 Sons OFF"}
              </button>
              <button
                type="button"
                onClick={() => dispatch(quizActions.toggleQuizHaptic())}
                style={{
                  fontSize:8, padding:"3px 8px", borderRadius:6,
                  background: hapticFeedback ? "rgba(201,168,76,.12)" : "var(--surface3)",
                  border: `1px solid ${hapticFeedback ? "var(--gold)" : "var(--border2)"}`,
                  color: hapticFeedback ? "var(--gold2)" : "var(--text3)",
                  cursor: "pointer", fontFamily: "'Cinzel',serif"
                }}
                title="Activer ou désactiver les vibrations haptiques"
              >
                {hapticFeedback ? "📳 Haptique ON" : "📵 OFF"}
              </button>
            </div>
          </div>
          <div style={{ display:"flex", gap:6 }}>
            {[
              { id: "off", label: "Désactivé" },
              { id: "15s", label: "⚡ 15s" },
              { id: "30s", label: "⏱ 30s" },
              { id: "60s", label: "⏳ 60s" },
            ].map(opt => {
              const active = timerMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => dispatch(quizActions.setQuizTimerMode(opt.id))}
                  style={{
                    flex: 1, padding: "5px 3px", fontSize: 8, fontFamily: "'Cinzel',serif",
                    borderRadius: 6, cursor: "pointer",
                    background: active ? "rgba(201,168,76,.15)" : "var(--surface3)",
                    border: `1px solid ${active ? "var(--gold)" : "var(--border2)"}`,
                    color: active ? "var(--gold2)" : "var(--text3)",
                    fontWeight: active ? 600 : 400
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          {bestStreak > 0 && (
            <div style={{ fontSize:7, color:"var(--gold)", letterSpacing:1, textAlign:"right", fontFamily:"'Cinzel',serif" }}>
              🔥 Meilleure série : {bestStreak} d'affilée
            </div>
          )}
        </div>

        <button onClick={() => {
          // In mono mode, strip types that only work in multi-surah sessions
          if (!isMulti) {
            const multiOnlyT = new Set(['find_surah','compare_verse']);
            const cleaned = new Set([...selectedQTypes].filter(t => !multiOnlyT.has(t)));
            if (cleaned.size === 0) cleaned.add('first_word'); // always keep at least one
            if (cleaned.size !== selectedQTypes.size) setSelectedQTypes(cleaned);
          }
          dispatch(quizActions.resetQuizSession());
          setStarted(true); setStage("session");
          const targetUrl = !isMulti
            ? buildQuizRoute({
                sn: selectedSn,
                rf: rangeFrom,
                rt: rangeTo || (surahInfo2?.numberOfAyahs ?? 1),
                qi: 0,
                timer: timerMode !== "off" ? timerMode : undefined,
                mode: answerMode,
              })
            : buildQuizRoute({
                timer: timerMode !== "off" ? timerMode : undefined,
                mode: answerMode,
              });
          qNavigate(targetUrl);
        }} style={{ padding:"13px", fontSize:10, letterSpacing:2, fontFamily:"'Cinzel',serif",
          background:"rgba(201,168,76,.12)", border:"1px solid var(--gold)", color:"var(--gold2)",
          borderRadius:9, cursor:"pointer" }}>
          ▶ RELANCER LA SESSION
        </button>
        <button onClick={() => {
          clearPageSession();
          setSelectedSn(null); setRangeFrom("1"); setRangeTo(""); setMultiSns([]);
          setSelectedQTypes(new Set(ALL_Q_TYPES)); setRandomize(false);
          setStage("surah");
        }} style={{ padding:"10px", fontSize:9, letterSpacing:2, fontFamily:"'Cinzel',serif",
          background:"transparent", border:"1px solid var(--border2)", color:"var(--text3)",
          borderRadius:9, cursor:"pointer" }}>
          ＋ NOUVELLE SESSION
        </button>
      </div>
    );
  }

  // ── Surah picker ──
  if (stage === "surah") {
    const toReviseSns = [...new Set(
      Object.entries(learnData)
        .filter(([, v]) => v?.toRevise)
        .map(([k]) => parseInt(k.split(':')[0]))
        .filter(sn => !isNaN(sn))
    )];
    return (
      <div className="quiz-setup-stage quiz-setup-surah" style={{ display:"flex", flexDirection:"column", gap:12, padding:"12px 0 24px" }}>
        {savedMistakesPanel}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <div style={{ fontSize:9, letterSpacing:3, color:"var(--text3)" }}>CHOISIR UNE SOURATE</div>
            {!isTrainingTypeLocked && (
              <button type="button" onClick={() => setStage("types")}
                style={{ fontSize:8, letterSpacing:1, padding:"5px 10px", fontFamily:"'Cinzel',serif", background:"rgba(201,168,76,.08)", border:"1px solid var(--gold)", color:"var(--gold2)", borderRadius:20, cursor:"pointer" }}>
                📚 TYPES
              </button>
            )}
          </div>
          <button onClick={() => { setMultiSns([]); setStage("multi"); }}
            style={{ fontSize:8, letterSpacing:1, padding:"5px 14px", fontFamily:"'Cinzel',serif",
              background:"rgba(62,184,160,.08)", border:"1px solid var(--teal)", color:"var(--teal)", borderRadius:20, cursor:"pointer" }}>
            ＋ MULTI SOURATES
          </button>
        </div>

        {/* Search bar */}
        <div style={{ position:"relative", width:"100%" }}>
          <input
            type="text"
            placeholder="🔍 Rechercher par nom ou numéro..."
            value={surahSearch}
            onChange={e => setSurahSearch(e.target.value)}
            style={{
              width:"100%",
              padding:"9px 34px 9px 12px",
              background:"var(--surface2)",
              border:"1px solid var(--border)",
              borderRadius:8,
              fontSize:11,
              color:"var(--text1)",
              fontFamily:"'Cinzel',serif",
              outline:"none"
            }}
          />
          {surahSearch && (
            <button
              onClick={() => setSurahSearch("")}
              style={{
                position:"absolute",
                right:10,
                top:"50%",
                transform:"translateY(-50%)",
                background:"transparent",
                border:"none",
                color:"var(--text3)",
                fontSize:12,
                cursor:"pointer"
              }}>
              ✕
            </button>
          )}
        </div>

        {/* Filter tabs */}
        <div style={{ display:"flex", gap:6 }}>
          <button
            onClick={() => setSurahTab("learned")}
            style={{
              flex:1,
              padding:"6px 8px",
              borderRadius:6,
              cursor:"pointer",
              fontFamily:"'Cinzel',serif",
              fontSize:8,
              letterSpacing:0.5,
              border: activeTab === "learned" ? "1px solid var(--teal)" : "1px solid var(--border2)",
              background: activeTab === "learned" ? "rgba(62,184,160,.12)" : "transparent",
              color: activeTab === "learned" ? "var(--teal2)" : "var(--text3)"
            }}>
            Apprises ({learnedSurahs.length})
          </button>
          <button
            onClick={() => setSurahTab("first_contact")}
            style={{
              flex:1,
              padding:"6px 8px",
              borderRadius:6,
              cursor:"pointer",
              fontFamily:"'Cinzel',serif",
              fontSize:8,
              letterSpacing:0.5,
              border: activeTab === "first_contact" ? "1px solid #5bc8f5" : "1px solid var(--border2)",
              background: activeTab === "first_contact" ? "rgba(91,200,245,.15)" : "transparent",
              color: activeTab === "first_contact" ? "#5bc8f5" : "var(--text3)"
            }}>
            🌱 1er Contact ({firstContactSurahs.length})
          </button>
          <button
            onClick={() => setSurahTab("all")}
            style={{
              flex:1,
              padding:"6px 8px",
              borderRadius:6,
              cursor:"pointer",
              fontFamily:"'Cinzel',serif",
              fontSize:8,
              letterSpacing:0.5,
              border: activeTab === "all" ? "1px solid var(--gold)" : "1px solid var(--border2)",
              background: activeTab === "all" ? "rgba(201,168,76,.12)" : "transparent",
              color: activeTab === "all" ? "var(--gold2)" : "var(--text3)"
            }}>
            Toutes ({surahs.length})
          </button>
        </div>

        {!isTrainingTypeLocked && (
          <>
        {/* Quiz Presets Bar */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 8, letterSpacing: 2, color: "var(--text3)", fontFamily: "'Cinzel',serif" }}>PARCOURS DE RÉVISION RECOMMANDÉS</div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {QUIZ_PRESETS.map((p) => {
              const active = selectedPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    dispatch(quizActions.setQuizPreset(p.id));
                    if (p.types) {
                      setSelectedQTypes(new Set(p.types));
                    } else {
                      setSelectedQTypes(new Set(ALL_Q_TYPES));
                    }
                    if (p.timer) {
                      dispatch(quizActions.setQuizTimerMode(p.timer));
                    }
                  }}
                  style={{
                    padding: "9px 12px",
                    borderRadius: 8,
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 3,
                    minWidth: 140,
                    flexShrink: 0,
                    background: active ? "rgba(201,168,76,.15)" : "var(--surface2)",
                    border: `1px solid ${active ? "var(--gold)" : "var(--border)"}`,
                    textAlign: "left",
                    transition: "all .15s",
                  }}
                >
                  <span style={{ fontSize: 9.5, fontFamily: "'Cinzel',serif", fontWeight: 700, color: active ? "var(--gold2)" : "var(--text1)" }}>
                    {p.icon} {p.label}
                  </span>
                  <span style={{ fontSize: 7, color: "var(--text3)", lineHeight: 1.3 }}>
                    {p.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
          </>
        )}

        {!isTrainingTypeLocked && (
          <>
        {/* Premier Contact Quick Launch Banner */}
        <button onClick={() => {
          if (firstContactSurahs.length > 0) {
            const firstS = firstContactSurahs[0].number;
            setSelectedSn(firstS);
            const ans = Object.entries(learnData)
              .filter(([k, v]) => k.startsWith(firstS + ':') && isFirstContactAyat(v))
              .map(([k]) => parseInt(k.split(':')[1])).filter(n => !isNaN(n)).sort((a,b)=>a-b);
            setRangeFrom(String(ans[0] || 1));
            setRangeTo(String(ans[ans.length - 1] || 7));
          } else {
            setSelectedSn(1);
            setRangeFrom("1");
            setRangeTo("7");
          }
          setOnlyFirstContact(true);
          setSelectedQTypes(new Set(["first_contact", "first_word", "missing_word", "reconstruct"]));
          setStage("range");
        }}
          style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            padding:"12px 16px", borderRadius:10, cursor:"pointer",
            background:"rgba(91,200,245,.08)", border:"1px solid #5bc8f5", color:"#5bc8f5" }}>
          <div style={{ display:"flex", flexDirection:"column", gap:2, textAlign:"left" }}>
            <span style={{ fontSize:9, letterSpacing:2, fontFamily:"'Cinzel',serif", fontWeight:600 }}>🌱 QUIZ PREMIER CONTACT</span>
            <span style={{ fontSize:7, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
              {firstContactSurahs.length > 0
                ? `${Object.values(learnData).filter(isFirstContactAyat).length} AYATS EN DÉCOUVERTE · ${firstContactSurahs.length} SOURATE${firstContactSurahs.length > 1 ? 'S' : ''}`
                : "DÉCOUVRIR ET TESTER UN VERSET (AUCUN PRÉREQUIS)"}
            </span>
          </div>
          <span style={{ fontSize:18 }}>→</span>
        </button>
          </>
        )}

        {toReviseSns.length > 0 && (
          <button onClick={() => {
            setMultiSns(toReviseSns);
            const ranges = {};
            toReviseSns.forEach(sn => {
              const ans = Object.entries(learnData)
                .filter(([k, v]) => k.startsWith(sn+':') && v?.toRevise)
                .map(([k]) => parseInt(k.split(':')[1])).filter(n => !isNaN(n)).sort((a,b)=>a-b);
              if (ans.length) ranges[sn] = { from: String(ans[0]), to: String(ans[ans.length-1]) };
            });
            setMultiRanges(ranges);
            setStage("range");
          }}
            style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
              padding:"12px 16px", borderRadius:10, cursor:"pointer",
              background:"rgba(201,168,76,.08)", border:"1px solid var(--gold)", color:"var(--gold2)" }}>
            <div style={{ display:"flex", flexDirection:"column", gap:2, textAlign:"left" }}>
              <span style={{ fontSize:9, letterSpacing:2, fontFamily:"'Cinzel',serif" }}>🔖 RÉVISER LES MARQUÉS</span>
              <span style={{ fontSize:7, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
                {Object.values(learnData).filter(v=>v?.toRevise).length} AYAT{Object.values(learnData).filter(v=>v?.toRevise).length>1?'S':''} · {toReviseSns.length} SOURATE{toReviseSns.length>1?'S':''}
              </span>
            </div>
            <span style={{ fontSize:18 }}>→</span>
          </button>
        )}

        {displayedSurahs.length === 0 && (
          <div style={{ padding:"24px", textAlign:"center", fontSize:10, color:"var(--text3)", letterSpacing:1 }}>
            {activeTab === "learned"
              ? "Aucune sourate marquée comme apprise pour le moment."
              : activeTab === "first_contact"
              ? "Aucun verset en premier contact pour le moment. Tu peux lancer le quiz sur n'importe quel verset !"
              : "Aucune sourate trouvée."}
          </div>
        )}

        <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:"none", overflowY:"visible", paddingRight:2 }}>
          {displayedSurahs.map(s => {
            const learned = Object.keys(learnData).filter(k => k.startsWith(s.number + ":") && learnData[k].learned).length;
            const revCount = Object.keys(learnData).filter(k => k.startsWith(s.number + ":") && learnData[k].toRevise).length;
            return (
              <button key={s.number} onClick={() => { setSelectedSn(s.number); setRangeFrom("1"); setRangeTo(""); setStage("range"); }}
                style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                  padding:"11px 14px", background:"var(--surface2)", border:"1px solid var(--border)",
                  borderRadius:8, cursor:"pointer", textAlign:"left", transition:"border .15s" }}>
                <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                  <div style={{ width:28, height:28, borderRadius:6, background:"var(--surface3)", border:"1px solid var(--border2)",
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:10, fontFamily:"'Cinzel',serif", color:"var(--teal2)", fontWeight:700 }}>
                    {s.number}
                  </div>
                  <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                    <span style={{ fontSize:10, letterSpacing:1, color:"var(--text1)", fontFamily:"'Cinzel',serif", fontWeight:600 }}>
                      {s.englishName.toUpperCase()}
                    </span>
                    <span style={{ fontSize:8, color:"var(--text3)" }}>
                      {s.englishNameTranslation} · {s.numberOfAyahs} versets
                    </span>
                  </div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:2 }}>
                    {revCount > 0 && (
                      <span style={{ fontSize:7, color:"#ff7eb3", background:"rgba(255,126,179,0.15)", padding:"1px 5px", borderRadius:4 }}>
                        🔖 {revCount}
                      </span>
                    )}
                    <span style={{ fontSize:8, color: learned > 0 ? "var(--teal)" : "var(--text3)", fontFamily:"'Cinzel',serif" }}>
                      {learned > 0 ? `${learned}/${s.numberOfAyahs} appris` : "0 appris"}
                    </span>
                  </div>
                  <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:20, color:"var(--gold)" }}>{s.name}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Multi-surah picker ──
  if (stage === "multi") {
    const learnedSns = availableSurahs.filter(s =>
      Object.keys(learnData).some(k => k.startsWith(s.number + ":") && learnData[k].learned)
    );
    const totalItems = multiItems?.length ?? 0;

    const getAyatQScoreForSn = (sn, an) => {
      const ld = learnData[`${sn}:${an}`] || {};
      const qs = ld.questionScores || {};
      const activeTypes = selectedQTypes instanceof Set ? selectedQTypes : new Set(ALL_Q_TYPES);
      const relevantKeys = Object.keys(qs).filter(k => {
        const parts = k.split(':'); if (parts.length < 3) return false;
        return activeTypes.has(parts.slice(2).join(':'));
      });
      if (relevantKeys.length === 0) return null;
      const lastScores = relevantKeys.map(k => { const arr = qs[k]; return Array.isArray(arr) && arr.length ? arr[arr.length - 1] : 0; });
      if (lastScores.every(s => s === 1)) return 1;
      if (lastScores.some(s => s === 1)) return 0.5;
      return 0;
    };

    const setRange = (sn, field, val) =>
      setMultiRanges(prev => ({ ...prev, [sn]: { ...(prev[sn] || {}), [field]: val } }));

    return (
      <div className="quiz-setup-stage quiz-setup-multi" style={{ display:"flex", flexDirection:"column", gap:12, padding:"20px 0" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={() => setStage("surah")} style={{ fontSize:9, letterSpacing:1, padding:"4px 10px",
            fontFamily:"'Cinzel',serif", background:"transparent", border:"1px solid var(--border2)",
            color:"var(--text3)", borderRadius:6, cursor:"pointer" }}>←</button>
          <div style={{ fontSize:9, letterSpacing:3, color:"var(--text3)" }}>MULTI SOURATES</div>
        </div>
        <div style={{ display:"flex", gap:6 }}>
          <button onClick={() => setMultiSns(learnedSns.map(s => s.number))}
            style={{ fontSize:8, letterSpacing:1, padding:"3px 10px", borderRadius:20, cursor:"pointer",
              fontFamily:"'Cinzel',serif", border:"1px solid var(--teal)", background:"rgba(62,184,160,.08)", color:"var(--teal)" }}>TOUT</button>
          <button onClick={() => setMultiSns([])}
            style={{ fontSize:8, letterSpacing:1, padding:"3px 10px", borderRadius:20, cursor:"pointer",
              fontFamily:"'Cinzel',serif", border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)" }}>AUCUN</button>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:"60vh", overflowY:"auto" }}>
          {learnedSns.map(s => {
            const on = multiSns.includes(s.number);
            const maxA = s.numberOfAyahs;
            const r = multiRanges[s.number] || {};
            const rfN = Math.max(1, parseInt(r.from) || 1);
            const rtN = Math.min(maxA, parseInt(r.to) || maxA);
            const learned = Object.keys(learnData).filter(k => k.startsWith(s.number + ":") && learnData[k].learned).length;
            return (
              <div key={s.number} style={{ borderRadius:10, border:"1px solid " + (on ? "var(--teal)" : "var(--border)"),
                background: on ? "rgba(62,184,160,.04)" : "var(--surface2)", overflow:"hidden" }}>
                {/* Header row */}
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
                  padding:"10px 14px", cursor:"pointer" }}
                  onClick={() => { setMultiSns(prev => on ? prev.filter(n => n !== s.number) : [...prev, s.number]); ensureQPageData(s.number); }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div style={{ width:16, height:16, borderRadius:4, flexShrink:0,
                      background: on ? "var(--teal)" : "transparent",
                      border:"1px solid " + (on ? "var(--teal)" : "var(--border2)"),
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:10, color:"var(--surface)" }}>{on ? "✓" : ""}</div>
                    <span style={{ fontSize:9, letterSpacing:1, color: on ? "var(--teal2)" : "var(--text3)", fontFamily:"'Cinzel',serif" }}>{s.englishName.toUpperCase()}</span>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <span style={{ fontSize:8, color:"var(--teal)", fontFamily:"'Cinzel',serif" }}>{learned} appris</span>
                    <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:16, color:"var(--gold)" }}>{s.name}</span>
                  </div>
                </div>
                {/* Per-surah range + grid (only when selected) */}
                {on && (() => {
                  const pd = qPageData[s.number];
                  // Build by-page map
                  const byPage = {};
                  if (pd?.length) {
                    pd.forEach(({ numberInSurah: an, page }) => {
                      if (!byPage[page]) byPage[page] = [];
                      byPage[page].push(an);
                    });
                  } else {
                    byPage['…'] = Array.from({ length: maxA }, (_, i) => i + 1);
                  }
                  return (
                    <div style={{ borderTop:"1px solid var(--border)", padding:"12px 14px", display:"flex", flexDirection:"column", gap:10 }}>
                      {/* Compact inline grid with page badges */}
                      <div style={{ display:"flex", flexWrap:"wrap", gap:2, alignItems:"center" }}>
                        {(() => {
                          const items = [];
                          if (pd?.length) {
                            let lastPage = null;
                            let lastHizb = null;
                            pd.forEach(({ numberInSurah: an, page, hizb }) => {
                              if (page !== lastPage) { items.push({ type:'badge', page }); lastPage = page; }
                              if (hizb != null && hizb !== lastHizb) { items.push({ type:'hizb', hizb }); lastHizb = hizb; }
                              items.push({ type:'cell', an });
                            });
                          } else { Array.from({ length: maxA }, (_, i) => i+1).forEach(an => items.push({ type:'cell', an })); }
                          return items.map((item, i) => {
                            if (item.type === 'badge') return (
                              <span key={`p${item.page}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#c878ff',
                                fontFamily:"'Cinzel',serif", padding:'0 3px',
                                borderLeft: i > 0 ? '1px solid rgba(200,120,255,.2)' : 'none',
                                marginLeft: i > 0 ? 3 : 0, lineHeight:'18px' }}>P{item.page}</span>
                            );
                            if (item.type === 'hizb') return (
                              <span key={`h${item.hizb}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#ffd166',
                                fontFamily:"'Cinzel',serif", padding:'0 3px',
                                borderLeft: i > 0 ? '1px solid rgba(255,209,102,.2)' : 'none',
                                marginLeft: i > 0 ? 2 : 0, lineHeight:'18px' }}>H{item.hizb}</span>
                            );
                            const an = item.an;
                            const score = getAyatQScoreForSn(s.number, an);
                            const inRange = an >= rfN && an <= rtN;
                            const bg = score === null ? "var(--surface3)" : score >= 1 ? "rgba(76,175,129,.35)" : score >= 0.5 ? "rgba(201,168,76,.3)" : "rgba(229,115,115,.2)";
                            const borderCol = score === null ? "var(--border)" : score >= 1 ? "var(--green)" : score >= 0.5 ? "var(--gold)" : "var(--red)";
                            return (
                              <div key={an}
                                onClick={() => { const cur = multiRanges[s.number]||{}; const curFrom = parseInt(cur.from)||1; if(!cur.from||cur.to){setRange(s.number,'from',String(an));setRange(s.number,'to','');}else if(an<curFrom){setRange(s.number,'from',String(an));}else{setRange(s.number,'to',String(an));} }}
                                title={`${an}${score!==null?(score>=1?" ✓":score>0?" ~":" ✗"):""}`}
                                style={{ width:18, height:18, borderRadius:3, cursor:"pointer", fontSize:6,
                                  fontFamily:"'Cinzel',serif", display:"flex", alignItems:"center", justifyContent:"center",
                                  background: inRange ? bg.replace("var(--surface3)","rgba(201,168,76,.05)") : bg,
                                  border:`1px solid ${inRange?"rgba(201,168,76,.5)":borderCol}`,
                                  boxShadow: inRange ? "0 0 0 1px rgba(201,168,76,.2)" : "none",
                                  color: inRange ? "var(--gold2)" : score===null ? "var(--text3)" : score>=1 ? "var(--green)" : score>=0.5 ? "var(--gold)" : "var(--red)",
                                  transition:"all .1s" }}>
                                {an}
                              </div>
                            );
                          });
                        })()}
                      </div>
                      {/* Range inputs */}
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <span style={{ fontSize:7, color:"var(--text3)", letterSpacing:1 }}>DE</span>
                        <input type="number" min="1" max={maxA} value={r.from || ""} placeholder="1"
                          onChange={e => setRange(s.number, 'from', e.target.value)}
                          style={{ width:44, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:5, padding:"4px 5px", color:"var(--text)", fontSize:11, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
                        <span style={{ fontSize:7, color:"var(--text3)" }}>→</span>
                        <input type="number" min="1" max={maxA} value={r.to || ""} placeholder={String(maxA)}
                          onChange={e => setRange(s.number, 'to', e.target.value)}
                          style={{ width:44, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:5, padding:"4px 5px", color:"var(--text)", fontSize:11, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
                        <button onClick={() => setMultiRanges(prev => { const n={...prev}; delete n[s.number]; return n; })}
                          style={{ fontSize:7, letterSpacing:1, padding:"3px 7px", borderRadius:10, cursor:"pointer",
                            fontFamily:"'Cinzel',serif", border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)" }}>RESET</button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
        {multiSns.length > 0 && (
          <button onClick={() => setStage("range")}
            style={{ padding:"12px", fontSize:10, letterSpacing:2, fontFamily:"'Cinzel',serif",
              background:"rgba(201,168,76,.12)", border:"1px solid var(--gold)", color:"var(--gold2)",
              borderRadius:9, cursor:"pointer" }}>
            SUIVANT → ({totalItems} ayats)
          </button>
        )}
      </div>
    );
  }

  // ── Range + Type picker (combined) ──
  if (stage === "range") {
    const isMulti = multiSns.length > 0;

    // ── Multi mode: global plage + per-surah grid + types on one screen ──
    if (isMulti) {
      const TYPE_LABELS = {
        first_word:"Premier mot", last_word:"Dernier mot", missing_word:"Mot manquant",
        next_verse:"Verset suivant", previous_verse:"Verset précédent",
        verse_number:"Numéro du verset", find_ayat:"Trouver le verset",
        reconstruct:"Reconstituer un ayat", reconstruct_page:"Reconstituer une page",
        match_ayat_number:"Lier ayat / numéro", compare_verse:"Comparer sourates",
        find_surah:"Trouver la sourate", page_structure:"Structure de la page",
        revise_word:"🔖 Mot(s) à réviser", revise_part:"🔖 Partie à réviser",
        unknown_word:"Mot inconnu manquant", unknown_pick:"Identifier les mots inconnus",
      };
      const toggle = (t) => setSelectedQTypes(prev => {
        const next = new Set(prev);
        if (next.has(t)) { if (next.size > 1) next.delete(t); } else next.add(t);
        return next;
      });

      // Global plage: compute max ayat across all selected surahs
      const maxAyatGlobal = Math.max(...multiSns.map(sn => surahs.find(s => s.number === sn)?.numberOfAyahs ?? 1));
      const globalFrom = Math.max(1, parseInt(rangeFrom) || 1);
      const globalTo   = Math.min(maxAyatGlobal, parseInt(rangeTo) || maxAyatGlobal);

      // Sync multiRanges to global plage
      const applyGlobal = (f, t) => {
        const ranges = {};
        multiSns.forEach(sn => {
          const max = surahs.find(s => s.number === sn)?.numberOfAyahs ?? 1;
          ranges[sn] = { from: String(Math.max(1, f)), to: String(Math.min(max, t)) };
        });
        setMultiRanges(ranges);
      };

      const getAyatQScoreMulti = (sn, an) => {
        const ld = learnData[`${sn}:${an}`] || {};
        const qs = ld.questionScores || {};
        const activeTypes = selectedQTypes instanceof Set ? selectedQTypes : new Set(ALL_Q_TYPES);
        const keys = Object.keys(qs).filter(k => {
          const p = k.split(':'); if (p.length < 3) return false;
          return activeTypes.has(p.slice(2).join(':'));
        });
        if (!keys.length) return null;
        const last = keys.map(k => { const a = qs[k]; return Array.isArray(a) && a.length ? a[a.length-1] : 0; });
        if (last.every(s => s === 1)) return 1;
        if (last.some(s => s === 1))  return 0.5;
        return 0;
      };

      const totalItems = multiSns.reduce((acc, sn) => {
        const si = surahs.find(s => s.number === sn);
        const max = si?.numberOfAyahs ?? 1;
        const from = Math.max(1, parseInt(multiRanges[sn]?.from) || 1);
        const to   = Math.min(max, parseInt(multiRanges[sn]?.to) || max);
        return acc + (to - from + 1);
      }, 0);

      return (
        <div className="quiz-setup-stage quiz-setup-range quiz-setup-multi-range" style={{ display:"flex", flexDirection:"column", gap:12, padding:"16px 0" }}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <button onClick={() => setStage("multi")} style={{ fontSize:9, letterSpacing:1, padding:"4px 10px",
              fontFamily:"'Cinzel',serif", background:"transparent", border:"1px solid var(--border2)",
              color:"var(--text3)", borderRadius:6, cursor:"pointer" }}>←</button>
            <div style={{ fontSize:9, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
              {multiSns.length} SOURATE{multiSns.length > 1 ? "S" : ""}
            </div>
          </div>

          {/* Global plage */}
          <div style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 14px", display:"flex", flexDirection:"column", gap:10 }}>
            <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>PLAGE (TOUTES LES SOURATES)</div>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <span style={{ fontSize:7, color:"var(--text3)", letterSpacing:1 }}>DE</span>
              <input type="number" min="1" max={maxAyatGlobal} value={rangeFrom} placeholder="1"
                onChange={e => { setRangeFrom(e.target.value); applyGlobal(parseInt(e.target.value)||1, globalTo); }}
                style={{ width:52, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:5,
                  padding:"5px 6px", color:"var(--text)", fontSize:13, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
              <span style={{ fontSize:7, color:"var(--text3)" }}>→</span>
              <input type="number" min="1" max={maxAyatGlobal} value={rangeTo} placeholder={String(maxAyatGlobal)}
                onChange={e => { setRangeTo(e.target.value); applyGlobal(globalFrom, parseInt(e.target.value)||maxAyatGlobal); }}
                style={{ width:52, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:5,
                  padding:"5px 6px", color:"var(--text)", fontSize:13, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
              <button onClick={() => { setRangeFrom("1"); setRangeTo(""); applyGlobal(1, maxAyatGlobal); }}
                style={{ fontSize:7, padding:"3px 8px", borderRadius:10, cursor:"pointer",
                  border:"1px solid var(--gold)", background:"rgba(201,168,76,.08)", color:"var(--gold)",
                  fontFamily:"'Cinzel',serif", letterSpacing:1 }}>TOUT</button>
            </div>

            {/* Per-surah ayat grids — grouped by page */}
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {multiSns.map(sn => {
                const si = surahs.find(s => s.number === sn);
                const max = si?.numberOfAyahs ?? 1;
                const from = Math.max(1, parseInt(multiRanges[sn]?.from) || 1);
                const to   = Math.min(max, parseInt(multiRanges[sn]?.to) || max);
                const pd   = qPageData[sn];
                // group by page
                const byPage = {};
                if (pd?.length) {
                  pd.forEach(({ numberInSurah: an, page }) => { if (!byPage[page]) byPage[page] = []; byPage[page].push(an); });
                } else {
                  byPage['…'] = Array.from({ length: max }, (_, i) => i + 1);
                  ensureQPageData(sn);
                }
                return (
                  <div key={sn}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                      <span style={{ fontSize:7, color:"var(--text3)", letterSpacing:1, fontFamily:"'Cinzel',serif" }}>{si?.englishName.toUpperCase()}</span>
                      <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:13, color:"var(--gold)", direction:"rtl" }}>{si?.name}</span>
                    </div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:2, alignItems:"center" }}>
                      {(() => {
                        const items = [];
                        if (pd?.length) {
                          let lastPage = null;
                          let lastHizb = null;
                          pd.forEach(({ numberInSurah: an, page, hizb }) => {
                            if (page !== lastPage) { items.push({ type:'badge', page }); lastPage = page; }
                            if (hizb != null && hizb !== lastHizb) { items.push({ type:'hizb', hizb }); lastHizb = hizb; }
                            items.push({ type:'cell', an });
                          });
                        } else { Array.from({ length: max }, (_, i) => i+1).forEach(an => items.push({ type:'cell', an })); }
                        return items.map((item, i) => {
                          if (item.type === 'badge') return (
                            <span key={`p${item.page}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#c878ff',
                              fontFamily:"'Cinzel',serif", padding:'0 3px',
                              borderLeft: i > 0 ? '1px solid rgba(200,120,255,.2)' : 'none',
                              marginLeft: i > 0 ? 3 : 0, lineHeight:'16px' }}>P{item.page}</span>
                          );
                          if (item.type === 'hizb') return (
                            <span key={`h${item.hizb}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#ffd166',
                              fontFamily:"'Cinzel',serif", padding:'0 3px',
                              borderLeft: i > 0 ? '1px solid rgba(255,209,102,.2)' : 'none',
                              marginLeft: i > 0 ? 2 : 0, lineHeight:'16px' }}>H{item.hizb}</span>
                          );
                          const an = item.an;
                          const inRange  = an >= from && an <= to;
                          const ldEntry  = learnData[`${sn}:${an}`] || {};
                          const revInfo  = getAyatRevisionInfo(ldEntry);
                          return (
                            <div key={an}
                              title={`${si?.englishName} : Verset ${an} · ${revInfo.label}${inRange ? ' (Dans la sélection)' : ''}`}
                              style={{ width:18, height:18, borderRadius:3, fontSize:7, cursor:"default",
                                display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Cinzel',serif",
                                background: inRange
                                  ? (revInfo.levelId === 'unlearned' ? 'rgba(255,255,255,0.06)' : revInfo.bg)
                                  : (revInfo.levelId !== 'unlearned' ? revInfo.bg : "var(--surface3)"),
                                border:`1px solid ${inRange ? (revInfo.border || "rgba(255,255,255,.2)") : "var(--border)"}`,
                                color: inRange ? revInfo.color : (revInfo.levelId !== 'unlearned' ? revInfo.color : "var(--text3)"),
                                fontWeight: (revInfo.isToRevise || inRange) ? 600 : 400,
                                boxShadow: (inRange && revInfo.glow !== 'none') ? revInfo.glow : "none" }}>
                              {an}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Comprehensive mastery level legend */}
            <div style={{ display:"flex", gap:10, marginTop:4, flexWrap:"wrap", paddingTop:8, borderTop:"1px solid var(--border)" }}>
              {REVISION_LEVEL_LEGEND.map(({ id, label, color, bg, border }) => (
                <div key={id} style={{ display:"flex", alignItems:"center", gap:4 }}>
                  <div style={{ width:10, height:10, borderRadius:2, background:bg, border:`1px solid ${border}` }} />
                  <span style={{ fontSize:7, color:"var(--text3)", letterSpacing:.5 }}>{label}</span>
                </div>
              ))}
            </div>
          </div>

          {!isTrainingTypeLocked && (
            <>
          {/* Types */}
          <div style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 14px", display:"flex", flexDirection:"column", gap:6 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:2 }}>
              <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>TYPES DE QUESTIONS</div>
              <div style={{ display:"flex", gap:4 }}>
                <button onClick={() => setSelectedQTypes(new Set(ALL_Q_TYPES))}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 7px", borderRadius:20, cursor:"pointer",
                    fontFamily:"'Cinzel',serif", border:"1px solid var(--teal)", background:"rgba(62,184,160,.08)", color:"var(--teal)" }}>TOUT</button>
                <button onClick={() => setSelectedQTypes(new Set(["compare_verse"]))}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 7px", borderRadius:20, cursor:"pointer",
                    fontFamily:"'Cinzel',serif", border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)" }}>AUCUN</button>
              </div>
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:4 }}>
              {ALL_Q_TYPES.map(t => {
                const on = selectedQTypes.has(t);
                return (
                  <button key={t} onClick={() => toggle(t)}
                    style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 8px",
                      background: on ? "rgba(62,184,160,.10)" : "var(--surface3)",
                      border:"1px solid " + (on ? "var(--teal)" : "var(--border2)"),
                      borderRadius:6, cursor:"pointer", transition:"all .15s" }}>
                    <div style={{ width:12, height:12, borderRadius:3, flexShrink:0,
                      background: on ? "var(--teal)" : "transparent",
                      border:"1px solid " + (on ? "var(--teal)" : "var(--border2)"),
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:8, color:"var(--surface)" }}>{on ? "✓" : ""}</div>
                    <span style={{ fontSize:7, letterSpacing:.5, fontFamily:"'Cinzel',serif",
                      color: on ? "var(--teal2)" : "var(--text3)" }}>{TYPE_LABELS[t]}</span>
                  </button>
                );
              })}
            </div>
          </div>
            </>
          )}

          {/* Options + Launch */}
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
              fontSize:9, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
              <input type="checkbox" checked={randomize} onChange={e => setRandomize(e.target.checked)}
                style={{ accentColor:"var(--teal)", width:14, height:14 }} />
              ORDRE ALÉATOIRE
            </label>
            <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
              fontSize:9, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
              <input type="checkbox" checked={skipCorrect} onChange={e => setSkipCorrect(e.target.checked)}
                style={{ accentColor:"var(--gold)", width:14, height:14 }} />
              IGNORER LES DÉJÀ CORRECTES
            </label>
            <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
              fontSize:9, letterSpacing:1, color: onlyRevise ? "var(--gold2)" : "var(--text3)", fontFamily:"'Cinzel',serif" }}>
              <input type="checkbox" checked={onlyRevise} onChange={e => setOnlyRevise(e.target.checked)}
                style={{ accentColor:"var(--gold)", width:14, height:14 }} />
              🔖 UNIQUEMENT À RÉVISER{onlyRevise ? ` (${(multiItems||[]).filter(({sn,ayatNum})=>learnData[`${sn}:${ayatNum}`]?.toRevise).length})` : ""}
            </label>

            {/* Answer Mode & Timer Options */}
            <div style={{ background:"var(--surface3)", border:"1px solid var(--border)", borderRadius:8, padding:"12px", display:"flex", flexDirection:"column", gap:10 }}>
              <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
                <span style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>MODE DE RÉPONSE</span>
                <div style={{ display:"flex", gap:6 }}>
                  <button
                    type="button"
                    onClick={() => dispatch(quizActions.setQuizAnswerMode("choice"))}
                    style={{
                      flex: 1, padding: "7px 4px", fontSize: 8.5, fontFamily: "'Cinzel',serif",
                      borderRadius: 6, cursor: "pointer",
                      background: answerMode === "choice" ? "rgba(201,168,76,.15)" : "var(--surface2)",
                      border: `1px solid ${answerMode === "choice" ? "var(--gold)" : "var(--border2)"}`,
                      color: answerMode === "choice" ? "var(--gold2)" : "var(--text3)",
                      fontWeight: answerMode === "choice" ? 700 : 400,
                    }}
                  >
                    ⚡ QCM (4 Choix)
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch(quizActions.setQuizAnswerMode("free"))}
                    style={{
                      flex: 1, padding: "7px 4px", fontSize: 8.5, fontFamily: "'Cinzel',serif",
                      borderRadius: 6, cursor: "pointer",
                      background: answerMode === "free" ? "rgba(62,184,160,.15)" : "var(--surface2)",
                      border: `1px solid ${answerMode === "free" ? "var(--teal)" : "var(--border2)"}`,
                      color: answerMode === "free" ? "var(--teal2)" : "var(--text3)",
                      fontWeight: answerMode === "free" ? 700 : 400,
                    }}
                  >
                    ✍️ Libre / Récitation
                  </button>
                </div>
              </div>

              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>⏱ CHRONOMÈTRE</span>
                <div style={{ display:"flex", gap:6 }}>
                  <button
                    type="button"
                    onClick={() => dispatch(quizActions.toggleQuizSound())}
                    style={{
                      fontSize:8, padding:"3px 8px", borderRadius:6,
                      background: soundEffects ? "rgba(62,184,160,.12)" : "var(--surface2)",
                      border: `1px solid ${soundEffects ? "var(--teal)" : "var(--border2)"}`,
                      color: soundEffects ? "var(--teal2)" : "var(--text3)",
                      cursor: "pointer", fontFamily: "'Cinzel',serif"
                    }}
                  >
                    {soundEffects ? "🔊 Sons ON" : "🔇 Sons OFF"}
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch(quizActions.toggleQuizHaptic())}
                    style={{
                      fontSize:8, padding:"3px 8px", borderRadius:6,
                      background: hapticFeedback ? "rgba(201,168,76,.12)" : "var(--surface2)",
                      border: `1px solid ${hapticFeedback ? "var(--gold)" : "var(--border2)"}`,
                      color: hapticFeedback ? "var(--gold2)" : "var(--text3)",
                      cursor: "pointer", fontFamily: "'Cinzel',serif"
                    }}
                  >
                    {hapticFeedback ? "📳 Haptique ON" : "📵 OFF"}
                  </button>
                </div>
              </div>
              <div style={{ display:"flex", gap:6 }}>
                {[
                  { id: "off", label: "Désactivé" },
                  { id: "15s", label: "⚡ 15s" },
                  { id: "30s", label: "⏱ 30s" },
                  { id: "60s", label: "⏳ 60s" },
                ].map(opt => {
                  const active = timerMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => dispatch(quizActions.setQuizTimerMode(opt.id))}
                      style={{
                        flex: 1, padding: "5px 3px", fontSize: 8, fontFamily: "'Cinzel',serif",
                        borderRadius: 6, cursor: "pointer",
                        background: active ? "rgba(201,168,76,.15)" : "var(--surface2)",
                        border: `1px solid ${active ? "var(--gold)" : "var(--border2)"}`,
                        color: active ? "var(--gold2)" : "var(--text3)",
                        fontWeight: active ? 600 : 400
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button onClick={() => {
              dispatch(quizActions.resetQuizSession());
              setStarted(true);
              setStage("session");
              qNavigate(buildQuizRoute({ timer: timerMode !== "off" ? timerMode : undefined, mode: answerMode }));
            }}
              disabled={(multiItems?.length ?? 0) === 0}
              style={{ padding:"12px", fontSize:10, letterSpacing:2, fontFamily:"'Cinzel',serif",
                background: (multiItems?.length ?? 0) > 0 ? "rgba(201,168,76,.12)" : "var(--surface3)",
                border:`1px solid ${(multiItems?.length ?? 0) > 0 ? "var(--gold)" : "var(--border2)"}`,
                color: (multiItems?.length ?? 0) > 0 ? "var(--gold2)" : "var(--text3)",
                borderRadius:9, cursor: (multiItems?.length ?? 0) > 0 ? "pointer" : "default", marginTop:4 }}>
              {(() => {
                const totalAyats = new Set((multiItems || []).map(i => `${i.sn}:${i.ayatNum}`)).size;
                const estQ = estimateQuizQuestionCount({ itemsCount: totalAyats, selectedTypes: selectedQTypes });
                return totalAyats > 0
                  ? `❓ LANCER (${totalAyats} AYAT${totalAyats > 1 ? 'S' : ''} · ~${estQ} QUESTIONS)`
                  : "(AUCUN AYAT APPRIS DANS LA PLAGE)";
              })()}
            </button>
          </div>
        </div>
      );
    }

    const rfN = Math.max(1, parseInt(rangeFrom) || 1);
    const rtN = Math.min(maxAyat, parseInt(rangeTo) || maxAyat);

    const getAyatQScore = (an) => {
      const ld = learnData[`${selectedSn}:${an}`] || {};
      const qs = ld.questionScores || {};
      const activeTypes = selectedQTypes instanceof Set ? selectedQTypes : new Set(ALL_Q_TYPES);
      const relevantKeys = Object.keys(qs).filter(k => {
        const parts = k.split(':');
        if (parts.length < 3) return false;
        const type = parts.slice(2).join(':');
        return activeTypes.has(type);
      });
      if (relevantKeys.length === 0) return null;
      const lastScores = relevantKeys.map(k => { const arr = qs[k]; return Array.isArray(arr) && arr.length ? arr[arr.length - 1] : 0; });
      if (lastScores.every(s => s === 1)) return 1;
      if (lastScores.some(s => s === 1)) return 0.5;
      if (lastScores.every(s => s === 0)) return 0;
      return 0.5;
    };

    const handleDotClick = (an) => {
      if (clickPhase === "from") {
        setRangeFrom(String(an)); setRangeTo(""); setClickPhase("to");
      } else {
        if (an < rfN) { setRangeFrom(String(an)); setClickPhase("to"); }
        else { setRangeTo(String(an)); setClickPhase("from"); }
      }
    };

    const TYPE_LABELS = {
      first_contact:"🌱 Premier contact (découverte)",
      first_word:"Premier mot", last_word:"Dernier mot", missing_word:"Mot manquant",
      next_verse:"Verset suivant", previous_verse:"Verset précédent",
      verse_number:"Numéro du verset", find_ayat:"Trouver le verset",
      reconstruct:"Reconstituer un ayat", reconstruct_page:"Reconstituer une page",
      match_ayat_number:"Lier ayat / numéro", compare_verse:"Comparer sourates",
      find_surah:"Trouver la sourate", page_structure:"Structure de la page",
      unknown_word:"Mot inconnu manquant", unknown_pick:"Identifier les mots inconnus",
    };
    const toggle = (t) => setSelectedQTypes(prev => {
      const next = new Set(prev);
      if (next.has(t)) { if (next.size > 1) next.delete(t); } else next.add(t);
      return next;
    });

    return (
      <div className="quiz-setup-stage quiz-setup-range" style={{ display:"flex", flexDirection:"column", gap:14, padding:"20px 0" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={() => setStage(multiSns.length > 0 ? "multi" : "surah")} style={{ fontSize:9, letterSpacing:1, padding:"4px 10px",
            fontFamily:"'Cinzel',serif", background:"transparent", border:"1px solid var(--border2)",
            color:"var(--text3)", borderRadius:6, cursor:"pointer" }}>←</button>
          <span style={{ fontFamily:"'Amiri Quran',serif", fontSize:20, color:"var(--gold)", direction:"rtl" }}>{multiSns.length > 0 ? `${multiSns.length} sourates` : surahInfo?.name}</span>
          <span style={{ fontSize:9, color:"var(--text3)", letterSpacing:1 }}>{multiSns.length > 0 ? `${multiItems?.length ?? 0} ayats` : `${maxAyat} VERSETS`}</span>
        </div>

        {/* Ayat progress and mastery ribbon */}
        <div style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", borderBottom: showAvancement ? "1px solid var(--border)" : "none" }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>AVANCEMENT & MAÎTRISE</div>
              <div style={{ display:"flex", gap:4 }}>
                <button
                  onClick={() => { setAvancementMode("ribbon"); setShowAvancement(true); }}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 8px", borderRadius:4, cursor:"pointer",
                    fontFamily:"'Cinzel',serif",
                    border: avancementMode === "ribbon" ? "1px solid var(--teal)" : "1px solid var(--border2)",
                    background: avancementMode === "ribbon" ? "rgba(62,184,160,.15)" : "transparent",
                    color: avancementMode === "ribbon" ? "var(--teal2)" : "var(--text3)" }}>
                  RUBAN MAÎTRISE
                </button>
                <button
                  onClick={() => { setAvancementMode("grid"); setShowAvancement(true); }}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 8px", borderRadius:4, cursor:"pointer",
                    fontFamily:"'Cinzel',serif",
                    border: avancementMode === "grid" ? "1px solid var(--gold)" : "1px solid var(--border2)",
                    background: avancementMode === "grid" ? "rgba(201,168,76,.15)" : "transparent",
                    color: avancementMode === "grid" ? "var(--gold2)" : "var(--text3)" }}>
                  GRILLE COMPACTE
                </button>
              </div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              {showAvancement && (
                <div style={{ fontSize:8, color:"var(--text3)", letterSpacing:1 }}>
                  {clickPhase === "from" ? "CLIQUER : DÉBUT" : `DÉBUT ${rfN} — CLIQUER : FIN`}
                </div>
              )}
              <button
                onClick={() => setShowAvancement(v => !v)}
                style={{ background:"transparent", border:"none", color:"var(--text3)", cursor:"pointer", fontSize:10 }}>
                {showAvancement ? '▲' : '▼'}
              </button>
            </div>
          </div>

          {showAvancement && (
            <div style={{ padding:"12px 14px" }}>
              {avancementMode === "ribbon" ? (
                <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  <SurahAyatsMasteryRibbon
                    surah={surahInfo}
                    learnData={learnData}
                    surahTextCache={{ [selectedSn]: Object.fromEntries((ayatList||[]).map(an => [an, ayatTexts[`${selectedSn}:${an}`]])) }}
                    pageDataForSurah={qPageData[selectedSn]}
                    activeAyatNum={parseInt(rangeFrom) || 1}
                    onSelectAyat={(sn, an) => {
                      handleDotClick(an);
                    }}
                    setLData={setLData}
                    compact={false}
                    showFilter={true}
                  />
                  <div style={{ fontSize:7, color:"var(--text3)", textAlign:"center", letterSpacing:1, fontFamily:"'Cinzel',serif" }}>
                    💡 Cliquez sur un verset pour définir le début ({rfN}) ou la fin ({rtN}) de la plage d'entraînement
                  </div>
                </div>
              ) : (
                <div>
                  {(() => {
                    const pd = qPageData[selectedSn];
                    if (!pd) { ensureQPageData(selectedSn); }
                    const items = [];
                    if (pd?.length) {
                      let lastPage = null;
                      let lastHizb = null;
                      pd.forEach(({ numberInSurah: an, page, hizb }) => {
                        if (page !== lastPage) { items.push({ type:'badge', page }); lastPage = page; }
                        if (hizb != null && hizb !== lastHizb) { items.push({ type:'hizb', hizb }); lastHizb = hizb; }
                        items.push({ type:'cell', an });
                      });
                    } else { Array.from({ length: maxAyat }, (_, i) => i+1).forEach(an => items.push({ type:'cell', an })); }
                    return (
                      <div style={{ display:'flex', flexWrap:'wrap', gap:4, alignItems:'center' }}>
                        {items.map((item, i) => {
                          if (item.type === 'badge') return (
                            <span key={`p${item.page}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#c878ff',
                              fontFamily:"'Cinzel',serif", padding:'0 3px',
                              borderLeft: i > 0 ? '1px solid rgba(200,120,255,.2)' : 'none',
                              marginLeft: i > 0 ? 3 : 0, lineHeight:'22px' }}>P{item.page}</span>
                          );
                          if (item.type === 'hizb') return (
                            <span key={`h${item.hizb}-${i}`} style={{ fontSize:6, letterSpacing:1, color:'#ffd166',
                              fontFamily:"'Cinzel',serif", padding:'0 3px',
                              borderLeft: i > 0 ? '1px solid rgba(255,209,102,.2)' : 'none',
                              marginLeft: i > 0 ? 2 : 0, lineHeight:'22px' }}>H{item.hizb}</span>
                          );
                          const an = item.an;
                          const inRange = an >= rfN && an <= rtN;
                          const isFrom  = an === rfN;
                          const isTo    = an === rtN;
                          const ldEntry = learnData[`${selectedSn}:${an}`] || {};
                          const revInfo = getAyatRevisionInfo(ldEntry);

                          return (
                            <div key={an} onClick={e => { e.stopPropagation(); handleDotClick(an); }}
                              title={`Verset ${an} · ${revInfo.label}${inRange ? ' (Dans la sélection)' : ''}`}
                              style={{ width:24, height:24, borderRadius:5, cursor:"pointer",
                                background: inRange
                                  ? (revInfo.levelId === 'unlearned' ? 'rgba(255,255,255,0.06)' : revInfo.bg)
                                  : (revInfo.levelId !== 'unlearned' ? revInfo.bg : "var(--surface3)"),
                                border: (isFrom || isTo)
                                  ? "2px solid var(--gold2)"
                                  : inRange
                                    ? `1px solid ${revInfo.border || 'rgba(255,255,255,.2)'}`
                                    : "1px solid var(--border)",
                                boxShadow: (isFrom || isTo)
                                  ? "0 0 8px var(--gold)"
                                  : (inRange && revInfo.glow !== 'none')
                                    ? revInfo.glow
                                    : "none",
                                display:"flex", alignItems:"center", justifyContent:"center",
                                fontSize:8,
                                color: inRange ? revInfo.color : (revInfo.levelId !== 'unlearned' ? revInfo.color : "var(--text3)"),
                                fontWeight: (isFrom || isTo || revInfo.isToRevise) ? 700 : 500,
                                fontFamily:"'Cinzel',serif", transition:"all .15s" }}>
                              {an}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* Comprehensive mastery level legend */}
                  <div style={{ display:"flex", gap:10, marginTop:10, flexWrap:"wrap", paddingTop:8, borderTop:"1px solid var(--border)" }}>
                    {REVISION_LEVEL_LEGEND.map(({ id, label, color, bg, border }) => (
                      <div key={id} style={{ display:"flex", alignItems:"center", gap:4 }}>
                        <div style={{ width:10, height:10, borderRadius:2, background:bg, border:`1px solid ${border}` }} />
                        <span style={{ fontSize:7, color:"var(--text3)", letterSpacing:.5 }}>{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Range + Types side by side */}
        <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>

          {/* Plage */}
          <div style={{ flex:"0 0 auto", background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, overflow:"hidden" }}>
            <div onClick={() => setShowPlage(v => !v)}
              style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 16px", cursor:"pointer" }}>
              <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>PLAGE</div>
              <span style={{ fontSize:9, color:"var(--text3)" }}>{showPlage ? '▲' : '▼'}</span>
            </div>
            {showPlage && (
            <div style={{ padding:"0 16px 16px", display:"flex", flexDirection:"column", gap:12 }}>
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <div style={{ display:"flex", flexDirection:"column", gap:3, alignItems:"center" }}>
                <span style={{ fontSize:7, letterSpacing:1, color:"var(--text3)" }}>DE</span>
                <input type="number" min="1" max={maxAyat} value={rangeFrom} onChange={e => { setRangeFrom(e.target.value); setClickPhase("to"); }}
                  style={{ width:52, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:6, padding:"5px 6px", color:"var(--text)", fontSize:13, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
              </div>
              <span style={{ color:"var(--text3)", marginTop:12 }}>→</span>
              <div style={{ display:"flex", flexDirection:"column", gap:3, alignItems:"center" }}>
                <span style={{ fontSize:7, letterSpacing:1, color:"var(--text3)" }}>JUSQU'À</span>
                <input type="number" min="1" max={maxAyat} value={rangeTo} placeholder={String(maxAyat)} onChange={e => { setRangeTo(e.target.value); setClickPhase("from"); }}
                  style={{ width:52, background:"var(--surface3)", border:"1px solid var(--border2)", borderRadius:6, padding:"5px 6px", color:"var(--text)", fontSize:13, fontFamily:"'Cinzel',serif", textAlign:"center", outline:"none" }} />
              </div>
            </div>
            <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
              {[5,10,20].map(n => (
                <button key={n} onClick={() => { setRangeFrom("1"); setRangeTo(String(Math.min(n, maxAyat))); setClickPhase("from"); }}
                  style={{ fontSize:7, letterSpacing:1, padding:"3px 7px", borderRadius:20, cursor:"pointer", fontFamily:"'Cinzel',serif",
                    border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)" }}>
                  1→{Math.min(n, maxAyat)}
                </button>
              ))}
              <button onClick={() => { setRangeFrom("1"); setRangeTo(String(maxAyat)); setClickPhase("from"); }}
                style={{ fontSize:7, letterSpacing:1, padding:"3px 7px", borderRadius:20, cursor:"pointer", fontFamily:"'Cinzel',serif",
                  border:"1px solid var(--gold)", background:"rgba(201,168,76,.08)", color:"var(--gold)" }}>TOUS</button>
            </div>
            </div>
            )}
          </div>

          {!isTrainingTypeLocked && (
            <>
          {/* Types */}
          <div style={{ flex:1, background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"16px", display:"flex", flexDirection:"column", gap:8 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <div style={{ fontSize:8, letterSpacing:2, color:"var(--text3)" }}>TYPES</div>
              <div style={{ display:"flex", gap:4 }}>
                <button onClick={() => setSelectedQTypes(new Set(ALL_Q_TYPES))}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 7px", borderRadius:20, cursor:"pointer",
                    fontFamily:"'Cinzel',serif", border:"1px solid var(--teal)", background:"rgba(62,184,160,.08)", color:"var(--teal)" }}>TOUT</button>
                <button onClick={() => setSelectedQTypes(new Set(["reconstruct"]))}
                  style={{ fontSize:7, letterSpacing:1, padding:"2px 7px", borderRadius:20, cursor:"pointer",
                    fontFamily:"'Cinzel',serif", border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)" }}>AUCUN</button>
              </div>
            </div>
            {ALL_Q_TYPES.map(t => {
              const on = selectedQTypes.has(t);
              // find_surah and compare_verse only work in multi-surah mode
              const multiOnly = t === 'find_surah' || t === 'compare_verse';
              const needsUnknown = t === 'unknown_word' || t === 'unknown_pick';
              // disable unknown types if no ayat in range has unknownWords
              const hasAnyUnknown = (ayatList||[]).some(an => (learnData[`${selectedSn}:${an}`]?.unknownWords||[]).length > 0);
              const disabled  = multiOnly || (needsUnknown && !hasAnyUnknown); // disabled in mono mode
              return (
                <button key={t} onClick={() => !disabled && toggle(t)}
                  title={disabled ? 'Disponible en mode multi-sourates uniquement' : undefined}
                  style={{ display:"flex", alignItems:"center", gap:7, padding:"7px 10px",
                    background: disabled ? "var(--surface2)" : on ? "rgba(62,184,160,.10)" : "var(--surface3)",
                    border:"1px solid " + (disabled ? "var(--border)" : on ? "var(--teal)" : "var(--border2)"),
                    borderRadius:7, cursor: disabled ? "not-allowed" : "pointer",
                    opacity: disabled ? .38 : 1,
                    transition:"all .15s", textAlign:"left" }}>
                  <div style={{ width:14, height:14, borderRadius:4, flexShrink:0,
                    background: on && !disabled ? "var(--teal)" : "transparent",
                    border:"1px solid " + (on && !disabled ? "var(--teal)" : "var(--border2)"),
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:9, color:"var(--surface)" }}>
                    {on && !disabled ? "✓" : ""}
                  </div>
                  <span style={{ fontSize:8, letterSpacing:.5, fontFamily:"'Cinzel',serif",
                    color: on && !disabled ? "var(--teal2)" : "var(--text3)" }}>{TYPE_LABELS[t]}
                    {disabled && <span style={{fontSize:6,color:'var(--text3)',marginLeft:4}}>MULTI</span>}
                  </span>
                </button>
              );
            })}
          </div>
            </>
          )}
        </div>

        {/* Options + Launch */}
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
            fontSize:9, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
            <input type="checkbox" checked={randomize} onChange={e => setRandomize(e.target.checked)}
              style={{ accentColor:"var(--teal)", width:14, height:14 }} />
            ORDRE ALÉATOIRE
          </label>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
            fontSize:9, letterSpacing:1, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>
            <input type="checkbox" checked={skipCorrect} onChange={e => setSkipCorrect(e.target.checked)}
              style={{ accentColor:"var(--gold)", width:14, height:14 }} />
            IGNORER LES DÉJÀ CORRECTES
          </label>
          <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer",
            fontSize:9, letterSpacing:1, color: onlyRevise ? "var(--gold2)" : "var(--text3)", fontFamily:"'Cinzel',serif" }}>
            <input type="checkbox" checked={onlyRevise} onChange={e => setOnlyRevise(e.target.checked)}
              style={{ accentColor:"var(--gold)", width:14, height:14 }} />
            🔖 UNIQUEMENT À RÉVISER{onlyRevise ? ` (${ayatList.filter(an => learnData[`${selectedSn}:${an}`]?.toRevise).length})` : ""}
          </label>

          {/* Answer Mode & Timer Options */}
          <div style={{ background:"var(--surface3)", border:"1px solid var(--border)", borderRadius:8, padding:"12px", display:"flex", flexDirection:"column", gap:10 }}>
            <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
              <span style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>MODE DE RÉPONSE</span>
              <div style={{ display:"flex", gap:6 }}>
                <button
                  type="button"
                  onClick={() => dispatch(quizActions.setQuizAnswerMode("choice"))}
                  style={{
                    flex: 1, padding: "7px 4px", fontSize: 8.5, fontFamily: "'Cinzel',serif",
                    borderRadius: 6, cursor: "pointer",
                    background: answerMode === "choice" ? "rgba(201,168,76,.15)" : "var(--surface2)",
                    border: `1px solid ${answerMode === "choice" ? "var(--gold)" : "var(--border2)"}`,
                    color: answerMode === "choice" ? "var(--gold2)" : "var(--text3)",
                    fontWeight: answerMode === "choice" ? 700 : 400,
                  }}
                >
                  ⚡ QCM (4 Choix)
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(quizActions.setQuizAnswerMode("free"))}
                  style={{
                    flex: 1, padding: "7px 4px", fontSize: 8.5, fontFamily: "'Cinzel',serif",
                    borderRadius: 6, cursor: "pointer",
                    background: answerMode === "free" ? "rgba(62,184,160,.15)" : "var(--surface2)",
                    border: `1px solid ${answerMode === "free" ? "var(--teal)" : "var(--border2)"}`,
                    color: answerMode === "free" ? "var(--teal2)" : "var(--text3)",
                    fontWeight: answerMode === "free" ? 700 : 400,
                  }}
                >
                  ✍️ Libre / Récitation
                </button>
              </div>
            </div>

            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ fontSize:8, letterSpacing:2, color:"var(--text3)", fontFamily:"'Cinzel',serif" }}>⏱ CHRONOMÈTRE</span>
              <div style={{ display:"flex", gap:6 }}>
                <button
                  type="button"
                  onClick={() => dispatch(quizActions.toggleQuizSound())}
                  style={{
                    fontSize:8, padding:"3px 8px", borderRadius:6,
                    background: soundEffects ? "rgba(62,184,160,.12)" : "var(--surface2)",
                    border: `1px solid ${soundEffects ? "var(--teal)" : "var(--border2)"}`,
                    color: soundEffects ? "var(--teal2)" : "var(--text3)",
                    cursor: "pointer", fontFamily: "'Cinzel',serif"
                  }}
                >
                  {soundEffects ? "🔊 Sons ON" : "🔇 Sons OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => dispatch(quizActions.toggleQuizHaptic())}
                  style={{
                    fontSize:8, padding:"3px 8px", borderRadius:6,
                    background: hapticFeedback ? "rgba(201,168,76,.12)" : "var(--surface2)",
                    border: `1px solid ${hapticFeedback ? "var(--gold)" : "var(--border2)"}`,
                    color: hapticFeedback ? "var(--gold2)" : "var(--text3)",
                    cursor: "pointer", fontFamily: "'Cinzel',serif"
                  }}
                >
                  {hapticFeedback ? "📳 Haptique ON" : "📵 OFF"}
                </button>
              </div>
            </div>
            <div style={{ display:"flex", gap:6 }}>
              {[
                { id: "off", label: "Désactivé" },
                { id: "15s", label: "⚡ 15s" },
                { id: "30s", label: "⏱ 30s" },
                { id: "60s", label: "⏳ 60s" },
              ].map(opt => {
                const active = timerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => dispatch(quizActions.setQuizTimerMode(opt.id))}
                    style={{
                      flex: 1, padding: "5px 3px", fontSize: 8, fontFamily: "'Cinzel',serif",
                      borderRadius: 6, cursor: "pointer",
                      background: active ? "rgba(201,168,76,.15)" : "var(--surface2)",
                      border: `1px solid ${active ? "var(--gold)" : "var(--border2)"}`,
                      color: active ? "var(--gold2)" : "var(--text3)",
                      fontWeight: active ? 600 : 400
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button onClick={() => {
            dispatch(quizActions.resetQuizSession());
            setStarted(true);
            setStage("session");
            const targetUrl = multiSns.length > 0
              ? buildQuizRoute({ timer: timerMode !== "off" ? timerMode : undefined, mode: answerMode })
              : buildQuizRoute({
                  sn: selectedSn,
                  rf: rangeFrom,
                  rt: rangeTo || maxAyat,
                  qi: 0,
                  timer: timerMode !== "off" ? timerMode : undefined,
                  mode: answerMode,
                });
            const trainingUrl = trainingType && QUESTION_TYPES.some(type => type.id === trainingType)
              ? `${targetUrl}${targetUrl.includes("?") ? "&" : "?"}training=1&trainingType=${encodeURIComponent(trainingType)}`
              : targetUrl;
            qNavigate(trainingUrl);
          }}
            style={{ padding:"12px", fontSize:10, letterSpacing:2, fontFamily:"'Cinzel',serif",
              background:"rgba(201,168,76,.12)", border:"1px solid var(--gold)", color:"var(--gold2)",
              borderRadius:9, cursor:"pointer", marginTop:4 }}>
            {(() => {
              const hasFC = onlyFirstContact || (selectedQTypes instanceof Set && selectedQTypes.has('first_contact'));
              const learnedInRange = ayatList.filter(an => learnData[`${selectedSn}:${an}`]?.learned);
              const fcInRange = ayatList.filter(an => isFirstContactAyat(learnData[`${selectedSn}:${an}`]));
              const toReviseInRange = (hasFC ? ayatList : learnedInRange).filter(an => learnData[`${selectedSn}:${an}`]?.toRevise);
              const basePool = onlyRevise ? toReviseInRange : (hasFC ? (fcInRange.length > 0 ? fcInRange : ayatList) : learnedInRange);
              const count = basePool.length;
              const estQ = estimateQuizQuestionCount({ itemsCount: count > 0 ? count : ayatList.length, selectedTypes: selectedQTypes });
              return `❓ LANCER (${count > 0 ? `${count} AYAT${count > 1 ? 'S' : ''}` : `${ayatList.length} EN DÉCOUVERTE`} · ~${estQ} Q)`;
            })()}
          </button>
        </div>
      </div>
    );
  }

  // ── Reusable question type library (available without starting a quiz) ──
  if (stage === "types") {
    return (
      <div className="quiz-setup-stage quiz-setup-types">
      <QuestionTypeLibrary
        onBack={() => setStage("surah")}
        onPractice={(type) => {
          setSelectedQTypes(new Set([type.id]));
          setMultiSns([]);
          setOnlyRevise(false);
          setOnlyFirstContact(false);
          setStage(selectedSn ? "range" : "surah");
        }}
      />
      </div>
    );
  }

  // ── Active session ──
  if (stage === "session" || started) {
    const isMulti = multiSns.length > 0;
    const mergedTexts = isMulti ? { ...ayatTexts, ...multiTexts } : ayatTexts;
    const filteredAyatList  = onlyRevise ? ayatList.filter(an => learnData[`${selectedSn}:${an}`]?.toRevise) : ayatList;
    const filteredMultiItems = onlyRevise ? (multiItems||[]).filter(({sn,ayatNum}) => learnData[`${sn}:${ayatNum}`]?.toRevise) : multiItems;
    return (
      <QuestionsMode
        selectedSn={isMulti ? null : selectedSn}
        ayatList={isMulti ? [] : (filteredAyatList.length ? filteredAyatList : ayatList)}
        multiItems={savedMistakesToReview
          ? savedMistakesToReview.flatMap(mistake => {
              const candidates = Array.isArray(mistake.items) && mistake.items.length
                ? mistake.items
                : [{ sn: mistake.sn, ayatNum: mistake.ayatNum }];
              return candidates.map(item => ({
                sn: Number(item.sn ?? mistake.sn),
                ayatNum: Number(item.ayatNum ?? mistake.ayatNum),
              })).filter(item => item.sn > 0 && item.ayatNum > 0);
            }).filter((item, index, list) => list.findIndex(other => other.sn === item.sn && other.ayatNum === item.ayatNum) === index)
          : (isMulti ? (filteredMultiItems?.length ? filteredMultiItems : multiItems) : undefined)}
        mistakesToReview={savedMistakesToReview || undefined}
        surahs={surahs}
        learnData={learnData}
        setLData={setLData}
        ayatTexts={mergedTexts}
        randomize={randomize}
        selectedQTypes={selectedQTypes}
        initialQIdx={initialQIdx || 0}
        onQIdxChange={isMulti ? undefined : (qi) => qNavigate(`/revision/questions/${selectedSn}/${rangeFrom}/${rangeTo || maxAyat}/${qi}${trainingType ? `?training=1&trainingType=${encodeURIComponent(trainingType)}` : ""}`, { replace: true })}
        onDone={() => {
          setStarted(false);
          setStage("resume");
          setSavedMistakesToReview(null);
          qNavigate(trainingType ? "/training" : "/revision/questions");
        }}
        skipCorrect={skipCorrect}
        trainingMode={Boolean(trainingType)}
        trainingType={trainingType}
      />
    );
  }
}
