import { describe, expect, it } from "vitest";
import { extractAddedPersistedKeys, extractUnverifiablePersistenceCalls, getCloudManagedKeys, validateAddedPersistedKeys } from "../scripts/check-cloud-persistence.mjs";
import { readFileSync } from "node:fs";

const syncUtils = readFileSync("src/utils/syncUtils.js", "utf8");

describe("local persistence must have cloud coverage", () => {
  it("extracts literal keys from newly added persistence calls", () => {
    const diff = [
      '+ safeSetItem("quran_new_feature", value);',
      '+ localStorage.setItem("quran_other_feature", JSON.stringify(value));',
      '+ PersistenceRepository.setLocal("quran_third_feature", value);',
      '- safeSetItem("quran_old_feature", value);',
    ].join("\n");
    expect(extractAddedPersistedKeys(diff)).toEqual([
      "quran_new_feature", "quran_other_feature", "quran_third_feature"
    ]);
  });

  it("recognizes cloud payload keys and durable preference mappings", () => {
    const keys = getCloudManagedKeys(syncUtils);
    expect(keys.has("quran_global_word_colors")).toBe(true);
    expect(keys.has("quran_global_part_groups")).toBe(true);
    expect(keys.has("quran_ayatFontSize")).toBe(true);
    expect(keys.has("quran_ayatFontSize")).toBe(true);
  });

  it("accepts dynamic keys only when they are indexed through a registered cloud preference mapping", () => {
    const mapped = '+ safeSetItem(QURAN_PREFERENCE_STORAGE_KEYS[field], normalized);';
    expect(extractUnverifiablePersistenceCalls(mapped)).toEqual([]);
    expect(validateAddedPersistedKeys(mapped, syncUtils).errors).toEqual([]);

    const unknown = '+ safeSetItem(UNREGISTERED_STORAGE_KEYS[field], normalized);';
    expect(extractUnverifiablePersistenceCalls(unknown)).toHaveLength(1);
    expect(validateAddedPersistedKeys(unknown, syncUtils).errors[0]).toContain("clé dynamique");
  });

  it("rejects dynamic persistence keys that the workflow cannot map to cloud storage", () => {
    const calls = extractUnverifiablePersistenceCalls([
      '+ safeSetItem(storageKey, value);',
      '+ PersistenceRepository.setLocal(resolveKey(), value);'
    ].join("\n"));
    expect(calls).toHaveLength(2);
    const result = validateAddedPersistedKeys(
      '+ safeSetItem(storageKey, value);',
      syncUtils
    );
    expect(result.errors[0]).toContain("clé dynamique");
  });

  it("rejects a newly persisted key that is missing from cloud synchronization", () => {
    const result = validateAddedPersistedKeys(
      '+ safeSetItem("quran_new_local_only_feature", value);',
      syncUtils
    );
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toContain("quran_new_local_only_feature");
  });

  it("accepts a new persisted key once it is declared in the cloud payload", () => {
    const augmented = syncUtils.replace(
      '  "quran_global_part_groups",',
      '  "quran_new_cloud_feature",\n  "quran_global_part_groups",'
    );
    const result = validateAddedPersistedKeys(
      '+ safeSetItem("quran_new_cloud_feature", value);',
      augmented
    );
    expect(result.errors).toEqual([]);
  });

  it("wires global local-first settings to cloud push and post-restore React hydration", () => {
    const app = readFileSync("src/App.jsx", "utf8");
    const manager = readFileSync("src/components/sync/CloudSyncManager.jsx", "utf8");
    for (const key of [
      "quran_global_part_groups", "quran_global_word_colors", "quran_global_word_styles",
      "quran_global_word_rules", "quran_root_highlight_scope", "quran_global_phrase_patterns",
      "quran_global_part_templates"
    ]) {
      expect(app).toContain('safeSetItem("' + key + '"');
      expect(app).toContain('safeGetItem("' + key + '"');
    }
    expect(app).toContain('window.dispatchEvent(new Event("quran:preferences-updated"))');
    expect(app).toContain('window.addEventListener("quran:cloud-restored"');
    expect(manager).toContain('window.dispatchEvent(new Event("quran:cloud-restored"))');
  });

  it("does not mistake removed lines for new local persistence", () => {
    expect(validateAddedPersistedKeys(
      '- safeSetItem("quran_legacy_local", value);',
      syncUtils
    ).addedKeys).toEqual([]);
  });


  it("accepts only DATA_KEYS aliases whose values are registered for cloud sync", () => {
    const known = '+ PersistenceRepository.setLocal(DATA_KEYS.LEARN, value);';
    expect(extractUnverifiablePersistenceCalls(known, syncUtils)).toEqual([]);
    expect(validateAddedPersistedKeys(known, syncUtils).errors).toEqual([]);

    const unknown = '+ safeSetItem(DATA_KEYS.NOT_REGISTERED, value);';
    expect(extractUnverifiablePersistenceCalls(unknown, syncUtils)).toHaveLength(1);
    expect(validateAddedPersistedKeys(unknown, syncUtils).errors[0]).toContain("clé dynamique");
  });

  it("allows only the explicitly marked per-device sync outbox key to use a dynamic local key", () => {
    const queueDiff = [
      "diff --git a/src/utils/syncQueue.js b/src/utils/syncQueue.js",
      "+++ b/src/utils/syncQueue.js",
      "+ safeSetItem(key, bounded); // LOCAL_ONLY_SYNC_QUEUE: per-device retry metadata",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(queueDiff, syncUtils)).toEqual([]);

    const unmarkedQueueDiff = [
      "diff --git a/src/utils/syncQueue.js b/src/utils/syncQueue.js",
      "+++ b/src/utils/syncQueue.js",
      "+ safeSetItem(key, bounded);",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(unmarkedQueueDiff, syncUtils)).toHaveLength(1);

    const unrelatedFileDiff = [
      "diff --git a/src/utils/otherFeature.js b/src/utils/otherFeature.js",
      "+++ b/src/utils/otherFeature.js",
      "+ safeSetItem(key, value); // LOCAL_ONLY_SYNC_QUEUE: must not bypass the guard",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(unrelatedFileDiff, syncUtils)).toHaveLength(1);
  });

});
