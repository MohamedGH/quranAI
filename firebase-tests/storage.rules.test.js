import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const PROJECT_ID = "demo-quranai-test";
let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      host: "127.0.0.1",
      port: 9199,
      rules: readFileSync(new URL("../storage.rules", import.meta.url), "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Storage security rules — private voice recordings", () => {
  it("allows the owner to upload, read and delete an audio recording", async () => {
    const storage = testEnv.authenticatedContext("alice").storage();
    const fileRef = ref(storage, "users/alice/recordings/voice-owner.webm");

    await assertSucceeds(uploadBytes(
      fileRef,
      new Blob(["voice recording"], { type: "audio/webm" }),
      { contentType: "audio/webm" }
    ));
    const bytes = await assertSucceeds(getBytes(fileRef));
    expect(new TextDecoder().decode(bytes)).toBe("voice recording");
    await assertSucceeds(deleteObject(fileRef));
  });

  it("rejects cross-user access, unauthenticated uploads and non-audio content", async () => {
    const aliceStorage = testEnv.authenticatedContext("alice").storage();
    const bobStorage = testEnv.authenticatedContext("bob").storage();
    const ownerFile = ref(aliceStorage, "users/alice/recordings/private.webm");
    const wrongOwnerPath = ref(aliceStorage, "users/bob/recordings/intrusion.webm");
    const anonymousFile = ref(testEnv.unauthenticatedContext().storage(), "users/alice/recordings/anonymous.webm");
    const imageFile = ref(aliceStorage, "users/alice/recordings/not-audio.png");

    await assertSucceeds(uploadBytes(
      ownerFile,
      new Blob(["private"], { type: "audio/webm" }),
      { contentType: "audio/webm" }
    ));
    await assertFails(getBytes(ref(bobStorage, "users/alice/recordings/private.webm")));
    await assertFails(uploadBytes(
      wrongOwnerPath,
      new Blob(["intrusion"], { type: "audio/webm" }),
      { contentType: "audio/webm" }
    ));
    await assertFails(uploadBytes(
      anonymousFile,
      new Blob(["anonymous"], { type: "audio/webm" }),
      { contentType: "audio/webm" }
    ));
    await assertFails(uploadBytes(
      imageFile,
      new Blob(["not audio"], { type: "image/png" }),
      { contentType: "image/png" }
    ));
    await assertFails(getBytes(ref(bobStorage, "users/alice/recordings/private.webm")));
  });
});
