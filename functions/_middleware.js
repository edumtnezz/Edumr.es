import { onRequestGet as apiGet } from "./api/laquiniela/[[path]].js";

// Inicio de Guía Fantasy: la página sale ya con los partidos recién leídos dentro (window.__ini),
// para que al abrirla no se vea nunca un marcador viejo ni haya que esperar a otra petición.
const INICIO = /^\/futmondo\/guiafantasy\/(index\.html|inicio\/?)?$/;
function apiJson(context, route, ms) {
  const u = new URL("/api/laquiniela/" + route, context.request.url);
  const path = u.pathname.replace("/api/laquiniela/", "").split("/");
  const run = (async () => {
    const r = await apiGet({ request: new Request(u.toString()), env: context.env, params: { path }, waitUntil: (p) => context.waitUntil(p) });
    if (!r || r.status !== 200) return null;
    const t = await r.text();
    return t && t.indexOf('"error"') < 0 ? t : null;
  })().catch(() => null);
  return Promise.race([run, new Promise((res) => setTimeout(() => res(null), ms))]);
}
// Datos recién leídos (jornada, onces y puntos) en una etiqueta <script>; "" si no llegan a tiempo.
async function datosInicio(context) {
  const jr = await apiJson(context, "jornada", 1000);
  let data = "";
  try {
    const j = jr && JSON.parse(jr);
    if (j && j.matchday && j.matches && j.matches.length) {
      // onces y puntos de la jornada y de las jornadas con partidos adelantados
      const js = [j.matchday].concat((j.adelantados || []).map((m) => m.adelantado).filter((n) => n && n !== j.matchday));
      const rs = [];
      Array.from(new Set(js)).forEach((n) => rs.push("alineaciones-estado?jornada=" + n, "puntos-jornada?jornada=" + n + "&items=1"));
      const ts = await Promise.all(rs.map((r) => apiJson(context, r, 500)));
      data = '{"jornada":' + jr + rs.map((r, i) => (ts[i] ? ',"' + r + '":' + ts[i] : "")).join("") + "}";
    }
  } catch (e) { data = ""; }
  // Bloque de DATOS (no es un script que se ejecute): el CSP de la web (script-src 'self') bloquea los <script> en línea.
  return data ? '<script type="application/json" id="ini-data">' + data.replace(/</g, "\\u003c") + "</script>" : "";
}
// La página empieza a llegar al instante (cabecera, estilos y scripts ya se descargan) y solo se hace esperar
// el trozo final, justo antes de inicio.js, donde se mete lo recién leído. Antes todo el HTML esperaba a la API (1,5 s o más).
async function conInicio(context, res) {
  const ct = res.headers.get("content-type") || "";
  if (res.status !== 200 || ct.indexOf("text/html") < 0) return res;
  const html = await res.text();
  const headers = new Headers(res.headers);
  headers.set("cache-control", "no-store");
  headers.delete("content-length"); headers.delete("etag");
  const i = html.indexOf('<script src="/futmondo/guiafantasy/inicio.js');
  if (i < 0) return new Response(html, { status: 200, headers });
  const ts = new TransformStream(), w = ts.writable.getWriter(), enc = new TextEncoder();
  context.waitUntil((async () => {
    let tag = "";
    try {
      await w.write(enc.encode(html.slice(0, i)));
      tag = await datosInicio(context);
    } catch (e) {}
    try { await w.write(enc.encode(tag + html.slice(i))); } catch (e) {}
    try { await w.close(); } catch (e) {}
  })());
  return new Response(ts.readable, { status: 200, headers });
}

const BLOCKED = [
  /\.txt$/i,
  /\.md$/i,
  /^\/wrangler\.toml$/i,
  /^\/functions/i,
  /^\/deploy\.ps1$/i,
  /(^|\/)\.(git|wrangler|assetsignore|gitignore)/i,
];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;

  if (BLOCKED.some((re) => re.test(path))) {
    return new Response("Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  if (INICIO.test(path) && context.request.method === "GET") {
    const res = await context.next();
    try { return await conInicio(context, res); } catch (e) { return res; }
  }
  return context.next();
}