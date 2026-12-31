import { describe, expect, it, vi } from "vitest";
import { CLOUD_PERSISTENCE_DIFF_MAX_BUFFER, extractAddedPersistedKeys, extractUnverifiablePersistenceCalls, getCloudManagedKeys, getCloudPersistenceDiff, validateAddedPersistedKeys } from "../scripts/check-cloud-persistence.mjs";
import { readFileSync } from "node:fs";
import { USER_SCOPED_STORAGE_KEYS } from "../src/utils/accountStorageIsolation.js";
import { TOMBSTONE_STORAGE_KEY } from "../src/utils/syncTombstones.js";

const syncUtils = readFileSync("src/utils/syncUtils.js", "utf8");

describe("local persistence must have cloud coverage", () => {

  it("uses a bounded git diff buffer large enough for accumulated source changes", () => {
    const gitRunner = vi.fn(() => "diff output");
    expect(getCloudPersistenceDiff("base-sha", "head-sha", gitRunner)).toBe("diff output");
    expect(gitRunner).toHaveBeenCalledWith(
      "git",
      ["diff", "--unified=0", "base-sha..head-sha", "--", "src"],
      { encoding: "utf8", maxBuffer: CLOUD_PERSISTENCE_DIFF_MAX_BUFFER }
    );
    expect(CLOUD_PERSISTENCE_DIFF_MAX_BUFFER).toBeGreaterThan(1024 * 1024);
  });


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


  it("allows only exact, marked account-scope metadata, namespace copies, and cloud-backed tombstone writes", () => {
    const approved = [
      "diff --git a/src/utils/accountStorageIsolation.js b/src/utils/accountStorageIsolation.js",
      "+++ b/src/utils/accountStorageIsolation.js",
      "+ safeSetItem(LEGACY_MIGRATION_STATE_KEY, next); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA",
      "+ safeSetItem(LEGACY_ARCHIVE_KEY, snapshot); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA",
      "+ storage.setItem(ACTIVE_STORAGE_UID_KEY, targetUid); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA",
      "+ storage.setItem(nsKey, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE",
      "+ storage.setItem(key, raw); // CLOUD_SYNCED_ACCOUNT_NAMESPACE",
      "diff --git a/src/utils/syncTombstones.js b/src/utils/syncTombstones.js",
      "+++ b/src/utils/syncTombstones.js",
      "+ safeSetItem(TOMBSTONE_STORAGE_KEY, merged); // CLOUD_SYNCED_TOMBSTONES",
      "diff --git a/src/utils/trainingEngine.js b/src/utils/trainingEngine.js",
      "+++ b/src/utils/trainingEngine.js",
      "+ safeSetItem(TRAINING_LEGACY_ARCHIVE_KEY, value); // LOCAL_ONLY_TRAINING_MIGRATION_METADATA",
      "+ safeSetItem(TRAINING_LEGACY_MIGRATION_KEY, value); // LOCAL_ONLY_TRAINING_MIGRATION_METADATA",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(approved, syncUtils)).toEqual([]);

    const wrongFile = [
      "diff --git a/src/utils/unrelated.js b/src/utils/unrelated.js",
      "+++ b/src/utils/unrelated.js",
      "+ safeSetItem(LEGACY_ARCHIVE_KEY, value); // LOCAL_ONLY_ACCOUNT_SCOPE_METADATA",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(wrongFile, syncUtils)).toHaveLength(1);

    const wrongExpression = [
      "diff --git a/src/utils/accountStorageIsolation.js b/src/utils/accountStorageIsolation.js",
      "+++ b/src/utils/accountStorageIsolation.js",
      "+ storage.setItem(arbitraryKey, value); // CLOUD_SYNCED_ACCOUNT_NAMESPACE",
    ].join("\n");
    expect(extractUnverifiablePersistenceCalls(wrongExpression, syncUtils)).toHaveLength(1);
  });

  it("keeps UID namespaces derived from cloud-managed keys and sends tombstones in Firestore envelopes", () => {
    const isolation = readFileSync("src/utils/accountStorageIsolation.js", "utf8");
    const manager = readFileSync("src/components/sync/CloudSyncManager.jsx", "utf8");
    const domainSync = readFileSync("src/utils/cloudDomainSync.js", "utf8");
    expect(isolation).toContain("...CLOUD_SYNC_KEYS");
    expect(isolation).toContain("...Object.values(UI_PREFERENCE_STORAGE_KEYS)");
    expect(isolation).toContain("TOMBSTONE_STORAGE_KEY");
    expect(manager).toContain("const localTombstones = readLocalTombstones()");
    expect(manager).toContain("tombstones: localTombstones");
    expect(domainSync).toContain("tombstones: resolved.tombstones");
  });

  it("requires every account-scoped persistent key to have cloud coverage except the envelope-backed tombstone cache", () => {
    const cloudKeys = getCloudManagedKeys(syncUtils);
    for (const key of USER_SCOPED_STORAGE_KEYS) {
      if (key === TOMBSTONE_STORAGE_KEY) continue;
      expect(cloudKeys.has(key), key + " must be represented in the cloud payload").toBe(true);
    }
  });

});
