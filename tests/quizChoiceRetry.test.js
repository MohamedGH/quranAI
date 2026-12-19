import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { canSelectQuizChoice } from "../src/utils/quizUtils.js";

const questionsModeSource = readFileSync(
  resolve(process.cwd(), "src/components/questions/QuestionsMode.jsx"),
  "utf8",
);

const retryState = {
  questionId: "2:15:missing_word",
  selectedChoiceId: null,
  revealed: false,
  pendingCorrectionQuestionId: "2:15:missing_word",
  correctionLevel: 0,
  answerLock: null,
  choicePending: null,
};

describe("Quiz answer selection after a correction", () => {
  it("allows clicking an answer again after choosing to retry", () => {
    expect(canSelectQuizChoice(retryState)).toBe(true);
  });

  it("keeps answers blocked while the correction panel is still visible", () => {
    expect(canSelectQuizChoice({ ...retryState, correctionLevel: 1 })).toBe(false);
  });

  it("does not allow duplicate clicks after an option has been selected", () => {
    expect(canSelectQuizChoice({ ...retryState, selectedChoiceId: "option-1" })).toBe(false);
    expect(canSelectQuizChoice({ ...retryState, choicePending: retryState.questionId })).toBe(false);
  });

  it("keeps the correction-aware selection gate connected to the quiz UI", () => {
    const start = questionsModeSource.indexOf("const handleSelectChoice = (opt) => {");
    const end = questionsModeSource.indexOf("\n  };", start);
    const handler = start >= 0 && end >= 0 ? questionsModeSource.slice(start, end) : "";
    expect(handler).toContain("canSelectQuizChoice");
    expect(handler).toContain("pendingCorrectionQuestionId: pendingCorrection?.qId");
    expect(handler).not.toContain("|| pendingCorrection ||");
  });
});
