import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const leer = (f) => fs.readFileSync(path.join(root, f), "utf8");
const rewrites = Object.fromEntries([...leer("_redirects").matchAll(/^(\/\S+) (\/\S+) 200$/gm)].map((m) => [m[1], m[2]]));
const paginas = ["index.html", "404.html", "proyectos/index.html", "jasstrack/index.html", "trackeredu/index.html", "edudownloader/index.html", "privacidad/index.html"];

test("las páginas de la web principal no llevan estilos ni scripts en línea (la CSP no los deja)", () => {
  for (const p of paginas) {
    const h = leer(p);
    assert.doesNotMatch(h, /<style[\s>]/i, p + ": <style> en línea");
    assert.doesNotMatch(h, /\sstyle\s*=/i, p + ": atributo style");
    assert.doesNotMatch(h, /\son[a-z]+\s*=\s*["']/i, p + ": manejador on…= en línea");
    for (const m of h.matchAll(/<script\b([^>]*)>/gi)) {
      const a = m[1];
      assert.ok(/\ssrc=/.test(a) || /application\/ld\+json/.test(a), p + ": script en línea " + a);
    }
  }
});

test("todo enlace e imagen local de esas páginas existe", () => {
  for (const p of paginas) {
    const h = leer(p);
    for (const m of h.matchAll(/\b(?:href|src)="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
      let u = m[1];
      if (u.startsWith("//")) continue;
      if (rewrites[u]) u = rewrites[u]; // rutas servidas con 200 desde _redirects
      if (u.startsWith("/youtube/")) u = "/functions/youtube/[[ruta]].js"; // el panel lo sirve una Pages Function
      const f = u.endsWith("/") ? path.join(root, u, "index.html") : path.join(root, u);
      assert.ok(fs.existsSync(f), p + " enlaza a " + u + " y no existe");
    }
  }
});

test("la navegación tiene las seis secciones, en orden, en cabecera y barra inferior", () => {
  const esperado = ["/", "/proyectos/", "/padel/", "/jasstrack/", "/fantasy/", "/youtube/"];
  for (const p of paginas) {
    const h = leer(p);
    for (const clase of ["links", "dock"]) {
      const bloque = h.match(new RegExp('<nav class="' + clase + '"[^>]*>([\\s\\S]*?)</nav>'));
      assert.ok(bloque, p + ": falta nav." + clase);
      const hrefs = [...bloque[1].matchAll(/href="([^"]+)"/g)].map((x) => x[1]);
      assert.deepEqual(hrefs, esperado, p + " nav." + clase);
    }
  }
});

test("la web principal ya no menciona /futmondo y /fantasy es la ruta", () => {
  for (const p of paginas) assert.doesNotMatch(leer(p), /\/futmondo/, p);
  const r = leer("_redirects");
  assert.match(r, /^\/futmondo\/\* \/fantasy\/:splat 301$/m);
  assert.match(r, /^\/proyectos \/proyectos\/ 301$/m);
  assert.match(r, /^\/jasstrack \/jasstrack\/ 301$/m);
  assert.match(r, /^\/trackeredu \/trackeredu\/ 301$/m);
  assert.match(r, /^\/edudownloader \/edudownloader\/ 301$/m);
});

test("la tipografía propia se puede cargar (CSP) y el despliegue copia lo nuevo", () => {
  assert.match(leer("_headers"), /font-src 'self'/);
  const css = leer("site.css");
  assert.match(css, /url\(\/fonts\/archivo-wdth\.woff2\)/);
  assert.ok(fs.existsSync(path.join(root, "fonts/archivo-wdth.woff2")));
  const b = leer("build.sh");
  for (const f of ["site.css", "site.js", "theme-init.js"]) assert.ok(b.includes(f), "build.sh no copia " + f);
  for (const d of ["fonts", "proyectos", "jasstrack", "trackeredu", "edudownloader", "padel", "fantasy", "img"]) assert.ok(b.includes("[ -d " + d + " ]"), "build.sh no copia " + d + "/");
});

test("los textos de cada proyecto salen de la web anterior (no se inventa nada)", () => {
  const h = leer("proyectos/index.html");
  for (const t of [
    "Valores, alineaciones y tres juegos con tus compañeros",
    "Control inteligente de medicación y pastillas con aviso al cuidador",
    "Bot de alertas Telegram para Vinted y Wallapop",
    "Descarga listas de reproducción de YouTube, Spotify y SoundCloud",
    "Comparador de palas de pádel: fichas con datos reales, analizador de anuncios de Vinted y comparativa lado a lado.",
  ]) assert.ok(h.includes(t), "falta: " + t);
  const home = leer("index.html");
  assert.ok(home.includes("Construyo aplicaciones, automatizaciones y proyectos digitales de principio a fin"));
});

test("la Fábrica de Shorts está en Inicio y en Proyectos y enlaza al panel /youtube/", () => {
  for (const f of ["index.html", "proyectos/index.html"]) {
    const h = leer(f);
    assert.match(h, /class="[^"]*b-yt[^"]*"/, f + ": falta la franja b-yt");
    assert.ok(h.includes('href="/youtube/"'), f + ": no enlaza a /youtube/");
  }
  assert.match(leer("site.css"), /\.b-yt\s*\{/);
  assert.ok(fs.existsSync(path.join(root, "img/youtube-icono.svg")));
});
