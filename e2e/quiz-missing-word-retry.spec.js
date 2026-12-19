import { expect, test } from "@playwright/test";

const MISSING_WORD = "الرَّحْمَٰنِ";

test("missing-word QCM accepts a new answer after a wrong answer and retry", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  // The actual quiz component is mounted with two generated missing-word
  // questions. Quran text network lookups are not part of this interaction.
  await page.route("https://api.alquran.cloud/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ code: 200, data: { ayahs: [] } }),
    }),
  );

  await page.goto("/e2e/quiz-retry.fixture.html");

  await expect(page.getByText("1/2", { exact: true })).toBeVisible();
  await expect(page.locator(".quiz-question-title")).toContainText("verset 1");

  const choices = page.locator(".quiz-choice-grid button");
  await expect(choices).toHaveCount(4);
  const initialLabels = await choices.allTextContents();
  const correctIndex = initialLabels.findIndex((label) => label.includes(MISSING_WORD));
  const wrongIndex = initialLabels.findIndex((label) => !label.includes(MISSING_WORD));
  expect(correctIndex).toBeGreaterThanOrEqual(0);
  expect(wrongIndex).toBeGreaterThanOrEqual(0);

  // 1. Select an incorrect answer and confirm it.
  await choices.nth(wrongIndex).click();
  await page.getByRole("button", { name: /COMPRENDRE L'ERREUR/ }).click();

  // 2. Verify that the correction panel is displayed.
  const correctionPanel = page.locator('[aria-label="Correction guidée"]');
  await expect(correctionPanel).toBeVisible();
  await expect(correctionPanel).toContainText("essai 1");

  // 3. Retry without revealing the expected answer.
  await correctionPanel.getByRole("button", { name: "Réessayer sans la réponse" }).click();
  await expect(correctionPanel).toHaveCount(0);
  await expect(choices).toHaveCount(4);
  for (let index = 0; index < 4; index += 1) {
    await expect(choices.nth(index)).toBeEnabled();
  }

  // 4. Click the correct option again. This is the regression point: the
  // previous pending correction must not leave the choice handler locked.
  const retryLabels = await choices.allTextContents();
  const retryCorrectIndex = retryLabels.findIndex((label) => label.includes(MISSING_WORD));
  expect(retryCorrectIndex).toBeGreaterThanOrEqual(0);
  await choices.nth(retryCorrectIndex).click();

  // 5. Confirm the new selection and verify the quiz advances to question 2.
  await page.getByRole("button", { name: /VALIDER ET CONTINUER/ }).click();
  await expect(page.getByText("2/2", { exact: true })).toBeVisible();
  await expect(page.locator(".quiz-question-title")).toContainText("verset 2");

  // The first wrong click was not scored; the successful retry was recorded once.
  const state = page.getByTestId("quiz-state-probe");
  await expect(state).toHaveAttribute("data-session-count", "1");
  await expect(state).toHaveAttribute("data-score", "115");
  await expect(state).toHaveAttribute("data-mistakes", "0");
  expect(pageErrors).toEqual([]);
});
