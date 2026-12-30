// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { indexedDB } from "fake-indexeddb";

const firebaseHarness = vi.hoisted(() => ({
  auth: { currentUser: { uid: "integration-user" } },
  firestoreDocs: new Map(),
  storageUploads: [],
  storageDeletes: [],
}));

vi.mock("../src/firebase.js", () => ({
  firebaseAuth: firebaseHarness.auth,
  firebaseDb: { id: "integration-firestore" },
  firebaseStorage: { id: "integration-storage" },
  isFirebaseConfigured: true,
}));

vi.mock("firebase/storage", () => ({
  ref: vi.fn((_storage, path) => ({ path })),
  uploadBytes: vi.fn(async (storageRef, blob, metadata) => {
    firebaseHarness.storageUploads.push({ path: storageRef.path, blob, metadata });
    return { ref: storageRef };
  }),
  getDownloadURL: vi.fn(async (storageRef) =>
    `https://storage.example.test/${encodeURIComponent(storageRef.path)}`
  ),
  deleteObject: vi.fn(async (storageRef) => {
    firebaseHarness.storageDeletes.push(storageRef.path);
  }),
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn((_db, ...segments) => ({ path: segments.join("/") })),
  doc: vi.fn((_db, ...segments) => ({ path: segments.join("/") })),
  setDoc: vi.fn(async (reference, data) => {
    firebaseHarness.firestoreDocs.set(reference.path, data);
  }),
  getDocs: vi.fn(async (queryRef) => ({
    docs: [...firebaseHarness.firestoreDocs.entries()]
      .filter(([path]) => path.startsWith(`${queryRef.path}/`))
      .map(([path, data]) => ({
        id: path.split("/").at(-1),
        data: () => data,
      })),
  })),
  deleteDoc: vi.fn(async (reference) => {
    firebaseHarness.firestoreDocs.delete(reference.path);
  }),
  query: vi.fn((source) => source),
  orderBy: vi.fn(() => ({ field: "timestamp", direction: "desc" })),
}));

import {
  deleteRecording,
  getAllRecordings,
  loadRecordings,
  saveRecording,
} from "../src/utils/recordingsDb.js";
import {
  deleteRecordingFromCloud,
  fetchCloudRecordingsMeta,
  restoreMissingCloudRecordings,
  uploadRecordingToCloud,
} from "../src/utils/recordingsCloudSync.js";

const RECORDING_ID = "recording-cloud-roundtrip-integration";

beforeAll(() => {
  globalThis.indexedDB = indexedDB;
});

