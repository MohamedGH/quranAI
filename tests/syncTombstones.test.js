// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  TOMBSTONE_SCOPES,
  createTombstone,
  mergeTombstones,
  isDeletedByTombstone,
  pruneSafeTombstones,
  readLocalTombstones,
  recordLocalTombstone,
} from "../src/utils/syncTombstones.js";
import { DATA_KEYS, mergeLearnData, mergeCollections } from "../src/utils/syncUtils.js";
import {
  resolveDomainConflict,
  mergePreferencesDomain,
  mergeRevisionMasteryV2,
  assembleLegacyCompatibleData,
} from "../src/utils/cloudSchema.js";
import {
  mergeTrainingStates,
  deleteMemorizationPlan,
  createMemorizationPlan,
  readTrainingState,
  deactivateTrainingStorageScope,
} from "../src/utils/trainingEngine.js";
import { PersistenceRepository } from "../src/utils/persistenceRepository.js";
import { store, collectionsActions, revisionActions, rehydrateAccountState } from "../src/store.js";

describe("synchronized deletions via versioned tombstones", () => {
  beforeEach(() => {
    deactivateTrainingStorageScope("device-1");
    localStorage.clear();
    store.dispatch(rehydrateAccountState());
  });

  it("prevents deleted learn parts and partGroups from resurrecting on merge with stale remote copies", () => {
    const device1 = {
      "2:255": {
        updatedAt: "2026-12-20T12:00:00.000Z",
        parts: [{ id: "keep-part", text: "الله", createdAt: "2026-12-01T00:00:00.000Z" }],
        partGroups: [{ id: "keep-grp", name: "Actif", updatedAt: "2026-12-01T00:00:00.000Z" }],
        partTombstones: {
          "del-part": createTombstone({
            id: "del-part",
            deletedBy: "dev-1",
            version: 1,
            deletedAt: "2026-12-20T12:00:00.000Z",
          }),
        },
        groupTombstones: {
          "del-grp": createTombstone({
            id: "del-grp",
            deletedBy: "dev-1",
            version: 1,
            deletedAt: "2026-12-20T12:00:00.000Z",
          }),
        },
      },
    };
    const staleDevice2 = {
      "2:255": {
        updatedAt: "2026-12-19T00:00:00.000Z",
        parts: [
          { id: "keep-part", text: "الله", createdAt: "2026-12-01T00:00:00.000Z" },
          { id: "del-part", text: "ancienne partie", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-10T00:00:00.000Z" },
        ],
        partGroups: [
          { id: "keep-grp", name: "Actif", updatedAt: "2026-12-01T00:00:00.000Z" },
          { id: "del-grp", name: "Supprimé", updatedAt: "2026-12-10T00:00:00.000Z" },
        ],
      },
    };

    const merged = mergeLearnData(staleDevice2, device1);
    expect(merged["2:255"].parts.map((p) => p.id)).toEqual(["keep-part"]);
    expect(merged["2:255"].partGroups.map((g) => g.id)).toEqual(["keep-grp"]);
    expect(merged["2:255"].partTombstones["del-part"]).toBeDefined();
    expect(merged["2:255"].groupTombstones["del-grp"]).toBeDefined();

    // Repeated syncs remain strictly idempotent and retain tombstones.
    const mergedAgain = mergeLearnData(merged, staleDevice2);
    expect(mergedAgain["2:255"].parts.map((p) => p.id)).toEqual(["keep-part"]);
    expect(mergedAgain["2:255"].partGroups.map((g) => g.id)).toEqual(["keep-grp"]);
    expect(mergedAgain["2:255"].partTombstones["del-part"]).toBeDefined();
  });

  it("applies account-wide part tombstones to stale copies using the ayat-qualified key", () => {
    const stale = {
      "2:255": {
        updatedAt: "2026-12-19T00:00:00.000Z",
        parts: [{ id: "deleted-part", text: "ancienne partie", createdAt: "2026-12-01T00:00:00.000Z" }],
      },
    };
    const tombstones = {
      [TOMBSTONE_SCOPES.LEARN_PARTS]: {
        "2:255:deleted-part": createTombstone({
          id: "2:255:deleted-part",
          deletedBy: "device-a",
          version: 1,
          deletedAt: "2026-12-20T00:00:00.000Z",
        }),
      },
    };

    const merged = mergeLearnData(stale, stale, { tombstones });
    expect(merged["2:255"].parts).toEqual([]);

    const mergedAgain = mergeLearnData(merged, stale, { tombstones });
    expect(mergedAgain["2:255"].parts).toEqual([]);
  });

  it("handles edit-vs-delete conflicts deterministically (newer timestamp wins)", () => {
    const tombstone = createTombstone({
      id: "item-1",
      deletedBy: "dev-a",
      version: 2,
      deletedAt: "2026-12-20T10:00:00.000Z",
    });

    // Older edit loses to deletion.
    expect(isDeletedByTombstone({ id: "item-1", updatedAt: "2026-12-20T09:59:59.000Z", version: 5 }, tombstone)).toBe(true);
    // Undated legacy copy loses to deletion.
    expect(isDeletedByTombstone({ id: "item-1" }, tombstone)).toBe(true);
    // Equal timestamp: higher/equal tombstone version wins.
    expect(isDeletedByTombstone({ id: "item-1", updatedAt: "2026-12-20T10:00:00.000Z", version: 2 }, tombstone)).toBe(true);
    // Strictly newer explicit edit/re-creation wins.
    expect(isDeletedByTombstone({ id: "item-1", updatedAt: "2026-12-20T10:00:01.000Z", version: 1 }, tombstone)).toBe(false);
  });

  it("syncs deletion of collections and ayats inside collections across devices", () => {
    store.dispatch(collectionsActions.createCollectionWithAyat({
      name: "À supprimer",
      ayatEntry: { surahNum: 1, ayatNum: 1, text: "بِسْمِ اللَّهِ" },
    }));
    const colId = store.getState().collections.list[0].id;
    store.dispatch(collectionsActions.toggleAyatInCollection({
      collId: colId,
      ayatEntry: { surahNum: 1, ayatNum: 2, text: "الْحَمْدُ لِلَّهِ" },
    }));
    // Remove ayat 1:2 (creates inline + global tombstone).
    store.dispatch(collectionsActions.toggleAyatInCollection({
      collId: colId,
      ayatEntry: { surahNum: 1, ayatNum: 2, text: "الْحَمْدُ لِلَّهِ" },
    }));
    const staleRemoteCol = [{
      id: colId,
      name: "À supprimer",
      updatedAt: "2020-01-01T00:00:00.000Z",
      ayats: [
        { surahNum: 1, ayatNum: 1, updatedAt: "2020-01-01T00:00:00.000Z" },
        { surahNum: 1, ayatNum: 2, updatedAt: "2020-01-01T00:00:00.000Z" },
      ],
    }];

    const afterAyatDelete = mergeCollections(
      store.getState().collections.list,
      staleRemoteCol,
      { tombstones: readLocalTombstones() }
    );
    expect(afterAyatDelete[0].ayats.map((a) => `${a.surahNum}:${a.ayatNum}`)).toEqual(["1:1"]);

    // Now delete the whole collection.
    store.dispatch(collectionsActions.deleteCollection(colId));
    const afterColDelete = mergeCollections(
      store.getState().collections.list,
      staleRemoteCol,
      { tombstones: readLocalTombstones() }
    );
    expect(afterColDelete).toEqual([]);

    // Full PersistenceRepository restore on a second device respects cloud tombstones.
    const cloudTombstones = readLocalTombstones();
    localStorage.clear();
    const restored = PersistenceRepository.mergeCloudData(
      { [DATA_KEYS.COLLECTIONS]: staleRemoteCol },
      { tombstones: cloudTombstones }
    );
    expect(restored.collections).toEqual([]);
  });

  it("propagates tombstones for global preferences, revision mastery, and training plans", () => {
    const deleteAt = "2026-12-25T10:00:00.000Z";
    const prefTombstones = {
      [TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS]: {
        "g-old": createTombstone({ id: "g-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_WORD_RULES]: {
        "r-old": createTombstone({ id: "r-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_PHRASE_PATTERNS]: {
        "p-old": createTombstone({ id: "p-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_PART_TEMPLATES]: {
        "t-old": createTombstone({ id: "t-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.CONCORDANCE_LINKS]: {
        "link-old": createTombstone({ id: "link-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.SCHEDULED_REMINDERS]: {
        "rem-old": createTombstone({ id: "rem-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_WORD_COLORS]: {
        "الله": createTombstone({ id: "الله", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_WORD_STYLES]: {
        "الله": createTombstone({ id: "الله", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
      [TOMBSTONE_SCOPES.GLOBAL_WORD_TYPES]: {
        "wt-old": createTombstone({ id: "wt-old", deletedBy: "dev-1", version: 1, deletedAt: deleteAt }),
      },
    };

    const staleRemotePrefs = {
      [DATA_KEYS.OPTIONS]: {
        schemaVersion: 1,
        quran: {
          globalPartGroups: [
            { id: "g-old", name: "Old", updatedAt: "2026-12-01T00:00:00.000Z" },
            { id: "g-live", name: "Live", updatedAt: "2026-12-01T00:00:00.000Z" },
          ],
          globalWordRules: [{ id: "r-old", updatedAt: "2026-12-01T00:00:00.000Z" }],
          globalWordTypes: [
            { id: "wt-old", name: "OldType", color: "#5bc8f5", words: ["رب"], updatedAt: "2026-12-01T00:00:00.000Z" },
            { id: "wt-live", name: "Verbe", color: "#6fcf9a", words: ["قال"], updatedAt: "2026-12-01T00:00:00.000Z" },
          ],
          globalPhrasePatterns: [{ id: "p-old", updatedAt: "2026-12-01T00:00:00.000Z" }],
          globalPartTemplates: [{ id: "t-old", updatedAt: "2026-12-01T00:00:00.000Z" }],
          concordanceLinks: [{ key: "link-old", updatedAt: "2026-12-01T00:00:00.000Z" }],
          scheduledReminders: [{ id: "rem-old", updatedAt: "2026-12-01T00:00:00.000Z" }],
          globalWordColors: { "الله": "#ff0000", "الرحمن": "#00ff00" },
          globalWordStyles: { "الله": { color: "#ff0000", updatedAt: "2026-12-01T00:00:00.000Z" } },
        },
      },
    };

    const mergedPrefs = mergePreferencesDomain({}, staleRemotePrefs, { tombstones: prefTombstones });
    const q = mergedPrefs[DATA_KEYS.OPTIONS].quran;
    expect(q.globalPartGroups.map((g) => g.id)).toEqual(["g-live"]);
    expect(q.globalWordRules).toEqual([]);
    expect(q.globalWordTypes.map((t) => t.id)).toEqual(["wt-live"]);
    expect(q.globalPhrasePatterns).toEqual([]);
    expect(q.globalPartTemplates).toEqual([]);
    expect(q.concordanceLinks).toEqual([]);
    expect(q.scheduledReminders).toEqual([]);
    expect(q.globalWordColors).toEqual({ "الرحمن": "#00ff00" });
    expect(q.globalWordStyles).toEqual({});

    // Revision reset tombstone beats stale remote mastery.
    store.dispatch(revisionActions.submitQuestionAnswer({ surahNum: 1, ayatNum: 1, isCorrect: true }));
    store.dispatch(revisionActions.resetSurahMastery(1));
    const mergedRev = mergeRevisionMasteryV2(
      {},
      { "1:1": { correct: 1, total: 1, updatedAt: "2020-01-01T00:00:00.000Z" }, "2:1": { correct: 2, total: 2, updatedAt: "2020-01-01T00:00:00.000Z" } },
      { tombstones: readLocalTombstones() }
    );
    expect(mergedRev["1:1"]).toBeUndefined();
    expect(mergedRev["2:1"]).toBeDefined();

    // Training plan deletion tombstone survives merge and assembleLegacyCompatibleData.
    createMemorizationPlan({ id: "plan-del", surahNum: 1, startAyat: 1, endAyat: 3, at: "2026-12-01T00:00:00.000Z" });
    deleteMemorizationPlan("plan-del", { deletedBy: "dev-1", deletedAt: "2026-12-26T00:00:00.000Z" });
    const staleTraining = {
      version: 2,
      plans: {
        "plan-del": {
          id: "plan-del",
          title: "Stale Plan",
          surahNum: 1,
          startAyat: 1,
          endAyat: 3,
          dailyTarget: 3,
          profile: "standard",
          status: "active",
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      },
      attempts: {},
      schedules: {},
      ayatReviews: {},
      reviewHistory: [],
    };
    const mergedTraining = mergeTrainingStates(readTrainingState(), staleTraining);
    expect(mergedTraining.plans["plan-del"]).toBeUndefined();
    expect(mergedTraining.planTombstones["plan-del"]).toBeDefined();

    // Domain conflict resolution preserves tombstones across envelopes.
    const conflict = resolveDomainConflict(
      "preferences",
      { data: {}, tombstones: prefTombstones, version: 2, updatedAt: deleteAt },
      { data: staleRemotePrefs, tombstones: {}, version: 1, updatedAt: "2026-12-01T00:00:00.000Z" },
      { localPending: true }
    );
    expect(conflict.data[DATA_KEYS.OPTIONS].quran.globalPartGroups.map((g) => g.id)).toEqual(["g-live"]);
    expect(conflict.tombstones[TOMBSTONE_SCOPES.GLOBAL_PART_GROUPS]["g-old"]).toBeDefined();

    // Assembly collects tombstones across separate domain docs.
    const assembled = assembleLegacyCompatibleData({
      rootData: {},
      domainDocs: {
        preferences: { version: 2, data: staleRemotePrefs, tombstones: prefTombstones },
      },
    });
    expect(assembled.assembled[DATA_KEYS.OPTIONS].quran.globalPartGroups.map((g) => g.id)).toEqual(["g-live"]);
  });

  it("retains tombstones until BOTH retention window and activeDeviceAckAt have passed", () => {
    const oldDeletedAt = "2026-01-01T00:00:00.000Z";
    const tsMap = {
      a: createTombstone({ id: "a", deletedBy: "dev-1", version: 1, deletedAt: oldDeletedAt }),
    };
    const now = new Date("2026-12-28T00:00:00.000Z").getTime();

    // Without activeDeviceAckAt: NEVER prune!
    expect(pruneSafeTombstones(tsMap, { now, activeDeviceAckAt: null }).a).toBeDefined();
    // With stale activeDeviceAckAt older than deletedAt: NEVER prune!
    expect(pruneSafeTombstones(tsMap, { now, activeDeviceAckAt: "2025-12-01T00:00:00.000Z" }).a).toBeDefined();
    // With recent deletion (within retention window): NEVER prune!
    const recentTs = {
      b: createTombstone({ id: "b", deletedBy: "dev-1", version: 1, deletedAt: "2026-12-20T00:00:00.000Z" }),
    };
    expect(pruneSafeTombstones(recentTs, { now, activeDeviceAckAt: "2026-12-27T00:00:00.000Z" }).b).toBeDefined();
    // Old AND acknowledged: safe to prune.
    expect(pruneSafeTombstones(tsMap, { now, activeDeviceAckAt: "2026-12-01T00:00:00.000Z" }).a).toBeUndefined();
  });

  it("bumps tombstone versions cleanly on repeated local deletions", () => {
    const t1 = recordLocalTombstone(TOMBSTONE_SCOPES.COLLECTIONS, "c1", { deletedBy: "dev-1", deletedAt: "2026-12-20T00:00:00.000Z" });
    const t2 = recordLocalTombstone(TOMBSTONE_SCOPES.COLLECTIONS, "c1", { deletedBy: "dev-1", deletedAt: "2026-12-20T00:00:00.000Z" });
    expect(t2.version).toBe(t1.version + 1);
    expect(t2.deletedAt > t1.deletedAt).toBe(true);
    expect(mergeTombstones({ c1: t1 }, { c1: t2 }).c1.version).toBe(t2.version);
  });
});
