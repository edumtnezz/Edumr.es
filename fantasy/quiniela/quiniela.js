const API = "/api/laquiniela";
// Minuto/parte de los partidos en juego (dato real de Comuniate vía /jornada), por escudo del local.
const liveMinByCrest = {};
async function refreshLiveMinutes() {
  try {
    const d = await (await fetch(API + "/jornada", { cache: "no-store" })).json();
    (d.matches || []).forEach((x) => { if (x.live && x.live.state === "live" && x.live.minute && x.live.minute !== "EN JUEGO") liveMinByCrest[x.homeCrest] = x.live.minute; else delete liveMinByCrest[x.homeCrest]; });
    document.querySelectorAll(".bq-meta[data-crest]").forEach((w) => {
      const lm = liveMinByCrest[w.dataset.crest], st = w.querySelector(".bq-st");
      if (lm && st && /(En juego|Descanso|ª parte|Min\.)/.test(st.textContent)) st.textContent = lm;
    });
  } catch (e) {}
}
refreshLiveMinutes();
setInterval(refreshLiveMinutes, 60000);
const THEME_KEY = "theme";
window.__themeHandled = true;
let state = null;
let picks = {};
let apodo = "";
let authMode = "registro";
let editing = false;
let viewJornada = null;
let currentJornada = null;
let rankMode = "jornada";
let globalData = null;
let tabInitialized = false;
let picksDirty = false;

const $ = (id) => document.getElementById(id);

/* ---------- Tema claro / oscuro (compartido con toda la web) ---------- */

function setThemeAttr(t) {
  if (t === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
}

function saveTheme(t) {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch (e) {}
}

(function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_KEY);
  } catch (e) {}
  setThemeAttr(saved === "dark" ? "dark" : "light");
})();

/* ---------- Saludo ---------- */

function updateWelcome() {
  const h = new Date().getHours();
  let saludo;
  if (h >= 6 && h < 12) saludo = "Buenos Días";
  else if (h >= 12 && h < 21) saludo = "Buenas Tardes";
  else saludo = "Buenas Noches";
  const name = state && state.myName ? state.myName : null;
  const g = $("welcomeGreeting");
  const s = $("welcomeSub");
  if (!g) return;
  g.textContent = `Con permiso, ¡${saludo}${name ? ", " + name : ""}!`;
  if (s) {
    s.textContent = name
      ? "Aquí tienes tu quiniela: elige 1, X o 2 en cada partido y guárdala antes de que empiece cada partido."
      : "Juega la quiniela de LaLiga con tus compañeros. Es rápido y gratis.";
  }
  const steps = $("welcomeSteps");
  if (steps) {
    let seen = false;
    try {
      seen = localStorage.getItem("quiniela_seen") === "1";
    } catch (e) {}
    steps.classList.toggle("hidden", seen);
  }
}

function markSeen() {
  try {
    localStorage.setItem("quiniela_seen", "1");
  } catch (e) {}
  const steps = $("welcomeSteps");
  if (steps) steps.classList.add("hidden");
}

function escapeHtml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function fmtDate(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const time = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return { date, time, short: `${d.getDate()} ${d.toLocaleDateString("es-ES", { month: "short" })} · ${time}h` };
}

function statusLabel(status) {
  const map = {
    SCHEDULED: "Por jugar",
    TIMED: "Por jugar",
    IN_PLAY: "En juego",
    PAUSED: "Descanso",
    FINISHED: "Finalizado",
    POSTPONED: "Aplazado",
    SUSPENDED: "Suspendido",
    CANCELED: "Cancelado",
  };
  return map[status] || status || "";
}

/* ---------- Piezas de UI ---------- */

function crestEl(crest, fallback) {
  const fb = document.createElement("div");
  fb.className = "crest-fallback";
  fb.textContent = String(fallback || "?").slice(0, 3).toUpperCase();
  if (!crest) return fb;
  const img = document.createElement("img");
  img.className = "crest";
  img.src = crest;
  img.alt = "";
  img.loading = "lazy";
  img.addEventListener("error", () => {
    if (img.parentNode) img.parentNode.replaceChild(fb, img);
  });
  return img;
}

function formEl(list, withJ) {
  const wrap = document.createElement("div");
  wrap.className = "form";
  if (!list || !list.length) {
    const e = document.createElement("span");
    e.className = "form-empty";
    e.textContent = "sin datos";
    wrap.appendChild(e);
    return wrap;
  }
  list
    .slice()
    .reverse()
    .forEach((f) => {
      const el = document.createElement("span");
      el.className = "f " + (f.r === "V" ? "v" : f.r === "E" ? "e" : "d");
      el.textContent = f.r;
      const i = document.createElement("i");
      i.textContent = f.home ? "C" : "F";
      i.title = f.home ? "jugó en casa" : "jugó fuera";
      el.appendChild(i);
      el.title = `${f.r === "V" ? "Victoria" : f.r === "E" ? "Empate" : "Derrota"}${
        f.home ? " en casa" : " fuera"
      }`;
      if (withJ && f.j) {
        const col = document.createElement("span");
        col.className = "fw";
        col.appendChild(el);
        const jl = document.createElement("em");
        jl.className = "fj";
        jl.textContent = "J" + f.j;
        col.appendChild(jl);
        wrap.appendChild(col);
      } else wrap.appendChild(el);
    });
  const arrow = document.createElement("span");
  arrow.className = "form-arrow";
  arrow.textContent = "→";
  arrow.title = "la flecha señala el partido más reciente";
  wrap.appendChild(arrow);
  return wrap;
}

function dayLabel(d) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dd = new Date(d);
  dd.setHours(0, 0, 0, 0);
  const diff = Math.round((dd - today) / 86400000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  return d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
}

function teamEl(side, match, team) {
  const span = document.createElement("span");
  span.className = "team " + side;
  const main = document.createElement("span");
  main.className = "team-main";
  main.appendChild(crestEl(team.crest, team.tla || team.name));
  const t = document.createElement("span");
  t.className = "tname";
  t.textContent = team.name;
  main.appendChild(t);
  span.appendChild(main);
  span.appendChild(formEl(side === "home" ? match.homeForm : match.awayForm));
  return span;
}

// Escudo o nombre de un club: abre su ficha en Guía Fantasy (clubgo.js). Sin ese archivo no hace nada.
function clubGo(node, name) {
  try { if (window.EduClubGo) window.EduClubGo.link(node, name); } catch (e) {}
  return node;
}

