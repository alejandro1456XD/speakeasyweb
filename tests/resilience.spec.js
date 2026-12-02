"use strict";
const { test, expect } = require("@playwright/test");
const { LANG_KEY, PROGRESS_KEY, META_KEY } = require("./helpers");

test.describe("Resiliencia ante almacenamiento y datos defectuosos", () => {
  test("un progreso guardado corrupto (JSON invalido) no rompe la app: se ignora y arranca en blanco", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));

    await page.addInitScript(
      ({ LANG_KEY, PROGRESS_KEY }) => {
        localStorage.setItem(LANG_KEY, "ja");
        localStorage.setItem(PROGRESS_KEY.ja, "{ esto no es json valido ");
      },
      { LANG_KEY, PROGRESS_KEY }
    );
    await page.goto("/#inicio");

    await expect(page.getByRole("heading", { name: /japonés/i })).toBeVisible();
    await expect(page.getByText("0/6")).toBeVisible(); // ninguna etapa aprobada, al descartarse el progreso corrupto
    expect(errors, "la app no debe lanzar errores no controlados en consola").toHaveLength(0);
  });

  test("localStorage inaccesible (modo privado estricto) no bloquea el uso de la app", async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));

    await page.addInitScript(() => {
      const blocked = () => { throw new DOMException("acceso denegado", "SecurityError"); };
      Object.defineProperty(window, "localStorage", {
        get() { return { getItem: blocked, setItem: blocked, removeItem: blocked }; }
      });
    });
    await page.goto("/");

    await page.locator("#welcome").getByRole("button", { name: /Japonés/ }).click();
    await expect(page.getByRole("heading", { name: /japonés/i })).toBeVisible();
    expect(errors, "la app no debe lanzar errores no controlados en consola").toHaveLength(0);
  });

  test("un hash invalido en la primera carga no deja la app en blanco", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "ja"), LANG_KEY);
    await page.goto("/#ruta-rota-que-no-existe");
    await expect(page.locator("#view")).not.toBeEmpty();
    await expect(page.getByRole("heading", { name: /japonés/i })).toBeVisible();
  });

  test("si una sección falla al cargar sus datos, muestra un aviso en vez de romperse", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, "ja"), LANG_KEY);
    await page.route("**/data/ja/teoria/indice.json", (route) => route.fulfill({ status: 500, body: "error" }));

    await page.goto("/#teoria");
    await expect(page.getByText(/No se pudo cargar esta sección\./)).toBeVisible();
  });
});
