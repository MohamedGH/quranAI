import React, { useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { sel, playerActions } from "../../store.js";
import {
  extractWordTimings,
  generateRandomPassageWordIndices,
  hasAyatTimestamps,
} from "../../utils/audioSilenceManager.js";

const actionStyle = (active, tone = "gold") => ({
  minHeight: 36, padding: "7px 10px", borderRadius: 8,
  border: active ? `1px solid var(--${tone})` : "1px solid var(--border2)",
  background: active ? (tone === "teal" ? "rgba(62,184,160,.15)" : "rgba(201,168,76,.15)") : "var(--surface2)",
  color: active ? (tone === "teal" ? "var(--teal2)" : "var(--gold2)") : "var(--text2)",
  fontSize: 9, fontWeight: active ? 700 : 500, cursor: "pointer",
});

export function AudioMuteQuizControl({ timestamps = null, surahNum = null, ayatNum = null, onLoadTimestamps = null, loadStatus = null }) {
  const dispatch = useDispatch();
  const mode = useSelector(sel.audioQuizMode) || "off";
  const selectedMap = useSelector(sel.audioQuizSelectedWordsMap) || {};
  const randomWordCount = useSelector(sel.audioQuizRandomWordCount) || 3;
  const randomSeed = useSelector(sel.audioQuizRandomSeed) || 1;
  const ayatKey = surahNum != null && ayatNum != null ? `${surahNum}:${ayatNum}` : "current";
  const hasTimestamps = useMemo(() => hasAyatTimestamps(timestamps), [timestamps]);
  const wordTimings = useMemo(() => hasTimestamps ? extractWordTimings(timestamps) : [], [hasTimestamps, timestamps]);
  const selectedIndices = selectedMap[ayatKey] || [];
  const randomIndices = useMemo(() => generateRandomPassageWordIndices({
    totalWords: wordTimings.length, wordCount: randomWordCount, seed: randomSeed, key: ayatKey,
  }), [wordTimings.length, randomWordCount, randomSeed, ayatKey]);
  const maskedIndices = mode === "random" ? randomIndices : selectedIndices;
  const preview = maskedIndices.map((index) => wordTimings[index]?.text).filter(Boolean).join(" ");
  const currentLoadStatus = loadStatus?.verseKey && loadStatus.verseKey !== `${surahNum}:${ayatNum}` ? null : loadStatus;
  const isLoadingTimestamps = currentLoadStatus?.status === "loading" || currentLoadStatus?.status === "attempt";


  return (
    <section aria-label="Quiz de récitation audio" style={{
      display: "flex", flexDirection: "column", gap: 12, padding: 12,
      borderRadius: 10, border: "1px solid rgba(201,168,76,.3)", background: "var(--surface2)",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ color: "var(--gold2)", fontFamily: "'Cinzel',serif", fontSize: 11, fontWeight: 700, letterSpacing: .7 }}>
            QUIZ AUDIO — RÉCITATION À TROUS
          </div>
          <div style={{ color: "var(--text3)", fontSize: 9, lineHeight: 1.5, marginTop: 4 }}>
            Certains mots sont rendus muets pendant leur durée exacte. À vous de réciter les passages manquants.
          </div>
          {surahNum != null && ayatNum != null && <div style={{ color: "var(--text2)", fontSize: 9, marginTop: 5 }}>Sourate {surahNum} · Ayat {ayatNum}</div>}
        </div>
        <span style={{
          flexShrink: 0, borderRadius: 20, padding: "4px 8px", fontSize: 8, fontWeight: 700,
          color: mode === "off" ? "var(--text3)" : "var(--teal2)",
          background: mode === "off" ? "var(--surface3)" : "rgba(62,184,160,.12)",
        }}>{mode === "off" ? "DÉSACTIVÉ" : mode === "selected" ? "MANUEL" : "ALÉATOIRE"}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
        <button type="button" onClick={() => dispatch(playerActions.setAudioQuizMode("off"))} aria-pressed={mode === "off"} style={actionStyle(mode === "off")}>DÉSACTIVÉ</button>
        <button type="button" onClick={() => dispatch(playerActions.setAudioQuizMode("selected"))} aria-pressed={mode === "selected"} style={actionStyle(mode === "selected")}>CHOIX MANUEL</button>
        <button type="button" onClick={() => dispatch(playerActions.setAudioQuizMode("random"))} aria-pressed={mode === "random"} style={actionStyle(mode === "random", "teal")}>AU HASARD</button>
      </div>

      {!hasTimestamps ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 8, background: "rgba(245,158,11,.07)", border: "1px solid rgba(245,158,11,.25)" }}>
          <div style={{ color: "var(--gold2)", fontSize: 9, fontWeight: 700 }}>TIMESTAMPS REQUIS</div>
          <div style={{ color: "var(--text3)", fontSize: 9, lineHeight: 1.5 }}>
            Le mode quiz ne coupe le son que lorsque l'alignement audio de cet ayat est disponible. Aucune durée approximative n'est utilisée.
          </div>
          {onLoadTimestamps && <button
            type="button"
            disabled={isLoadingTimestamps}
            onClick={async () => {
              try { await onLoadTimestamps(); }
              catch (error) { console.error("[QuranAI][Timestamps] UI load action failed:", error); }
            }}
            style={{ ...actionStyle(false), alignSelf: "flex-start", opacity: isLoadingTimestamps ? .6 : 1, cursor: isLoadingTimestamps ? "wait" : "pointer" }}
          >{isLoadingTimestamps ? "CHARGEMENT…" : "CHARGER / RÉESSAYER"}</button>}
          {currentLoadStatus?.message && <div
            role="status"
            aria-live="polite"
            style={{
              padding: 9, borderRadius: 7, fontSize: 9, lineHeight: 1.55,
              color: currentLoadStatus.status === "error" ? "#fecaca" : currentLoadStatus.status === "loaded" ? "var(--teal2)" : "var(--text2)",
              background: currentLoadStatus.status === "error" ? "rgba(239,68,68,.10)" : currentLoadStatus.status === "loaded" ? "rgba(62,184,160,.10)" : "var(--surface3)",
              border: `1px solid ${currentLoadStatus.status === "error" ? "rgba(239,68,68,.35)" : currentLoadStatus.status === "loaded" ? "rgba(62,184,160,.25)" : "var(--border)"}`,
            }}
          >{currentLoadStatus.message}</div>}
        </div>
      ) : (
        <>
          {mode === "selected" && (
            <>
              <div style={{ color: "var(--text2)", fontSize: 9, lineHeight: 1.5 }}>
                Touchez les mots à masquer. La sélection est mémorisée séparément pour chaque ayat.
              </div>
              <div dir="rtl" style={{
                display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 190, overflowY: "auto",
                padding: 8, borderRadius: 8, background: "var(--surface3)", border: "1px solid var(--border)",
              }}>
                {wordTimings.map((word) => {
                  const active = selectedIndices.includes(word.index);
                  return (
                    <button key={word.index} type="button" aria-pressed={active}
                      onClick={() => dispatch(playerActions.toggleAudioQuizSelectedWord({ key: ayatKey, wordIndex: word.index }))}
                      style={{
                        padding: "5px 8px", borderRadius: 7,
                        border: active ? "1px solid var(--gold)" : "1px solid var(--border2)",
                        background: active ? "rgba(201,168,76,.2)" : "var(--surface2)",
                        color: active ? "var(--gold2)" : "var(--text)",
                        fontFamily: "'Amiri Quran',serif", fontSize: 17, lineHeight: 1.6, cursor: "pointer",
                      }}>{word.text}</button>
                  );
                })}
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ color: "var(--text3)", fontSize: 9 }}>{selectedIndices.length} mot(s) sélectionné(s)</span>
                <button type="button" disabled={!selectedIndices.length}
                  onClick={() => dispatch(playerActions.clearAudioQuizSelectedWords(ayatKey))}
                  style={{ ...actionStyle(false), opacity: selectedIndices.length ? 1 : .45 }}>EFFACER LA SÉLECTION</button>
              </div>
            </>
          )}

          {mode === "random" && (
            <>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, color: "var(--text2)", fontSize: 9 }}>
                <span>Longueur du passage muet</span>
                <select aria-label="Nombre de mots du passage aléatoire" value={Math.min(randomWordCount, Math.max(1, wordTimings.length))}
                  onChange={(event) => dispatch(playerActions.setAudioQuizRandomWordCount(Number(event.target.value)))}
                  style={{ maxWidth: 100, padding: "6px 8px", borderRadius: 7, border: "1px solid var(--border2)", background: "var(--surface3)", color: "var(--text)", fontSize: 9 }}>
                  {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].filter((count) => count <= wordTimings.length)
                    .map((count) => <option key={count} value={count}>{count} mot{count > 1 ? "s" : ""}</option>)}
                </select>
              </label>
              <div style={{ padding: 10, borderRadius: 8, background: "var(--surface3)", border: "1px solid var(--border)" }}>
                <div style={{ color: "var(--text3)", fontSize: 8, marginBottom: 5 }}>PASSAGE QUI SERA MASQUÉ</div>
                <div dir="rtl" style={{ color: "var(--gold2)", fontFamily: "'Amiri Quran',serif", fontSize: 20, lineHeight: 1.9, textAlign: "right" }}>
                  {preview || "Aucun mot disponible"}
                </div>
              </div>
              <button type="button" onClick={() => dispatch(playerActions.rerollAudioQuiz())}
                style={{ ...actionStyle(true, "teal"), alignSelf: "flex-start" }}>↻ NOUVEAU TIRAGE</button>
              <div style={{ color: "var(--text3)", fontSize: 8, lineHeight: 1.45 }}>
                Le tirage reste identique pendant la lecture et change uniquement lorsque vous demandez un nouveau passage.
              </div>
            </>
          )}

          {mode === "off" && <div style={{ color: "var(--text3)", fontSize: 9, lineHeight: 1.5 }}>
            Activez le choix manuel pour sélectionner précisément les mots, ou le mode aléatoire pour masquer un passage continu différent selon l'ayat.
          </div>}
          {mode === "selected" && selectedIndices.length > 0 && <div style={{ padding: 8, borderRadius: 7, background: "rgba(201,168,76,.08)", color: "var(--gold2)", fontSize: 9 }}>
            Le son sera coupé sur {selectedIndices.length} mot(s) au total, en respectant leurs timestamps.
          </div>}
        </>
      )}
    </section>
  );
}
