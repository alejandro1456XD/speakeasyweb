"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute, seedStorage } = require("./helpers");

const ROUTE_HEADINGS = [
  ["abecedarios", "Abecedarios"],
  ["practica", "Practicar"],
  ["escribir", "Escribir"],
  ["repaso", "Repaso"],
  ["lecciones", "Lecciones"],
  ["teoria", "Teoría"],
  ["vocabulario", "Vocabulario"],
  ["coloquial", "Coloquial"],
  ["cuentos", "Cuentos"],
  ["progreso", "Tu progreso"]
];

test.describe("Navegación entre secciones (japonés)", () => {
  for (const [route, heading] of ROUTE_HEADINGS) {
    test(`el enlace de navegación a "${route}" lleva a su sección`, async ({ page }) => {
      await gotoRoute(page, "inicio");
      await page.locator(`#nav a[href="#${route}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${route}$`));
      await expect(page.getByRole("heading", { name: heading, exact: true }).first()).toBeVisible();
      await expect(page.locator(`#nav a[href="#${route}"]`)).toHaveAttribute("aria-current", "page");
    });
  }

  test("navegar directamente por la URL (hash) también funciona", async ({ page }) => {
    await gotoRoute(page, "teoria");
    await expect(page.getByRole("heading", { name: "Teoría", exact: true })).toBeVisible();
  });

  test("un hash desconocido no rompe la app y muestra el inicio", async ({ page }) => {
    await seedStorage(page, { lang: "ja" });
    await page.goto("/#esto-no-existe");
    await expect(page.getByRole("heading", { name: /japonés/i })).toBeVisible();
    await expect(page.locator("#nav a[aria-current='page']")).toHaveAttribute("href", "#inicio");
  });

  test("el historial del navegador (atrás/adelante) respeta las secciones visitadas", async ({ page }) => {
    await gotoRoute(page, "inicio");
    await page.locator('#nav a[href="#abecedarios"]').click();
    await page.locator('#nav a[href="#practica"]').click();
    await expect(page.getByRole("heading", { name: "Practicar", exact: true })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("heading", { name: "Abecedarios", exact: true })).toBeVisible();

    await page.goForward();
    await expect(page.getByRole("heading", { name: "Practicar", exact: true })).toBeVisible();
  });
});

test.describe("Navegación por idioma: secciones que no aplican a todos", () => {
  test("coreano no ofrece Escribir ni Cuentos (no tiene trazos ni cuentos)", async ({ page }) => {
    await gotoRoute(page, "inicio", { lang: "ko" });
    await expect(page.locator('#nav a[href="#escribir"]')).toHaveCount(0);
    await expect(page.locator('#nav a[href="#cuentos"]')).toHaveCount(0);
    await expect(page.locator('#nav a[href="#repaso"]')).toHaveCount(1);
  });

  test("chino no ofrece Escribir ni Cuentos", async ({ page }) => {
    await gotoRoute(page, "inicio", { lang: "zh" });
    await expect(page.locator('#nav a[href="#escribir"]')).toHaveCount(0);
    await expect(page.locator('#nav a[href="#cuentos"]')).toHaveCount(0);
  });

  test("japonés sí ofrece Escribir y Cuentos", async ({ page }) => {
    await gotoRoute(page, "inicio", { lang: "ja" });
    await expect(page.locator('#nav a[href="#escribir"]')).toHaveCount(1);
    await expect(page.locator('#nav a[href="#cuentos"]')).toHaveCount(1);
  });
});
