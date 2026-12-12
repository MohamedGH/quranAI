import React from "react";

export function MatchAyatNumberQuestion({ q, onAnswer }) {
  const entries = q.entries || [];
  const options = React.useMemo(() => {
    const values = entries.map(entry => String(entry.ayatNum));
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }, [q.id]);
  const [answers, setAnswers] = React.useState({});
  const [checked, setChecked] = React.useState(false);

  React.useEffect(() => {
    setAnswers({});
    setChecked(false);
  }, [q.id]);

  const correctCount = entries.filter(entry => answers[entry.id] === String(entry.ayatNum)).length;
  const allAnswered = entries.length > 0 && entries.every(entry => answers[entry.id]);
  const allCorrect = allAnswered && correctCount === entries.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
      <div style={{ color: "var(--text3)", fontSize: 10, textAlign: "center" }}>
        Associe chaque texte au numéro exact de son verset.
      </div>
      {entries.map((entry, index) => {
        const value = answers[entry.id] || "";
        const isCorrect = value === String(entry.ayatNum);
        const status = checked ? (isCorrect ? "correct" : value ? "wrong" : "missing") : "idle";
        return (
          <div key={entry.id} style={{
            display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 9,
            background: status === "correct" ? "rgba(76,175,129,.10)" : status === "wrong" ? "rgba(224,90,90,.10)" : "var(--surface3)",
            border: "1px solid " + (status === "correct" ? "var(--green)" : status === "wrong" ? "var(--red)" : status === "missing" ? "var(--gold)" : "var(--border2)")
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "var(--text3)", fontSize: 10 }}>{index + 1}.</span>
              <div style={{ flex: 1, display:"flex", flexDirection:"column", gap:2 }}>
                {entry.surahName && <span style={{ fontSize:8, color:"var(--text3)", direction:"ltr", textAlign:"left" }}>{entry.surahName}</span>}
                <div style={{ direction: "rtl", textAlign: "right", fontFamily: "'Amiri Quran',serif", fontSize: 19, lineHeight: 2, color: "var(--text1)" }}>{entry.text}</div>
              </div>
              {checked && <span style={{ color: status === "correct" ? "var(--green)" : status === "wrong" ? "var(--red)" : "var(--gold)" }}>{status === "correct" ? "✓" : status === "wrong" ? "✗" : "!"}</span>}
            </div>
            <select value={value} disabled={checked} onChange={event => setAnswers(previous => ({ ...previous, [entry.id]: event.target.value }))}
              aria-label={`Numéro du verset pour le texte ${index + 1}`}
              style={{ alignSelf: "flex-start", minWidth: 110, padding: "7px 10px", borderRadius: 7, border: "1px solid var(--border2)", background: "var(--surface2)", color: "var(--text1)", direction: "ltr" }}>
              <option value="">Choisir un numéro…</option>
              {options.map(number => <option key={number} value={number}>{number}</option>)}
            </select>
            {checked && !isCorrect && <div style={{ color: "var(--gold2)", fontSize: 10 }}>Réponse : verset {entry.ayatNum}</div>}
          </div>
        );
      })}
      {!checked ? (
        <button type="button" disabled={!allAnswered} onClick={() => setChecked(true)}
          style={{ padding: 10, borderRadius: 8, border: "1px solid var(--gold)", background: "rgba(201,168,76,.12)", color: "var(--gold2)", cursor: allAnswered ? "pointer" : "default", opacity: allAnswered ? 1 : .45 }}>VÉRIFIER LES ASSOCIATIONS ({correctCount}/{entries.length})</button>
      ) : (
        <div style={{ display: "flex", gap: 8 }}>
          {!allCorrect && <button type="button" onClick={() => { setAnswers({}); setChecked(false); }} style={{ flex: 1, padding: 9, borderRadius: 8, border: "1px solid var(--teal)", background: "transparent", color: "var(--teal2)", cursor: "pointer" }}>RÉESSAYER</button>}
          <button type="button" onClick={() => onAnswer(allCorrect)} style={{ flex: 1, padding: 9, borderRadius: 8, border: "1px solid " + (allCorrect ? "var(--green)" : "var(--red)"), background: "transparent", color: allCorrect ? "var(--green)" : "var(--red)", cursor: "pointer" }}>CONTINUER →</button>
        </div>
      )}
    </div>
  );
}
