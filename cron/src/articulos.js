// Artículos propios por jornada: a vender, rachas, a fichar, riesgo de suplente, antes de la jornada, vuelven, clausulazos, parón y resumen.
// Una edición por jornada y tipo, repartidas por la semana (ver PLAN). La edición nueva sustituye a la anterior del mismo tipo.
// Las reglas y los datos están en functions/_lib/articulos.mjs. Sin jugadores que cumplan, ese artículo no se publica.
import { aVender, aFichar, clausulazos, paron, inicioJornada, esParon, subidasEntre, inicioParon, subidasBajadas, chollo, puntosPartido, vuelven, previa, riesgoSuplente, rachas, resumenJornada, hoyJuegan, loMejorDelDia, partidosDelDia, juegos } from "../../functions/_lib/articulos.mjs";
import { emparejar } from "../../functions/_lib/estados.mjs";
import { oncesArticulo, cambiosOnce } from "../../functions/_lib/onces.mjs";

const OWN_KEY = "own:news:v2", K_ST = "art:st:v1", SITE = "https://edumr.es/api/laquiniela/";
const FMT_HOY = 2; // súbelo para rehacer el «Hoy juegan» de hoy (sin aviso de Telegram)
const FORMATO = 5; // súbelo cuando cambie el formato de las filas para rehacer los artículos publicados
const escT = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Calendario de artículos (24/11/2026, Edu: «varios todos los días y que tengan sentido»). Cada tipo, una edición por jornada,
// desde X horas antes del primer partido y desde su hora del día (Madrid). Entre artículos 3 h o más, como mucho 3 al día de estos,
// de 09:00 a 22:59 y nunca el lunes (la jornada aún se juega), salvo «Antes de la jornada». Los de «antes» no salen si ya empezó.
// Semana normal (jornada de viernes a lunes):
//   Mar: Resumen de la jornada anterior (cuando están todos los puntos), A vender, Rachas
//   Mié: A fichar, Riesgo de suplente, Antes de la jornada (Puja, Quiniela y Porra)
//   Jue: Vuelven, Onces actualizados (12:00, publicarOnces), Clausulazos
//   Todos los días: Chollo del día y Subidas y bajadas (madrugada) · Vie–Lun: Puntos de cada partido · Lun 23:00: Onces recomendados
export const PLAN = [
  { t: "artvender", h: 96, hora: 12, antes: true },
  { t: "artrachas", h: 96, hora: 17 },
  { t: "artfichar", h: 72, hora: 10, antes: true },
  { t: "artsuplente", h: 72, hora: 13 },
  { t: "artprevia", h: 60, hora: 10, antes: true, lunes: true },
  { t: "artvuelven", h: 48, hora: 10, antes: true },
  { t: "artclaus", h: 48, hora: 16, antes: true },
  { t: "artparon", h: 999, hora: 19, antes: true, paron: true },
];
const SEMANALES = new Set(PLAN.map((x) => x.t).concat(["artresumen"]));
const AVISO = { arthoy: "📅 HOY JUEGAN", artdiares: "📊 LO MEJOR DEL DÍA", artvender: "🔻 A VENDER", artfichar: "✅ A FICHAR", artclaus: "💰 CLAUSULAZOS", artparon: "⏸️ PARÓN", artvuelven: "🔙 VUELVEN", artprevia: "⏰ ANTES DE LA JORNADA", artsuplente: "🔄 RIESGO DE SUPLENTE", artrachas: "🔥 RACHAS", artresumen: "🏆 RESUMEN DE LA JORNADA" };
const diaDe = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(t));

// Qué toca ahora (función pura, probada en tests/articulos-plan.test.mjs). own = artículos publicados; hechos = st.done.
export function tocaAhora({ now, dia, hora, ini, jn, own, hechos, paron, resumenListo }) {
  if (hora < 9 || hora >= 23) return null;
  const sem = (own || []).filter((x) => x && x.tipo === "articulo" && SEMANALES.has(String(x.art || "")));
  const ult = sem.reduce((m, x) => Math.max(m, x.publishedAt || 0), 0);
  if (now - ult < 3 * 3600000) return null;
  if (sem.filter((x) => diaDe(x.publishedAt || 0) === diaDe(now)).length >= 3) return null;
  // Entre dos artículos, alguna noticia de un jugador (si no hay ninguna, se espera 5 h)
  const hayNoticia = (own || []).some((x) => x && x.auto === "estado" && (x.publishedAt || 0) > ult);
  if (ult && !hayNoticia && now - ult < 5 * 3600000) return null;
  if (resumenListo && !hechos["artresumen" + (jn - 1)] && dia !== "Mon") return "artresumen";
  for (const x of PLAN) {
    if (hechos[x.t + jn]) continue;
    if (dia === "Mon" && !x.lunes) continue;
    if (x.paron ? !paron : (ini == null || now < ini - x.h * 3600000)) continue;
    if (x.antes && ini != null && now >= ini) continue;
    if (hora < x.hora) continue;
    return x.t;
  }
  return null;
}

