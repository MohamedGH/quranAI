import React from "react";
import { QUESTION_TYPES } from "../../utils/questionTypes.js";

/**
 * Reusable catalogue of question formats.
 * It can be embedded in revision, memorisation or any future learning screen.
 */
const ANSWER_KIND_LABELS = {
  recitation: "Récitation / texte",
  arabic_word: "Un mot arabe",
  word_set: "Un ou plusieurs mots",
  verse_number: "Numéro de verset",
  surah_number: "Numéro de sourate",
  surah_name: "Nom de sourate",
  arabic_sequence: "Ordre des mots",
  ayat_sequence: "Ordre des ayats",
  ayat_number_pairs: "Association ayat / numéro",
  surah_pairs: "Association texte / sourate",
  page_metadata: "Repères de page",
};

export function QuestionTypeLibrary({ onPractice, onBack }) {
  const categories = [...new Set(QUESTION_TYPES.map(type => type.category))];

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14, padding:"18px 0", width:"100%" }}>
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        <button type="button" onClick={onBack}
          style={{ padding:"5px 11px", borderRadius:7, border:"1px solid var(--border2)", background:"transparent", color:"var(--text3)", cursor:"pointer" }}>←</button>
        <div style={{ display:"flex", flexDirection:"column", gap:3 }}>
          <div style={{ fontSize:10, letterSpacing:2, color:"var(--gold2)", fontFamily:"'Cinzel',serif" }}>BIBLIOTHÈQUE DES QUESTIONS</div>
          <div style={{ fontSize:9, color:"var(--text3)" }}>Consulte et choisis un exercice sans lancer de quiz général.</div>
        </div>
      </div>
      {categories.map(category => (
        <section key={category} style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <div style={{ fontSize:8, letterSpacing:2, color:"var(--teal2)", fontFamily:"'Cinzel',serif" }}>{category.toUpperCase()}</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))", gap:8 }}>
            {QUESTION_TYPES.filter(type => type.category === category).map(type => (
              <article key={type.id} style={{ display:"flex", flexDirection:"column", gap:7, padding:11, borderRadius:9, background:"var(--surface2)", border:"1px solid var(--border)" }}>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <span style={{ fontSize:18 }}>{type.icon}</span>
                  <strong style={{ fontSize:10, color:"var(--text1)" }}>{type.label}</strong>
                </div>
                <div style={{ fontSize:9, color:"var(--text3)", lineHeight:1.5 }}>{type.description}</div>
                <div style={{ fontSize:8, color:"var(--teal2)" }}>Format de réponse : {ANSWER_KIND_LABELS[type.answerKind] || type.answerKind}</div>
                <button type="button" onClick={() => onPractice(type)}
                  style={{ marginTop:"auto", padding:"7px 9px", borderRadius:7, border:"1px solid var(--teal)", background:"rgba(62,184,160,.08)", color:"var(--teal2)", fontSize:8, letterSpacing:1, cursor:"pointer" }}>
                  PRATIQUER CE TYPE →
                </button>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
