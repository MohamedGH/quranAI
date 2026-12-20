import React from "react";
import { compareOrderedItems } from "../../utils/questionTypes.js";

const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result.every((item, index) => item.id === items[index].id)) {
    result.push(result.shift());
  }
  return result;
};

export function SequenceReconstructionQuestion({ q, onAnswer }) {
  const [ordered, setOrdered] = React.useState(() => shuffle(q.entries || []));
  const [checked, setChecked] = React.useState(false);

  React.useEffect(() => {
    setOrdered(shuffle(q.entries || []));
    setChecked(false);
  }, [q.id]);

  const alignment = React.useMemo(() => compareOrderedItems(
    (q.entries || []).map(entry => entry.id),
    ordered.map(entry => entry.id)
  ), [q.entries, ordered]);

  const move = (index, offset) => {
    if (checked) return;
    const target = index + offset;
    if (target < 0 || target >= ordered.length) return;
    setOrdered(previous => {
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const submit = () => {
    if (checked) return;
    setChecked(true);
  };

  const retry = () => {
    setOrdered(shuffle(q.entries || []));
    setChecked(false);
  };

  return (
    <section className="quiz-specialized quiz-page-sequence" aria-label="Exercice Reconstituer une page">
      <header className="quiz-specialized-heading">
        <div className="quiz-specialized-kicker">ORDRE DE LECTURE</div>
        <div className="quiz-specialized-title">Reconstitue la séquence</div>
        <p>Replace les ayats dans leur ordre de lecture. Utilise les flèches pour déplacer chaque carte.</p>
        <div className="quiz-exercise-progress">
          <div className="quiz-exercise-progress-track" role="progressbar" aria-label="Progression de la reconstitution de page"
            aria-valuemin={0} aria-valuemax={ordered.length} aria-valuenow={checked ? ordered.length : 0}>
            <span style={{ width: (checked ? 100 : 0) + "%" }} />
          </div>
          <span>{ordered.length} ayats à ordonner</span>
        </div>
      </header>
      <div className="quiz-page-sequence-list" role="list" aria-label="Ayats à remettre dans l’ordre">
        {ordered.map((entry, index) => {
          const status = checked ? alignment.actualStatuses[index] : null;
          return (
            <article className="quiz-page-sequence-card" role="listitem" key={entry.id} style={{
              display: "flex", alignItems: "center", gap: 8, padding: "10px",
              borderRadius: 9, background: status === "correct" ? "rgba(76,175,129,.12)" : status === "wrong" ? "rgba(224,90,90,.12)" : "var(--surface3)",
              border: "1px solid " + (status === "correct" ? "var(--green)" : status === "wrong" ? "var(--red)" : "var(--border2)")
            }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <button type="button" disabled={checked || index === 0} onClick={() => move(index, -1)} aria-label={"Monter l’ayat " + (index + 1)} className="quiz-page-sequence-move"
                  style={{ border: "1px solid var(--border2)", borderRadius: 5, background: "var(--surface2)", color: "var(--text1)", padding: "2px 7px", cursor: checked || index === 0 ? "default" : "pointer", opacity: index === 0 ? .35 : 1 }}>↑</button>
                <button type="button" disabled={checked || index === ordered.length - 1} onClick={() => move(index, 1)} aria-label={"Descendre l’ayat " + (index + 1)} className="quiz-page-sequence-move"
                  style={{ border: "1px solid var(--border2)", borderRadius: 5, background: "var(--surface2)", color: "var(--text1)", padding: "2px 7px", cursor: checked || index === ordered.length - 1 ? "default" : "pointer", opacity: index === ordered.length - 1 ? .35 : 1 }}>↓</button>
              </div>
              <span style={{ minWidth: 22, color: "var(--text3)", fontSize: 10, direction: "ltr" }}>{index + 1}</span>
              <div style={{ flex: 1, display:"flex", flexDirection:"column", gap:2 }}>
                {entry.surahName && <span style={{ fontSize:8, color:"var(--text3)", direction:"ltr", textAlign:"left" }}>{entry.surahName}</span>}
                <div style={{ fontFamily: "'Amiri Quran',serif", fontSize: 19, lineHeight: 2, color: "var(--text1)" }}>{entry.text}</div>
              </div>
              {checked && <span style={{ color: status === "correct" ? "var(--green)" : "var(--red)", fontWeight: 700 }}>{status === "correct" ? "✓" : "✗"}</span>}
            </article>
          );
        })}
      </div>
      {checked && !alignment.isCorrect && (
        <div style={{ padding: 10, border: "1px solid var(--gold)", borderRadius: 8, background: "rgba(201,168,76,.08)", color: "var(--text1)", fontSize: 10 }}>
          Certains blocs sont mal positionnés. Vérifie la continuité de lecture avant de valider.
        </div>
      )}
      {!checked ? (
        <button type="button" onClick={submit} style={{ padding: 10, borderRadius: 8, border: "1px solid var(--gold)", background: "rgba(201,168,76,.12)", color: "var(--gold2)", cursor: "pointer" }}>VÉRIFIER L'ORDRE</button>
      ) : (
        <div style={{ display: "flex", gap: 8 }}>
          {!alignment.isCorrect && <button type="button" onClick={retry} style={{ flex: 1, padding: 9, borderRadius: 8, border: "1px solid var(--teal)", background: "transparent", color: "var(--teal2)", cursor: "pointer" }}>RÉESSAYER</button>}
          <button type="button" onClick={() => onAnswer(alignment.isCorrect, false, ordered.map(entry => `S.${entry.sn}:${entry.ayatNum}`).join(" → "))} style={{ flex: 1, padding: 9, borderRadius: 8, border: "1px solid " + (alignment.isCorrect ? "var(--green)" : "var(--red)"), background: "transparent", color: alignment.isCorrect ? "var(--green)" : "var(--red)", cursor: "pointer" }}>CONTINUER →</button>
        </div>
      )}
    </section>
  );
}
