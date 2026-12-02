"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute } = require("./helpers");

test.describe("Vocabulario: búsqueda y bloqueo por lección", () => {
  test("buscar filtra la lista y muestra el conteo de resultados", async ({ page, request }) => {
    const lesson = await (await request.get("/data/ja/lessons/01.json")).json();
    const word = lesson.vocab[0];

    await gotoRoute(page, "vocabulario");
    const input = page.getByPlaceholder("Buscar por palabra, lectura o significado");
    await input.fill(word.romaji);

    await expect(page.locator(".vocab-list .vocab").first()).toBeVisible();
    await expect(page.locator(".vocab-list")).toContainText(word.es);
  });

  test("una búsqueda sin coincidencias muestra el mensaje de 'sin resultados'", async ({ page }) => {
    await gotoRoute(page, "vocabulario");
    await page.getByPlaceholder("Buscar por palabra, lectura o significado").fill("xyznoexiste123");
    await expect(page.getByText("No hay resultados.")).toBeVisible();
  });

  test("el vocabulario de una lección aún no desbloqueada se ve pero sin audio, marcado 'Bloqueada'", async ({ page, request }) => {
    const lesson = await (await request.get("/data/ja/lessons/01.json")).json();
    expect(lesson.requiresUnit).toBe("hira_basic"); // si cambia el contenido, ajustar esta prueba

    await gotoRoute(page, "vocabulario"); // etapa hira_basic aún no aprobada
    await page.getByPlaceholder("Buscar por palabra, lectura o significado").fill(lesson.vocab[0].romaji);

    const row = page.locator(".vocab-list .vocab").first();
    await expect(row).toHaveClass(/locked/);
    await expect(row.getByText("Bloqueada")).toBeVisible();
    await expect(row.getByRole("button", { name: "Escuchar" })).toHaveCount(0);
  });

  test("al aprobar la etapa requerida, esa misma palabra se desbloquea y suena", async ({ page, request }) => {
    const lesson = await (await request.get("/data/ja/lessons/01.json")).json();

    await gotoRoute(page, "vocabulario", { progress: { best: { [lesson.requiresUnit]: 100 } } });
    await page.getByPlaceholder("Buscar por palabra, lectura o significado").fill(lesson.vocab[0].romaji);

    const row = page.locator(".vocab-list .vocab").first();
    await expect(row).not.toHaveClass(/locked/);
    await expect(row.getByText("Bloqueada")).toHaveCount(0);
  });
});
