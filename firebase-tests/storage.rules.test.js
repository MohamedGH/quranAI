import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  connectStorageEmulator,
  deleteObject,
  getBytes,
  getStorage,
  ref,
  uploadBytes,
} from "firebase/storage";

const PROJECT_ID = "demo-quranai-test";
const PASSWORD = "QuranAI-Storage-Emulator-2026!";
let app;
let auth;
let storage;
let alice;
let bob;

const audioBlob = (text = "voice recording") =>
  new Blob([text], { type: "audio/webm" });

const expectStorageDenied = async (operation) => {
  await expect(operation).rejects.toMatchObject({ code: "storage/unauthorized" });
};

beforeAll(async () => {
  app = initializeApp({
    apiKey: "demo-api-key",
    authDomain: `${PROJECT_ID}.firebaseapp.com`,
    projectId: PROJECT_ID,
    storageBucket: `${PROJECT_ID}.appspot.com`,
    appId: "1:123456789:web:storage-rules",
  }, `storage-rules-${Date.now()}`);

  auth = getAuth(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  storage = getStorage(app);
  connectStorageEmulator(storage, "127.0.0.1", 9199);

  const aliceCredential = await createUserWithEmailAndPassword(
    auth,
    `alice-${Date.now()}@example.test`,
    PASSWORD
  );
  alice = { email: aliceCredential.user.email, uid: aliceCredential.user.uid };
  await signOut(auth);

  const bobCredential = await createUserWithEmailAndPassword(
    auth,
    `bob-${Date.now()}@example.test`,
    PASSWORD
  );
  bob = { email: bobCredential.user.email, uid: bobCredential.user.uid };
  await signOut(auth);
});

afterAll(async () => {
  if (auth?.currentUser) await signOut(auth);
  if (app) await deleteApp(app);
});

describe("Storage security rules — private voice recordings", () => {
  it("allows the owner to upload, read and delete an audio recording", async () => {
    await signInWithEmailAndPassword(auth, alice.email, PASSWORD);
    const fileRef = ref(storage, `users/${alice.uid}/recordings/voice-owner.webm`);

    await expect(uploadBytes(fileRef, audioBlob(), { contentType: "audio/webm" })).resolves.toBeTruthy();
    const bytes = await getBytes(fileRef);
    expect(new TextDecoder().decode(bytes)).toBe("voice recording");
    await expect(deleteObject(fileRef)).resolves.toBeUndefined();
    await signOut(auth);
  });

  it("rejects cross-user access, unauthenticated uploads and non-audio content", async () => {
    await signInWithEmailAndPassword(auth, alice.email, PASSWORD);
    const privateFile = ref(storage, `users/${alice.uid}/recordings/private.webm`);
    await uploadBytes(privateFile, audioBlob("private"), { contentType: "audio/webm" });
    await signOut(auth);

    await signInWithEmailAndPassword(auth, bob.email, PASSWORD);
    await expectStorageDenied(getBytes(privateFile));
    await expectStorageDenied(uploadBytes(
      ref(storage, `users/${alice.uid}/recordings/intrusion.webm`),
      audioBlob("intrusion"),
      { contentType: "audio/webm" }
    ));
    await signOut(auth);

    await expectStorageDenied(uploadBytes(
      ref(storage, `users/${alice.uid}/recordings/anonymous.webm`),
      audioBlob("anonymous"),
      { contentType: "audio/webm" }
    ));

    await signInWithEmailAndPassword(auth, alice.email, PASSWORD);
    await expectStorageDenied(uploadBytes(
      ref(storage, `users/${alice.uid}/recordings/not-audio.png`),
      new Blob(["not audio"], { type: "image/png" }),
      { contentType: "image/png" }
    ));
    await deleteObject(privateFile);
    await signOut(auth);
  });
});
