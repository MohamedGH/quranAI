import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const REGISTRY_PATH = "docs/testing/test-scenario-registry.json";
const VALID_LAYERS = new Set(["unit", "component", "integration", "e2e", "firebase-emulator"]);
const VITEST_LAYERS = new Set(["unit", "component", "integration"]);

export function isTestFilePath(filePath) {
  return typeof filePath === "string" &&
    /(?:^|\/)[^/]+\.(?:test|spec)\.[cm]?[jt]sx?$/.test(filePath);
}

export function getTestRunnerForPath(filePath) {
  if (typeof filePath !== "string") return null;
  if (/^e2e\/.+\.spec\.[cm]?[jt]sx?$/.test(filePath)) return "playwright";
  if (/^firebase-tests\/.+\.(?:test|spec)\.[cm]?[jt]sx?$/.test(filePath)) return "firebase";
  if (isTestFilePath(filePath)) return "vitest";
  return null;
}

function isSafeRepositoryPath(filePath) {
  return typeof filePath === "string" &&
    filePath.trim().length > 0 &&
    !filePath.startsWith("/") &&
    !filePath.includes("\\") &&
    !filePath.split("/").some(segment => segment === "" || segment === "." || segment === "..");
}

export function isFunctionalSourcePath(filePath) {
  if (isTestFilePath(filePath)) return false;
  if (/^src\/.+\.(?:js|jsx|ts|tsx|css|scss|sass|less|html)$/.test(filePath)) return true;
  if (filePath === "firestore.rules" || filePath === "storage.rules" || filePath === "firebase.json") return true;
  if (/^scripts\/.+\.mjs$/.test(filePath)) return true;
  if (/^\.github\/workflows\/.+\.ya?ml$/.test(filePath)) return true;
  if (filePath === "package.json") return true;
  return false;
}

export function validateTestRegistry(registry, pathExists = existsSync) {
  const errors = [];
  if (!registry || registry.version !== 1 || !Array.isArray(registry.scenarios)) {
    return ["Le registre doit contenir version: 1 et un tableau scenarios."];
  }

  const ids = new Set();
  const sources = new Set();

  for (const scenario of registry.scenarios) {
    if (!scenario || typeof scenario.id !== "string" || !scenario.id.trim()) {
      errors.push("Chaque scénario doit avoir un identifiant non vide.");
      continue;
    }

    if (ids.has(scenario.id)) errors.push("Identifiant de scénario dupliqué : " + scenario.id);
    ids.add(scenario.id);

    if (typeof scenario.feature !== "string" || !scenario.feature.trim()) {
      errors.push("Scénario " + scenario.id + " : description fonctionnelle manquante.");
    }
    if (!Array.isArray(scenario.sourceFiles) || scenario.sourceFiles.length === 0) {
      errors.push("Scénario " + scenario.id + " : sourceFiles doit contenir au moins un fichier.");
    }
    if (!Array.isArray(scenario.testFiles) || scenario.testFiles.length === 0) {
      errors.push("Scénario " + scenario.id + " : aucun fichier de test associé.");
    }
    if (!Array.isArray(scenario.layers) || scenario.layers.length === 0) {
      errors.push("Scénario " + scenario.id + " : layers doit déclarer au moins un niveau de test.");
    }

    const layers = Array.isArray(scenario.layers) ? scenario.layers : [];
    for (const layer of layers) {
      if (!VALID_LAYERS.has(layer)) errors.push("Scénario " + scenario.id + " : niveau de test inconnu : " + layer);
    }

    const seenSourcesInScenario = new Set();
    for (const source of Array.isArray(scenario.sourceFiles) ? scenario.sourceFiles : []) {
      if (typeof source !== "string" || !isSafeRepositoryPath(source)) {
        errors.push("Scénario " + scenario.id + " : chemin source invalide : " + String(source));
        continue;
      }
      if (!isFunctionalSourcePath(source)) {
        errors.push("Scénario " + scenario.id + " : fichier non reconnu comme source fonctionnelle : " + source);
      }
      if (seenSourcesInScenario.has(source)) errors.push("Scénario " + scenario.id + " : source déclarée plusieurs fois : " + source);
      seenSourcesInScenario.add(source);
      if (sources.has(source)) errors.push("Fichier source associé à plusieurs scénarios : " + source);
      sources.add(source);
      if (!pathExists(source)) errors.push("Scénario " + scenario.id + " : fichier source introuvable : " + source);
    }

    const seenTestsInScenario = new Set();
    const runnersInScenario = new Set();
    for (const testFile of Array.isArray(scenario.testFiles) ? scenario.testFiles : []) {
      if (typeof testFile !== "string" || !isSafeRepositoryPath(testFile)) {
        errors.push("Scénario " + scenario.id + " : chemin de test invalide : " + String(testFile));
        continue;
      }
      if (seenTestsInScenario.has(testFile)) errors.push("Scénario " + scenario.id + " : fichier de test déclaré plusieurs fois : " + testFile);
      seenTestsInScenario.add(testFile);

      if (!isTestFilePath(testFile)) {
        errors.push("Scénario " + scenario.id + " : chemin non reconnu comme fichier de test : " + testFile);
        continue;
      }

      const runner = getTestRunnerForPath(testFile);
      if (!runner) {
        errors.push("Scénario " + scenario.id + " : aucun exécuteur CI associé au test : " + testFile);
      } else {
        runnersInScenario.add(runner);
        if (runner === "vitest" && !layers.some(layer => VITEST_LAYERS.has(layer))) {
          errors.push("Scénario " + scenario.id + " : " + testFile + " exige unit, component ou integration dans layers.");
        }
        if (runner === "playwright" && !layers.includes("e2e")) {
          errors.push("Scénario " + scenario.id + " : " + testFile + " exige e2e dans layers.");
        }
        if (runner === "firebase" && !layers.includes("firebase-emulator")) {
          errors.push("Scénario " + scenario.id + " : " + testFile + " exige firebase-emulator dans layers.");
        }
      }

      if (!pathExists(testFile)) errors.push("Scénario " + scenario.id + " : fichier de test introuvable : " + testFile);
    }

    if (layers.some(layer => VITEST_LAYERS.has(layer)) && !runnersInScenario.has("vitest")) {
      errors.push("Scénario " + scenario.id + " : niveau unit/component/integration déclaré sans test Vitest.");
    }
    if (layers.includes("e2e") && !runnersInScenario.has("playwright")) {
      errors.push("Scénario " + scenario.id + " : niveau e2e déclaré sans test Playwright.");
    }
    if (layers.includes("firebase-emulator") && !runnersInScenario.has("firebase")) {
      errors.push("Scénario " + scenario.id + " : niveau firebase-emulator déclaré sans test Firebase.");
    }
  }

  return errors;
}

