"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute } = require("./helpers");

test.describe("Repaso: tarjetas con repetición espaciada", () => {
  test("hay tarjetas pendientes desde el primer día (el hiragana básico siempre está disponible)", async ({ page }) => {
    await gotoRoute(page, "repaso");
    await expect(page.getByText(/^Tarjeta 1 de \d+/)).toBeVisible();
    await expect(page.locator(".flipcard")).toBeVisible();
    await expect(page.getByRole("button", { name: /Lo sabía/ })).toBeHidden();
  });

  test("voltear con clic o con la barra espaciadora revela la respuesta y las acciones", async ({ page }) => {
    await gotoRoute(page, "repaso");
    await page.locator(".flipcard").click();
    await expect(page.locator(".flipcard")).toHaveClass(/flipped/);
    await expect(page.getByRole("button", { name: /Lo sabía/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Otra vez/ })).toBeVisible();
  });

  test("completar una tanda de 15 tarjetas marcadas como sabidas da 45 XP y 100%", async ({ page }) => {
    await gotoRoute(page, "repaso");
    for (let i = 0; i < 15; i++) {
      await page.locator(".flipcard").click();
      await page.getByRole("button", { name: /Lo sabía/ }).click();
    }
    await expect(page.getByRole("heading", { name: "Repaso terminado" })).toBeVisible();
    await expect(page.getByText("100 %")).toBeVisible();
    await expect(page.locator(".xp-chip")).toHaveText("+45 XP");
  });

  test("los atajos de teclado (espacio para voltear, 1/2 para calificar) funcionan", async ({ page }) => {
    await gotoRoute(page, "repaso");
    await page.keyboard.press(" ");
    await expect(page.locator(".flipcard")).toHaveClass(/flipped/);
    await page.keyboard.press("2");
    await expect(page.getByText(/^Tarjeta 2 de \d+/)).toBeVisible();
  });

  test("marcar 'Otra vez' no suma a los aciertos pero sí reparte la tarjeta para repasar antes", async ({ page }) => {
    await gotoRoute(page, "repaso");
    await page.locator(".flipcard").click();
    await page.getByRole("button", { name: /Otra vez/ }).click();
    await expect(page.getByText(/^Tarjeta 2 de \d+/)).toBeVisible();
  });
});