// Artículos de días de partido (05/12/2026): «Hoy juegan» (desde las 10:00 del día con partidos) y «Lo mejor del día» (cuando todos los
// partidos de ese día han terminado hace 4 h o más, de hoy o de ayer). Una edición por día; no cuentan para el tope de los semanales.
export const DIARIOS = new Set(["arthoy", "artdiares"]);
export const ddDe = (t) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "numeric" }).format(new Date(t));
export function tocaDiario({ now, hora, jr, hechos }) {
  if (hora < 9 || hora >= 23) return null;
  const hoy = ddDe(now), ayer = ddDe(now - 86400000);
  for (const dd of [ayer, hoy]) {
    if (hechos["artdiares" + dd]) continue;
    const ms = partidosDelDia(jr, dd);
    if (!ms.length || !ms.every((m) => m.live && m.live.state === "final")) continue;
    const ult = ms.reduce((a, m) => Math.max(a, inicioJornada([m], now) || 0), 0);
    if (ult && now - ult >= 4 * 3600000) return { t: "artdiares", dd };
  }
  if (hora >= 10 && !hechos["arthoy" + hoy]) {
    const ms = partidosDelDia(jr, hoy);
    if (ms.length && !ms.every((m) => m.live && m.live.state === "final")) return { t: "arthoy", dd: hoy };
  }
  return null;
}

// Artículo «Quiniela y Porra» (06/12/2026, pedido de Edu): sale una vez por jornada, hasta 30 h antes del primer partido (desde las 09:00).
// No cuenta para el tope ni el hueco de los artículos semanales. Su aviso de Telegram es el de abajo y solo sale si NADIE ha jugado.
export function tocaJuegos({ now, hora, ini, jn, hechos }) {
  return hora >= 9 && hora < 23 && ini != null && now < ini && ini - now <= 30 * 3600000 && !(hechos || {})["artjuegos" + jn];
}

