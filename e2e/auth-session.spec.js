import { expect, test } from "@playwright/test";

const collectAuthDiagnostics = (page) => {
  const diagnostics = { pageErrors: [], consoleErrors: [], authLogs: [], failedRequests: [] };
  page.on("pageerror", (error) => diagnostics.pageErrors.push({ message: error.message, stack: error.stack || "" }));
  page.on("console", (message) => {
    const line = message.text();
    if (message.type() === "error") diagnostics.consoleErrors.push(line.slice(0, 1000));
    if (line.includes("[QuranAI][GAPI]")) diagnostics.authLogs.push(line.slice(0, 2000));
  });
  page.on("requestfailed", (request) => {
    try {
      const url = new URL(request.url());
      diagnostics.failedRequests.push({
        host: url.host,
        path: url.pathname,
        error: request.failure()?.errorText || "request failed",
      });
    } catch {
      diagnostics.failedRequests.push({ error: "unparseable failed request" });
    }
  });
  return diagnostics;
};

const logAuthFailureContext = async (page, diagnostics, label) => {
  const pageState = await page.evaluate(() => {
    const root = document.querySelector("#root");
    return {
      href: window.location.href,
      readyState: document.readyState,
      rootChildCount: root?.childElementCount ?? 0,
      rootText: (root?.innerText || "").slice(0, 2500),
      rootHtml: (root?.innerHTML || "").slice(0, 5000),
      bodyText: (document.body?.innerText || "").slice(0, 3500),
      scripts: Array.from(document.scripts).map((script) => {
        try {
          const url = new URL(script.src, window.location.href);
          return { host: url.host, path: url.pathname };
        } catch {
          return { inline: !script.src };
        }
      }),
      storageKeys: Object.keys(window.localStorage || {}),
    };
  }).catch((error) => ({ snapshotError: error.message }));

  console.error("[AUTH E2E DIAGNOSTICS] " + JSON.stringify({
    label,
    pageState,
    ...diagnostics,
  }));
};

const expectLoginControl = async (page, diagnostics, locator, label) => {
  try {
    await expect(locator).toBeVisible({ timeout: 15_000 });
  } catch (error) {
    await logAuthFailureContext(page, diagnostics, label);
    throw error;
  }
};

test("Firebase Auth Emulator registers a user and restores the session after reload", async ({ page }) => {
  const diagnostics = collectAuthDiagnostics(page);
  await page.goto("/");
  await expect(page.getByTestId("startup-shell")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  await expectLoginControl(
    page, diagnostics,
    page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" }),
    "firebase-email-registration-login-screen"
  );
  await expect(page.getByPlaceholder("Email")).toBeVisible();
  await page.getByText("S'inscrire", { exact: true }).click();
  await page.getByPlaceholder("Prénom (optionnel)").fill("QuranAI E2E");
  await page.getByPlaceholder("Email").fill(`quranai-e2e-${Date.now()}@example.test`);
  await page.getByPlaceholder("Mot de passe").fill("QuranAI-E2E-Password-2026!");
  await page.getByRole("button", { name: "CRÉER LE COMPTE" }).click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
  await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  await page.goto("/#/collections");
  await expect(page.getByText("COLLECTIONS & RECHERCHE")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("quran_last_app_route_v1"))).toBe("/collections");

  // Simulate reopening the installed app at its origin URL (no HashRouter fragment).
  await page.evaluate(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe("#/collections");
  await expect(page.getByText("COLLECTIONS & RECHERCHE")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0);
  await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  expect(diagnostics.pageErrors).toEqual([]);
});

test("startup shell paints immediately and boot modules are requested in parallel", async ({ page }) => {
  const diagnostics = collectAuthDiagnostics(page);
  const requested = new Set();
  const gate = () => {
    let release;
    const promise = new Promise(resolve => { release = resolve; });
    return { promise, release };
  };
  const appGate = gate();
  const recoveryGate = gate();
  const diagnosticsGate = gate();

  await page.route("**/src/App.jsx*", async route => {
    requested.add("app");
    await appGate.promise;
    await route.continue();
  });
  await page.route("**/src/utils/vitePreloadRecovery.js*", async route => {
    requested.add("recovery");
    await recoveryGate.promise;
    await route.continue();
  });
  await page.route("**/src/utils/googleAuthDiagnostics.js*", async route => {
    requested.add("diagnostics");
    await diagnosticsGate.promise;
    await route.continue();
  });

  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const shell = page.getByTestId("startup-shell");
    await expect(shell).toBeVisible({ timeout: 5_000 });
    await expect(shell).toContainText("QURANAI");

    // App must be requested even while both startup helper responses remain blocked.
    await expect.poll(() => requested.has("recovery"), { timeout: 5_000 }).toBe(true);
    await expect.poll(() => requested.has("diagnostics"), { timeout: 5_000 }).toBe(true);
    await expect.poll(() => requested.has("app"), { timeout: 5_000 }).toBe(true);
    expect(requested.size).toBe(3);
  } finally {
    appGate.release();
    recoveryGate.release();
    diagnosticsGate.release();
  }

  await expect(page.getByTestId("startup-shell")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeEnabled({ timeout: 15_000 });
  expect(diagnostics.pageErrors).toEqual([]);
});

test("stale Firebase sessions are not restored as authenticated when the app loads", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("quran_auth_user", JSON.stringify({
      uid: "stale-firebase-session",
      source: "firebase",
      displayName: "Session à vérifier",
    }));
  });

  let releaseAppModule;
  let appModuleRequested = false;
  const appModuleGate = new Promise(resolve => { releaseAppModule = resolve; });
  await page.route("**/src/App.jsx*", async route => {
    appModuleRequested = true;
    await appModuleGate;
    await route.continue();
  });

  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("startup-shell")).toBeVisible();
    await expect.poll(() => appModuleRequested, { timeout: 10_000 }).toBe(true);
  } finally {
    releaseAppModule();
  }

  await expect(page.getByTestId("startup-shell")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" })).toBeVisible();
  await expect(page.locator("#root")).not.toContainText("Session à vérifier");
});

test("offline guest can enter QuranAI on a mobile viewport", async ({ page }) => {
  const diagnostics = collectAuthDiagnostics(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByTestId("startup-shell")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
  await expectLoginControl(page, diagnostics, guestButton, "offline-guest-login-screen");
  await expect(guestButton).toBeEnabled();
  await guestButton.click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
});
