// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  activateAccountStorageScope,
  deactivateAccountStorageScope,
  getActiveStorageUid,
  getLegacyMigrationState,
  getArchivedLegacyData,
  assertStorageOwnerMatches,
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
