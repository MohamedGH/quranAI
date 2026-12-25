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
    expect(keys.has("quran_ayatFontSize")).toBe(false);
    expect(keys.has("quran_ayatFontSize")).toBe(false);
  });

  it("rejects dynamic persistence keys that the workflow cannot map to cloud storage", () => {
    const calls = extractUnverifiablePersistenceCalls(
      '+ safeSetItem(storageKey, value);\n+ PersistenceRepository.setLocal(resolveKey(), value);'
    );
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

  it("does not mistake removed lines for new local persistence", () => {
    expect(validateAddedPersistedKeys(
      '- safeSetItem("quran_legacy_local", value);',
      syncUtils
    ).addedKeys).toEqual([]);
  });
});