// Recordatorio de Telegram: si NADIE ha puesto ningún pronóstico, un aviso 26 h antes y otro 3 h antes de que empiece
// (Quiniela: el primer partido de la jornada; Porra: cada partido de Madrid o Barça). Imágenes fijas hechas por Edu.
export const NIVELES = [26, 3];
const IMG_QUINIELA = "https://edumr.es/img/aviso-quiniela.jpg?v=1", IMG_PORRA = "https://edumr.es/img/aviso-porra.jpg?v=1";
const K_REC = "rec:juegos:v1";
export function recordatorios({ now, ini, jn, porra, enviados }) {
  const env = enviados || {}, out = [];
  const nivel = (ko) => { const h = (ko - now) / 3600000; return h <= 0 || h > NIVELES[0] ? 0 : h <= NIVELES[1] ? NIVELES[1] : NIVELES[0]; };
  const nq = ini != null ? nivel(ini) : 0;
  if (nq && !env["q:" + jn + ":" + nq]) out.push({ tipo: "q", key: "q:" + jn + ":" + nq, nivel: nq, jn });
  for (const m of (porra && porra.matches) || []) {
    if (!m || m.started || !m.utcDate || Number(m.matchday) !== jn || (m.entries || []).length) continue; // con algún pronóstico, no hace falta
    const ko = Date.parse(m.utcDate), n = nivel(ko), key = "p:" + m.matchId + ":" + n;
    if (n && !env[key]) out.push({ tipo: "p", key, nivel: n, m });
  }
  return out;
}
// ¿Nadie ha puesto ni un pronóstico de la Quiniela de esa jornada? (se puede guardar a medias: basta con uno)
async function quinielaVacia(env, jn) {
  const hay = (e) => e && e.picks && Object.keys(e.picks).length > 0;
  const agg = await env.PORRA.get("all:" + jn, "json");
  if (agg && Object.values(agg).some(hay)) return false;
  const l = await env.PORRA.list({ prefix: "pred:" + jn + ":" });
  for (const k of (l.keys || []).slice(0, 60)) { const v = await env.PORRA.get(k.name, "json"); if (hay(v)) return false; }
  return true;
}
const quienTg = async (env) => { let chat = String(env.TELEGRAM_CHAT_ID || ""); if (!chat) { try { chat = String(((await env.PORRA.get("tg:avisos:v1", "json")) || {}).chat || ""); } catch (e) {} } return chat; };
async function recordarJuegos(env, f, { jr, jn, ini, now, hora, get }) {
  if (!env.TELEGRAM_BOT_TOKEN) return;
  const po = await get("porra");
  const rs = (await env.PORRA.get(K_REC, "json")) || { sent: {} };
  rs.sent = rs.sent || {};
  const cand = recordatorios({ now, ini, jn, porra: po, enviados: rs.sent });
  if (!cand.length) return;
  const chat = await quienTg(env);
  if (!chat) return;
  let cambio = false;
  for (const c of cand) {
    let texto, img;
    if (c.tipo === "q") {
      if (!(await quinielaVacia(env, jn))) { rs.sent[c.key] = now; cambio = true; continue; } // ya hay pronósticos: nada que avisar
      const pr = (jr.matches || []).filter((m) => m && !m.aplazado && m.date).sort((a, b) => (inicioJornada([a]) || 0) - (inicioJornada([b]) || 0))[0];
      texto = "📝 <b>AHORA TOCA HACER LA QUINIELA</b>\n\nJornada " + jn + (pr ? " · empieza el " + pr.day + " " + pr.date + " a las " + pr.time : "") + "\nNadie ha puesto todavía ningún pronóstico.\n\n👉 https://edumr.es/fantasy/quiniela/";
      img = IMG_QUINIELA;
    } else {
      const m = c.m;
      texto = "🎯 <b>AHORA TOCA HACER LA PORRA</b>\n\n" + escT(String(m.home || "").replace(/ (CF|FC|SAD)$/, "")) + " – " + escT(String(m.away || "").replace(/^(RC|FC) /, "")) + " · " + ddDe(Date.parse(m.utcDate)) + " " + new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(m.utcDate)) + "\nNadie ha puesto todavía su resultado.\n\n👉 https://edumr.es/fantasy/porra/";
      img = IMG_PORRA;
    }
    try {
      const r = await f("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: texto, parse_mode: "HTML", disable_notification: hora < 8, link_preview_options: { is_disabled: false, url: img, prefer_large_media: true, show_above_text: true } }) });
      const j = await r.json();
      if (j && j.ok) { rs.sent[c.key] = now; cambio = true; }
    } catch (e) {}
  }
  if (cambio) {
    for (const k of Object.keys(rs.sent)) if (now - rs.sent[k] > 14 * 86400000) delete rs.sent[k];
    await env.PORRA.put(K_REC, JSON.stringify(rs));
  }
}