export function evaluateChangedFiles(changedPaths, registry) {
  const errors = [];
  const scenariosBySource = new Map();
  const scenariosByTest = new Map();

  for (const scenario of registry.scenarios || []) {
    for (const source of scenario.sourceFiles || []) scenariosBySource.set(source, scenario);
    for (const testFile of scenario.testFiles || []) {
      const owners = scenariosByTest.get(testFile) || [];
      owners.push(scenario.id);
      scenariosByTest.set(testFile, owners);
    }
  }

  const changedTests = [...new Set(changedPaths.filter(isTestFilePath))];
  for (const testFile of changedTests) {
    if (!scenariosByTest.has(testFile)) {
      errors.push(
        "Aucun scénario enregistré pour le test modifié " + testFile +
        ". Ajoutez-le à test-scenario-registry.json et reliez-le à sa source fonctionnelle."
      );
    }
  }

  const changedSources = [...new Set(changedPaths.filter(isFunctionalSourcePath))];
  for (const source of changedSources) {
    const scenario = scenariosBySource.get(source);
    if (!scenario) {
      errors.push(
        "Aucun scénario enregistré pour " + source + ". Ajoutez d'abord un scénario dans " +
        REGISTRY_PATH + " et ses tests automatisés."
      );
      continue;
    }

    const changedLinkedTests = (scenario.testFiles || []).filter(file => changedTests.includes(file));
    if (changedLinkedTests.length === 0) {
      errors.push(
        "Modification de " + source + " sans test de non-régression associé modifié. Scénario : " +
        scenario.id + ". Fichiers attendus : " + (scenario.testFiles || []).join(", ") + "."
      );
    }
  }

  return errors;
}

function readRegistry() {
  return JSON.parse(readFileSync(REGISTRY_PATH, "utf8"));
}

function getChangedPaths(baseSha, headSha) {
  const output = execFileSync("git", [
    "diff",
    "--name-only",
    "--diff-filter=ACMRT",
    baseSha + ".." + headSha
  ], { encoding: "utf8" });
  return output.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
}

function main() {
  const registry = readRegistry();
  const registryErrors = validateTestRegistry(registry);
  if (registryErrors.length) {
    console.error("ÉCHEC — registre des scénarios de test invalide :");
    for (const error of registryErrors) console.error("- " + error);
    process.exit(1);
  }

  const registryOnly = process.argv.includes("--registry-only");
  const baseSha = process.env.TEST_CONTRACT_BASE_SHA || "";
  const headSha = process.env.TEST_CONTRACT_HEAD_SHA || "HEAD";
  const zeroSha = /^0+$/.test(baseSha);

  if (registryOnly || !baseSha || zeroSha) {
    console.log("Registre valide : " + registry.scenarios.length + " scénarios reliés à des tests existants.");
    console.log("Contrôle des fichiers modifiés ignoré (validation du registre uniquement).");
    return;
  }

  let changedPaths;
  try {
    changedPaths = getChangedPaths(baseSha, headSha);
  } catch (error) {
    console.error("Impossible de comparer les fichiers modifiés avec le commit de base.");
    console.error(error.message);
    process.exit(1);
  }

  const contractErrors = evaluateChangedFiles(changedPaths, registry);
  if (contractErrors.length) {
    console.error("ÉCHEC — contrat de traçabilité des tests non respecté :");
    for (const error of contractErrors) console.error("- " + error);
    console.error("");
    console.error("Règle : chaque source fonctionnelle modifiée doit avoir un scénario enregistré et un de ses tests modifié.");
    console.error("Tout fichier de test modifié doit lui-même être rattaché à au moins un scénario.");
    process.exit(1);
  }

  const sourceCount = new Set(changedPaths.filter(isFunctionalSourcePath)).size;
  const testCount = new Set(changedPaths.filter(isTestFilePath)).size;
  console.log(
    "Contrat respecté : " + sourceCount + " source(s) fonctionnelle(s) et " +
    testCount + " fichier(s) de test modifiés ; toutes les correspondances sont enregistrées."
  );
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) main();
