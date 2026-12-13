import { describe, expect, it } from "vitest";
import { parseAuthError, shouldUseGoogleRedirectFallback, getGoogleWebAuthRecovery } from "../src/utils/authManager.js";

describe("Google authentication regression rules", () => {
  it("uses a full-page OAuth redirect only when a popup is blocked or unsupported", () => {
    expect(shouldUseGoogleRedirectFallback({ code: "auth/popup-blocked" })).toBe(true);
    expect(shouldUseGoogleRedirectFallback({ code: "auth/operation-not-supported-in-this-environment" })).toBe(true);
    expect(shouldUseGoogleRedirectFallback({ code: "auth/popup-closed-by-user" })).toBe(false);
    expect(shouldUseGoogleRedirectFallback({ code: "auth/unauthorized-domain" })).toBe(false);
  });

  it("never tries a full-page redirect from a sandboxed preview iframe", () => {
    expect(getGoogleWebAuthRecovery({ code: "auth/popup-blocked" }, true)).toBe("open-in-new-tab");
    expect(getGoogleWebAuthRecovery({ code: "auth/popup-blocked" }, false)).toBe("redirect");
  });

  it("explains how to enable Google when Firebase rejects the provider", () => {
    const parsed = parseAuthError({ code: "auth/operation-not-allowed" });
    expect(parsed.userFriendlyMessage).toMatch(/fournisseur Google/i);
    expect(parsed.userFriendlyMessage).toMatch(/Authentication/i);
  });

  it("explains when Android Google Credential Manager dependencies are missing", () => {
    const parsed = parseAuthError(new Error("getCredentialAsync: no provider dependencies found"));
    expect(parsed.isMissingNativeGoogleDependency).toBe(true);
    expect(parsed.userFriendlyMessage).toMatch(/rgcfaIncludeGoogle/);
  });

  it("explains when Android has no Google credentials available", () => {
    const parsed = parseAuthError({ code: "CREDENTIAL_NOT_AVAILABLE" });
    expect(parsed.isGoogleCredentialUnavailable).toBe(true);
    expect(parsed.userFriendlyMessage).toMatch(/compte Google/i);
  });
});