export async function publicarArticulos(env, f = fetch, now = Date.now()) {
  if (!env || !env.PORRA) return { skipped: "sin kv" };
  if (new Date(now).getUTCMinutes() % 10 !== 7) return { skipped: "no toca" };
  const pm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", weekday: "short", hour: "2-digit", hour12: false }).formatToParts(new Date(now));
  const dia = (pm.find((x) => x.type === "weekday") || {}).value, hora = Number((pm.find((x) => x.type === "hour") || {}).value) % 24;
  const st = (await env.PORRA.get(K_ST, "json")) || { done: {} };
  st.done = st.done || {};
  // Cambio de diseño de los artículos (FORMATO): se vuelven a escribir los ya publicados de esta jornada, sin aviso de Telegram.
  const rehacer = st.v !== FORMATO;
  const get = (p) => f(SITE + p, { headers: { "user-agent": "edumr-cron" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const jr = await get("jornada");
  const jn = jr && Number(jr.matchday);
  if (!jn || !Array.isArray(jr.matches)) return { error: "sin jornada" };
  const ini = inicioJornada(jr.matches, now);
  try { await recordarJuegos(env, f, { jr, jn, ini, now, hora, get }); } catch (e) {} // recordatorio de Quiniela y Porra (solo si nadie ha jugado)
  let own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  let tipos;
  let diario = null; // { t, dd } si toca un artículo de día de partido
  let jRes = null;
  let rehacerHoy = false; // nuevo diseño del «Hoy juegan»: se reescribe el de hoy conservando su hora y sin aviso
  if (rehacer) {
    tipos = PLAN.map((x) => x.t).filter((t) => own.some((x) => x.id === t + jn));
  } else if (st.vh !== FMT_HOY && st.done["arthoy" + ddDe(now)] && own.some((x) => x.art === "arthoy" && ddDe(x.publishedAt || 0) === ddDe(now))) {
    diario = { t: "arthoy", dd: ddDe(now) }; tipos = ["arthoy"]; rehacerHoy = true;
  } else {
    // ¿Está completa la jornada anterior? Todos sus partidos (menos aplazados) con su artículo de puntos, o todos terminados hace 24 h.
    let listo = false;
    if (!st.done["artresumen" + (jn - 1)] && dia !== "Mon" && hora >= 9 && hora < 23) {
      jRes = await get("jornada?jornada=" + (jn - 1));
      const ms = (jRes && Array.isArray(jRes.matches) ? jRes.matches : []).filter((m) => !m.aplazado);
      const conPuntos = own.filter((x) => x && x.art === "artpuntos" && new RegExp("\\(J" + (jn - 1) + "\\)$").test(String(x.title || ""))).length;
      const fin = ms.length && ms.every((m) => m.live && m.live.state === "final");
      const ultimo = ms.reduce((m, x) => Math.max(m, inicioJornada([x], now) || 0), 0);
      listo = ms.length >= 5 && (conPuntos >= ms.length || (fin && now - ultimo >= 24 * 3600000));
      // 24/11/2026: el Athletic–Espanyol no tuvo artículo de puntos y el resumen esperaba 24 h. Si todos los partidos han terminado y
      // Futmondo ya ha publicado puntos de jugadores de todos los equipos de la jornada, está listo.
      if (!listo && fin) {
        const [pj0, mk0] = await Promise.all([get("puntos-jornada?jornada=" + (jn - 1)), get("mercado")]);
        const eqDe = new Map(((mk0 && mk0.players) || []).map((p) => [String(p.id), p.team]));
        const eqs = new Set(Object.entries((pj0 && pj0.pts) || {}).filter(([, v]) => Number(v) !== 0).map(([id]) => eqDe.get(id)).filter(Boolean));
        listo = eqs.size >= ms.length * 2;
      }
    }
    const t = tocaJuegos({ now, hora, ini, jn, hechos: st.done }) ? "artjuegos" : tocaAhora({ now, dia, hora, ini, jn, own, hechos: st.done, paron: esParon(ini, now), resumenListo: listo });
    if (!t) {
      diario = tocaDiario({ now, hora, jr, hechos: st.done });
      if (!diario) return { esperando: true };
      tipos = [diario.t];
    } else tipos = [t];
  }
  const [mk, es] = await Promise.all([get("mercado"), get("estados")]);
  const ps = mk && Array.isArray(mk.players) ? mk.players : [];
  // Sin mercado completo o sin cambios a 7 días no se escribe nada (saldrían listas falsas)
  if (ps.length < 300 || ps.filter((p) => p.chg7 != null).length < 300) return { error: "sin mercado" };
  const cambios = (es && Array.isArray(es.cambios)) ? es.cambios : [];
  const hechos = {
    artvender: async () => aVender(ps, jn, now),
    artfichar: async () => aFichar(ps, cambios, jn, now),
    artclaus: async () => clausulazos(ps, jn),
    artparon: async () => {
      let subidas = null;
      if (ini != null) { try { const vh = await env.PORRA.get("vh:v1", "json"); subidas = subidasEntre(vh, ps, inicioParon(ini), diaDe(now)); } catch (e) {} }
      return paron(ps, jn, ini, now, subidas);
    },
    artvuelven: async () => vuelven(ps, cambios, jn, ini, now),
    artprevia: async () => { const [po, pu, di] = await Promise.all([get("porra"), get("puja"), get("dificultad")]); return previa(ps, jr, jn, po, pu, di); },
    artsuplente: async () => {
      const su = await get("sustituciones");
      if (!su || !Array.isArray(su.jugadores)) return undefined;
      const casar = (nombre, club) => emparejar([{ id: "x", name: nombre, teamID: 1, position: 0 }], { 1: { name: club } }, ps, { estricto: true }).get("x") || null;
      return riesgoSuplente(ps, su.jugadores, jn, casar);
    },
    artrachas: async () => { const li = await get("lideres"); return li && Array.isArray(li.rachas) ? rachas(ps, li.rachas, jn) : undefined; },
    artresumen: async () => { const pj = await get("puntos-jornada?jornada=" + (jn - 1)); return pj && pj.pts ? resumenJornada(ps, pj.pts, jn - 1) : undefined; },
    artjuegos: async () => { const po = await get("porra"); if (!po && ((st.fallos || {})["artjuegos" + jn] || 0) < 5) return undefined; return juegos(jr, jn, po); },
    arthoy: async () => hoyJuegan(ps, jr, diario.dd),
    artdiares: async () => { const pj = await get("puntos-jornada?jornada=" + jn); return pj && pj.pts ? loMejorDelDia(ps, pj.pts, jr, diario.dd) : undefined; },
  };
  const nuevas = [];
  for (const t of tipos) {
    const clave = DIARIOS.has(t) ? t + diario.dd : t === "artresumen" ? t + (jn - 1) : t + jn;
    let a;
    try { a = await hechos[t](); } catch (e) { a = undefined; }
    // undefined = la fuente no respondió: se reintenta en las siguientes pasadas (hasta 6). null = con datos, pero nadie cumple: se da por hecho.
    if (a === undefined) { st.fallos = st.fallos || {}; st.fallos[clave] = (st.fallos[clave] || 0) + 1; if (st.fallos[clave] < 6) continue; }
    st.done[clave] = now;
    if (!a) continue;
    const prev = own.find((x) => x.art === t);
    // Una sola edición viva de cada tipo; los diarios conservan los de los últimos 3 días (cada día tiene su artículo)
    own = DIARIOS.has(t) ? own.filter((x) => x.id !== a.id && !(x.art === t && now - (x.publishedAt || 0) > 3 * 86400000)) : own.filter((x) => x.art !== t);
    const pa = (rehacer || rehacerHoy) && prev && prev.publishedAt ? prev.publishedAt : now; // al rehacer por formato se conserva su hora original
    const it = { id: a.id, title: a.title, lead: a.lead, body: a.body, status: "published", createdAt: pa, publishedAt: pa, thumb: "", club: "", players: a.players, tipo: "articulo", auto: "articulo", art: t, f: 1, fp: (a.body.match(/^@ (\S+) \|/m) || [])[1] || "" };
    own.unshift(it); nuevas.push(it);
  }
  if (nuevas.length) { own.sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0)); await env.PORRA.put(OWN_KEY, JSON.stringify(own.slice(0, 300))); }
  const ks = Object.keys(st.done);
  if (ks.length > 200) for (const k of ks.sort((a, b) => st.done[a] - st.done[b]).slice(0, ks.length - 150)) delete st.done[k];
  st.v = FORMATO;
  if (rehacerHoy || !st.vh) st.vh = FMT_HOY;
  await env.PORRA.put(K_ST, JSON.stringify(st));
  // Un aviso de Telegram por artículo, con su portada como vista previa (como los onces y el chollo)
  if (nuevas.length && !rehacer && !rehacerHoy) for (const it of nuevas) await avisarArticulo(env, f, it, now);
  return { nuevas: nuevas.map((x) => x.id) };
}

async function avisarArticulo(env, f, it, now) {
  if (!env.TELEGRAM_BOT_TOKEN || it.art === "artjuegos") return; // el de «Quiniela y Porra» solo avisa si nadie ha jugado (recordarJuegos)
  let chat = String(env.TELEGRAM_CHAT_ID || "");
  if (!chat) { try { chat = String(((await env.PORRA.get("tg:avisos:v1", "json")) || {}).chat || ""); } catch (e) {} }
  if (!chat) return;
  const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }).format(new Date(now))) % 24;
  const text = "<b>" + (AVISO[it.art] || "📰 ARTÍCULO NUEVO") + "</b>\n\n" + escT(it.title) + "\nhttps://edumr.es/fantasy/guiafantasy/noticias/ed-" + it.id;
  try { await f("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", disable_notification: hora < 8, link_preview_options: { is_disabled: false, prefer_large_media: true, show_above_text: true } }) }); } catch (e) {}
}

