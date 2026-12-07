const API = "/api/laquiniela";

// Oculta el widget de cuenta hasta resolver la sesión: evita el parpadeo del
// estado "sin cuenta" en los primeros milisegundos de carga.
document.documentElement.classList.add("auth-loading");
(function () {
  const style = document.createElement("style");
  style.textContent = ".auth-loading #userBox,.auth-loading #exitBox{visibility:hidden}";
  document.head.appendChild(style);
})();

let state = { user: null, matches: [] };
let viewJornada = null;

function $(id) { return document.getElementById(id); }
function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDate(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const time = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return { date, time };
}
function crestEl(crest, fallback) {
  const fb = document.createElement("div");
  fb.className = "crest-fallback";
  fb.textContent = String(fallback || "?").slice(0, 3).toUpperCase();
  if (!crest) return fb;
  const img = document.createElement("img");
  img.className = "crest";
  img.src = crest;
  img.alt = "";
  img.addEventListener("error", () => { if (img.parentNode) img.parentNode.replaceChild(fb, img); });
  return img;
}

function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function renderUserBox() {
  const box = $("userBox");
  if (!box) return;
  box.innerHTML = "";
  const name = state.user && state.user.name;
  if (!name) { box.hidden = true; return; }
  box.hidden = false;
  const chip = document.createElement("button"); chip.type = "button"; chip.className = "user-chip";
  chip.innerHTML = '<span class="user-avatar">' + escapeHtml(initials(name)) + '</span><span class="user-name">' + escapeHtml(name) + '</span><span class="user-caret">▾</span>';
  const menu = document.createElement("div"); menu.className = "user-menu";
  const exit = document.createElement("button"); exit.type = "button"; exit.className = "user-menu-exit"; exit.textContent = "Salir";
  exit.onclick = async () => {
    try { await fetch(API + "/logout", { method: "POST" }); } catch (e) {}
    state.user = null;
    await load();
  };
  menu.appendChild(exit);
  box.appendChild(chip); box.appendChild(menu);
  chip.addEventListener("click", (e) => { e.stopPropagation(); menu.classList.toggle("open"); });
  if (!document.__umWired) { document.__umWired = 1; document.addEventListener("click", (e) => { document.querySelectorAll(".user-menu.open").forEach((m) => { if (!m.parentElement.contains(e.target)) m.classList.remove("open"); }); }); }
}

function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

function renderLogin(panel) {
  const intro = el("div", "auth-intro");
  intro.appendChild(el("h2", null, "Entra o crea tu cuenta"));
  intro.appendChild(el("p", "muted", "Nombre y código de 4 o 6 números. Si no tienes cuenta, se crea al entrar."));
  panel.appendChild(intro);
  const go = el("a", "btn-primary big", "Crear cuenta o entrar");
  go.href = "/fantasy/cuenta/?next=" + encodeURIComponent("/fantasy/porra/");
  panel.appendChild(go);
}

var ICO = {
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 5h-5L8 10z"/>'
};
function ico(name, cls) {
  return '<svg class="ico ' + (cls || "") + '" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[name] + '</svg>';
}
function shortName(n) {
  return String(n || "").replace(/^(FC|RC|CA|UD|SD|CD|RCD)\s+/, "").replace(/\s+(CF|FC|SD|UD)$/, "");
}

// Escudo o nombre de un club: abre su ficha en Guía Fantasy (clubgo.js). Sin ese archivo no hace nada.
function clubGo(node, name) {
  try { if (window.EduClubGo) window.EduClubGo.link(node, name); } catch (e) {}
  return node;
}
function teamCol(name, crest, side) {
  const c = el("div", "pc3-team pc3-" + side);
  clubGo(c.appendChild(crestEl(crest, name)), name);
  clubGo(c.appendChild(el("span", "pc3-name", shortName(name))), name);
  return c;
}

