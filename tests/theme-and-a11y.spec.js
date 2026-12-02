"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute, META_KEY } = require("./helpers");

test.describe("Tema visual: ciclo y persistencia", () => {
  test("el boton de tema recorre auto, oscuro, claro y vuelve a auto, actualizando <html data-theme>", async ({ page }) => {
    await gotoRoute(page, "inicio");
    const btn = page.locator(".who").getByRole("button", { name: /^Tema: /i });

    await expect(btn).toHaveText("Tema: auto");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);

    await btn.click();
    await expect(btn).toHaveText("Tema: oscuro");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await btn.click();
    await expect(btn).toHaveText("Tema: claro");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await btn.click();
    await expect(btn).toHaveText("Tema: auto");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
  });

  test("el tema elegido persiste tras recargar la pagina", async ({ page }) => {
    await gotoRoute(page, "inicio");
    const btn = page.locator(".who").getByRole("button", { name: /^Tema: /i });
    await btn.click(); // oscuro

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).theme, META_KEY);
    expect(stored).toBe("dark");
  });
});

test.describe("Accesibilidad de los dialogos (modal)", () => {
  test("el modal de idioma mueve el foco a su primer control y Escape lo cierra", async ({ page }) => {
    await gotoRoute(page, "inicio");
    await page.locator(".langbtn").click();

    const modal = page.locator("#modal");
    await expect(modal).toBeVisible();
    await expect(modal.locator(":focus")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
  });

  test("hacer clic fuera de la tarjeta del modal tambien lo cierra", async ({ page }) => {
    await gotoRoute(page, "inicio");
    await page.locator(".langbtn").click();
    await expect(page.locator("#modal")).toBeVisible();

    await page.locator("#modal").click({ position: { x: 2, y: 2 } });
    await expect(page.locator("#modal")).toBeHidden();
  });

  test("el modal de un caracter se puede abrir y cerrar desde Abecedarios", async ({ page }) => {
    await gotoRoute(page, "abecedarios");
    await page.locator(".tile").first().click();

    const modal = page.locator("#modal");
    await expect(modal.locator(".big-char")).toBeVisible();
    await modal.getByRole("button", { name: "Cerrar" }).click();
    await expect(modal).toBeHidden();
  });
});