// Artículo «Subidas y bajadas»: se escribe cuando Futmondo actualiza los valores (lo llama el aviso de mercado de avisos.js).
// Id fijo: la edición nueva sustituye a la anterior. Devuelve el id publicado o "" si no hay datos.
export async function publicarMercado(env, ps, now = Date.now()) {
  if (!env || !env.PORRA) return "";
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" }).format(new Date(now));
  const a = subidasBajadas(ps, fecha);
  if (!a) return "";
  let own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  own = own.filter((x) => x.art !== "artmercado" && x.id !== a.id);
  own.unshift({ id: a.id, title: a.title, lead: a.lead, body: a.body, status: "published", createdAt: now, publishedAt: now, thumb: "", club: "", players: a.players, tipo: "articulo", auto: "articulo", art: "artmercado", f: 1, fp: (a.body.match(/^@ (\S+) \|/m) || [])[1] || "" });
  own.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0));
  await env.PORRA.put(OWN_KEY, JSON.stringify(own.slice(0, 300)));
  // Aviso de Telegram (20/11/2026): uno por jugador y día; de madrugada, en silencio. La vista previa es la portada del artículo (art-chollo.jpg).
  try {
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(now)), clave = dia + "|" + pid;
    const ya = await env.PORRA.get("art:chollo:tg:v1", "json");
    if (env.TELEGRAM_BOT_TOKEN && !(ya && ya.k === clave)) {
      let chat = String(env.TELEGRAM_CHAT_ID || "");
      if (!chat) { try { chat = String(((await env.PORRA.get("tg:avisos:v1", "json")) || {}).chat || ""); } catch (e) {} }
      const hora = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }).format(new Date(now)));
      if (chat) {
        const r = await fetch("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: "🏷️ <b>CHOLLO DEL DÍA</b>\n\n" + escT(a.title) + "\nhttps://edumr.es/fantasy/guiafantasy/noticias/ed-" + a.id, parse_mode: "HTML", disable_notification: hora < 8, link_preview_options: { is_disabled: false, prefer_large_media: true, show_above_text: true } }) });
        if (r && r.ok) await env.PORRA.put("art:chollo:tg:v1", JSON.stringify({ k: clave, at: now }));
      }
    }
  } catch (e) {}
  return a.id;
}

