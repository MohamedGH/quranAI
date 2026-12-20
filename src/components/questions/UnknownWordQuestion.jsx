import React, { useState } from "react";
import { normalizeArabic } from "../../utils/recitationDiff.js";

export function UnknownWordQuestion({ q, onAnswer, onHint }) {
  const answerWords = React.useMemo(() => (q.answer || "").split("|").filter(Boolean), [q.answer]);
  const isMulti = answerWords.length > 1;
  const [vals, setVals] = React.useState(() => answerWords.map(() => ""));
  const [shaken, setShaken] = React.useState(false);
  const [checked, setChecked] = React.useState(false);
  const [correctArr, setCorrectArr] = React.useState([]);
  const correct = correctArr.length > 0 && correctArr.every(Boolean);
  const normalizeAnswer = value => value.trim().replace(/[ؐ-ًؚ-ٰٟۖ-ۭ\u200c]/g, "").replace(/أ|إ|آ/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  const setValAt = (index, value) => setVals(previous => previous.map((item, itemIndex) => itemIndex === index ? value : item));
  const allFilled = vals.every(value => value.trim().length > 0);

  const submit = () => {
    if (checked || !allFilled) return;
    const results = answerWords.map((word, index) => normalizeAnswer(vals[index]) === normalizeAnswer(word));
    if (results.some(result => !result)) {
      setShaken(true);
      window.setTimeout(() => setShaken(false), 500);
    }
    setCorrectArr(results);
    setChecked(true);
  };
  const proceed = removeRevise => onAnswer(correct, removeRevise, vals.filter(Boolean).join(" · "));

  return (
    <section className="quiz-specialized quiz-missing-word" aria-label="Exercice Mot manquant">
      <header className="quiz-specialized-heading">
        <div className="quiz-specialized-kicker">RAPPEL DU VERSET</div>
        <div className="quiz-specialized-title">Retrouve le ou les mots manquants</div>
        <p>Observe le contexte, puis écris chaque mot en arabe. Les signes vocaliques sont pris en compte avec tolérance.</p>
        <div className="quiz-exercise-progress">
          <div className="quiz-exercise-progress-track" role="progressbar" aria-label="Progression des mots manquants"
            aria-valuemin={0} aria-valuemax={answerWords.length} aria-valuenow={vals.filter(value => value.trim()).length}>
            <span style={{ width: (answerWords.length ? vals.filter(value => value.trim()).length / answerWords.length * 100 : 0) + "%" }} />
          </div>
          <span>{vals.filter(value => value.trim()).length} / {answerWords.length} réponse(s) saisie(s)</span>
        </div>
      </header>
      <div className="quiz-missing-verse" dir="rtl" aria-label="Verset avec mot(s) manquant(s)">
        <span className="quiz-missing-verse-kicker" dir="ltr">CONTEXTE CORANIQUE</span><div>{q.questionData}</div>
      </div>

      {!checked ? (
        <>
          <div className="quiz-missing-input-list">
            {answerWords.map((_, index) => (
              <label className="quiz-missing-input-card" key={index}>
                <span className="quiz-missing-input-number">{isMulti ? "MOT " + (index + 1) : "TA RÉPONSE"}</span>
                <input value={vals[index]} onChange={event => setValAt(index, event.target.value)}
                  onKeyDown={event => event.key === "Enter" && submit()}
                  aria-label={"Mot arabe manquant " + (index + 1) + " sur " + answerWords.length}
                  placeholder="Écris le mot arabe…" dir="rtl" lang="ar" required autoComplete="off" spellCheck="false" />
              </label>
            ))}
          </div>
          <div className="quiz-exercise-actions">
            <button type="button" className="quiz-exercise-primary" onClick={submit} disabled={!allFilled}>Vérifier la réponse</button>
            <button type="button" className="quiz-exercise-secondary" onClick={onHint}><span aria-hidden="true">✦</span> Obtenir un indice</button>
          </div>
          {!allFilled && <p className="quiz-exercise-helper" role="status">Complète tous les champs pour pouvoir vérifier.</p>}
          {shaken && <span className="sr-only" role="alert">La réponse est à revoir.</span>}
        </>
      ) : (
        <div className="quiz-missing-result" aria-live="polite">
          <div className={"quiz-exercise-result-heading " + (correct ? "is-success" : "is-error")}>
            <span aria-hidden="true">{correct ? "✓" : "↻"}</span>{correct ? "Bonne réponse" : (isMulti ? "Certaines réponses sont à revoir" : "Réponse à revoir")}
          </div>
          <div className="quiz-missing-answer-list">
            {vals.map((value, index) => (
              <div className={"quiz-missing-answer " + (correctArr[index] ? "is-correct" : "is-wrong")} key={index}>
                <span className="quiz-missing-answer-label">{isMulti ? "Mot " + (index + 1) : "Ta réponse"}</span>
                <span dir="rtl">{value || "—"}</span><span aria-hidden="true">{correctArr[index] ? "✓" : "✕"}</span>
              </div>
            ))}
          </div>
          {!correct && <div className="quiz-missing-correction" dir="rtl"><span dir="ltr">RÉPONSE ATTENDUE</span><strong>{answerWords.join(" · ")}</strong></div>}
          {q.toRevise ? (
            <div className="quiz-missing-revision-choice">
              <p>Souhaites-tu retirer ce mot de ta liste « À réviser » ?</p>
              <div className="quiz-exercise-actions">
                <button type="button" className="quiz-exercise-primary" disabled={!correct} onClick={() => proceed(true)}>Maîtrisé</button>
                <button type="button" className="quiz-exercise-secondary" onClick={() => proceed(false)}>Garder à réviser</button>
              </div>
            </div>
          ) : (
            <div className="quiz-exercise-actions">
              {!correct && <button type="button" className="quiz-exercise-secondary" onClick={() => onAnswer(false, false, vals.filter(Boolean).join(" · "))}>À revoir</button>}
              <button type="button" className="quiz-exercise-primary" data-state={correct ? "success" : "error"}
                onClick={() => onAnswer(correct, false, vals.filter(Boolean).join(" · "))}>Continuer</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ─── UnknownPickQuestion ──────────────────────────────────────────────────────
// Shows full ayat → user picks which words they don't know (multi-select MCQ)
// Correct = selecting exactly the unknown words
