// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

describe("Google Auth diagnostics", () => {
  afterEach(() => {
    delete window.gapi;
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it("reports gapi and iframe module availability without invoking the SDK", async () => {
    const getContext = vi.fn();
    window.gapi = {
      load: vi.fn(),
      iframes: { getContext },
    };

    const { getGoogleAuthSnapshot } = await import("../src/utils/googleAuthDiagnostics.js");
    const snapshot = getGoogleAuthSnapshot();

    expect(snapshot.gapi).toMatchObject({ present: true, load: "function" });
    expect(snapshot.iframes).toMatchObject({ present: true, getContext: "function" });
    expect(window.gapi.load).not.toHaveBeenCalled();
    expect(getContext).not.toHaveBeenCalled();
  });

  it("does not expose query strings from Google script URLs in diagnostics", async () => {
    const script = document.createElement("script");
    script.src = "https://apis.google.com/js/api.js?token=do-not-log";
    document.head.appendChild(script);

    const { getGoogleAuthSnapshot } = await import("../src/utils/googleAuthDiagnostics.js");
    const snapshot = getGoogleAuthSnapshot();
    const googleScript = snapshot.googleScripts.find((entry) => entry.path === "/js/api.js");

    expect(googleScript).toEqual({ host: "apis.google.com", path: "/js/api.js" });
    expect(JSON.stringify(snapshot)).not.toContain("do-not-log");
  });

  it("prints diagnostics as one copyable JSON line", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const { logGoogleAuthDiagnostic } = await import("../src/utils/googleAuthDiagnostics.js");

    logGoogleAuthDiagnostic("visible-test-event", { sample: "copyable" });

    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('[QuranAI][GAPI] {"event":"visible-test-event"'));
    expect(info.mock.calls[0]).toHaveLength(1);
  });

  it("does not change native browser APIs when diagnostics are installed", async () => {
    const originalParse = window.JSON.parse;
    const originalStorageGet = Storage.prototype.getItem;
    const originalStorageSet = Storage.prototype.setItem;
    const originalLoad = window.gapi?.load;

    const { installGoogleAuthDiagnostics } = await import("../src/utils/googleAuthDiagnostics.js");
    const cleanup = installGoogleAuthDiagnostics();

    expect(window.JSON.parse).toBe(originalParse);
    expect(Storage.prototype.getItem).toBe(originalStorageGet);
    expect(Storage.prototype.setItem).toBe(originalStorageSet);
    expect(window.gapi?.load).toBe(originalLoad);

    cleanup();
  });
});