function renderMatch(panel, m) {
  const card = el("div", "porra-card pc3");
  const head = el("div", "pc3-head");
  head.appendChild(el("span", "pc3-comp", "LaLiga" + (m.matchday ? " · J" + m.matchday : "")));
  const when = m.started && m.result
    ? "Final"
    : (m.utcDate ? new Date(m.utcDate).toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(",", "").toUpperCase() + " · " + fmtDate(m.utcDate).time : "");
  head.appendChild(el("span", "pc3-when" + (m.started && m.result ? " done" : ""), when));
  card.appendChild(head);

  const row = el("div", "pc3-row");
  row.appendChild(teamCol(m.home, m.homeCrest, "h"));
  const mid = el("div", "pc3-mid");
  const canPredict = state.user && !m.locked && !m.started;
  if (m.result) {
    mid.appendChild(el("div", "pc3-score", m.result.home + " - " + m.result.away));
  } else if (canPredict) {
    const pred = el("div", "porra-pred pc3-pred");
    const hi = el("input"); hi.type = "number"; hi.min = 0; hi.max = 30; hi.id = "poH" + m.matchId; hi.inputMode = "numeric"; hi.setAttribute("aria-label", "Goles de " + m.home);
    hi.value = m.my ? m.my.home : ""; hi.dataset.saved = hi.value;
    const lo = el("input"); lo.type = "number"; lo.min = 0; lo.max = 30; lo.id = "poA" + m.matchId; lo.inputMode = "numeric"; lo.setAttribute("aria-label", "Goles de " + m.away);
    lo.value = m.my ? m.my.away : ""; lo.dataset.saved = lo.value;
    pred.appendChild(hi); pred.appendChild(el("span", "porra-dash", "-")); pred.appendChild(lo);
    mid.appendChild(pred);
  } else {
    mid.appendChild(el("div", "pc3-vs", "VS"));
  }
  row.appendChild(mid);
  row.appendChild(teamCol(m.away, m.awayCrest, "a"));
  card.appendChild(row);

  if (!state.user) {
    // sin sesion no se pronostica
  } else if (m.locked) {
    const l = el("div", "pc3-note"); l.innerHTML = ico("lock") + "<span>Se abre en la jornada " + escapeHtml(m.matchday) + "</span>"; card.appendChild(l);
  } else if (m.started) {
    const l = el("div", "pc3-note"); l.innerHTML = ico("lock") + "<span>" + (m.result ? "Cerrado · ya jugado" : "Cerrado · en juego") + "</span>"; card.appendChild(l);
  } else {
    // Sin botón (30/11/2026): se guarda solo al tener los dos goles puestos
    const err = el("p", "error"); err.id = "poErr" + m.matchId; card.appendChild(err);
    const hiI = card.querySelector("#poH" + m.matchId), loI = card.querySelector("#poA" + m.matchId);
    let t = null;
    const auto = () => { clearTimeout(t); if (hiI.value === "" || loI.value === "") return; err.className = "pc-auto"; err.textContent = "Guardando…"; t = setTimeout(() => guardar(m), 700); };
    if (hiI && loI) { hiI.addEventListener("input", auto); loI.addEventListener("input", auto); hiI.addEventListener("blur", () => { if (hiI.value !== hiI.dataset.saved || loI.value !== loI.dataset.saved) { clearTimeout(t); auto(); } }); loI.addEventListener("blur", () => { if (hiI.value !== hiI.dataset.saved || loI.value !== loI.dataset.saved) { clearTimeout(t); auto(); } }); }
  }

  const list = el("div", "pe3-list");
  (m.entries || []).forEach((e) => {
    const erow = el("div", "pe3");
    const won = e.prize != null && e.prize > 0;
    if (won) erow.classList.add(e.tipo === "exacto" ? "exacto" : "signo");
    erow.appendChild(el("span", "pe3-name", e.name));
    erow.appendChild(el("span", "pe3-score", e.home + " - " + e.away));
    const tag = el("span", "pe3-tag");
    if (won) tag.textContent = e.tipo === "exacto" ? "★ Exacto" : "✓ Acierto";
    erow.appendChild(tag);
    list.appendChild(erow);
  });
  if (!(m.entries || []).length) list.appendChild(el("p", "empty", "Todavía no hay pronósticos."));
  card.appendChild(list);
  panel.appendChild(card);
}

