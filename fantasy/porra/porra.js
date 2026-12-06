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
let histJ = null;

function $(id) { return document.getElementById(id); }
function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function money(n) { return Number(n || 0).toLocaleString("es-ES"); }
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
    if (won) tag.textContent = (e.tipo === "exacto" ? "Exacto · " : e.tipo === "signo" ? "Signo · " : "") + money(e.prize) + " €";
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

function jornadaChips(cur, lo, hi, pick, boxId) {
  const box = $(boxId || "jChips");
  if (!box) return;
  box.innerHTML = "";
  if (!cur || !lo || !hi) return;
  let a = Math.max(lo, cur - 1), b = Math.min(hi, a + 2);
  a = Math.max(lo, b - 2);
  const arrow = (txt, to, dis, title) => {
    const c = document.createElement("button");
    c.type = "button"; c.className = "jc-arrow"; c.textContent = txt; c.title = title; c.disabled = dis;
    c.addEventListener("click", () => { if (!dis) pick(to); });
    return c;
  };
  box.appendChild(arrow("‹", cur - 1, cur <= lo, "Jornada anterior"));
  for (let n = a; n <= b; n++) {
    const c = document.createElement("button");
    c.type = "button";
    c.className = "jc-chip" + (n === cur ? " on" : "");
    c.textContent = "J" + n;
    c.addEventListener("click", () => { if (n !== cur) pick(n); });
    box.appendChild(c);
  }
  box.appendChild(arrow("›", cur + 1, cur >= hi, "Jornada siguiente"));
}

function renderJornadaBar() {
  const jv = $("jView");
  if (jv) jv.textContent = state.jornada || "–";
  const note = $("jNote");
  if (note) note.classList.toggle("hidden", !state.jornada || state.jornada === state.currentJornada);
  jornadaChips(state.jornada, state.minJornada, state.maxJornada, (n) => { viewJornada = n; load(); });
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
  renderHistory();
}

function renderHistory() {
  const box = $("porraHistory");
  if (!box) return;
  box.innerHTML = "";
  const list = (state && state.history) || [];
  if (!list.length) {
    box.appendChild(el("p", "empty", "Todavía no hay jornadas pasadas."));
    return;
  }
  const mds = list.map((h) => h.matchday).filter(Boolean);
  if (!mds.length) { box.appendChild(el("p", "empty", "Todavía no hay jornadas pasadas.")); return; }
  if (histJ === null || (mds.length && (histJ < Math.min.apply(null, mds) || histJ > Math.max.apply(null, mds)))) histJ = mds.length ? Math.max.apply(null, mds) : 0;
  if (mds.length) {
    const sel = el("div", "jc-chips hist-chips"); sel.id = "hChips";
    box.appendChild(sel);
    jornadaChips(histJ, Math.min.apply(null, mds), Math.max.apply(null, mds), (n) => { histJ = n; renderHistory(); }, "hChips");
  }
  const shown = list
    .filter((h) => h.matchday === histJ)
    .sort((x, y) => new Date(x.utcDate || 0) - new Date(y.utcDate || 0));
  box.appendChild(el("h3", "hist-jornada", "Jornada " + histJ));
  if (!shown.length) box.appendChild(el("p", "empty", "No hay partidos guardados de esta jornada."));
  const sgn = (x, y) => (x > y ? "H" : x < y ? "A" : "D");
  const sgnTxt = (c, h) => (c === "D" ? "empate" : "victoria del " + shortName(c === "H" ? h.home : h.away));
  shown.forEach((h) => {
    const card = el("div", "porra-card hx");
    const day = h.utcDate ? new Date(h.utcDate).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) : "";
    if (day) card.appendChild(el("div", "hx-date", day));
    const sc = el("div", "hx-score");
    const tl = el("div", "hx-team"); if (h.homeCrest) { const im = el("img", "hx-crest"); im.src = h.homeCrest; im.alt = ""; im.addEventListener("error", () => im.remove()); tl.appendChild(im); }
    tl.appendChild(el("span", null, shortName(h.home))); clubGo(tl, h.home);
    const tr = el("div", "hx-team"); if (h.awayCrest) { const im = el("img", "hx-crest"); im.src = h.awayCrest; im.alt = ""; im.addEventListener("error", () => im.remove()); tr.appendChild(im); }
    tr.appendChild(el("span", null, shortName(h.away))); clubGo(tr, h.away);
    sc.appendChild(tl);
    sc.appendChild(el("div", "hx-res", h.result ? h.result.home + " - " + h.result.away : "vs"));
    sc.appendChild(tr);
    card.appendChild(sc);
    if (h.result) card.appendChild(el("div", "hx-final", "Resultado final · " + (h.result.home === h.result.away ? "empate" : sgnTxt(sgn(h.result.home, h.result.away), h))));
    (h.entries || []).forEach((e) => {
      const row = el("div", "hx-entry");
      const won = e.prize != null && e.prize > 0;
      row.classList.add(e.tipo === "exacto" ? "exacto" : won ? "signo" : "fallo");
      row.appendChild(el("div", "hx-name", e.name));
      row.appendChild(el("div", "hx-pred", "Puso " + e.home + " - " + e.away));
      let why = "";
      if (h.result) {
        if (e.tipo === "exacto") why = ico("check", "ok") + "<span>Clavó el marcador · " + money(e.prize) + " €</span>";
        else if (won) why = ico("minus", "mid") + "<span>Acertó " + escapeHtml(sgnTxt(sgn(e.home, e.away), h)) + " · " + money(e.prize) + " €</span>";
        else why = ico("x", "ko") + "<span>Falló: puso " + escapeHtml(sgnTxt(sgn(e.home, e.away), h)) + "</span>";
      }
      if (why) { const w = el("div", "hx-why"); w.innerHTML = why; row.appendChild(w); }
      card.appendChild(row);
    });
    if (!(h.entries || []).length) card.appendChild(el("p", "empty", "Nadie pronosticó este partido."));
    box.appendChild(card);
  });
}

