// API de edumr.es/palas (independiente de /api/laquiniela).
//   POST /api/palas/analizar  {img: "data:image/jpeg;base64,…"} → lee la captura de un anuncio con Gemini
//   GET  /api/palas/precio?id=<id de Padelful>               → precio del día (copia de 12 h; si falla, la última buena) + lo que piden los anuncios analizados
//   POST /api/palas/anuncio  {id, precio}                     → guarda el precio de un anuncio analizado (sin datos personales)
import { leerAnuncio, parsePrecioPadelful, ID_VALIDO, K_TOKEN } from "../../_lib/palas.mjs";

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
  return json({ ok: true, anuncios: estadisticas(lista) });
}

async function precio(url, env, waitUntil) {
  const id = url.searchParams.get("id") || "";
  if (!ID_VALIDO.test(id)) return json({ error: "id" }, 400);
  const anuncios = estadisticas(await env.PORRA.get("palas:anun:" + id, "json"));
  const r = await precioPadelful(id, env);
  return json({ ...r, anuncios });
}

async function precioPadelful(id, env) {
  const k = "palas:precio:" + id;
  const guardado = await env.PORRA.get(k, "json");
  if (guardado && Date.now() - guardado.at < 12 * 3600 * 1000) return { ok: true, ...guardado, copia: true };
  const leer = async () => {
    const r = await fetch("https://www.padelful.com/es/palas/" + id, { headers: { "user-agent": "edumr.es/palas (comparador personal; https://edumr.es)", "accept-language": "es" } });
    if (!r.ok) return null;
    const p = parsePrecioPadelful(await r.text());
    if (!p) return null;
    const o = { ...p, at: Date.now() };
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
  return json({ error: "no encontrado" }, 404);
}
