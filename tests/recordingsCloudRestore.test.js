// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { restoreMissingCloudRecordings } from "../src/utils/recordingsCloudSync.js";

describe("automatic first-device recording restore", () => {
  it("downloads cloud recordings missing locally and skips existing ones", async () => {
    const restoreRecording = vi.fn(async () => ({ ok: true }));
    const result = await restoreMissingCloudRecordings({
      fetchMetadata: async () => ({
        ok: true,
        items: [
          { id: 1, cloudUrl: "https://storage.example/1.webm" },
          { id: "2", cloudUrl: "https://storage.example/2.webm" },
          { id: 3, cloudUrl: "https://storage.example/3.webm" },
        ],
      }),
      getLocalRecordings: async () => [{ id: 1, blob: new Blob(["existing"]) }],
      restoreRecording,
    });

    expect(restoreRecording).toHaveBeenCalledTimes(2);
    expect(restoreRecording).toHaveBeenNthCalledWith(1, {
      id: "2",
      cloudUrl: "https://storage.example/2.webm",
    });
    expect(result).toMatchObject({
      ok: true,
      cancelled: false,
      remoteCount: 3,
      downloadedCount: 2,
      skippedCount: 1,
      failedCount: 0,
    });
  });

  it("keeps the restore incomplete when one remote download fails", async () => {
    const result = await restoreMissingCloudRecordings({
      fetchMetadata: async () => ({
        ok: true,
        items: [{ id: 7, cloudUrl: "https://storage.example/7.webm" }],
      }),
      getLocalRecordings: async () => [],
      restoreRecording: async () => ({ ok: false }),
    });

    expect(result.ok).toBe(false);
    expect(result.failedCount).toBe(1);
    expect(result.downloadedCount).toBe(0);
  });

  it("stops when the authenticated session is cancelled", async () => {
    const restoreRecording = vi.fn();
    const result = await restoreMissingCloudRecordings({
      fetchMetadata: async () => ({
        ok: true,
        items: [{ id: 8, cloudUrl: "https://storage.example/8.webm" }],
      }),
      getLocalRecordings: async () => [],
      restoreRecording,
      shouldContinue: () => false,
    });

    expect(result.cancelled).toBe(true);
    expect(restoreRecording).not.toHaveBeenCalled();
  });
});
