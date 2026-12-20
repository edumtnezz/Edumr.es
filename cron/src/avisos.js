import { publicarMercado } from "./articulos.js";
// avisos.js — avisos de Telegram para Edu (liga "Con Permisoo").
// Se ejecuta dentro del cron de 15 min (index.js) y solo manda lo NUEVO:
//   1) TODAS las noticias nuevas de FutbolFantasy (⭐ si nombran a un jugador tuyo,
//      🔔 si hablan de lesiones / sanciones / dudas / titularidad).
//   2) Alineación confirmada de TODOS los partidos (⭐ marca a tus jugadores).
//   3) Once probable actualizado: quién entra y quién sale (de todos los partidos).
//   4) Cambios en tus jugadores: el % de jugar de FutbolFantasy y el estado de Futmondo.
// Corre cada MINUTO (plan de pago de Cloudflare desde 01/11/2026) y lee las fuentes DIRECTAMENTE (endpoints noticias-rapido, probables?...,
// alineaciones-confirmadas?fresh=1: sin caché ni escrituras de KV) para ser rápido sin gastar el
// escrituras de KV. Noticias y alineaciones confirmadas: cada minuto; once probable: cada minuto el día del partido, menos a menudo si falta más. Solo de día (08:00–24:00).
// Todo sale de la propia web (/api/laquiniela/...), que a su vez lee fuentes reales.
// Si un dato falta no se inventa: simplemente no se avisa.
// Sin TELEGRAM_BOT_TOKEN (secreto de Cloudflare) no hace nada.

const SITE = "https://edumr.es/api/laquiniela/";
const WEB = "https://edumr.es/fantasy/guiafantasy/";
const NEWS_PFX = "https://www.futbolfantasy.com/laliga/noticias/";
// Enlace del aviso: las noticias de otras webs ya no se publican en la nuestra, así que el aviso (privado, solo para ti)
// lleva al artículo original; Telegram saca de él la miniatura. Las noticias propias llevan a nuestra web.
const newsUrl = (link) => {
  link = String(link || "");
  let m;
  if ((m = link.match(/^https:\/\/edumr\.es\/n\/([a-z0-9]+)$/))) return WEB + "noticias/ed-" + m[1];
  if (/^https:\/\//.test(link)) return link;
  return WEB + "noticias";
};
// Palabras clave del titular para detectar la misma historia contada por varias fuentes
const TSTOP = new Set("para sobre ante tras este esta estos estas desde entre hasta como pero sino aunque cuando donde jornada fantasy segun mientras tiene tienen habla hablan confirma confirman vuelve vuelven sigue siguen sera tambien despues antes porque quien dice parte medico oficial lesion lesionado lesiones baja bajas partido equipo entrenador convocatoria convocados convocado jugador jugadores ultima hora ultimo tras sera podria puede pide pasa deja queda recupera recuperacion real madrid barcelona atletico athletic bilbao club sevilla betis valencia villarreal getafe osasuna celta espanyol girona levante alaves mallorca rayo vallecano racing santander deportivo coruna oviedo elche sociedad cadiz granada almeria laliga liga copa".split(" "));
const tokens = (t) => Array.from(new Set(norm(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !TSTOP.has(w))));
// Misma historia: al menos 2 palabras clave compartidas (nombre/apellido, tema) y el 40 % de las del título más corto
const sameTok = (A, B) => { if (!A.length || !B.length) return false; const bs = new Set(B); const n = A.filter((w) => bs.has(w)).length; return n >= 2 && n >= 0.4 * Math.min(A.length, B.length); };
const slugM = (h, a) => String(h + "-" + a).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const matchUrl = (h, a) => WEB + "partido/" + slugM(h, a);
const STATE_KEY = "tg:avisos:v1";
const MAX_MSGS = 10;                // mensajes por pasada; lo que sobre espera a la siguiente
const NEWS_MAX_AGE = 4 * 3600e3;    // no se avisa de noticias con más de 4 h
const QUIET_FROM = 0, QUIET_TO = 8; // silencio de 00:00 a 08:00 (hora de Madrid)
const HOLD_DESDE = 75 * 60e3, HOLD_HASTA = 25 * 60e3; // espera del aviso de cambio de once probable antes de que salgan las alineaciones oficiales
export function esperaOnce(ko, now) { const falta = ko - now; return !!ko && falta <= HOLD_DESDE && falta > HOLD_HASTA; }

// ---------- utilidades de texto ----------
function norm(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function esc(s) { return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function decode(s) {
  return String(s || "").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

// Palabras que hacen que una noticia importe aunque no nombre a un jugador tuyo.
const KW = /\b(lesion\w*|baja|bajas|duda|dudas|dudoso|sancion\w*|apercibid\w*|expulsad\w*|suspendid\w*|molestias?|esguince|rotura|fractura|titular\w*|(no|tampoco|sin) (\w+ ){0,2}entren\w*|(sesion|entrenamiento) (\w+ ){0,10}sin)\b/;

const STOP = new Set(["de", "del", "la", "el", "da", "do", "dos", "van", "von", "di", "jr", "junior"]);
function hasWord(normText, tok) { return (" " + normText + " ").indexOf(" " + tok + " ") >= 0; }

// Jugadores tuyos que nombra un título. Devuelve los nombres tal cual vienen de Futmondo.
// `otros` = el resto de jugadores del mercado ({id, name}). Si el título nombra COMPLETO a otro jugador
// que comparte la palabra (ej. "Óscar Valentín" y tu "Valentín Gómez"), esa palabra no cuenta como tuyo.
function ownMatch(title, squad, otros) {
  const nt = norm(title);
  const mine = new Set((squad || []).map((p) => String(p.id)));
  const ajenos = (otros || []).filter((o) => o && o.name && !mine.has(String(o.id))).map((o) => norm(o.name)).filter((n) => n.indexOf(" ") >= 0 && hasWord(nt, n));
  const hits = [];
  for (const p of squad) {
    const full = norm(p.name);
    if (!full) continue;
    if (hasWord(nt, full)) { hits.push(p.name); continue; }
    if (full.indexOf(" ") >= 0 && full.split(" ").some((t) => t.length >= 5 && !STOP.has(t) && hasWord(nt, t) && !ajenos.some((a) => a.split(" ").indexOf(t) >= 0))) hits.push(p.name);
  }
  return hits;
}

// ---------- equipos ----------
const ALIAS = { barca: "barcelona", atleti: "atletico", santander: "racing" };
const FILL = new Set(["de", "del", "la", "cf", "fc", "club", "sad", "sd", "ud", "rcd", "rc", "balompie", "c", "f"]);
function teamSet(s) {
  return new Set(norm(s).split(" ").filter((w) => w && !FILL.has(w)).map((w) => ALIAS[w] || w));
}
// Mismo equipo si las palabras de uno están dentro de las del otro ("Betis" ⊂ "Real Betis").
// "Real Madrid" y "Atlético de Madrid" NO coinciden (ninguno contiene al otro).
function sameTeam(a, b) {
  const A = teamSet(a), B = teamSet(b);
  if (!A.size || !B.size) return false;
  const sub = (X, Y) => [...X].every((w) => Y.has(w));
  return sub(A, B) || sub(B, A);
}

// ---------- hora ----------
function madridOffsetMs(utcMs) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(utcMs));
  const g = (t) => Number(p.find((x) => x.type === t).value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - utcMs;
}
function madridHour(now) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", hourCycle: "h23", hour: "2-digit" }).format(new Date(now))) % 24; // % 24: algunos motores dan «24» a medianoche y el silencio no valdría
}
function hhmm(ms) {
  return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms));
}
// "31/10" + "16:14" (hora de Madrid) -> milisegundos. 0 si falta algún dato.
function newsAt(date, time, now) {
  const dm = String(date || "").match(/(\d{1,2})\/(\d{1,2})/);
  const tm = String(time || "").match(/(\d{1,2}):(\d{2})/);
  if (!dm || !tm) return 0;
  const year = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", year: "numeric" }).format(new Date(now)));
  const naive = Date.UTC(year, Number(dm[2]) - 1, Number(dm[1]), Number(tm[1]), Number(tm[2]));
  let t = naive - madridOffsetMs(naive);
  t = naive - madridOffsetMs(t);
  if (t > now + 36 * 3600e3) t = Date.UTC(year - 1, Number(dm[2]) - 1, Number(dm[1]), Number(tm[1]), Number(tm[2])) - madridOffsetMs(naive);
  return t;
}

