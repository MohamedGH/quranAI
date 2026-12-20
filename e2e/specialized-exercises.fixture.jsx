import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ReconstructQuestion } from "../src/components/questions/ReconstructQuestion.jsx";
import { UnknownWordQuestion } from "../src/components/questions/UnknownWordQuestion.jsx";
import { CompareVerseQuestion } from "../src/components/questions/CompareVerseQuestion.jsx";
import { MatchAyatNumberQuestion } from "../src/components/questions/MatchAyatNumberQuestion.jsx";
import "../src/components/common/app.css";

const reconstructQuestion={id:"ux-reconstruct",ayatNum:1,words:["بِسْمِ","اللَّهِ","الرَّحْمَٰنِ"]};
const missingWordQuestion={id:"ux-missing",answer:"الرَّحْمَٰنِ",questionData:"بِسْمِ اللَّهِ ........................ الرَّحِيمِ"};
const compareQuestion={id:"ux-compare",ayatNum:1,entries:[
  {sn:1,name:"Al-Fatiha",text:"الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"},
  {sn:2,name:"Al-Baqara",text:"الم ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ"}
]};
const associationQuestion={id:"ux-association",entries:[
  {id:"2:3",ayatNum:3,surahName:"Al-Baqara",text:"الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ"},
  {id:"2:7",ayatNum:7,surahName:"Al-Baqara",text:"خَتَمَ اللَّهُ عَلَىٰ قُلُوبِهِمْ"},
  {id:"2:9",ayatNum:9,surahName:"Al-Baqara",text:"يُخَادِعُونَ اللَّهَ وَالَّذِينَ آمَنُوا"}
]};

function Demo(){
  const [exercise,setExercise]=useState("reconstruct");
  const [result,setResult]=useState(null);
  const nav=[["reconstruct","Reconstituer un Ayat"],["missing","Mot manquant"],["compare","Comparaison"],["association","Association"]];
  const onAnswer=(correct,_removeRevise,answer)=>setResult({correct:Boolean(correct),answer:answer||""});
  const ayatTexts={"2:1":"بِسْمِ اللَّهِ الرَّحْمَٰنِ","2:2":"الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"};
  return <main style={{maxWidth:820,margin:"0 auto",padding:16,color:"var(--text1)",fontFamily:"sans-serif"}}>
    <h1 style={{fontSize:21,margin:"0 0 14px"}}>Exercices spécialisés</h1>
    <nav aria-label="Choisir un exercice" style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:18}}>
      {nav.map(([id,label])=><button type="button" key={id} onClick={()=>{setExercise(id);setResult(null);}} aria-pressed={exercise===id} data-testid={"exercise-"+id}>{label}</button>)}
    </nav>
    <div data-testid="exercise-container">
      {exercise==="reconstruct"&&<ReconstructQuestion q={reconstructQuestion} ayatTexts={ayatTexts} selectedSn={2} onAnswer={onAnswer}/>}
      {exercise==="missing"&&<UnknownWordQuestion q={missingWordQuestion} onAnswer={onAnswer} onHint={()=>setResult({hint:true})}/>}
      {exercise==="compare"&&<CompareVerseQuestion q={compareQuestion} onAnswer={onAnswer}/>}
      {exercise==="association"&&<MatchAyatNumberQuestion q={associationQuestion} onAnswer={onAnswer}/>}
    </div>
    {result&&<output data-testid="exercise-result">{result.hint?"INDICE":result.correct?"CORRECT":"À REVOIR"}</output>}
  </main>;
}
createRoot(document.getElementById("root")).render(<Demo/>);
