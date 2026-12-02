"use strict";
/* Speakeasy Web: la misma ruta de estudio que la app, más comunidades y administración. */

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    // los estados aria-* necesitan el texto "true"/"false", no el atributo vacío de un booleano HTML.
    const ariaState = k.startsWith("aria-") && typeof v === "boolean";
    if (v == null || (v === false && !ariaState)) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (ariaState) e.setAttribute(k, String(v));
    else if (v === true) e.setAttribute(k, "");
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return e;
}
const shuffle = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const PASS = 80;
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const scoreColor = p => (p >= 80 ? "var(--mint)" : p >= 60 ? "var(--violet)" : "var(--coral)");

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 3500);
}
function openModal(...content) {
  const m = $("#modal");
  m.replaceChildren(h("div", { class: "modal-card", role: "dialog", "aria-modal": "true" }, content));
  m.hidden = false;
  const first = m.querySelector("button, input, textarea");
  if (first) first.focus();
}
function closeModal() { $("#modal").hidden = true; $("#modal").replaceChildren(); }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
function confirmBox(text, okLabel = "Confirmar") {
  return new Promise(res => {
    openModal(
      h("p", {}, text),
      h("div", { class: "row" },
        h("button", { class: "btn danger", onclick: () => { closeModal(); res(true); } }, okLabel),
        h("button", { class: "btn", onclick: () => { closeModal(); res(false); } }, "Cancelar")));
  });
}

/* ---------- almacenamiento seguro ---------- */
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const reduceMotion = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- idiomas ---------- */
const LANGS = {
  ja: { code: "ja", name: "Japonés", native: "日本語", tts: "ja-JP", glyph: "話", abc: "あ", blurb: "Hiragana, katakana, kanji y 12 lecciones", lessons: 12,
    strokes: true, kanji: true, stories: true, tabs: [["hiragana", "Hiragana"], ["katakana", "Katakana"], ["kanji", "Kanji"]], rom: "romaji", adj: "japonés", tag: "japonés",
    hue: ["#6C4CF1", "#E5604F"], ls: "speakeasy_web_progress_v1", doc: "progress" },
  ko: { code: "ko", name: "Coreano", native: "한국어", tts: "ko-KR", glyph: "말", abc: "가", blurb: "Hangul, 3 lecciones y expresiones", lessons: 3,
    strokes: false, kanji: false, stories: false, tabs: [["hangul", "Hangul"]], rom: "romanización", adj: "coreano", tag: "coreano",
    hue: ["#1F9E78", "#6C4CF1"], ls: "speakeasy_web_progress_v1_ko", doc: "progress_ko" },
  zh: { code: "zh", name: "Chino", native: "中文", tts: "zh-CN", glyph: "话", abc: "字", blurb: "Hanzi, pinyin, tonos y 2 lecciones", lessons: 2,
    strokes: false, kanji: false, stories: false, tabs: [["hanzi", "Hanzi"]], rom: "pinyin", adj: "chino", tag: "chino",
    hue: ["#E5604F", "#B7791F"], ls: "speakeasy_web_progress_v1_zh", doc: "progress_zh" }
};
const U = (id, title, file, groups, script, requires) => ({ id, title, file, groups, script, requires });
const UNITS_BY = {
  ja: [
    U("hira_basic", "Hiragana básico", "hiragana", ["basic"], "hiragana"),
    U("hira_dakuten", "Hiragana con dakuten", "hiragana", ["dakuten", "handakuten"], "hiragana", "hira_basic"),
    U("hira_yoon", "Hiragana con yōon y sokuon", "hiragana_yoon", ["yoon", "sokuon"], "hiragana", "hira_dakuten"),
    U("kata_basic", "Katakana básico", "katakana", ["basic"], "katakana", "hira_dakuten"),
    U("kata_dakuten", "Katakana con dakuten", "katakana", ["dakuten", "handakuten"], "katakana", "kata_basic"),
    U("kata_yoon", "Katakana con yōon y sokuon", "katakana_yoon", ["yoon", "sokuon"], "katakana", "kata_dakuten")],
  ko: [
    U("ko_vowels", "Vocales", "hangul", ["vowels"], "hangul"),
    U("ko_consonants", "Consonantes básicas", "hangul", ["consonants"], "hangul", "ko_vowels"),
    U("ko_tense", "Consonantes dobles", "hangul", ["tense"], "hangul", "ko_consonants")],
  zh: [
    U("zh_numbers", "Números del 1 al 10", "hanzi", ["numbers"], "hanzi"),
    U("zh_basic", "Caracteres básicos", "hanzi", ["basic"], "hanzi", "zh_numbers"),
    U("zh_words", "Palabras de uso diario", "hanzi", ["words"], "hanzi", "zh_basic")]
};
const LANG_KEY = "speakeasy_web_lang";
let LANG = LANGS[lsGet(LANG_KEY)] || LANGS.ja;
let UNITS = UNITS_BY[LANG.code];
const unitById = id => UNITS.find(u => u.id === id);
document.documentElement.dataset.lang = LANG.code;

/* ---------- voz del navegador ---------- */
const canSpeak = "speechSynthesis" in window;
let warnedVoice = false;
function speak(text) {
  if (!canSpeak) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG.tts; u.rate = 0.9;
    const voices = speechSynthesis.getVoices();
    const v = voices.find(x => x.lang && x.lang.toLowerCase().replace("_", "-").startsWith(LANG.code));
    if (v) u.voice = v;
    else if (voices.length && !warnedVoice) { warnedVoice = true; toast(`Tu navegador no tiene una voz en ${LANG.adj}. Instálala en los ajustes de voz del sistema.`); }
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* sin voz disponible */ }
}
const speakBtn = (text, label = "Escuchar") => canSpeak
  ? h("button", { class: "btn small", type: "button", onclick: () => speak(text), "aria-label": label + " " + text }, "▶ " + label)
  : null;

/* ---------- contenido (archivos JSON por idioma) ---------- */
// Los archivos nuevos usan la clave "t"; el resto del código lee "ja".
function fixT(o) {
  if (Array.isArray(o)) o.forEach(fixT);
  else if (o && typeof o === "object") {
    if (typeof o.t === "string" && o.ja == null) o.ja = o.t;
    Object.values(o).forEach(fixT);
  }
  return o;
}
const JC = {};
function getJSON(path) {
  return (JC[path] ??= fetch(path)
    .then(r => { if (!r.ok) throw new Error("No se pudo cargar " + path); return r.json(); })
    .then(fixT)
    .catch(e => { delete JC[path]; throw e; }));
}
const dataPath = p => `data/${LANG.code}/${p}`;
const KANJI_FILES = ["kanji_n5_01", "kanji_n5_02", "kanji_n5_03"];
async function kanaSet(file) {
  const d = await getJSON(dataPath(`kana/${file}.json`));
  return d.characters.map(c => ({ ...c, group: c.group || "basic" }));
}
async function unitChars(u) { return (await kanaSet(u.file)).filter(c => u.groups.includes(c.group)); }
async function scriptPool(script) {
  if (LANG.code === "ja") return [...(await kanaSet(script)), ...(await kanaSet(script + "_yoon"))];
  return kanaSet(script);
}
async function kanjiGroups() {
  const lists = await Promise.all(KANJI_FILES.map(f => getJSON(dataPath(`kanji/${f}.json`))));
  return lists.flatMap(l => l.groups);
}
async function allLessons() {
  const ids = Array.from({ length: LANG.lessons }, (_, i) => String(i + 1).padStart(2, "0"));
  return Promise.all(ids.map(id => getJSON(dataPath(`lessons/${id}.json`))));
}
async function allVocab() {
  const out = [];
  for (const l of await allLessons()) for (const v of l.vocab || []) out.push({ ...v, lesson: l.title, lessonId: l.lessonId, requiresUnit: l.requiresUnit });
  return out;
}

/* ---------- estado ---------- */
const emptyProgress = () => ({ best: {}, chars: {}, lessons: {}, quizzes: 0, writing: {}, srs: {} });
const emptyMeta = () => ({ days: {}, xp: 0, ach: {}, n: { quizzes: 0, lessons: 0, reviews: 0, writes: 0, perfect: 0 }, langs: {}, theme: "auto" });
const S = {
  route: "inicio", db: null, user: null, uid: null, admin: false, canWrite: false, status: "connecting",
  names: {}, communities: [], posts: [], comments: [], members: [],
  progress: emptyProgress(), meta: emptyMeta(), openCommunity: null, openPosts: new Set(), drafts: {},
  quiz: null, write: null, preset: null, lesson: null, topic: null, abcTab: LANG.tabs[0][0], review: null, vocabQ: "", story: null
};
const isPassed = id => (S.progress.best[id] || 0) >= PASS;
const unlocked = req => !req || isPassed(req);

/* ---------- progreso: privado por persona y por idioma, con copia local ---------- */
function loadLocal() {
  S.progress = emptyProgress();
  try { const raw = lsGet(LANG.ls); if (raw) S.progress = { ...emptyProgress(), ...JSON.parse(raw) }; } catch { /* copia dañada */ }
}
const META_KEY = "speakeasy_web_meta_v1";
function loadMetaLocal() {
  try { const raw = lsGet(META_KEY); if (raw) S.meta = { ...emptyMeta(), ...JSON.parse(raw) }; } catch { /* copia dañada */ }
  S.meta.n = { ...emptyMeta().n, ...S.meta.n };
}
let saveBusy = false, saveDirty = false;
async function saveProgress() {
  lsSet(LANG.ls, JSON.stringify(S.progress));
  if (!S.db || !S.uid) return;
  if (saveBusy) { saveDirty = true; return; }
  saveBusy = true;
  try {
    do { saveDirty = false; await S.db.doc(`data/users/${S.uid}/${LANG.doc}`).set(S.progress); } while (saveDirty);
  } catch { toast("No se pudo guardar tu progreso en línea. Queda en este navegador."); }
  finally { saveBusy = false; }
}
let metaTimer = 0;
function saveMeta() {
  lsSet(META_KEY, JSON.stringify(S.meta));
  if (!S.db || !S.uid) return;
  clearTimeout(metaTimer);
  metaTimer = setTimeout(() => { S.db.doc(`data/users/${S.uid}/meta`).set(S.meta).catch(() => {}); }, 600);
}
async function loadRemoteProgress() {
  if (!S.db || !S.uid) return;
  try {
    const snap = await S.db.doc(`data/users/${S.uid}/${LANG.doc}`).get();
    if (snap.exists) S.progress = { ...emptyProgress(), ...snap.data() };
    else if (S.progress.quizzes || Object.keys(S.progress.best).length) saveProgress();
  } catch { /* usa la copia local */ }
}

