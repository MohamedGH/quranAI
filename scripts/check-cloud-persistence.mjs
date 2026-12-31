import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SYNC_UTILS_PATH = "src/utils/syncUtils.js";
export const CLOUD_PERSISTENCE_DIFF_MAX_BUFFER = 32 * 1024 * 1024;

export function getCloudPersistenceDiff(baseSha, headSha, gitRunner = execFileSync) {
  return gitRunner("git", [
    "diff", "--unified=0", baseSha + ".." + headSha, "--", "src"
  ], { encoding: "utf8", maxBuffer: CLOUD_PERSISTENCE_DIFF_MAX_BUFFER });
}
const PERSISTENCE_CALL = /(?:safeSetItem|setItem|setLocal)\s*\(\s*(["'])([^"']+)\1/g;

export function getCloudManagedKeys(syncUtilsSource) {
  const keys = new Set();
  const dataBlock = syncUtilsSource.match(/export const DATA_KEYS = \[([\s\S]*?)\];/);
  if (!dataBlock) throw new Error("DATA_KEYS introuvable dans syncUtils.js.");
  for (const match of dataBlock[1].matchAll(/["']([^"']+)["']/g)) keys.add(match[1]);
  for (const match of syncUtilsSource.matchAll(/DATA_KEYS\.([A-Z_]+)\s*=\s*["']([^"']+)["']/g)) keys.add(match[2]);

  const cloudBlock = syncUtilsSource.match(/CLOUD_SYNC_KEYS\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\)/);
  if (!cloudBlock) throw new Error("CLOUD_SYNC_KEYS introuvable dans syncUtils.js.");
  for (const match of cloudBlock[1].matchAll(/["']([^"']+)["']/g)) keys.add(match[1]);

  for (const mappingName of ["UI_PREFERENCE_STORAGE_KEYS", "PLAYER_PREFERENCE_STORAGE_KEYS", "QURAN_PREFERENCE_STORAGE_KEYS"]) {
    const mapping = syncUtilsSource.match(new RegExp(mappingName + "\\s*=\\s*Object\\.freeze\\(\\{([\\s\\S]*?)\\}\\)"));
    if (!mapping) throw new Error(mappingName + " introuvable dans syncUtils.js.");
    for (const match of mapping[1].matchAll(/:\s*["']([^"']+)["']/g)) keys.add(match[1]);
  }
  return keys;
}

export function extractAddedPersistedKeys(diffText) {
  const keys = new Set();
  for (const line of diffText.split(/\r?\n/)) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const source = line.slice(1);
    for (const match of source.matchAll(PERSISTENCE_CALL)) keys.add(match[2]);
  }
  return [...keys].sort();
}

export function extractUnverifiablePersistenceCalls(diffText, syncUtilsSource = "") {
  const calls = [];
  const registeredDataKeyNames = new Set(
    [...syncUtilsSource.matchAll(/DATA_KEYS\.([A-Z_]+)\s*=\s*["']([^"']+)["']/g)]
      .filter((match) => getCloudManagedKeys(syncUtilsSource).has(match[2]))
      .map((match) => match[1])
  );
  let currentFile = "";
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith("+++ b/")) {
      currentFile = line.slice("+++ b/".length);
      continue;
    }
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    const source = line.slice(1);
    const call = source.match(/(?:safeSetItem|setItem|setLocal)\s*\((.*)/);
    if (!call) continue;
    const argument = call[1].trim();
    const preferenceMatch = argument.match(/^QURAN_PREFERENCE_STORAGE_KEYS\[\s*[A-Za-z_$][\w$]*\s*\]\s*,/);
    const dataKeyMatch = argument.match(/^DATA_KEYS\.([A-Z_]+)\s*,/);
    const isRegisteredPreferenceMapping = Boolean(preferenceMatch);
    const isRegisteredDataKey = Boolean(dataKeyMatch && registeredDataKeyNames.has(dataKeyMatch[1]));
    const isLiteralKey = argument.startsWith(String.fromCharCode(34)) || argument.startsWith(String.fromCharCode(39));
    // The per-account sync outbox is device-local technical metadata, not user data.
    // Permit its dynamic UID-scoped key only in this module and with this explicit marker.
    const isDeclaredLocalSyncQueue =
      currentFile === "src/utils/syncQueue.js" &&
      /safeSetItem\(key,/.test(source) &&
      /LOCAL_ONLY_SYNC_QUEUE/.test(source);
    // Account namespace copies are allowed only for the two exact copy directions
    // over USER_SCOPED_STORAGE_KEYS; that list is derived from cloud keys and
    // explicit preference maps in accountStorageIsolation.js.
    const isDeclaredAccountNamespaceCopy =
      currentFile === "src/utils/accountStorageIsolation.js" &&
      /storage\.setItem\((?:nsKey|key),/.test(source) &&
      /CLOUD_SYNCED_ACCOUNT_NAMESPACE/.test(source);
    // These are local-only migration/ownership metadata, never app-domain data.
    // The marker is accepted only beside the exact known metadata key expression.
    const isDeclaredAccountScopeMetadata =
      currentFile === "src/utils/accountStorageIsolation.js" &&
      /(?:safeSetItem\((?:LEGACY_MIGRATION_STATE_KEY|LEGACY_ARCHIVE_KEY),|storage\.setItem\(ACTIVE_STORAGE_UID_KEY,)/.test(source) &&
      /LOCAL_ONLY_ACCOUNT_SCOPE_METADATA/.test(source);
    // Tombstones are stored locally for offline operation and copied into the
    // corresponding Firestore domain envelopes by CloudSyncManager.
    const isDeclaredCloudSyncedTombstones =
      currentFile === "src/utils/syncTombstones.js" &&
      /safeSetItem\(TOMBSTONE_STORAGE_KEY,/.test(source) &&
      /CLOUD_SYNCED_TOMBSTONES/.test(source);
    // The training legacy archive/migration markers are recovery metadata only.
    const isDeclaredTrainingMigrationMetadata =
      currentFile === "src/utils/trainingEngine.js" &&
      /safeSetItem\(TRAINING_LEGACY_(?:ARCHIVE|MIGRATION)_KEY,/.test(source) &&
      /LOCAL_ONLY_TRAINING_MIGRATION_METADATA/.test(source);
    const isExplicitlyClassifiedPersistence =
      isDeclaredLocalSyncQueue ||
      isDeclaredAccountNamespaceCopy ||
      isDeclaredAccountScopeMetadata ||
      isDeclaredCloudSyncedTombstones ||
      isDeclaredTrainingMigrationMetadata;
    if (!isLiteralKey && !isRegisteredPreferenceMapping && !isRegisteredDataKey && !isExplicitlyClassifiedPersistence) {
      calls.push(source.trim());
    }
  }
  return calls;
}

export function validateAddedPersistedKeys(diffText, syncUtilsSource) {
  const cloudKeys = getCloudManagedKeys(syncUtilsSource);
  const addedKeys = extractAddedPersistedKeys(diffText);
  const unverifiableCalls = extractUnverifiablePersistenceCalls(diffText, syncUtilsSource);
  return {
    addedKeys,
    errors: [
      ...addedKeys.filter(key => !cloudKeys.has(key)).map(key =>
        "La clé locale \"" + key + "\" vient d'être persistée mais n'est pas déclarée dans CLOUD_SYNC_KEYS ou les mappings de préférences cloud."
      ),
      ...unverifiableCalls.map(call =>
        "Appel de persistance avec clé dynamique impossible à vérifier : " + call
      )
    ]
  };
}

function main() {
  const baseSha = process.env.CLOUD_PERSISTENCE_BASE_SHA || process.env.TEST_CONTRACT_BASE_SHA || "";
  const headSha = process.env.TEST_CONTRACT_HEAD_SHA || "HEAD";
  if (!baseSha || /^0+$/.test(baseSha)) {
    console.log("Contrôle cloud-persistence ignoré : commit de base indisponible.");
    return;
  }
  const diff = getCloudPersistenceDiff(baseSha, headSha);
  const result = validateAddedPersistedKeys(diff, readFileSync(SYNC_UTILS_PATH, "utf8"));
  if (result.errors.length) {
    console.error("ÉCHEC — persistance locale sans contrat de synchronisation cloud :");
    for (const error of result.errors) console.error("- " + error);
    console.error("Ajoutez la clé à CLOUD_SYNC_KEYS / aux mappings cloud et vérifiez sa restauration.");
    process.exit(1);
  }
  console.log("Contrat local → cloud respecté : " + result.addedKeys.length + " clé(s) de persistance ajoutée(s) vérifiée(s).");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
