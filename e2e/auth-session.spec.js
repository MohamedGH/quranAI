import { expect, test } from "@playwright/test";

test("Firebase Auth Emulator registers a user and restores the session after reload", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");
  // Firebase Auth deliberately has a bounded 12-second bootstrap window;
  // wait for that UI transition before asserting the login screen.
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…", { timeout: 25_000 });
  await expect(page.getByText("CONNEXION", { exact: true })).toBeVisible();

  await page.getByText("S'inscrire", { exact: true }).click();
  await page.getByPlaceholder("Prénom (optionnel)").fill("QuranAI E2E");
  await page.getByPlaceholder("Email").fill(`quranai-e2e-${Date.now()}@example.test`);
  await page.getByPlaceholder("Mot de passe").fill("QuranAI-E2E-Password-2026!");
  await page.getByRole("button", { name: "CRÉER LE COMPTE" }).click();

  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, {
    timeout: 20_000,
  });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");

  await page.reload();
  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, {
    timeout: 20_000,
  });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
  expect(pageErrors).toEqual([]);
});

test("offline guest can enter QuranAI on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  // Do not mistake the intentional Firebase auth bootstrap screen for a
  // missing offline-login control.
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…", { timeout: 25_000 });
  const guestButton = page.getByRole("button", { name: "CONTINUER SANS COMPTE (HORS-LIGNE)" });
  await expect(guestButton).toBeVisible();
  await guestButton.click();

  await expect(page.getByRole("button", { name: "CONTINUER AVEC GOOGLE" })).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(page.locator("#root")).not.toContainText("CHARGEMENT…");
});
