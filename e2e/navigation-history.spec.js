import { test, expect } from "@playwright/test";

const STORAGE_KEY = "quranai-navigation-history:v1:e2e";

test.beforeEach(async ({ page }) => {
  await page.goto("/e2e/navigation-history.fixture.html");
  await page.evaluate((key) => localStorage.removeItem(key), STORAGE_KEY);
  await page.reload();
});

test("records visits, restores a previous page and persists history after reload", async ({ page }) => {
  await expect(page.getByTestId("demo-route")).toHaveText("/quran");

  await page.getByRole("button", { name: "Aller au tableau de bord" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/dashboard");
  await page.getByRole("button", { name: "Ouvrir les collections" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/collections");

  const trigger = page.getByTestId("navigation-history-trigger");
  await trigger.click();
  const panel = page.getByRole("dialog", { name: "Historique de navigation" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "Ouvrir Collections" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Ouvrir Tableau de bord" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Ouvrir Coran · Accueil" })).toBeVisible();

  await panel.getByRole("button", { name: "Ouvrir Tableau de bord" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/dashboard");

  await page.reload();
  await page.getByTestId("navigation-history-trigger").click();
  const reloadedPanel = page.getByRole("dialog", { name: "Historique de navigation" });
  await expect(reloadedPanel.getByRole("button", { name: "Ouvrir Collections" })).toBeVisible();
  await expect(reloadedPanel.getByRole("button", { name: "Ouvrir Tableau de bord" })).toBeVisible();

  await reloadedPanel.getByRole("button", { name: "Ouvrir Coran · Accueil" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/quran");
});

test("keeps the history panel inside a mobile viewport and allows clearing it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Aller au tableau de bord" }).click();
  await page.getByTestId("navigation-history-trigger").click();

  const panel = page.getByRole("dialog", { name: "Historique de navigation" });
  await expect(panel).toBeVisible();
  const bounds = await panel.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);

  await panel.getByRole("button", { name: "Effacer l’historique" }).click();
  await expect(panel.getByText("Aucune navigation enregistrée")).toBeVisible();
});


test("supports browser back and forward from the navigation history panel", async ({ page }) => {
  await page.getByRole("button", { name: "Aller au tableau de bord" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/dashboard");
  await page.getByRole("button", { name: "Ouvrir les collections" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/collections");

  await page.getByTestId("navigation-history-trigger").click();
  const panel = page.getByRole("dialog", { name: "Historique de navigation" });
  const back = panel.getByRole("button", { name: "Retour" });
  const forward = panel.getByRole("button", { name: "Avancer" });

  await expect(back).toBeEnabled();
  await expect(forward).toBeDisabled();
  await back.click();
  await expect(page.getByTestId("demo-route")).toHaveText("/dashboard");

  await page.getByTestId("navigation-history-trigger").click();
  await expect(panel.getByRole("button", { name: "Avancer" })).toBeEnabled();
  await panel.getByRole("button", { name: "Avancer" }).click();
  await expect(page.getByTestId("demo-route")).toHaveText("/collections");
});
