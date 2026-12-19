import React, { useCallback, useState } from "react";
import { createRoot } from "react-dom/client";
import { Provider, useSelector } from "react-redux";
import { QuestionsMode } from "../src/components/questions/QuestionsMode.jsx";
import { quizActions, sel, store } from "../src/store.js";
import "../src/components/common/app.css";

const selectedSn = 1;
const ayatList = [1, 2];
const selectedQTypes = new Set(["missing_word"]);
const surahs = [
  {
    number: 1,
    name: "سُورَةُ ٱلْفَاتِحَةِ",
    englishName: "Al-Fatiha",
    numberOfAyahs: 7,
  },
];
const ayatTexts = {
  "1:1": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
  "1:2": "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
};

function QuizStateProbe() {
  const sessionCount = useSelector((state) => state.quiz.sessionCount);
  const score = useSelector((state) => state.quiz.score);
  const mistakes = useSelector(sel.quizMistakes);
  return (
    <output
      data-testid="quiz-state-probe"
      data-session-count={sessionCount}
      data-score={score}
      data-mistakes={mistakes.length}
      aria-label="Quiz test state"
    />
  );
}

function QuizRetryFixture() {
  const [learnData, setLearnData] = useState({});
  const setLData = useCallback((sn, ayatNum, updater) => {
    setLearnData((previous) => {
      const key = `${sn}:${ayatNum}`;
      return {
        ...previous,
        [key]: updater(previous[key] || {}),
      };
    });
  }, []);

  return (
    <Provider store={store}>
      <QuizStateProbe />
      <QuestionsMode
        selectedSn={selectedSn}
        ayatList={ayatList}
        surahs={surahs}
        learnData={learnData}
        setLData={setLData}
        ayatTexts={ayatTexts}
        randomize={false}
        selectedQTypes={selectedQTypes}
        initialQIdx={0}
        onQIdxChange={() => {}}
        onDone={() => {}}
        multiItems={null}
        skipCorrect={false}
      />
    </Provider>
  );
}

window.localStorage.clear();
store.dispatch(quizActions.resetQuizSession());
store.dispatch(quizActions.clearQuizMistakes());
store.dispatch(quizActions.setQuizAnswerMode("choice"));
store.dispatch(quizActions.setQuizTimerMode("off"));
if (sel.quizSoundEffects(store.getState())) store.dispatch(quizActions.toggleQuizSound());
if (sel.quizHapticFeedback(store.getState())) store.dispatch(quizActions.toggleQuizHaptic());
if (sel.quizShowTajweed(store.getState())) store.dispatch(quizActions.toggleQuizTajweed());

createRoot(document.getElementById("root")).render(<QuizRetryFixture />);