/* ---------- XP, racha, nivel y logros ---------- */
const DAILY_GOAL = 50, XP_LEVEL = 150;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const xpToday = () => (S.meta.days[dayKey()] || { xp: 0 }).xp;
function streak() {
  let n = 0;
  const d = new Date();
  if (!(S.meta.days[dayKey(d)] || {}).xp) d.setDate(d.getDate() - 1);
  while ((S.meta.days[dayKey(d)] || {}).xp) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const level = () => Math.floor(S.meta.xp / XP_LEVEL) + 1;
const ACH = [
  ["first", "初", "Primer paso", "Termina tu primera ronda de práctica.", () => S.meta.n.quizzes >= 1],
  ["perfect", "満", "Ronda perfecta", "Acierta todas las preguntas de una ronda.", () => S.meta.n.perfect >= 1],
  ["unit", "段", "Etapa aprobada", "Aprueba una etapa con 80 % o más.", () => Object.values(S.progress.best).some(v => v >= PASS)],
  ["lesson", "課", "Lección superada", "Supera una lección con 80 % o más.", () => S.meta.n.lessons >= 1],
  ["streak3", "連", "Racha de 3 días", "Estudia tres días seguidos.", () => streak() >= 3],
  ["streak7", "炎", "Racha de 7 días", "Estudia una semana sin parar.", () => streak() >= 7],
  ["review", "復", "Repasador", "Repasa 25 tarjetas.", () => S.meta.n.reviews >= 25],
  ["writer", "筆", "Mano firme", "Escribe 10 caracteres a mano.", () => S.meta.n.writes >= 10],
  ["poly", "多", "Políglota", "Estudia en dos idiomas distintos.", () => Object.keys(S.meta.langs).length >= 2],
  ["xp500", "力", "500 XP", "Reúne 500 puntos de experiencia.", () => S.meta.xp >= 500]
];
function checkAch() {
  for (const [id, glyph, title, , test] of ACH) {
    if (S.meta.ach[id] || !test()) continue;
    S.meta.ach[id] = Date.now();
    badgeToast(glyph, title);
  }
}
function addXP(n, counter) {
  if (n <= 0 && !counter) return;
  const k = dayKey(), d = S.meta.days[k] || (S.meta.days[k] = { xp: 0 });
  const lvBefore = level(), goalBefore = d.xp < DAILY_GOAL;
  d.xp += n; S.meta.xp += n; S.meta.langs[LANG.code] = 1;
  if (counter) S.meta.n[counter] = (S.meta.n[counter] || 0) + 1;
  if (goalBefore && d.xp >= DAILY_GOAL) { toast("¡Meta diaria cumplida!"); confetti(); }
  if (level() > lvBefore) { toast(`¡Subiste al nivel ${level()}!`); confetti(); }
  checkAch(); saveMeta();
}

/* ---------- animaciones ---------- */
function confetti() {
  if (reduceMotion()) return;
  const c = h("canvas", { class: "confetti", "aria-hidden": "true" });
  c.width = innerWidth; c.height = innerHeight;
  document.body.append(c);
  const ctx = c.getContext("2d"), cols = ["#6C4CF1", "#E5604F", "#1F9E78", "#B7791F", "#9A82FF"];
  const ps = Array.from({ length: 110 }, () => ({ x: c.width / 2 + (Math.random() - .5) * 120, y: c.height * .55, vx: (Math.random() - .5) * 13, vy: -Math.random() * 15 - 4, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .4, col: cols[Math.floor(Math.random() * cols.length)] }));
  let t = 0;
  (function frame() {
    ctx.clearRect(0, 0, c.width, c.height);
    for (const p of ps) { p.vy += .45; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    if (++t < 110) requestAnimationFrame(frame); else c.remove();
  })();
}
function badgeToast(glyph, title) {
  const b = h("div", { class: "badge-toast", role: "status" }, h("b", { class: "jp" }, glyph), h("span", {}, h("small", {}, "Logro desbloqueado"), title));
  document.body.append(b); confetti();
  setTimeout(() => b.classList.add("out"), 3600); setTimeout(() => b.remove(), 4200);
}
function countUp(el, to, ms = 700) {
  if (reduceMotion() || !Number.isFinite(to)) { el.textContent = to; return; }
  const t0 = performance.now();
  (function tick(now) {
    const k = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}
const num = (to, cls = "big") => { const e = h("span", { class: cls }, "0"); requestAnimationFrame(() => countUp(e, to)); return e; };
function ring(p, label, sub, size = 132) {
  const r = 52, c = 2 * Math.PI * r;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 120 120"); svg.setAttribute("width", size); svg.setAttribute("height", size); svg.setAttribute("aria-hidden", "true");
  const mk = (cls, extra) => { const e = document.createElementNS(NS, "circle"); e.setAttribute("cx", 60); e.setAttribute("cy", 60); e.setAttribute("r", r); e.setAttribute("class", cls); Object.entries(extra || {}).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const arc = mk("ring-arc", { "stroke-dasharray": c, "stroke-dashoffset": c, transform: "rotate(-90 60 60)" });
  svg.append(mk("ring-bg"), arc);
  requestAnimationFrame(() => requestAnimationFrame(() => arc.setAttribute("stroke-dashoffset", c * (1 - Math.min(1, p / 100)))));
  return h("div", { class: "ring", role: "img", "aria-label": `${label}: ${sub}` }, svg, h("div", { class: "ring-in" }, h("b", {}, label), h("small", {}, sub)));
}

/* ---------- trazos: misma comparación geométrica que la app ---------- */
const BOX = 109;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const plen = p => { let t = 0; for (let i = 1; i < p.length; i++) t += dist(p[i], p[i - 1]); return t; };
function resample(points, n = 24) {
  if (!points.length) return Array(n).fill({ x: 0, y: 0 });
  const total = plen(points);
  if (total < 1e-6) return Array(n).fill(points[0]);
  const step = total / (n - 1), out = [points[0]];
  let travelled = 0, start = points[0];
  for (let i = 1; i < points.length; i++) {
    const end = points[i];
    let seg = dist(end, start);
    while (seg > 0 && travelled + seg >= step - 1e-9 && out.length < n - 1) {
      const t = (step - travelled) / seg;
      start = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
      out.push(start);
      seg = dist(end, start); travelled = 0;
    }
    travelled += seg; start = end;
  }
  while (out.length < n) out.push(points[points.length - 1]);
  return out;
}
function matches(user, tpl) {
  const a = resample(user), b = resample(tpl);
  let sum = 0, worst = 0;
  for (let i = 0; i < 24; i++) { const d = dist(a[i], b[i]); sum += d; worst = Math.max(worst, d); }
  return sum / 24 <= 13 && worst <= 30 && dist(a[0], b[0]) <= 22;
}
function checkStroke(user, tpls, expected) {
  const target = tpls[expected];
  if (plen(user) < Math.max(4, plen(target) * 0.35)) return "tooShort";
  if (matches(user, target)) return "ok";
  if (matches([...user].reverse(), target)) return "reversed";
  for (let j = expected + 1; j < tpls.length; j++) if (matches(user, tpls[j])) return "wrongOrder";
  return "offTarget";
}
function partial(points, f) {
  if (f >= 1) return points;
  const target = plen(points) * f, out = [points[0]];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = dist(points[i], points[i - 1]);
    if (walked + seg >= target) {
      const t = seg === 0 ? 0 : (target - walked) / seg;
      out.push({ x: points[i - 1].x + (points[i].x - points[i - 1].x) * t, y: points[i - 1].y + (points[i].y - points[i - 1].y) * t });
      return out;
    }
    out.push(points[i]); walked += seg;
  }
  return out;
}
async function strokeTable() {
  const d = await getJSON("data/ja/strokes.json");
  const toPts = f => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push({ x: f[i], y: f[i + 1] }); return o; };
  return Object.fromEntries(Object.entries(d.chars).map(([k, v]) => [k, v.map(toPts)]));
}

class Pad {
  constructor(canvas, tpl, o) {
    this.c = canvas; this.ctx = canvas.getContext("2d"); this.tpl = tpl; this.o = o;
    this.done = []; this.cur = []; this.exp = 0; this.fails = 0; this.mistakes = 0; this.hints = 0;
    this.finished = false; this.dead = false; this.ov = null; this.raf = 0;
    this.onResize = () => this.fit();
    window.addEventListener("resize", this.onResize);
    canvas.addEventListener("pointerdown", e => this.down(e));
    canvas.addEventListener("pointermove", e => this.move(e));
    canvas.addEventListener("pointerup", () => this.up());
    canvas.addEventListener("pointercancel", () => { this.cur = []; this.draw(); });
    this.say("Dibuja el trazo resaltado en violeta.");
    this.fit();
    if (o.autoDemo) this.demo();
  }
  say(t, cls) { this.o.say && this.o.say(t, cls); }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); window.removeEventListener("resize", this.onResize); }
  fit() {
    const w = this.c.clientWidth; if (!w) return;
    const dpr = window.devicePixelRatio || 1;
    this.c.width = Math.round(w * dpr); this.c.height = Math.round(w * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.scale = w / BOX; this.draw();
  }
  pos(e) { const r = this.c.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.scale, y: (e.clientY - r.top) / this.scale }; }
  down(e) {
    if (this.finished) return;
    try { this.c.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    this.ov = null; this.cur = [this.pos(e)]; this.draw();
  }
  move(e) { if (!this.cur.length || this.finished) return; this.cur.push(this.pos(e)); this.draw(); }
  up() {
    if (!this.cur.length || this.finished) return;
    const stroke = this.cur; this.cur = [];
    if (stroke.length < 2) { this.draw(); return; }
    const v = checkStroke(stroke, this.tpl, this.exp), n = this.exp + 1;
    if (v === "ok") {
      this.done.push(stroke); this.exp++; this.fails = 0; this.say("");
      if (this.exp >= this.tpl.length) {
        this.finished = true; this.say("¡Bien!", "ok");
        setTimeout(() => { if (!this.dead) this.o.onDone({ mistakes: this.mistakes, hints: this.hints }); }, 500);
      }
    } else if (v === "tooShort") this.say("Trazo muy corto, hazlo más largo.", "bad");
    else {
      this.mistakes++; this.fails++;
      this.say(v === "reversed" ? `Va en el otro sentido (trazo ${n}).` : v === "wrongOrder" ? `Ese trazo va después. Ahora toca el trazo ${n}.` : `No coincide con el trazo ${n}.`, "bad");
      if (this.fails >= 3) { this.fails = 0; this.hint(); }
    }
    this.draw();
  }
  play(kind, dur, index) {
    this.ov = { kind, dur, index, t0: performance.now() };
    cancelAnimationFrame(this.raf);
    const loop = () => { this.draw(); if (this.ov && !this.dead) this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  demo() { if (!this.finished) this.play("demo", 700 * this.tpl.length); }
  hint() { if (this.finished) return; this.hints++; this.play("hint", 900, this.exp); }
  reset() { this.done = []; this.cur = []; this.exp = 0; this.fails = 0; this.finished = false; this.ov = null; this.say("Dibuja el trazo resaltado en violeta."); this.draw(); }
  path(points) {
    const ctx = this.ctx, k = this.scale, p = points.map(o => ({ x: o.x * k, y: o.y * k }));
    ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
    if (p.length === 1) ctx.lineTo(p[0].x + 0.1, p[0].y);
    for (let i = 1; i < p.length; i++) ctx.quadraticCurveTo(p[i - 1].x, p[i - 1].y, (p[i - 1].x + p[i].x) / 2, (p[i - 1].y + p[i].y) / 2);
    ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
  }
  pen(color, w) { const c = this.ctx; c.strokeStyle = color; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; }
  draw() {
    if (!this.scale) return;
    const ctx = this.ctx, W = this.c.clientWidth, k = this.scale, lw = 5.5 * k;
    const line = cssVar("--line"), ink = cssVar("--ink"), violet = cssVar("--violet"), coral = cssVar("--coral");
    ctx.clearRect(0, 0, W, W);
    this.pen(line, 1.2);
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, W); ctx.moveTo(0, W / 2); ctx.lineTo(W, W / 2); ctx.stroke();
    if (this.o.showGuide && !this.finished) {
      this.tpl.forEach((s, i) => { this.pen(i === this.exp ? violet : line, lw); ctx.globalAlpha = i === this.exp ? 0.35 : 1; this.path(s); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
    this.done.forEach(s => { this.pen(ink, lw); this.path(s); ctx.stroke(); });
    if (this.cur.length) { this.pen(violet, lw); this.path(this.cur); ctx.stroke(); }
    const ov = this.ov;
    if (ov) {
      const elapsed = performance.now() - ov.t0, prog = Math.min(1, elapsed / ov.dur);
      this.pen(coral, lw);
      if (ov.kind === "hint") { this.path(partial(this.tpl[ov.index], prog)); ctx.stroke(); }
      else {
        const t = prog * this.tpl.length;
        for (let i = 0; i < this.tpl.length; i++) {
          const f = Math.min(1, Math.max(0, t - i)); if (f <= 0) break;
          this.pen(coral, lw); this.path(partial(this.tpl[i], f)); ctx.stroke();
          const c0 = { x: this.tpl[i][0].x * k, y: this.tpl[i][0].y * k };
          ctx.fillStyle = coral; ctx.beginPath(); ctx.arc(c0.x, c0.y, 6 * k, 0, 7); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = `800 ${7 * k}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(i + 1), c0.x, c0.y + 0.5);
        }
      }
      if (elapsed > ov.dur + 600) this.ov = null;
    }
  }
}

/* ---------- ejercicios (lecciones y teoría) ---------- */
const normRomaji = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const normJa = s => String(s).replace(/[\s。、！？!?,.・]/g, "");

function exerciseRunner(list, onFinish) {
  const box = h("div", { class: "stack" });
  let i = 0, right = 0, scored = 0;

  function frame(ex, body, settle) {
    return [
      h("div", { class: "row between" }, h("span", { class: "muted" }, `Ejercicio ${i + 1} de ${list.length}`)),
      h("div", { class: "bar" }, h("i", { style: `width:${pct(i, list.length)}%` })),
      body
    ];
  }
  function next(correct) {
    if (correct !== null) { scored++; if (correct) right++; }
    i++; step();
  }
  function settleWith(host, correct, explain) {
    host.querySelectorAll("button, input").forEach(b => { b.disabled = true; });
    const fb = host.querySelector(".feedback");
    fb.className = "feedback " + (correct === null ? "" : correct ? "ok" : "bad");
    fb.textContent = correct === null ? "" : correct ? "¡Correcto!" : explain || "Casi. Revisa la respuesta.";
    if (correct !== null) fb.classList.add(correct ? "pulse" : "shake");
    host.append(h("button", { class: "btn primary", type: "button", onclick: () => next(correct) }, i + 1 >= list.length ? "Ver resultado" : "Siguiente"));
  }

  const builders = {
    choice(ex, host) {
      const opts = h("div", { class: "opts" }, ex.options.map((o, idx) => h("button", {
        class: "opt", type: "button",
        onclick: ev => {
          const ok = idx === ex.answer;
          ev.currentTarget.classList.add(ok ? "ok" : "bad");
          if (!ok) opts.children[ex.answer].classList.add("ok");
          settleWith(host, ok, `Era: ${ex.options[ex.answer]}`);
        }
      }, o)));
      return [h("h3", {}, ex.question), opts];
    },
    listen(ex, host) {
      const nodes = builders.choice(ex, host);
      return [h("div", { class: "row" }, speakBtn(ex.audio, "Escuchar") || h("span", { class: "notice warn" }, "Tu navegador no tiene voz. Frase: " + ex.audio)), ...nodes];
    },
    tiles(ex, host) {
      const chosen = [], pool = shuffle(ex.tiles.map((t, idx) => ({ t, idx })));
      const line = h("div", { class: "answer-line" }), bank = h("div", { class: "row" });
      const checkBtn = h("button", { class: "btn primary", type: "button", onclick: () => {
        const ok = chosen.length === ex.answer.length && chosen.every((c, k) => c.t === ex.answer[k]);
        settleWith(host, ok, "Orden correcto: " + ex.answer.join(" "));
      } }, "Comprobar");
      const draw = () => {
        line.replaceChildren(...chosen.map(c => h("button", { class: "tilebtn", type: "button", onclick: () => { chosen.splice(chosen.indexOf(c), 1); draw(); } }, c.t)));
        bank.replaceChildren(...pool.map(c => h("button", { class: "tilebtn", type: "button", disabled: chosen.includes(c), onclick: () => { chosen.push(c); draw(); } }, c.t)));
      };
      draw();
      return [h("h3", {}, "Ordena la frase: " + ex.prompt), line, bank, checkBtn];
    },
    romaji(ex, host) {
      const input = h("input", { class: "input", type: "text", autocomplete: "off", autocapitalize: "off", "aria-label": `Respuesta en ${LANG.rom}` });
      const go = () => settleWith(host, normRomaji(input.value) === normRomaji(ex.answer), "Respuesta: " + ex.answer);
      input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
      return [h("h3", {}, `Escribe en ${LANG.rom}:`), h("div", { class: "prompt small jp" }, ex.prompt), input, h("button", { class: "btn primary", type: "button", onclick: go }, "Comprobar")];
    },
    write(ex, host) {
      const input = h("input", { class: "input jp", type: "text", autocomplete: "off", "aria-label": `Respuesta en ${LANG.adj}`, lang: LANG.code });
      const go = () => settleWith(host, ex.accept.map(normJa).includes(normJa(input.value)), "Una forma válida: " + ex.accept[0]);
      input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
      return [h("h3", {}, ex.prompt), h("div", { class: "row" }, ex.audio ? speakBtn(ex.audio, "Escuchar") : null, ex.hint ? h("span", { class: "muted" }, "Pista: " + ex.hint) : null), input, h("button", { class: "btn primary", type: "button", onclick: go }, "Comprobar")];
    },
    speak(ex, host) {
      return [h("h3", {}, "Dilo en voz alta"), h("div", { class: "prompt small jp" }, ex.ja), h("p", { class: "muted" }, `${ex.romaji} · ${ex.es}`),
        h("div", { class: "row" }, speakBtn(ex.ja, "Escuchar")), h("p", { class: "notice" }, "La práctica con micrófono está en la app del celular. Aquí solo la escuchas."),
        h("button", { class: "btn primary", type: "button", onclick: () => settleWith(host, null) }, "Continuar")];
    }
  };

  function step() {
    box.replaceChildren();
    if (i >= list.length) {
      const p = pct(right, scored);
      if (scored && p >= PASS) setTimeout(confetti, 200);
      box.append(h("div", { class: "result pop" },
        scored ? ring(p, p + " %", `${right} de ${scored}`, 150) : h("h2", {}, "Listo"),
        scored ? h("h2", {}, p >= PASS ? "¡Muy bien!" : "Sigue practicando") : null,
        h("button", { class: "btn", type: "button", onclick: () => { i = 0; right = 0; scored = 0; step(); } }, "Repetir")));
      if (onFinish) onFinish(scored ? p : null);
      return;
    }
    const ex = list[i], builder = builders[ex.type];
    if (!builder) { i++; step(); return; }
    const host = h("div", { class: "stack" });
    host.append(...builder(ex, host), h("div", { class: "feedback", "aria-live": "polite" }));
    box.append(...frame(ex, host), );
  }
  step();
  return box;
}

/* ---------- comunidades: funciones de datos ---------- */
const nameOf = id => (id && id === S.uid ? "Tú" : S.names[id] || "Estudiante");
async function loadNames(ids) {
  const need = [...new Set(ids.filter(id => id && !S.names[id] && id !== "sistema"))];
  if (!need.length || !S.user || !S.user.profiles) return false;
  try {
    const ps = await S.user.profiles(need);
    let changed = false;
    for (const id of need) if (ps && ps[id] && ps[id].name) { S.names[id] = ps[id].name; changed = true; }
    return changed;
  } catch { return false; }
}
const fmtTime = ts => { try { return new Date(ts).toLocaleString("es-BO", { dateStyle: "medium", timeStyle: "short" }); } catch { return ""; } };
async function dbWrite(label, fn) {
  try { await fn(); return true; } catch (e) { toast(`No se pudo ${label}. ${e && e.code === "invalid_argument" ? "Tu rol no lo permite." : "Inténtalo otra vez."}`); return false; }
}
const memberDoc = cid => `memberships/${cid}__${S.uid}`;
const isMember = cid => S.members.some(m => m.communityId === cid && m.userId === S.uid);
const membersOf = cid => S.members.filter(m => m.communityId === cid).length;

/* ---------- registro de resultados ---------- */
function recordQuiz(unitId, results) {
  const ok = results.filter(r => r.ok).length, p = pct(ok, results.length);
  const first = !S.progress.best[unitId];
  S.progress.quizzes++;
  if (p > (S.progress.best[unitId] || 0)) S.progress.best[unitId] = p;
  for (const r of results) {
    const c = S.progress.chars[r.char] || (S.progress.chars[r.char] = { ok: 0, ko: 0 });
    if (r.ok) c.ok++; else c.ko++;
  }
  saveProgress();
  const gained = ok * 5 + (p >= PASS && first ? 20 : 0);
  if (p === 100) S.meta.n.perfect++;
  addXP(gained, "quizzes");
  return { p, gained };
}
function recordWriting(char, mistakes) {
  const w = S.progress.writing[char] || (S.progress.writing[char] = { n: 0, mistakes: 0 });
  w.n++; w.mistakes += mistakes;
  saveProgress(); addXP(8, "writes");
}
function recordLesson(id, p) {
  const was = S.progress.lessons[id] || 0;
  if (p > was) { S.progress.lessons[id] = p; saveProgress(); }
  const passedNow = p >= PASS && was < PASS;
  if (passedNow) S.meta.n.lessons++;
  addXP(Math.ceil(p / 5) + (passedNow ? 15 : 0));
}

/* ---------- vistas ---------- */
const routeList = () => [
  ["inicio", "Inicio", "家"], ["abecedarios", "Abecedarios", LANG.abc], ["practica", "Practicar", "練"],
  ...(LANG.strokes ? [["escribir", "Escribir", "書"]] : []),
  ["repaso", "Repaso", "復"], ["lecciones", "Lecciones", "課"], ["teoria", "Teoría", "理"], ["vocabulario", "Vocabulario", "辞"],
  ["coloquial", "Coloquial", "話"], ...(LANG.stories ? [["cuentos", "Cuentos", "物"]] : []),
  ["progreso", "Progreso", "進"], ["comunidades", "Comunidades", "輪"], ["admin", "Administración", "管", true]
];
let ROUTES = routeList();
const VIEWS = {};
let renderToken = 0, animateNext = true;

function applyTheme() {
  const t = S.meta.theme;
  if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
}
function cycleTheme() {
  S.meta.theme = S.meta.theme === "auto" ? "dark" : S.meta.theme === "dark" ? "light" : "auto";
  applyTheme(); saveMeta(); renderChrome();
}
const themeLabel = () => ({ auto: "Tema: auto", dark: "Tema: oscuro", light: "Tema: claro" })[S.meta.theme] || "Tema: auto";

function langCard(l, onPick, current) {
  return h("button", { class: "langcard", type: "button", style: `--a:${l.hue[0]};--b:${l.hue[1]}`, "aria-pressed": current === l.code, onclick: () => onPick(l.code) },
    h("span", { class: "lc-glyph jp", lang: l.code }, l.native),
    h("span", { class: "lc-text" }, h("b", {}, l.name), h("small", {}, l.blurb)),
    current === l.code ? h("span", { class: "lc-check", "aria-hidden": "true" }, "✓") : null);
}
function openLangModal() {
  openModal(h("h2", {}, "Idioma que estudias"), h("p", { class: "muted" }, "Cada idioma guarda su propio progreso. Tu racha y tu nivel son de toda la cuenta."),
    h("div", { class: "stack" }, Object.values(LANGS).map(l => langCard(l, code => { closeModal(); setLang(code); }, LANG.code))),
    h("button", { class: "btn small", onclick: closeModal }, "Cerrar"));
}
function showWelcome() {
  const w = h("div", { id: "welcome", role: "dialog", "aria-modal": "true", "aria-label": "Elige tu idioma" },
    h("div", { class: "w-in" },
      h("div", { class: "brand big-brand" }, h("i", { "aria-hidden": "true", class: "jp" }, "話"), "Speakeasy"),
      h("h1", {}, "¿Qué idioma quieres aprender?"),
      h("p", { class: "muted" }, "Podrás cambiarlo cuando quieras desde la barra lateral."),
      h("div", { class: "stack" }, Object.values(LANGS).map(l => langCard(l, code => { w.classList.add("bye"); setTimeout(() => w.remove(), 350); setLang(code); }, null)))));
  document.body.append(w);
}
async function setLang(code) {
  if (!LANGS[code]) return;
  cleanupWrite();
  LANG = LANGS[code]; UNITS = UNITS_BY[code]; ROUTES = routeList();
  lsSet(LANG_KEY, code); document.documentElement.dataset.lang = code;
  S.quiz = null; S.write = null; S.lesson = null; S.topic = null; S.review = null; S.story = null; S.preset = null; S.vocabQ = ""; S.abcTab = LANG.tabs[0][0];
  loadLocal(); await loadRemoteProgress();
  S.meta.langs[code] = S.meta.langs[code] || 0; saveMeta();
  animateNext = true; S.route = "inicio";
  if (location.hash === "#inicio") render(); else location.hash = "#inicio";
}

function renderChrome() {
  $("#nav").replaceChildren(...ROUTES.filter(r => !r[3] || S.admin).map(([id, label, glyph], i) =>
    h("a", { href: "#" + id, style: `--i:${i}`, "aria-current": S.route === id ? "page" : null }, h("b", { class: "jp", lang: LANG.code, "aria-hidden": "true" }, glyph), label)));
  const role = S.status === "connecting" ? ["Conectando…", "off"] : !S.db ? ["Modo local", "off"] : S.admin ? ["Administrador", "admin"] : S.canWrite ? ["Estudiante", ""] : ["Solo lectura", "off"];
  const st = streak(), into = S.meta.xp % XP_LEVEL;
  $("#who").replaceChildren(
    h("button", { class: "langbtn", type: "button", onclick: openLangModal, "aria-label": "Cambiar de idioma" }, h("b", { class: "jp", lang: LANG.code }, LANG.native), h("span", {}, "Cambiar ▾")),
    h("div", { class: "mini" },
      h("span", { class: "flame" + (st ? " on" : ""), title: "Días seguidos" }, h("b", { class: "jp" }, "炎"), st),
      h("span", { class: "lvl", title: `${S.meta.xp} XP en total` }, `Nivel ${level()}`)),
    h("div", { class: "bar thin", "aria-hidden": "true" }, h("i", { style: `width:${pct(into, XP_LEVEL)}%` })),
    h("div", { class: "row between" },
      h("span", { class: "badge " + role[1] }, role[0]),
      h("button", { class: "linkbtn", type: "button", onclick: cycleTheme }, themeLabel())),
    h("span", { class: "muted small" }, !S.db && S.status !== "connecting" ? "Tu progreso queda en este navegador." : S.uid ? nameOf(S.uid) + " · en línea" : ""));
}
function skeleton() {
  return h("div", { class: "skel", "aria-hidden": "true" }, h("i", { class: "s1" }), h("i", { class: "s2" }), h("div", { class: "grid" }, [0, 1, 2].map(() => h("i", { class: "s3" }))));
}
async function render() {
  const token = ++renderToken;
  S.quizKey = null;
  if (!ROUTES.some(r => r[0] === S.route)) S.route = "inicio";
  renderChrome();
  const view = $("#view");
  const fn = VIEWS[S.route] || VIEWS.inicio;
  const slow = setTimeout(() => { if (token === renderToken && animateNext) view.replaceChildren(skeleton()); }, 140);
  let node;
  try { node = await fn(); } catch (e) { node = h("div", { class: "notice warn" }, "No se pudo cargar esta sección. " + (e && e.message ? e.message : "")); }
  clearTimeout(slow);
  if (token !== renderToken) return;
  view.dataset.anim = animateNext ? "1" : "0";
  animateNext = false;
  view.replaceChildren(node);
  view.querySelectorAll(".grid, .tiles, .stack, .heat, .ach-grid").forEach(g => [...g.children].slice(0, 24).forEach((c, i) => c.style.setProperty("--i", i)));
}
function go(route) { animateNext = true; if (location.hash === "#" + route) render(); else location.hash = "#" + route; }
window.addEventListener("hashchange", () => {
  const r = location.hash.slice(1);
  if (ROUTES.some(x => x[0] === r)) { S.route = r; animateNext = true; if (r !== "escribir") cleanupWrite(); render(); window.scrollTo(0, 0); }
});
document.addEventListener("keydown", e => { if (S.quizKey && !e.metaKey && !e.ctrlKey && !e.altKey && !typingNow()) S.quizKey(e); });
const head = (title, text) => h("div", { class: "page-head" }, h("h1", {}, title), text ? h("p", {}, text) : null);

/* ---- repaso: tarjetas con repetición espaciada ---- */
const SRS_DAYS = [0, 1, 2, 4, 8, 16];
const today = () => Math.floor(Date.now() / 864e5);
async function reviewPool() {
  const cards = [];
  for (const u of UNITS.filter(x => unlocked(x.requires))) {
    for (const c of await unitChars(u)) cards.push({ key: "c:" + c.char, front: c.char, say: c.char, back: c.romaji, extra: `${c.word} · ${c.wordReading} — ${c.meaning}`, kind: "carácter" });
  }
  for (const v of await allVocab()) {
    if (!unlocked(v.requiresUnit)) continue;
    cards.push({ key: "v:" + v.ja, front: v.ja, say: v.ja, back: v.es, extra: `${v.romaji} · ${v.usage}`, kind: "palabra" });
  }
  const seen = new Set();
  return cards.filter(c => (seen.has(c.key) ? false : seen.add(c.key)));
}
const isDue = c => { const e = S.progress.srs[c.key]; return !e || e.due <= today(); };

/* inicio */
VIEWS.inicio = async () => {
  const passed = UNITS.filter(u => isPassed(u.id)).length;
  const next = UNITS.find(u => !isPassed(u.id) && unlocked(u.requires));
  const lessonsDone = Object.values(S.progress.lessons).filter(p => p >= PASS).length;
  const pool = await reviewPool(), due = pool.filter(isDue), learned = pool.length - due.filter(c => !S.progress.srs[c.key]).length;
  const goal = xpToday(), st = streak();
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return { d, xp: (S.meta.days[dayKey(d)] || {}).xp || 0 }; });
  const names = ["D", "L", "M", "X", "J", "V", "S"];
  const cta = next
    ? h("button", { class: "btn hero-btn", onclick: () => { S.preset = { unitId: next.id }; go("practica"); } }, `Practicar: ${next.title}`)
    : h("button", { class: "btn hero-btn", onclick: () => go("lecciones") }, "Seguir con las lecciones");
  return h("div", { class: "home" },
    h("section", { class: "hero", style: `--a:${LANG.hue[0]};--b:${LANG.hue[1]}` },
      h("span", { class: "hero-glyph jp", lang: LANG.code, "aria-hidden": "true" }, LANG.glyph),
      h("span", { class: "hero-glyph g2 jp", lang: LANG.code, "aria-hidden": "true" }, LANG.abc),
      h("p", { class: "eyebrow" }, `${LANG.name} · nivel ${level()}`),
      h("h1", {}, `Aprende ${LANG.tag} como se habla de verdad`),
      h("p", {}, "Alfabeto, lecciones con diálogos, voz y repaso espaciado. Tu avance se guarda en tu cuenta."),
      h("div", { class: "row" }, cta, h("button", { class: "btn hero-ghost", onclick: openLangModal }, "Cambiar de idioma"))),
    S.status !== "connecting" && !S.db ? h("div", { class: "notice warn", style: "margin-top:18px" }, "Estás en modo local. Para guardar tu progreso en línea y usar las comunidades, abre esta página con tu cuenta.") : null,
    h("div", { class: "grid dash" },
      h("div", { class: "card center" }, ring(pct(goal, DAILY_GOAL), `${Math.min(goal, DAILY_GOAL)}`, `de ${DAILY_GOAL} XP hoy`), h("h3", {}, "Meta diaria"), h("p", {}, goal >= DAILY_GOAL ? "¡Meta cumplida!" : "Practica un poco para completarla.")),
      h("div", { class: "card" }, h("div", { class: "row" }, h("span", { class: "flame big-flame" + (st ? " on" : "") }, h("b", { class: "jp" }, "炎")), num(st)), h("h3", {}, st === 1 ? "día de racha" : "días de racha"),
        h("div", { class: "week" }, week.map(w => h("span", { class: "wd" + (w.xp ? " on" : ""), title: `${w.xp} XP` }, h("i", {}), names[w.d.getDay()])))),
      h("div", { class: "card" }, num(`${S.meta.xp}` * 1), h("h3", {}, "XP total"), h("div", { class: "bar" }, h("i", { style: `width:${pct(S.meta.xp % XP_LEVEL, XP_LEVEL)}%` })), h("p", {}, `${XP_LEVEL - (S.meta.xp % XP_LEVEL)} XP para el nivel ${level() + 1}`)),
      h("div", { class: "card" }, h("span", { class: "big" }, `${passed}/${UNITS.length}`), h("h3", {}, "Etapas aprobadas"), h("p", {}, "Se aprueba una etapa con 80 % o más.")),
      h("div", { class: "card" }, h("span", { class: "big" }, `${lessonsDone}/${LANG.lessons}`), h("h3", {}, "Lecciones superadas"), h("p", {}, "Con 80 % o más en sus ejercicios.")),
      h("div", { class: "card" }, num(S.progress.quizzes), h("h3", {}, "Prácticas hechas"), h("p", {}, "Cada ronda de preguntas cuenta."))),
    h("div", { class: "section" },
      h("h2", {}, "Sigue por aquí"),
      h("div", { class: "grid" },
        next
          ? h("div", { class: "card accent" }, h("h3", {}, next.title), h("p", {}, "Es tu siguiente etapa. Practícala hasta llegar a 80 %."),
              h("div", { class: "row" },
                h("button", { class: "btn primary", onclick: () => { S.preset = { unitId: next.id }; go("practica"); } }, "Practicar"),
                h("button", { class: "btn", onclick: () => go("abecedarios") }, "Ver caracteres")))
          : h("div", { class: "card accent" }, h("h3", {}, "Terminaste todas las etapas del alfabeto"), h("p", {}, "Sigue con las lecciones, el repaso y la teoría.")),
        h("div", { class: "card" }, h("h3", {}, due.length ? `${Math.min(due.length, 15)} tarjetas para repasar` : "Repaso al día"),
          h("p", {}, due.length ? "El repaso espaciado te las muestra justo cuando estás por olvidarlas." : `Ya conoces ${learned} tarjetas. Vuelve mañana o abre más etapas.`),
          h("button", { class: "btn small primary", disabled: !due.length, onclick: () => { S.review = null; go("repaso"); } }, "Repasar ahora")))),
    h("div", { class: "section" },
      h("h2", {}, "Explora"),
      h("div", { class: "grid" }, [["lecciones", "Lecciones", "Vocabulario, diálogos y ejercicios."], ["teoria", "Teoría", "Reglas explicadas con ejemplos."], ["vocabulario", "Vocabulario", "Busca palabras y escúchalas."], ["coloquial", "Coloquial", "Expresiones del día a día."], ["comunidades", "Comunidades", "Estudia con otras personas."]]
        .filter(([r]) => ROUTES.some(x => x[0] === r)).map(([r, t, d]) => h("button", { class: "card tilecard", onclick: () => go(r) }, h("b", { class: "jp", lang: LANG.code }, ROUTES.find(x => x[0] === r)[2]), h("h3", {}, t), h("p", {}, d))))));
};

/* abecedarios */
VIEWS.abecedarios = async () => {
  const tabs = h("div", { class: "row", role: "group", "aria-label": "Escritura" },
    LANG.tabs.map(([id, label]) => h("button", { class: "chip", "aria-pressed": S.abcTab === id, onclick: () => { S.abcTab = id; render(); } }, label)));
  const root = h("div", {}, head("Abecedarios", `Toca un carácter para ver su palabra de ejemplo y oírlo${LANG.strokes ? " y practicar sus trazos" : ""}.`), LANG.tabs.length > 1 ? tabs : null);
  if (S.abcTab === "kanji" && LANG.kanji) {
    const groups = await kanjiGroups();
    const all = groups.flatMap(g => g.kanji);
    root.append(h("div", { class: "section" },
      h("div", { class: "row between" }, h("p", { class: "muted" }, `${all.length} kanji de N5.`),
        h("button", { class: "btn small", onclick: () => startWrite("Todos los kanji", all.map(k => ({ text: k.char, hint: k.meaning }))) }, "Escribir todos")),
      groups.map(g => h("div", { class: "stack" },
        h("div", { class: "row between" }, h("h2", {}, `${g.title} (${g.kanji.length})`),
          h("button", { class: "btn small", onclick: () => startWrite(g.title, g.kanji.map(k => ({ text: k.char, hint: k.meaning }))) }, "Escribir")),
        h("div", { class: "grid" }, g.kanji.map(k => h("div", { class: "card" },
          h("div", { class: "row between" }, h("span", { class: "jp", style: "font-size:44px;font-weight:800;line-height:1" }, k.char), speakBtn(k.wordReading, "Escuchar")),
          h("h3", {}, k.meaning),
          h("p", {}, `On: ${k.onyomi} · Kun: ${k.kunyomi}`),
          h("p", {}, h("span", { class: "jp" }, `${k.word} (${k.wordReading})`), ` · ${k.wordMeaning}`))))))));
    return root;
  }
  for (const u of UNITS.filter(x => x.script === S.abcTab)) {
    const sec = h("div", { class: "section" });
    const open = unlocked(u.requires);
    const chars = open ? await unitChars(u) : [];
    const best = S.progress.best[u.id] || 0;
    sec.append(h("div", { class: "row between" }, h("div", {}, h("h2", {}, u.title), best ? h("span", { class: "badge " + (best >= PASS ? "" : "off") }, `Mejor: ${best} %`) : null),
      open ? h("div", { class: "row" },
        h("button", { class: "btn small", onclick: () => { S.preset = { unitId: u.id }; go("practica"); } }, "Practicar"),
        LANG.strokes ? h("button", { class: "btn small", onclick: () => startWrite(u.title, chars.map(c => ({ text: c.char, hint: c.romaji }))) }, "Escribir") : null) : null));
    sec.append(open
      ? h("div", { class: "tiles" }, chars.map(c => h("button", { class: "tile", onclick: () => charModal(c) }, h("b", { class: "jp", lang: LANG.code }, c.char), h("span", {}, c.romaji))))
      : h("div", { class: "notice lock" }, `Completa «${unitById(u.requires).title}» con al menos ${PASS} % para desbloquear.`));
    root.append(sec);
  }
  return root;
};
function charModal(c) {
  openModal(
    h("div", { class: "big-char", lang: LANG.code }, c.char),
    h("h2", { style: "text-align:center;color:var(--violet)" }, c.romaji),
    h("p", { style: "text-align:center" }, h("span", { class: "jp", style: "font-size:20px;font-weight:700" }, `${c.word} · ${c.wordReading}`), h("br"), h("span", { class: "muted" }, c.meaning)),
    h("div", { class: "row" },
      speakBtn(c.char, "Escuchar"),
      LANG.strokes ? h("button", { class: "btn small primary", onclick: () => { closeModal(); startWrite(c.char, [{ text: c.char, hint: c.romaji }]); } }, "Practicar trazos") : null,
      h("button", { class: "btn small", onclick: closeModal }, "Cerrar")));
}

/* practicar */
VIEWS.practica = async () => {
  if (S.quiz && S.quiz.screen !== "setup") return quizScreen();
  const preset = S.preset && S.preset.unitId; S.preset = null;
  const first = UNITS.find(u => unlocked(u.requires)) || UNITS[0];
  const sel = S.quiz && S.quiz.setup && unitById(S.quiz.setup.unitId) ? S.quiz.setup : { unitId: preset || first.id, mode: "k2r" };
  if (preset) sel.unitId = preset;
  S.quiz = { screen: "setup", setup: sel };
  const modes = [["k2r", `Carácter → ${LANG.rom}`], ["r2k", `${LANG.rom[0].toUpperCase() + LANG.rom.slice(1)} → carácter`], ["listen", `Escuchar → ${LANG.rom}`]].filter(m => m[0] !== "listen" || canSpeak);
  return h("div", {},
    head("Practicar", "Diez preguntas por ronda. Tu mejor resultado decide si la siguiente etapa se abre."),
    h("div", { class: "stack" },
      h("h2", {}, "Etapa"),
      h("div", { class: "row" }, UNITS.map(u => h("button", { class: "chip", "aria-pressed": sel.unitId === u.id, disabled: !unlocked(u.requires), onclick: () => { sel.unitId = u.id; render(); } }, `${u.title}${isPassed(u.id) ? " ✓" : ""}`))),
      h("h2", { style: "margin-top:10px" }, "Modo"),
      h("div", { class: "row" }, modes.map(([id, label]) => h("button", { class: "chip", "aria-pressed": sel.mode === id, onclick: () => { sel.mode = id; render(); } }, label))),
      h("div", {}, h("button", { class: "btn primary", onclick: () => startQuiz(sel.unitId, sel.mode) }, "Empezar"))));
};
async function startQuiz(unitId, mode) {
  const u = unitById(unitId), chars = await unitChars(u), pool = await scriptPool(u.script);
  const picked = shuffle(chars).slice(0, Math.min(10, chars.length));
  const questions = picked.map(c => {
    const field = mode === "r2k" ? "char" : "romaji";
    const wrong = shuffle(pool.filter(p => p[field] !== c[field])).filter((p, i, a) => a.findIndex(q => q[field] === p[field]) === i).slice(0, 3);
    return { c, options: shuffle([c, ...wrong]).map(o => o[field]), answer: c[field] };
  });
  S.quiz = { screen: "quiz", unitId, mode, questions, i: 0, results: [], setup: { unitId, mode } };
  render();
}
function quizScreen() {
  const q = S.quiz;
  if (q.screen === "done") {
    const p = q.percent, passed = p >= PASS;
    const nextUnit = UNITS.find(u => u.requires === q.unitId);
    if (passed) setTimeout(confetti, 250);
    return h("div", { class: "result pop" },
      ring(p, p + " %", `${q.results.filter(r => r.ok).length} de ${q.results.length}`, 168),
      h("h2", {}, p === 100 ? "¡Ronda perfecta!" : passed ? "¡Etapa aprobada!" : "Casi. Necesitas 80 % para aprobar."),
      h("p", { class: "xp-chip" }, `+${q.gained} XP`),
      passed && nextUnit ? h("p", { class: "notice" }, `Se desbloqueó: ${nextUnit.title}.`) : null,
      h("div", { class: "row" },
        h("button", { class: "btn primary", onclick: () => startQuiz(q.unitId, q.mode) }, "Otra ronda"),
        h("button", { class: "btn", onclick: () => { S.quiz = { screen: "setup", setup: q.setup }; render(); } }, "Cambiar etapa o modo")));
  }
  const cur = q.questions[q.i];
  const host = h("div", { class: "stack swap" });
  const fb = h("div", { class: "feedback", "aria-live": "polite" });
  const prompt = q.mode === "r2k" ? h("div", { class: "prompt" }, cur.c.romaji)
    : q.mode === "listen" ? h("div", { class: "prompt small" }, speakBtn(cur.c.char, "Escuchar de nuevo"))
    : h("div", { class: "prompt jp", lang: LANG.code }, cur.c.char);
  let answered = false, nextBtn = null;
  const advance = () => {
    if (q.i + 1 >= q.questions.length) { const r = recordQuiz(q.unitId, q.results); q.percent = r.p; q.gained = r.gained; q.screen = "done"; }
    else q.i++;
    render();
  };
  const pick = (o, btn) => {
    if (answered) return; answered = true;
    const ok = o === cur.answer;
    btn.classList.add(ok ? "ok" : "bad", ok ? "pulse" : "shake");
    [...opts.children].forEach(b => { b.disabled = true; if (b.dataset.v === cur.answer) b.classList.add("ok"); });
    fb.className = "feedback " + (ok ? "ok" : "bad"); fb.textContent = ok ? "¡Correcto!" : `Era «${cur.answer}»`;
    q.results.push({ char: cur.c.char, ok });
    nextBtn = h("button", { class: "btn primary", onclick: advance }, q.i + 1 >= q.questions.length ? "Ver resultado" : "Siguiente");
    host.append(nextBtn); nextBtn.focus();
  };
  const opts = h("div", { class: "opts" }, cur.options.map((o, idx) => h("button", {
    class: "opt" + (q.mode === "r2k" ? " jp-opt" : ""), type: "button", "data-v": o, lang: q.mode === "r2k" ? LANG.code : null,
    onclick: ev => pick(o, ev.currentTarget)
  }, h("kbd", {}, idx + 1), o)));
  S.quizKey = e => {
    if (!answered && /^[1-9]$/.test(e.key) && opts.children[+e.key - 1]) { e.preventDefault(); opts.children[+e.key - 1].click(); }
    else if (answered && (e.key === "Enter" || e.key === " ") && nextBtn && document.activeElement !== nextBtn) { e.preventDefault(); advance(); }
  };
  if (q.mode === "listen") setTimeout(() => speak(cur.c.char), 150);
  host.append(h("div", { class: "bar" }, h("i", { style: `width:${pct(q.i, q.questions.length)}%` })),
    h("span", { class: "muted" }, `Pregunta ${q.i + 1} de ${q.questions.length} · ${unitById(q.unitId).title}`), prompt, opts, fb);
  return h("div", {}, host);
}

/* escribir */
function startWrite(title, targets) { S.write = { title, targets, screen: "load" }; go("escribir"); S.route = "escribir"; render(); }
let activePad = null;
function cleanupWrite() { if (activePad) { activePad.destroy(); activePad = null; } }
VIEWS.escribir = async () => {
  cleanupWrite();
  const w = S.write;
  if (!w) {
    const groups = await kanjiGroups();
    return h("div", {},
      head("Escribir", "Dibuja cada carácter trazo a trazo. Primero con guía y luego de memoria."),
      h("div", { class: "stack" },
        h("h2", {}, "Kana"),
        h("div", { class: "row" }, await Promise.all(UNITS.map(async u => {
          const open = unlocked(u.requires);
          return h("button", { class: "chip", disabled: !open, onclick: async () => { const cs = await unitChars(u); startWrite(u.title, cs.map(c => ({ text: c.char, hint: c.romaji }))); } }, u.title);
        }))),
        h("h2", { style: "margin-top:10px" }, "Kanji"),
        h("div", { class: "row" }, groups.map(g => h("button", { class: "chip", onclick: () => startWrite(g.title, g.kanji.map(k => ({ text: k.char, hint: k.meaning }))) }, g.title)))));
  }
  if (w.screen === "load") {
    const table = await strokeTable();
    w.steps = [];
    for (const t of w.targets) {
      const chars = [...t.text];
      chars.forEach((ch, k) => { if (table[ch]) w.steps.push({ hint: t.hint, part: k + 1, parts: chars.length, char: ch, strokes: table[ch] }); });
    }
    w.i = 0; w.round = 0; w.strokes = 0; w.mistakes = 0; w.hints = 0; w.screen = "play";
  }
  if (!w.steps.length) return h("div", {}, head("Escribir"), h("div", { class: "notice warn" }, "Todavía no hay trazos para estos caracteres."), h("button", { class: "btn", onclick: () => { S.write = null; render(); } }, "Volver"));
  if (w.i >= w.steps.length) {
    const p = pct(w.strokes, w.strokes + w.mistakes);
    return h("div", { class: "result" },
      h("div", { class: "pct", style: `color:${scoreColor(p)}` }, p + " %"),
      h("p", { class: "muted" }, "de trazos acertados a la primera"),
      h("p", {}, `${w.steps.length} caracteres · ${w.strokes} trazos · ${w.mistakes} errores · ${w.hints} pistas`),
      h("div", { class: "row" },
        h("button", { class: "btn primary", onclick: () => { w.screen = "play"; w.i = 0; w.round = 0; w.strokes = 0; w.mistakes = 0; w.hints = 0; render(); } }, "Repetir"),
        h("button", { class: "btn", onclick: () => { S.write = null; render(); } }, "Terminar")),
      h("p", { class: "muted", style: "font-size:13px" }, "Trazos: KanjiVG, © Ulrich Apel (CC BY-SA 3.0)."));
  }
  const step = w.steps[w.i];
  const canvas = h("canvas", { class: "pad", "aria-label": `Zona para escribir ${step.char}` });
  const msg = h("div", { class: "feedback", style: "text-align:center", "aria-live": "polite" });
  const wrap = h("div", { class: "pad-wrap" },
    h("div", { class: "bar", style: "width:min(100%,400px)" }, h("i", { style: `width:${pct(w.i * 2 + w.round, w.steps.length * 2)}%` })),
    h("h2", { style: "color:var(--violet);font-size:28px" }, step.hint),
    h("span", { class: "muted" }, `${w.round === 0 ? "Sigue la guía" : "Ahora de memoria"}${step.parts > 1 ? ` · parte ${step.part} de ${step.parts}` : ""} · ${w.i + 1} de ${w.steps.length}`),
    canvas, msg,
    h("div", { class: "row" },
      h("button", { class: "btn small", onclick: () => activePad && activePad.demo() }, "Ver orden"),
      h("button", { class: "btn small", onclick: () => activePad && activePad.hint() }, "Pista"),
      h("button", { class: "btn small", onclick: () => activePad && activePad.reset() }, "Borrar"),
      h("button", { class: "btn small", onclick: () => { S.write = null; render(); } }, "Salir")));
  setTimeout(() => {
    if (S.route !== "escribir" || S.write !== w || !canvas.isConnected) return;
    activePad = new Pad(canvas, step.strokes, {
      showGuide: w.round === 0, autoDemo: w.round === 0,
      say: (t, cls) => { msg.textContent = t; msg.className = "feedback " + (cls || ""); },
      onDone: r => {
        w.strokes += step.strokes.length; w.mistakes += r.mistakes; w.hints += r.hints;
        if (w.round === 0) w.round = 1; else { recordWriting(step.char, r.mistakes); w.round = 0; w.i++; }
        render();
      }
    });
  }, 0);
  return h("div", {}, head("Escribir", w.title), wrap);
};

/* repaso */
VIEWS.repaso = async () => {
  if (!S.review) {
    const pool = await reviewPool();
    S.review = { cards: shuffle(pool.filter(isDue)).slice(0, 15), i: 0, flipped: false, right: 0, xp: 0 };
  }
  const r = S.review;
  if (!r.cards.length) return h("div", {}, head("Repaso", "Tarjetas que vuelven justo antes de olvidarlas."), h("div", { class: "notice" }, "No tienes tarjetas pendientes. Practica una etapa nueva o vuelve mañana."));
  if (r.i >= r.cards.length) {
    const p = pct(r.right, r.cards.length);
    if (p >= PASS) setTimeout(confetti, 250);
    return h("div", { class: "result pop" }, ring(p, p + " %", `${r.right} de ${r.cards.length}`, 168), h("h2", {}, "Repaso terminado"),
      h("p", { class: "xp-chip" }, `+${r.xp} XP`),
      h("div", { class: "row" }, h("button", { class: "btn primary", onclick: () => { S.review = null; render(); } }, "Otra tanda"), h("button", { class: "btn", onclick: () => go("inicio") }, "Volver al inicio")));
  }
  const c = r.cards[r.i];
  const flip = () => { r.flipped = !r.flipped; card.classList.toggle("flipped", r.flipped); actions.hidden = !r.flipped; if (r.flipped) speak(c.say); };
  const grade = ok => {
    const e = S.progress.srs[c.key] || { box: 0, due: 0 };
    e.box = ok ? Math.min(5, e.box + 1) : 1; e.due = today() + SRS_DAYS[e.box];
    S.progress.srs[c.key] = e; if (ok) r.right++;
    r.xp += 3; saveProgress(); addXP(3, "reviews");
    r.i++; r.flipped = false; render();
  };
  const card = h("button", { class: "flipcard" + (r.flipped ? " flipped" : ""), type: "button", onclick: flip, "aria-label": "Voltear tarjeta" },
    h("span", { class: "flip-in" },
      h("span", { class: "face front" }, h("small", {}, c.kind), h("b", { class: "jp", lang: LANG.code }, c.front), h("small", {}, "Toca para voltear")),
      h("span", { class: "face back" }, h("b", {}, c.back), h("small", {}, c.extra))));
  const actions = h("div", { class: "row center-row", hidden: !r.flipped },
    h("button", { class: "btn danger", onclick: () => grade(false) }, h("kbd", {}, 1), "Otra vez"), h("button", { class: "btn primary", onclick: () => grade(true) }, h("kbd", {}, 2), "Lo sabía"));
  S.quizKey = e => {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
    else if (r.flipped && e.key === "1") grade(false); else if (r.flipped && e.key === "2") grade(true);
  };
  return h("div", {}, head("Repaso", "Voltea la tarjeta, di la respuesta y marca si la sabías. Las que fallas vuelven pronto."),
    h("div", { class: "bar" }, h("i", { style: `width:${pct(r.i, r.cards.length)}%` })),
    h("p", { class: "muted", style: "margin:8px 0 14px" }, `Tarjeta ${r.i + 1} de ${r.cards.length} · Espacio para voltear, 1 y 2 para responder`),
    h("div", { class: "swap" }, card, actions));
};

/* vocabulario */
VIEWS.vocabulario = async () => {
  const vocab = await allVocab();
  const list = h("div", { class: "vocab-list" });
  const input = h("input", { class: "input", type: "search", placeholder: "Buscar por palabra, lectura o significado", "aria-label": "Buscar vocabulario", value: S.vocabQ });
  const count = h("span", { class: "muted" });
  const fill = () => {
    const q = input.value.trim().toLowerCase(); S.vocabQ = input.value;
    const rows = vocab.filter(v => !q || [v.ja, v.romaji, v.es, v.usage].some(x => String(x || "").toLowerCase().includes(q)));
    count.textContent = `${rows.length} de ${vocab.length} palabras`;
    list.replaceChildren(...rows.slice(0, 200).map(v => {
      const open = unlocked(v.requiresUnit);
      return h("div", { class: "vocab" + (open ? "" : " locked") }, h("span", { class: "jp", lang: LANG.code }, v.ja), h("span", {}, v.es),
        h("small", {}, `${v.romaji} · ${v.lesson}`), open ? speakBtn(v.ja) : h("span", { class: "badge off" }, "Bloqueada"));
    }));
    if (!rows.length) list.append(h("div", { class: "notice" }, "No hay resultados."));
  };
  input.addEventListener("input", fill); fill();
  return h("div", {}, head("Vocabulario", `Todas las palabras de las lecciones de ${LANG.tag}. Las de lecciones bloqueadas se ven pero no se pueden oír.`),
    h("div", { class: "stack" }, input, count, list));
};

/* coloquial */
VIEWS.coloquial = async () => {
  const d = await getJSON(dataPath("expresiones.json"));
  const regs = ["todas", ...new Set(d.expressions.map(e => e.register))];
  const sel = S.regFilter || "todas";
  const list = d.expressions.filter(e => sel === "todas" || e.register === sel);
  return h("div", {}, head("Coloquial", "Lo que se dice de verdad, con cuándo usarlo y con quién evitarlo."),
    h("div", { class: "row", role: "group", "aria-label": "Registro" }, regs.map(r => h("button", { class: "chip", "aria-pressed": sel === r, onclick: () => { S.regFilter = r; render(); } }, r[0].toUpperCase() + r.slice(1)))),
    h("div", { class: "grid wide", style: "margin-top:18px" }, list.map(e => {
      const more = h("div", { class: "more", hidden: true },
        h("p", {}, h("b", {}, "Literal: "), e.literal), h("p", {}, h("b", {}, "Úsala cuando: "), e.useWhen),
        e.avoidWith && e.avoidWith.length ? h("p", {}, h("b", {}, "Evítala con: "), e.avoidWith.join(", ")) : null,
        h("div", { class: "ex" }, h("span", { class: "jp", lang: LANG.code }, e.example.ja), h("small", {}, e.example.es), speakBtn(e.example.ja)));
      return h("div", { class: "card expr" },
        h("div", { class: "row between" }, h("span", { class: "badge reg-" + e.register }, e.register), speakBtn(e.phrase)),
        h("b", { class: "jp expr-phrase", lang: LANG.code }, e.phrase), h("small", { class: "muted" }, e.romaji), h("h3", {}, e.meaning),
        more, h("button", { class: "btn small", "aria-expanded": "false", onclick: ev => { more.hidden = !more.hidden; ev.currentTarget.setAttribute("aria-expanded", String(!more.hidden)); ev.currentTarget.textContent = more.hidden ? "Ver más" : "Ver menos"; } }, "Ver más"));
    })));
};

/* cuentos (solo japonés) */
VIEWS.cuentos = async () => {
  const d = await getJSON(dataPath("cuentos.json"));
  if (S.story) {
    const st = d.stories.find(x => x.id === S.story);
    if (st) {
      let showR = false, showE = true;
      const body = h("div", { class: "story" });
      const fill = () => body.replaceChildren(...st.lines.map(l => h("div", { class: "line story-line" }, h("span", { class: "jp", lang: LANG.code }, l.ja), showR ? h("small", {}, l.romaji) : null, showE ? h("small", { class: "es" }, l.es) : null, speakBtn(l.ja, "▶"))));
      fill();
      return h("div", {}, h("div", { class: "row" }, h("button", { class: "btn small", onclick: () => { S.story = null; render(); } }, "← Cuentos")), head(st.title),
        h("div", { class: "row", style: "margin-bottom:14px" },
          h("button", { class: "chip", "aria-pressed": "false", onclick: ev => { showR = !showR; ev.currentTarget.setAttribute("aria-pressed", String(showR)); fill(); } }, "Romaji"),
          h("button", { class: "chip", "aria-pressed": "true", onclick: ev => { showE = !showE; ev.currentTarget.setAttribute("aria-pressed", String(showE)); fill(); } }, "Traducción"),
          canSpeak ? h("button", { class: "btn small", onclick: () => speak(st.lines.map(l => l.ja).join(" ")) }, "▶ Escuchar todo") : null), body);
    }
  }
  return h("div", {}, head("Cuentos", "Cuentos cortos en hiragana para leer, escuchar y entender sin diccionario."),
    h("div", { class: "grid" }, d.stories.map(st => {
      const open = unlocked(st.requiresUnit);
      return h("div", { class: "card" }, h("h3", {}, st.title), h("p", {}, open ? `${st.lines.length} frases.` : `Requiere «${(unitById(st.requiresUnit) || {}).title || st.requiresUnit}».`),
        h("button", { class: "btn small primary", disabled: !open, onclick: () => { S.story = st.id; render(); window.scrollTo(0, 0); } }, "Leer"));
    })));
};

/* lecciones */
VIEWS.lecciones = async () => {
  const lessons = await allLessons();
  if (S.lesson) {
    const l = lessons.find(x => x.lessonId === S.lesson);
    if (l) return lessonDetail(l);
  }
  return h("div", {},
    head("Lecciones", `${LANG.lessons} lecciones con vocabulario, diálogos y ejercicios. Cada una se abre al aprobar su etapa del alfabeto.`),
    h("div", { class: "grid" }, lessons.map((l, i) => {
      const open = unlocked(l.requiresUnit), best = S.progress.lessons[l.lessonId];
      return h("div", { class: "card" + (best >= PASS ? " done" : "") },
        h("span", { class: "muted" }, `Lección ${i + 1}`), h("h3", {}, l.title),
        best != null ? h("div", { class: "bar " + (best >= PASS ? "good" : "") }, h("i", { style: `width:${best}%` })) : null,
        h("p", {}, open ? (best != null ? `Mejor resultado: ${best} %` : "Sin intentos todavía.") : `Requiere «${(unitById(l.requiresUnit) || {}).title || "una etapa anterior"}».`),
        h("button", { class: "btn small primary", disabled: !open, onclick: () => { S.lesson = l.lessonId; render(); window.scrollTo(0, 0); } }, "Abrir"));
    })));
};
function lessonDetail(l) {
  const scenes = [];
  for (const d of l.dialogue || []) { let s = scenes.find(x => x.name === d.scene); if (!s) scenes.push(s = { name: d.scene, lines: [] }); s.lines.push(d); }
  return h("div", {},
    h("div", { class: "row" }, h("button", { class: "btn small", onclick: () => { S.lesson = null; render(); } }, "← Lecciones")),
    head(l.title),
    h("div", { class: "section" }, h("h2", {}, "Vocabulario"),
      h("div", {}, (l.vocab || []).map(v => h("div", { class: "vocab" },
        h("span", { class: "jp", lang: LANG.code }, v.ja), h("span", {}, v.es),
        h("small", {}, `${v.romaji} · ${v.usage}`),
        speakBtn(v.ja))))),
    l.kanji ? h("div", { class: "section" }, h("h2", {}, "Kanji de la lección"),
      h("div", { class: "grid" }, l.kanji.map(k => h("div", { class: "card" }, h("span", { class: "jp", style: "font-size:40px;font-weight:800;line-height:1" }, k.char), h("h3", {}, k.meaning), h("p", {}, `On: ${k.onyomi} · Kun: ${k.kunyomi}`), h("p", {}, `${k.word} (${k.wordReading}) · ${k.wordMeaning}`))))) : null,
    l.grammar ? h("div", { class: "section" }, h("h2", {}, "Gramática"), l.grammar.map(g => h("div", { class: "card theory" }, h("h3", {}, g.title), h("p", {}, g.explanation), (g.examples || []).map(exampleNode)))) : null,
    scenes.length ? h("div", { class: "section" }, h("h2", {}, "Diálogos"), scenes.map(s => h("div", { class: "stack" }, h("h3", {}, s.name),
      h("div", { class: "dlg" }, s.lines.map(d => h("div", { class: "line" + (d.speaker === "B" ? " b" : "") }, h("span", { class: "jp", lang: LANG.code }, d.ja), h("small", {}, `${d.romaji} · ${d.es}`), speakBtn(d.ja))))))) : null,
    h("div", { class: "section" }, h("h2", {}, "Ejercicios"), exerciseRunner(l.exercises || [], p => { if (p != null) recordLesson(l.lessonId, p); })));
}
const exampleNode = e => h("div", { class: "ex" + (e.correct === false ? " wrong" : "") }, h("span", { class: "jp", lang: LANG.code }, e.ja), h("small", {}, `${e.romaji} · ${e.es}`), e.note ? h("small", {}, e.note) : null, speakBtn(e.ja));

/* teoría */
VIEWS.teoria = async () => {
  const idx = await getJSON(dataPath("teoria/indice.json"));
  if (S.topic) {
    const t = idx.topics.find(x => x.id === S.topic);
    if (t && t.file) return theoryDetail(t, await getJSON(dataPath("teoria/" + t.file)));
  }
  const cats = [...new Set(idx.topics.map(t => t.category))];
  return h("div", {}, head("Teoría", "Explicaciones breves en español, con ejemplos y errores comunes."),
    cats.map(c => h("div", { class: "section" }, h("h2", {}, c),
      h("div", { class: "grid" }, idx.topics.filter(t => t.category === c).map(t => h("div", { class: "card" }, h("h3", { class: "jp", lang: LANG.code }, t.title), h("p", {}, t.subtitle),
        t.soon ? h("span", { class: "badge off" }, "Próximamente") : h("button", { class: "btn small primary", onclick: () => { S.topic = t.id; render(); window.scrollTo(0, 0); } }, "Leer")))))));
};
function theoryDetail(t, d) {
  const list = (title, arr) => arr && arr.length ? h("div", {}, h("h3", {}, title), h("ul", {}, arr.map(x => h("li", {}, x)))) : null;
  return h("div", {},
    h("div", { class: "row" }, h("button", { class: "btn small", onclick: () => { S.topic = null; render(); } }, "← Teoría")),
    head(d.title),
    d.blocks.map(b => h("div", { class: "section" },
      h("div", { class: "card theory" }, h("h2", {}, b.title), h("p", { style: "color:var(--ink)" }, b.purpose),
        b.pattern ? h("div", { class: "pattern", lang: LANG.code }, b.pattern) : null,
        list("Se usa para", b.uses), list("Evítalo así", b.avoid), list("Errores comunes", b.mistakes),
        b.compareEs ? h("p", { class: "notice" }, b.compareEs) : null,
        b.tip ? h("p", {}, h("b", {}, "Truco: "), b.tip) : null,
        (b.examples || []).map(exampleNode)),
      b.check && b.check.length ? h("div", { class: "card" }, h("h3", {}, "Compruébalo"), exerciseRunner(b.check, null)) : null)));
}

/* progreso */
VIEWS.progreso = async () => {
  const scripts = LANG.tabs.filter(t => t[0] !== "kanji");
  const pools = await Promise.all(scripts.map(async ([id]) => scriptPool(id)));
  const heat = chars => h("div", { class: "heat" }, chars.map(c => {
    const s = S.progress.chars[c.char], total = s ? s.ok + s.ko : 0, acc = total ? pct(s.ok, total) : null;
    return h("div", { class: acc == null ? "" : acc >= 80 ? "g" : acc >= 60 ? "m" : "r", title: acc == null ? "Sin práctica" : `${acc} % de acierto` }, h("span", { class: "jp", lang: LANG.code }, c.char), h("small", {}, c.romaji));
  }));
  const days = Array.from({ length: 84 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (83 - i)); const xp = (S.meta.days[dayKey(d)] || {}).xp || 0; return { d, xp }; });
  const lvl = xp => (xp >= 100 ? 4 : xp >= DAILY_GOAL ? 3 : xp >= 20 ? 2 : xp > 0 ? 1 : 0);
  const earned = ACH.filter(a => S.meta.ach[a[0]]).length;
  return h("div", {},
    head("Tu progreso", "Verde: dominas el carácter. Amarillo: vas bien. Rojo: repásalo. Gris: sin practicar."),
    h("div", { class: "grid" },
      h("div", { class: "card" }, num(S.meta.xp), h("h3", {}, "XP total"), h("p", {}, `Nivel ${level()}`)),
      h("div", { class: "card" }, num(streak()), h("h3", {}, "Días de racha"), h("p", {}, "Estudia hoy para mantenerla.")),
      h("div", { class: "card" }, h("span", { class: "big" }, `${earned}/${ACH.length}`), h("h3", {}, "Logros"), h("p", {}, "Se desbloquean mientras estudias."))),
    h("div", { class: "section" }, h("h2", {}, "Actividad de las últimas 12 semanas"),
      h("div", { class: "cal", role: "img", "aria-label": "Calendario de actividad" }, days.map(x => h("i", { class: "l" + lvl(x.xp), title: `${x.d.toLocaleDateString("es-BO")}: ${x.xp} XP` })))),
    h("div", { class: "section" }, h("h2", {}, "Logros"),
      h("div", { class: "ach-grid" }, ACH.map(([id, glyph, title, desc]) => h("div", { class: "ach" + (S.meta.ach[id] ? " on" : ""), title: desc }, h("b", { class: "jp" }, glyph), h("span", {}, title), h("small", {}, S.meta.ach[id] ? "Desbloqueado" : desc))))),
    h("div", { class: "section" }, h("h2", {}, `Etapas de ${LANG.tag}`),
      h("div", { class: "stack" }, UNITS.map(u => {
        const best = S.progress.best[u.id] || 0;
        return h("div", { class: "card" }, h("div", { class: "row between" }, h("h3", {}, u.title), h("span", { class: "badge " + (isPassed(u.id) ? "" : "off") }, isPassed(u.id) ? "Aprobada" : unlocked(u.requires) ? "En curso" : "Bloqueada")),
          h("div", { class: "bar " + (best >= PASS ? "good" : "") }, h("i", { style: `width:${best}%` })), h("p", {}, `Mejor resultado: ${best} %`));
      }))),
    scripts.map(([, label], i) => h("div", { class: "section" }, h("h2", {}, label), heat(pools[i]))),
    h("div", { class: "section" }, h("h2", {}, "Empezar de cero"),
      h("p", { class: "muted" }, `Borra tu avance en ${LANG.tag}. No toca tus otros idiomas, tu racha ni las comunidades.`),
      h("div", {}, h("button", { class: "btn danger small", onclick: async () => {
        if (await confirmBox(`¿Borrar todo tu progreso en ${LANG.tag}?`, "Borrar")) { S.progress = emptyProgress(); await saveProgress(); render(); toast("Progreso borrado."); }
      } }, "Restablecer progreso"))));
};

/* comunidades */
function draftField(key, props) {
  const el = h(props.tag || "textarea", { class: "input", ...props.attrs });
  el.value = S.drafts[key] || "";
  el.addEventListener("input", () => { S.drafts[key] = el.value; });
  return el;
}
VIEWS.comunidades = async () => {
  if (!S.db) return h("div", {}, head("Comunidades", "Aquí vas a encontrar grupos de estudio, preguntas y avisos."), h("div", { class: "notice warn" }, S.status === "connecting" ? "Conectando con la base de datos…" : "Las comunidades necesitan una sesión iniciada. Abre esta página con tu cuenta."));
  const visible = S.communities.filter(c => !c.archived || S.admin).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  if (S.openCommunity) { const c = S.communities.find(x => x.id === S.openCommunity); if (c) return communityDetail(c); S.openCommunity = null; }
  return h("div", {},
    head("Comunidades", "Grupos de estudio donde preguntar, compartir y practicar con otras personas."),
    !S.canWrite ? h("div", { class: "notice lock", style: "margin-bottom:16px" }, "Tu rol es de solo lectura: puedes ver las comunidades, pero no publicar.") : null,
    visible.length ? h("div", { class: "grid" }, visible.map(c => h("div", { class: "card" },
      h("h3", {}, c.name, c.archived ? h("span", { class: "badge off", style: "margin-left:8px" }, "Archivada") : null),
      h("p", {}, c.description || ""),
      h("p", {}, `${membersOf(c.id)} miembros · ${S.posts.filter(p => p.communityId === c.id).length} publicaciones`),
      h("div", { class: "row" },
        h("button", { class: "btn small primary", onclick: () => { S.openCommunity = c.id; render(); window.scrollTo(0, 0); } }, "Entrar"),
        S.canWrite && S.uid ? (isMember(c.id)
          ? h("button", { class: "btn small", onclick: () => dbWrite("salir", () => S.db.doc(memberDoc(c.id)).delete()) }, "Salir")
          : h("button", { class: "btn small", disabled: c.archived, onclick: () => dbWrite("unirte", () => S.db.doc(memberDoc(c.id)).set({ communityId: c.id, userId: S.uid, joinedAt: Date.now() })) }, "Unirme")) : null))))
      : h("div", { class: "notice" }, S.admin ? "Todavía no hay comunidades. Crea la primera desde Administración." : "Todavía no hay comunidades. Una persona administradora las crea."));
};
function communityDetail(c) {
  const posts = S.posts.filter(p => p.communityId === c.id).sort((a, b) => b.createdAt - a.createdAt);
  const member = isMember(c.id);
  const canPost = S.canWrite && S.uid && (member || S.admin) && !c.archived;
  const key = "post:" + c.id, field = draftField(key, { attrs: { placeholder: "Escribe una pregunta o comparte algo…", maxlength: 1000, "aria-label": "Nueva publicación" } });
  const publish = h("button", { class: "btn primary", onclick: async () => {
    const text = field.value.trim(); if (!text) return;
    if (await dbWrite("publicar", () => S.db.collection("posts").add({ communityId: c.id, authorId: S.uid, text, createdAt: Date.now() }))) { S.drafts[key] = ""; field.value = ""; }
  } }, "Publicar");
  return h("div", {},
    h("div", { class: "row" }, h("button", { class: "btn small", onclick: () => { S.openCommunity = null; render(); } }, "← Comunidades")),
    head(c.name, c.description),
    canPost ? h("div", { class: "card", style: "margin-bottom:18px" }, field, h("div", {}, publish))
      : h("div", { class: "notice lock", style: "margin-bottom:18px" }, c.archived ? "Esta comunidad está archivada." : !S.canWrite ? "Tu rol es de solo lectura." : "Únete a la comunidad para publicar."),
    !member && S.canWrite && S.uid && !c.archived ? h("div", { style: "margin-bottom:18px" }, h("button", { class: "btn", onclick: () => dbWrite("unirte", () => S.db.doc(memberDoc(c.id)).set({ communityId: c.id, userId: S.uid, joinedAt: Date.now() })) }, "Unirme")) : null,
    posts.length ? h("div", { class: "stack" }, posts.map(p => postNode(p, c))) : h("p", { class: "muted" }, "Todavía no hay publicaciones."));
}
function postNode(p, c) {
  const cs = S.comments.filter(x => x.postId === p.id).sort((a, b) => a.createdAt - b.createdAt);
  const open = S.openPosts.has(p.id), mine = p.authorId === S.uid;
  const del = (mine || S.admin) ? h("button", { class: "btn small danger", onclick: async () => {
    if (!(await confirmBox("¿Eliminar esta publicación y sus comentarios?", "Eliminar"))) return;
    await dbWrite("eliminar", async () => { for (const x of cs) await S.db.doc("comments/" + x.id).delete(); await S.db.doc("posts/" + p.id).delete(); });
  } }, "Eliminar") : null;
  const box = h("div", { class: "card post" },
    h("div", { class: "meta" }, `${nameOf(p.authorId)} · ${fmtTime(p.createdAt)}`),
    h("div", { class: "body" }, p.text),
    h("div", { class: "row" },
      h("button", { class: "btn small", onclick: () => { open ? S.openPosts.delete(p.id) : S.openPosts.add(p.id); render(); } }, `${cs.length} comentarios`), del));
  if (open) {
    box.append(...cs.map(x => h("div", { class: "comment" }, h("div", { class: "meta" }, `${nameOf(x.authorId)} · ${fmtTime(x.createdAt)}`), h("div", { style: "white-space:pre-wrap;overflow-wrap:anywhere" }, x.text),
      (x.authorId === S.uid || S.admin) ? h("button", { class: "btn small danger", style: "margin-top:6px", onclick: () => dbWrite("eliminar", () => S.db.doc("comments/" + x.id).delete()) }, "Eliminar") : null)));
    if (S.canWrite && S.uid && !c.archived) {
      const key = "cmt:" + p.id, f = draftField(key, { tag: "input", attrs: { type: "text", placeholder: "Escribe un comentario…", maxlength: 500, "aria-label": "Nuevo comentario" } });
      const send = async () => { const text = f.value.trim(); if (!text) return; if (await dbWrite("comentar", () => S.db.collection("comments").add({ postId: p.id, authorId: S.uid, text, createdAt: Date.now() }))) { S.drafts[key] = ""; f.value = ""; } };
      f.addEventListener("keydown", e => { if (e.key === "Enter") send(); });
      box.append(h("div", { class: "row" }, h("div", { style: "flex:1;min-width:180px" }, f), h("button", { class: "btn small primary", onclick: send }, "Enviar")));
    }
  }
  return box;
}

/* administración */
VIEWS.admin = async () => {
  if (!S.admin) return h("div", {}, head("Administración"), h("div", { class: "notice lock" }, "Esta sección es solo para administradores."));
  const comms = [...S.communities].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const recent = [...S.posts].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  return h("div", {},
    head("Administración", "Crea y modera comunidades. Las personas con rol de editor ven esta sección."),
    h("div", { class: "grid" },
      h("div", { class: "card" }, h("span", { class: "big" }, comms.length), h("h3", {}, "Comunidades")),
      h("div", { class: "card" }, h("span", { class: "big" }, S.posts.length), h("h3", {}, "Publicaciones")),
      h("div", { class: "card" }, h("span", { class: "big" }, S.members.length), h("h3", {}, "Membresías"))),
    h("div", { class: "section" }, h("div", { class: "row between" }, h("h2", {}, "Comunidades"), h("button", { class: "btn primary small", onclick: () => communityForm(null) }, "Nueva comunidad")),
      comms.length ? h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Nombre", "Miembros", "Publicaciones", "Estado", ""].map(t => h("th", {}, t)))),
        h("tbody", {}, comms.map(c => h("tr", {},
          h("td", {}, h("b", {}, c.name), h("div", { class: "muted", style: "font-size:13px" }, c.description || "")),
          h("td", {}, membersOf(c.id)), h("td", {}, S.posts.filter(p => p.communityId === c.id).length),
          h("td", {}, c.archived ? "Archivada" : "Activa"),
          h("td", {}, h("div", { class: "row" },
            h("button", { class: "btn small", onclick: () => communityForm(c) }, "Editar"),
            h("button", { class: "btn small", onclick: () => dbWrite("actualizar", () => S.db.doc("communities/" + c.id).update({ archived: !c.archived })) }, c.archived ? "Activar" : "Archivar"),
            h("button", { class: "btn small danger", onclick: () => deleteCommunity(c) }, "Eliminar"))))))))
        : h("p", { class: "muted" }, "Todavía no hay comunidades.")),
    h("div", { class: "section" }, h("h2", {}, "Actividad reciente"),
      recent.length ? h("div", { class: "stack" }, recent.map(p => h("div", { class: "card post" },
        h("div", { class: "meta" }, `${(S.communities.find(c => c.id === p.communityId) || {}).name || "Comunidad eliminada"} · ${nameOf(p.authorId)} · ${fmtTime(p.createdAt)}`),
        h("div", { class: "body" }, p.text),
        h("div", {}, h("button", { class: "btn small danger", onclick: async () => { if (await confirmBox("¿Eliminar esta publicación?", "Eliminar")) dbWrite("eliminar", async () => { for (const x of S.comments.filter(c => c.postId === p.id)) await S.db.doc("comments/" + x.id).delete(); await S.db.doc("posts/" + p.id).delete(); }); } }, "Eliminar")))))
        : h("p", { class: "muted" }, "Sin publicaciones todavía.")),
    h("div", { class: "section" }, h("h2", {}, "Cómo funcionan los roles"),
      h("div", { class: "card" }, h("p", {}, h("b", {}, "Administrador: "), "quien tiene permiso de editor sobre esta página. Crea, edita, archiva y elimina comunidades, y modera publicaciones."),
        h("p", {}, h("b", {}, "Estudiante: "), "quien tiene permiso de colaborador. Estudia, guarda su progreso, se une a comunidades, publica y comenta."),
        h("p", {}, h("b", {}, "Solo lectura: "), "quien solo puede ver. Lee las comunidades, sin publicar."))));
};
function communityForm(c) {
  const name = h("input", { class: "input", type: "text", maxlength: 60, value: c ? c.name : "", "aria-label": "Nombre" });
  const desc = h("textarea", { class: "input", maxlength: 240, "aria-label": "Descripción" }); desc.value = c ? c.description || "" : "";
  openModal(h("h2", {}, c ? "Editar comunidad" : "Nueva comunidad"),
    h("div", { class: "field" }, h("label", {}, "Nombre"), name), h("div", { class: "field" }, h("label", {}, "Descripción"), desc),
    h("div", { class: "row" },
      h("button", { class: "btn primary", onclick: async () => {
        const n = name.value.trim(); if (!n) { toast("Escribe un nombre."); return; }
        const ok = await dbWrite(c ? "guardar" : "crear", () => c ? S.db.doc("communities/" + c.id).update({ name: n, description: desc.value.trim() })
          : S.db.collection("communities").add({ name: n, description: desc.value.trim(), createdBy: S.uid, createdAt: Date.now(), archived: false }));
        if (ok) closeModal();
      } }, "Guardar"),
      h("button", { class: "btn", onclick: closeModal }, "Cancelar")));
}
async function deleteCommunity(c) {
  if (!(await confirmBox(`¿Eliminar «${c.name}» con todas sus publicaciones y comentarios? No se puede deshacer.`, "Eliminar"))) return;
  await dbWrite("eliminar", async () => {
    const posts = S.posts.filter(p => p.communityId === c.id);
    for (const p of posts) { for (const x of S.comments.filter(k => k.postId === p.id)) await S.db.doc("comments/" + x.id).delete(); await S.db.doc("posts/" + p.id).delete(); }
    for (const m of S.members.filter(m => m.communityId === c.id)) await S.db.doc(`memberships/${c.id}__${m.userId}`).delete();
    await S.db.doc("communities/" + c.id).delete();
  });
}

/* ---------- conexión con la base compartida ---------- */
function typingNow() { const a = document.activeElement; return a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type === "text")) && $("#view").contains(a); }
function onData(key, refreshRoutes) {
  return snap => {
    S[key] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const ids = S[key].flatMap(x => [x.authorId, x.createdBy]).filter(Boolean);
    loadNames(ids).then(changed => { if (changed && refreshRoutes.includes(S.route) && !typingNow()) render(); });
    if (refreshRoutes.includes(S.route) && !typingNow()) render();
  };
}
async function connect() {
  const c = window.claude;
  if (!c || !c.use) { S.status = "local"; render(); return; }
  let db = null, user = null;
  try { [db, user] = await Promise.all([c.use("db"), c.use("user")]); } catch { /* sin capacidades */ }
  S.db = db; S.user = user; S.status = db ? "online" : "local";
  if (user) {
    try {
      S.uid = (user.id && (await user.id())) || null;
      S.admin = !!(user.canEdit && (await user.canEdit()));
      const w = user.can ? await user.can("data.write") : null;
      S.canWrite = S.admin || w !== false;
      if (S.uid) await loadNames([S.uid]);
    } catch { /* sin identidad */ }
  }
  if (db && S.uid) {
    await loadRemoteProgress();
    try {
      const snap = await db.doc(`data/users/${S.uid}/meta`).get();
      const remote = snap.exists ? snap.data() : null;
      if (remote && (remote.xp || 0) >= S.meta.xp) { S.meta = { ...emptyMeta(), ...remote, n: { ...emptyMeta().n, ...(remote.n || {}) } }; applyTheme(); }
      else if (S.meta.xp) saveMeta();
    } catch { /* usa la copia local */ }
  }
  if (db) {
    const err = () => { toast("Se perdió la conexión con las comunidades."); };
    db.collection("communities").onSnapshot(onData("communities", ["comunidades", "admin"]), err);
    db.collection("posts").orderBy("createdAt", "desc").limit(300).onSnapshot(onData("posts", ["comunidades", "admin"]), err);
    db.collection("comments").orderBy("createdAt", "asc").limit(1000).onSnapshot(onData("comments", ["comunidades"]), err);
    db.collection("memberships").onSnapshot(onData("members", ["comunidades", "admin"]), err);
  }
  render();
}

/* ---------- arranque ---------- */
loadLocal(); loadMetaLocal(); applyTheme(); ROUTES = routeList();
{
  const r = location.hash.slice(1);
  if (ROUTES.some(x => x[0] === r)) S.route = r;
}
render();
connect();
if (!lsGet(LANG_KEY) && !lsGet(LANGS.ja.ls)) showWelcome();
setTimeout(() => { if (S.status === "connecting") { S.status = "local"; renderChrome(); } }, 10000);