function updateCountdown() {
  const box = $("countdownPanel");
  if (!box || !state.matches) return;
  const timer = $("cdTimer"), info = $("cdInfo");
  const now = Date.now();
  const up = state.matches.filter((m) => !m.started && new Date(m.utcDate).getTime() > now).sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate));
  if (!up.length) {
    box.classList.add("closed");
    timer.textContent = state.matches.length ? "Cerrada" : "–";
    info.textContent = state.matches.length ? "Ya han empezado los partidos" : "Sin partidos de LaLiga en esta jornada.";
    return;
  }
  box.classList.remove("closed");
  const sec = Math.floor((new Date(up[0].utcDate).getTime() - now) / 1000);
  if (sec >= 86400) { const dd = Math.floor(sec / 86400); timer.textContent = dd + (dd === 1 ? " día" : " días"); }
  else {
    const pad = (n) => String(n).padStart(2, "0");
    timer.textContent = pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor((sec % 3600) / 60)) + ":" + pad(sec % 60);
  }
  info.textContent = state.matches.some((m) => m.started) ? "Hasta el próximo partido" : "Se cierra al empezar el primer partido";
}

// Tira de jornadas (07/12/2026): TODAS, de la primera a la última, y se desliza con el dedo.
// La jornada elegida queda centrada; las flechas pasan de una en una. Si se refresca la misma jornada,
// la tira se queda donde el usuario la dejó (sin saltos).
let stripLeft = null, stripFor = null;
function jornadaChips(cur, lo, hi, pick) {
  const box = $("jChips");
  if (!box) return;
  box.innerHTML = "";
  if (!cur || !lo || !hi) return;
  const arrow = (txt, to, dis, title) => {
    const c = document.createElement("button");
    c.type = "button"; c.className = "jc-arrow"; c.textContent = txt; c.title = title; c.disabled = dis;
    c.setAttribute("aria-label", title);
    c.addEventListener("click", () => { if (!dis) pick(to); });
    return c;
  };
  box.appendChild(arrow("‹", cur - 1, cur <= lo, "Jornada anterior"));
  const strip = el("div", "jc-strip");
  for (let n = lo; n <= hi; n++) {
    const c = el("button", "jc-chip" + (n === cur ? " on" : "") + (n === state.currentJornada && n !== cur ? " cur" : ""), "J" + n);
    c.type = "button";
    c.addEventListener("click", () => { if (n !== cur) pick(n); });
    strip.appendChild(c);
  }
  box.appendChild(strip);
  box.appendChild(arrow("›", cur + 1, cur >= hi, "Jornada siguiente"));
  const on = strip.querySelector(".on");
  const centrar = () => { if (on) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2; };
  if (stripFor === cur && stripLeft != null) strip.scrollLeft = stripLeft;
  else { centrar(); requestAnimationFrame(centrar); }
  stripFor = cur;
  strip.addEventListener("scroll", () => { stripLeft = strip.scrollLeft; }, { passive: true });
}

// Cambiar de jornada: la tira se mueve al instante y los datos llegan después (sin vaciar la pantalla).
function irAJornada(n) {
  viewJornada = n;
  document.body.classList.add("jl");
  jornadaChips(n, state.minJornada, state.maxJornada, irAJornada);
  load().then(() => document.body.classList.remove("jl"), () => document.body.classList.remove("jl"));
}

function renderJornadaBar() {
  const jv = $("jView");
  if (jv) jv.textContent = state.jornada || "–";
  const note = $("jNote");
  if (note) note.classList.toggle("hidden", !state.jornada || state.jornada === state.currentJornada);
  jornadaChips(state.jornada, state.minJornada, state.maxJornada, irAJornada);
  updateCountdown();
}

setInterval(updateCountdown, 1000);

function render() {
  const panel = $("porraPanel");
  const auth = $("porraAuth");
  if (!panel) return;
  panel.innerHTML = "";
  if (auth) auth.innerHTML = "";
  renderUserBox();

  renderJornadaBar();
  const adel = state.adelantadas || [];
  if (!state.matches.length && !adel.length) {
    panel.appendChild(el("p", "muted", state.jornada ? "Esta jornada no tiene partido de Madrid ni Barça en LaLiga (o está aplazado)." : ""));
    return;
  }
  if (!state.user && auth) renderLogin(auth);
  if (!state.matches.length) panel.appendChild(el("p", "muted", "Esta jornada no tiene partido de Madrid ni Barça en LaLiga (o está aplazado)."));
  state.matches.forEach((m) => renderMatch(panel, m));
  // Partidos adelantados de una jornada posterior (p. ej. J23 el 2/12): aquí mismo, sin ir a esa jornada
  adel.forEach((m) => {
    if (m === adel[0] || m.matchday !== adel[adel.indexOf(m) - 1].matchday) panel.appendChild(el("h3", "adel-head", "Jornada " + m.matchday + " · adelantada"));
    renderMatch(panel, m);
  });

  renderParts();
}

