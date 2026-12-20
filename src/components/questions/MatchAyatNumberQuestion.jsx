import React from "react";

export function MatchAyatNumberQuestion({ q, onAnswer }) {
  const entries = q.entries || [];
  const options = React.useMemo(() => {
    const values = entries.map(entry => String(entry.ayatNum));
    for (let index = values.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [values[index], values[target]] = [values[target], values[index]];
    }
    return values;
  }, [q.id]);
  const [answers, setAnswers] = React.useState({});
  const [checked, setChecked] = React.useState(false);
  React.useEffect(() => { setAnswers({}); setChecked(false); }, [q.id]);

  const correctCount = entries.filter(entry => answers[entry.id] === String(entry.ayatNum)).length;
  const answeredCount = entries.filter(entry => Boolean(answers[entry.id])).length;
  const allAnswered = entries.length > 0 && answeredCount === entries.length;
  const allCorrect = allAnswered && correctCount === entries.length;

  return (
    <section className="quiz-specialized quiz-ayat-association" aria-label="Exercice Association ayat et numéro">
      <header className="quiz-specialized-heading">
        <div className="quiz-specialized-kicker">ASSOCIATION</div>
        <div className="quiz-specialized-title">Retrouve le numéro de chaque verset</div>
        <p>Lis chaque extrait, puis choisis son numéro de verset. Chaque numéro ne doit être utilisé qu’une seule fois.</p>
        <div className="quiz-exercise-progress">
          <div className="quiz-exercise-progress-track" role="progressbar" aria-label="Progression des numéros associés"
            aria-valuemin={0} aria-valuemax={entries.length} aria-valuenow={answeredCount}>
            <span style={{ width: (entries.length ? answeredCount / entries.length * 100 : 0) + "%" }} />
          </div>
          <span>{answeredCount} / {entries.length} versets associés</span>
        </div>
      </header>
      <div className="quiz-ayat-association-list">
        {entries.map((entry, index) => {
          const value = answers[entry.id] || "";
          const isCorrect = value === String(entry.ayatNum);
          const status = checked ? (isCorrect ? "correct" : value ? "wrong" : "missing") : "idle";
          return (
            <article className="quiz-ayat-association-card" data-status={status} key={entry.id}>
              <div className="quiz-ayat-association-card-heading">
                <span className="quiz-ayat-association-index">{String(index + 1).padStart(2, "0")}</span>
                {entry.surahName && <span className="quiz-ayat-association-surah">{entry.surahName}</span>}
                {checked && <span className="quiz-ayat-association-status" aria-label={status === "correct" ? "Correct" : status === "wrong" ? "Incorrect" : "Sans réponse"}>
                  {status === "correct" ? "✓" : status === "wrong" ? "✕" : "!"}
                </span>}
              </div>
              <div className="quiz-ayat-association-verse" dir="rtl" lang="ar">{entry.text}</div>
              <label className="quiz-ayat-association-select-label">
                <span>Numéro du verset</span>
                <select value={value} disabled={checked}
                  onChange={event => setAnswers(previous => ({ ...previous, [entry.id]: event.target.value }))}
                  aria-label={"Numéro du verset pour le texte " + (index + 1)} aria-invalid={checked && !isCorrect}>
                  <option value="">Choisir un numéro…</option>
                  {options.map((number, optionIndex) => <option key={number + ":" + optionIndex} value={number}>{number}</option>)}
                </select>
              </label>
              {checked && status === "wrong" && <div className="quiz-ayat-association-correction">Numéro attendu : <strong>{entry.ayatNum}</strong></div>}
            </article>
          );
        })}
      </div>
      {!checked ? (
        <div className="quiz-exercise-actions">
          <span className="quiz-exercise-helper">{entries.length - answeredCount} réponse(s) restante(s)</span>
          <button type="button" className="quiz-exercise-primary" disabled={!allAnswered} onClick={() => setChecked(true)}>Vérifier les associations</button>
        </div>
      ) : (
        <div className="quiz-exercise-result">
          <div className={"quiz-exercise-result-heading " + (allCorrect ? "is-success" : "is-error")} role="status" aria-live="polite">
            {correctCount} / {entries.length} bonnes associations
          </div>
          <div className="quiz-exercise-actions">
            {!allCorrect && <button type="button" className="quiz-exercise-secondary" onClick={() => { setAnswers({}); setChecked(false); }}>Réessayer</button>}
            <button type="button" className="quiz-exercise-primary" data-state={allCorrect ? "success" : "error"}
              onClick={() => onAnswer(allCorrect, false, entries.map(entry => entry.ayatNum + " → " + (answers[entry.id] || "?")).join(" · "))}>Continuer</button>
          </div>
        </div>
      )}
    </section>
  );
}