// Últimos enfrentamientos entre los dos equipos (FotMob, solo partidos terminados). Se piden al abrir el partido.
const h2hCache = {}, h2hBusy = {}, openRows = {};
function drawH2h(box, d) {
  box.innerHTML = "";
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  box.appendChild(mk("div", "bq-h2h-t", "Últimos enfrentamientos"));
  if (d === "wait") { box.appendChild(mk("p", "bq-h2h-n", "Cargando…")); return; }
  if (!d || d.error || !Array.isArray(d.m)) { box.appendChild(mk("p", "bq-h2h-n", "Sin datos ahora mismo.")); return; }
  if (!d.m.length) { box.appendChild(mk("p", "bq-h2h-n", "No hay enfrentamientos anteriores.")); return; }
  const LG = { "Club Friendlies": "Amistoso", "Copa del Rey": "Copa", "LaLiga2": "2.ª", "Super Cup": "Supercopa" };
  d.m.forEach((x) => {
    const g = String(x.sc || "").split("-").map(Number);
    const w = g[0] > g[1] ? "h" : g[0] < g[1] ? "a" : "";
    const r = mk("div", "bq-h2h-r");
    let f = "";
    try { f = new Date(x.d).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric" }); } catch (e) {}
    const when = mk("span", "bq-h2h-d", f);
    if (x.lg && x.lg !== "LaLiga") when.appendChild(mk("i", null, LG[x.lg] || x.lg));
    r.appendChild(when);
    // Escudo de cada equipo (FotMob). Si la imagen falla, se queda solo el nombre.
    const escudo = (id) => { if (!id) return null; const im = document.createElement("img"); im.className = "bq-h2h-cr"; im.alt = ""; im.loading = "lazy"; im.src = "https://images.fotmob.com/image_resources/logo/teamlogo/" + id + ".png"; im.addEventListener("error", () => im.remove()); return im; };
    const lado = (cls, nombre, id, antes) => { const e = mk("span", cls); const t = mk("em", null, nombre); const c = escudo(id); if (c && antes) e.appendChild(c); e.appendChild(t); if (c && !antes) e.appendChild(c); return e; };
    r.appendChild(lado("bq-h2h-h" + (w === "h" ? " win" : w ? " lost" : ""), x.hn, x.hid, false));
    r.appendChild(mk("b", "bq-h2h-s", g[0] + " - " + g[1]));
    r.appendChild(lado("bq-h2h-a" + (w === "a" ? " win" : w ? " lost" : ""), x.an, x.aid, true));
    box.appendChild(r);
  });
}
async function loadH2h(m, box) {
  if (h2hCache[m.id]) { drawH2h(box, h2hCache[m.id]); return; }
  drawH2h(box, "wait");
  if (h2hBusy[m.id]) return;
  h2hBusy[m.id] = 1;
  let d = null;
  try {
    const dd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(m.utcDate)).replace(/-/g, "");
    d = await (await fetch(API + "/h2h?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&date=" + dd + "&v=2")).json();
  } catch (e) {}
  delete h2hBusy[m.id];
  if (d && Array.isArray(d.m)) h2hCache[m.id] = d;
  const cur = document.querySelector('.match-row.bq[data-match="' + m.id + '"] .bq-h2h') || box;
  drawH2h(cur, d);
}

function vsEl() {
  const v = document.createElement("span");
  v.className = "vs";
  v.textContent = "VS";
  return v;
}

/* ---------- Countdown ---------- */

