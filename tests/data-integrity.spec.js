"use strict";
/* Pruebas de los datos servidos como JSON (contrato publico que la app consume por fetch),
 * sin pasar por la interfaz: detectan JSON roto o desalineado antes de que rompa una sección. */
const { test, expect } = require("@playwright/test");

const LANGS = {
  ja: { lessons: 12, kana: ["hiragana", "hiragana_yoon", "katakana", "katakana_yoon"], kanji: 3 },
  ko: { lessons: 3, kana: ["hangul"], kanji: 0 },
  zh: { lessons: 2, kana: ["hanzi"], kanji: 0 }
};

async function getJSON(request, path) {
  const res = await request.get(path);
  expect(res.ok(), `${path} respondió ${res.status()}`).toBeTruthy();
  return res.json();
}

for (const [lang, info] of Object.entries(LANGS)) {
  test.describe(`Integridad de datos: ${lang}`, () => {
    test(`hay exactamente ${info.lessons} lecciones, cada una con vocab y requiresUnit`, async ({ request }) => {
      for (let i = 1; i <= info.lessons; i++) {
        const id = String(i).padStart(2, "0");
        const lesson = await getJSON(request, `/data/${lang}/lessons/${id}.json`);
        expect(lesson.title, `lección ${id} sin título`).toBeTruthy();
        expect(Array.isArray(lesson.vocab), `lección ${id} sin vocab`).toBeTruthy();
        expect(lesson.vocab.length, `lección ${id} sin palabras`).toBeGreaterThan(0);
        for (const v of lesson.vocab) {
          expect(v.ja ?? v.t, `una palabra de la lección ${id} no tiene texto en el idioma`).toBeTruthy();
          expect(v.es, `una palabra de la lección ${id} no tiene traducción`).toBeTruthy();
        }
      }
      // no debe existir una lección extra sin referenciar
      const extra = await request.get(`/data/${lang}/lessons/${String(info.lessons + 1).padStart(2, "0")}.json`);
      expect(extra.status(), `hay una lección ${info.lessons + 1} que ninguna pantalla usará`).toBe(404);
    });

    test("los caracteres de cada archivo de kana tienen carácter y romaji/lectura", async ({ request }) => {
      for (const file of info.kana) {
        const data = await getJSON(request, `/data/${lang}/kana/${file}.json`);
        expect(Array.isArray(data.characters), `${file}.json sin lista de caracteres`).toBeTruthy();
        expect(data.characters.length).toBeGreaterThan(0);
        const seen = new Set();
        for (const c of data.characters) {
          expect(c.char, `una entrada de ${file}.json no tiene char`).toBeTruthy();
          expect(c.romaji, `"${c.char}" en ${file}.json no tiene romaji`).toBeTruthy();
          expect(seen.has(c.char), `"${c.char}" está duplicado en ${file}.json`).toBeFalsy();
          seen.add(c.char);
        }
      }
    });

    if (info.kanji) {
      test(`los ${info.kanji} archivos de kanji N5 tienen grupos con on/kun-yomi`, async ({ request }) => {
        for (let i = 1; i <= info.kanji; i++) {
          const id = String(i).padStart(2, "0");
          const data = await getJSON(request, `/data/${lang}/kanji/kanji_n5_${id}.json`);
          expect(Array.isArray(data.groups)).toBeTruthy();
          for (const g of data.groups) {
            expect(g.kanji.length).toBeGreaterThan(0);
            for (const k of g.kanji) {
              expect(k.char).toBeTruthy();
              expect(k.meaning, `kanji "${k.char}" sin significado`).toBeTruthy();
            }
          }
        }
      });
    }

    test("el índice de teoría apunta solo a archivos que existen", async ({ request }) => {
      const idx = await getJSON(request, `/data/${lang}/teoria/indice.json`);
      const topics = Array.isArray(idx) ? idx : idx.topics || idx.temas;
      expect(Array.isArray(topics), "el índice de teoría no es una lista reconocible").toBeTruthy();
      for (const t of topics) {
        if (!t.file) continue;
        const res = await request.get(`/data/${lang}/teoria/${t.file}`);
        expect(res.ok(), `teoria/indice.json referencia "${t.file}" y ese archivo no existe`).toBeTruthy();
      }
    });
  });
}

test.describe("Trazos de escritura (japonés)", () => {
  test("strokes.json trae trazos para los kana básicos declarados en hiragana.json", async ({ request }) => {
    const strokes = await getJSON(request, "/data/ja/strokes.json");
    const hira = await getJSON(request, "/data/ja/kana/hiragana.json");
    const basics = hira.characters.filter((c) => !c.group).slice(0, 5);
    for (const c of basics) {
      expect(strokes.chars[c.char], `no hay trazos guardados para "${c.char}"`).toBeTruthy();
    }
  });
});