// ---------- plantilla ----------
// Estado en una sola clave: "" y "ok" son lo mismo (disponible); así no se avisa de cambios que no lo son.
function estadoClave(s) {
  s = String(s || "");
  if (!s || s === "ok") return "";
  if (/^injured/.test(s)) return "injured";
  return s;
}
// Qué le pasa al jugador, en claro y en español. Un valor desconocido de Futmondo se enseña tal cual, sin traducirlo a ojo.
function fraseEstado(clave, info) {
  const det = String(info || "").trim().replace(/\.$/, "");
  if (!clave) return "vuelve a estar disponible";
  if (clave === "injured") return "lesionado" + (det ? " (" + det + ")" : "");
  if (clave === "doubt") return "pasa a ser duda" + (det ? " (" + det + ")" : "");
  if (clave === "redcard") return "sancionado, no puede jugar" + (det ? " (" + det + ")" : "");
  if (clave === "yellowcard") return "apercibido: con una amarilla más, sancionado";
  return "estado: " + clave;
}
// Día de Madrid "2026-11-14"
function diaMadrid(now) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}
// ¿Toca mandar el mercado? Los valores cambiaron, llevan 6 min quietos y no se ha mandado este cambio. Uno por cada actualización
// REAL de Futmondo: el primero del día siempre; otro el mismo día solo si 50 jugadores o más tienen un valor distinto al del último
// aviso (nCamb). Un retoque suelto por la tarde no avisa (Edu, 14 y 15/11/2026).
function mercadoListo(st, now, hoy, nCamb) {
  // OJO (16/11/2026): antes bastaba con «hoy aún no se mandó», y un retoque suelto de la tarde acababa saliendo a las 00:00 del día
  // siguiente. Ahora, si ya hay foto del último aviso (pxMap), SIEMPRE hacen falta 50 jugadores o más con otro valor.
  const real = st.pxMap ? nCamb >= 50 : st.pxDay !== hoy;
  return !!(st.pxVAt && now - st.pxVAt >= 6 * 60e3 && st.pxSent !== st.pxV && real);
}
function statusLabel(s) {
  s = String(s || "");
  if (!s) return "sin aviso";
  if (s === "doubt") return "duda";
  if (/^injured/.test(s)) return "lesionado";
  return s; // cualquier otro valor de Futmondo se enseña tal cual, sin traducirlo a ojo
}
function lineupNames(side) {
  const out = [];
  ["portero", "defensas", "medios", "delanteros"].forEach((k) => (side && side[k] || []).forEach((p) => { if (p && p.name) out.push(norm(p.name)); }));
  return out;
}
// Dentro del MISMO equipo basta con compartir una palabra de 4+ letras ("Vinícius Júnior" ≈ "Vinicius Jr").
function inLineup(pname, names) {
  const toks = norm(pname).split(" ").filter((t) => t.length >= 4 && !STOP.has(t));
  const pn = norm(pname);
  return names.some((ln) => ln === pn || ln.split(" ").some((t) => toks.indexOf(t) >= 0));
}

// Qué nombres del once son este jugador mío. Primero el nombre exacto; si no, los que comparten una palabra (4+ letras), pero
// quedándose con los que no traen palabras de más ("Williams" encaja con Iñaki Williams; "Nico Williams" NO).
// Así, con Nico en tu plantilla y los dos Williams en el once, solo Nico lleva ⭐ (Edu, 20/11/2026).
function matchesIn(pname, names) {
  const pn = norm(pname);
  if (names.indexOf(pn) >= 0) return [pn];
  const toks = pn.split(" ").filter((t) => t.length >= 4 && !STOP.has(t));
  const c = names.filter((ln) => ln.split(" ").some((t) => toks.indexOf(t) >= 0));
  if (c.length < 2) return c;
  const ps = new Set(pn.split(" "));
  const sub = c.filter((ln) => ln.split(" ").every((t) => ps.has(t) || STOP.has(t)));
  return sub.length ? sub : c;
}
// ¿Es de mis jugadores? (mismo equipo + nombre parecido). Devuelve el nombre con ⭐ si lo es. `names`: todo el once de ese equipo.
function star(squad, team, name, names) {
  const n = norm(name), lista = names && names.length ? names : [n];
  const mine = squad.some((p) => sameTeam(p.team, team) && matchesIn(p.name, lista).indexOf(n) >= 0);
  return (mine ? "⭐" : "") + name;
}
function posLine(label, arr, squad, team, names) {
  return arr && arr.length ? label + ": " + arr.map((p) => esc(star(squad, team, p.name, names))).join(", ") : "";
}

// Dinero en español: 131484278 → "131,5M€", 552707 → "553k€"
function eur(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, "").replace(".", ",") + "M€";
  return Math.round(a / 1e3) + "k€";
}
const hash = (str) => { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return String(h); };

// Aviso de noticia con titular llamativo (la primera línea es lo que se ve en la lista de chats)
function noticiaTexto(title, hits, resumen, link, src) {
  const t = norm(title);
  const tag = /\b(lesion\w*|rotura|fractura|esguince|baja|bajas)\b/.test(t) ? "🚑 <b>BAJA</b>"
    : /\b(sancion\w*|apercibid\w*|expulsad\w*|suspendid\w*)\b/.test(t) ? "🟥 <b>SANCIÓN</b>"
    : /\b(duda|dudas|dudoso|molestias?)\b/.test(t) ? "⚠️ <b>DUDA</b>"
    : /\btitular\w*/.test(t) ? "✅ <b>TITULAR</b>" : "📰 <b>ÚLTIMA HORA</b>";
  return tag + (hits.length ? "  ·  ⭐ <b>TU JUGADOR</b>" : "") + "\n<b>" + esc(title) + "</b>" +
    (resumen ? "\n\n" + esc(resumen) : "") + (hits.length ? "\n\n⭐ Afecta a: <b>" + esc(hits.join(", ")) + "</b>" : "") +
    "" +
    "\n\n👉 <b>Más información:</b>\n" + newsUrl(link);
}

