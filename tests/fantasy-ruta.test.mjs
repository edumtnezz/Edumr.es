// /fantasy/ es el Inicio de la Guía Fantasy (06/12/2026): sin selector y sin enlaces a /fantasy/guiafantasy/inicio.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const leer = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const existe = (f) => fs.existsSync(new URL("../" + f, import.meta.url));

test("/fantasy/ sirve la Guía (Inicio) y ya no hay selector", () => {
  const h = leer("fantasy/index.html");
  assert.match(h, /<body class="page-simple cx-page gf-page">/);
  assert.ok(h.includes('<script src="/fantasy/guiafantasy/inicio.js'), "falta inicio.js");
  assert.doesNotMatch(h, /hub-page|hub-feature|hub\.js/);
  assert.ok(!existe("fantasy/hub.js") && !existe("fantasy/futmondo.css"), "quedan restos del selector");
  assert.ok(!existe("fantasy/guiafantasy/index.html"), "la Guía no puede tener dos páginas");
});

test("las direcciones antiguas del Inicio redirigen a /fantasy/ y las demás pestañas se sirven con esa página", () => {
  const r = leer("_redirects");
  for (const de of ["/fantasy/guiafantasy", "/fantasy/guiafantasy/", "/fantasy/guiafantasy/inicio", "/fantasy/guiafantasy/confirmadas", "/demo", "/demo/", "/fantasy/mercado"]) {
    assert.ok(r.split("\n").includes(de + " /fantasy/ 301"), de + " debe redirigir a /fantasy/");
  }
  assert.doesNotMatch(r, / \/fantasy\/guiafantasy\/ (200|301)$/m, "ninguna regla apunta ya a /fantasy/guiafantasy/");
  assert.doesNotMatch(r, / \/fantasy\/guiafantasy\/inicio( |$)(?!301)/m);
  for (const de of ["/fantasy/guiafantasy/noticias/*", "/fantasy/guiafantasy/partido/*", "/jugador/*", "/equipos/*"]) {
    assert.ok(r.split("\n").some((l) => l.startsWith(de + " ") && /\/(fantasy\/|fantasy\/guiafantasy\/) 200$/.test(l)), de + " debe servirse con la Guía");
  }
});

test("nada de la web enlaza ya a /fantasy/guiafantasy/inicio", () => {
  for (const f of ["fantasy/index.html", "fantasy/quiniela/index.html", "fantasy/porra/index.html", "fantasy/lapuja/index.html", "fantasy/admin/index.html", "fantasy/guiafantasy/mercado.js", "fantasy/guiafantasy/inicio.js", "fantasy/chrome.js", "index.html", "proyectos/index.html"]) {
    assert.doesNotMatch(leer(f), /guiafantasy\/inicio(?!\.)/, f);
  }
});

test("el middleware mete los datos frescos del Inicio en /fantasy/ y las funciones leen esa página", () => {
  const m = leer("functions/_middleware.js");
  const re = new Function("return " + m.match(/^const INICIO = (.*);$/m)[1])();
  for (const ok of ["/fantasy/", "/fantasy/index.html"]) assert.ok(re.test(ok), ok);
  for (const no of ["/fantasy/quiniela/", "/fantasy/guiafantasy/noticias", "/fantasy"]) assert.ok(!re.test(no), no);
  for (const f of ["functions/fantasy/guiafantasy/mercado.js", "functions/fantasy/guiafantasy/noticias/[[slug]].js"]) {
    assert.ok(leer(f).includes('env.ASSETS.fetch(new URL("/fantasy/", url))'), f);
  }
});

test("la Guía pone /fantasy/ al cambiar a Inicio y abre siempre Inicio en /fantasy/", () => {
  const j = leer("fantasy/guiafantasy/mercado.js");
  assert.ok(j.includes('name === "inicio" ? "/fantasy/" : "/fantasy/guiafantasy/"'));
  assert.ok(j.includes('if (!name && /^\\/fantasy\\/?(index\\.html)?$/.test(location.pathname)) name = "inicio";'));
});