// Onces recomendados (caro, equilibrado y low cost): primera edición el lunes desde las 23:00 (cuando acaba la jornada) o, si no
// pudo ser, en cuanto se pueda de martes a viernes. Después, en cada pasada, si alguno de los elegidos pasa a lesionado o
// sancionado, se rehace y se dice quién sale y quién entra. Reglas en functions/_lib/onces.mjs.
const K_ONCE = "art:once:v1";
const FMT_ONCE = 4; // 4 = con puntos estimados (24/11/2026); 1 = 1-4-3-3 fijo; 2 = mejor de 7 formaciones; 3 = mejor entre 3-4-3, 3-5-2 y 4-4-2 (17/11/2026). Al subirlo se rehace la edición de la jornada sin avisar.
export async function publicarOnces(env, f = fetch, now = Date.now()) {
  if (!env || !env.PORRA) return { skipped: "sin kv" };
  if (new Date(now).getUTCMinutes() % 10 !== 7) return { skipped: "no toca" };
  const pm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", weekday: "short", hour: "2-digit", hour12: false }).formatToParts(new Date(now));
  const dia = (pm.find((x) => x.type === "weekday") || {}).value, hora = Number((pm.find((x) => x.type === "hour") || {}).value);
  const get = (p) => f(SITE + p, { headers: { "user-agent": "edumr-cron" } }).then((r) => (r.ok ? r.json() : null));
  const st = (await env.PORRA.get(K_ONCE, "json")) || {};
  const jr = await get("jornada");
  const jn = jr && Number(jr.matchday);
  if (!jn) return { error: "sin jornada" };
  // 09/12/2026: /jornada devolvió un instante la J15 a las 01:37 con los onces de la J16 ya avisados; "distinta" contaba como nueva y se
  // publicó y avisó la J15 y luego otra vez la J16. Una jornada menor que la guardada es una lectura mala: nunca es nueva.
  if (st.jn && jn < st.jn) return { skipped: "jornada anterior a la guardada" };
  const nueva = st.jn !== jn;
  // Segunda edición de la semana (24/11/2026, pedido de Edu: «un par de veces por semana»): el jueves desde las 12:00 se rehacen los tres
  // onces con los datos de ese día (estado, % de jugar, media) y se avisa. Una vez por jornada (st.ed2).
  const ed2 = !nueva && dia === "Thu" && hora >= 12 && st.ed2 !== jn && st.fmt === FMT_ONCE;
  const rehacer = !nueva && st.fmt !== FMT_ONCE;
  // Primera edición de la jornada: lunes desde las 23:00, o de martes a viernes
  if (nueva && !((dia === "Mon" && hora >= 23) || ["Tue", "Wed", "Thu", "Fri"].indexOf(dia) >= 0)) return { skipped: "fuera de hora" };
  if (nueva || ed2) { // primera y segunda edición: no pegadas a otro artículo (menos de 2 h)
    const own0 = (await env.PORRA.get(OWN_KEY, "json")) || [];
    const ult = own0.filter((x) => x && x.tipo === "articulo" && x.art !== "artmercado" && x.art !== "artchollo" && x.art !== "artpuntos" && x.art !== "artonce").reduce((m, x) => Math.max(m, x.publishedAt || 0), 0);
    if (now - ult < 2 * 3600000) return { skipped: "hace poco otro artículo" };
  }
  const mk = await get("mercado");
  const ps = mk && Array.isArray(mk.players) ? mk.players : [];
  if (ps.length < 300 || ps.filter((p) => p.prob != null).length < 300) return { error: "sin mercado" };
  let cambios = {};
  if (!nueva) {
    const porId = new Map(ps.map((p) => [String(p.id), p]));
    const caidos = Object.values(st.ids || {}).flat().filter((id) => { const p = porId.get(id); return p && (p.est === "lesionado" || p.est === "sancionado"); });
    if (!caidos.length && !rehacer && !ed2) return { sin_cambios: true };
  }
  const a = oncesArticulo(ps, jn);
  if (!a) return { error: "no se pudo completar" };
  if (!nueva) {
    cambios = rehacer ? {} : cambiosOnce(st.ids, a.ids, ps);
    // Se guardan también los cambios de antes para que la edición corregida los siga diciendo (la segunda edición de la semana empieza limpia)
    if (!ed2) for (const k of Object.keys(st.cambios || {})) cambios[k] = (st.cambios[k] || []).concat(cambios[k] || []);
    else cambios = {};
  }
  const fin = oncesArticulo(ps, jn, cambios);
  let own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  own = own.filter((x) => x.art !== "artonce");
  own.unshift({ id: fin.id, title: fin.title, lead: fin.lead, body: fin.body, status: "published", createdAt: nueva ? now : (st.at || now), publishedAt: nueva || ed2 ? now : (st.at || now), updatedAt: now, thumb: "", club: "", players: [], tipo: "articulo", auto: "articulo", art: "artonce", f: 1, fp: "" });
  own.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0));
  await env.PORRA.put(OWN_KEY, JSON.stringify(own.slice(0, 300)));
  await env.PORRA.put(K_ONCE, JSON.stringify({ jn, ids: fin.ids, cambios, fmt: FMT_ONCE, at: nueva ? now : (st.at || now), ed2: ed2 ? jn : (nueva ? 0 : (st.ed2 || 0)) }));
  if ((nueva || ed2) && env.TELEGRAM_BOT_TOKEN) {
    let chat = String(env.TELEGRAM_CHAT_ID || "");
    if (!chat) { try { chat = String(((await env.PORRA.get("tg:avisos:v1", "json")) || {}).chat || ""); } catch (e) {} }
    if (chat) { try { await f("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: "🏆 <b>ONCES RECOMENDADOS" + (ed2 ? " · ACTUALIZADOS" : "") + "</b>\n\n" + escT(fin.title) + "\nhttps://edumr.es/fantasy/guiafantasy/noticias/ed-" + fin.id, parse_mode: "HTML", link_preview_options: { is_disabled: false, prefer_large_media: true, show_above_text: true } }) }); } catch (e) {} } // la vista previa es la portada del artículo (art-once.jpg)
  }
  return { publicado: fin.id, nueva, ed2, cambios };
}

// Artículo «Chollo del día»: lo llama el diario cuando elige el chollo de hoy (mismo jugador y mismas reglas). Id fijo: sustituye al anterior.
export async function publicarChollo(env, ps, pid, now = Date.now(), dif) {
  if (!env || !env.PORRA) return "";
  const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" }).format(new Date(now));
  const a = chollo(ps, pid, fecha, dif);
  if (!a) return "";
  let own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  own = own.filter((x) => x.art !== "artchollo" && x.id !== a.id);
  own.unshift({ id: a.id, title: a.title, lead: a.lead, body: a.body, status: "published", createdAt: now, publishedAt: now, thumb: "", club: "", players: a.players, tipo: "articulo", auto: "articulo", art: "artchollo", f: 1, cf: 2, fp: (a.body.match(/^@ (\S+) \|/m) || [])[1] || "" });
  own.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0));
  await env.PORRA.put(OWN_KEY, JSON.stringify(own.slice(0, 300)));
  return a.id;
}

