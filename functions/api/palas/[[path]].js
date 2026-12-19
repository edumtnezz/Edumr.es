// API de edumr.es/palas (independiente de /api/laquiniela).
//   POST /api/palas/analizar  {img: "data:image/jpeg;base64,…"} → lee la captura de un anuncio con Gemini
//   GET  /api/palas/precio?id=<id de Padelful>               → precio del día (copia de 12 h; si falla, la última buena) + lo que piden los anuncios analizados
//   POST /api/palas/anuncio  {id, precio}                     → guarda el precio de un anuncio analizado (sin datos personales)
//   GET  /api/palas/historial?run=1                           → (cron, una vez al día) apunta el precio de hoy de cada pala en las tiendas
//   GET  /api/palas/hoy                                       → precio de hoy de cada pala en Padel Market y PadelPROShop (lo usa el catálogo)
//   GET  /api/palas/veredicto?id=<id>|q=<título>&precio=<€>  → ¿Lo compro? (sí / espera / no) para el bot de Vinted
import { leerAnuncio, parsePrecioPadelful, ofertasDeHtml, ofertasValidas, ID_VALIDO, K_TOKEN, cuboDe, preciosTienda, estadoTiendas, sumaPunto, veredicto, emparejaTitulo, urlSegunda } from "../../_lib/palas.mjs";
import { TIENDAS } from "../../_lib/palas-tiendas.mjs";

const UA = "edumr.es/palas (comparador personal; https://edumr.es)";
const diaMadrid = (t = Date.now()) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
const horaMadrid = (t = Date.now()) => Number(new Date(t).toLocaleString("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }));

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const MAX_DIA = 40; // análisis por IP y día

async function token(env) {
  let t = await env.PORRA.get(K_TOKEN);
  if (!t) {
    const a = new Uint8Array(24); crypto.getRandomValues(a);
    t = Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
    await env.PORRA.put(K_TOKEN, t);
  }
  return t;
}

async function analizar(request, env) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 3_000_000) return json({ error: "La imagen es demasiado grande." }, 413);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Petición no válida." }, 400); }
  const img = body && body.img;
  if (typeof img !== "string" || img.length > 3_000_000 || !/^data:image\/(jpeg|png|webp);base64,/.test(img)) return json({ error: "Sube una imagen (JPG, PNG o WebP)." }, 400);

  // Límite por IP y día, para que nadie gaste la cuota
  const ip = request.headers.get("cf-connecting-ip") || "x";
  const dia = new Date().toISOString().slice(0, 10);
  const kRl = "palas:rl:" + dia + ":" + ip;
  const usados = Number(await env.PORRA.get(kRl)) || 0;
  if (usados >= MAX_DIA) return json({ error: "Has llegado al máximo de análisis de hoy. Vuelve mañana." }, 429);
  await env.PORRA.put(kRl, String(usados + 1), { expirationTtl: 60 * 60 * 26 });

  let r;
  if (env.GEMINI_API_KEY) {
    r = await leerAnuncio(env, fetch, img);
  } else if (env.CRON) {
    // La clave de Gemini vive en el Worker edumr-cron: se le pasa la imagen por el enlace interno
    const res = await env.CRON.fetch("https://edumr-cron/palas/analizar", {
      method: "POST",
      headers: { "content-type": "application/json", "x-palas-token": await token(env) },
      body: JSON.stringify({ img }),
    });
    r = await res.json().catch(() => ({ error: "sin respuesta" }));
  } else {
    r = { error: "sin clave" };
  }
  if (!r || !r.ok) {
    console.error("palas analizar", r && r.error);
    return json({ error: r && r.error === "sin clave" ? "El analizador aún no está activo." : "No he podido leer la captura. Prueba otra vez." }, 502);
  }
  return json({ ok: true, lectura: r.lectura });
}

// Precios que piden los anuncios analizados en la web: mediana, mínimo y máximo (sin los disparatados)
function estadisticas(lista) {
  const v = (lista || []).map((x) => x.p).filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return { n: 0 };
  const medio = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2);
  let m = medio(v);
  const w = v.length >= 5 ? v.filter((x) => x >= m * 0.5 && x <= m * 2) : v;
  m = medio(w);
  return { n: w.length, med: Math.round(m), min: w[0], max: w[w.length - 1] };
}

