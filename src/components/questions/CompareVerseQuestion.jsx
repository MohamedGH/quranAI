import { getAudioBase } from "../../utils/reciterAudio.js";
import React, { useState } from "react";
import { normalizeArabic } from "../../utils/recitationDiff.js";

export function CompareVerseQuestion({ q, onAnswer, globalNums }) {
  const entries = q.entries || [];
  const [playingIdx, setPlayingIdx] = React.useState(null);
  const [progress, setProgress] = React.useState({});
  const audioRef = React.useRef(null);
  const shuffled = React.useMemo(() => {
    const values = [...entries];
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }, [q.id]);
  const shuffledNames = React.useMemo(() => {
    const values = entries.map(entry => ({ sn: entry.sn, name: entry.name }));
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    return values;
  }, [q.id]);

  const [assignments, setAssignments] = React.useState({});
  const [selected, setSelected] = React.useState(null);
  const [checked, setChecked] = React.useState(false);

  const playEntry = (index, surahNumber, ayatNumber) => {
    const globalNumber = globalNums?.[surahNumber + ":" + ayatNumber];
    if (!globalNumber || !audioRef.current) return;
    const url = getAudioBase() + "/" + globalNumber + ".mp3";
    if (playingIdx === index) {
      audioRef.current.pause();
      setPlayingIdx(null);
      return;
    }
    audioRef.current.pause();
    audioRef.current.src = url;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => setPlayingIdx(null));
    setPlayingIdx(index);
  };

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    const onEnd = () => setPlayingIdx(null);
    const onTime = () => {
      if (audio.duration) setProgress(previous => ({ ...previous, [playingIdx]: audio.currentTime / audio.duration }));
    };
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("timeupdate", onTime);
    return () => {
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("timeupdate", onTime);
    };
  }, [playingIdx]);

  const assign = (side, index) => {
    if (checked) return;
    if (!selected || selected.side === side) {
      setSelected({ side, index });
      return;
    }
    const textIndex = side === "name" ? selected.index : index;
    const nameIndex = side === "name" ? index : selected.index;
    const chosenSurah = shuffledNames[nameIndex];
    setAssignments(previous => {
      const next = { ...previous };
      Object.keys(next).forEach(key => { if (next[key] === chosenSurah.sn) delete next[key]; });
      next[textIndex] = chosenSurah.sn;
      return next;
    });
    setSelected(null);
  };

  const allAssigned = shuffled.length > 0 && shuffled.every((_, index) => assignments[index] !== undefined);
  const assignedCount = Object.keys(assignments).length;
  const isAllCorrect = checked && shuffled.every((entry, index) => assignments[index] === entry.sn);
  const reset = () => { setChecked(false); setAssignments({}); setSelected(null); };

  return (
    <section className="quiz-specialized quiz-compare" aria-label="Exercice Comparaison et association de sourates">
      <audio ref={audioRef} className="quiz-compare-audio" preload="none" />
      <header className="quiz-specialized-heading">
        <div className="quiz-specialized-kicker">COMPARAISON</div>
        <div className="quiz-specialized-title">À quelle sourate appartient chaque extrait ?</div>
        <p>Sélectionne un extrait, puis la sourate correspondante. Tu peux écouter chaque extrait lorsqu’un audio est disponible.</p>
        <div className="quiz-exercise-progress">
          <div className="quiz-exercise-progress-track" role="progressbar" aria-label="Progression des associations"
            aria-valuemin={0} aria-valuemax={shuffled.length} aria-valuenow={assignedCount}>
            <span style={{ width: (shuffled.length ? assignedCount / shuffled.length * 100 : 0) + "%" }} />
          </div>
          <span>{assignedCount} / {shuffled.length} associations réalisées</span>
        </div>
      </header>

      <div className="quiz-compare-guide" role="status" aria-live="polite">
        {checked
          ? (isAllCorrect ? "Toutes les associations sont correctes." : "Repère les correspondances à corriger.")
          : selected?.side === "text"
            ? "Extrait sélectionné : choisis maintenant sa sourate."
            : selected?.side === "name"
              ? "Sourate sélectionnée : choisis maintenant son extrait."
              : "Étape 1 : sélectionne un extrait dans la colonne de gauche."}
      </div>

      <div className="quiz-compare-grid">
        <section className="quiz-compare-column" aria-label="Extraits à identifier">
          <div className="quiz-compare-column-heading"><span>01</span><strong>EXTRAITS</strong></div>
          {shuffled.map((entry, index) => {
            const isSelected = selected?.side === "text" && selected.index === index;
            const assignedSurah = assignments[index];
            const assignedName = assignedSurah ? shuffledNames.find(item => item.sn === assignedSurah)?.name : null;
            const correct = checked && assignedSurah === entry.sn;
            const wrong = checked && assignedSurah !== undefined && assignedSurah !== entry.sn;
            const hasAudio = !!globalNums?.[entry.sn + ":" + q.ayatNum];
            const isPlaying = playingIdx === index;
            return (
              <article className={"quiz-compare-card" + (isSelected ? " is-selected" : "") + (correct ? " is-correct" : wrong ? " is-wrong" : "")} key={entry.sn + ":" + index}>
                {hasAudio && (
                  <button type="button" className="quiz-compare-audio-control"
                    aria-label={(isPlaying ? "Mettre en pause" : "Écouter") + " l’extrait de " + entry.name}
                    onClick={() => playEntry(index, entry.sn, q.ayatNum)}>
                    <span aria-hidden="true">{isPlaying ? "Ⅱ" : "▶"}</span>
                    <span className="quiz-compare-audio-track" aria-hidden="true"><span style={{ width: ((progress[index] || 0) * 100) + "%" }} /></span>
                  </button>
                )}
                <button type="button" className="quiz-compare-text" onClick={() => assign("text", index)}
                  aria-pressed={isSelected} aria-label={"Sélectionner le texte de la sourate " + entry.name}>
                  <span className="quiz-compare-excerpt-label">EXTRAIT {index + 1}</span>
                  <span className="quiz-compare-arabic" dir="rtl">{entry.text}</span>
                  {assignedName && <span className="quiz-compare-assignment" data-state={correct ? "correct" : wrong ? "wrong" : "pending"}>
                    {assignedName}{checked && !correct ? " → " + entry.name : ""}
                  </span>}
                </button>
                {checked && <span className="quiz-compare-card-status" aria-label={correct ? "Correct" : "Incorrect"}>{correct ? "✓" : "✕"}</span>}
              </article>
            );
          })}
        </section>

        <section className="quiz-compare-column quiz-compare-name-column" aria-label="Sourates proposées">
          <div className="quiz-compare-column-heading"><span>02</span><strong>SOURATES</strong></div>
          {shuffledNames.map((name, index) => {
            const isSelected = selected?.side === "name" && selected.index === index;
            const isUsed = Object.values(assignments).includes(name.sn);
            return (
              <button type="button" key={name.sn + ":" + index}
                className={"quiz-compare-name" + (isSelected ? " is-selected" : "") + (isUsed ? " is-used" : "")}
                onClick={() => assign("name", index)} aria-pressed={isSelected} disabled={checked}
                aria-label={"Associer à la sourate " + name.name}>
                <span className="quiz-compare-name-index">{String(index + 1).padStart(2, "0")}</span>
                <span>{name.name}</span>
                {isUsed && <span className="quiz-compare-name-check" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </section>
      </div>

      {!checked ? (
        <div className="quiz-exercise-actions">
          <button type="button" className="quiz-exercise-secondary" onClick={reset} disabled={assignedCount === 0}>Réinitialiser</button>
          <button type="button" className="quiz-exercise-primary" onClick={() => setChecked(true)} disabled={!allAssigned}>
            Vérifier les associations <span>{assignedCount} / {shuffled.length}</span>
          </button>
        </div>
      ) : (
        <div className="quiz-compare-result">
          <div className={"quiz-exercise-result-heading " + (isAllCorrect ? "is-success" : "is-error")}>
            {isAllCorrect ? "✓ Toutes les associations sont exactes" : "↻ Certaines associations sont à revoir"}
          </div>
          <div className="quiz-exercise-actions">
            {!isAllCorrect && <button type="button" className="quiz-exercise-secondary" onClick={reset}>Réessayer</button>}
            <button type="button" className="quiz-exercise-primary" data-state={isAllCorrect ? "success" : "error"}
              onClick={() => onAnswer(isAllCorrect)}>Continuer</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ─── FindSurahQuestion ────────────────────────────────────────────────────────
