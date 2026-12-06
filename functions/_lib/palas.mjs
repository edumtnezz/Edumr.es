// Palas (edumr.es/palas): lectura de capturas de anuncios con Gemini y precio del día de Padelful.
// Lo usan la Function /api/palas/* y el Worker edumr-cron (que guarda la clave de Gemini).
// Regla: nada inventado. La IA solo LEE la captura; ficha y precios salen del catálogo (Padelful).

export const MODELO_VISION = "gemini-3.5-flash-lite";
export const K_TOKEN = "palas:tok:v1"; // contraseña compartida (KV) entre la Function y el Worker

export const PROMPT_ANUNCIO =
  "Eres un experto en palas de pádel. Te paso la captura de un anuncio de segunda mano (Vinted, Wallapop…).\n" +
  "LEE solo lo que se ve. No adivines nada que no esté en la imagen.\n" +
  "1) marca y modelo COMPLETO de la pala, con su versión y apellido tal como se lean (p. ej. «Metalbone 3.4», «Metalbone CTRL», «AT10 Genius 18K», «Vertex 05 Hybrid»): del título del anuncio y de lo impreso en la pala. Si no se lee, null.\n" +
  "2) año o temporada si aparece (título, descripción o impreso). Si no, null.\n" +
  "3) precio que pide el vendedor en euros, solo si se ve en la captura. Si no, null.\n" +
  "4) estado que dice el anuncio (p. ej. «Muy bueno», «Nuevo sin etiquetas») si se ve. Si no, null.\n" +
  "5) alertas: SOLO detalles concretos y visibles que no cuadran con una pala original (logo mal escrito, tipografía distinta, " +
  "acabado o colores que no corresponden al modelo que se lee, falta el número de serie que sí se ve en otras fotos…). " +
  "Una foto pequeña, borrosa o sin detalles NO es una alerta. Si no hay nada concreto, lista vacía. Nunca digas «falsa».\n" +
  "6) confianza en la identificación del modelo: alta, media o baja.\n" +
  'Responde SOLO JSON: {"marca":null,"modelo":null,"anio":null,"precio":null,"estado":null,"alertas":[],"confianza":"baja"}';

// Limpia lo que devuelve la IA: solo campos conocidos, cortos y del tipo esperado
export function limpiaLectura(o) {
  if (!o || typeof o !== "object") return null;
  const t = (v, n) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
  let precio = o.precio;
  if (typeof precio === "string") precio = parseFloat(precio.replace(/[^\d.,]/g, "").replace(",", "."));
  precio = typeof precio === "number" && isFinite(precio) && precio > 0 && precio < 5000 ? Math.round(precio * 100) / 100 : null;
  const anio = String(o.anio == null ? "" : o.anio).match(/20[0-3]\d/);
  const conf = ["alta", "media", "baja"].includes(o.confianza) ? o.confianza : "baja";
  const alertas = Array.isArray(o.alertas) ? o.alertas.map((a) => t(a, 160)).filter(Boolean).filter((a) => !/^(ninguna|no hay|nada)/i.test(a)).slice(0, 5) : [];
  return { marca: t(o.marca, 40), modelo: t(o.modelo, 90), anio: anio ? anio[0] : null, precio, estado: t(o.estado, 80), alertas, confianza: conf };
}

export async function leerAnuncio(env, f, dataUrl) {
  if (!env || !env.GEMINI_API_KEY) return { error: "sin clave" };
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || "");
  if (!m) return { error: "imagen no válida" };
  const r = await f("https://generativelanguage.googleapis.com/v1beta/models/" + MODELO_VISION + ":generateContent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: m[1], data: m[2] } }, { text: PROMPT_ANUNCIO }] }],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
    }),
  });
  if (!r.ok) return { error: "gemini " + r.status };
  const j = await r.json();
  const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  let o = null;
  try { o = JSON.parse(parts.map((x) => x.text || "").join("")); } catch (e) { return { error: "respuesta ilegible" }; }
  const lectura = limpiaLectura(o);
  return lectura ? { ok: true, lectura } : { error: "respuesta ilegible" };
}

