import { test, expect } from "@playwright/test";

test("Back and Forward restore Surah, verse, reading mode, position and fullscreen view", async ({ page }) => {
  await page.goto("/e2e/quran-navigation.fixture.html");
  const route = page.getByTestId("route");
  const state = page.getByTestId("quran-state");
  await expect(route).toContainText("/quran/2/255?mode=page&page=42&view=fullscreen");
  await expect(state).toHaveAttribute("data-aligned","true");
  await expect(state).toHaveAttribute("data-mode","page");
  await expect(state).toHaveAttribute("data-position","42");
  await expect(state).toHaveAttribute("data-view","fullscreen");

  await page.getByRole("button",{name:"Mode Hizb 17"}).click();
  await expect(route).toContainText("/quran/2/255?mode=hizb&hizb=17&view=fullscreen");
  await expect(state).toHaveAttribute("data-aligned","true");
  await page.getByRole("button",{name:"Verset 260"}).click();
  await expect(route).toContainText("/quran/2/260?mode=hizb&hizb=17&view=fullscreen");
  await page.getByRole("button",{name:"Sourate 3 verset 5"}).click();
  await expect(route).toContainText("/quran/3/5?mode=hizb&hizb=17&view=fullscreen");

  await page.goBack();
  await expect(route).toContainText("/quran/2/260?mode=hizb&hizb=17&view=fullscreen");
  await expect(state).toHaveAttribute("data-surah","2");
  await expect(state).toHaveAttribute("data-ayat","260");
  await expect(state).toHaveAttribute("data-position","17");
  await expect(state).toHaveAttribute("data-aligned","true");

  await page.goBack();
  await expect(route).toContainText("/quran/2/255?mode=hizb&hizb=17&view=fullscreen");
  await expect(state).toHaveAttribute("data-ayat","255");

  await page.goBack();
  await expect(route).toContainText("/quran/2/255?mode=page&page=42&view=fullscreen");
  await expect(state).toHaveAttribute("data-mode","page");
  await expect(state).toHaveAttribute("data-position","42");

  await page.goForward();
  await expect(route).toContainText("/quran/2/255?mode=hizb&hizb=17&view=fullscreen");
  await expect(state).toHaveAttribute("data-position","17");
  await page.goForward();
  await expect(route).toContainText("/quran/2/260?mode=hizb&hizb=17&view=fullscreen");
  await expect(page.getByTestId("quran-state")).toHaveAttribute("data-ayat","260");
  await page.goForward();
  await expect(route).toContainText("/quran/3/5?mode=hizb&hizb=17&view=fullscreen");
  await expect(state).toHaveAttribute("data-surah","3");
  await expect(state).toHaveAttribute("data-ayat","5");
  await expect(state).toHaveAttribute("data-aligned","true");
});