async function anuncio(request, env) {
  let b;
  try { b = await request.json(); } catch (e) { return json({ error: "Petición no válida." }, 400); }
  const id = String((b && b.id) || "");
  const pr = Number(b && b.precio);
  if (!ID_VALIDO.test(id) || !(pr >= 10 && pr <= 1500)) return json({ error: "datos" }, 400);
  const ip = request.headers.get("cf-connecting-ip") || "x";
  const dia = new Date().toISOString().slice(0, 10);
  const kUno = "palas:anv:" + dia + ":" + ip + ":" + id; // un precio por persona, pala y día
  if (await env.PORRA.get(kUno)) return json({ ok: true, repetido: true });
  const kRl = "palas:anr:" + dia + ":" + ip;
  const n = Number(await env.PORRA.get(kRl)) || 0;
  if (n >= 30) return json({ ok: true, limite: true });
  await env.PORRA.put(kUno, "1", { expirationTtl: 60 * 60 * 26 });
  await env.PORRA.put(kRl, String(n + 1), { expirationTtl: 60 * 60 * 26 });
  const k = "palas:anun:" + id;
  const ahora = Date.now();
  const lista = ((await env.PORRA.get(k, "json")) || []).filter((x) => ahora - x.t < 120 * 86400000);
  lista.push({ p: Math.round(pr * 100) / 100, t: ahora });
  await env.PORRA.put(k, JSON.stringify(lista.slice(-80)));
  // Segunda mano frente a nueva, con todos los anuncios: sirve de referencia para las palas que aún tienen pocos anuncios
  const nueva = await nuevaHoy(id, env, false);
  if (nueva) {
    const r = pr / nueva;
    if (r > 0.1 && r < 1.5) {
      const kr = "palas:anun:ratio:v1";
      const rl = ((await env.PORRA.get(kr, "json")) || []).filter((x) => ahora - x.t < 365 * 86400000);
      rl.push({ p: Math.round(r * 1000), t: ahora }); // en milésimas (estadisticas redondea)
      await env.PORRA.put(kr, JSON.stringify(rl.slice(-400)));
    }
  }
  return json({ ok: true, anuncios: estadisticas(lista) });
}

async function precio(url, env, waitUntil) {
  const id = url.searchParams.get("id") || "";
  if (!ID_VALIDO.test(id)) return json({ error: "id" }, 400);
  const [an, hc, rl] = await Promise.all([env.PORRA.get("palas:anun:" + id, "json"), env.PORRA.get("palas:hist:" + cuboDe(id), "json"), env.PORRA.get("palas:anun:ratio:v1", "json")]);
  const r = await precioPadelful(id, env);
  const rs = estadisticas(rl);
  return json({ ...r, anuncios: estadisticas(an), hist: (hc && hc[id]) || [], rs: rs.n ? { n: rs.n, med: rs.med / 1000 } : { n: 0 } });
}

// Más barata nueva hoy: lo apuntado hoy en las tiendas y lo que da Padelful (si ya está guardado; con leer=true lo pide)
async function nuevaHoy(id, env, leer) {
  const hoy = await env.PORRA.get("palas:hoy:v1", "json");
  const a = hoy && hoy.p && hoy.p[id] ? hoy.p[id][0] : null;
  let b = null;
  if (leer) { const r = await precioPadelful(id, env); b = r && r.ok ? r.hoy : null; }
  else { const g = await env.PORRA.get("palas:precio2:" + id, "json"); b = g ? g.hoy : null; }
  const v = [a, b].filter((x) => x > 0);
  return v.length ? Math.min(...v) : null;
}


// Street Padel no está en el mapa generado: se empareja por título contra el catálogo, solo coincidencia clara.
async function preciosStreet(prods, precios, estado, env) {
  try {
    const t = await (await env.ASSETS.fetch(new URL("https://edumr.es/padel/datos.js"))).text();
    const cat = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)).list;
    for (const pr of prods) {
      const v = (pr.variants || []).find((x) => x.available) || (pr.variants || [])[0];
      const precio = v ? Number(v.price) : NaN;
      if (!(precio > 0)) continue;
      const c = emparejaTitulo(pr.title || "", cat);
      if (!c.length) continue;
      const id = c[0].p.i;
      if (!precios[id] || precio < precios[id][0]) precios[id] = [precio, "Street Padel"];
      estado[id] = estado[id] || {};
      estado[id]["Street Padel"] = { p: precio, u: "https://streetpadel.com/products/" + pr.handle };
    }
  } catch (e) {}
}