// Precio de una ficha de Padelful: «Precio de venta recomendado €340 €183 en PadelProShop Actualizado el 29 Nov»
export function parsePrecioPadelful(html) {
  const m = /data-racket-field="price-summary"[^>]*>([\s\S]*?)<a /.exec(html || "");
  if (!m) return null;
  const t = m[1].replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const num = (s) => parseFloat(s.replace(/\./g, "").replace(",", "."));
  const pv = /recomendado\s*€\s*([\d.,]+)/.exec(t);
  const hy = /€\s*([\d.,]+)\s+en\s+(.+?)\s+Actualizado el\s+(.+)$/.exec(t);
  return {
    pvp: pv ? num(pv[1]) : null,
    hoy: hy ? num(hy[1]) : null,
    tienda: hy ? hy[2].trim().slice(0, 40) : null,
    fecha: hy ? hy[3].trim().slice(0, 20) : null,
  };
}

export const ID_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+){1,15}$/;

/* ---------- Historial diario de precios (tiendas con products.json) ---------- */
export const CUBOS = 16; // el historial va repartido en 16 claves de KV (palas:hist:<n>) para leer poco en cada ficha
export function cuboDe(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % CUBOS; }
// Precio más bajo disponible de cada pala en una página de products.json de una tienda
export function preciosTienda(productos, prefijo, mapa, tienda, out = {}) {
  for (const pr of productos || []) {
    const id = mapa[prefijo + ":" + pr.handle];
    if (!id) continue;
    const v = (pr.variants || []).filter((x) => x.available).map((x) => Number(x.price)).filter((x) => x >= 10 && x <= 1500);
    if (!v.length) continue;
    const m = Math.min(...v);
    if (!out[id] || m < out[id][0]) out[id] = [m, tienda];
  }
  return out;
}
// Estado de hoy de cada pala en una tienda: { id: { tienda: [precio o null si está agotada, enlace] } }.
// Así la web enseña el precio REAL de hoy (no el del día en que se montó el catálogo) y quita las tiendas donde se ha agotado.
export function estadoTiendas(productos, prefijo, mapa, tienda, dominio, out = {}) {
  for (const pr of productos || []) {
    const id = mapa[prefijo + ":" + pr.handle];
    if (!id) continue;
    const v = (pr.variants || []).filter((x) => x.available).map((x) => Number(x.price)).filter((x) => x >= 10 && x <= 1500);
    const m = v.length ? Math.min(...v) : null;
    const t = (out[id] = out[id] || {});
    if (t[tienda] && t[tienda][0] != null && (m == null || t[tienda][0] <= m)) continue; // dos productos de la misma pala: el más barato disponible
    t[tienda] = [m, "https://" + dominio + "/products/" + pr.handle];
  }
  return out;
}
// Añade el punto de hoy (día = "AAAA-MM-DD") al historial de una pala; un punto por día, máx. 400
export function sumaPunto(hist, dia, precio) {
  const h = (hist || []).filter((x) => x[0] !== dia);
  h.push([dia, precio]);
  h.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return h.slice(-400);
}

