import { splitArabicWords } from "../../utils/arabicUtils.js";
import React from "react";
import { normalizeArabic } from "../../utils/recitationDiff.js";
import { ARABIC_WORD_CATS, Q_CAT_LABELS } from "../../utils/tajweedRules.js";
import { compareOrderedItems } from "../../utils/questionTypes.js";

export function ReconstructQuestion({ q, ayatTexts, selectedSn, onAnswer }) {
  const pool = React.useMemo(() => {
    const real = [...(q.words || [])];
    const realKeys = new Set(real.map(normalizeArabic));
    const impostorByKey = new Map();
    Object.entries(ayatTexts || {}).forEach(([key, verseText]) => {
      if (!key.startsWith(String(selectedSn) + ":")) return;
      const verseNumber = parseInt(key.split(":")[1], 10);
      if (verseNumber === q.ayatNum || typeof verseText !== "string") return;
      splitArabicWords(verseText).forEach(word => {
        const normalized = normalizeArabic(word);
        if (normalized && !realKeys.has(normalized) && !impostorByKey.has(normalized)) impostorByKey.set(normalized, word);
      });
    });
    const impostorCandidates = [...impostorByKey.values()];
    const impostorCount = Math.min(8, Math.max(2, Math.round(real.length * 0.4)));
    for (let i = impostorCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [impostorCandidates[i], impostorCandidates[j]] = [impostorCandidates[j], impostorCandidates[i]];
    }
    const combined = [...real, ...impostorCandidates.slice(0, impostorCount)];
    for (let i = combined.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }
    return combined;
  }, [q.ayatNum, q.words, ayatTexts, selectedSn]);

  const poolByCategory = React.useMemo(() => {
    const groups = {};
    pool.forEach((word, idx) => {
      const cat = ARABIC_WORD_CATS.classify(word);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push({ word, idx });
    });
    const order = ["allah", "propre", "verbe", "nom", "pronom", "particule", "autre"];
    return order.filter(category => groups[category]).map(category => ({ cat: category, items: groups[category] }));
  }, [pool]);

  const [picked, setPicked] = React.useState([]);
  const [graded, setGraded] = React.useState(null);
  const [shake, setShake] = React.useState(false);
  const [poolSearch, setPoolSearch] = React.useState("");
  const [cursor, setCursor] = React.useState(0);
  const alignment = React.useMemo(() => compareOrderedItems(
    (q.words || []).map(normalizeArabic),
    picked.map(poolIdx => normalizeArabic(pool[poolIdx]))
  ), [q.words, picked, pool]);

  const poolStatuses = React.useMemo(() => {
    if (graded === null) return {};
    const statuses = {};
    picked.forEach((poolIdx, position) => { statuses[poolIdx] = alignment.actualStatuses[position] || "wrong"; });
    return statuses;
  }, [graded, picked, alignment]);

  const pickWord = idx => {
    if (graded !== null || picked.includes(idx)) return;
    setPicked(previous => {
      const next = [...previous];
      next.splice(cursor, 0, idx);
      return next;
    });
    setCursor(position => position + 1);
  };
  const unpick = position => {
    if (graded !== null) return;
    setPicked(previous => previous.filter((_, index) => index !== position));
    setCursor(position);
  };
  const moveCursor = position => { if (graded === null) setCursor(position + 1); };
  const submit = () => {
    if (graded !== null || picked.length !== (q.words || []).length) return;
    setGraded(alignment.isCorrect);
    if (!alignment.isCorrect) {
      setShake(true);
      window.setTimeout(() => setShake(false), 600);
    }
  };
  const reset = () => { setPicked([]); setGraded(null); setShake(false); setCursor(0); };
  const totalWords = (q.words || []).length;
  const isComplete = totalWords > 0 && picked.length === totalWords;
  const borderColor = graded === true ? "var(--green)" : graded === false ? "var(--red)" : "var(--border2)";
  const visibleGroups = poolByCategory.map(group => ({
    ...group,
    items: group.items.filter(({ word }) => !poolSearch || normalizeArabic(word).includes(normalizeArabic(poolSearch))),
  })).filter(group => group.items.length > 0);

  return (
    <section className="quiz-specialized quiz-reconstruct" aria-label="Exercice Reconstituer un Ayat">
      <header className="quiz-specialized-heading">
        <div className="quiz-specialized-kicker">RECONSTITUTION DU VERSET</div>
        <div className="quiz-specialized-title">Remets les mots dans l’ordre</div>
        <p>Choisis les mots dans la banque, puis replace-les dans la bonne séquence.</p>
        <div className="quiz-exercise-progress">
          <div className="quiz-exercise-progress-track" role="progressbar"
            aria-label="Progression de reconstitution" aria-valuemin={0} aria-valuemax={totalWords}
            aria-valuenow={picked.length}>
            <span style={{ width: (totalWords ? picked.length / totalWords * 100 : 0) + "%" }} />
          </div>
          <span>{picked.length} / {totalWords} mots placés</span>
        </div>
      </header>

      <section className="quiz-reconstruct-composition" aria-label="Verset reconstitué" aria-live="polite" style={{ borderColor, animation: shake ? "shake .5s" : "none" }}>
        <div className="quiz-reconstruct-composition-label">TON VERSET</div>
        {picked.length === 0 ? (
          <div className="quiz-reconstruct-empty" dir="rtl">
            <span aria-hidden="true">✦</span><span>Les mots choisis apparaîtront ici…</span>
          </div>
        ) : (
          <div className="quiz-reconstruct-placed" dir="rtl">
            {graded === null && cursor === 0 && <span className="quiz-reconstruct-cursor" aria-hidden="true" />}
            {picked.map((poolIdx, position) => {
              const status = graded === null ? null : alignment.actualStatuses[position] || "wrong";
              const label = status === "correct" ? "Correct" : status === "wrong" ? "À corriger" : "";
              const actionLabel = cursor === position + 1
                ? "Retirer le mot " + pool[poolIdx]
                : "Placer le curseur après " + pool[poolIdx];
              return (
                <React.Fragment key={position}>
                  <button type="button" className={"quiz-reconstruct-token" + (status ? " is-" + status : "")}
                    onClick={() => { if (graded === null) { cursor === position + 1 ? unpick(position) : moveCursor(position); } }}
                    disabled={graded !== null}
                    aria-label={graded === null ? actionLabel : pool[poolIdx] + " — " + label}
                    title={graded === null ? actionLabel : label}>
                    {pool[poolIdx]}
                    {status && <span className="quiz-reconstruct-token-status" aria-hidden="true">{status === "correct" ? "✓" : "✕"}</span>}
                  </button>
                  {graded === null && cursor === position + 1 && <span className="quiz-reconstruct-cursor" aria-hidden="true" />}
                </React.Fragment>
              );
            })}
          </div>
        )}
        <div className="quiz-reconstruct-composition-help">
          {graded === null ? "Astuce : touche un mot placé pour positionner le curseur ou le retirer." : ""}
        </div>
      </section>

      <section className="quiz-reconstruct-bank" aria-label="Banque de mots">
        <div className="quiz-reconstruct-bank-heading">
          <div><strong>Banque de mots</strong><span>Les mots déjà utilisés sont atténués.</span></div>
          {graded === null && (
            <label className="quiz-reconstruct-search">
              <span className="sr-only">Rechercher un mot arabe</span>
              <input value={poolSearch} onChange={event => setPoolSearch(event.target.value)} placeholder="Rechercher…" autoComplete="off" dir="rtl" />
              {poolSearch && <button type="button" onClick={() => setPoolSearch("")} aria-label="Effacer la recherche">×</button>}
            </label>
          )}
        </div>
        <div className="quiz-reconstruct-category-list">
          {visibleGroups.map(({ cat, items }) => {
            const meta = Q_CAT_LABELS[cat] || Q_CAT_LABELS.autre;
            return (
              <div className="quiz-reconstruct-category" key={cat}>
                <div className="quiz-reconstruct-category-label">{meta.label}</div>
                <div className="quiz-reconstruct-word-bank" dir="rtl">
                  {items.map(({ word, idx }) => {
                    const used = picked.includes(idx);
                    const status = poolStatuses[idx];
                    return (
                      <button key={idx} type="button" className="quiz-reconstruct-bank-word"
                        onClick={() => pickWord(idx)} disabled={used || graded !== null}
                        aria-label={"Ajouter le mot " + word} aria-pressed={used} data-status={status || "idle"}>
                        <span>{word}</span>{used && <span aria-hidden="true">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {visibleGroups.length === 0 && <p className="quiz-reconstruct-no-results">Aucun mot ne correspond à cette recherche.</p>}
      </section>

      {graded === false && (
        <div className="quiz-exercise-feedback is-error" role="status">
          La séquence n’est pas encore exacte. Les mots bien placés restent repérés : ajuste les autres puis réessaie.
        </div>
      )}
      {graded === null ? (
        <div className="quiz-exercise-actions">
          <button type="button" className="quiz-exercise-secondary" onClick={reset} disabled={picked.length === 0}>Réinitialiser</button>
          <button type="button" className="quiz-exercise-primary" onClick={submit} disabled={!isComplete}>
            Vérifier la séquence <span>{picked.length} / {totalWords}</span>
          </button>
        </div>
      ) : (
        <div className="quiz-exercise-actions">
          {!graded && <button type="button" className="quiz-exercise-secondary" onClick={reset}>Réessayer</button>}
          <button type="button" className="quiz-exercise-primary" data-state={graded ? "success" : "error"}
            onClick={() => onAnswer(graded, false, picked.map(poolIdx => pool[poolIdx]).join(" "))}>
            {graded ? "Continuer" : "Valider et continuer"}
          </button>
        </div>
      )}
    </section>
  );
}
