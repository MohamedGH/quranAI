import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { getTestRunnerForPath, validateTestRegistry } from "./check-test-contract.mjs";

const REGISTRY_PATH = "docs/testing/test-scenario-registry.json";
const RUNNERS = {
  vitest: { executable: "vitest", args: ["run"] },
  firebase: { executable: "vitest", args: ["run", "--config", "vitest.firebase.config.js"] },
  playwright: { executable: "playwright", args: ["test"] }
};

export function getRegisteredTestFiles(registry, runner) {
  if (!Object.hasOwn(RUNNERS, runner)) throw new Error("Exécuteur de tests inconnu : " + runner);
  const files = new Set();
  for (const scenario of registry.scenarios || []) {
    for (const testFile of scenario.testFiles || []) {
      if (getTestRunnerForPath(testFile) === runner) files.add(testFile);
    }
  }
  return [...files].sort();
}

function printTraceability(registry, runner) {
  console.log("[traçabilité] Exécuteur : " + runner);
  for (const scenario of registry.scenarios) {
    const files = (scenario.testFiles || []).filter(file => getTestRunnerForPath(file) === runner);
    if (!files.length) continue;
    console.log(
      "[traçabilité] " + scenario.id +
      " | sources: " + scenario.sourceFiles.join(", ") +
      " | tests: " + files.join(", ")
    );
  }
}

function main() {
  const runner = process.argv[2];
  if (!Object.hasOwn(RUNNERS, runner)) {
    console.error("Usage : node scripts/run-registered-tests.mjs <vitest|firebase|playwright>");
    process.exit(2);
  }

  const registry = JSON.parse(readFileSync(REGISTRY_PATH, "utf8"));
  const errors = validateTestRegistry(registry, existsSync);
  if (errors.length) {
    console.error("Registre invalide ; aucun test ne sera lancé :");
    for (const error of errors) console.error("- " + error);
    process.exit(1);
  }

  const files = getRegisteredTestFiles(registry, runner);
  if (!files.length) {
    console.error("Aucun fichier de test enregistré pour l'exécuteur " + runner + ".");
    process.exit(1);
  }

  printTraceability(registry, runner);
  console.log("[traçabilité] Lancement de " + files.length + " fichier(s) de test enregistré(s).");

  const config = RUNNERS[runner];
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(
    npmCommand,
    ["exec", "--", config.executable, ...config.args, ...files],
    { stdio: "inherit", shell: process.platform === "win32" }
  );

  if (result.error) {
    console.error("Impossible de lancer les tests enregistrés :", result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (invokedPath === import.meta.url) main();