/* ---------- ¿Lo compro? (mismas reglas que la web, padel/palas.js → veredictoCompra) ---------- */
// precio: lo que piden · nueva: más barata nueva hoy · an: anuncios de esta pala {n, med} · rs: segunda mano frente a nueva en todos los anuncios {n, med}
export function veredicto({ precio, nueva, an, rs }) {
  const eur = (x) => Math.round(x).toLocaleString("es-ES") + " €";
  if (!(precio > 0)) return null;
  const mot = [];
  if (nueva != null && precio >= nueva) {
    mot.push("Nueva cuesta " + eur(nueva) + ": te sale igual o mejor en tienda");
    return { v: "no", motivos: mot };
  }
  let ref = null;
  if (an && an.n >= 3) ref = { v: an.med, t: "lo que se pide de media en " + an.n + " anuncios de esta pala" };
  else if (rs && rs.n >= 10 && nueva != null) ref = { v: nueva * rs.med, t: "lo que se suele pedir de segunda mano (" + Math.round(rs.med * 100) + " % de la nueva, " + rs.n + " anuncios)" };
  if (nueva != null) mot.push(Math.round((1 - precio / nueva) * 100) + " % menos que nueva (" + eur(nueva) + ")");
  if (!ref) return nueva != null ? { v: "espera", motivos: mot.concat(["Aún no hay anuncios suficientes para saber si es buen precio"]) } : null;
  const r = precio / ref.v;
  const v = r <= 0.9 ? "si" : r <= 1.1 ? "espera" : "no";
  mot.unshift((r < 1 ? Math.round((1 - r) * 100) + " % por debajo de " : r > 1 ? Math.round((r - 1) * 100) + " % por encima de " : "Justo ") + ref.t + " (" + eur(ref.v) + ")");
  return { v, motivos: mot, ref: Math.round(ref.v) };
}

/* ---------- Título de un anuncio → pala del catálogo (para el bot de Vinted) ---------- */
const nrm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
export function emparejaTitulo(titulo, lista) {
  const tk = nrm(titulo).split(" ").filter((w) => w && !["pala", "padel", "de", "con", "y", "nueva", "nuevo", "la", "el"].includes(w));
  if (!tk.length) return [];
  const anio = (String(titulo).match(/20\d\d/) || [])[0];
  return (lista || []).map((p) => {
    const ws = nrm(p.n + " " + p.m + " " + (p.j || "")).split(" ");
    let sc = 0;
    for (const w of tk) if (ws.includes(w)) sc += /\d/.test(w) ? 3 : 2;
    if (!tk.includes(nrm(p.m).split(" ")[0])) sc -= 4; // la marca tiene que salir en el título
    if (anio && String(p.y) === anio) sc += 3;
    const sobran = ws.filter((w) => !tk.includes(w) && !/^20\d\d$/.test(w)).length;
    return { p, sc: sc - sobran * 0.3 + (p.h != null ? 0.2 : 0) };
  }).filter((x) => x.sc >= 5).sort((a, b) => b.sc - a.sc).slice(0, 3);
}

/* ---------- Ofertas de Padelful: solo tiendas de España, de ESTA pala y con enlace directo ---------- */
// Padelful mezcla tiendas de otros países (Italia, Suecia, Estonia…) y a veces enlaza otra pala (p. ej. la Metalbone
// «Superleggero» a 84 € en la ficha de la Metalbone 2026). Se queda solo lo que se puede comprobar.
export const VARIANTES = new Set(["jr", "junior", "boy", "girl", "kids", "attack", "atk", "lite", "light", "hybrid", "comfort", "limited", "edition", "ltd", "edt",
  "buenos", "aires", "riyadh", "london", "paris", "negro", "oro", "black", "white", "gold", "w", "woman", "geo", "edge", "x", "ctrl", "ctr", "control", "pwr",
  "power", "soft", "team", "carbon", "pro", "plus", "superlight", "superleggero", "leggero", "leggera", "ligera", "ligero", "fip", "wc", "espana", "mexico",
  "premier", "reserve", "classics", "series", "xtrem", "xtreme", "12k", "18k", "3k", "24k", "16k", "hrd", "air", "evo", "master", "tour", "smash", "pack", "duo", "paletero"]);