// Aviso de mercado: 5 mayores subidas y 5 mayores bajadas (valores de Futmondo). null si no hay cambios.
function mercadoTexto(ps, own, sig, artId) {
  const up = ps.filter((p) => p.change > 0).sort((a, b) => b.change - a.change).slice(0, 5);
  const down = ps.filter((p) => p.change < 0).sort((a, b) => a.change - b.change).slice(0, 5);
  if (!up.length && !down.length) return null;
  // Una línea por jugador, bien visible: "1 Berenguer 🟢▲ +888k€" / "1 Comesaña 🔻🔴 −395k€"
  const fila = (p, i, sube) => "<b>" + (i + 1) + "</b>  " + (own.has(String(p.id)) ? "⭐" : "") + "<b>" + esc(p.name) + "</b>  " + (sube ? "🟢▲ <b>+" : "🔻🔴 <b>−") + eur(p.change) + "</b>";
  // Primera línea (la que se ve en la lista de chats): quién sube más y quién baja más, sin adornos
  const gancho = [up[0] ? "📈 Sube más: <b>" + esc(up[0].name) + " +" + eur(up[0].change) + "</b>" : "", down[0] ? "📉 Baja más: <b>" + esc(down[0].name) + " −" + eur(down[0].change) + "</b>" : ""].filter(Boolean).join("\n");
  return "💹 <b>MERCADO ACTUALIZADO</b>\n" + gancho + "\n\n" +
    (up.length ? "📈 <b>TOP 5 SUBIDAS</b>\n" + up.map((p, i) => fila(p, i, true)).join("\n") : "") +
    (up.length && down.length ? "\n\n" : "") +
    (down.length ? "📉 <b>TOP 5 BAJADAS</b>\n" + down.map((p, i) => fila(p, i, false)).join("\n") : "") +
    (artId ? "\n\n👉 <b>Subidas y bajadas:</b>\n" + WEB + "noticias/ed-" + artId + "?v=" + sig : "\n\n👉 <b>Todo el mercado:</b>\n" + WEB + "mercado?v=" + sig);
}