function updateCountdown() {
  if (!state) return;
  const box = $("countdownPanel");
  const timer = $("cdTimer");
  const info = $("cdInfo");

  if (!state.openCount || state.openCount === 0 || !state.nextMatch) {
    box.classList.add("closed");
    timer.textContent = "CERRADA";
    info.textContent = state.matchday && state.matchday < 38 ? "Ya puedes hacer la jornada " + (state.matchday + 1) + " (flecha ›)." : "Todos los partidos de esta jornada ya han empezado.";
    return;
  }

  const nm = state.nextMatch;
  const diff = new Date(nm.utcDate).getTime() - Date.now();
  if (diff <= 0) {
    box.classList.add("closed");
    timer.textContent = "CERRADA";
    return;
  }
  box.classList.remove("closed");

  const totalSec = Math.floor(diff / 1000);
  if (totalSec >= 86400) {
    const days = Math.floor(totalSec / 86400);
    timer.textContent = days + (days === 1 ? " día" : " días");
  } else {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    timer.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  info.textContent = "Se bloquea cuando empiece el siguiente partido";
}

/* ---------- Render ---------- */

function renderHeader() {
  const jn = $("jornadaNum");
  if (jn) jn.textContent = state.matchday || "–";
  const box = $("userBox");
  if (box) {
    box.innerHTML = "";
    if (state.myName) {
      apodo = state.myName;
      box.hidden = false;
      const chip = document.createElement("button"); chip.type = "button"; chip.className = "user-chip";
      chip.innerHTML = `<span class="user-avatar">${escapeHtml(initials(state.myName))}</span><span class="user-name">${escapeHtml(state.myName)}</span><span class="user-caret">▾</span>`;
      const menu = document.createElement("div"); menu.className = "user-menu";
      const exit = document.createElement("button"); exit.type = "button"; exit.className = "user-menu-exit"; exit.textContent = "Salir";
      exit.onclick = logout;
      menu.appendChild(exit);
      box.appendChild(chip); box.appendChild(menu);
      chip.addEventListener("click", (e) => { e.stopPropagation(); menu.classList.toggle("open"); });
      if (!document.__umWired) { document.__umWired = 1; document.addEventListener("click", (e) => { document.querySelectorAll(".user-menu.open").forEach((m) => { if (!m.parentElement.contains(e.target)) m.classList.remove("open"); }); }); }
    } else {
      box.hidden = true;
    }
  }
}

function renderMatches() {
  const list = $("matchList");
  list.innerHTML = "";
  renderRows(list, state.matches);
  // Partidos adelantados de una jornada posterior (p. ej. J23 el 2/12): aquí mismo, sin ir a esa jornada
  (state.adelantadas || []).forEach((a) => {
    const h = document.createElement("div");
    h.className = "day-head adel-head";
    h.textContent = "Jornada " + a.matchday + " · adelantada";
    list.appendChild(h);
    renderRows(list, a.matches, a.participants);
  });
  renderPicksFooter();
}

function renderRows(list, matches0, parts) {
  const matches = matches0.slice();
  matches.sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate));

  let lastDay = null;
  matches.forEach((m) => {
    {
      const d = new Date(m.utcDate);
      const key = d.toDateString();
      if (key !== lastDay) {
        lastDay = key;
        const head = document.createElement("div");
        head.className = "day-head";
        head.textContent = dayLabel(d);
        list.appendChild(head);
      }
    }

    const row = document.createElement("div");
    row.className = "match-row bq";
    row.dataset.match = m.id;
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const hasScore = m.score && m.score.home !== null && m.score.home !== undefined;
    const main = mk("div", "bq-main");
    const f = fmtDate(m.utcDate);
    const stale = /^(IN_PLAY|PAUSED)$/.test(m.status || "") && m.utcDate && Date.now() - new Date(m.utcDate).getTime() > 3 * 3600 * 1000;
    const myPickM = picks[m.id];
    const verdict = m.result && myPickM ? (myPickM === m.result ? "hit" : "miss") : "";
    if (verdict) row.classList.add(verdict);
    const stTxt = verdict === "hit" ? "Acertado" : verdict === "miss" ? "Fallado" : stale ? "Pendiente de resultado" : (/^IN_PLAY$/.test(m.status || "") && liveMinByCrest[m.homeCrest]) || statusLabel(m.status);
    // Cabecera tocable: abre el detalle (forma de los equipos y pronósticos de todos)
    const head = mk("button", "bq-head");
    head.type = "button";
    head.setAttribute("aria-expanded", "false");
    const meta = mk("div", "bq-meta");
    meta.dataset.crest = m.homeCrest || "";
    meta.appendChild(mk("span", "bq-time", f.short));
    const live = /^(IN_PLAY|PAUSED)$/.test(m.status || "") && !stale;
    const stEl = mk("span", "bq-st" + (live ? " live" : verdict ? " " + verdict : m.result ? " fin" : ""), stTxt);
    meta.appendChild(stEl);
    const chev = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chev.setAttribute("viewBox", "0 0 24 24"); chev.setAttribute("class", "bq-chev"); chev.setAttribute("aria-hidden", "true");
    chev.setAttribute("fill", "none"); chev.setAttribute("stroke", "currentColor"); chev.setAttribute("stroke-width", "2.2"); chev.setAttribute("stroke-linecap", "round"); chev.setAttribute("stroke-linejoin", "round");
    const chp = document.createElementNS("http://www.w3.org/2000/svg", "path"); chp.setAttribute("d", "M6 9l6 6 6-6"); chev.appendChild(chp);
    meta.appendChild(chev);
    head.appendChild(meta);
    const teams = mk("div", "bq-teams");
    const side = (name, crest, tla, cls) => {
      const t = mk("div", "bq-team " + cls);
      const cr = t.appendChild(crestEl(crest, tla || name));
      const nm = t.appendChild(mk("span", "bq-name", name));
      clubGo(cr, name); clubGo(nm, name);
      return t;
    };
    teams.appendChild(side(m.home, m.homeCrest, m.homeTla, "h"));
    teams.appendChild(mk("div", "bq-mid" + (hasScore ? " score" : ""), hasScore ? `${m.score.home} - ${m.score.away}` : "VS"));
    teams.appendChild(side(m.away, m.awayCrest, m.awayTla, "a"));
    head.appendChild(teams);
    main.appendChild(head);
    const btns = mk("div", "bq-picks");
    [["1", "Local"], ["X", "Empate"], ["2", "Visitante"]].forEach(([opt, lab]) => {
      const b = mk("button", "bq-pick");
      b.type = "button";
      b.appendChild(mk("b", null, opt)); b.appendChild(mk("small", null, lab));
      b.dataset.match = m.id;
      b.dataset.pick = opt;
      const myPick = picks[m.id] === opt;
      if (myPick) b.classList.add("selected");
      if (m.result) {
        if (myPick) b.classList.remove("selected");
        if (opt === m.result) b.classList.add("correct");
        else if (myPick) b.classList.add("wrong");
        else b.classList.add("dim");
      }
      if (m.started || !editing) b.disabled = true;
      b.addEventListener("click", () => selectPick(m.id, opt));
      btns.appendChild(b);
    });
    main.appendChild(btns);
    // Pronósticos de todos (Edu 1 · Jasmin 1): siempre a la vista, justo bajo los botones, sin abrir el desplegable (07/12/2026, pedido de Edu)
    const others = (parts || state.participants || []).filter((p) => p.picks && p.picks[m.id]);
    if (others.length) {
      const ow = mk("div", "bq-others");
      others.forEach((p) => {
        const pk = p.picks[m.id];
        // El tuyo en verde y el de los demás en azul; con el resultado puesto, verde = acertó y rojo = falló (el tuyo lleva borde grueso)
        const chip = mk("span", "bq-oth" + (p.name === state.myName ? " me" : " ot") + (m.result ? (pk === m.result ? " ok" : " ko") : ""));
        chip.appendChild(mk("span", "bq-oth-n", p.name));
        chip.appendChild(mk("b", null, pk));
        ow.appendChild(chip);
      });
      main.appendChild(ow);
    }
    // Detalle plegado: forma de los equipos y últimos enfrentamientos
    const more = mk("div", "bq-more");
    const fr = mk("div", "bq-forms");
    [[m.homeTla || m.home, m.homeForm], [m.awayTla || m.away, m.awayForm]].forEach(([nm, fm]) => {
      const c = mk("div", "bq-form"); c.appendChild(mk("span", "bq-form-n", nm)); c.appendChild(formEl(fm, true)); fr.appendChild(c);
    });
    more.appendChild(fr);
    // Últimos enfrentamientos: foto fija guardada el 5/12/2026 (futmondo/h2h.js), sin FotMob
    if (window.EduH2H) more.appendChild(window.EduH2H.box(m.home, m.away, m.homeCrest, m.awayCrest));
    main.appendChild(more);
    head.addEventListener("click", () => {
      const on = row.classList.toggle("open");
      head.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) { openRows[m.id] = 1; } else delete openRows[m.id];
    });
    // Si la lista se repinta sola (resultados en directo), el partido que tenías abierto sigue abierto
    if (openRows[m.id]) { row.classList.add("open"); head.setAttribute("aria-expanded", "true"); }
    row.appendChild(main);
    list.appendChild(row);
  });
}

function renderPicksFooter() {
  // Cabecera: sin botón Guardar, cada pronóstico se guarda solo al tocarlo
  const hasPred = state.hasPrediction;
  const openCount = (state.openCount || 0) + (state.adelantadas || []).reduce((n, a) => n + a.matches.filter((m) => !m.started).length, 0);
  const canEdit = openCount > 0;
  $("saveBtn").classList.add("hidden");

  if (!canEdit) {
    $("picksHint").textContent = hasPred ? "" : "No registraste pronóstico en esta jornada.";
    $("picksHint").hidden = !!hasPred;
  } else {
    $("picksHint").hidden = false;
    $("picksHint").textContent = hasPred
      ? "Puedes cambiar los partidos que aún no han empezado. Se guarda solo."
      : "Elige 1, X o 2 en los partidos que aún no han empezado. Se guarda solo.";
  }
}

function findMatch(matchId) {
  let mm = state.matches.find((x) => x.id === matchId);
  if (mm) return { m: mm, jornada: state.matchday, adel: null };
  for (const a of state.adelantadas || []) {
    mm = a.matches.find((x) => x.id === matchId);
    if (mm) return { m: mm, jornada: a.matchday, adel: a };
  }
  return null;
}