const RUIDO_OF = new Set(["pala", "palas", "padel", "de", "da", "del", "racchetta", "racket", "raquette", "raqueta", "the", "con", "y", "and", "es", "es-es", "products", "producto", "by", "exclusiva", "padelproshop"]);
const ALIAS_OF = { w: "woman", women: "woman", mujer: "woman" };
const tks = (s) => nrm(s).replace(/\bstar vie\b/g, "starvie").replace(/\bsiux\b/g, "siux").split(" ").filter((w) => w && !RUIDO_OF.has(w)).map((w) => ALIAS_OF[w] || w);
// Nombres del producto que trae el enlace: el que dice la tienda (epi) y el de la dirección de destino. Todos tienen que ser esta pala.
export function nombresOferta(link) {
  try {
    const u = new URL(link), out = [];
    const epi = u.searchParams.get("epi");
    if (epi) out.push(epi);
    const dest = u.searchParams.get("url");
    const path = dest ? new URL(dest).pathname : u.pathname;
    const slug = decodeURIComponent(path.split("/").filter(Boolean).pop() || "").replace(/-/g, " ");
    if (slug && (dest || !epi)) out.push(slug);
    return out;
  } catch (e) { return []; }
}
export function enlaceDirecto(link) {
  try {
    const u = new URL(link);
    const dest = u.searchParams.get("url");
    const d = new URL(dest || link);
    if (!dest && /^(on|pin|go|track)\./.test(d.hostname) && /\/t\/t/.test(d.pathname)) return null; // enlace de seguimiento sin destino
    for (const k of [...d.searchParams.keys()]) if (/^utm_|^(country|ref|aff|affiliate|gclid|fbclid)$/i.test(k)) d.searchParams.delete(k);
    return d.toString();
  } catch (e) { return null; }
}
// ¿El nombre del producto de la tienda es esta pala? Mismas palabras de modelo, mismos números, mismo año y ninguna variante de más o de menos.
export function esLaMisma(pala, nombre) {
  const of = new Set(tks(nombre));
  if (!of.size) return false;
  const anio = String(pala.y || "");
  const nom = nrm(pala.n);
  const antes = anio && nom.includes(anio) ? nom.slice(0, nom.indexOf(anio)) : nom; // lo que va tras el año es el jugador
  const nucleo = tks(antes);
  const todo = new Set(tks(pala.n));
  if (!nucleo.length || !nucleo.every((w) => of.has(w))) return false;
  const anioOf = [...of].filter((w) => /^20[12]\d$/.test(w));
  if (anioOf.length && anio && !anioOf.includes(anio)) return false;
  for (const w of of) {
    if (VARIANTES.has(w) && !todo.has(w)) return false;
    if (/\d/.test(w) && !/^20[12]\d$/.test(w) && w.length < 5 && !todo.has(w)) return false;
  }
  for (const w of nucleo) if (VARIANTES.has(w) && !of.has(w)) return false;
  return true;
}
export function ofertasValidas(pala, ofertas) {
  const out = [];
  for (const o of ofertas || []) {
    if (!o || o.country !== "es" || o.out_of_stock_since) continue;
    const p = o.price && Number(o.price.value_eur);
    if (!(p >= 10 && p <= 1500)) continue;
    const noms = nombresOferta(o.link || "");
    if (!noms.length || !noms.every((n) => esLaMisma(pala, n))) continue;
    const u = enlaceDirecto(o.link || "");
    if (!u) continue;
    out.push({ t: /^padelproshop$/i.test(o.store) ? "PadelPROShop" : o.store, p: Math.round(p * 100) / 100, u });
  }
  return out.sort((a, b) => a.p - b.p);
}
// Lee la lista de ofertas del HTML de la ficha de Padelful (va dentro de los datos de la página)
export function ofertasDeHtml(s) {
  const i = s.indexOf('\\"offers\\":[');
  if (i < 0) return [];
  const j = s.indexOf("[", i);
  let d = 0;
  for (let k = j; k < Math.min(s.length, j + 200000); k++) {
    if (s[k] === "[") d++;
    else if (s[k] === "]" && --d === 0) { try { return JSON.parse(JSON.parse('"' + s.slice(j, k + 1) + '"')); } catch (e) { return []; } }
  }
  return [];
}

export function urlSegunda(d, q) {
  const t = String(q || "").replace(/[^0-9A-Za-zÀ-ÿ. ]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!t) return null;
  const e = encodeURIComponent(t);
  if (d === "vinted") return "https://www.vinted.es/catalog?search_text=" + e;
  if (d === "wallapop") return "https://es.wallapop.com/search?keywords=" + e + "&order_by=price_low_to_high";
  return null;
}
