// La barra de arriba es la misma en toda la web (pedido de Edu, 06/12/2026): solo cambia el logo.
// En Pádel y Fantasy va con barra.css; en la web principal y JassTrack con site.css.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const PAGINAS = {
  "fantasy/index.html": "Fantasy",
  "fantasy/quiniela/index.html": "Fantasy",
  "fantasy/porra/index.html": "Fantasy",
  "fantasy/lapuja/index.html": "Fantasy",
  "fantasy/cuenta/index.html": "Fantasy",
  "fantasy/admin/index.html": "Fantasy",
  "padel/index.html": "Pádel",
};
const LINKS = ['href="/"', 'href="/proyectos/"', 'href="/padel/"', 'href="/jasstrack/"', 'href="/fantasy/"', 'href="/youtube/"'];

for (const [f, sec] of Object.entries(PAGINAS)) {
  test(`barra común en ${f}`, () => {
    const s = fs.readFileSync(f, "utf8");
    assert.match(s, /<link rel="stylesheet" href="\/barra\.css\?v=/);
    const m = s.match(/<header class="gb[^"]*">[\s\S]*?<\/header>/);
    assert.ok(m, "falta la barra");
    for (const l of LINKS) assert.ok(m[0].includes(l), `falta ${l}`);
    assert.match(m[0], />Inicio</);
    assert.ok(m[0].includes(`<span class="gb-sec">${sec}<small>`), "logo de la sección");
    assert.match(m[0], new RegExp(`aria-current="page">${sec}<`));
    assert.ok(!s.includes("Inicio web"), "sobra «Inicio web»");
    assert.ok((s.match(/id="themeToggle"/g) || []).length <= 1);
  });
}

test("favicon nuevo en todas las páginas", () => {
  for (const f of [...Object.keys(PAGINAS), "fantasy/stats/index.html", "index.html", "proyectos/index.html", "jasstrack/index.html"]) {
    const s = fs.readFileSync(f, "utf8");
    assert.match(s, /rel="icon" type="image\/svg\+xml" href="\/img\/edumr-icono\.svg"/, f);
  }
});

test("barra.css se publica", () => {
  assert.match(fs.readFileSync("build.sh", "utf8"), /barra\.css/);
  assert.match(fs.readFileSync("_headers", "utf8"), /\/barra\.css/);
});

test("barra de cristal: Fantasy en una sola barra", () => {
  for (const f of ["fantasy/index.html", "fantasy/quiniela/index.html", "fantasy/porra/index.html", "fantasy/lapuja/index.html", "fantasy/cuenta/index.html"]) {
    const s = fs.readFileSync(f, "utf8");
    const m = s.match(/<nav class="gd"[\s\S]*?<\/nav>/);
    assert.ok(m, `falta la barra en ${f}`);
    for (const t of [">Inicio<", ">Noticias<", ">Mercado<", ">La Quiniela<", ">La Porra<", ">Juegos<", ">Más<"]) assert.ok(m[0].includes(t), `${f}: falta ${t}`);
    assert.ok(!m[0].includes(">La Puja<"), `${f}: La Puja está oculta del menú (07/12/2026)`);
    assert.ok(!s.includes('class="cx-top"'), `${f}: sobra la barra verde`);
    assert.match(s, /<script src="\/barra\.js\?v=/);
  }
  const g = fs.readFileSync("fantasy/index.html", "utf8");
  assert.ok(!/Últimas actualizaciones<\/span><\/a>|>Clausulazo/.test(g.match(/<nav class="gd"[\s\S]*?<\/nav>/)[0]), "quitados del menú");
  assert.equal((g.match(/class="mk-seg"/g) || []).length, 2, "Mercado / Jugadores rentables");
  assert.match(g, /<header class="gb">[\s\S]*?id="userBox"[\s\S]*?<\/header>/, "usuario arriba");
});

test("Pádel con su barra de cristal", () => {
  const s = fs.readFileSync("padel/index.html", "utf8");
  assert.match(s, /<nav class="gd gd-claro gd-3"/);
  for (const v of ["catalogo", "analizar", "comparar"]) assert.ok(s.includes(`data-go="${v}"`));
});

test("toda página con la barra común lleva el botón ☰ del móvil", () => {
  for (const f of ["padel/index.html", "fantasy/index.html", "fantasy/quiniela/index.html", "fantasy/porra/index.html", "fantasy/lapuja/index.html", "fantasy/cuenta/index.html", "fantasy/admin/index.html", "ayudapadel/index.html", "ayudapadel/golpe/index.html"]) {
    const s = fs.readFileSync(f, "utf8");
    if (!s.includes('<header class="gb')) continue;
    assert.ok(s.includes('class="gb-menu"'), f);
    assert.match(s, /<script src="\/barra\.js\?v=/, f);
  }
});