/* ---------- Clasificación unificada (07/12/2026) ----------
   Historial y Clasificación son una sola pestaña, como en La Quiniela: eliges la jornada arriba (todas, de la J1
   a la J38) y ves quién va ganando, lo que acertó cada uno y sus pronósticos partido a partido.
   Todo sale de los datos reales de la API; no hay ninguna lista aparte que se pueda quedar atrasada. */

let partsMode = "jornada";
const openRows = new Set();
const isSusp = (m) => /POSTPONED|SUSPENDED|CANCELLED/.test(m.status || "");
const keyOf = (n) => String(n == null ? "" : n).trim().toLowerCase();
const MARK = { ex: "★", ok: "✓", ko: "✗", pend: "", none: "–", susp: "" };
const ST_WORD = { ex: "marcador exacto", ok: "ganador o empate", ko: "fallo", pend: "sin jugar", none: "sin pronóstico", susp: "aplazado" };

// Color fijo por persona: siempre el mismo para el mismo nombre.
const AV_HUES = [8, 160, 190, 212, 240, 268, 292, 325, 345, 100, 130, 22, 172, 226];
function avHue(name) {
  let x = 0; const k = keyOf(name);
  for (let i = 0; i < k.length; i++) x = (x * 31 + k.charCodeAt(i)) >>> 0;
  return AV_HUES[x % AV_HUES.length];
}
function avatar(name, size, medal) {
  const a = el("span", "cl2-av" + (size ? " " + size : ""), initials(name));
  a.style.background = "hsl(" + avHue(name) + " 52% 38%)";
  if (medal) a.appendChild(el("span", "md g" + medal, String(medal)));
  return a;
}
function miniCrest(url, name) {
  const tla = () => el("b", "cl2-cr-t", String(shortName(name) || "?").slice(0, 3).toUpperCase());
  if (!url) return tla();
  const im = el("img", "cl2-cr"); im.src = url; im.alt = ""; im.loading = "lazy";
  // Si el escudo no carga, sale el nombre corto (nunca un hueco vacío)
  im.addEventListener("error", () => { if (im.parentNode) im.parentNode.replaceChild(tla(), im); });
  return im;
}

// Qué pasó con un pronóstico: ex (marcador exacto), ok (ganador/empate), ko (fallo), pend (sin jugar), none (sin pronóstico), susp (aplazado).
function stOf(m, e) {
  if (isSusp(m)) return "susp";
  if (!e) return "none";
  if (!m.result) return "pend";
  return e.tipo === "exacto" ? "ex" : (e.prize > 0 ? "ok" : "ko");
}

// Reúne lo de cada participante. items = un elemento por partido: { m, e, st }.
function clCollect(matches, soloConPronostico) {
  const tot = {};
  matches.forEach((m) => (m.entries || []).forEach((e) => {
    const k = keyOf(e.name);
    if (!tot[k]) tot[k] = { key: k, name: e.name, hits: 0, ex: 0, sg: 0, ko: 0, items: [] };
  }));
  matches.forEach((m) => {
    Object.values(tot).forEach((r) => {
      const e = (m.entries || []).find((x) => keyOf(x.name) === r.key) || null;
      if (!e && soloConPronostico) return;
      const st = stOf(m, e);
      if (st === "ex") { r.ex++; r.hits++; }
      else if (st === "ok") { r.sg++; r.hits++; }
      else if (st === "ko") r.ko++;
      r.items.push({ m, e, st });
    });
  });
  return Object.values(tot).sort((x, y) => y.hits - x.hits || y.ex - x.ex || x.ko - y.ko || x.name.localeCompare(y.name, "es"));
}

// Puesto con empates: mismos aciertos y mismos exactos = mismo puesto.
function clPlaces(list) {
  let place = 0, prev = null;
  return list.map((r, i) => {
    const k = r.hits + "|" + r.ex;
    if (prev === null || k !== prev) { place = i + 1; prev = k; }
    return place;
  });
}

