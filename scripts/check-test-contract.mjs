import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";

const REGISTRY_PATH = "docs/testing/test-scenario-registry.json";

export function isTestFilePath(filePath) {
  return /(?:^|\/)[^/]+\.(?:test|spec)\.[cm]?[jt]sx?$/.test(filePath);
}

export function isFunctionalSourcePath(filePath) {
  if (isTestFilePath(filePath)) return false;
  if (/^src\/.+\.(?:js|jsx|ts|tsx)$/.test(filePath)) return true;
  if (filePath === "firestore.rules" || filePath === "storage.rules") return true;
  if (/^scripts\/.+\.mjs$/.test(filePath)) return true;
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

    for (const source of scenario.sourceFiles || []) {
      if (sources.has(source)) errors.push("Fichier source associé à plusieurs scénarios : " + source);
      sources.add(source);
      if (!pathExists(source)) errors.push("Scénario " + scenario.id + " : fichier source introuvable : " + source);
    }

    for (const testFile of scenario.testFiles || []) {
      if (!isTestFilePath(testFile)) {
        errors.push("Scénario " + scenario.id + " : chemin non reconnu comme fichier de test : " + testFile);
      }
      if (!pathExists(testFile)) {
        errors.push("Scénario " + scenario.id + " : fichier de test introuvable : " + testFile);
      }
    }
  }

  return errors;
}

export function evaluateChangedFiles(changedPaths, registry) {
  const errors = [];
  const changedTests = new Set(changedPaths.filter(isTestFilePath));
  const scenariosBySource = new Map();

  for (const scenario of registry.scenarios || []) {
    for (const source of scenario.sourceFiles || []) {
      scenariosBySource.set(source, scenario);
    }
  }

  const changedSources = [...new Set(changedPaths.filter(isFunctionalSourcePath))];

  for (const source of changedSources) {
    const scenario = scenariosBySource.get(source);
    if (!scenario) {
      errors.push(
        "Aucun scénario enregistré pour " + source + ". Ajoutez d'abord un scénario dans " +
        REGISTRY_PATH + " et son test automatisé."
      );
      continue;
    }

    const changedLinkedTests = (scenario.testFiles || []).filter(file => changedTests.has(file));
    if (changedLinkedTests.length === 0) {
      errors.push(
        "Modification de " + source + " sans test de non-régression associé. Scénario : " +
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
  const output = execFileSync("git", ["diff", "--name-only", "--diff-filter=ACMRT", baseSha + ".." + headSha], {
    encoding: "utf8"
  });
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
    console.error("ÉCHEC — contrat de tests non respecté :");
    for (const error of contractErrors) console.error("- " + error);
    console.error("");
    console.error("Règle : chaque modification de code fonctionnel doit être reliée à un scénario et modifier au moins un de ses tests.");
    process.exit(1);
  }

  const sourceCount = changedPaths.filter(isFunctionalSourcePath).length;
  console.log("Contrat respecté : " + sourceCount + " fichier(s) fonctionnel(s) modifié(s), scénario(s) identifié(s) et test(s) de non-régression associé(s) modifié(s).");
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) main();