/* ---------- Clasificación (07/12/2026): quién va ganando y aciertos/fallos de cada uno ---------- */

let partsMode = "jornada";
const isSusp = (m) => /POSTPONED|SUSPENDED|CANCELLED/.test(m.status || "");
const ST_TXT = { ex: "★", ok: "✓", ko: "✗", pend: "", none: "–", susp: "" };

// Reúne lo de cada participante. items = un elemento por partido: { m, e, st }.
// st: ex (marcador exacto), ok (solo ganador/empate), ko (fallo), pend (sin jugar), none (sin pronóstico), susp (aplazado).
function clCollect(matches, soloConPronostico) {
  const tot = {};
  matches.forEach((m) => {
    const hay = (m.entries || []);
    hay.forEach((e) => { if (!tot[e.name]) tot[e.name] = { name: e.name, prize: 0, ex: 0, sg: 0, ko: 0, items: [] }; });
  });
  matches.forEach((m) => {
    Object.values(tot).forEach((r) => {
      const e = (m.entries || []).find((x) => x.name === r.name) || null;
      if (!e && soloConPronostico) return;
      let st = "none";
      if (isSusp(m)) st = "susp";
      else if (e && m.result) {
        if (e.tipo === "exacto") { st = "ex"; r.ex++; r.prize += e.prize || 0; }
        else if (e.prize > 0) { st = "ok"; r.sg++; r.prize += e.prize || 0; }
        else { st = "ko"; r.ko++; }
      } else if (e) st = "pend";
      r.items.push({ m, e, st });
    });
  });
  return Object.values(tot).sort((x, y) => y.prize - x.prize || y.ex - x.ex || x.ko - y.ko || x.name.localeCompare(y.name, "es"));
}

function clPlaces(list) {
  let place = 0, prev = null;
  return list.map((r, i) => {
    const k = r.prize + "|" + r.ex;
    if (prev === null || k !== prev) { place = i + 1; prev = k; }
    return place;
  });
}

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
    if (it.st === "ex") r2 = "★ Exacto · +" + money(e.prize) + " €";
    else if (it.st === "ok") r2 = "✓ Ganador/empate · +" + money(e.prize) + " €";
    else if (it.st === "ko") r2 = "✗ Fallo";
    else if (it.st === "pend") r2 = "Pendiente";
    else if (it.st === "susp") r2 = "Aplazado: no cuenta";
    if (r2) row.appendChild(el("span", "cl-dr-r", r2));
    box.appendChild(row);
  });
  return box;
}

