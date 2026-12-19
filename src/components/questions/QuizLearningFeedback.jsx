import React from "react";
import { getProgressiveQuizHints, getQuizCorrection } from "../../utils/quizFeedback.js";

const panelStyle = {
  width: "100%",
  borderRadius: 10,
  padding: "12px 14px",
  display: "flex",
  flexDirection: "column",
  gap: 9,
};
const actionStyle = {
  minHeight: 38,
  padding: "8px 11px",
  borderRadius: 7,
  fontSize: 9,
  letterSpacing: 0.6,
  fontFamily: "'Cinzel',serif",
  cursor: "pointer",
};

export function ProgressiveQuizHint({ question, level = 0, onRevealNext }) {
  const hints = getProgressiveQuizHints(question);
  const visibleLevel = Math.min(level, hints.length);
  return (
    <section className="quiz-feedback-panel quiz-feedback-hints" aria-label="Indices progressifs" style={{
      ...panelStyle, background: "rgba(62,184,160,.06)", border: "1px solid rgba(62,184,160,.28)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <strong style={{ color: "var(--teal2)", fontSize: 8, letterSpacing: 1.5, fontFamily: "'Cinzel',serif" }}>INDICES PROGRESSIFS</strong>
        <span style={{ color: "var(--text3)", fontSize: 8 }}>{visibleLevel}/{hints.length} affiché{visibleLevel > 1 ? "s" : ""}</span>
      </div>
      {hints.slice(0, visibleLevel).map((hint, index) => (
        <div key={index} aria-live="polite" style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "7px 9px", borderRadius: 7, background: "var(--surface2)" }}>
          <span style={{ color: "var(--teal2)", fontSize: 9, fontWeight: 700, flexShrink: 0 }}>{index + 1}.</span>
          <span style={{ color: "var(--text2)", fontSize: 10, lineHeight: 1.55 }}>{hint}</span>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span style={{ color: "var(--text3)", fontSize: 8 }}>
          {visibleLevel === 0 ? "Essaie d'abord sans aide." : visibleLevel < hints.length ? "Un indice supplémentaire reste disponible." : "Tous les indices sont affichés."}
        </span>
        {visibleLevel < hints.length && (
          <button className="quiz-feedback-action" type="button" onClick={onRevealNext} style={{
            ...actionStyle, color: "var(--teal2)", border: "1px solid var(--teal)", background: "rgba(62,184,160,.10)", whiteSpace: "nowrap",
          }}>
            {visibleLevel === 0 ? "Afficher l'indice 1" : "Afficher l'indice 2"}
          </button>
        )}
      </div>
    </section>
  );
}

export function QuizCorrectionPanel({ question, level = 1, attempts = 1, userAnswer = "", onRevealMore, onShowAnswer, onRetry, onCommit }) {
  const correction = getQuizCorrection(question);
  const showMethod = level >= 2;
  const showAnswer = level >= 3;
  return (
    <section className="quiz-feedback-panel quiz-feedback-correction" aria-label="Correction guidée" aria-live="polite" style={{
      ...panelStyle, background: "rgba(224,90,90,.055)", border: "1px solid rgba(224,90,90,.32)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <strong style={{ color: "var(--red)", fontSize: 9, letterSpacing: 1.2, fontFamily: "'Cinzel',serif" }}>COMPRENDRE L'ERREUR</strong>
        <span style={{ color: "var(--text3)", fontSize: 8 }}>{correction.typeLabel} · essai {attempts}</span>
      </div>
      {userAnswer && (
        <div style={{ padding: "7px 9px", borderRadius: 7, background: "var(--surface2)" }}>
          <div style={{ fontSize: 8, color: "var(--text3)", marginBottom: 3 }}>TA PROPOSITION</div>
          <div dir="auto" style={{ fontSize: 11, color: "var(--text2)", lineHeight: 1.6, whiteSpace: "pre-line" }}>{userAnswer}</div>
        </div>
      )}
      <div style={{ padding: "9px 10px", borderRadius: 7, background: "var(--surface2)" }}>
        <div style={{ fontSize: 8, color: "var(--gold2)", letterSpacing: 1, marginBottom: 4 }}>POINT À VÉRIFIER</div>
        <div style={{ color: "var(--text1)", fontSize: 10, lineHeight: 1.6 }}>{correction.focus}</div>
      </div>
      {showMethod && (
        <div style={{ padding: "9px 10px", borderRadius: 7, background: "var(--surface2)" }}>
          <div style={{ fontSize: 8, color: "var(--teal2)", letterSpacing: 1, marginBottom: 4 }}>MÉTHODE DE CORRECTION</div>
          <div style={{ color: "var(--text1)", fontSize: 10, lineHeight: 1.6 }}>{correction.method}</div>
        </div>
      )}
      {showAnswer && (
        <div style={{ padding: "10px 11px", borderRadius: 8, background: "rgba(201,168,76,.08)", border: "1px solid var(--gold)" }}>
          <div style={{ fontSize: 8, color: "var(--gold2)", letterSpacing: 1.2, marginBottom: 6 }}>RÉPONSE ATTENDUE</div>
          <div dir="auto" style={{
            color: "var(--text1)", fontSize: 14, lineHeight: 1.8, whiteSpace: "pre-line", overflowWrap: "anywhere",
            fontFamily: /[\u0600-\u06ff]/.test(correction.expectedAnswer) ? "'Amiri Quran',serif" : "'Cinzel',serif",
          }}>
            {correction.expectedAnswer || "La réponse de référence n'est pas disponible pour cet exercice."}
          </div>
          <div style={{ color: "var(--text3)", fontSize: 9, lineHeight: 1.55, marginTop: 6 }}>{correction.answerNote}</div>
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
        {!showMethod && (
          <button className="quiz-feedback-action" type="button" onClick={onRevealMore} style={{
            ...actionStyle, flex: "1 1 150px", color: "var(--teal2)", border: "1px solid var(--teal)", background: "rgba(62,184,160,.08)",
          }}>Obtenir un indice de correction</button>
        )}
        {!showAnswer && (
          <button className="quiz-feedback-action" type="button" onClick={onShowAnswer} style={{
            ...actionStyle, flex: "1 1 145px", color: "var(--gold2)", border: "1px solid var(--gold)", background: "rgba(201,168,76,.08)",
          }}>Voir la correction complète</button>
        )}
        {!showAnswer && (
          <button className="quiz-feedback-action" type="button" onClick={onRetry} style={{
            ...actionStyle, flex: "1 1 125px", color: "var(--text2)", border: "1px solid var(--border2)", background: "transparent",
          }}>Réessayer sans la réponse</button>
        )}
        <button className="quiz-feedback-action" type="button" onClick={onCommit} style={{
          ...actionStyle, flex: "1 1 135px", color: "var(--text2)", border: "1px solid var(--border2)", background: "transparent",
        }}>
          {showAnswer ? "J'ai compris — continuer" : "Enregistrer l'erreur"}
        </button>
      </div>
    </section>
  );
}
