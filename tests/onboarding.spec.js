"use strict";
const { test, expect } = require("@playwright/test");
const { LANG_KEY } = require("./helpers");

test.describe("Primera visita y selección de idioma", () => {
  test("muestra la pantalla de bienvenida cuando no hay idioma guardado", async ({ page }) => {
    await page.goto("/");
    const welcome = page.locator("#welcome");
    await expect(welcome).toBeVisible();
    await expect(welcome.getByRole("heading", { name: "¿Qué idioma quieres aprender?" })).toBeVisible();
    // las tres tarjetas de idioma deben estar presentes
    await expect(welcome.getByRole("button", { name: /Japonés/ })).toBeVisible();
    await expect(welcome.getByRole("button", { name: /Coreano/ })).toBeVisible();
    await expect(welcome.getByRole("button", { name: /Chino/ })).toBeVisible();
  });

  test("elegir un idioma lo guarda y lleva al inicio de esa app", async ({ page }) => {
    await page.goto("/");
    await page.locator("#welcome").getByRole("button", { name: /Japonés/ }).click();

    await expect(page.locator("#welcome")).toHaveCount(0);
    await expect(page).toHaveURL(/#inicio$/);
    await expect(page.getByRole("heading", { name: /japonés/i })).toBeVisible();

    const stored = await page.evaluate((k) => localStorage.getItem(k), LANG_KEY);
    expect(stored).toBe("ja");
  });

  test("no vuelve a mostrar la bienvenida si ya hay un idioma guardado", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "ja"), LANG_KEY);
    await page.goto("/");
    await expect(page.locator("#welcome")).toHaveCount(0);
    await expect(page.locator("#view")).toBeVisible();
  });

  test("el selector 'Cambiar de idioma' de la barra lateral permite cambiar de idioma y persiste", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "ja"), LANG_KEY);
    await page.goto("/#inicio");
    await page.locator(".langbtn").click(); // botón de idioma de la barra lateral (hay otro igual en el inicio)

    const modal = page.locator("#modal");
    await expect(modal.getByRole("heading", { name: "Idioma que estudias" })).toBeVisible();
    // el idioma actual aparece marcado con el check
    await expect(modal.getByRole("button", { name: /Japonés/ })).toHaveAttribute("aria-pressed", "true");

    await modal.getByRole("button", { name: /Coreano/ }).click();
    await expect(modal).toBeHidden();

    await expect(page.locator(".langbtn")).toContainText("한국어");
    const stored = await page.evaluate((k) => localStorage.getItem(k), LANG_KEY);
    expect(stored).toBe("ko");
  });
});
