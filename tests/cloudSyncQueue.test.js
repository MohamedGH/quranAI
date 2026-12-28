import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createCloudSyncQueue } from "../src/utils/cloudSyncQueue.js";

describe("cloud sync write queue", () => {
  it("coalesces overlapping requests into one follow-up write", async () => {
    let finishFirstWrite;
    const sync = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => {
        finishFirstWrite = resolve;
      }))
      .mockResolvedValue(true);
    const queue = createCloudSyncQueue({ sync });

    const first = queue.request();
    const second = queue.request();
    const third = queue.request();

    expect(sync).toHaveBeenCalledTimes(1);
    expect(queue.pending).toBe(true);
    expect(queue.inFlight).toBe(true);

    finishFirstWrite(true);
    await expect(Promise.all([first, second, third])).resolves.toEqual([true, true, true]);

    expect(sync).toHaveBeenCalledTimes(2);
    expect(queue.pending).toBe(false);
    expect(queue.inFlight).toBe(false);
  });

  it("keeps a failed snapshot pending and retries on the next explicit request", async () => {
    const sync = vi.fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const queue = createCloudSyncQueue({ sync });

    await expect(queue.request()).resolves.toBe(false);
    expect(queue.pending).toBe(true);
    expect(sync).toHaveBeenCalledTimes(1);

    await expect(queue.request()).resolves.toBe(true);
    expect(queue.pending).toBe(false);
    expect(sync).toHaveBeenCalledTimes(2);
  });

  it("does not start another write after the account session is disposed", async () => {
    let finishFirstWrite;
    const sync = vi.fn(() => new Promise((resolve) => {
      finishFirstWrite = resolve;
    }));
    const queue = createCloudSyncQueue({ sync });

    const first = queue.request();
    queue.request();
    queue.dispose();
    finishFirstWrite(true);

    await expect(first).resolves.toBe(false);
    await expect(queue.request()).resolves.toBe(false);
    expect(sync).toHaveBeenCalledTimes(1);
    expect(queue.pending).toBe(false);
  });

  it("does not write while its account scope is inactive", async () => {
    let active = false;
    const sync = vi.fn().mockResolvedValue(true);
    const queue = createCloudSyncQueue({
      sync,
      isActive: () => active,
    });

    await expect(queue.request()).resolves.toBe(false);
    expect(sync).not.toHaveBeenCalled();

    active = true;
    await expect(queue.request()).resolves.toBe(true);
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it("is wired into CloudSyncManager instead of dropping concurrent writes", () => {
    const manager = readFileSync("src/components/sync/CloudSyncManager.jsx", "utf8");

    expect(manager).toContain('import { createCloudSyncQueue } from "../../utils/cloudSyncQueue.js"');
    expect(manager).toContain("const queue = createCloudSyncQueue({");
    expect(manager).toContain("return queue ? queue.request() : Promise.resolve(false);");
    expect(manager).toContain("queue.dispose();");
    expect(manager).not.toContain("isSyncingRef");
  });
});