// Una vez al día (desde las 06:00 de Madrid, lo llama el cron): precio de cada pala en Padel Market y PadelPROShop
async function historial(url, env) {
  const dia = diaMadrid();
  if (url.searchParams.get("run") !== "1") return json({ dia: await env.PORRA.get("palas:hist:dia"), hoy: !!(await env.PORRA.get("palas:hoy:v1")) });
  if (horaMadrid() < 6) return json({ ok: true, pronto: true });
  if ((await env.PORRA.get("palas:hist:dia")) === dia) {
    const h = await env.PORRA.get("palas:hoy:v1", "json");
    if (h && h.t) return json({ ok: true, hecho: dia }); // las copias antiguas no tenían el estado por tienda: se rehace una vez
  }
  if (await env.PORRA.get("palas:hist:lock")) return json({ ok: true, ocupado: true });
  await env.PORRA.put("palas:hist:lock", "1", { expirationTtl: 300 });
  const precios = {};
  const estado = {}, leidas = [];
  const tiendas = [["pm", "Padel Market", "padelmarket.com", "https://padelmarket.com/collections/palas/products.json"], ["pps", "PadelPROShop", "padelproshop.com", "https://padelproshop.com/collections/palas-padel/products.json"], ["sp", "Street Padel", "streetpadel.com", "https://streetpadel.com/collections/palas-padel/products.json"]];
  for (const [pre, nom, dom, base] of tiendas) {
    let fin = false;
    for (let pg = 1; pg <= 12; pg++) {
      const r = await fetch(base + "?limit=250&page=" + pg, { headers: { "user-agent": UA } }).catch(() => null);
      if (!r || !r.ok) break;
      const d = await r.json().catch(() => null);
      const prods = d && d.products;
      if (!prods) break;
      if (!prods.length) { fin = true; break; }
      preciosTienda(prods, pre, TIENDAS, nom, precios);
      estadoTiendas(prods, pre, TIENDAS, nom, dom, estado);
      if (pre === "sp") await preciosStreet(prods, precios, estado, env);
    }
    if (fin) leidas.push(nom); // solo si se leyó entera: así «no está» quiere decir de verdad que ya no la vende
  }
  const ids = Object.keys(precios);
  if (ids.length < 50) { await env.PORRA.delete("palas:hist:lock"); return json({ ok: false, pocas: ids.length }); } // si una tienda falla, se queda lo de ayer
  await env.PORRA.put("palas:hoy:v1", JSON.stringify({ d: dia, p: precios, t: estado, ok: leidas }));
  const cubos = {};
  for (const id of ids) (cubos[cuboDe(id)] = cubos[cuboDe(id)] || []).push(id);
  for (const [n, lista] of Object.entries(cubos)) {
    const k = "palas:hist:" + n;
    const h = (await env.PORRA.get(k, "json")) || {};
    for (const id of lista) h[id] = sumaPunto(h[id], dia, precios[id][0]);
    await env.PORRA.put(k, JSON.stringify(h));
  }
  await env.PORRA.put("palas:hist:dia", dia);
  await env.PORRA.delete("palas:hist:lock");
  return json({ ok: true, dia, palas: ids.length });
}

