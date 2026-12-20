// Ayuda Pádel (/ayudapadel/): sección aparte con vídeos reales de YouTube recortados.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const PAG = ["ayudapadel/index.html", "ayudapadel/golpe/index.html", "ayudapadel/diccionario/index.html", "ayudapadel/calentamiento/index.html"];
const leer = (f) => fs.readFileSync(f, "utf8");

test("sin estilos ni scripts en línea (CSP) y con la barra común", () => {
  for (const p of PAG) {
    const h = leer(p);
    assert.doesNotMatch(h, /<style[\s>]/i, p);
    assert.doesNotMatch(h, /\sstyle\s*=/i, p);
    assert.doesNotMatch(h, /\son[a-z]+\s*=\s*["']/i, p);
    for (const m of h.matchAll(/<script\b([^>]*)>/gi)) assert.match(m[1], /\ssrc=/, p);
    assert.match(h, /<link rel="stylesheet" href="\/barra\.css\?v=/);
    const b = h.match(/<header class="gb[^"]*">[\s\S]*?<\/header>/);
    assert.ok(b, p + ": falta la barra");
    for (const l of ["/", "/proyectos/", "/padel/", "/jasstrack/", "/fantasy/"]) assert.ok(b[0].includes(`href="${l}"`), p + " falta " + l);
    assert.ok(b[0].includes('<span class="gb-sec">Ayuda Pádel<small>'));
    assert.match(h, /rel="icon" type="image\/svg\+xml" href="\/img\/edumr-icono\.svg"/);
  }
});

test("los enlaces locales existen", () => {
  for (const p of PAG) for (const m of leer(p).matchAll(/\b(?:href|src)="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    let u = m[1];
    if (u === "/ayudapadel/bandeja/") u = "/ayudapadel/golpe/";
    if (u === "/youtube/") u = "/functions/youtube/[[ruta]].js"; // lo sirve una Pages Function
    const f = u.endsWith("/") ? "." + u + "index.html" : "." + u;
    assert.ok(fs.existsSync(f), p + " enlaza a " + u);
  }
});

test("cada golpe tiene vídeo, tramos válidos y su ruta", () => {
  const ctx = { window: {} };
  vm.runInNewContext(leer("ayudapadel/golpes.js"), ctx);
  const G = ctx.window.AYUDA_GOLPES;
  assert.ok(G.length >= 1);
  const r = leer("_redirects");
  for (const g of G) {
    assert.match(g.video.id, /^[\w-]{11}$/);
    assert.ok(g.video.url.includes(g.video.id) && g.video.canal && g.video.titulo, g.id + ": fuente del vídeo");
    assert.ok(g.pasos.length >= 2);
    for (const p of g.pasos) assert.ok(p.e > p.s && p.e - p.s <= 20 && p.t && p.d, g.id + ": tramo " + p.t);
    assert.ok(r.includes(`/ayudapadel/${g.id} /ayudapadel/golpe/ 200`), "falta la ruta de " + g.id);
  }
});

test("solo esta sección deja cargar YouTube y el despliegue la copia", () => {
  const h = leer("_headers");
  const bloque = h.split("/ayudapadel/*\n")[1];
  assert.ok(bloque && /! Content-Security-Policy/.test(bloque));
  assert.match(bloque, /frame-src https:\/\/www\.youtube-nocookie\.com/);
  assert.match(h.split("/ayudapadel/*\n")[0], /script-src 'self'; connect-src/);
  assert.match(leer("build.sh"), /\[ -d ayudapadel \]/);
  assert.match(leer("_redirects"), /^\/ayudapadel \/ayudapadel\/ 301$/m);
  assert.ok(!leer("index.html").includes('href="/ayudapadel/"')); // Edu quitó la franja del Inicio (20/12/2026)
  assert.ok(!leer("proyectos/index.html").includes("/ayudapadel/")); // Edu quitó su bloque de Proyectos (20/12/2026)
});