// ---------- Telegram ----------
async function tg(env, f, method, body) {
  try {
    const r = await f("https://api.telegram.org/bot" + env.TELEGRAM_BOT_TOKEN + "/" + method, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return await r.json();
  } catch (e) { return null; }
}
async function send(env, f, chat, text, opts) {
  opts = opts || {};
  // Los onces van siempre en UN solo mensaje de texto; la vista previa es una imagen fija de Edu (opts.previewUrl) o ninguna (opts.noPreview).
  // previewUrl: la vista previa usa esa dirección (una imagen fija) en vez del primer enlace del texto
  const lp = opts.noPreview ? { is_disabled: true } : opts.previewUrl ? { is_disabled: false, url: opts.previewUrl, prefer_large_media: true, show_above_text: true } : opts.small ? { is_disabled: false, prefer_small_media: true } : { is_disabled: false, prefer_large_media: true };
  const j = await tg(env, f, "sendMessage", { chat_id: chat, text, parse_mode: "HTML", link_preview_options: lp, ...(opts.silent ? { disable_notification: true } : {}) });
  return !!(j && j.ok);
}
// "dom 1 nov · 16:15" (hora de Madrid)
function cuandoKo(ms) {
  if (!ms) return "";
  const d = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" }).format(new Date(ms)).replace(/\./g, "").replace(",", "");
  return d + " · " + hhmm(ms);
}
// El primer chat privado que escribe /start al bot queda como dueño (igual que el bot de la web).
async function findChat(env, f) {
  const j = await tg(env, f, "getUpdates", { limit: 100, allowed_updates: ["message"] });
  const ups = (j && j.ok && j.result) || [];
  for (const u of ups) {
    const m = u.message;
    if (m && m.chat && m.chat.type === "private" && /^\/start/.test(m.text || "")) return String(m.chat.id);
  }
  return "";
}

// Las noticias de otras webs ya no son públicas: la web las deja en KV (ff:news:cron:v1) cada vez que se refrescan; aquí se pide el refresco y se lee de ahí.
async function leerNoticias(env, f, now) {
  try { await f(SITE + "noticias?warm=1&t=" + now, { headers: { "user-agent": "edumr-cron" } }).then((r) => r.text()); } catch (e) {}
  const c = await env.PORRA.get("ff:news:cron:v1", "json");
  if (!c || !Array.isArray(c.noticias)) throw new Error("sin noticias");
  return { noticias: c.noticias };
}

async function getJson(f, path) {
  const r = await f(SITE + path, { headers: { "user-agent": "edumr-cron" } });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}

// ---------- lo principal ----------
// deps solo sirve para las pruebas (fetch falso y reloj).
export async function avisar(env, deps) {
  const f = (deps && deps.fetch) || fetch;
  const now = (deps && deps.now) || Date.now();
  if (!env || !env.TELEGRAM_BOT_TOKEN || !env.PORRA) return { skipped: "sin token" };

  let st = null;
  try { st = await env.PORRA.get(STATE_KEY, "json"); } catch (e) { return { skipped: "sin estado" }; }
  const firstRun = !st || !st.init;
  if (!st) st = { init: false, chat: String(env.TELEGRAM_CHAT_ID || ""), news: [], conf: [], sq: {} };
  if (!st.chat) st.chat = String(env.TELEGRAM_CHAT_ID || "");
  let dirty = false;

  if (!st.chat) {
    st.chat = await findChat(env, f);
    if (!st.chat) return { skipped: "esperando /start" };
    dirty = true;
  }

  const quiet = madridHour(now) >= QUIET_FROM && madridHour(now) < QUIET_TO;
  const mnt = new Date(now).getUTCMinutes();
  const all = !!(deps && deps.allTicks);                  // solo para pruebas
  const near = (ko, a, b) => !ko || (ko >= now + a && ko <= now + b); // sin hora conocida: se mira por si acaso
  const doMios = all || mnt % 15 === 0 || !Object.keys(st.sq || {}).length; // plantilla: cada 15 min
  const doList = !quiet && (all || mnt === 0 || !st.ml);   // lista de partidos: cada hora
  // El once confirmado solo se pide si algún partido empieza en las próximas 2 h y media (o acaba de empezar).
  const wantConf = !quiet && (all || (st.ml || []).some((m) => near(m.ko, -20 * 60e3, 150 * 60e3)));
  const skip = () => Promise.reject(new Error("no toca"));

  // Lecturas directas de la fuente (sin caché ni escrituras de KV): así los avisos son rápidos.
  const [rNews, rCl, rConf] = await Promise.allSettled([
    leerNoticias(env, f, now),
    doMios ? getJson(f, "mios?t=" + now) : skip(),
    wantConf ? getJson(f, "alineaciones-confirmadas?run=1&fresh=1&t=" + now) : skip(),
  ]);
  const mios = rCl.status === "fulfilled" && Array.isArray(rCl.value.mios) ? rCl.value.mios : null;
  const cover = rCl.status === "fulfilled" ? rCl.value.cover : null;
  // Si esta vez no hay plantilla (no toca o fallo puntual de la fuente), se usa la última buena guardada.
  const squad = mios && mios.length ? mios : Object.keys(st.sq || {}).map((id) => ({ id, name: st.sq[id].n, team: st.sq[id].t }));

  const queue = []; // { text, commit, photos?, small? }
  let mkP; const getMk = () => mkP || (mkP = getJson(f, "mercado"));

  // 1) Noticias
  if (rNews.status === "fulfilled" && Array.isArray(rNews.value.noticias)) {
    const sent = new Set(st.news || []);
    const items = rNews.value.noticias.slice(0, 60).filter((x) => x && x.link && x.title);
    const ext = (x) => x.src && x.src !== "FutbolFantasy";
    // Historial de titulares de las últimas 12 h para no avisar dos veces de la misma historia (aunque la cuenten fuentes distintas)
    const migrar = !st.nt; // primera vez con varias fuentes: lo que ya hay de Comuniate/Jornada Perfecta se da por visto
    st.nt = (st.nt || []).filter((e) => now - e.t < 12 * 3600e3);
    if (migrar) items.filter((x) => !ext(x)).forEach((x) => { const at0 = newsAt(x.date, x.time, now); if (at0 && now - at0 < 12 * 3600e3) st.nt.push({ k: tokens(decode(x.title)), t: at0, s: x.src || "FutbolFantasy" }); });
    const cands = [];
    // Resto de jugadores del mercado: sirve para no confundir "Óscar Valentín" con tu "Valentín Gómez"
    let otros = [];
    if (items.some((x) => !sent.has(x.link))) { try { otros = ((await getMk()).players || []).map((p) => ({ id: p.id, name: p.name })); } catch (e) {} }
    for (const x of items) {
      if (sent.has(x.link)) continue;
      const title = decode(x.title);
      if (migrar && ext(x)) { st.news = (st.news || []).concat([x.link]).slice(-200); dirty = true; continue; }
      const at = x.dateOnly ? (x.hoy ? now : 0) : (x.ts || newsAt(x.date, x.time, now));
      if (!firstRun && !(at && now - at <= NEWS_MAX_AGE)) continue;
      const hits = ownMatch(title, squad, otros);
      const kw = KW.test(norm(title));
      cands.push({ x, title, at, hits, kw, k: tokens(title), s: x.src || "FutbolFantasy" });
    }
    cands.sort((a, b) => a.at - b.at); // las más antiguas primero
    const aceptadas = [];
    const nuevas = [];
    for (const c of cands) {
      // Solo cuenta como repetida si la historia ya salió en OTRA fuente (dos noticias seguidas de la misma fuente son distintas)
      const dup = st.nt.some((e) => e.s !== c.s && sameTok(c.k, e.k)) || aceptadas.some((e) => e.s !== c.s && sameTok(c.k, e.k));
      if (dup) { st.news = (st.news || []).concat([c.x.link]).slice(-200); dirty = true; continue; } // misma historia: se da por vista sin avisar
      aceptadas.push({ k: c.k, s: c.s }); nuevas.push(c);
    }
    for (const c of nuevas.slice(0, firstRun || quiet ? 0 : MAX_MSGS)) {
      let resumen = ""; // sin resumen: ya no se lee el texto de otras webs
      c.resumen = resumen;
    }
    // Decisión de Edu (08/11): ya no se avisa de noticias de otras webs. Solo se marcan como vistas; el redactor las compara por dentro.
    for (const c of nuevas) {
      st.news = (st.news || []).concat([c.x.link]).slice(-200); st.nt = (st.nt || []).concat([{ k: c.k, t: c.at || now, s: c.s }]).slice(-150); dirty = true;
    }
  }

  // 2) Alineaciones confirmadas (todos los partidos; ⭐ marca a tus jugadores). Solo cerca de cada partido.
  // Partidos ADELANTADOS (J23 el 2/12/2026): su once confirmado está en su jornada real, se pide aparte si están cerca
  const confAd = [];
  if (wantConf) {
    const adMd = [...new Set((st.ml || []).filter((m) => m.md && near(m.ko, -20 * 60e3, 150 * 60e3)).map((m) => m.md))];
    for (const n of adMd) { try { const c = await getJson(f, "alineaciones-confirmadas?jornada=" + n + "&fresh=1&t=" + now); (c.matches || []).forEach((m) => confAd.push({ md: n, m })); } catch (e) {} }
  }
  if (wantConf && ((rConf.status === "fulfilled" && Array.isArray(rConf.value.matches)) || confAd.length)) {
    const md0 = (rConf.status === "fulfilled" && rConf.value.matchday) || 0;
    const seenConf = new Set(st.conf || []);
    const lista = (rConf.status === "fulfilled" && Array.isArray(rConf.value.matches) ? rConf.value.matches.map((m) => ({ md: md0, m })) : []).concat(confAd);
    for (const { md, m } of lista) {
      if (!m || !m.home || !m.away) continue;
      const key = md + ":" + norm(m.home.name) + "-" + norm(m.away.name);
      if (seenConf.has(key)) continue;
      const commit = () => { st.conf = (st.conf || []).concat([key]).slice(-120); dirty = true; };
      if (firstRun) { commit(); continue; }
      const cuando = [m.day, m.time].filter(Boolean).join(" ");
      // nombres como los usa la web (lista de partidos) para que el enlace abra el partido correcto
      const web = (st.ml || []).find((x) => sameTeam(x.home, m.home.name) && sameTeam(x.away, m.away.name)) || { home: m.home.name, away: m.away.name };
      const fuera = [];
      for (const p of squad) {
        const side = sameTeam(p.team, m.home.name) ? m.home : sameTeam(p.team, m.away.name) ? m.away : null;
        if (side && !matchesIn(p.name, lineupNames(side)).length) fuera.push(p.name);
      }
      // Una línea en blanco entre portero, defensas, medios y delanteros para que se lea sin apretar
      const bloque = (t) => { const nn = lineupNames(t); return "<b>" + esc(t.name) + "</b>" + (t.formation ? " (" + esc(t.formation) + ")" : "") + "\n\n" +
        [posLine("Por", t.portero, squad, t.name, nn), posLine("Def", t.defensas, squad, t.name, nn), posLine("Med", t.medios, squad, t.name, nn), posLine("Del", t.delanteros, squad, t.name, nn)].filter(Boolean).join("\n\n"); };
      const text = "✅ <b>ONCE CONFIRMADO · " + esc(m.home.name.toUpperCase()) + " - " + esc(m.away.name.toUpperCase()) + "</b>" + (cuando ? "\n🕒 " + esc(cuando) : "") +
        "\n\n" + bloque(m.home) + "\n\n\n" + bloque(m.away) + (fuera.length ? "\n\n\n⚠️ <b>Tuyos fuera del once:</b> " + esc(fuera.join(", ")) : "") +
        "\n\n👉 <b>Míralo en tu web:</b>\n" + matchUrl(web.home, web.away);
      queue.push({ text, commit, previewUrl: "https://edumr.es/img/aviso-once-confirmado.jpg?v=1" });
      try { await publicarOnceWeb(env, m, md, key); } catch (e) {}
    }
  }

  // Partidos que ya tienen el once confirmado en esta pasada (para no mandar además el probable)
  const confSet = (wantConf && rConf.status === "fulfilled" && Array.isArray(rConf.value.matches)
    ? rConf.value.matches.filter((m) => m && m.home && m.away).map((m) => ({ home: m.home.name, away: m.away.name })) : [])
    .concat(confAd.filter((x) => x.m && x.m.home && x.m.away).map((x) => ({ home: x.m.home.name, away: x.m.away.name })));

  // 2b) Once probable actualizado: quién entra y quién sale. Se lee directo de FutbolFantasy (partidos de las próximas 72 h, más seguido cuanto más cerca); solo avisa si el once cambia de verdad.
  if (!quiet) {
    try {
      if (doList) {
        const est = await getJson(f, "alineaciones-estado");
        const items = (est.items || []).filter((i) => i && i.home && i.away).map((i) => ({ home: i.home, away: i.away, ko: i.ko || 0, hc: i.hc || "", ac: i.ac || "" }));
        // Partidos ADELANTADOS de otra jornada (J23 el 2/12/2026): también avisan de su once probable, con su jornada real
        try {
          const ap = await getJson(f, "aplazados");
          const adJ = [...new Set(((ap && ap.adelantados) || []).map((x) => Number(x.matchday)).filter((n) => n && n !== Number(est.matchday)))];
          for (const n of adJ) {
            const e2 = await getJson(f, "alineaciones-estado?jornada=" + n);
            (e2.items || []).filter((i) => i && i.home && i.away).forEach((i) => items.push({ home: i.home, away: i.away, ko: i.ko || 0, hc: i.hc || "", ac: i.ac || "", md: n }));
          }
        } catch (e) {}
        if (items.length && JSON.stringify(items) !== JSON.stringify(st.ml || null)) { st.ml = items; st.mlMd = est.matchday || 0; dirty = true; }
      }
      st.pr = st.pr || {};
      // Cuanto más cerca el partido, más seguido: <3 h cada minuto, <24 h cada 5 min, <72 h cada 15 min
      const todo = (st.ml || []).filter((m) => {
        if (all || !m.ko) return true;
        const falta = m.ko - now;
        if (falta > 72 * 3600e3 || falta < 0) return false;
        return falta <= 3 * 3600e3 || (falta <= 24 * 3600e3 ? mnt % 5 === 0 : mnt % 15 === 0);
      });
      const res = await Promise.all(todo.map(async (m) => {
        try { return { m, d: await getJson(f, "probables?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&t=" + now) }; } catch (e) { return null; }
      }));
      for (const r of res) {
        if (!r) continue;
        const { m, d } = r;
        const key = (m.md || st.mlMd || 0) + ":" + norm(m.home) + "-" + norm(m.away);
        const prev = st.pr[key];
        const posCod = (v) => { v = norm(v); return /portero/.test(v) ? "POR" : /defens/.test(v) ? "DEF" : /medi|centro/.test(v) ? "MED" : /delant/.test(v) ? "DEL" : ""; };
        const X = (side) => (side && side.starters || []).map((p) => ({ n: p.name, p: Number.isFinite(p.prob) ? p.prob : null, s: posCod(p.pos) }));
        const H = X(d.home), A = X(d.away);
        if (H.length < 10 || A.length < 10) continue; // página sin once: no se interpreta como "han salido todos"
        const nuevo = { h: H, a: A, fh: (d.home && d.home.formation) || "", fa: (d.away && d.away.formation) || "" };
        // Primera vez que lo vemos, o referencia antigua con más de 11 titulares (FutbolFantasy mezclaba dos onces): se guarda sin avisar
        if (!prev || firstRun || (prev.h || []).length > 11 || (prev.a || []).length > 11) { st.pr[key] = nuevo; dirty = true; continue; }
        const old = (arr) => (arr || []).map((x) => (typeof x === "string" ? { n: x, p: null, s: "" } : x)); // estado antiguo: solo nombres
        const ORD = { POR: 0, DEF: 1, MED: 2, DEL: 3, "": 4 };
        // Solo quién ENTRA y quién SALE del once (los cambios de % ya no avisan: era demasiado ruido)
        const diff = (team, ahora, antes, fAntes, fAhora) => {
          antes = old(antes);
          const mb = new Map(antes.map((x) => [norm(x.n), x])), mn = new Map(ahora.map((x) => [norm(x.n), x]));
          const nm = (x, lista) => "<b>" + esc(star(squad, team, x.n, lista.map((y) => norm(y.n)))) + "</b>" + (x.s ? " (" + x.s + ")" : "");
          const byPos = (a, b) => (ORD[a.s || ""] - ORD[b.s || ""]);
          const entra = ahora.filter((x) => !mb.has(norm(x.n))).sort(byPos);
          const sale = antes.filter((x) => !mn.has(norm(x.n))).sort(byPos);
          if (!entra.length && !sale.length) return null;
          const sist = fAhora && fAntes && fAhora !== fAntes ? "\nSistema " + esc(fAntes) + " → " + esc(fAhora) : "";
          const l = [].concat(entra.map((x) => "🟢 Entra: " + nm(x, ahora)), sale.map((x) => "🔴 Sale: " + nm(x, antes)));
          return { team, txt: l.join("\n") + sist };
        };
        const dd = [diff(m.home, H, prev.h, prev.fh, nuevo.fh), diff(m.away, A, prev.a, prev.fa, nuevo.fa)].filter(Boolean);
        const commit = () => { st.pr[key] = nuevo; dirty = true; };
        if (!dd.length) continue;
        // Si ese partido ya tiene el once CONFIRMADO, no se manda también el probable: solo se guarda
        if (confSet.some((c) => sameTeam(c.home, m.home) && sameTeam(c.away, m.away))) { commit(); continue; }
        // Hora de las alineaciones oficiales (entre 75 y 25 min antes del partido): el cambio del probable suele ser el once real
        // que FutbolFantasy acaba de copiar, y el confirmado llega unos minutos después. Se espera sin guardar ni avisar (21/11/2026);
        // si el confirmado no llega a tiempo (faltan menos de 25 min), se avisa como siempre.
        if (!all && esperaOnce(m.ko, now)) continue;
        const cu = cuandoKo(m.ko);
        // 20/12/2026 (Edu): «ONCE DEL ATHLETIC» parecía el once confirmado. El título dice que es un CAMBIO en el once PROBABLE
        // y debajo se recuerda que aún no es el oficial: «CAMBIO EN EL ONCE PROBABLE · ATHLETIC» (dos equipos: «… · ATHLETIC - REAL SOCIEDAD»).
        const titulo = "CAMBIO EN EL ONCE PROBABLE · " + (dd.length === 1 ? dd[0].team.toUpperCase() : m.home.toUpperCase() + " - " + m.away.toUpperCase());
        const cuerpo = dd.length === 1 ? dd[0].txt : dd.map((x) => "<b>" + esc(x.team) + "</b>\n" + x.txt).join("\n\n");
        const text = "🔄 <b>" + esc(titulo) + "</b>\n<i>Once probable, no es el confirmado</i>\n⚽ " + esc(m.home) + " vs " + esc(m.away) + (cu ? " · " + esc(cu) : "") + "\n\n" + cuerpo + "\n\n👉 <b>Míralo en tu web:</b>\n" + matchUrl(m.home, m.away);
        queue.push({ text, commit, previewUrl: "https://edumr.es/img/aviso-cambio-once.jpg?v=1" });
      }
    } catch (e) {}
  }

  // 2c) Mercado actualizado: un aviso por cada actualización real de Futmondo, en el momento en que cambia los valores (sobre las 04:30),
  // también de noche (sin sonido). Los valores van entrando durante unos minutos: se espera a que lleven 6 min quietos.
  // Si un día hay dos actualizaciones reales, dos avisos; un retoque suelto por la tarde no avisa (Edu, 14 y 15/11/2026).
  try {
    const mk = await getMk();
    const ps = (mk.players || []).filter((p) => p && p.name && Number.isFinite(p.change) && Number.isFinite(p.value));
    if (ps.length > 50) {
      const vs = hash(ps.map((p) => p.id + ":" + p.value).join("|"));
      if (vs !== st.pxV) { st.pxVAt = st.pxV ? now : 0; st.pxV = vs; dirty = true; }
      const hoy = diaMadrid(now);
      const nCamb = st.pxMap ? ps.filter((p) => st.pxMap[p.id] != null && st.pxMap[p.id] !== p.value).length : 0;
      if (mercadoListo(st, now, hoy, nCamb)) {
        const own = new Set(squad.map((p) => String(p.id)));
        const sig = hash(ps.map((p) => p.id + ":" + p.change).join("|"));
        // Artículo «Subidas y bajadas» de esta actualización: el aviso lleva a él (si falla, a la pestaña Mercado)
        let artId = "";
        if (!firstRun && st.pxMercArt !== st.pxV) { try { artId = await publicarMercado(env, ps, now); if (artId) st.pxMercArt = st.pxV; } catch (e) {} }
        const mt = mercadoTexto(ps, own, sig, artId);
        const commit = () => { st.pxSent = st.pxV; st.pxDay = hoy; st.px = sig; st.pxAt = now; st.pxMap = Object.fromEntries(ps.map((p) => [p.id, p.value])); dirty = true; };
        if (firstRun || !mt) commit();
        else queue.push({ text: mt, commit, night: true });
      }
    }
  } catch (e) {}

  // 3) Cambios en tus jugadores: qué ha pasado, en claro (estado nuestro, ya combinado, y % de jugar de FutbolFantasy)
  if (mios && mios.length) {
    const cambios = [];
    const nuevo = {};
    let info = {};
    try { const mk = await getMk(); (mk.players || []).forEach((q) => { if (q && q.estInfo) info[String(q.id)] = q.estInfo; }); } catch (e) {}
    for (const p of mios) {
      const prevO = (st.sq || {})[p.id];
      const cur = { n: p.name, t: p.team, p: typeof p.prob === "number" ? p.prob : null, s: estadoClave(p.status) };
      nuevo[p.id] = cur;
      if (!prevO || firstRun) continue;
      const partes = [];
      if (estadoClave(prevO.s) !== cur.s) partes.push(fraseEstado(cur.s, p.estInfo || info[String(p.id)] || ""));
      if (cur.p !== null && prevO.p !== null && prevO.p !== cur.p) partes.push("opciones de ser titular: " + prevO.p + " % → " + cur.p + " %");
      if (partes.length) cambios.push("• <b>" + esc(p.name) + "</b>: " + esc(partes.join(" · ")));
    }
    const commit = () => { st.sq = nuevo; dirty = true; };
    if (cambios.length) queue.push({ text: "🚨 <b>TUS JUGADORES CAMBIAN</b>\n" + cambios.join("\n") + "\n\n👉 <b>Míralo en tu web:</b>\n" + WEB, commit, previewUrl: "https://edumr.es/img/aviso-titular.jpg?v=1" });
    else if (JSON.stringify(nuevo) !== JSON.stringify(st.sq || {})) commit();
  }

  // Envío
  let sentCount = 0;
  if (firstRun) {
    queue.forEach((q) => q.commit()); // primera vez: se guarda lo que hay sin mandarlo
    st.init = true; dirty = true;
    await send(env, f, st.chat, "✅ <b>Avisos activados</b>" + (mios && mios.length ? "\nVigilo " + mios.length + " jugadores tuyos" + (cover && cover.known < cover.total ? " (sigo localizando el resto de tu plantilla)" : "") + "." : "") + "\nTe aviso de todas las noticias nuevas (⭐ las de tus jugadores), del once probable (quién entra y sale), de alineaciones confirmadas y de cambios en tus jugadores.\nSilencio de 00:00 a 08:00.");
  } else if (quiet) {
    // De noche no suena nada: se guarda como visto. Única excepción: el mercado del día, que se manda en silencio.
    for (const q of queue) {
      if (!q.night) { q.commit(); continue; }
      if (await send(env, f, st.chat, q.text, { ...q, silent: true })) { q.commit(); sentCount++; }
    }
  } else {
    for (const q of queue) {
      if (sentCount >= MAX_MSGS) break;
      if (await send(env, f, st.chat, q.text, q)) { q.commit(); sentCount++; }
      else break; // si Telegram falla, se reintenta en la siguiente pasada
    }
  }

  // Registro de cuándo cambia el valor de mercado de Futmondo (también de noche). Solo se escribe cuando hay un cambio real.
  try {
    const mk = await getMk();
    const ps = (mk.players || []).filter((p) => p && p.name && Number.isFinite(p.value));
    if (ps.length > 50) {
      const vsig = hash(ps.map((p) => p.id + ":" + p.value).join("|"));
      if (st.vsig && vsig !== st.vsig) {
        const prev = st.vmap || {};
        const cambios = ps.filter((p) => prev[p.id] != null && prev[p.id] !== p.value);
        if (cambios.length >= 1) { // solo cambios reales de valor de algún jugador (el resto es ruido de la lista)
          const log = ((await env.PORRA.get("mkchg:v2", "json")) || []);
          const grandes = cambios.map((p) => ({ name: p.name, d: p.value - prev[p.id] })).filter((x) => Math.abs(x.d) >= 500000).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 8);
          const difs = cambios.map((p) => ({ name: p.name, d: p.value - prev[p.id] }));
          const u = difs.filter((x) => x.d > 0).sort((x, y) => y.d - x.d).slice(0, 3), b = difs.filter((x) => x.d < 0).sort((x, y) => x.d - y.d).slice(0, 3);
          log.push({ at: now, n: cambios.length, g: grandes, u, b }); // g = movimientos de 500.000 o más; u / b = las tres mayores subidas y bajadas (para el diario del Inicio)
          await env.PORRA.put("mkchg:v2", JSON.stringify(log.slice(-200)));
        }
      }
      if (vsig !== st.vsig) { st.vsig = vsig; st.vmap = Object.fromEntries(ps.map((p) => [p.id, p.value])); dirty = true; }
    }
  } catch (e) {}

  // Historial propio de valores de Futmondo (KV vh:v1): una foto al día (hora de Madrid) con el valor ya actualizado de ese día.
  // Al empezar se rellena una sola vez con los valores de hace 1, 7, 14 y 30 días que daba FutbolFantasy (valor ahora − cambio);
  // esos días "copiados" se sustituyen por la foto real cuando llega. Con esto los cambios 1/7/14/30 salen de Futmondo.
  try {
    const mk = await getMk();
    const ps = (mk.players || []).filter((p) => p && p.id && Number.isFinite(p.value) && p.value > 0);
    if (ps.length > 300) {
      const dia = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(ms));
      const hoy = dia(now);
      const vh = (await env.PORRA.get("vh:v1", "json")) || { days: {}, copied: {} };
      let cambio = false;
      // Arreglo único (15/11/2026): hasta hoy la foto se hacía a medianoche, ANTES de que Futmondo actualizara (sobre las 04:30),
      // así que cada día guardaba el valor del día anterior. Se corre un día atrás, solo esta madrugada y antes de la actualización.
      const horaM = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }).format(new Date(now)));
      const CORRER = ["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"];
      if (!vh.fix1 && hoy === "2026-11-15" && horaM < 4 && CORRER.slice(1).every((d) => vh.days[d] && !vh.copied[d])) {
        for (let i = 0; i < CORRER.length - 1; i++) { vh.days[CORRER[i]] = vh.days[CORRER[i + 1]]; delete vh.copied[CORRER[i]]; }
        vh.fix1 = hoy; cambio = true;
      }
      // La foto del día es el ÚLTIMO valor visto ese día: se vuelve a guardar cuando Futmondo actualiza los valores.
      const foto = vh.days[hoy];
      if (!foto || vh.copied[hoy] || ps.some((p) => foto[p.id] !== p.value)) {
        vh.days[hoy] = Object.fromEntries(ps.map((p) => [p.id, p.value])); delete vh.copied[hoy]; cambio = true;
      }
      if (!vh.base) { // una sola vez: copiar lo que ya daba FutbolFantasy
        for (const n of [1, 7, 14, 30]) {
          const d = dia(now - n * 864e5);
          if (vh.days[d]) continue;
          const m = {};
          for (const p of ps) { const c = p["chg" + n]; if (Number.isFinite(c) && p.value - c > 0) m[p.id] = p.value - c; }
          if (Object.keys(m).length > 200) { vh.days[d] = m; vh.copied[d] = 1; }
        }
        vh.base = hoy; cambio = true;
      }
      const viejos = Object.keys(vh.days).sort().slice(0, -45);
      viejos.forEach((d) => { delete vh.days[d]; delete vh.copied[d]; });
      if (cambio || viejos.length) await env.PORRA.put("vh:v1", JSON.stringify(vh));
    }
  } catch (e) {}

  if (dirty) { try { await env.PORRA.put(STATE_KEY, JSON.stringify(st)); } catch (e) {} }
  return { sent: sentCount, pending: queue.length - sentCount, quiet, firstRun };
}


