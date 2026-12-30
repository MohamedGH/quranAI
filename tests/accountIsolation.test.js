// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  activateAccountStorageScope,
  deactivateAccountStorageScope,
  getActiveStorageUid,
  getLegacyMigrationState,
  getArchivedLegacyData,
  getNamespacedKey,
  getNamespacedUserItem,
  assertStorageOwnerMatches,
  LEGACY_ARCHIVE_KEY,
} from "../src/utils/accountStorageIsolation.js";
import {
  activateTrainingStorageScope,
  deactivateTrainingStorageScope,
  createMemorizationPlan,
  readTrainingState,
  TRAINING_STORAGE_KEY,
} from "../src/utils/trainingEngine.js";
import { DATA_KEYS } from "../src/utils/syncUtils.js";
import { enqueueSyncOperation, readSyncQueue } from "../src/utils/syncQueue.js";
import { store, learnActions, collectionsActions, rehydrateAccountState } from "../src/store.js";

describe("account isolation — per-UID local storage and one-time legacy migration", () => {
  beforeEach(() => {
    deactivateTrainingStorageScope("user-a");
    deactivateTrainingStorageScope("user-b");
    localStorage.clear();
    store.dispatch(rehydrateAccountState());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("isolates user A's local data, Redux state, training cache, and sync queue from user B", () => {
    // 1. User A signs in and creates private data.
    activateAccountStorageScope("user-a");
    activateTrainingStorageScope("user-a");
    expect(getActiveStorageUid()).toBe("user-a");
    expect(assertStorageOwnerMatches("user-a")).toBe(true);
    expect(assertStorageOwnerMatches("user-b")).toBe(false);

    store.dispatch(learnActions.setLearnEntry({
      key: "2:255",
      value: { learned: true, parts: [{ id: "part-a", text: "الله لا إله إلا هو" }] },
    }));
    store.dispatch(collectionsActions.createCollection("Collection Privée de A"));
    createMemorizationPlan({
      id: "plan-a",
      surahNum: 2,
      startAyat: 1,
      endAyat: 5,
      at: "2026-12-01T00:00:00.000Z",
    });
    enqueueSyncOperation("user-a", {
      domain: "learning",
      payloadHash: "hash-a",
      reason: "user-a-edit",
    });

    // 2. User A signs out.
    deactivateAccountStorageScope("user-a");
    deactivateTrainingStorageScope("user-a");
    store.dispatch(rehydrateAccountState());

    expect(getActiveStorageUid()).toBeNull();
    expect(localStorage.getItem(DATA_KEYS.LEARN)).toBeNull();
    expect(localStorage.getItem(DATA_KEYS.COLLECTIONS)).toBeNull();
    expect(store.getState().learn.data).toEqual({});
    expect(store.getState().collections.list).toEqual([]);

    // 3. User B signs in — MUST receive NOTHING from A.
    activateAccountStorageScope("user-b");
    activateTrainingStorageScope("user-b");
    store.dispatch(rehydrateAccountState());

    expect(getActiveStorageUid()).toBe("user-b");
    expect(store.getState().learn.data).toEqual({});
    expect(store.getState().collections.list).toEqual([]);
    expect(readTrainingState().plans["plan-a"]).toBeUndefined();
    expect(readSyncQueue("user-b")).toEqual([]);
    expect(readSyncQueue("user-a")).toHaveLength(1);

    // 4. User B creates its own data and signs out.
    store.dispatch(collectionsActions.createCollection("Collection de B"));
    deactivateAccountStorageScope("user-b");
    deactivateTrainingStorageScope("user-b");

    // 5. User A signs back in — A's data is completely intact and has nothing from B.
    activateAccountStorageScope("user-a");
    activateTrainingStorageScope("user-a");
    store.dispatch(rehydrateAccountState());

    expect(store.getState().learn.data["2:255"]?.learned).toBe(true);
    expect(store.getState().collections.list.map((c) => c.name)).toEqual(["Collection Privée de A"]);
    expect(readTrainingState().plans["plan-a"]).toBeDefined();
  });

  it("migrates verified legacy anonymous data AT MOST ONCE and never re-imports it into another account", () => {
    localStorage.setItem(DATA_KEYS.LEARN, JSON.stringify({
      "1:1": { learned: true, readCount: 3 },
    }));
    localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify({
      version: 2,
      plans: {
        legacy: {
          id: "legacy",
          title: "Plan Legacy",
          surahNum: 1,
          startAyat: 1,
          endAyat: 7,
          dailyTarget: 5,
          profile: "standard",
          status: "active",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      },
      attempts: {},
      schedules: {},
      ayatReviews: {},
      reviewHistory: [],
    }));

    // First account with verified legacy ownership receives the data once.
    const first = activateAccountStorageScope("user-a", {
      allowLegacyMigration: true,
      legacyVerified: true,
    });
    const firstTraining = activateTrainingStorageScope("user-a");
    store.dispatch(rehydrateAccountState());

    expect(first.migratedLegacy).toBe(true);
    expect(store.getState().learn.data["1:1"]?.learned).toBe(true);
    expect(firstTraining.plans.legacy).toBeDefined();
    expect(getLegacyMigrationState().completed).toBe(true);
    expect(getLegacyMigrationState().migratedToUid).toBe("user-a");
    expect(getArchivedLegacyData()).not.toBeNull();

    // Sign out A, then sign in B even if legacy flags were passed again.
    deactivateAccountStorageScope("user-a");
    deactivateTrainingStorageScope("user-a");

    const second = activateAccountStorageScope("user-b", {
      allowLegacyMigration: true,
      legacyVerified: true,
    });
    const secondTraining = activateTrainingStorageScope("user-b");
    store.dispatch(rehydrateAccountState());

    expect(second.migratedLegacy).toBe(false);
    expect(store.getState().learn.data).toEqual({});
    expect(secondTraining.plans.legacy).toBeUndefined();
  });

  it("archives and isolates unverified unowned legacy data instead of leaking it into user B", () => {
    localStorage.setItem(DATA_KEYS.LEARN, JSON.stringify({
      "36:1": { learned: true },
    }));

    const res = activateAccountStorageScope("user-b", {
      allowLegacyMigration: false,
      legacyVerified: false,
    });
    store.dispatch(rehydrateAccountState());

    expect(res.migratedLegacy).toBe(false);
    expect(res.archivedLegacy).toBe(true);
    expect(store.getState().learn.data).toEqual({});
    expect(getArchivedLegacyData()?.entries?.[DATA_KEYS.LEARN]).toContain("36:1");
  });

  function installQuotaCap(maxChars) {
    const proto = Object.getPrototypeOf(window.localStorage);
    const originalSetItem = proto.setItem;
    const totalStoredChars = () => {
      let total = 0;
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (!k) continue;
        total += k.length + (window.localStorage.getItem(k)?.length || 0);
      }
      return total;
    };
    return vi.spyOn(proto, "setItem").mockImplementation(function (key, value) {
      const k = String(key);
      const v = String(value);
      const prevLen = this.getItem(k)?.length ?? null;
      const delta = prevLen === null ? k.length + v.length : v.length - prevLen;
      if (totalStoredChars() + delta > maxChars) {
        const err = new Error(`Setting the value of '${k}' exceeded the quota.`);
        err.name = "QuotaExceededError";
        throw err;
      }
      return originalSetItem.call(this, k, v);
    });
  }

  it("migrates large verified legacy quran_learnData without throwing QuotaExceededError or duplicating data", () => {
    // Build a large learn dataset (~95 KB) and enforce a tight ~125 KB quota cap so
    // creating an extra in-storage duplicate would immediately throw QuotaExceededError.
    const largeLearn = {};
    for (let i = 1; i <= 320; i += 1) {
      largeLearn[`2:${i}`] = {
        learned: true,
        parts: [{ id: `p-${i}`, text: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ".repeat(4) }],
      };
    }
    const serializedLearn = JSON.stringify(largeLearn);
    localStorage.setItem(DATA_KEYS.LEARN, serializedLearn);
    // Simulate a leftover incomplete archive from a previously failed migration attempt.
    localStorage.setItem(
      LEGACY_ARCHIVE_KEY,
      JSON.stringify({ archivedAt: "2026-01-01T00:00:00.000Z", reason: "migrated-to:user-a", entries: { [DATA_KEYS.COLLECTIONS]: "[]" } })
    );
    localStorage.setItem(DATA_KEYS.COLLECTIONS, JSON.stringify([{ id: "col-1", name: "Sourates" }]));

    const quotaCap = serializedLearn.length + 30_000;
    installQuotaCap(quotaCap);

    let migrationResult;
    expect(() => {
      migrationResult = activateAccountStorageScope("user-a", {
        allowLegacyMigration: true,
        legacyVerified: true,
      });
      store.dispatch(rehydrateAccountState());
    }).not.toThrow();

    expect(migrationResult?.migratedLegacy).toBe(true);
    expect(getActiveStorageUid()).toBe("user-a");
    expect(getLegacyMigrationState().completed).toBe(true);
    expect(Object.keys(store.getState().learn.data)).toHaveLength(320);
    expect(store.getState().collections.list.map((c) => c.name)).toEqual(["Sourates"]);
    // Live session moves instead of keeping a second multi-KB copy under the namespace key.
    expect(localStorage.getItem(getNamespacedKey("user-a", DATA_KEYS.LEARN))).toBeNull();
    expect(getNamespacedUserItem("user-a", DATA_KEYS.LEARN)?.["2:255"]?.learned).toBe(true);
  });

  it("moves large user data cleanly during sign-out and account switching under a 1.3x single-copy quota", () => {
    const largeLearn = {};
    for (let i = 1; i <= 300; i += 1) {
      largeLearn[`3:${i}`] = {
        learned: true,
        note: "x".repeat(260),
      };
    }
    const serializedLearn = JSON.stringify(largeLearn);
    const quotaCap = Math.round(serializedLearn.length * 1.3);

    activateAccountStorageScope("user-a");
    localStorage.setItem(DATA_KEYS.LEARN, serializedLearn);
    store.dispatch(rehydrateAccountState());

    installQuotaCap(quotaCap);

    expect(() => {
      // Sign out user A -> must move to A's namespace without 2x duplication.
      deactivateAccountStorageScope("user-a");
      store.dispatch(rehydrateAccountState());
      expect(localStorage.getItem(DATA_KEYS.LEARN)).toBeNull();
      expect(localStorage.getItem(getNamespacedKey("user-a", DATA_KEYS.LEARN))).not.toBeNull();

      // Sign in user B -> empty working state, A remains isolated.
      activateAccountStorageScope("user-b");
      store.dispatch(rehydrateAccountState());
      expect(store.getState().learn.data).toEqual({});

      // Switch directly back to user A -> moves from namespace back to working key.
      activateAccountStorageScope("user-a");
      store.dispatch(rehydrateAccountState());
    }).not.toThrow();

    expect(getActiveStorageUid()).toBe("user-a");
    expect(Object.keys(store.getState().learn.data)).toHaveLength(300);
    expect(localStorage.getItem(getNamespacedKey("user-a", DATA_KEYS.LEARN))).toBeNull();
  });
});


describe("App authentication lifecycle — account storage integration", () => {
  it("activates the authenticated UID before Redux hydration and deactivates it on explicit sign-out", () => {
    const appSource = readFileSync(resolve(process.cwd(), "src/App.jsx"), "utf8");
    const authenticatedHandler = appSource.slice(
      appSource.indexOf("onAuthenticated:"),
      appSource.indexOf("onSignedOut:")
    );
    expect(authenticatedHandler).toContain("activateAccountStorageScope(firebaseUser?.uid");
    expect(authenticatedHandler).toContain("store.dispatch(rehydrateAccountState())");
    expect(authenticatedHandler.indexOf("activateAccountStorageScope")).toBeLessThan(
      authenticatedHandler.indexOf("store.dispatch(rehydrateAccountState())")
    );

    const signOutHandler = appSource.slice(
      appSource.indexOf("const handleSignOut"),
      appSource.indexOf("if (!authReady")
    );
    expect(signOutHandler).toContain("deactivateAccountStorageScope(previousUid)");
    expect(signOutHandler).toContain("store.dispatch(rehydrateAccountState())");
    expect(signOutHandler.indexOf("deactivateAccountStorageScope")).toBeLessThan(
      signOutHandler.indexOf("store.dispatch(rehydrateAccountState())")
    );

    const signedOutHandler = appSource.slice(
      appSource.indexOf("onSignedOut:"),
      appSource.indexOf("onRedirectError:")
    );
    expect(signedOutHandler).toContain("if (confirmed)");
    expect(signedOutHandler).toContain("getActiveStorageUid()");
    expect(signedOutHandler).toContain("deactivateAccountStorageScope(activeUid)");
    expect(signedOutHandler.indexOf("deactivateAccountStorageScope")).toBeLessThan(
      signedOutHandler.indexOf("restoreNonFirebaseSession")
    );

    const guestLoginHandler = appSource.slice(
      appSource.indexOf("const handleLoggedIn"),
      appSource.indexOf("const handleSignOut")
    );
    expect(guestLoginHandler).toContain("Guest/demo sessions must never inherit");
    expect(guestLoginHandler).toContain("deactivateAccountStorageScope(activeUid)");
  });
});