let autoTimer = null, autoBusy = false, autoAgain = false;
function showSaveMsg(text, cls) {
  const msg = $("saveMsg");
  if (!msg) return;
  msg.className = "save-msg" + (cls ? " " + cls : "");
  msg.textContent = text;
}
function autoSave() {
  clearTimeout(autoTimer);
  autoTimer = setTimeout(doAutoSave, 350);
}
async function doAutoSave() {
  if (autoBusy) { autoAgain = true; return; }
  autoBusy = true;
  try {
    // Un envío por jornada (la actual y las adelantadas), solo con partidos que aún no han empezado
    const groups = [{ jornada: state.matchday, ms: state.matches, adel: null }].concat((state.adelantadas || []).map((a) => ({ jornada: a.matchday, ms: a.matches, adel: a })));
    for (const g of groups) {
      const sub = {};
      g.ms.forEach((m) => { if (!m.started && picks[m.id]) sub[m.id] = picks[m.id]; });
      if (!Object.keys(sub).length) continue;
      const res = await fetch(API + "/prediccion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jornada: g.jornada, picks: sub }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar");
      // Se anota lo guardado sin repintar (así no hay saltos en pantalla)
      const mine = (data.state && data.state.myPicks) || sub;
      Object.assign(g.adel ? g.adel.myPicks : state.myPicks, mine);
      if (!g.adel) state.hasPrediction = true;
    }
    picksDirty = false;
    showSaveMsg("Guardado ✔", "ok");
  } catch (e) {
    showSaveMsg(e.message + " · Vuelve a tocar para reintentar.", "err");
    // Un guardado fallido no puede dejar la pantalla congelada: se suelta y se vuelve a leer del servidor
    // (si el partido ya había empezado, se ve el resultado y se puede seguir con los demás).
    picksDirty = false;
    refresh();
  } finally {
    autoBusy = false;
    if (autoAgain) { autoAgain = false; autoSave(); }
  }
}

function selectPick(matchId, opt) {
  if (!editing) return;
  const f = findMatch(matchId);
  const mm = f && f.m;
  if (mm && mm.started) return;
  picks[matchId] = opt;
  picksDirty = true;
  const row = document.querySelector(`.match-row[data-match="${matchId}"]`);
  if (row) row.classList.remove("missing");
  document.querySelectorAll(`.bq-pick[data-match="${matchId}"]`).forEach((b) => {
    b.classList.toggle("selected", b.dataset.pick === opt);
  });
  showSaveMsg("Guardando…", "");
  autoSave();
}

/* ---------- Clasificación (07/12/2026): quién va ganando y aciertos/fallos de un vistazo ---------- */

// Puesto con empates: los que tienen el mismo valor comparten puesto.
function clPlaces(list, valOf) {
  let place = 0, prev = null;
  return list.map((s, i) => {
    const v = valOf(s);
    if (prev === null || v !== prev) { place = i + 1; prev = v; }
    return place;
  });
}

// Recuadro «Va ganando» encima de la lista (se crea una vez y se vacía si no hace falta).
function clLead(show, label, name, detail) {
  let box = $("clLead");
  if (!box) {
    box = document.createElement("div");
    box.id = "clLead";
    box.className = "cl-lead";
    const cards = $("rankCards");
    cards.parentNode.insertBefore(box, cards);
  }
  box.hidden = !show;
  box.innerHTML = "";
  if (!show) return;
  const l = document.createElement("small"); l.textContent = label;
  const n = document.createElement("b"); n.textContent = name;
  const d = document.createElement("span"); d.className = "d"; d.textContent = detail;
  box.appendChild(l); box.appendChild(n); box.appendChild(d);
}

function clNames(names) {
  return names.length > 3 ? names.slice(0, 3).join(", ") + " y " + (names.length - 3) + " más" : names.join(", ");
}

// Un punto por partido: verde = acierto, rojo = fallo, vacío = aún sin resultado, raya = sin pronóstico.
function clDots(p, matches) {
  const wrap = document.createElement("span");
  wrap.className = "cl-dots";
  matches.forEach((m) => {
    const pick = p && p.picks ? p.picks[m.id] : null;
    const d = document.createElement("span");
    d.className = "cl-dot";
    const tag = `${m.homeTla || ""} - ${m.awayTla || ""}`;
    if (m.result && pick) {
      const ok = pick === m.result;
      d.classList.add(ok ? "ok" : "ko");
      d.textContent = ok ? "✓" : "✗";
      d.title = `${tag}: ${ok ? "acertó" : "falló"} (puso ${pick})`;
    } else if (m.result) {
      d.textContent = "–";
      d.title = `${tag}: sin pronóstico`;
    } else {
      d.title = `${tag}: sin jugar` + (pick ? ` (puso ${pick})` : "");
    }
    wrap.appendChild(d);
  });
  return wrap;
}

function clCard({ place, lead, me, name, main, score, small, extra, bar }) {
  const card = document.createElement("div");
  card.className = "cl-card" + (lead ? " lead" : "") + (me ? " me" : "");
  const pos = document.createElement("span"); pos.className = "cl-pos"; pos.textContent = place;
  const mid = document.createElement("span"); mid.className = "cl-main";
  const nm = document.createElement("span"); nm.className = "cl-name";
  nm.appendChild(document.createTextNode(name));
  if (me) { const bd = document.createElement("span"); bd.className = "cl-tu"; bd.textContent = "TÚ"; nm.appendChild(bd); }
  mid.appendChild(nm);
  if (main) mid.appendChild(main);
  const br = document.createElement("span"); br.className = "cl-bar";
  const bi = document.createElement("i"); bi.style.width = bar + "%"; br.appendChild(bi);
  mid.appendChild(br);
  const sc = document.createElement("span"); sc.className = "cl-score";
  const b = document.createElement("b"); b.textContent = score;
  const sm = document.createElement("small"); sm.textContent = small;
  sc.appendChild(b); sc.appendChild(sm);
  card.appendChild(pos); card.appendChild(mid); card.appendChild(sc);
  return card;
}