// ---------- Aviso: Futmondo ya ha publicado los puntos de un partido ----------
// El servidor (recordMatchPoints) devuelve los partidos que acaba de guardar; el cron los mete en una cola
// y aquí se mandan. De 00:00 a 08:00 también salen, en el momento, pero en silencio (sin sonido), como el aviso del mercado (Edu, 05/12/2026).
const PTS_Q_KEY = "tg:puntos-cola:v1";
const PTS_SENT_KEY = "tg:puntos-enviados:v1"; // partidos YA avisados: un partido se avisa una sola vez, pase lo que pase con la cola
const ptsClave = (it) => Number(it.j) + "|" + String(it.home) + "|" + String(it.away);
export function textoPuntos(it) {
  const enlace = it.art && /^[a-z0-9]+$/.test(String(it.art)) ? "https://edumr.es/fantasy/guiafantasy/noticias/ed-" + it.art : WEB; // el artículo con todos los puntos
  const m = it.marcador && /^\d{1,2} - \d{1,2}$/.test(String(it.marcador)) ? String(it.marcador).replace(" - ", "-") : "";
  const cab = esc(it.home) + (m ? " " + m + " " : " – ") + esc(it.away) + " (J" + Number(it.j) + ")";
  // Resumen corto: los puntos de todos los jugadores de cada equipo (de mayor a menor), una línea por equipo. Sin datos de jugadores: solo el partido.
  const eq = Array.isArray(it.eq) ? it.eq.filter((e) => e && e.n && Array.isArray(e.j) && e.j.length) : [];
  const lin = eq.map((e) => "<b>" + esc(e.n) + "</b>\n" + e.j.map(esc).join(" · ")).join("\n\n");
  return "✅ <b>PUNTOS DE FUTMONDO" + (it.prov ? " (PROVISIONALES)" : "") + "</b>\n<b>" + cab + "</b>" + (lin ? "\n\n" + lin : "") + (it.prov ? "\n\n⚠️ Futmondo no ha cerrado el partido: se corrigen solos cuando publique los definitivos." : "") + "\n\n👉 " + enlace;
}
export async function colaPuntos(env, items) {
  if (!env || !env.PORRA || !Array.isArray(items) || !items.length) return 0;
  let q = [], sent = [];
  try { q = (await env.PORRA.get(PTS_Q_KEY, "json")) || []; } catch (e) { return 0; }
  try { sent = (await env.PORRA.get(PTS_SENT_KEY, "json")) || []; } catch (e) {}
  if (!Array.isArray(q)) q = [];
  if (!Array.isArray(sent)) sent = [];
  let n = 0;
  items.forEach((it) => {
    if (!it || !it.home || !it.away || !it.j) return;
    if (q.some((x) => x.j === it.j && x.home === it.home && x.away === it.away)) return;
    if (sent.indexOf(ptsClave(it)) >= 0) return; // ya se avisó de este partido
    const eq = Array.isArray(it.eq) ? it.eq.slice(0, 2).map((e) => ({ n: String(e.n), j: (e.j || []).slice(0, 40).map(String) })) : undefined;
    q.push({ j: Number(it.j), home: String(it.home), away: String(it.away), art: it.art ? String(it.art) : undefined, top: Array.isArray(it.top) ? it.top.map(String).slice(0, 3) : undefined, eq, marcador: it.marcador ? String(it.marcador) : undefined, prov: it.prov ? 1 : undefined }); n++;
  });
  if (n) { try { await env.PORRA.put(PTS_Q_KEY, JSON.stringify(q.slice(-40))); } catch (e) { return 0; } }
  return n;
}
// 20/12/2026: si los puntos de un partido se guardan en una pasada que no es la del cron (p. ej. una llamada a mano a
// /puntos-jornada?run=1), el cron no recibe ese partido y no se avisaba nunca. Aquí se repasan los partidos guardados en las
// últimas 12 h de la jornada actual y la anterior: los que no están ni en la cola ni avisados se devuelven para avisarlos.
export async function puntosSinAviso(env, deps) {
  const f = (deps && deps.fetch) || fetch;
  const now = (deps && deps.now) || Date.now();
  if (!env || !env.PORRA) return [];
  const get = (p) => f("https://edumr.es/api/laquiniela/" + p + (p.indexOf("?") < 0 ? "?" : "&") + "t=" + now, { headers: { "user-agent": "edumr-cron" } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "").replace(/^barca$/, "barcelona");
  const mismo = (a, b) => { a = fold(a); b = fold(b); return !!a && !!b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
  const jr = await get("jornada");
  const cur = Number(jr && jr.matchday) || 0;
  if (!cur) return [];
  let q = [], reg = [];
  try { q = (await env.PORRA.get(PTS_Q_KEY, "json")) || []; } catch (e) { return []; }
  try { reg = (await env.PORRA.get(PTS_SENT_KEY, "json")) || []; } catch (e) { return []; }
  const hechos = (Array.isArray(q) ? q.map((x) => [Number(x.j), x.home, x.away]) : []).concat((Array.isArray(reg) ? reg : []).map((k) => String(k).split("|")).map((a) => [Number(a[0]), a[1], a[2]]));
  const out = [];
  for (const j of [cur, cur - 1]) {
    if (j < 1) continue;
    const pj = await get("puntos-jornada?jornada=" + j + "&items=1");
    const prov = (pj && pj.prov) || [];
    ((pj && pj.items) || []).forEach((it) => {
      if (!it || !it.home || !it.away || it.rel || !(Number(it.at) > now - 12 * 3600000)) return;
      if (hechos.some((h) => h[0] === j && mismo(h[1], it.home) && mismo(h[2], it.away))) return;
      const esProv = Array.isArray(prov) ? prov.some((k) => mismo(k, it.home) || mismo(k, it.away)) : false;
      out.push({ j, home: it.home, away: it.away, ...(esProv ? { prov: 1 } : {}) });
    });
  }
  return out;
}
export async function avisarPuntos(env, deps) {
  const f = (deps && deps.fetch) || fetch;
  const now = (deps && deps.now) || Date.now();
  if (!env || !env.TELEGRAM_BOT_TOKEN || !env.PORRA) return { skipped: "sin token" };
  const noche = madridHour(now) >= QUIET_FROM && madridHour(now) < QUIET_TO; // de noche se manda igual, pero en silencio
  let q = [];
  try { q = (await env.PORRA.get(PTS_Q_KEY, "json")) || []; } catch (e) { return { skipped: "sin cola" }; }
  if (!Array.isArray(q) || !q.length) return { sent: 0 };
  let chat = String(env.TELEGRAM_CHAT_ID || "");
  if (!chat) { try { const st = await env.PORRA.get(STATE_KEY, "json"); chat = String((st && st.chat) || ""); } catch (e) {} }
  if (!chat) return { skipped: "sin chat" };
  const rest = [];
  let sent = 0;
  for (const it of q) {
    if (sent >= 8) { rest.push(it); continue; }
    // Se apunta como avisado ANTES de mandar (releyendo el registro): si otra pasada del cron va a la vez, ve la marca y no repite.
    // Si Telegram falla, la marca se quita y el aviso sigue en la cola.
    const k = ptsClave(it);
    let reg = [];
    try { reg = (await env.PORRA.get(PTS_SENT_KEY, "json")) || []; } catch (e) {}
    if (!Array.isArray(reg)) reg = [];
    if (reg.indexOf(k) >= 0) continue; // ya avisado: se descarta de la cola
    try { await env.PORRA.put(PTS_SENT_KEY, JSON.stringify(reg.concat(k).slice(-80))); } catch (e) { rest.push(it); continue; }
    const ok = await send(env, f, chat, textoPuntos(it), { previewUrl: "https://edumr.es/img/aviso-puntos.jpg?v=1", silent: noche });
    if (ok) sent++;
    else {
      rest.push(it);
      try { const r2 = (await env.PORRA.get(PTS_SENT_KEY, "json")) || []; await env.PORRA.put(PTS_SENT_KEY, JSON.stringify(r2.filter((x) => x !== k))); } catch (e) {}
    }
  }
  try { await env.PORRA.put(PTS_Q_KEY, JSON.stringify(rest)); } catch (e) {}
  return { sent, pending: rest.length };
}

// Solo para pruebas
// Noticia propia con el once CONFIRMADO de cada partido, solo con nuestros datos (los de la lista oficial).
// Nada de texto de otras webs. Se retira sola 2 h después (regla del redactor).
async function publicarOnceWeb(env, m, md, key) {
  const lado = (t) => [["Portero", t.portero], ["Defensas", t.defensas], ["Medios", t.medios], ["Delanteros", t.delanteros]]
    .map(([et, l]) => { const n = (l || []).map((p) => p && p.name).filter(Boolean); return n.length ? et + ": " + n.join(", ") : ""; }).filter(Boolean);
  const h = lado(m.home), a = lado(m.away);
  if (!h.length || !a.length) return;
  const OWN = "own:news:v1";
  const own = (await env.PORRA.get(OWN, "json")) || [];
  const k = "once-" + key;
  if (own.some((o) => o.key === k)) return;
  const now = Date.now();
  const id = Array.from({ length: 10 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  const cab = (t) => t.name + (t.formation ? " (" + t.formation + ")" : "");
  own.unshift({
    id, status: "published", expira: true, createdAt: now, updatedAt: now, publishedAt: now, thumb: "", tipo: "once", key: k,
    title: "Once confirmado: " + m.home.name + " – " + m.away.name,
    lead: "Alineaciones oficiales de la jornada " + md + ".",
    body: [cab(m.home)].concat(h, [""], [cab(m.away)], a).filter((x) => x !== "").join("\n"),
    club: m.home.name, players: [], source: null,
  });
  await env.PORRA.put(OWN, JSON.stringify(own.slice(0, 300)));
}

export const _t = { norm, ownMatch, sameTeam, newsAt, KW, inLineup, matchesIn, star, statusLabel, mercadoTexto, estadoClave, fraseEstado, mercadoListo, diaMadrid };
