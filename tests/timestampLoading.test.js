import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadTimestampsForSurah, tsMemCache, tsMissingCache } from "../src/utils/reciterAudio.js";

const response = (body, contentType = "application/json") => ({
  ok: true,
  status: 200,
  headers: { get: () => contentType },
  text: async () => typeof body === "string" ? body : JSON.stringify(body),
});

describe("timestamps loading lifecycle", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads a surah file from the first valid source and emits observable statuses", async () => {
    const reciter = "ar.test-lifecycle-success";
    delete tsMemCache[`${reciter}:114`];
    delete tsMissingCache[`${reciter}:114`];
    const onStatus = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(response({
      surah: 114,
      ayat: 1,
      words: [{ text: "قُلْ", start: 0, end: 420 }],
    }));
    vi.stubGlobal("fetch", fetchMock);

    const loaded = await loadTimestampsForSurah(114, reciter, { onStatus });

    expect(loaded).toBeTruthy();
    expect(loaded[`${reciter}:114:1`]?.words).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain(
      `/assets/timestamps/${encodeURIComponent(reciter)}/surah_114.json`
    );
    expect(onStatus.mock.calls.map(([event]) => event.status)).toEqual([
      "loading",
      "attempt",
      "loaded",
    ]);
  });

  it("reports every rejected HTML source via onStatus without emitting console.error", async () => {
    const reciter = "ar.test-lifecycle-html";
    delete tsMemCache[`${reciter}:113`];
    delete tsMissingCache[`${reciter}:113`];
    const onStatus = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      response("<!doctype html><html><body>Application shell</body></html>", "text/html")
    );
    vi.stubGlobal("fetch", fetchMock);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const loaded = await loadTimestampsForSurah(113, reciter, { onStatus });

    expect(loaded).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(errorSpy).not.toHaveBeenCalled();
    const statuses = onStatus.mock.calls.map(([event]) => event.status);
    expect(statuses[0]).toBe("loading");
    expect(statuses.filter((status) => status === "attempt-failed")).toHaveLength(2);
    const finalStatus = onStatus.mock.calls.at(-1)[0];
    expect(finalStatus.status).toBe("error");
    expect(finalStatus.message).toMatch(/Firebase renvoie la page HTML/i);
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("silences background timestamp misses and avoids redundant network retries unless forced", async () => {
    const reciter = "ar.test-silent-miss";
    delete tsMemCache[`${reciter}:4`];
    delete tsMissingCache[`${reciter}:4`];
    const fetchMock = vi.fn().mockResolvedValue(
      response("<!doctype html><html><body>Application shell</body></html>", "text/html")
    );
    vi.stubGlobal("fetch", fetchMock);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    await expect(loadTimestampsForSurah(4, reciter)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(infoSpy).not.toHaveBeenCalled();

    // Subsequent background call short-circuits cleanly without extra fetches
    await expect(loadTimestampsForSurah(4, reciter)).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Explicit force retry bypasses negative cache
    await expect(loadTimestampsForSurah(4, reciter, { force: true })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(errorSpy).not.toHaveBeenCalled();

    errorSpy.mockRestore();
    warnSpy.mockRestore();
    infoSpy.mockRestore();
  });

  it("rejects an invalid surah number without making a network request", async () => {
    const onStatus = vi.fn();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(loadTimestampsForSurah(115, "ar.test-invalid", { onStatus })).resolves.toBeNull();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onStatus).toHaveBeenCalledWith(expect.objectContaining({
      status: "error",
      message: expect.stringMatching(/invalide/i),
    }));
  });
});
