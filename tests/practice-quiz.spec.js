"use strict";
const { test, expect } = require("@playwright/test");
const { gotoRoute, kanaMap } = require("./helpers");

/** Responde las 10 preguntas de una ronda en curso eligiendo siempre la opción correcta,
 *  usando como oráculo el atributo público data-v de cada botón de respuesta (no variables
 *  internas de JS) junto con el mapeo carácter<->romaji servido por la propia app como JSON. */
async function answerFullRoundCorrectly(page, { mode, charToRomaji, romajiToChar }) {
  for (let i = 0; i < 10; i++) {
    const promptLocator = page.locator(".prompt");
    await expect(promptLocator).toBeVisible();
    const promptText = (await promptLocator.innerText()).trim();
    const correctValue = mode === "r2k" ? romajiToChar[promptText] : charToRomaji[promptText];
    expect(correctValue, `No se encontró en el oráculo el valor para "${promptText}"`).toBeTruthy();

    await page.locator(`.opt[data-v="${correctValue}"]`).click();
    await expect(page.locator(".feedback.ok")).toBeVisible();
    await page.getByRole("button", { name: /^(Siguiente|Ver resultado)$/ }).click();
  }
}

test.describe("Practicar: configuración de ronda", () => {
  test("la etapa que requiere la anterior aparece bloqueada hasta aprobarla", async ({ page }) => {
    await gotoRoute(page, "practica");
    await expect(page.getByRole("button", { name: "Hiragana con dakuten", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Hiragana básico", exact: true })).toBeEnabled();
  });

  test("el modo 'Escuchar' solo aparece si el navegador soporta síntesis de voz", async ({ page }) => {
    await gotoRoute(page, "practica");
    const canSpeak = await page.evaluate(() => "speechSynthesis" in window);
    const listenChip = page.getByRole("button", { name: /Escuchar →/ });
    if (canSpeak) await expect(listenChip).toBeVisible();
    else await expect(listenChip).toHaveCount(0);
  });
});

test.describe("Practicar: ronda completa (carácter → romaji)", () => {
  test("una ronda perfecta otorga el bono de etapa y desbloquea la siguiente", async ({ page, request }) => {
    const { charToRomaji, romajiToChar } = await kanaMap(request, ["hiragana", "hiragana_yoon"]);

    await gotoRoute(page, "practica");
    await page.getByRole("button", { name: "Empezar" }).click();
    await expect(page.getByText("Pregunta 1 de 10")).toBeVisible();

    await answerFullRoundCorrectly(page, { mode: "k2r", charToRomaji, romajiToChar });

    await expect(page.getByRole("heading", { name: "¡Ronda perfecta!" })).toBeVisible();
    // 10 respuestas correctas (5 XP c/u) + 20 XP de bono por aprobar la etapa por primera vez
    await expect(page.locator(".xp-chip")).toHaveText("+70 XP");
    await expect(page.getByText("Se desbloqueó: Hiragana con dakuten.")).toBeVisible();

    await page.getByRole("button", { name: "Cambiar etapa o modo" }).click();
    await expect(page.getByRole("button", { name: "Hiragana con dakuten", exact: true })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Hiragana básico ✓", exact: true })).toBeVisible();
  });

  test("el resultado y el progreso sobreviven a recargar la página", async ({ page, request }) => {
    const { charToRomaji, romajiToChar } = await kanaMap(request, ["hiragana", "hiragana_yoon"]);
    await gotoRoute(page, "practica");
    await page.getByRole("button", { name: "Empezar" }).click();
    await answerFullRoundCorrectly(page, { mode: "k2r", charToRomaji, romajiToChar });
    await expect(page.getByRole("heading", { name: "¡Ronda perfecta!" })).toBeVisible();

    await page.reload();
    await page.locator('#nav a[href="#inicio"]').click();
    await expect(page.getByText("1/6")).toBeVisible(); // etapas aprobadas (6 etapas de ja)
  });
});

test.describe("Practicar: ronda completa (romaji → carácter)", () => {
  test("responder en modo inverso también permite aprobar la etapa", async ({ page, request }) => {
    const { charToRomaji, romajiToChar } = await kanaMap(request, ["hiragana", "hiragana_yoon"]);

    await gotoRoute(page, "practica");
    await page.getByRole("button", { name: /^Romaji → carácter$/ }).click();
    await page.getByRole("button", { name: "Empezar" }).click();

    await answerFullRoundCorrectly(page, { mode: "r2k", charToRomaji, romajiToChar });

    await expect(page.getByRole("heading", { name: "¡Ronda perfecta!" })).toBeVisible();
    await expect(page.locator(".xp-chip")).toHaveText("+70 XP");
  });
});

test.describe("Practicar: atajos de teclado", () => {
  test("se puede responder con las teclas numéricas y avanzar con Enter", async ({ page, request }) => {
    const { charToRomaji } = await kanaMap(request, ["hiragana", "hiragana_yoon"]);
    await gotoRoute(page, "practica");
    await page.getByRole("button", { name: "Empezar" }).click();

    const promptChar = (await page.locator(".prompt").innerText()).trim();
    const correctRomaji = charToRomaji[promptChar];
    const options = page.locator(".opt");
    const values = await options.evaluateAll((els) => els.map((e) => e.dataset.v));
    const correctIndex = values.indexOf(correctRomaji);
    expect(correctIndex).toBeGreaterThanOrEqual(0);

    await page.keyboard.press(String(correctIndex + 1));
    await expect(page.locator(".feedback.ok")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Pregunta 2 de 10")).toBeVisible();
  });
});
