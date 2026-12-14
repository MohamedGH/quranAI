// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

describe("safeStorage browser isolation", () => {
  afterEach(() => {
    vi.resetModules();
  });

  it("does not replace native browser APIs when imported", async () => {
    const originals = {
      jsonParse: window.JSON.parse,
      storageGet: Storage.prototype.getItem,
      storageSet: Storage.prototype.setItem,
      responseJson: typeof Response === "undefined" ? undefined : Response.prototype.json,
      canvasGetContext: typeof HTMLCanvasElement === "undefined" ? undefined : HTMLCanvasElement.prototype.getContext,
    };

    await import("../src/utils/safeStorage.js");

    expect(window.JSON.parse).toBe(originals.jsonParse);
    expect(Storage.prototype.getItem).toBe(originals.storageGet);
    expect(Storage.prototype.setItem).toBe(originals.storageSet);
    if (typeof Response !== "undefined") expect(Response.prototype.json).toBe(originals.responseJson);
    if (typeof HTMLCanvasElement !== "undefined") expect(HTMLCanvasElement.prototype.getContext).toBe(originals.canvasGetContext);
  });

  it("keeps malformed JSON handling local to safeJsonParse", async () => {
    const { safeJsonParse } = await import("../src/utils/safeStorage.js");
    expect(safeJsonParse("undefined", { fallback: true })).toEqual({ fallback: true });
    expect(() => JSON.parse("undefined")).toThrow();
  });
});
