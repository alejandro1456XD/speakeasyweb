"use strict";
/* Utilidades compartidas por las pruebas de caja negra de Speakeasy Web. */

const LANG_KEY = "speakeasy_web_lang";
const META_KEY = "speakeasy_web_meta_v1";
const PROGRESS_KEY = {
  ja: "speakeasy_web_progress_v1",
  ko: "speakeasy_web_progress_v1_ko",
  zh: "speakeasy_web_progress_v1_zh"
};

/** Precarga localStorage antes de que cargue app.js, simulando a una persona que ya eligió
 *  idioma (y opcionalmente ya tiene progreso/meta guardados), sin tocar variables internas de JS. */
async function seedStorage(page, { lang, progress, meta } = {}) {
  await page.addInitScript(
    ({ LANG_KEY, META_KEY, PROGRESS_KEY, lang, progress, meta }) => {
      if (lang) localStorage.setItem(LANG_KEY, lang);
      if (progress) localStorage.setItem(PROGRESS_KEY[lang || "ja"], JSON.stringify(progress));
      if (meta) localStorage.setItem(META_KEY, JSON.stringify(meta));
    },
    { LANG_KEY, META_KEY, PROGRESS_KEY, lang, progress, meta }
  );
}

/** Navega directamente a una ruta (hash) con un idioma ya elegido, evitando la pantalla de bienvenida. */
async function gotoRoute(page, route, opts = {}) {
  await seedStorage(page, { lang: "ja", ...opts });
  await page.goto("/#" + route);
  await page.locator("#nav a").first().waitFor();
}

/** Lee uno o varios archivos data/ja/kana/*.json por el servidor estático y devuelve el mapa
 *  carácter -> romaji, usando únicamente los datos públicos que la propia app sirve (sin leer
 *  variables internas del script). */
async function kanaMap(request, files, lang = "ja") {
  const charToRomaji = {};
  for (const f of files) {
    const res = await request.get(`/data/${lang}/kana/${f}.json`);
    const json = await res.json();
    for (const c of json.characters) charToRomaji[c.char] = c.romaji;
  }
  const romajiToChar = Object.fromEntries(Object.entries(charToRomaji).map(([c, r]) => [r, c]));
  return { charToRomaji, romajiToChar };
}

module.exports = { seedStorage, gotoRoute, kanaMap, LANG_KEY, META_KEY, PROGRESS_KEY };