beforeEach(() => {
  firebaseHarness.auth.currentUser = { uid: "integration-user" };
  firebaseHarness.firestoreDocs.clear();
  firebaseHarness.storageUploads.length = 0;
  firebaseHarness.storageDeletes.length = 0;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("integration — local voice recordings and Firebase cloud sync", () => {
  it("uploads a local recording, fetches its cloud metadata, restores it to IndexedDB and deletes its cloud copy", async () => {
    await deleteRecording(RECORDING_ID);

    const localRecording = await saveRecording({
      id: RECORDING_ID,
      ayatKey: "2:255",
      text: "آية الاختبار",
      date: "2026-12-18T10:00:00.000Z",
      durationMs: 1_800,
      mimeType: "audio/webm",
      blob: new Blob(["original recitation"], { type: "audio/webm" }),
    });

    const upload = await uploadRecordingToCloud(localRecording);

    expect(upload.ok).toBe(true);
    expect(upload.storagePath).toBe(
      `users/integration-user/recordings/${RECORDING_ID}.webm`
    );
    expect(firebaseHarness.storageUploads).toHaveLength(1);
    expect(firebaseHarness.storageUploads[0].metadata.contentType).toBe("audio/webm");

    const localAfterUpload = (await loadRecordings("2:255")).find(
      (recording) => recording.id === RECORDING_ID
    );
    expect(localAfterUpload).toMatchObject({
      cloudUrl: upload.cloudUrl,
      storagePath: upload.storagePath,
      cloudUid: "integration-user",
    });

    const cloudMetadata = await fetchCloudRecordingsMeta();
    expect(cloudMetadata.ok).toBe(true);
    expect(cloudMetadata.items).toHaveLength(1);
    expect(cloudMetadata.items[0]).toMatchObject({
      id: RECORDING_ID,
      uid: "integration-user",
      ayatKey: "2:255",
      cloudUrl: upload.cloudUrl,
      storagePath: upload.storagePath,
    });

    // Simulate a first login on another device: the remote metadata exists,
    // but this device has no local copy of the recording.
    await deleteRecording(RECORDING_ID);
    const downloadedBlob = new Blob(["restored recitation"], { type: "audio/webm" });
    const fetchMock = vi.fn(async (url) => {
      expect(url).toBe(upload.cloudUrl);
      return { ok: true, blob: async () => downloadedBlob };
    });
    vi.stubGlobal("fetch", fetchMock);

    const restore = await restoreMissingCloudRecordings();

    expect(restore).toMatchObject({
      ok: true,
      cancelled: false,
      remoteCount: 1,
      downloadedCount: 1,
      skippedCount: 0,
      failedCount: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const restoredLocal = (await loadRecordings("2:255")).find(
      (recording) => recording.id === RECORDING_ID
    );
    expect(restoredLocal.blob.size).toBe(downloadedBlob.size);
    expect(restoredLocal).toMatchObject({
      id: RECORDING_ID,
      cloudUrl: upload.cloudUrl,
      mimeType: "audio/webm",
    });

    // A second restore must recognize the local copy and not download again.
    const secondRestore = await restoreMissingCloudRecordings();
    expect(secondRestore).toMatchObject({
      ok: true,
      remoteCount: 1,
      downloadedCount: 0,
      skippedCount: 1,
      failedCount: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const deleted = await deleteRecordingFromCloud(cloudMetadata.items[0]);
    expect(deleted).toEqual({ ok: true });
    expect(firebaseHarness.storageDeletes).toContain(upload.storagePath);
    expect((await fetchCloudRecordingsMeta()).items).toHaveLength(0);

    await deleteRecording(RECORDING_ID);
  });

  it("refuses cloud operations without an authenticated Firebase user", async () => {
    firebaseHarness.auth.currentUser = null;

    const result = await uploadRecordingToCloud({
      id: "unauthenticated-recording",
      blob: new Blob(["private audio"]),
    });
    const cloudList = await fetchCloudRecordingsMeta();

    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();
    expect(cloudList).toMatchObject({ ok: true, items: [], skipped: true });
    expect(firebaseHarness.storageUploads).toHaveLength(0);
    expect(firebaseHarness.firestoreDocs.size).toBe(0);
  });

  it("keeps local storage unchanged when restoring a cloud file fails", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 503,
      blob: async () => new Blob([]),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await restoreMissingCloudRecordings({
      fetchMetadata: async () => ({
        ok: true,
        items: [{
          id: "failed-cloud-download",
          ayatKey: "2:255",
          cloudUrl: "https://storage.example.test/unavailable.webm",
        }],
      }),
    });

    expect(result).toMatchObject({
      ok: false,
      remoteCount: 1,
      downloadedCount: 0,
      failedCount: 1,
    });
    expect(await getAllRecordings()).not.toContainEqual(
      expect.objectContaining({ id: "failed-cloud-download" })
    );
  });

  it("includes and sorts legacy cloud documents missing timestamp or id without using Firestore orderBy", async () => {
    const firestoreMod = await import("firebase/firestore");
    firestoreMod.orderBy.mockClear();
    firestoreMod.query.mockClear();

    firebaseHarness.firestoreDocs.set("users/integration-user/recordings/legacy-no-ts", {
      uid: "integration-user",
      ayatKey: "1:1",
      date: "2026-01-10T08:00:00.000Z",
      cloudUrl: "https://storage.example.test/legacy-no-ts.webm",
    });
    firebaseHarness.firestoreDocs.set("users/integration-user/recordings/newer-with-ts", {
      id: "newer-with-ts",
      uid: "integration-user",
      ayatKey: "2:255",
      timestamp: Date.parse("2026-12-20T12:00:00.000Z"),
      cloudUrl: "https://storage.example.test/newer-with-ts.webm",
    });

    const cloudList = await fetchCloudRecordingsMeta();

    expect(cloudList.ok).toBe(true);
    expect(firestoreMod.orderBy).not.toHaveBeenCalled();
    expect(firestoreMod.query).not.toHaveBeenCalled();
    expect(cloudList.items.map((item) => item.id)).toEqual([
      "newer-with-ts",
      "legacy-no-ts",
    ]);
    expect(cloudList.items[1]).toMatchObject({
      id: "legacy-no-ts",
      surahNum: 1,
      ayatNum: 1,
      cloudUrl: "https://storage.example.test/legacy-no-ts.webm",
    });
    expect(cloudList.items[1].timestamp).toBe(Date.parse("2026-01-10T08:00:00.000Z"));
  });
});
