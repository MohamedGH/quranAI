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

describe("Firestore security rules — user data isolation", () => {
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

  it("allows recording metadata only when the authenticated uid owns the path and payload", async () => {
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
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "recordings", "spoofed"),
      { uid: "bob", id: "spoofed" }
    ));
    await assertFails(getDoc(doc(bobDb, "users", "alice", "recordings", "rec-1")));
  });

  it("isolates v2 sync domain documents per owner and forbids client deletion or ownerUid spoofing", async () => {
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
    await assertFails(getDoc(doc(bobDb, "users", "alice", "domains", "preferences")));
    await assertFails(setDoc(
      doc(aliceDb, "users", "alice", "domains", "spoofed"),
      { ownerUid: "bob", schemaVersion: 2, domain: "goals" }
    ));
    await assertFails(deleteDoc(alicePrefs));
  });
});