// Precio de hoy en las tiendas para el catálogo (copia de 10 min en el navegador y en Cloudflare)
// Enlace de búsqueda en Vinted / Wallapop pasando por aquí: abierto directamente, la app del móvil
// recibía la búsqueda mal decodificada («Nox+AT10…», «nox%20at10…») y no encontraba nada.
// Fotos de Padelful servidas desde edumr.es: en algunos navegadores (Chrome del PC de Edu, 06/12/2026) las
// imágenes de padelful.com no cargaban y la ficha salía sin foto. Solo palas del catálogo y tamaños fijos.
const TAM_FOTO = new Set(["128", "256", "512"]);
async function fotoPala(url, ctx) {
  const id = url.searchParams.get("i") || "", s = url.searchParams.get("s") || "256";
  if (!/^[a-z0-9][a-z0-9-]{2,150}$/.test(id) || !TAM_FOTO.has(s)) return new Response("No válido", { status: 400 });
  const cache = caches.default, clave = new Request("https://edumr.es/api/palas/foto?i=" + id + "&s=" + s);
  const hit = await cache.match(clave).catch(() => null);
  if (hit) return hit;
  const r = await fetch("https://www.padelful.com/images/rackets/variants/" + id + "-" + s + ".webp", {
    headers: { "user-agent": UA, accept: "image/webp,image/*" },
    cf: { cacheTtl: 60 * 60 * 24 * 7, cacheEverything: true }
  }).catch(() => null);
  if (!r || !r.ok || !/^image\//.test(r.headers.get("content-type") || "")) return new Response("Sin foto", { status: 404, headers: { "cache-control": "public, max-age=3600" } });
  const res = new Response(r.body, { headers: { "content-type": r.headers.get("content-type"), "cache-control": "public, max-age=2592000, immutable" } });
  ctx.waitUntil(cache.put(clave, res.clone()).catch(() => {}));
  return res;
}

function irA(url) {
  const dest = urlSegunda(url.searchParams.get("d"), url.searchParams.get("q"));
  if (!dest) return new Response("No válido", { status: 400 });
  return new Response(null, { status: 302, headers: { location: dest, "cache-control": "public, max-age=86400" } });
}

async function hoyApi(env) {
  const h = await env.PORRA.get("palas:hoy:v1", "json");
  if (!h || !h.t) return json({ ok: false });
  return json({ ok: true, d: h.d, leidas: h.ok || [], t: h.t }, 200, { "cache-control": "public, max-age=600" });
}

// ¿Lo compro? Para el bot de Vinted: ?id=<id> o ?q=<título del anuncio>, y &precio=
async function verdictoApi(request, url, env) {
  const pr = Number(String(url.searchParams.get("precio") || "").replace(",", "."));
  let id = url.searchParams.get("id") || "";
  const q = url.searchParams.get("q") || "";
  let pala = null, otras = [];
  if (!ID_VALIDO.test(id) && q && env.ASSETS) {
    const t = await (await env.ASSETS.fetch(new URL("/padel/datos.js", url))).text();
    const cat = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
    const c = emparejaTitulo(q, cat.list);
    if (c.length) { pala = c[0].p; id = pala.i; otras = c.slice(1).map((x) => ({ id: x.p.i, n: x.p.n })); }
  }
  if (!ID_VALIDO.test(id)) return json({ ok: false, error: "No encuentro esa pala en el catálogo." }, 404);
  const [an, rl] = await Promise.all([env.PORRA.get("palas:anun:" + id, "json"), env.PORRA.get("palas:anun:ratio:v1", "json")]);
  const nueva = await nuevaHoy(id, env, true);
  const rs = estadisticas(rl);
  const v = veredicto({ precio: pr, nueva, an: estadisticas(an), rs: rs.n ? { n: rs.n, med: rs.med / 1000 } : null });
  return json({ ok: true, id, nombre: pala ? pala.n : null, otras, precio: pr || null, nueva, veredicto: v ? v.v : null, motivos: v ? v.motivos : [], ficha: "https://edumr.es/padel/?p=" + id });
}

// Precio nuevo de hoy en tiendas de España, de ESTA pala y con enlace directo (Padelful mezcla tiendas de otros países
// y a veces otra pala: la Metalbone «Superleggero» de Italia a 84 € salía en la Metalbone 2026). Copia de 12 h; si falla, la última buena.
async function precioPadelful(id, env) {
  const k = "palas:precio2:" + id;
  const guardado = await env.PORRA.get(k, "json");
  if (guardado && Date.now() - guardado.at < 12 * 3600 * 1000) return { ok: true, ...guardado, copia: true };
  const leer = async () => {
    const r = await fetch("https://www.padelful.com/es/palas/" + id, { headers: { "user-agent": UA, "accept-language": "es" } });
    if (!r.ok) return null;
    const html = await r.text();
    const res = parsePrecioPadelful(html);
    if (!res) return null;
    const h1 = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || "";
    const nombre = h1.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    const y = Number((nombre.match(/\b20[12]\d\b/) || [])[0]) || null;
    const ofertas = nombre ? ofertasValidas({ n: nombre, y }, ofertasDeHtml(html)) : [];
    const o = { pvp: res.pvp, hoy: ofertas.length ? ofertas[0].p : null, tienda: ofertas.length ? ofertas[0].t : null, ofertas, fecha: diaMadrid().split("-").reverse().slice(0, 2).map(Number).join("/"), at: Date.now() };
    await env.PORRA.put(k, JSON.stringify(o), { expirationTtl: 60 * 60 * 24 * 30 });
    return o;
  };
  try {
    const nuevo = await Promise.race([leer(), new Promise((res) => setTimeout(() => res(null), 4000))]);
    if (nuevo) return { ok: true, ...nuevo };
  } catch (e) {}
  if (guardado) return { ok: true, ...guardado, copia: true };
  return { ok: false };
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const ruta = (params.path || []).join("/");
  const url = new URL(request.url);
  if (!env.PORRA) return json({ error: "sin almacenamiento" }, 500);
  if (ruta === "analizar" && request.method === "POST") return analizar(request, env);
  if (ruta === "precio" && request.method === "GET") return precio(url, env, ctx.waitUntil);
  if (ruta === "anuncio" && request.method === "POST") return anuncio(request, env);
  if (ruta === "historial" && request.method === "GET") return historial(url, env);
  if (ruta === "hoy" && request.method === "GET") return hoyApi(env);
  if (ruta === "ir" && request.method === "GET") return irA(url);
  if (ruta === "foto" && request.method === "GET") return fotoPala(url, ctx);
  if (ruta === "veredicto" && request.method === "GET") return verdictoApi(request, url, env);
  return json({ error: "no encontrado" }, 404);
}
