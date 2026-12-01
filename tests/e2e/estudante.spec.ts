import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("estudante@nexo.local");
  await page.getByLabel("Senha").fill("Nexo@estudo2026");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/inicio");
});

test("dashboard prioriza recomendações e mostra resumo discreto", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Recomendado para você/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Aprender" })).toBeVisible();
});

test("questão avulsa: correção só depois de confirmar", async ({ page }) => {
  await page.goto("/questoes");
  await page.getByRole("link", { name: "Responder" }).first().click();
  await expect(page.getByText("Resolução comentada")).toHaveCount(0);
  await page.getByRole("radio").first().click();
  await page.getByRole("button", { name: /Confirmar resposta/ }).click();
  await expect(page.getByText("Resolução comentada")).toBeVisible();
});

test("sem nota TRI em desempenho e simulados", async ({ page }) => {
  for (const url of ["/desempenho", "/simulados"]) {
    await page.goto(url);
    await expect(page.getByText(/TRI estimad|nota TRI:/i)).toHaveCount(0);
  }
});

test("navegação principal tem as seis seções", async ({ page }) => {
  for (const s of ["Início", "Estudar", "Questões", "Simulados", "Redação", "Desempenho"]) {
    await expect(page.getByRole("link", { name: s }).first()).toBeVisible();
  }
});
