import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateChangedFiles,
  getTestRunnerForPath,
  isFunctionalSourcePath,
  isTestFilePath,
  validateTestRegistry
} from "../scripts/check-test-contract.mjs";
import { getRegisteredTestFiles } from "../scripts/run-registered-tests.mjs";

const readRootFile = file => readFileSync(resolve(process.cwd(), file), "utf8");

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

describe("test scenario traceability contract", () => {
  it("recognises functional source files, including styles and CI configuration", () => {
    expect(isFunctionalSourcePath("src/sample.js")).toBe(true);
    expect(isFunctionalSourcePath("src/components/app.css")).toBe(true);
    expect(isFunctionalSourcePath(".github/workflows/ci.yml")).toBe(true);
    expect(isFunctionalSourcePath("package.json")).toBe(true);
    expect(isFunctionalSourcePath("src/sample.test.js")).toBe(false);
    expect(isFunctionalSourcePath("firestore.rules")).toBe(true);
    expect(isFunctionalSourcePath("docs/README.md")).toBe(false);
  });

  it("recognises Vitest, Playwright and Firebase test files and their runner", () => {
    expect(isTestFilePath("tests/sample.test.js")).toBe(true);
    expect(isTestFilePath("e2e/sample.spec.js")).toBe(true);
    expect(isTestFilePath("firebase-tests/firestore.rules.test.js")).toBe(true);
    expect(isTestFilePath("src/utils/sample.test.js")).toBe(true);
    expect(isTestFilePath("src/sample.js")).toBe(false);
    expect(getTestRunnerForPath("tests/sample.test.js")).toBe("vitest");
    expect(getTestRunnerForPath("e2e/sample.spec.js")).toBe("playwright");
    expect(getTestRunnerForPath("firebase-tests/firestore.rules.test.js")).toBe("firebase");
  });

  it("validates scenario metadata, safe paths and referenced files", () => {
    const available = new Set(["src/sample.js", "tests/sample.test.js"]);
    expect(validateTestRegistry(validRegistry, file => available.has(file))).toEqual([]);
  });

  it("rejects scenarios that reference missing tests", () => {
    const available = new Set(["src/sample.js"]);
    const errors = validateTestRegistry(validRegistry, file => available.has(file));
    expect(errors.some(error => error.includes("fichier de test introuvable"))).toBe(true);
  });

  it("rejects traversal paths and test runners missing from the declared layers", () => {
    const unsafe = {
      version: 1,
      scenarios: [{
        id: "unsafe.feature",
        feature: "Scénario invalide",
        sourceFiles: ["../src/sample.js"],
        testFiles: ["tests/sample.test.js"],
        layers: ["e2e"]
      }]
    };
    const errors = validateTestRegistry(unsafe, () => true);
    expect(errors.some(error => error.includes("chemin source invalide"))).toBe(true);
    expect(errors.some(error => error.includes("exige unit, component ou integration"))).toBe(true);
  });

  it("rejects unknown test layers", () => {
    const invalid = structuredClone(validRegistry);
    invalid.scenarios[0].layers = ["manual"];
    const errors = validateTestRegistry(invalid, () => true);
    expect(errors.some(error => error.includes("niveau de test inconnu"))).toBe(true);
  });

  it("requires a registered scenario for each changed source file", () => {
    const errors = evaluateChangedFiles(["src/unregistered.js", "tests/other.test.js"], validRegistry);
    expect(errors.some(error => error.includes("Aucun scénario enregistré pour src/unregistered.js"))).toBe(true);
  });

  it("rejects a source change when its linked regression test was not changed", () => {
    const errors = evaluateChangedFiles(["src/sample.js", "tests/other.test.js"], validRegistry);
    expect(errors.some(error => error.includes("sans test de non-régression associé modifié"))).toBe(true);
  });

  it("rejects changed test files that are not traceable to a scenario", () => {
    const errors = evaluateChangedFiles(["tests/unregistered.test.js"], validRegistry);
    expect(errors.some(error => error.includes("Aucun scénario enregistré pour le test modifié"))).toBe(true);
  });

  it("accepts a source change accompanied by its linked regression test", () => {
    expect(evaluateChangedFiles(["src/sample.js", "tests/sample.test.js"], validRegistry)).toEqual([]);
  });

  it("does not require a test change for documentation-only updates", () => {
    expect(evaluateChangedFiles(["docs/README.md"], validRegistry)).toEqual([]);
  });

  it("deduplicates registered tests and selects them by the CI runner", () => {
    const registry = {
      version: 1,
      scenarios: [
        {
          id: "one",
          feature: "Première fonction",
          sourceFiles: ["src/one.js"],
          testFiles: ["tests/shared.test.js", "e2e/browser.spec.js"],
          layers: ["unit", "e2e"]
        },
        {
          id: "two",
          feature: "Deuxième fonction",
          sourceFiles: ["src/two.js"],
          testFiles: ["tests/shared.test.js", "firebase-tests/rules.test.js"],
          layers: ["unit", "firebase-emulator"]
        }
      ]
    };

    expect(getRegisteredTestFiles(registry, "vitest")).toEqual(["tests/shared.test.js"]);
    expect(getRegisteredTestFiles(registry, "playwright")).toEqual(["e2e/browser.spec.js"]);
    expect(getRegisteredTestFiles(registry, "firebase")).toEqual(["firebase-tests/rules.test.js"]);
    expect(() => getRegisteredTestFiles(registry, "manual")).toThrow("Exécuteur de tests inconnu");
  });

  it("keeps Firebase rules testing compatible with the application's Firebase SDK and desktop profiler", () => {
    const packageJson = JSON.parse(readRootFile("package.json"));

    expect(packageJson.dependencies.firebase.startsWith("^12.")).toBe(true);
    expect(packageJson.devDependencies["@firebase/rules-unit-testing"]).toBe("^5.0.2");
    expect(packageJson.devDependencies["@playwright/test"].startsWith("^1.")).toBe(true);
  });

  it("exposes the real-workstation Chrome DevTools trace command", () => {
    const packageJson = JSON.parse(readRootFile("package.json"));
    const profiler = readRootFile("scripts/profile-quran-desktop.mjs");

    expect(packageJson.scripts["profile:quran:desktop"]).toBe("node scripts/profile-quran-desktop.mjs");
    expect(profiler).toContain('channel = "chrome"');
    expect(profiler).toContain('Tracing.start');
    expect(profiler).toContain('Tracing.tracingComplete');
    expect(profiler).toContain('transferMode: "ReturnAsStream"');
    expect(profiler).toContain(".trace.json");
  });

  it("runs the registry-backed test suites in CI instead of a separate hard-coded list", () => {
    const packageJson = JSON.parse(readRootFile("package.json"));
    const workflow = readRootFile(".github/workflows/quiz-regression.yml");

    expect(packageJson.scripts["test:registered:unit"]).toContain("run-registered-tests.mjs vitest");
    expect(packageJson.scripts["test:registered:e2e"]).toContain("run-registered-tests.mjs playwright");
    expect(packageJson.scripts["test:registered:firebase"]).toContain("run-registered-tests.mjs firebase");
    expect(workflow).toContain("node-version: 24");
    expect(workflow).toContain("group: quranai-production-memorydiag-v3-${{ github.ref }}");
    expect(workflow).toContain("cancel-in-progress: false");
    expect(workflow).toContain("npm install --no-audit --no-fund");
    expect(workflow).not.toContain("--legacy-peer-deps");
    expect(workflow).toContain("npx playwright install chromium");
    expect(workflow).not.toContain("--with-deps");
    expect(workflow).toContain("npm run test:registered:unit");
    expect(workflow).toContain("npm run test:registered:firebase");
    expect(workflow).toContain("npm run test:registered:e2e");
    expect(workflow).not.toContain("npx vitest run tests/decouverteTajweed.test.js");
  });

  it("runs the local-to-cloud persistence guard on every main push", () => {
    const packageJson = JSON.parse(readRootFile("package.json"));
    const workflow = readRootFile(".github/workflows/quiz-regression.yml");
    const guard = readRootFile("scripts/check-cloud-persistence.mjs");

    expect(packageJson.scripts["check:cloud-persistence"]).toBe("node scripts/check-cloud-persistence.mjs");
    expect(workflow).toContain("npm run check:cloud-persistence");
    expect(workflow).toContain("CLOUD_PERSISTENCE_BASE_SHA: 78f7a3227b700a2d4bc30fbb5fa08289e0e22eed");
    expect(workflow).toContain("TEST_CONTRACT_BASE_SHA");
    expect(guard).toContain("CLOUD_SYNC_KEYS");
    expect(guard).toContain("safeSetItem");
    expect(guard).toContain("validateAddedPersistedKeys");
  });

  it("assigns the quiz regression workflow to one scenario only", () => {
    const registry = JSON.parse(readRootFile("docs/testing/test-scenario-registry.json"));
    const owners = registry.scenarios
      .filter(scenario => scenario.sourceFiles.includes(".github/workflows/quiz-regression.yml"))
      .map(scenario => scenario.id);

    expect(owners).toEqual(["quality.test-contract"]);
  });
});