// Un partido se reconoce por su id o, en los archivados antiguos sin id, por día y clubes.
function gameKeys(m) {
  const ks = [];
  if (m.matchId) ks.push("id:" + m.matchId);
  ks.push("nm:" + shortName(m.home) + "|" + shortName(m.away) + "|" + String(m.utcDate || "").slice(0, 10));
  return ks;
}
function histOf(m) {
  const mk = gameKeys(m);
  return (state.history || []).find((h) => gameKeys(h).some((k) => mk.indexOf(k) >= 0)) || null;
}

// Partidos de la jornada que se está viendo. Si un pronóstico ya no está en vivo, se usa el archivado.
function jornadaMatches() {
  return (state.matches || []).map((m) => {
    if ((m.entries || []).length) return m;
    const h = histOf(m);
    return h && (h.entries || []).length ? Object.assign({}, m, { entries: h.entries }) : m;
  });
}

// Todos los partidos jugados con pronósticos (historial completo + los de la jornada en pantalla).
function todosLosPartidos() {
  const seen = new Set(); const out = [];
  const add = (m) => {
    const ks = gameKeys(m);
    if (ks.some((k) => seen.has(k))) return;
    ks.forEach((k) => seen.add(k));
    out.push(m);
  };
  (state.history || []).forEach(add);
  (state.matches || []).filter((m) => m.result).forEach(add);
  return out.filter((m) => m.result).sort((x, y) => new Date(x.utcDate || 0) - new Date(y.utcDate || 0));
}

function listaNombres(names) {
  return names.length > 3 ? names.slice(0, 3).join(", ") + " y " + (names.length - 3) + " más" : names.join(", ");
}

// Recuadro de arriba: quién va ganando, con su cara (y la corona).
// hayFin = hay algún partido terminado; hayRes = alguien pronosticó alguno de esos partidos; pend = quedan partidos por jugar.
// «Nadie ha hecho pronóstico» y «nadie ha acertado» son cosas distintas (07/12/2026, pedido de Edu).
function renderLead(lead, rank, hayRes, hayFin, pend) {
  if (!lead) return;
  lead.innerHTML = "";
  lead.className = "cl2-lead";
  if (!hayFin) { lead.hidden = true; return; }
  lead.hidden = false;
  const top = rank[0];
  const tx = el("div", "cl2-lead-tx");
  if (!hayRes) {
    lead.classList.add("none");
    const ic = el("div", "cl2-lead-ic neutral");
    ic.innerHTML = ico("minus", "");
    lead.appendChild(ic);
    tx.appendChild(el("small", null, "Sin pronósticos"));
    tx.appendChild(el("b", null, "Nadie ha hecho pronóstico"));
    lead.appendChild(tx);
    return;
  }
  if (!(top && top.hits > 0)) {
    lead.classList.add("none");
    const ic = el("div", "cl2-lead-ic");
    ic.innerHTML = ico("x", "ko");
    lead.appendChild(ic);
    const n = rank.reduce((a, r) => a + r.ko, 0);
    tx.appendChild(el("small", null, pend ? "Todavía sin aciertos" : "Sin aciertos"));
    tx.appendChild(el("b", null, pend ? "Nadie ha acertado aún" : "Nadie ha acertado"));
    tx.appendChild(el("span", "d", n + (n === 1 ? " pronóstico y ningún acierto" : " pronósticos y ningún acierto")));
    lead.appendChild(tx);
    return;
  }
  const lideres = rank.filter((r) => r.hits === top.hits && r.ex === top.ex);
  const sig = rank.find((r) => r.hits < top.hits || (r.hits === top.hits && r.ex < top.ex));
  const caras = el("div", "cl2-lead-av");
  const crown = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  crown.setAttribute("viewBox", "0 0 24 16"); crown.setAttribute("class", "cl2-crown"); crown.setAttribute("aria-hidden", "true");
  crown.innerHTML = '<path d="M2 14L1 4l5.5 4.5L12 1l5.5 7.5L23 4l-1 10z"/>';
  caras.appendChild(crown);
  lideres.slice(0, 3).forEach((r) => caras.appendChild(avatar(r.name, "lg")));
  lead.appendChild(caras);
  tx.appendChild(el("small", null, lideres.length > 1 ? "Empatados en cabeza" : "Va ganando"));
  tx.appendChild(el("b", null, listaNombres(lideres.map((r) => r.name))));
  let d = top.hits + (top.hits === 1 ? " acierto" : " aciertos");
  if (lideres.length === 1 && sig) {
    const dif = top.hits - sig.hits;
    const mismos = rank.filter((r) => r.hits === sig.hits && r.ex === sig.ex);
    if (dif > 0) d += " · " + dif + " más que " + (mismos.length === 1 ? sig.name : "el siguiente");
  }
  tx.appendChild(el("span", "d", d));
  lead.appendChild(tx);
}