function renderParts() {
  const box = $("porraParts");
  const hint = $("porraPartsHint");
  const lead = $("clLead");
  const leg = $("porraLeg");
  if (!box) return;
  box.innerHTML = "";
  const nj = $("poSegN"); if (nj) nj.textContent = state.jornada || "–";

  let ms, rank, nota = "";
  if (partsMode === "general") {
    const seen = new Set(); ms = [];
    (state.history || []).forEach((h) => { if (h.matchId && seen.has(h.matchId)) return; seen.add(h.matchId); ms.push(h); });
    state.matches.forEach((m) => { if (m.result && !seen.has(m.matchId)) { seen.add(m.matchId); ms.push(m); } });
    ms = ms.filter((m) => m.result).sort((x, y) => new Date(x.utcDate || 0) - new Date(y.utcDate || 0));
    rank = clCollect(ms, true);
    nota = ms.length + " partido" + (ms.length === 1 ? "" : "s") + " jugado" + (ms.length === 1 ? "" : "s") + " en total.";
  } else {
    ms = state.matches.slice();
    rank = clCollect(ms, false);
    const jug = ms.filter((m) => m.result && !isSusp(m)).length;
    nota = jug === ms.length && ms.length ? "Jornada terminada." : jug + " de " + ms.length + " partido" + (ms.length === 1 ? "" : "s") + " jugado" + (jug === 1 ? "" : "s") + ". Los premios son provisionales hasta el final.";
    if (ms.some(isSusp)) nota += " Los aplazados no cuentan.";
  }
  if (hint) hint.textContent = rank.length ? nota : "";
  if (leg) leg.textContent = rank.length ? "★ marcador exacto · ✓ solo ganador/empate · ✗ fallo · punto vacío: sin jugar" : "";

  const hayResultados = rank.some((r) => r.ex + r.sg + r.ko > 0);
  if (!rank.length) {
    if (lead) lead.hidden = true;
    box.appendChild(el("p", "empty", "Todavía no hay participantes."));
    return;
  }

  const places = clPlaces(rank);
  const top = rank[0];
  if (lead) {
    lead.innerHTML = "";
    if (hayResultados && top.prize > 0) {
      const lideres = rank.filter((r) => r.prize === top.prize && r.ex === top.ex);
      const sig = rank.find((r) => r.prize < top.prize);
      const nombres = lideres.length > 3 ? lideres.slice(0, 3).map((r) => r.name).join(", ") + " y " + (lideres.length - 3) + " más" : lideres.map((r) => r.name).join(", ");
      lead.hidden = false;
      lead.appendChild(el("small", null, lideres.length > 1 ? "Empatados en cabeza" : "Va ganando"));
      lead.appendChild(el("b", null, nombres));
      let d = money(top.prize) + " €";
      if (lideres.length === 1 && sig) d += " · " + money(top.prize - sig.prize) + " € más que el siguiente";
      lead.appendChild(el("span", "d", d));
    } else if (hayResultados) {
      lead.hidden = false;
      lead.appendChild(el("small", null, "Sin premios por ahora"));
      lead.appendChild(el("b", null, "Nadie ha acertado todavía"));
    } else lead.hidden = true;
  }

  const myName = state.user ? String(state.user.name).toLowerCase() : null;
  rank.forEach((r, i) => {
    const item = el("div", "rank-item cl-item");
    const isLead = hayResultados && top.prize > 0 && r.prize === top.prize && r.ex === top.ex;
    const me = !!(myName && r.name.toLowerCase() === myName);
    const card = el("div", "cl-card" + (isLead ? " lead" : "") + (me ? " me" : ""));
    card.appendChild(el("span", "cl-pos", String(places[i])));
    const main = el("span", "cl-main");
    const nm = el("span", "cl-name", r.name);
    if (me) nm.appendChild(el("span", "cl-tu", "TÚ"));
    main.appendChild(nm);
    const dots = el("span", "cl-dots");
    r.items.forEach((it) => {
      const d = el("span", "cl-dot " + it.st, ST_TXT[it.st]);
      const lbl = (it.m.matchday ? "J" + it.m.matchday + " " : "") + shortName(it.m.home) + " - " + shortName(it.m.away);
      d.title = lbl + ": " + ({ ex: "marcador exacto", ok: "ganador/empate", ko: "fallo", pend: "sin jugar", none: "sin pronóstico", susp: "aplazado" })[it.st];
      dots.appendChild(d);
    });
    main.appendChild(dots);
    const tally = el("span", "cl-tally");
    if (r.ex + r.sg + r.ko > 0) {
      tally.appendChild(el("span", "t ex", "★ " + r.ex + (r.ex === 1 ? " exacto" : " exactos")));
      tally.appendChild(el("span", "t ok", "✓ " + r.sg + (r.sg === 1 ? " signo" : " signos")));
      tally.appendChild(el("span", "t ko", "✗ " + r.ko + (r.ko === 1 ? " fallo" : " fallos")));
    } else tally.appendChild(el("span", "t", "Aún sin resultados"));
    main.appendChild(tally);
    const bar = el("span", "cl-bar"); const bi = el("i"); bi.style.width = (top.prize > 0 ? Math.round((r.prize / top.prize) * 100) : 0) + "%"; bar.appendChild(bi);
    main.appendChild(bar);
    card.appendChild(main);
    const sc = el("span", "cl-score");
    sc.appendChild(el("b", null, hayResultados ? money(r.prize) : "–"));
    sc.appendChild(el("small", null, hayResultados ? "€" : "sin jugar"));
    card.appendChild(sc);
    item.appendChild(card);
    const det = el("div", "cl-det-wrap hidden");
    item.appendChild(det);
    card.title = "Ver sus pronósticos";
    card.addEventListener("click", () => {
      if (det.classList.contains("hidden") && !det.firstChild) det.appendChild(clDetalle(r));
      det.classList.toggle("hidden");
      card.classList.toggle("open", !det.classList.contains("hidden"));
    });
    box.appendChild(item);
  });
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
  try {
    const res = await fetch(API + "/porra" + (viewJornada ? "?jornada=" + viewJornada : ""));
    let fresh = await res.json();
    for (let t = 0; t < 2 && !auto && fresh && (!fresh.matches || !fresh.matches.length) && !fresh.jornada; t++) {
      await new Promise((r) => setTimeout(r, 1800));
      try { const r2 = await fetch(API + "/porra" + (viewJornada ? "?jornada=" + viewJornada : "")); const f2 = await r2.json(); if (f2 && f2.matches && f2.matches.length) { fresh = f2; break; } } catch (e) {}
    }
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
