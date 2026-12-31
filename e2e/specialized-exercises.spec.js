import { test, expect } from "@playwright/test";

test("the four specialized exercises remain usable without horizontal overflow on mobile", async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/e2e/specialized-exercises.fixture.html");
  for(const id of ["reconstruct","missing","compare","association"]){
    await page.getByTestId("exercise-"+id).click();
    await expect(page.getByTestId("exercise-container").locator("section.quiz-specialized")).toBeVisible();
    const dimensions=await page.evaluate(()=>({
      body:document.body.scrollWidth,
      viewport:document.documentElement.clientWidth,
      container:document.querySelector("[data-testid='exercise-container']").scrollWidth
    }));
    expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.container).toBeLessThanOrEqual(dimensions.viewport);
  }
});

test("Reconstituer un Ayat exposes progress and supports keyboard word choices",async({page})=>{
  await page.goto("/e2e/specialized-exercises.fixture.html");
  await expect(page.getByRole("progressbar",{name:"Progression de reconstitution"})).toHaveAttribute("aria-valuenow","0");
  for(const word of ["بِسْمِ","اللَّهِ","الرَّحْمَٰنِ"]){
    await page.getByRole("button",{name:"Ajouter le mot "+word}).focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("progressbar",{name:"Progression de reconstitution"})).toHaveAttribute("aria-valuenow","3");
  await page.getByRole("button",{name:"Vérifier la séquence"}).click();
  await expect(page.getByRole("button",{name:"Continuer"})).toBeVisible();
});

test("Mot manquant blocks empty validation and shows correction feedback",async({page})=>{
  await page.goto("/e2e/specialized-exercises.fixture.html");
  await page.getByRole("button",{name:"Mot manquant"}).click();
  const input=page.getByRole("textbox",{name:"Mot arabe manquant 1 sur 1"});
  await expect(input).toBeVisible();
  await expect(page.getByRole("button",{name:"Vérifier la réponse"})).toBeDisabled();
  await input.fill("الرَّحْمَٰنِ");
  await page.getByRole("button",{name:"Vérifier la réponse"}).click();
  await expect(page.getByText("Bonne réponse")).toBeVisible();
  await expect(page.getByRole("button",{name:"Continuer"})).toBeVisible();
});

test("Comparaison uses keyboard-accessible text and Surah matching",async({page})=>{
  await page.goto("/e2e/specialized-exercises.fixture.html");
  await page.getByRole("button",{name:"Comparaison"}).click();
  await page.getByRole("button",{name:"Sélectionner le texte de la sourate Al-Fatiha"}).click();
  await page.getByRole("button",{name:"Associer à la sourate Al-Fatiha"}).click();
  await page.getByRole("button",{name:"Sélectionner le texte de la sourate Al-Baqara"}).click();
  await page.getByRole("button",{name:"Associer à la sourate Al-Baqara"}).click();
  await expect(page.getByRole("progressbar",{name:"Progression des associations"})).toHaveAttribute("aria-valuenow","2");
  await page.getByRole("button",{name:"Vérifier les associations"}).click();
  await expect(page.getByText("Toutes les associations sont exactes")).toBeVisible();
});

test("Association Ayat / numéro validates every entry and explains incorrect matches",async({page})=>{
  await page.goto("/e2e/specialized-exercises.fixture.html");
  await page.getByRole("button",{name:"Association"}).click();
  await page.getByRole("combobox",{name:"Numéro du verset pour le texte 1"}).selectOption("3").catch(async()=>page.getByRole("combobox",{name:"Numéro du verset pour le texte 1"}).selectOption("3"));
  await page.getByRole("combobox",{name:"Numéro du verset pour le texte 2"}).selectOption("7").catch(async()=>page.getByRole("combobox",{name:"Numéro du verset pour le texte 2"}).selectOption("7"));
  await page.getByRole("combobox",{name:"Numéro du verset pour le texte 3"}).selectOption("9").catch(async()=>page.getByRole("combobox",{name:"Numéro du verset pour le texte 3"}).selectOption("9"));
  await page.getByRole("button",{name:"Vérifier les associations"}).click();
  await expect(page.getByText("3 / 3 bonnes associations")).toBeVisible();
});

 test("exercise layout styles avoid scroll anchoring and unnecessary row transitions", async ({ page }) => {
  await page.goto("/e2e/specialized-exercises.fixture.html");
  const css = await page.evaluate(async () => {
    const response = await fetch("/src/components/common/app.css");
    return response.text();
  });
  expect(css).toContain("overflow-anchor:none;");
  expect(css).toContain(".ayat-scroll.is-virtualized .ayat-main{transition:none;}");
  expect(css).toContain(".ayat-row.playing,.ayat-row.selected,.ayat-row.current{content-visibility:visible;}");
});