// Detalle al tocar a alguien en la General: partido a partido.
function clDetalle(r) {
  const box = el("div", "cl-det");
  r.items.forEach((it) => {
    const m = it.m, e = it.e;
    const row = el("div", "cl-dr " + it.st);
    const jr = m.matchday ? "J" + m.matchday + " · " : "";
    const score = m.result ? m.result.home + "-" + m.result.away : "–";
    row.appendChild(el("span", "cl-dr-t", jr + shortName(m.home) + " " + score + " " + shortName(m.away)));
    row.appendChild(el("span", "cl-dr-p", e ? "Puso " + e.home + "-" + e.away : "Sin pronóstico"));
    let r2 = "";
    if (it.st === "ex") r2 = "★ Exacto";
    else if (it.st === "ok") r2 = "✓ Ganador/empate";
    else if (it.st === "ko") r2 = "✗ Fallo";
    else if (it.st === "pend") r2 = "Pendiente";
    else if (it.st === "susp") r2 = "Aplazado: no cuenta";
    if (r2) row.appendChild(el("span", "cl-dr-r", r2));
    box.appendChild(row);
  });
  return box;
}

// Un partido de la jornada con lo que puso cada uno (lo que antes era el Historial).
function gameCard(m, rank) {
  const card = el("div", "cl2-game");
  const head = el("div", "cl2-g-head");
  const dia = m.utcDate ? new Date(m.utcDate).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "") : "";
  head.appendChild(el("span", null, (m.matchday ? "J" + m.matchday + " · " : "") + dia));
  head.appendChild(el("span", m.result ? "fin" : (m.started ? "vivo" : ""), m.result ? "Final" : (m.started ? "En juego" : (m.utcDate ? fmtDate(m.utcDate).time : ""))));
  card.appendChild(head);

  const row = el("div", "cl2-g-row");
  const team = (name, crest) => {
    const t = el("div", "cl2-g-team");
    t.appendChild(miniCrest(crest, name));
    t.appendChild(el("span", null, shortName(name)));
    return clubGo(t, name);
  };
  row.appendChild(team(m.home, m.homeCrest));
  row.appendChild(el("div", "cl2-g-score", m.result ? m.result.home + " - " + m.result.away : "vs"));
  row.appendChild(team(m.away, m.awayCrest));
  card.appendChild(row);

  // Nadie puso pronóstico en este partido: se dice eso, en vez de una fila de rayas por persona
  if (!rank.length || !(m.entries || []).length) {
    card.appendChild(el("p", "cl2-g-none", m.result || m.started ? "Nadie hizo pronóstico en este partido." : "Todavía nadie ha hecho pronóstico."));
    return card;
  }
  const picks = el("div", "cl2-g-picks");
  rank.forEach((r) => {
    const e = (m.entries || []).find((x) => keyOf(x.name) === r.key) || null;
    const st = stOf(m, e);
    const p = el("div", "cl2-pick " + st);
    p.appendChild(avatar(r.name, "xs"));
    p.appendChild(el("span", "n", r.name));
    p.appendChild(el("span", "s", e ? e.home + " - " + e.away : "–"));
    if (MARK[st]) p.appendChild(el("span", "m", MARK[st]));
    p.title = r.name + ": " + (e ? "puso " + e.home + "-" + e.away + " · " : "") + ST_WORD[st];
    picks.appendChild(p);
  });
  card.appendChild(picks);
  return card;
}

