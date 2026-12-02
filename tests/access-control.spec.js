"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute } = require("./helpers");

test.describe("Modo local (sin sesión de window.claude) y control de acceso", () => {
  test("sin backend, la app arranca en 'Modo local' y lo indica en la barra lateral", async ({ page }) => {
    await gotoRoute(page, "inicio");
    await expect(page.locator(".badge.off")).toHaveText("Modo local");
    await expect(page.getByText("Tu progreso queda en este navegador.")).toBeVisible();
    await expect(page.getByText("Estás en modo local.")).toBeVisible();
  });

  test("Comunidades pide iniciar sesión en vez de mostrar el formulario de publicar", async ({ page }) => {
    await gotoRoute(page, "comunidades");
    await expect(page.getByRole("heading", { name: "Comunidades", exact: true })).toBeVisible();
    await expect(page.getByText("Las comunidades necesitan una sesión iniciada.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nueva comunidad" })).toHaveCount(0);
  });

  test("el enlace 'Administración' no aparece en el menú para una persona normal", async ({ page }) => {
    await gotoRoute(page, "inicio");
    await expect(page.locator('#nav a[href="#admin"]')).toHaveCount(0);
  });

  test("entrar directamente por la URL a #admin muestra un aviso de acceso restringido, no el panel", async ({ page }) => {
    await gotoRoute(page, "admin");
    await expect(page.getByRole("heading", { name: "Administración", exact: true })).toBeVisible();
    await expect(page.getByText("Esta sección es solo para administradores.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Nueva comunidad" })).toHaveCount(0);
  });
});