// ¿Falta el artículo del chollo de hoy? (el chollo ya elegido antes de existir el artículo, o corregido a otro jugador)
export async function cholloSinArticulo(env, pid, now = Date.now()) {
  if (!env || !env.PORRA || pid == null) return false;
  const dia = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(t));
  const own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  const x = own.find((y) => y && y.art === "artchollo");
  return !(x && x.cf === 2 && String(x.fp) === String(pid) && dia(x.publishedAt || 0) === dia(now)); // cf = formato del cuerpo (2: recuadros de colores)
}


// Artículo «Puntos del X – Y»: se escribe en cuanto el servidor guarda los puntos de un partido (los publica Futmondo).
// Devuelve los mismos partidos con `art` (id del artículo) y `top` (los tres mejores) para el aviso de Telegram. Si algo falla, el aviso sale sin enlace.
export async function publicarPuntos(env, items, f = fetch, now = Date.now()) {
  if (!env || !env.PORRA || !Array.isArray(items) || !items.length) return items || [];
  const get = (p) => f(SITE + p + (p.indexOf("?") < 0 ? "?" : "&") + "t=" + now, { headers: { "user-agent": "edumr-cron" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "").replace(/^barca$/, "barcelona"); // «Barça» del calendario = «Barcelona» de Futmondo (22/11/2026)
  const mismo = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
  const mk = await get("mercado");
  const ps = mk && Array.isArray(mk.players) ? mk.players : [];
  let own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  let cambio = false;
  const out = [];
  for (const it of items) {
    try {
      const [pj, jr] = await Promise.all([get("puntos-jornada?jornada=" + Number(it.j)), get("jornada?jornada=" + Number(it.j))]);
      if (ps.length < 300 || !pj || !pj.pts) { out.push(it); continue; }
      const m = jr && Array.isArray(jr.matches) ? jr.matches.find((x) => mismo(x.home, it.home) && mismo(x.away, it.away)) : null;
      const a = puntosPartido(ps, pj.pts, it, m && m.live && m.live.state === "final" && m.live.score ? m.live.score : "");
      if (!a) { out.push(it); continue; }
      const prev = own.find((x) => x.id === a.id); // si ya existía (rehacer en otro formato), conserva su hora de publicación
      own = own.filter((x) => x.id !== a.id);
      own.unshift({ id: a.id, title: a.title, lead: a.lead, body: a.body, status: "published", createdAt: prev ? prev.createdAt || now : now, publishedAt: prev ? prev.publishedAt || now : now, thumb: "", club: "", players: a.players, tipo: "articulo", auto: "articulo", art: "artpuntos", f: 2, mr: 1, pv: it.prov ? 1 : 0, pvc: 1, fp: (a.body.match(/^@ (\S+) \|/m) || [])[1] || "" });
      cambio = true;
      out.push(Object.assign({}, it, { art: a.id, top: a.top, eq: a.equipos, marcador: a.marcador }));
    } catch (e) { out.push(it); }
  }
  if (cambio) { own.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0)); await env.PORRA.put(OWN_KEY, JSON.stringify(own.slice(0, 300))); }
  return out;
}