function renderParts() {
  const box = $("porraParts");
  const games = $("porraGames");
  const hint = $("porraPartsHint");
  const lead = $("clLead");
  const leg = $("porraLeg");
  if (!box) return;
  box.innerHTML = "";
  if (games) games.innerHTML = "";
  const nj = $("poSegN"); if (nj) nj.textContent = state.jornada || "–";
  const general = partsMode === "general";

  let ms, rank, nota = "";
  if (general) {
    ms = todosLosPartidos();
    rank = clCollect(ms, true);
    nota = ms.length + " partido" + (ms.length === 1 ? "" : "s") + " jugado" + (ms.length === 1 ? "" : "s") + " en total";
  } else {
    ms = jornadaMatches();
    if (!ms.length) {
      if (lead) lead.hidden = true;
      if (hint) hint.textContent = "";
      if (leg) leg.textContent = "";
      box.appendChild(el("p", "empty", state.jornada ? "Esta jornada no tiene partido de Madrid ni Barça en LaLiga (o está aplazado)." : ""));
      return;
    }
    rank = clCollect(ms, false);
    const jug = ms.filter((m) => m.result && !isSusp(m)).length;
    nota = !jug ? "Aún no se ha jugado ningún partido" : (jug === ms.length ? "Jornada terminada" : jug + " de " + ms.length + " partido" + (ms.length === 1 ? "" : "s") + " jugado" + (jug === 1 ? "" : "s"));
    if (ms.some(isSusp)) nota += " · los aplazados no cuentan";
  }
  if (hint) hint.textContent = nota;
  if (leg) leg.textContent = rank.length ? "★ marcador exacto · ✓ ganador o empate · ✗ fallo" : "";

  const hayRes = rank.some((r) => r.ex + r.sg + r.ko > 0);
  const finOk = ms.filter((m) => m.result && !isSusp(m));
  renderLead(lead, rank, hayRes, finOk.length > 0, !general && finOk.length < ms.filter((m) => !isSusp(m)).length);

  if (!rank.length && !finOk.length) {
    box.appendChild(el("p", "empty", general ? "Todavía no hay participantes." : "Todavía no hay pronósticos en esta jornada."));
  }

  const places = clPlaces(rank);
  const top = rank[0];
  const myName = state.user ? keyOf(state.user.name) : null;
  rank.forEach((r, i) => {
    const isLead = hayRes && top.hits > 0 && r.hits === top.hits && r.ex === top.ex;
    const me = !!(myName && r.key === myName);
    const medal = hayRes && r.hits > 0 && places[i] <= 3 ? places[i] : 0;
    const item = el("div", "cl2-item");
    const row = el(general ? "button" : "div", "cl2-row" + (isLead ? " lead" : "") + (me ? " me" : ""));
    if (general) row.type = "button";
    row.appendChild(avatar(r.name, "", medal));

    const main = el("span", "cl2-main");
    const nm = el("span", "cl2-name");
    nm.appendChild(el("span", null, r.name));
    if (me) nm.appendChild(el("span", "cl-tu", "TÚ"));
    main.appendChild(nm);
    if (general) {
      // Muchos partidos: una raya fina, un tramo por partido
      const segs = el("span", "cl2-segs");
      r.items.forEach((it) => {
        const t = el("i", it.st);
        t.title = (it.m.matchday ? "J" + it.m.matchday + " " : "") + shortName(it.m.home) + " - " + shortName(it.m.away) + ": " + ST_WORD[it.st];
        segs.appendChild(t);
      });
      main.appendChild(segs);
    } else {
      // Pocos partidos: un recuadro por partido, con los dos escudos y cómo le fue
      const chips = el("span", "cl2-chips");
      r.items.forEach((it) => {
        const c = el("span", "cl2-chip " + it.st);
        c.appendChild(miniCrest(it.m.homeCrest, it.m.home));
        c.appendChild(miniCrest(it.m.awayCrest, it.m.away));
        if (MARK[it.st]) c.appendChild(el("i", null, MARK[it.st]));
        c.title = shortName(it.m.home) + " - " + shortName(it.m.away) + ": " + ST_WORD[it.st];
        chips.appendChild(c);
      });
      main.appendChild(chips);
    }
    row.appendChild(main);

    const sc = el("span", "cl2-score");
    const jugados = r.ex + r.sg + r.ko;
    sc.appendChild(el("b", null, hayRes ? String(r.hits) : "–"));
    sc.appendChild(el("small", null, hayRes ? "de " + jugados : "sin jugar"));
    row.appendChild(sc);
    item.appendChild(row);

    if (general) {
      const det = el("div", "cl-det-wrap hidden");
      item.appendChild(det);
      const abrir = (on) => {
        if (on && !det.firstChild) det.appendChild(clDetalle(r));
        det.classList.toggle("hidden", !on);
        row.classList.toggle("open", on);
        if (on) openRows.add(r.key); else openRows.delete(r.key);
      };
      row.title = "Ver sus pronósticos";
      row.addEventListener("click", () => abrir(det.classList.contains("hidden")));
      if (openRows.has(r.key)) abrir(true);
    }
    box.appendChild(item);
  });

  if (!general && games) {
    games.appendChild(el("h3", "cl2-sub", "Partidos"));
    ms.forEach((m) => games.appendChild(gameCard(m, rank)));
  }
}

