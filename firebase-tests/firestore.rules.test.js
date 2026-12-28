import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";

const PROJECT_ID = "demo-quranai-test";
let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: "127.0.0.1",
      port: 8080,
      rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Firestore security rules — user data isolation & v2 domain hardening", () => {
  it("allows an authenticated user to create, read and update only their own profile", async () => {
    const aliceDb = testEnv.authenticatedContext("alice").firestore();
    const bobDb = testEnv.authenticatedContext("bob").firestore();
    const aliceProfile = doc(aliceDb, "users", "alice");

    await assertSucceeds(setDoc(aliceProfile, { displayName: "Alice", theme: "dark" }));
    await assertSucceeds(getDoc(aliceProfile));
    await assertSucceeds(updateDoc(aliceProfile, { theme: "light" }));
    await assertFails(getDoc(doc(bobDb, "users", "alice")));
  });

  it("does not allow deleting or listing root user profiles", async () => {
    const aliceDb = testEnv.authenticatedContext("alice").firestore();
    await assertSucceeds(setDoc(doc(aliceDb, "users", "alice"), { displayName: "Alice" }));
    await assertFails(deleteDoc(doc(aliceDb, "users", "alice")));
    await assertFails(getDocs(collection(aliceDb, "users")));
  });

  it("allows recording metadata only when uid matches path and stays immutable on update", async () => {
    const aliceDb = testEnv.authenticatedContext("alice").firestore();
    const bobDb = testEnv.authenticatedContext("bob").firestore();
    const recording = doc(aliceDb, "users", "alice", "recordings", "rec-1");

    await assertSucceeds(setDoc(recording, {
      uid: "alice",
      id: "rec-1",
      ayatKey: "2:255",
      mimeType: "audio/webm",
    }));
    await assertSucceeds(updateDoc(recording, { durationMs: 1200 }));
    // Cannot reassign recording ownership on update.
    await assertFails(updateDoc(recording, { uid: "bob" }));
    // Cannot spoof uid on create.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "recordings", "spoofed"),
      { uid: "bob", id: "spoofed" }
    ));
    await assertFails(getDoc(doc(bobDb, "users", "alice", "recordings", "rec-1")));
  });

  it("accepts valid v2 domains, per-surah learning shards, part shards, and tombstones", async () => {
    const aliceDb = testEnv.authenticatedContext("alice").firestore();
    const bobDb = testEnv.authenticatedContext("bob").firestore();
    const alicePrefs = doc(aliceDb, "users", "alice", "domains", "preferences");

    await assertSucceeds(setDoc(alicePrefs, {
      ownerUid: "alice",
      schemaVersion: 2,
      domain: "preferences",
      version: 1,
      data: { ui: { ayatFontSize: 28 } },
    }));
    await assertSucceeds(getDoc(alicePrefs));
    await assertSucceeds(updateDoc(alicePrefs, { version: 2 }));

    // Per-surah learning shard & _p_001 training shard with tombstones.
    await assertSucceeds(setDoc(
      doc(aliceDb, "users", "alice", "domains", "learning_s_002"),
      {
        ownerUid: "alice",
        schemaVersion: 2,
        domain: "learning",
        shardId: "learning_s_002",
        version: 1,
        updatedAt: "2026-12-28T00:00:00.000Z",
        deviceId: "dev-1",
        itemCount: 1,
        hash: "abcd1234",
        data: { "2:255": { learned: true } },
        tombstones: {
          learnParts: {
            "part-1": { id: "part-1", deletedAt: "2026-12-28T00:00:00.000Z", deletedBy: "dev-1", version: 1 },
          },
        },
      }
    ));
    await assertSucceeds(setDoc(
      doc(aliceDb, "users", "alice", "domains", "training_p_001"),
      {
        ownerUid: "alice",
        schemaVersion: 2,
        domain: "training",
        shardId: "training_p_001",
        shardIndex: 0,
        shardCount: 2,
        version: 1,
        data: { version: 2, format: "compact-v1", attempts: {}, schedules: {}, ayatReviews: {}, reviewHistory: [], plans: {} },
      }
    ));

    // Cross-user read & client delete must fail.
    await assertFails(getDoc(doc(bobDb, "users", "alice", "domains", "preferences")));
    await assertFails(deleteDoc(alicePrefs));
  });

  it("rejects invalid domain IDs, unexpected fields, ownerUid spoofing/mutation, and wrong types", async () => {
    const aliceDb = testEnv.authenticatedContext("alice").firestore();

    // Disallowed domainId.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "arbitrary_doc"),
      { ownerUid: "alice", schemaVersion: 2, domain: "goals", version: 1, data: {} }
    ));

    // Invalid surah number > 114.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "learning_s_999"),
      { ownerUid: "alice", schemaVersion: 2, domain: "learning", version: 1, data: {} }
    ));

    // Spoofed ownerUid on create.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "goals"),
      { ownerUid: "bob", schemaVersion: 2, domain: "goals", version: 1, data: {} }
    ));

    // Unexpected field rejected by hasOnly.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "activity"),
      { ownerUid: "alice", schemaVersion: 2, domain: "activity", version: 1, data: {}, extraEvilField: true }
    ));

    // Wrong field type rejected.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "revision"),
      { ownerUid: "alice", schemaVersion: 2, domain: "revision", version: "not-an-int", data: {} }
    ));

    // Invalid tombstones type rejected.
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "collections"),
      { ownerUid: "alice", schemaVersion: 2, domain: "collections", version: 1, data: [], tombstones: "bad" }
    ));

    // Immutable ownerUid on update.
    const validRef = doc(aliceDb, "users", "alice", "domains", "goals");
    await assertSucceeds(setDoc(validRef, {
      ownerUid: "alice",
      schemaVersion: 2,
      domain: "goals",
      version: 1,
      data: { quran_goal_dailyAyats: 5 },
    }));
    await assertFails(updateDoc(validRef, { ownerUid: "bob", version: 2 }));
  });
});