function renderRanking() {
  const podium = $("podium");
  const cards = $("rankCards");
  const empty = $("rankEmpty");
  podium.innerHTML = "";
  cards.innerHTML = "";

  const list = state.standings || [];
  const rh = $("rankingHint");
  if (rh) rh.textContent = "Ordenada por aciertos. Toca a un jugador para ver sus pronósticos.";
  $("playersChip").textContent = `${list.length} jugador${list.length === 1 ? "" : "es"}`;
  if (!list.length) {
    clLead(false);
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  const myKey = apodo ? apodo.toLowerCase() : null;
  const matches = sortedMatches();
  const played = matches.filter((m) => m.result).length;
  const places = clPlaces(list, (s) => s.hits);
  const topHits = list[0].hits;
  // «de N» de cada persona = partidos terminados en los que ella puso pronóstico (sin pronóstico no cuenta)
  const jugadosDe = (key) => { const pt = (state.participants || []).find((p) => p.key === key); return matches.filter((m) => m.result && pt && pt.picks && pt.picks[m.id]).length; };

  const totalJug = list.reduce((a, s) => a + jugadosDe(s.key), 0);
  if (played > 0) {
    const falta = matches.length - played;
    const resto = falta > 0 ? (falta === 1 ? " · falta 1 partido" : ` · faltan ${falta} partidos`) : " · jornada terminada";
    if (!totalJug) {
      // Nadie puso pronóstico en los partidos jugados: no es «nadie ha acertado» (07/12/2026, pedido de Edu)
      clLead(true, "Sin pronósticos", "Nadie ha hecho pronóstico", "En los partidos jugados no hay ningún pronóstico" + resto);
    } else if (topHits === 0) {
      clLead(true, falta > 0 ? "Todavía sin aciertos" : "Sin aciertos", falta > 0 ? "Nadie ha acertado aún" : "Nadie ha acertado", `${totalJug} pronóstico${totalJug === 1 ? "" : "s"} y ningún acierto` + resto);
    } else {
      const leaders = list.filter((s) => s.hits === topHits);
      const next = list.find((s) => s.hits < topHits);
      let det = `${topHits} de ${jugadosDe(leaders[0].key)} aciertos`;
      if (leaders.length === 1 && next) { const gap = topHits - next.hits; det += ` · ${gap} más que el siguiente`; }
      clLead(true, leaders.length > 1 ? "Empatados en cabeza" : "Va ganando", clNames(leaders.map((s) => s.name)), det + resto);
    }
  } else {
    clLead(false);
  }

  list.forEach((s, i) => {
    const part = (state.participants || []).find((p) => p.key === s.key);
    const me = !!(myKey && s.key === myKey);
    const card = clCard({
      place: places[i],
      lead: played > 0 && topHits > 0 && s.hits === topHits,
      me,
      name: s.name,
      main: clDots(part, matches),
      score: played > 0 && jugadosDe(s.key) ? s.hits : "–",
      small: played === 0 ? "sin jugar" : (jugadosDe(s.key) ? `de ${jugadosDe(s.key)}` : "sin pronóstico"),
      bar: topHits > 0 ? Math.round((s.hits / topHits) * 100) : 0,
    });
    const wrapC = document.createElement("div");
    wrapC.className = "rank-item";
    wrapC.dataset.pkey = s.key;
    wrapC.appendChild(card);
    const det = document.createElement("div");
    det.className = "rank-det hidden";
    wrapC.appendChild(det);
    cards.appendChild(wrapC);
    card.title = "Ver sus pronósticos";
    card.addEventListener("click", () => {
      if (det.classList.contains("hidden") && !det.firstChild) det.appendChild(picksGrid(part));
      det.classList.toggle("hidden");
      card.classList.toggle("open", !det.classList.contains("hidden"));
    });
  });
}

/* Pronósticos de un participante: acierto en verde, fallo en rojo */
function picksGrid(p) {
  const grid = document.createElement("div");
  grid.className = "participant-picks";
  if (!p || !p.picks) { const n = document.createElement("div"); n.className = "hidden-note"; n.textContent = "Sin pronóstico en esta jornada."; return n; }
  sortedMatches().forEach((m) => {
    const pick = p.picks[m.id];
    const chip = document.createElement("span");
    chip.className = "ppick";
    if (m.result && pick) chip.classList.add(pick === m.result ? "ok" : "ko");
    const c1 = crestEl(m.homeCrest, m.homeTla); c1.classList.add("pc");
    const c2 = crestEl(m.awayCrest, m.awayTla); c2.classList.add("pc");
    const txt = document.createElement("span"); txt.className = "pt"; txt.textContent = `${m.homeTla || ""} - ${m.awayTla || ""}`;
    const val = document.createElement("span"); val.className = "pv"; val.textContent = pick || "–";
    chip.appendChild(c1); chip.appendChild(txt); chip.appendChild(c2); chip.appendChild(val);
    grid.appendChild(chip);
  });
  return grid;
}

/* General (todas): se pinta AL MOMENTO lo último guardado en este móvil y, detrás, se pide lo nuevo; solo se repinta si algo cambió.
   (07/12/2026: la primera vez tardaba hasta 8 s en el servidor y la pantalla se quedaba en blanco.) */
const GLOBAL_LS = "quiniela:global:v1";
let globalReq = 0;
function globalSaved() {
  try {
    const o = JSON.parse(localStorage.getItem(GLOBAL_LS));
    return o && o.d && Array.isArray(o.d.standings) && Array.isArray(o.d.jornadas) ? o.d : null;
  } catch (e) { return null; }
}
function globalSave(d) {
  try { localStorage.setItem(GLOBAL_LS, JSON.stringify({ t: Date.now(), d })); } catch (e) {}
}
async function fetchGlobal() {
  const r = await fetch(API + "/global");
  if (!r.ok) throw new Error("global " + r.status);
  const d = await r.json();
  if (!d || !Array.isArray(d.standings) || !Array.isArray(d.jornadas)) throw new Error("global sin datos");
  return d;
}
async function loadGlobal() {
  const mine = ++globalReq;
  const saved = globalData || globalSaved();
  if (saved) {
    globalData = saved;
    renderGlobalRanking(saved);
  } else {
    const h = $("rankingHint");
    if (h) h.textContent = "Cargando la clasificación general…";
  }
  try {
    const d = await fetchGlobal();
    const changed = !saved || JSON.stringify(d.standings) !== JSON.stringify(saved.standings) || JSON.stringify(d.jornadas) !== JSON.stringify(saved.jornadas);
    globalData = d;
    globalSave(d);
    if (changed && mine === globalReq && rankMode === "global") renderGlobalRanking(d);
  } catch (e) {
    // Con una copia guardada se queda lo que ya se ve; sin ella, aviso.
    if (!saved && mine === globalReq && rankMode === "global") {
      const h = $("rankingHint");
      if (h) h.textContent = "No se pudo cargar la clasificación general.";
    }
  }
}
// Precalienta la General en segundo plano para que, al tocarla, ya esté lista (sin pintar nada).
function warmGlobal() {
  fetchGlobal().then((d) => { globalData = d; globalSave(d); }).catch(() => {});
}

function renderGlobalRanking(data) {
  const podium = $("podium");
  const cards = $("rankCards");
  const empty = $("rankEmpty");
  podium.innerHTML = "";
  cards.innerHTML = "";
  const list = data.standings || [];
  const hist = $("rankingHint");
  if (hist) hist.textContent = `Suma de aciertos de ${data.jornadas.length} jornada${data.jornadas.length === 1 ? "" : "s"}.`;
  $("playersChip").textContent = `${list.length} jugador${list.length === 1 ? "" : "es"}`;
  if (!list.length) {
    clLead(false);
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  const myKey = apodo ? apodo.toLowerCase() : null;
  const places = clPlaces(list, (s) => s.total);
  const topTotal = list[0].total;
  const leaders = list.filter((s) => s.total === topTotal);
  const next = list.find((s) => s.total < topTotal);
  let det = `${topTotal} aciertos en total`;
  if (leaders.length === 1 && next) det += ` · ${topTotal - next.total} más que el siguiente`;
  clLead(topTotal > 0, leaders.length > 1 ? "Empatados en cabeza" : "Va ganando", clNames(leaders.map((s) => s.name)), det);

  list.forEach((s, i) => {
    const chips = document.createElement("span");
    chips.className = "jchips";
    (data.jornadas || []).forEach((j) => {
      const h = s.byJornada[j];
      if (h === undefined) return;
      const c = document.createElement("span");
      c.className = "jchip";
      c.innerHTML = `J${j} <b>${h}</b>`;
      chips.appendChild(c);
    });
    const card = clCard({
      place: places[i],
      lead: topTotal > 0 && s.total === topTotal,
      me: !!(myKey && s.key === myKey),
      name: s.name,
      main: chips,
      score: s.total,
      small: "aciertos",
      extra: "",
      bar: topTotal > 0 ? Math.round((s.total / topTotal) * 100) : 0,
    });
    cards.appendChild(card);
  });
}

/* Resumen de tu jornada: aciertos, fallos y puesto de un vistazo */
function renderMyRecap() {
  const panel = $("picksPanel");
  if (!panel) return;
  let box = $("myRecap");
  if (!box) { box = document.createElement("div"); box.id = "myRecap"; box.className = "my-recap"; panel.insertBefore(box, panel.firstChild); }
  box.innerHTML = "";
  const key = (apodo || "").toLowerCase();
  const list = state.standings || [];
  const idx = list.findIndex((x) => x.key === key);
  const played = state.matches.filter((m) => m.result).length;
  if (idx < 0 || !played) { box.hidden = true; return; }
  box.hidden = false;
  const me = list[idx];
  const cell = (big, small) => { const c = document.createElement("div"); c.className = "rc-cell"; const b = document.createElement("b"); b.textContent = big; const sm = document.createElement("small"); sm.textContent = small; c.appendChild(b); c.appendChild(sm); return c; };
  // Aciertos y fallos: solo de los partidos terminados en los que TÚ pusiste pronóstico; sin pronóstico no es ni acierto ni fallo (07/12/2026, pedido de Edu)
  const jugados = state.matches.filter((m) => m.result && picks[m.id]);
  const aciertos = jugados.filter((m) => picks[m.id] === m.result).length;
  box.appendChild(cell(jugados.length ? `${aciertos}/${jugados.length}` : "–", "aciertos"));
  box.appendChild(cell(jugados.length ? String(jugados.length - aciertos) : "–", "fallos"));
  box.appendChild(cell(`${idx + 1}º de ${list.length}`, "puesto"));
}

function sortedMatches() {
  return (state.matches || []).slice().sort((x, y) => new Date(x.utcDate) - new Date(y.utcDate));
}

function renderParticipants() {
  const wrap = $("participantsList");
  if (!wrap) return;
  wrap.innerHTML = "";
  const hitsOf = (p) => {
    let h = 0;
    sortedMatches().forEach((m) => { const pk = p.picks && p.picks[m.id]; if (pk && m.result && pk === m.result) h++; });
    return h;
  };
  const list = (state.participants || []).slice().sort((a, b) => hitsOf(b) - hitsOf(a) || String(a.name).localeCompare(String(b.name), "es"));
  const jornadaDone = state.matches.length > 0 && state.matches.every((m) => m.result || /POSTPONED|SUSPENDED|CANCELLED/.test(m.status || ""));
  const nSusp = state.matches.filter((m) => /POSTPONED|SUSPENDED|CANCELLED/.test(m.status || "")).length;
  $("participantsHint").textContent = `${list.length} participante${list.length === 1 ? "" : "s"}.` +
    (nSusp ? ` ${nSusp === 1 ? "Un partido suspendido o aplazado no cuenta." : nSusp + " partidos suspendidos o aplazados no cuentan."}` : "");

  if (!list.length) {
    wrap.innerHTML = `<p class="empty">Todavía no hay participantes.</p>`;
    return;
  }

  list.forEach((p, idx) => {
    const card = document.createElement("div");
    card.className = "participant";
    card.dataset.pkey = p.key;

    let hits = 0;
    let played = 0;
    if (p.picks) {
      sortedMatches().forEach((m) => {
        const pick = p.picks[m.id];
        if (pick && m.result) {
          played++;
          if (pick === m.result) hits++;
        }
      });
    }
    const count = p.picks ? Object.keys(p.picks).length : 0;

    const head = document.createElement("button");
    head.type = "button";
    head.className = "participant-head";
    const av = document.createElement("span");
    av.className = "participant-avatar";
    av.textContent = initials(p.name);
    const info = document.createElement("span");
    info.className = "participant-info";
    const nm = document.createElement("span");
    nm.className = "participant-name";
    nm.textContent = ((["🥇", "🥈", "🥉"])[idx] || (idx + 1) + "º") + " " + p.name;
    const meta = document.createElement("span");
    meta.className = "participant-meta";
    meta.textContent = p.picks
      ? `${count} pronóstico${count === 1 ? "" : "s"}${played ? ` · ${hits} acierto${hits === 1 ? "" : "s"}` : ""}`
      : "Sin pronóstico";
    info.appendChild(nm);
    info.appendChild(meta);
    head.appendChild(av);
    head.appendChild(info);
    if (played) {
      const badge = document.createElement("span");
      badge.className = "participant-badge";
      badge.textContent = `${hits} ✓`;
      head.appendChild(badge);
    }
    const chev = document.createElement("span");
    chev.className = "participant-chevron";
    chev.textContent = "▾";
    head.appendChild(chev);

    const bodyEl = document.createElement("div");
    bodyEl.className = "participant-body hidden";
    head.addEventListener("click", () => {
      bodyEl.classList.toggle("hidden");
      head.classList.toggle("open", !bodyEl.classList.contains("hidden"));
    });

    card.appendChild(head);

    if (played) {
      const okList = [];
      const koList = [];
      sortedMatches().forEach((m) => {
        const pick = p.picks && p.picks[m.id];
        if (!pick || !m.result) return;
        const label = `${m.home} - ${m.away}`;
        if (pick === m.result) okList.push(label);
        else koList.push(label);
      });
      const sum = document.createElement("div");
      sum.className = "participant-summary";
      const pills = (list) => list.map((t) => `<i>${escapeHtml(t)}</i>`).join("");
      if (okList.length) {
        const okSpan = document.createElement("span");
        okSpan.className = "ps-ok";
        okSpan.innerHTML = `<b>✓ Acertó</b><em class="ps-pills">${pills(okList)}</em>`;
        sum.appendChild(okSpan);
      }
      if (koList.length) {
        const koSpan = document.createElement("span");
        koSpan.className = "ps-ko";
        koSpan.innerHTML = `<b>✗ Falló</b><em class="ps-pills">${pills(koList)}</em>`;
        sum.appendChild(koSpan);
      }
      if (!okList.length && !koList.length) sum.classList.add("hidden");
      bodyEl.appendChild(sum);
    }

    if (!p.picks) {
      const note = document.createElement("div");
      note.className = "hidden-note";
      note.textContent = "Sin pronóstico en esta jornada.";
      bodyEl.appendChild(note);
    } else {
      const grid = document.createElement("div");
      grid.className = "participant-picks";
      sortedMatches().forEach((m) => {
        const pick = p.picks[m.id];
        const chip = document.createElement("span");
        chip.className = "ppick";
        if (m.result && pick) chip.classList.add(pick === m.result ? "ok" : "ko");
        const c1 = crestEl(m.homeCrest, m.homeTla);
        c1.classList.add("pc");
        const c2 = crestEl(m.awayCrest, m.awayTla);
        c2.classList.add("pc");
        const txt = document.createElement("span");
        txt.className = "pt";
        txt.textContent = `${m.homeTla || ""} - ${m.awayTla || ""}`;
        const val = document.createElement("span");
        val.className = "pv";
        val.textContent = pick || "–";
        chip.appendChild(c1);
        chip.appendChild(txt);
        chip.appendChild(c2);
        chip.appendChild(val);
        grid.appendChild(chip);
      });
      bodyEl.appendChild(grid);
    }
    card.appendChild(bodyEl);
    wrap.appendChild(card);
  });
}

function renderPartido(data) {
  const match = $("partidoMatch");
  const list = $("partidoList");
  if (!match || !list) return;
  match.innerHTML = "";
  list.innerHTML = "";

  const row = document.createElement("div");
  row.className = "pm-row";
  const home = document.createElement("span");
  home.className = "pm-team";
  home.appendChild(crestEl(data.homeCrest, "ATM"));
  const hn = document.createElement("span");
  hn.textContent = data.home;
  home.appendChild(hn);
  clubGo(home, data.home);
  const vs = document.createElement("span");
  vs.className = "vs";
  vs.textContent = "VS";
  const away = document.createElement("span");
  away.className = "pm-team";
  away.appendChild(crestEl(data.awayCrest, "RMA"));
  const an = document.createElement("span");
  an.textContent = data.away;
  away.appendChild(an);
  clubGo(away, data.away);
  row.appendChild(home);
  row.appendChild(vs);
  row.appendChild(away);
  match.appendChild(row);

  const r = data.result;
  if (r && r.home != null && r.away != null) {
    const res = document.createElement("div");
    res.className = "pm-result";
    res.textContent = `Resultado final: ${r.home} - ${r.away}`;
    match.appendChild(res);
  } else {
    const pend = document.createElement("div");
    pend.className = "pm-pending";
    const f = data.utcDate ? fmtDate(data.utcDate) : null;
    pend.textContent = f ? `Se juega el ${f.date} a las ${f.time}` : "Resultado por decidir";
    match.appendChild(pend);
  }

  const sign = (h, a) => (h > a ? 1 : h < a ? 2 : 0);
  const rOk = r && r.home != null && r.away != null;

  (data.entries || []).forEach((e) => {
    let won = false;
    let tipo = "";
    if (typeof e.prize === "number") {
      won = e.prize > 0;
      tipo = e.tipo || "";
    } else if (rOk) {
      if (e.home === r.home && e.away === r.away) { won = true; tipo = "exacto"; }
      else if (sign(e.home, e.away) === sign(r.home, r.away)) { won = true; tipo = "signo"; }
    }

    const erow = document.createElement("div");
    erow.className = "partido-entry";
    if (won) erow.classList.add("winner");
    const nm = document.createElement("span");
    nm.className = "pe-name";
    nm.textContent = e.name;
    const sc = document.createElement("span");
    sc.className = "pe-score";
    sc.textContent = `${e.home} - ${e.away}`;
    const tag = document.createElement("span");
    tag.className = "pe-tag";
    if (won) tag.textContent = tipo === "exacto" ? "★ Exacto" : "✓ Acierto";
    erow.appendChild(nm);
    erow.appendChild(sc);
    erow.appendChild(tag);
    list.appendChild(erow);
  });
}

async function loadPartido() {
  try {
    const data = await (await fetch(API + "/partido")).json();
    renderPartido(data);
  } catch (e) {}
}

function jornadaChips(cur, lo, hi, pick) {
  const box = $("jChips");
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
  if (jv) jv.textContent = state.matchday;
  const sg = $("segJNum");
  if (sg) sg.textContent = state.matchday;
  const isPast = currentJornada !== null && state.matchday < currentJornada;
  const note = $("jNote");
  if (note) note.classList.toggle("hidden", !isPast);
  // Se puede ir a cualquier jornada (también futuras) y pronosticar por adelantado; cada partido se cierra al empezar.
  jornadaChips(state.matchday, 1, 38, (n) => { viewJornada = n; refresh(); });
}

function updateCtas() {
  const logged = !!(state && state.myName);
  const cta = $("goPlayBtn2");
  if (cta) cta.textContent = logged ? "Ir a mi quiniela" : "Crear cuenta y hacer la quiniela";
  const cta1 = $("goPlayBtn");
  if (cta1) cta1.textContent = logged ? "Ir a mi quiniela" : "Crear cuenta y hacer la quiniela";
}

function renderAll() {
  updateWelcome();
  renderHeader();
  renderJornadaBar();
  const logged = !!state.myName;
  $("authPanel").hidden = logged;
  $("picksPanel").hidden = !logged;
  updateCtas();
  if (!tabInitialized) {
    tabInitialized = true;
    switchTab("miQuiniela", false);
  }
  if (logged) { renderMatches(); renderMyRecap(); }
  if (rankMode === "global") loadGlobal();
  else {
    renderRanking();
  }
  renderParticipants();
  loadPartido();
  adjustAppbar();
}

function adjustAppbar() {
  const bar = document.querySelector(".appbar");
  if (!bar) return;
  document.body.style.paddingTop = "";
}

/* ---------- Red ---------- */

async function loadState() {
  const url = new URL(API + "/estado", location.origin);
  if (viewJornada) url.searchParams.set("jornada", viewJornada);
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error("No se pudo cargar");
  return res.json();
}

let lastSig = "", backDone = false;
async function refresh(auto) {
  try {
    const fresh = await loadState();
    const sig = JSON.stringify(fresh);
    // Si no ha cambiado nada, no se repinta: así la página no "se reinicia" sola.
    if (auto && state && sig === lastSig) return;
    lastSig = sig;
    state = fresh;
    if (currentJornada === null && !viewJornada) currentJornada = state.matchday;
    if (state.myName) apodo = state.myName;
    if (!picksDirty) {
      picks = {};
      Object.entries(state.myPicks || {}).forEach(([k, v]) => (picks[k] = v));
      (state.adelantadas || []).forEach((a) => Object.entries(a.myPicks || {}).forEach(([k, v]) => (picks[k] = v)));
    }
    if (state.openCount > 0 || (state.adelantadas || []).some((a) => a.matches.some((m) => !m.started))) editing = true;
    renderAll();
    updateCountdown();
    // Vuelves de la ficha de un club: misma pestaña y misma altura que dejaste
    if (!backDone) { backDone = true; try { if (window.EduClubGo) window.EduClubGo.restore(switchTab); } catch (e) {} }
  } catch (e) {
    $("cdInfo").textContent = "Error de conexión. Reintentando…";
  }
}

async function submitAuth() {
  const name = $("authName").value.trim();
  const pin = $("authPin").value.trim();
  const err = $("authError");
  err.textContent = "";
  if (name.length < 2) return (err.textContent = "Escribe tu nombre (2-24 caracteres).");
  if (!/^\d{4}$|^\d{6}$/.test(pin)) return (err.textContent = "El código debe tener 4 o 6 números.");

  const btn = $("authBtn");
  btn.disabled = true;
  const original = btn.textContent;
  btn.textContent = "Un momento…";
  try {
    const res = await fetch(`${API}/${authMode === "login" ? "login" : "registro"}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: name, pin }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "No se pudo completar");
    $("authPin").value = "";
    picksDirty = false;
    await refresh();
    switchTab("miQuiniela");
    if (authMode === "registro") {
      const m = $("saveMsg");
      if (m) {
        m.className = "save-msg ok";
        m.textContent = "Cuenta creada ✔ Guarda tu código: no se puede restablecer.";
      }
    }
  } catch (e) {
    err.textContent = e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

async function logout() {
  await fetch(API + "/logout", { method: "POST" });
  state = null;
  picks = {};
  apodo = "";
  editing = false;
  picksDirty = false;
  await refresh();
}

async function save() {
  const msg = $("saveMsg");
  msg.className = "save-msg";

  const missing = state.matches.filter((m) => !m.started && !picks[m.id]);
  if (missing.length) {
    document.querySelectorAll(".match-row.missing").forEach((r) => r.classList.remove("missing"));
    missing.forEach((m) => {
      const row = document.querySelector(`.match-row[data-match="${m.id}"]`);
      if (row) row.classList.add("missing");
    });
    document.querySelector(`.match-row[data-match="${missing[0].id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    msg.textContent = `Te faltan ${missing.length} partido(s) por elegir.`;
    msg.classList.add("err");
    return;
  }

  $("saveBtn").disabled = true;
  try {
    const res = await fetch(API + "/prediccion", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jornada: state.matchday, picks }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Error al guardar");
    state = data.state;
    state.myName = apodo;
    picksDirty = false;
    renderAll();
    msg.textContent = "¡Guardado!";
    msg.classList.add("ok");
    $("saveBtn").disabled = false;
  } catch (e) {
    msg.textContent = e.message;
    msg.classList.add("err");
    $("saveBtn").disabled = false;
  }
}

/* ---------- Tabs ---------- */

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

function openParticipant(key) {
  switchTab("clasificacion");
  setTimeout(() => {
    const it = document.querySelector('.rank-item[data-pkey="' + key + '"] .cl-card');
    if (it && !it.classList.contains("open")) it.click();
  }, 160);
}

/* ---------- Eventos ---------- */

function setAuthMode(mode) {
  if (!$("authBtn")) return;
  authMode = mode;
  const isLogin = mode === "login";
  $("tabLogin").classList.toggle("active", isLogin);
  $("tabRegistro").classList.toggle("active", !isLogin);
  $("authTitle").textContent = isLogin ? "Entra en tu cuenta" : "Crea tu cuenta";
  $("authHint").textContent = isLogin
    ? "Pon tu nombre y tu código secreto de 4 o 6 números."
    : "Elige un nombre y un código secreto de 4 o 6 números. El código queda cifrado y nadie puede verlo.";
  $("authBtn").textContent = isLogin ? "Entrar" : "Crear cuenta";
  $("authPin").setAttribute("autocomplete", isLogin ? "current-password" : "new-password");
  const warn = $("authWarn");
  if (warn) warn.classList.toggle("hidden", isLogin);
  $("authError").textContent = "";
}

if ($("authBtn")) {
  $("tabLogin").addEventListener("click", () => setAuthMode("login"));
  $("tabRegistro").addEventListener("click", () => setAuthMode("registro"));
  $("authBtn").addEventListener("click", submitAuth);
  $("authPin").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitAuth();
  });
  $("authName").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("authPin").focus();
  });
}