(function () {
  const j = $("poSegJ"), g = $("poSegG");
  if (!j || !g) return;
  const set = (m) => { partsMode = m; j.classList.toggle("active", m === "jornada"); g.classList.toggle("active", m === "general"); if (state) renderParts(); };
  j.addEventListener("click", () => set("jornada"));
  g.addEventListener("click", () => set("general"));
})();

function switchTab(name, scroll) {
  if (scroll === undefined) scroll = true;
  if (name === "historial") name = "participantes"; // el Historial se unió a la Clasificación (07/12/2026)
  const cd = $("countdownPanel");
  if (cd) cd.classList.toggle("cd-solo", name === "participantes");
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
  const panel = $("tab-" + name);
  if (panel) {
    panel.classList.remove("hidden");
    if (scroll) {
      const bar = document.querySelector(".appbar");
      const off = (bar ? bar.offsetHeight : 0) + 12;
      const y = panel.getBoundingClientRect().top + window.scrollY - off;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  }
}

document.querySelectorAll(".tab").forEach((t) => {
  t.addEventListener("click", () => switchTab(t.dataset.tab));
});

/* El cambio de pestaña deslizando con el dedo se quitó: en móvil daba
   saltos sin querer al hacer scroll. Las pestañas se cambian con su botón. */

async function guardar(m) {
  const err = $("poErr" + m.matchId);
  const h = $("poH" + m.matchId);
  const a = $("poA" + m.matchId);
  if (h.value === "" || a.value === "") return;
  try {
    const res = await fetch(API + "/porra/predecir", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ matchId: m.matchId, home: h.value, away: a.value, jornada: state.jornada }),
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "Error");
    // Sin repintar (así no se pierde el foco ni hay saltos): solo se apunta que está guardado
    h.dataset.saved = h.value; a.dataset.saved = a.value;
    if (err) { err.className = "pc-auto ok"; err.textContent = "Guardado ✔"; }
  } catch (e) { if (err) { err.className = "error"; err.textContent = e.message; } }
}

let lastSig = "";
let backDone = false;
async function load(auto) {
  const quiero = viewJornada;
  try {
    const res = await fetch(API + "/porra" + (viewJornada ? "?jornada=" + viewJornada : ""));
    let fresh = await res.json();
    for (let t = 0; t < 2 && !auto && fresh && (!fresh.matches || !fresh.matches.length) && !fresh.jornada; t++) {
      await new Promise((r) => setTimeout(r, 1800));
      try { const r2 = await fetch(API + "/porra" + (viewJornada ? "?jornada=" + viewJornada : "")); const f2 = await r2.json(); if (f2 && f2.matches && f2.matches.length) { fresh = f2; break; } } catch (e) {}
    }
    if (quiero !== viewJornada) { document.documentElement.classList.remove("auth-loading"); return; } // mientras tanto se eligió otra jornada: esta respuesta ya no vale
    const sig = JSON.stringify(fresh);
    if (auto && sig === lastSig) { document.documentElement.classList.remove("auth-loading"); return; }
    lastSig = sig;
    state = fresh;
    render();
    // Vuelves de la ficha de un club: misma pestaña y misma altura que dejaste
    if (!backDone) { backDone = true; try { if (window.EduClubGo) window.EduClubGo.restore(switchTab); } catch (e) {} }
  } catch (e) {}
  document.documentElement.classList.remove("auth-loading");
}

load();
setInterval(() => {
  if (document.hidden) return;
  const ae = document.activeElement;
  if (ae && ae.tagName === "INPUT") return;
  const dirty = Array.prototype.some.call(document.querySelectorAll(".porra-pred input"), (i) => i.value !== "" && i.dataset.saved !== i.value);
  if (!dirty) load(true);
}, 30000);