// Rehace, de uno en uno y sin aviso de Telegram, los artículos de puntos escritos con un formato anterior (f distinto de 2: solo 5 mejores por equipo).
export async function rehacerPuntos(env, f = fetch, now = Date.now()) {
  if (!env || !env.PORRA) return 0;
  const own = (await env.PORRA.get(OWN_KEY, "json")) || [];
  // mr = ya se intentó poner el marcador: sin él, los artículos sin marcador (el calendario no emparejaba «Barça») se rehacen una vez más
  const x = own.find((y) => y && y.art === "artpuntos" && (y.f !== 2 || (!y.mr && !/^= MARCADOR/m.test(String(y.body || "")))));
  if (!x) return provisionalesPuntos(env, own, f, now);
  const m = String(x.title || "").match(/^Puntos del (.+) – (.+) \(J(\d+)\)$/);
  if (!m) return 0;
  const r = await publicarPuntos(env, [{ j: Number(m[3]), home: m[1], away: m[2] }], f, now);
  return r && r[0] && r[0].art ? 1 : 0;
}


// Puntos PROVISIONALES (Futmondo no cerró el partido): el artículo debe decirlo mientras lo sea y dejar de decirlo cuando Futmondo publique los definitivos.
// Revisa, de uno en uno, los artículos de puntos provisionales (pv = 1) y los de las últimas 12 h que aún no se han comprobado (sin pvc).
// Si lo que dicen no coincide con el estado del partido (`prov` de /puntos-jornada), se rehacen sin aviso de Telegram.
async function provisionalesPuntos(env, own, f, now) {
  const x = own.find((y) => y && y.art === "artpuntos" && y.f === 2 && (y.pv === 1 || (y.pvc !== 1 && now - (y.publishedAt || 0) < 12 * 3600000)));
  if (!x) return 0;
  const m = String(x.title || "").match(/^Puntos del (.+) – (.+) \(J(\d+)\)$/);
  if (!m) return 0;
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "").replace(/^barca$/, "barcelona");
  const mismo = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
  const r = await f(SITE + "puntos-jornada?jornada=" + Number(m[3]) + "&items=1&t=" + now, { headers: { "user-agent": "edumr-cron" } }).then((q) => (q.ok ? q.json() : null)).catch(() => null);
  if (!r || !Array.isArray(r.items)) return 0; // sin dato no se toca nada
  const it = r.items.find((i) => mismo(i.home, m[1]) && mismo(i.away, m[2]));
  if (!it) return 0;
  const prov = !!it.prov;
  if (prov === (x.pv === 1)) { x.pvc = 1; await env.PORRA.put(OWN_KEY, JSON.stringify(own)); return 0; } // ya dice lo que toca: solo se apunta como comprobado
  const res = await publicarPuntos(env, [{ j: Number(m[3]), home: m[1], away: m[2], ...(prov ? { prov: 1 } : {}) }], f, now);
  return res && res[0] && res[0].art ? 1 : 0;
}
