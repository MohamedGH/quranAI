import { beforeAll, describe, expect, it } from "vitest";
import { indexedDB } from "fake-indexeddb";
import {
  buildRecordingFilename,
  deleteRecording,
  getAllRecordings,
  getExtensionFromMimeType,
  getStoragePersistenceInfo,
  loadRecordings,
  normalizeRecordingRecord,
  parseAyatKey,
  requestPersistentStorage,
  saveRecording,
  updateRecordingMeta,
} from "../src/utils/recordingsDb.js";

beforeAll(() => {
  globalThis.indexedDB = indexedDB;
});

describe("voice recordings IndexedDB repository", () => {
  it("parses verse keys and maps recording MIME types to safe extensions", () => {
    expect(parseAyatKey("2:255")).toEqual({ surahNum: 2, ayatNum: 255 });
    expect(parseAyatKey("invalid")).toEqual({ surahNum: null, ayatNum: null });
    expect(getExtensionFromMimeType("audio/ogg; codecs=opus")).toBe("ogg");
    expect(getExtensionFromMimeType("audio/mp4")).toBe("m4a");
    expect(getExtensionFromMimeType("audio/wav")).toBe("wav");
    expect(getExtensionFromMimeType("audio/mpeg")).toBe("mp3");
    expect(getExtensionFromMimeType("audio/webm")).toBe("webm");
  });

  it("normalizes legacy durations and creates a stable downloadable filename", () => {
    const normalized = normalizeRecordingRecord({
      id: "legacy-1",
      ayatKey: "2:255",
      duration: 12,
      durationUnit: "s",
      date: "2026-12-01T10:00:00.000Z",
      mimeType: "audio/ogg",
    });

    expect(normalized).toMatchObject({
      surahNum: 2,
      ayatNum: 255,
      durationMs: 12_000,
      durationSec: 12,
      mimeType: "audio/ogg",
    });
    expect(buildRecordingFilename(normalized)).toBe(
      "recitation-s002-v255-2026-12-01-legacy-1.ogg"
    );
  });

  it("saves, filters, updates and deletes a recording through IndexedDB", async () => {
    const id = "recording-db-roundtrip-20261218";
    const original = await saveRecording({
      id,
      ayatKey: "113:2",
      duration: 1_250,
      date: "2026-12-18T10:00:00.000Z",
      mimeType: "audio/webm",
      blob: new Blob(["recitation"], { type: "audio/webm" }),
    });

    expect(original.durationMs).toBe(1_250);
    expect(original.sizeBytes).toBeGreaterThan(0);

    const otherAyat = await saveRecording({
      id: "recording-db-other-20261218",
      ayatKey: "113:3",
      date: "2026-12-18T10:01:00.000Z",
      blob: new Blob(["other"]),
    });
    expect(otherAyat.ayatKey).toBe("113:3");

    const matching = await loadRecordings("113:2");
    expect(matching.map((record) => record.id)).toContain(id);
    expect(matching.some((record) => record.id === otherAyat.id)).toBe(false);

    const updated = await updateRecordingMeta(id, {
      cloudUrl: "https://storage.example.test/recording.webm",
      storagePath: "users/test/recordings/recording-db-roundtrip-20261218.webm",
      syncedAt: "2026-12-18T10:05:00.000Z",
    });
    expect(updated).toMatchObject({
      id,
      cloudUrl: "https://storage.example.test/recording.webm",
      syncedAt: "2026-12-18T10:05:00.000Z",
    });

    const all = await getAllRecordings();
    expect(all.find((record) => record.id === id)?.cloudUrl).toBe(
      "https://storage.example.test/recording.webm"
    );

    await deleteRecording(id);
    expect((await loadRecordings("113:2")).some((record) => record.id === id)).toBe(false);
    await deleteRecording(otherAyat.id);
  });

  it("handles unsupported persistent-storage APIs without throwing", async () => {
    await expect(requestPersistentStorage({})).resolves.toEqual({
      supported: false,
      persisted: false,
    });
    const info = await getStoragePersistenceInfo({});
    expect(info).toMatchObject({
      persistSupported: false,
      persisted: false,
      usage: 0,
      quota: 0,
    });
    expect(info.recordingsCount).toBeGreaterThanOrEqual(0);
  });

  it("reports the browser's persistent storage result when the API is available", async () => {
    await expect(requestPersistentStorage({
      storage: { persist: async () => true },
    })).resolves.toEqual({ supported: true, persisted: true });
  });
});
