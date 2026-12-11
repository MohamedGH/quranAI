import { describe, it, expect } from "vitest";
import {
  MEMORISATION_STEPS,
  computeAyatMemorisationState,
  recordStepQuizResult,
  toggleWordLearnedStatus,
  setAllWordsLearned,
  markWordVerified,
  saveAyatSubject,
  generateTopicQuiz,
  generateNumberQuiz,
  generateFirstWordQuiz,
  generateLastWordQuiz,
  generateSpecificWordsQuiz,
  generateMetricsQuiz,
} from "../src/utils/ayatMemorisationState.js";

describe("ayatMemorisationState", () => {
  const sampleAyat = {
    number: 1,
    numberInSurah: 1,
    text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    page: 1,
    juz: 1,
  };

  const sampleSurah = {
    number: 1,
    name: "الفاتحة",
    englishName: "Al-Faatiha",
    numberOfAyahs: 7,
  };

  it("should have all 7 defined steps in correct order", () => {
    expect(MEMORISATION_STEPS).toHaveLength(7);
    expect(MEMORISATION_STEPS[0].id).toBe("topic");
    expect(MEMORISATION_STEPS[1].id).toBe("number");
    expect(MEMORISATION_STEPS[2].id).toBe("firstWord");
    expect(MEMORISATION_STEPS[3].id).toBe("lastWord");
    expect(MEMORISATION_STEPS[4].id).toBe("specificWords");
    expect(MEMORISATION_STEPS[5].id).toBe("metrics");
    expect(MEMORISATION_STEPS[6].id).toBe("allWords");
  });

  it("should compute initial unlearned memorisation state correctly", () => {
    const state = computeAyatMemorisationState({}, sampleAyat, sampleSurah);
    expect(state.totalSteps).toBe(7);
    expect(state.completedCount).toBe(0);
    expect(state.overallPercentage).toBe(0);
    expect(state.isFullyMastered).toBe(false);
    expect(state.stepsStatus.topic.isCompleted).toBe(false);
    expect(state.stepsStatus.number.isCompleted).toBe(false);
    expect(state.stepsStatus.firstWord.firstWord).toBe("بِسْمِ");
    expect(state.stepsStatus.lastWord.lastWord).toBe("الرَّحِيمِ");
  });

  it("should record quiz results and update step status", () => {
    let ld = {};
    ld = recordStepQuizResult(ld, "topic", true, 100);
    ld = recordStepQuizResult(ld, "number", true, 100);
    
    const state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.completedCount).toBe(2);
    expect(state.overallPercentage).toBe(Math.round((2 / 7) * 100));
    expect(state.stepsStatus.topic.isCompleted).toBe(true);
    expect(state.stepsStatus.number.isCompleted).toBe(true);
  });

  it("should toggle word learned status and handle all words", () => {
    let ld = {};
    ld = toggleWordLearnedStatus(ld, 0, 4);
    ld = toggleWordLearnedStatus(ld, 1, 4);

    let state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.learnedWordIndices).toEqual([0, 1]);
    expect(state.stepsStatus.allWords.percentLearned).toBe(50);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);

    // Learn all remaining words
    ld = setAllWordsLearned(ld, 4, true);
    state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);
    expect(state.stepsStatus.allWords.percentLearned).toBe(100);
    expect(state.stepsStatus.allWords.verifiedCount).toBe(0);

    // Every word must also be recalled correctly without looking at the verse.
    for (let index = 0; index < 4; index++) {
      ld = markWordVerified(ld, index, 4);
    }
    state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.isCompleted).toBe(true);
    expect(state.stepsStatus.allWords.verifiedCount).toBe(4);
    expect(state.stepsStatus.allWords.percentVerified).toBe(100);
  });

  it("sets and revokes the global learned flag from the complete workflow", () => {
    let ld = {};
    for (const step of MEMORISATION_STEPS.slice(0, 6)) {
      ld = recordStepQuizResult(ld, step.id, true, 100, { totalWords: 4 });
    }
    expect(ld.learned).toBe(false);

    for (let index = 0; index < 4; index++) {
      ld = markWordVerified(ld, index, 4);
    }
    expect(ld.learned).toBe(true);
    expect(computeAyatMemorisationState(ld, sampleAyat, sampleSurah).isFullyMastered).toBe(true);

    ld = recordStepQuizResult(ld, "firstWord", false, 0, { totalWords: 4 });
    expect(ld.learned).toBe(false);
    expect(computeAyatMemorisationState(ld, sampleAyat, sampleSurah).isFullyMastered).toBe(false);
  });

  it("revokes a step after a failed retest while preserving its best score", () => {
    let ld = recordStepQuizResult({}, "number", true, 100, { totalWords: 4 });
    let state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.number.isCompleted).toBe(true);

    ld = recordStepQuizResult(ld, "number", false, 0, { totalWords: 4 });
    state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.number.isCompleted).toBe(false);
    expect(state.stepsStatus.number.score).toBe(0);
    expect(ld.memorisationState.stepProgress.number.bestScore).toBe(100);
    expect(ld.memorisationState.stepProgress.number.attempts).toBe(2);
    expect(ld.memorisationState.stepProgress.number.successStreak).toBe(0);
  });

  it("does not confuse self-assessed words with verified recall", () => {
    let ld = setAllWordsLearned({}, 4, true);
    let state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.percentLearned).toBe(100);
    expect(state.stepsStatus.allWords.percentVerified).toBe(0);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);

    ld = markWordVerified(ld, 0, 4);
    state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.verifiedCount).toBe(1);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);
  });

  it("requires every word for step 7 even when a score reaches 90%", () => {
    const totalWords = 4;
    const ld = recordStepQuizResult({}, "allWords", true, 90, {
      totalWords,
      learnedWordIndices: [0, 1, 2],
    });

    const state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);
    expect(state.stepsStatus.allWords.percentLearned).toBe(75);
    expect(state.isFullyMastered).toBe(false);
    expect(ld.learned).toBe(false);
  });

  it("keeps word indexes unique and within the current verse", () => {
    const ld = {
      memorisationState: {
        learnedWordIndices: [0, 0, 1, 99, -1, "2"],
      },
    };
    const state = computeAyatMemorisationState(ld, sampleAyat, sampleSurah);
    expect(state.learnedWordIndices).toEqual([0, 1, 2]);
    expect(state.stepsStatus.allWords.percentLearned).toBe(75);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);
  });

  it("synchronizes the global learned flag when a learned word is unchecked", () => {
    const ld = {
      learned: true,
      memorisationState: {
        totalWords: 4,
        learnedWordIndices: [0, 1, 2, 3],
        stepProgress: {
          topic: { mastered: true },
          number: { mastered: true },
          firstWord: { mastered: true },
          lastWord: { mastered: true },
          specificWords: { mastered: true },
          metrics: { mastered: true },
          allWords: { mastered: true, score: 100 },
        },
      },
    };

    const updated = toggleWordLearnedStatus(ld, 2, 4);
    const state = computeAyatMemorisationState(updated, sampleAyat, sampleSurah);
    expect(state.learnedWordIndices).toEqual([0, 1, 3]);
    expect(state.stepsStatus.allWords.isCompleted).toBe(false);
    expect(state.isFullyMastered).toBe(false);
    expect(updated.learned).toBe(false);
  });

  it("clears the learned flag when all words are reset", () => {
    const ld = {
      learned: true,
      memorisationState: {
        totalWords: 4,
        learnedWordIndices: [0, 1, 2, 3],
        stepProgress: {
          topic: { mastered: true },
          number: { mastered: true },
          firstWord: { mastered: true },
          lastWord: { mastered: true },
          specificWords: { mastered: true },
          metrics: { mastered: true },
          allWords: { mastered: true, score: 100 },
        },
      },
    };

    const updated = setAllWordsLearned(ld, 4, false);
    expect(updated.learned).toBe(false);
    expect(updated.memorisationState.stepProgress.allWords.mastered).toBe(false);
    expect(updated.memorisationState.learnedWordIndices).toEqual([]);
  });

  it("preserves legacy learned ayats until word-level tracking is introduced", () => {
    const state = computeAyatMemorisationState({ learned: true }, sampleAyat, sampleSurah);
    expect(state.stepsStatus.allWords.isCompleted).toBe(true);
    expect(state.stepsStatus.allWords.percentLearned).toBe(100);
    expect(state.learnedWordIndices).toHaveLength(state.totalWords);
  });

  it("does not validate a topic merely because a custom subject was saved", () => {
    const saved = saveAyatSubject({}, "Tawhid et miséricorde", 4);
    const state = computeAyatMemorisationState(saved, sampleAyat, sampleSurah);
    expect(saved.subject).toBe("Tawhid et miséricorde");
    expect(state.stepsStatus.topic.isCompleted).toBe(false);
    expect(state.stepsStatus.topic.score).toBe(0);
  });

  it("requires a fresh topic quiz for legacy saved subjects", () => {
    const legacy = {
      subject: "Tawhid et miséricorde",
      memorisationState: {
        stepProgress: {
          topic: { mastered: true, score: 90, attempts: 1, lastPassed: true },
        },
      },
    };

    let state = computeAyatMemorisationState(legacy, sampleAyat, sampleSurah);
    expect(state.stepsStatus.topic.isCompleted).toBe(false);

    const savedAgain = saveAyatSubject(legacy, "Tawhid et miséricorde", 4);
    state = computeAyatMemorisationState(savedAgain, sampleAyat, sampleSurah);
    expect(state.stepsStatus.topic.isCompleted).toBe(false);

    const retested = recordStepQuizResult(savedAgain, "topic", true, 100, { totalWords: 4 });
    state = computeAyatMemorisationState(retested, sampleAyat, sampleSurah);
    expect(state.stepsStatus.topic.isCompleted).toBe(true);
  });

  it("invalidates topic mastery when its saved subject changes", () => {
    const mastered = {
      learned: true,
      subject: "Ancien thème",
      memorisationState: {
        totalWords: 4,
        learnedWordIndices: [0, 1, 2, 3],
        stepProgress: {
          topic: { mastered: true, score: 100 },
          number: { mastered: true },
          firstWord: { mastered: true },
          lastWord: { mastered: true },
          specificWords: { mastered: true },
          metrics: { mastered: true },
          allWords: { mastered: true, score: 100 },
        },
      },
    };

    const updated = saveAyatSubject(mastered, "Nouveau thème", 4);
    const state = computeAyatMemorisationState(updated, sampleAyat, sampleSurah);
    expect(state.stepsStatus.topic.isCompleted).toBe(false);
    expect(updated.learned).toBe(false);
  });

  it("should generate valid quizzes for each of the 6 step types", () => {
    const topicQuiz = generateTopicQuiz(sampleAyat, sampleSurah, { subject: "Tawhid et miséricorde" });
    expect(topicQuiz.options).toContain("Tawhid et miséricorde");
    expect(topicQuiz.correctOption).toBe("Tawhid et miséricorde");
    expect(topicQuiz.options.length).toBeGreaterThanOrEqual(4);

    const numberQuiz = generateNumberQuiz(sampleAyat, sampleSurah);
    expect(numberQuiz.correctOption).toBe("Verset 1");
    expect(numberQuiz.options).toContain("Verset 1");
    expect(numberQuiz.options.length).toBeGreaterThanOrEqual(4);

    const firstWordQuiz = generateFirstWordQuiz(sampleAyat);
    expect(firstWordQuiz.correctOption).toBe("بِسْمِ");
    expect(firstWordQuiz.options).toContain("بِسْمِ");

    const lastWordQuiz = generateLastWordQuiz(sampleAyat);
    expect(lastWordQuiz.correctOption).toBe("الرَّحِيمِ");
    expect(lastWordQuiz.options).toContain("الرَّحِيمِ");

    const specificQuiz = generateSpecificWordsQuiz(sampleAyat, null, { unknownWords: [1] });
    expect(specificQuiz.targetWord).toBe("اللَّهِ");
    expect(specificQuiz.options).toContain("اللَّهِ");

    const metricsQuiz = generateMetricsQuiz(sampleAyat, sampleSurah, null, { page: 1, juz: 1 });
    expect(metricsQuiz.options).toContain(metricsQuiz.correctOption);
    expect(metricsQuiz.options.length).toBeGreaterThanOrEqual(4);
  });
});