document.querySelectorAll(".tab").forEach((t) => {
  t.addEventListener("click", () => switchTab(t.dataset.tab));
});

/* El cambio de pestaña deslizando con el dedo se quitó: en móvil daba
   saltos sin querer al hacer scroll. Las pestañas se cambian con su botón. */

$("saveBtn").addEventListener("click", () => { clearTimeout(autoTimer); doAutoSave(); });

$("themeToggle").addEventListener("click", () => {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const next = isLight ? "dark" : "light";
  setThemeAttr(next);
  saveTheme(next);
});

function goToCreateAccount() {
  markSeen();
  const logged = !!(state && state.myName);
  if (!logged) setAuthMode("registro");
  switchTab("miQuiniela");
  setTimeout(() => {
    const target = logged ? $("picksPanel") : $("authPanel");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!logged) {
      const n = $("authName");
      if (n) setTimeout(() => n.focus(), 320);
    }
  }, 80);
}
if ($("goPlayBtn")) $("goPlayBtn").addEventListener("click", goToCreateAccount);
if ($("goPlayBtn2")) $("goPlayBtn2").addEventListener("click", goToCreateAccount);

$("segJornada").addEventListener("click", () => {
  rankMode = "jornada";
  $("segJornada").classList.add("active");
  $("segGlobal").classList.remove("active");
  renderRanking();
});
$("segGlobal").addEventListener("click", () => {
  rankMode = "global";
  $("segGlobal").classList.add("active");
  $("segJornada").classList.remove("active");
  loadGlobal();
});


/* ---------- Arranque ---------- */

updateWelcome();
setAuthMode("registro");
adjustAppbar();
window.addEventListener("resize", adjustAppbar);
refresh();
setTimeout(warmGlobal, 2500);
setInterval(updateCountdown, 1000);
setInterval(() => {
  if (document.hidden) return;
  const ae = document.activeElement;
  if (ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName)) return;
  if (autoBusy || autoTimer && picksDirty) return;
  refresh(true);
}, 60000);
