import { describe, expect, it } from "vitest";
import {
  evaluateChangedFiles,
  isFunctionalSourcePath,
  isTestFilePath,
  validateTestRegistry
} from "../scripts/check-test-contract.mjs";

const validRegistry = {
  version: 1,
  scenarios: [{
    id: "sample.feature",
    feature: "Fonction de démonstration",
    sourceFiles: ["src/sample.js"],
    testFiles: ["tests/sample.test.js"],
    layers: ["unit"]
  }]
};

describe("test scenario contract validator", () => {
  it("recognises functional source files but excludes test files", () => {
    expect(isFunctionalSourcePath("src/sample.js")).toBe(true);
    expect(isFunctionalSourcePath("src/sample.test.js")).toBe(false);
    expect(isFunctionalSourcePath("firestore.rules")).toBe(true);
    expect(isFunctionalSourcePath("docs/README.md")).toBe(false);
  });

  it("recognises Vitest, Playwright and Firebase test file names", () => {
    expect(isTestFilePath("tests/sample.test.js")).toBe(true);
    expect(isTestFilePath("e2e/sample.spec.js")).toBe(true);
    expect(isTestFilePath("firebase-tests/firestore.rules.test.js")).toBe(true);
    expect(isTestFilePath("src/utils/sample.test.js")).toBe(true);
    expect(isTestFilePath("src/sample.js")).toBe(false);
  });

  it("recognises TypeScript source modules and Node tooling scripts", () => {
    expect(isFunctionalSourcePath("src/features/new-mode.tsx")).toBe(true);
    expect(isFunctionalSourcePath("scripts/check-feature.mjs")).toBe(true);
    expect(isFunctionalSourcePath("src/features/new-mode.test.tsx")).toBe(false);
  });

  it("validates scenario metadata and referenced files", () => {
    const available = new Set(["src/sample.js", "tests/sample.test.js"]);
    expect(validateTestRegistry(validRegistry, file => available.has(file))).toEqual([]);
  });

  it("rejects scenarios that reference missing tests", () => {
    const available = new Set(["src/sample.js"]);
    const errors = validateTestRegistry(validRegistry, file => available.has(file));
    expect(errors.some(error => error.includes("fichier de test introuvable"))).toBe(true);
  });

  it("requires a registered scenario for each changed source file", () => {
    const errors = evaluateChangedFiles(["src/unregistered.js", "tests/other.test.js"], validRegistry);
    expect(errors.some(error => error.includes("Aucun scénario enregistré"))).toBe(true);
  });

  it("rejects a source change when its linked regression test was not changed", () => {
    const errors = evaluateChangedFiles(["src/sample.js", "tests/other.test.js"], validRegistry);
    expect(errors.some(error => error.includes("sans test de non-régression"))).toBe(true);
  });

  it("accepts a source change accompanied by its linked regression test", () => {
    expect(evaluateChangedFiles(["src/sample.js", "tests/sample.test.js"], validRegistry)).toEqual([]);
  });

  it("does not require a test change for documentation-only updates", () => {
    expect(evaluateChangedFiles(["docs/README.md"], validRegistry)).toEqual([]);
  });
});
