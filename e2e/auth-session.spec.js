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
  await expectLoginControl(
    page, diagnostics,
    page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" }),
    "firebase-email-registration-login-screen"
  );
  await expect(page.getByTestId("auth-startup-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByPlaceholder("Email")).toBeVisible();
  await page.getByText("S'inscrire", { exact: true }).click();
  await page.getByPlaceholder("Prénom (optionnel)").fill("QuranAI E2E");
  await page.getByPlaceholder("Email").fill(`quranai-e2e-${Date.now()}@example.test`);
  await page.getByPlaceholder("Mot de passe").fill("QuranAI-E2E-Password-2026!");
  await page.getByRole("button", { name: "CRÉER LE COMPTE" }).click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
  await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
  await expect(page.getByText(/Une erreur est survenue/)).toHaveCount(0);
  expect(diagnostics.pageErrors).toEqual([]);
});

test("login preview stays visible but disabled while the full Quran reader module is loading", async ({ page }) => {
  const diagnostics = collectAuthDiagnostics(page);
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
    await expect.poll(() => appModuleRequested, { timeout: 10_000 }).toBe(true);
    const preview = page.getByTestId("auth-startup-preview");
    await expect(preview).toBeVisible({ timeout: 5_000 });
    const disabledLogin = preview.getByTestId("auth-startup-login-disabled");
    await expect(disabledLogin).toBeVisible();
    await expect(disabledLogin).not.toHaveAttribute("aria-hidden", "true");
    await expect(preview.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeDisabled();
    await expect(preview.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" })).toBeDisabled();
  } finally {
    releaseAppModule();
  }

  await expect(page.getByTestId("auth-startup-preview")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeEnabled({ timeout: 15_000 });
  expect(diagnostics.pageErrors).toEqual([]);
});

test("stale Firebase sessions show a non-interactive login preview until auth is confirmed", async ({ page }) => {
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
    await expect.poll(() => appModuleRequested, { timeout: 10_000 }).toBe(true);
    const preview = page.getByTestId("auth-startup-preview");
    await expect(preview).toBeVisible({ timeout: 5_000 });
    const disabledLogin = preview.getByTestId("auth-startup-login-disabled");
    await expect(disabledLogin).toBeVisible();
    await expect(disabledLogin).not.toHaveAttribute("aria-hidden", "true");
    await expect(preview.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeDisabled();
    await expect(preview).toContainText("VÉRIFICATION DE LA SESSION");
  } finally {
    releaseAppModule();
  }

  await expect(page.getByTestId("auth-startup-preview")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toBeEnabled({ timeout: 15_000 });
});

test("offline guest can enter QuranAI on a mobile viewport", async ({ page }) => {
  const diagnostics = collectAuthDiagnostics(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
  await expectLoginControl(page, diagnostics, guestButton, "offline-guest-login-screen");
  await expect(page.getByTestId("auth-startup-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByTestId("auth-login-preview")).toHaveCount(0, { timeout: 20_000 });
  await expect(guestButton).toBeEnabled();
  await guestButton.click();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
});
